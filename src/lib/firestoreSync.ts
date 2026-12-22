import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';

const MAX_LIST_LIMIT = 100;
const ID_SAFE_RE = /[^a-zA-Z0-9_-]/g;

const ALLOWED_CURRENCIES = new Set(['INR', 'USD', 'EUR', 'GBP']);
const ALLOWED_LANGS = new Set(['en', 'hi', 'pa']);
const ALLOWED_THEMES = new Set(['light', 'dark']);
const ALLOWED_TX_STATUS = new Set(['completed', 'pending', 'cancelled']);
const ALLOWED_SUB_CYCLES = new Set(['monthly', 'yearly', 'weekly', 'quarterly']);
const ALLOWED_SUB_STATUS = new Set(['active', 'paused', 'unused', 'cancelled']);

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

function canWriteCloud(uid: string | undefined): uid is string {
  const current = auth.currentUser;
  return Boolean(uid && current && current.uid === uid && current.emailVerified);
}

export async function fetchUserCloudData(uid: string) {
  if (!uid || !auth.currentUser || auth.currentUser.uid !== uid) {
    return null;
  }

  const profileRef = doc(db, 'users', uid, 'private', 'profile');
  const settingsRef = doc(db, 'users', uid, 'settings', 'main');

  const txPath = `users/${uid}/transactions`;
  const subPath = `users/${uid}/subscriptions`;
  const jarPath = `users/${uid}/jars`;
  const splitPath = `users/${uid}/splits`;

  try {
    const [profileSnap, settingsSnap, txSnap, subSnap, jarSnap, splitSnap] = await Promise.all([
      getDoc(profileRef).catch((err) => {
        if (err?.code === 'permission-denied') return null;
        throw err;
      }),
      getDoc(settingsRef).catch((err) => {
        if (err?.code === 'permission-denied') return null;
        throw err;
      }),
      getDocs(query(collection(db, txPath), where('ownerId', '==', uid), limit(MAX_LIST_LIMIT))),
      getDocs(query(collection(db, subPath), where('ownerId', '==', uid), limit(MAX_LIST_LIMIT))),
      getDocs(query(collection(db, jarPath), where('ownerId', '==', uid), limit(MAX_LIST_LIMIT))),
      getDocs(query(collection(db, splitPath), where('ownerId', '==', uid), limit(MAX_LIST_LIMIT))),
    ]);

    const profile = profileSnap?.exists() ? { ...profileSnap.data() } : null;
    const settings = settingsSnap?.exists() ? { ...settingsSnap.data() } : null;

    const transactions = txSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const subscriptions = subSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const jars = jarSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const splitGroups = splitSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

    return {
      profile,
      settings,
      transactions,
      subscriptions,
      jars,
      splitGroups,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}`);
  }
}

export async function upsertCloudProfile(
  uid: string,
  profile: { name?: string; email?: string; photoUrl?: string }
) {
  if (!canWriteCloud(uid)) return;
  const path = `users/${uid}/private/profile`;
  const ref = doc(db, 'users', uid, 'private', 'profile');

  const safePhoto =
    typeof profile.photoUrl === 'string' && profile.photoUrl.startsWith('https://')
      ? profile.photoUrl.slice(0, 512)
      : '';

  const baseFields: Record<string, unknown> = {
    ownerId: uid,
    name: clampStr(profile.name, 80, 'User'),
    email: clampStr(profile.email, 160, auth.currentUser?.email || ''),
    updatedAt: serverTimestamp(),
  };
  if (safePhoto) {
    baseFields.photoUrl = safePhoto;
  }

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const updatePayload: Record<string, unknown> = {
        name: baseFields.name,
        email: baseFields.email,
        updatedAt: serverTimestamp(),
      };
      if (safePhoto) updatePayload.photoUrl = safePhoto;
      await updateDoc(ref, updatePayload);
    } else {
      await setDoc(ref, {
        ...baseFields,
        createdAt: serverTimestamp(),
      });
    }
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
  const path = `users/${uid}/settings/main`;
  const ref = doc(db, 'users', uid, 'settings', 'main');

  const currency = ALLOWED_CURRENCIES.has(settings.currency || '') ? settings.currency! : 'INR';
  const language = ALLOWED_LANGS.has(settings.language || '') ? settings.language! : 'en';
  const theme = ALLOWED_THEMES.has(settings.theme || '') ? settings.theme! : 'dark';
  const monthlyIncome = Number.isFinite(Number(settings.monthlyIncome))
    ? Math.max(0, Number(settings.monthlyIncome))
    : 0;

  const cleanBudgets: Record<string, number> = {};
  if (settings.categoryBudgets && typeof settings.categoryBudgets === 'object') {
    for (const [k, v] of Object.entries(settings.categoryBudgets).slice(0, 30)) {
      const num = Number(v);
      if (k && Number.isFinite(num) && num >= 0) {
        cleanBudgets[clampStr(k, 40)] = num;
      }
    }
  }

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        currency,
        language,
        theme,
        monthlyIncome,
        categoryBudgets: cleanBudgets,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        currency,
        language,
        theme,
        monthlyIncome,
        categoryBudgets: cleanBudgets,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertCloudTransaction(uid: string, tx: Record<string, unknown>) {
  if (!canWriteCloud(uid)) return;
  const id = toSafeId(tx.id, 'tx');
  const path = `users/${uid}/transactions/${id}`;
  const ref = doc(db, 'users', uid, 'transactions', id);

  const rawStatus = String(tx.status || 'completed').toLowerCase();
  const status = ALLOWED_TX_STATUS.has(rawStatus) ? rawStatus : 'completed';

  const mutable: Record<string, unknown> = {
    merchant: clampStr(tx.merchant, 120, 'Transaction'),
    amount: Number.isFinite(Number(tx.amount)) ? Number(tx.amount) : 0,
    category: clampStr(tx.category, 40, 'Other'),
    date: clampStr(tx.date, 40, new Date().toISOString().slice(0, 10)),
    status,
    updatedAt: serverTimestamp(),
  };
  if (typeof tx.note === 'string' && tx.note.trim()) {
    mutable.note = clampStr(tx.note, 300);
  }

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      if (snap.data()?.status === 'cancelled') return;
      await updateDoc(ref, mutable);
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...mutable,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudTransaction(uid: string, txId: unknown) {
  if (!canWriteCloud(uid)) return;
  const id = toSafeId(txId, 'tx');
  const path = `users/${uid}/transactions/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'transactions', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertCloudSubscription(uid: string, sub: Record<string, unknown>) {
  if (!canWriteCloud(uid)) return;
  const id = toSafeId(sub.id, 'sub');
  const path = `users/${uid}/subscriptions/${id}`;
  const ref = doc(db, 'users', uid, 'subscriptions', id);

  const rawCycle = String(sub.cycle || 'monthly').toLowerCase();
  const cycle = ALLOWED_SUB_CYCLES.has(rawCycle) ? rawCycle : 'monthly';
  const rawStatus = String(sub.status || 'active').toLowerCase();
  const status = ALLOWED_SUB_STATUS.has(rawStatus) ? rawStatus : 'active';

  const mutable: Record<string, unknown> = {
    name: clampStr(sub.name, 80, 'Subscription'),
    category: clampStr(sub.category, 40, 'Other'),
    amount: Math.max(0, Number.isFinite(Number(sub.amount)) ? Number(sub.amount) : 0),
    cycle,
    renewalDate: clampStr(sub.renewalDate, 32),
    status,
    note: clampStr(sub.note, 240),
    color: clampStr(sub.color, 20),
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      if (snap.data()?.status === 'cancelled') return;
      await updateDoc(ref, mutable);
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...mutable,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudSubscription(uid: string, subId: unknown) {
  if (!canWriteCloud(uid)) return;
  const id = toSafeId(subId, 'sub');
  const path = `users/${uid}/subscriptions/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'subscriptions', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertCloudJar(uid: string, jar: Record<string, unknown>) {
  if (!canWriteCloud(uid)) return;
  const id = toSafeId(jar.id, 'jar');
  const path = `users/${uid}/jars/${id}`;
  const ref = doc(db, 'users', uid, 'jars', id);

  const mutable: Record<string, unknown> = {
    name: clampStr(jar.name, 80, 'Savings Jar'),
    emoji: clampStr(jar.emoji, 16),
    target: Math.max(0, Number.isFinite(Number(jar.target)) ? Number(jar.target) : 0),
    saved: Math.max(0, Number.isFinite(Number(jar.saved)) ? Number(jar.saved) : 0),
    color: clampStr(jar.color, 20),
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, mutable);
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...mutable,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudJar(uid: string, jarId: unknown) {
  if (!canWriteCloud(uid)) return;
  const id = toSafeId(jarId, 'jar');
  const path = `users/${uid}/jars/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'jars', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertCloudSplitGroup(uid: string, group: Record<string, unknown>) {
  if (!canWriteCloud(uid)) return;
  const id = toSafeId(group.id, 'split');
  const path = `users/${uid}/splits/${id}`;
  const ref = doc(db, 'users', uid, 'splits', id);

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
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, mutable);
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...mutable,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudSplitGroup(uid: string, splitId: unknown) {
  if (!canWriteCloud(uid)) return;
  const id = toSafeId(splitId, 'split');
  const path = `users/${uid}/splits/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'splits', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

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
  }
) {
  if (!canWriteCloud(uid)) return { synced: false };

  const tasks: Promise<unknown>[] = [];
  if (snapshot.profile) tasks.push(upsertCloudProfile(uid, snapshot.profile));
  if (snapshot.settings) tasks.push(upsertCloudSettings(uid, snapshot.settings));

  for (const tx of (snapshot.transactions || []).slice(0, 50)) {
    tasks.push(upsertCloudTransaction(uid, tx));
  }
  for (const sub of (snapshot.subscriptions || []).slice(0, 30)) {
    tasks.push(upsertCloudSubscription(uid, sub));
  }
  for (const jar of (snapshot.jars || []).slice(0, 20)) {
    tasks.push(upsertCloudJar(uid, jar));
  }
  for (const group of (snapshot.splitGroups || []).slice(0, 20)) {
    tasks.push(upsertCloudSplitGroup(uid, group));
  }

  await Promise.allSettled(tasks);
  return { synced: true };
}
