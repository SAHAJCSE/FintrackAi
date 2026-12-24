import {
  collection,
  deleteDoc,
  doc,
  documentId,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  writeBatch,
  type WriteBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';

export const TRANSACTIONS_PAGE_SIZE = 25;
const SUBSCRIPTIONS_LIMIT = 50;
const JARS_LIMIT = 30;
const SPLITS_LIMIT = 25;
const BANK_ACCOUNTS_LIMIT = 20;
const MAX_BATCH_OPS = 450;
const MAX_AMOUNT = 1_000_000_000;

const ID_SAFE_RE = /[^a-zA-Z0-9_-]/g;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_DATETIME_RE = /^\d{4}-\d{2}-\d{2}(T[\d:.+\-Z]+)?$/;

const ALLOWED_CURRENCIES = new Set(['INR', 'USD', 'EUR', 'GBP']);
const ALLOWED_LANGS = new Set(['en', 'hi', 'pa']);
const ALLOWED_THEMES = new Set(['light', 'dark']);
const ALLOWED_TX_STATUS = new Set(['completed', 'pending', 'cancelled']);
const ALLOWED_SUB_CYCLES = new Set(['monthly', 'yearly', 'weekly', 'quarterly']);
const ALLOWED_SUB_STATUS = new Set(['active', 'paused', 'unused', 'cancelled']);
const ALLOWED_BANK_ACCOUNT_TYPES = new Set(['Savings', 'Current', 'Credit Card', 'UPI Wallet', 'Salary']);

// In-memory cache of confirmed existing cloud doc paths & last synced payload hashes
// Cleared on sign-out so switching accounts never reuses stale existence metadata.
const knownDocPaths = new Set<string>();
const lastSyncedHashes = new Map<string, string>();
let cacheOwnerUid: string | null = null;

export interface TransactionCursor {
  date: string;
  id: string;
}

export function resetSyncCache() {
  knownDocPaths.clear();
  lastSyncedHashes.clear();
  cacheOwnerUid = null;
}

function ensureCacheOwner(uid: string) {
  if (cacheOwnerUid !== uid) {
    resetSyncCache();
    cacheOwnerUid = uid;
  }
}

function stableHash(obj: Record<string, unknown>): string {
  const keys = Object.keys(obj).filter((k) => k !== 'updatedAt' && k !== 'createdAt').sort();
  const normalized: Record<string, unknown> = {};
  for (const key of keys) {
    normalized[key] = obj[key];
  }
  return JSON.stringify(normalized);
}

function markDocSynced(path: string, payload: Record<string, unknown>) {
  knownDocPaths.add(path);
  lastSyncedHashes.set(path, stableHash(payload));
}

function markDocDeleted(path: string) {
  knownDocPaths.delete(path);
  lastSyncedHashes.delete(path);
}

function isDocUnchanged(path: string, payload: Record<string, unknown>): boolean {
  return knownDocPaths.has(path) && lastSyncedHashes.get(path) === stableHash(payload);
}

function toSafeId(raw: unknown, prefix = 'item'): string {
  const cleaned = String(raw || '')
    .replace(ID_SAFE_RE, '_')
    .replace(/_+/g, '_')
    .slice(0, 100);
  return cleaned || `${prefix}_${Date.now()}`;
}

function clampStr(raw: unknown, maxLen: number, fallback = ''): string {
  const s = typeof raw === 'string' ? raw.trim() : raw == null ? '' : String(raw).trim();
  if (!s) return fallback;
  return s.slice(0, maxLen);
}

function clampSignedAmount(raw: unknown): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return 0;
  return Math.max(-MAX_AMOUNT, Math.min(MAX_AMOUNT, num));
}

function clampNonNegAmount(raw: unknown): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(MAX_AMOUNT, num));
}

function normalizeIsoDate(raw: unknown, fallbackToday = true): string {
  const s = clampStr(raw, 40);
  if (ISO_DATE_RE.test(s) || ISO_DATETIME_RE.test(s)) return s;
  if (s) {
    const parsed = new Date(s);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString().slice(0, 10);
    }
  }
  return fallbackToday ? new Date().toISOString().slice(0, 10) : '';
}

function normalizeShortDate(raw: unknown): string {
  const s = clampStr(raw, 32);
  if (!s) return '';
  if (ISO_DATE_RE.test(s)) return s;
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return '';
}

function canWriteCloud(uid: string | undefined): uid is string {
  const current = auth.currentUser;
  return Boolean(uid && current && current.uid === uid && current.emailVerified);
}

function buildProfilePayload(
  uid: string,
  profile: { name?: string; email?: string; photoUrl?: string }
) {
  const safePhoto =
    typeof profile.photoUrl === 'string' && profile.photoUrl.startsWith('https://')
      ? profile.photoUrl.slice(0, 512)
      : '';

  const mutable: Record<string, unknown> = {
    name: clampStr(profile.name, 80, 'User'),
    email: clampStr(profile.email, 160, auth.currentUser?.email || ''),
  };
  if (safePhoto) {
    mutable.photoUrl = safePhoto;
  }
  return {
    mutable,
    createDoc: { ownerId: uid, ...mutable },
  };
}

function buildSettingsPayload(
  uid: string,
  settings: {
    currency?: string;
    language?: string;
    theme?: string;
    monthlyIncome?: number;
    categoryBudgets?: Record<string, number>;
  }
) {
  const currency = ALLOWED_CURRENCIES.has(settings.currency || '') ? settings.currency! : 'INR';
  const language = ALLOWED_LANGS.has(settings.language || '') ? settings.language! : 'en';
  const theme = ALLOWED_THEMES.has(settings.theme || '') ? settings.theme! : 'dark';
  const monthlyIncome = clampNonNegAmount(settings.monthlyIncome);

  const cleanBudgets: Record<string, number> = {};
  if (settings.categoryBudgets && typeof settings.categoryBudgets === 'object') {
    for (const [k, v] of Object.entries(settings.categoryBudgets).slice(0, 30)) {
      const num = Number(v);
      const cleanKey = clampStr(k, 40);
      if (cleanKey && Number.isFinite(num) && num >= 0) {
        cleanBudgets[cleanKey] = Math.min(MAX_AMOUNT, num);
      }
    }
  }

  const mutable: Record<string, unknown> = {
    currency,
    language,
    theme,
    monthlyIncome,
    categoryBudgets: cleanBudgets,
  };
  return {
    mutable,
    createDoc: { ownerId: uid, ...mutable },
  };
}

function buildTransactionPayload(uid: string, tx: Record<string, unknown>) {
  const rawStatus = String(tx.status || 'completed').toLowerCase();
  const status = ALLOWED_TX_STATUS.has(rawStatus) ? rawStatus : 'completed';

  const mutable: Record<string, unknown> = {
    merchant: clampStr(tx.merchant, 120, 'Transaction'),
    amount: clampSignedAmount(tx.amount),
    category: clampStr(tx.category, 40, 'Other'),
    date: normalizeIsoDate(tx.date, true),
    status,
  };
  if (typeof tx.note === 'string' && tx.note.trim()) {
    mutable.note = clampStr(tx.note, 300);
  }
  if (typeof tx.bankAccountId === 'string' && tx.bankAccountId.trim()) {
    mutable.bankAccountId = clampStr(tx.bankAccountId, 100);
  }
  if (typeof tx.bankLabel === 'string' && tx.bankLabel.trim()) {
    mutable.bankLabel = clampStr(tx.bankLabel, 80);
  }
  return {
    id: toSafeId(tx.id, 'tx'),
    mutable,
    createDoc: { ownerId: uid, ...mutable },
  };
}

function buildSubscriptionPayload(uid: string, sub: Record<string, unknown>) {
  const rawCycle = String(sub.cycle || 'monthly').toLowerCase();
  const cycle = ALLOWED_SUB_CYCLES.has(rawCycle) ? rawCycle : 'monthly';
  const rawStatus = String(sub.status || 'active').toLowerCase();
  const status = ALLOWED_SUB_STATUS.has(rawStatus) ? rawStatus : 'active';

  const mutable: Record<string, unknown> = {
    name: clampStr(sub.name, 80, 'Subscription'),
    category: clampStr(sub.category, 40, 'Other'),
    amount: clampNonNegAmount(sub.amount),
    cycle,
    renewalDate: normalizeShortDate(sub.renewalDate),
    status,
    note: clampStr(sub.note, 240),
    color: clampStr(sub.color, 20),
  };
  return {
    id: toSafeId(sub.id, 'sub'),
    mutable,
    createDoc: { ownerId: uid, ...mutable },
  };
}

function buildJarPayload(uid: string, jar: Record<string, unknown>) {
  const mutable: Record<string, unknown> = {
    name: clampStr(jar.name, 80, 'Savings Jar'),
    emoji: clampStr(jar.emoji, 16),
    target: clampNonNegAmount(jar.target),
    saved: clampNonNegAmount(jar.saved),
    color: clampStr(jar.color, 20),
  };
  return {
    id: toSafeId(jar.id, 'jar'),
    mutable,
    createDoc: { ownerId: uid, ...mutable },
  };
}

function buildSplitGroupPayload(uid: string, group: Record<string, unknown>) {
  const members = (Array.isArray(group.members) ? group.members : [])
    .slice(0, 20)
    .map((m) => clampStr(m, 60))
    .filter(Boolean);
  const expenses = (Array.isArray(group.expenses) ? group.expenses : [])
    .slice(0, 50)
    .filter((e) => e && typeof e === 'object');

  const mutable: Record<string, unknown> = {
    name: clampStr(group.name, 80, 'Group'),
    emoji: clampStr(group.emoji, 16),
    members,
    expenses,
  };
  return {
    id: toSafeId(group.id, 'split'),
    mutable,
    createDoc: { ownerId: uid, ...mutable },
  };
}

function normalizeLast4(raw: unknown): string {
  const digits = String(raw || '').replace(/\D/g, '').slice(-4);
  return digits.padStart(4, '0');
}

function buildBankAccountPayload(uid: string, account: Record<string, unknown>) {
  const rawType = clampStr(account.accountType, 24, 'Savings');
  const accountType = ALLOWED_BANK_ACCOUNT_TYPES.has(rawType) ? rawType : 'Savings';

  const mutable: Record<string, unknown> = {
    bankName: clampStr(account.bankName, 80, 'Indian Bank'),
    accountType,
    last4: normalizeLast4(account.last4),
    balance: clampSignedAmount(account.balance),
    upiId: clampStr(account.upiId, 80),
    ifsc: clampStr(account.ifsc, 16).toUpperCase(),
    color: clampStr(account.color, 20, '#0f766e'),
    isPrimary: Boolean(account.isPrimary),
  };
  return {
    id: toSafeId(account.id, 'bank'),
    mutable,
    createDoc: { ownerId: uid, ...mutable },
  };
}

/**
 * Write helper that eliminates unnecessary pre-write getDoc() reads.
 * Uses knownDocPaths to choose updateDoc vs setDoc directly, and falls back
 * only if the remote document state drifted from cache.
 */
async function smartUpsert(
  ref: ReturnType<typeof doc>,
  path: string,
  mutable: Record<string, unknown>,
  createDoc: Record<string, unknown>,
  forceCheck = false
) {
  if (isDocUnchanged(path, mutable)) {
    return { skipped: true };
  }

  if (knownDocPaths.has(path)) {
    try {
      await updateDoc(ref, { ...mutable, updatedAt: serverTimestamp() });
      markDocSynced(path, mutable);
      return { skipped: false };
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'not-found') {
        knownDocPaths.delete(path);
        await setDoc(ref, {
          ...createDoc,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        markDocSynced(path, mutable);
        return { skipped: false };
      }
      throw err;
    }
  }

  if (forceCheck) {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      if (snap.data()?.status === 'cancelled') {
        markDocSynced(path, mutable);
        return { skipped: true };
      }
      await updateDoc(ref, { ...mutable, updatedAt: serverTimestamp() });
      markDocSynced(path, mutable);
      return { skipped: false };
    }
  }

  await setDoc(ref, {
    ...createDoc,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  markDocSynced(path, mutable);
  return { skipped: false };
}

/**
 * Loads initial user data with bounded, deterministically ordered queries.
 * Transactions are paginated (first page of 25 newest entries) with a cursor.
 */
export async function fetchUserCloudData(uid: string) {
  if (!uid || !auth.currentUser || auth.currentUser.uid !== uid) {
    return null;
  }
  ensureCacheOwner(uid);

  const profilePath = `users/${uid}/private/profile`;
  const settingsPath = `users/${uid}/settings/main`;
  const profileRef = doc(db, 'users', uid, 'private', 'profile');
  const settingsRef = doc(db, 'users', uid, 'settings', 'main');

  const txPath = `users/${uid}/transactions`;
  const subPath = `users/${uid}/subscriptions`;
  const jarPath = `users/${uid}/jars`;
  const splitPath = `users/${uid}/splits`;
  const bankPath = `users/${uid}/bankAccounts`;

  try {
    const [profileSnap, settingsSnap, txSnap, subSnap, jarSnap, splitSnap, bankSnap] = await Promise.all([
      getDoc(profileRef).catch((err) => {
        if (err?.code === 'permission-denied') return null;
        throw err;
      }),
      getDoc(settingsRef).catch((err) => {
        if (err?.code === 'permission-denied') return null;
        throw err;
      }),
      getDocs(
        query(
          collection(db, txPath),
          where('ownerId', '==', uid),
          orderBy('date', 'desc'),
          orderBy(documentId(), 'desc'),
          limit(TRANSACTIONS_PAGE_SIZE)
        )
      ),
      getDocs(
        query(
          collection(db, subPath),
          where('ownerId', '==', uid),
          orderBy('updatedAt', 'desc'),
          orderBy(documentId(), 'desc'),
          limit(SUBSCRIPTIONS_LIMIT)
        )
      ),
      getDocs(
        query(
          collection(db, jarPath),
          where('ownerId', '==', uid),
          orderBy('updatedAt', 'desc'),
          orderBy(documentId(), 'desc'),
          limit(JARS_LIMIT)
        )
      ),
      getDocs(
        query(
          collection(db, splitPath),
          where('ownerId', '==', uid),
          orderBy('updatedAt', 'desc'),
          orderBy(documentId(), 'desc'),
          limit(SPLITS_LIMIT)
        )
      ),
      getDocs(
        query(
          collection(db, bankPath),
          where('ownerId', '==', uid),
          orderBy('updatedAt', 'desc'),
          orderBy(documentId(), 'desc'),
          limit(BANK_ACCOUNTS_LIMIT)
        )
      ),
    ]);

    const profile = profileSnap?.exists() ? { ...profileSnap.data() } : null;
    if (profile) {
      markDocSynced(profilePath, buildProfilePayload(uid, profile as Record<string, string>).mutable);
    }

    const settings = settingsSnap?.exists() ? { ...settingsSnap.data() } : null;
    if (settings) {
      markDocSynced(settingsPath, buildSettingsPayload(uid, settings as Record<string, never>).mutable);
    }

    const transactions = txSnap.docs.map((d) => {
      const data = { id: d.id, ...d.data() } as Record<string, unknown>;
      markDocSynced(`${txPath}/${d.id}`, buildTransactionPayload(uid, data).mutable);
      return data;
    });

    const subscriptions = subSnap.docs.map((d) => {
      const data = { id: d.id, ...d.data() } as Record<string, unknown>;
      markDocSynced(`${subPath}/${d.id}`, buildSubscriptionPayload(uid, data).mutable);
      return data;
    });

    const jars = jarSnap.docs.map((d) => {
      const data = { id: d.id, ...d.data() } as Record<string, unknown>;
      markDocSynced(`${jarPath}/${d.id}`, buildJarPayload(uid, data).mutable);
      return data;
    });

    const splitGroups = splitSnap.docs.map((d) => {
      const data = { id: d.id, ...d.data() } as Record<string, unknown>;
      markDocSynced(`${splitPath}/${d.id}`, buildSplitGroupPayload(uid, data).mutable);
      return data;
    });

    const bankAccounts = bankSnap.docs.map((d) => {
      const data = { id: d.id, ...d.data() } as Record<string, unknown>;
      markDocSynced(`${bankPath}/${d.id}`, buildBankAccountPayload(uid, data).mutable);
      return data;
    });

    const lastTx = txSnap.docs[txSnap.docs.length - 1];
    const nextTxCursor: TransactionCursor | null =
      txSnap.docs.length === TRANSACTIONS_PAGE_SIZE && lastTx
        ? { date: String(lastTx.data().date || ''), id: lastTx.id }
        : null;

    return {
      profile,
      settings,
      transactions,
      subscriptions,
      jars,
      splitGroups,
      bankAccounts,
      hasMoreTransactions: Boolean(nextTxCursor),
      nextTxCursor,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}`);
  }
}

/**
 * Fetches the next page of older transactions using a deterministic cursor.
 */
export async function fetchTransactionsPage(
  uid: string,
  cursor: TransactionCursor,
  pageSize = TRANSACTIONS_PAGE_SIZE
) {
  if (!uid || !cursor?.id || !auth.currentUser || auth.currentUser.uid !== uid) {
    return { transactions: [], hasMoreTransactions: false, nextTxCursor: null };
  }
  ensureCacheOwner(uid);

  const txPath = `users/${uid}/transactions`;
  try {
    const snap = await getDocs(
      query(
        collection(db, txPath),
        where('ownerId', '==', uid),
        orderBy('date', 'desc'),
        orderBy(documentId(), 'desc'),
        startAfter(cursor.date, cursor.id),
        limit(pageSize)
      )
    );

    const transactions = snap.docs.map((d) => {
      const data = { id: d.id, ...d.data() } as Record<string, unknown>;
      markDocSynced(`${txPath}/${d.id}`, buildTransactionPayload(uid, data).mutable);
      return data;
    });

    const lastTx = snap.docs[snap.docs.length - 1];
    const nextTxCursor: TransactionCursor | null =
      snap.docs.length === pageSize && lastTx
        ? { date: String(lastTx.data().date || ''), id: lastTx.id }
        : null;

    return {
      transactions,
      hasMoreTransactions: Boolean(nextTxCursor),
      nextTxCursor,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, txPath);
  }
}

export async function upsertCloudProfile(
  uid: string,
  profile: { name?: string; email?: string; photoUrl?: string }
) {
  if (!canWriteCloud(uid)) return;
  ensureCacheOwner(uid);
  const path = `users/${uid}/private/profile`;
  const ref = doc(db, 'users', uid, 'private', 'profile');
  const { mutable, createDoc } = buildProfilePayload(uid, profile);

  try {
    // Only check existence on first uncached login write to avoid overwriting createdAt
    await smartUpsert(ref, path, mutable, createDoc, !knownDocPaths.has(path));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertCloudSettings(
  uid: string,
  settings: {
    currency?: string;
    language?: string;
    theme?: string;
    monthlyIncome?: number;
    categoryBudgets?: Record<string, number>;
  }
) {
  if (!canWriteCloud(uid)) return;
  ensureCacheOwner(uid);
  const path = `users/${uid}/settings/main`;
  const ref = doc(db, 'users', uid, 'settings', 'main');
  const { mutable, createDoc } = buildSettingsPayload(uid, settings);

  try {
    await smartUpsert(ref, path, mutable, createDoc, false);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertCloudTransaction(uid: string, tx: Record<string, unknown>) {
  if (!canWriteCloud(uid)) return;
  ensureCacheOwner(uid);
  const { id, mutable, createDoc } = buildTransactionPayload(uid, tx);
  const path = `users/${uid}/transactions/${id}`;
  const ref = doc(db, 'users', uid, 'transactions', id);

  try {
    await smartUpsert(ref, path, mutable, createDoc, false);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudTransaction(uid: string, txId: unknown) {
  if (!canWriteCloud(uid)) return;
  ensureCacheOwner(uid);
  const id = toSafeId(txId, 'tx');
  const path = `users/${uid}/transactions/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'transactions', id));
    markDocDeleted(path);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertCloudSubscription(uid: string, sub: Record<string, unknown>) {
  if (!canWriteCloud(uid)) return;
  ensureCacheOwner(uid);
  const { id, mutable, createDoc } = buildSubscriptionPayload(uid, sub);
  const path = `users/${uid}/subscriptions/${id}`;
  const ref = doc(db, 'users', uid, 'subscriptions', id);

  try {
    await smartUpsert(ref, path, mutable, createDoc, false);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudSubscription(uid: string, subId: unknown) {
  if (!canWriteCloud(uid)) return;
  ensureCacheOwner(uid);
  const id = toSafeId(subId, 'sub');
  const path = `users/${uid}/subscriptions/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'subscriptions', id));
    markDocDeleted(path);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertCloudJar(uid: string, jar: Record<string, unknown>) {
  if (!canWriteCloud(uid)) return;
  ensureCacheOwner(uid);
  const { id, mutable, createDoc } = buildJarPayload(uid, jar);
  const path = `users/${uid}/jars/${id}`;
  const ref = doc(db, 'users', uid, 'jars', id);

  try {
    await smartUpsert(ref, path, mutable, createDoc, false);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Atomically updates a savings jar balance and writes its matching ledger transaction
 * in a single Firestore writeBatch commit.
 */
export async function commitJarTransactionBatch(
  uid: string,
  jar: Record<string, unknown>,
  tx?: Record<string, unknown> | null
) {
  if (!canWriteCloud(uid)) return;
  ensureCacheOwner(uid);

  const batch = writeBatch(db);
  const jarBuilt = buildJarPayload(uid, jar);
  const jarPath = `users/${uid}/jars/${jarBuilt.id}`;
  const jarRef = doc(db, 'users', uid, 'jars', jarBuilt.id);

  if (knownDocPaths.has(jarPath)) {
    batch.update(jarRef, { ...jarBuilt.mutable, updatedAt: serverTimestamp() });
  } else {
    batch.set(jarRef, {
      ...jarBuilt.createDoc,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  let txPath: string | null = null;
  let txMutable: Record<string, unknown> | null = null;
  if (tx) {
    const txBuilt = buildTransactionPayload(uid, tx);
    txPath = `users/${uid}/transactions/${txBuilt.id}`;
    txMutable = txBuilt.mutable;
    const txRef = doc(db, 'users', uid, 'transactions', txBuilt.id);
    batch.set(txRef, {
      ...txBuilt.createDoc,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    markDocSynced(jarPath, jarBuilt.mutable);
    if (txPath && txMutable) {
      markDocSynced(txPath, txMutable);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, jarPath);
  }
}

export async function deleteCloudJar(uid: string, jarId: unknown) {
  if (!canWriteCloud(uid)) return;
  ensureCacheOwner(uid);
  const id = toSafeId(jarId, 'jar');
  const path = `users/${uid}/jars/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'jars', id));
    markDocDeleted(path);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertCloudSplitGroup(uid: string, group: Record<string, unknown>) {
  if (!canWriteCloud(uid)) return;
  ensureCacheOwner(uid);
  const { id, mutable, createDoc } = buildSplitGroupPayload(uid, group);
  const path = `users/${uid}/splits/${id}`;
  const ref = doc(db, 'users', uid, 'splits', id);

  try {
    await smartUpsert(ref, path, mutable, createDoc, false);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudSplitGroup(uid: string, splitId: unknown) {
  if (!canWriteCloud(uid)) return;
  ensureCacheOwner(uid);
  const id = toSafeId(splitId, 'split');
  const path = `users/${uid}/splits/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'splits', id));
    markDocDeleted(path);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertCloudBankAccount(uid: string, account: Record<string, unknown>) {
  if (!canWriteCloud(uid)) return;
  ensureCacheOwner(uid);
  const { id, mutable, createDoc } = buildBankAccountPayload(uid, account);
  const path = `users/${uid}/bankAccounts/${id}`;
  const ref = doc(db, 'users', uid, 'bankAccounts', id);

  try {
    await smartUpsert(ref, path, mutable, createDoc, false);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudBankAccount(uid: string, accountId: unknown) {
  if (!canWriteCloud(uid)) return;
  ensureCacheOwner(uid);
  const id = toSafeId(accountId, 'bank');
  const path = `users/${uid}/bankAccounts/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'bankAccounts', id));
    markDocDeleted(path);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

interface PendingBatchOp {
  path: string;
  ref: ReturnType<typeof doc>;
  mutable: Record<string, unknown>;
  createDoc: Record<string, unknown>;
  isUpdate: boolean;
}

/**
 * Batch-syncs only changed local documents to Firestore in chunks <= 450 ops.
 * Skips unchanged documents completely (0 reads, 0 writes on no-op sync).
 */
export async function syncLocalSnapshotToCloud(
  uid: string,
  snapshot: {
    profile?: { name?: string; email?: string; photoUrl?: string };
    settings?: {
      currency?: string;
      language?: string;
      theme?: string;
      monthlyIncome?: number;
      categoryBudgets?: Record<string, number>;
    };
    transactions?: Record<string, unknown>[];
    subscriptions?: Record<string, unknown>[];
    jars?: Record<string, unknown>[];
    splitGroups?: Record<string, unknown>[];
    bankAccounts?: Record<string, unknown>[];
  }
) {
  if (!canWriteCloud(uid)) return { synced: false, writeCount: 0 };
  ensureCacheOwner(uid);

  const ops: PendingBatchOp[] = [];

  const queueOp = (
    path: string,
    ref: ReturnType<typeof doc>,
    mutable: Record<string, unknown>,
    createDoc: Record<string, unknown>
  ) => {
    if (isDocUnchanged(path, mutable)) return;
    ops.push({
      path,
      ref,
      mutable,
      createDoc,
      isUpdate: knownDocPaths.has(path),
    });
  };

  if (snapshot.profile) {
    const built = buildProfilePayload(uid, snapshot.profile);
    queueOp(`users/${uid}/private/profile`, doc(db, 'users', uid, 'private', 'profile'), built.mutable, built.createDoc);
  }
  if (snapshot.settings) {
    const built = buildSettingsPayload(uid, snapshot.settings);
    queueOp(`users/${uid}/settings/main`, doc(db, 'users', uid, 'settings', 'main'), built.mutable, built.createDoc);
  }

  for (const tx of (snapshot.transactions || []).slice(0, 100)) {
    const built = buildTransactionPayload(uid, tx);
    queueOp(`users/${uid}/transactions/${built.id}`, doc(db, 'users', uid, 'transactions', built.id), built.mutable, built.createDoc);
  }
  for (const sub of (snapshot.subscriptions || []).slice(0, SUBSCRIPTIONS_LIMIT)) {
    const built = buildSubscriptionPayload(uid, sub);
    queueOp(`users/${uid}/subscriptions/${built.id}`, doc(db, 'users', uid, 'subscriptions', built.id), built.mutable, built.createDoc);
  }
  for (const jar of (snapshot.jars || []).slice(0, JARS_LIMIT)) {
    const built = buildJarPayload(uid, jar);
    queueOp(`users/${uid}/jars/${built.id}`, doc(db, 'users', uid, 'jars', built.id), built.mutable, built.createDoc);
  }
  for (const group of (snapshot.splitGroups || []).slice(0, SPLITS_LIMIT)) {
    const built = buildSplitGroupPayload(uid, group);
    queueOp(`users/${uid}/splits/${built.id}`, doc(db, 'users', uid, 'splits', built.id), built.mutable, built.createDoc);
  }
  for (const account of (snapshot.bankAccounts || []).slice(0, BANK_ACCOUNTS_LIMIT)) {
    const built = buildBankAccountPayload(uid, account);
    queueOp(`users/${uid}/bankAccounts/${built.id}`, doc(db, 'users', uid, 'bankAccounts', built.id), built.mutable, built.createDoc);
  }

  if (ops.length === 0) {
    return { synced: true, writeCount: 0 };
  }

  try {
    for (let i = 0; i < ops.length; i += MAX_BATCH_OPS) {
      const chunk = ops.slice(i, i + MAX_BATCH_OPS);
      const batch: WriteBatch = writeBatch(db);
      for (const op of chunk) {
        if (op.isUpdate) {
          batch.update(op.ref, { ...op.mutable, updatedAt: serverTimestamp() });
        } else {
          batch.set(op.ref, {
            ...op.createDoc,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
      await batch.commit();
      for (const op of chunk) {
        markDocSynced(op.path, op.mutable);
      }
    }
    return { synced: true, writeCount: ops.length };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}
