import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  getGoogleAccessToken,
  signInWithGoogle,
  signOutFirebase,
  subscribeFirebaseAuth,
} from '../lib/firebase';
import { fetchUserCloudData, syncLocalSnapshotToCloud } from '../lib/firestoreSync';

const FirebaseContext = createContext(null);

export function formatFriendlyCloudError(err) {
  const raw = err instanceof Error ? err.message : String(err || '');
  const code = err?.code || '';

  if (code === 'auth/popup-closed-by-user' || raw.includes('auth/popup-closed-by-user')) {
    return 'Sign-in was cancelled before finishing.';
  }
  if (code === 'auth/popup-blocked' || raw.includes('auth/popup-blocked')) {
    return 'Popup blocked by browser. Please allow popups and try again.';
  }
  if (code === 'auth/unauthorized-domain' || raw.includes('auth/unauthorized-domain')) {
    return 'This domain is not authorized in Firebase Auth settings yet.';
  }
  if (code === 'auth/network-request-failed' || raw.includes('network-request-failed')) {
    return 'Network error. You can keep working offline and sync later.';
  }
  if (raw.includes('Quota exceeded') || raw.includes('resource-exhausted')) {
    return 'Firestore daily quota reached. Your data is still saved locally on this device.';
  }
  if (raw.includes('permission-denied') || raw.includes('PERMISSION_DENIED')) {
    return 'Cloud access denied. Verify your Google account email is verified and try again.';
  }
  return 'Could not connect to Firebase right now. Local offline storage remains active.';
}

export function FirebaseProvider({ children }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [isCloudSyncing, setIsCloudSyncing] = useState(false);
  const [cloudError, setCloudError] = useState('');
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  useEffect(() => {
    const unsubscribe = subscribeFirebaseAuth((user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setCloudError('');
      }
    });
    return () => unsubscribe();
  }, []);

  const signInWithGooglePopup = useCallback(async () => {
    setCloudError('');
    try {
      const { user, accessToken } = await signInWithGoogle();
      setFirebaseUser(user);
      return { success: true, user, accessToken };
    } catch (error) {
      const message = formatFriendlyCloudError(error);
      setCloudError(message);
      return { success: false, error: message };
    }
  }, []);

  const signOutGoogle = useCallback(async () => {
    setCloudError('');
    setLastSyncedAt(null);
    await signOutFirebase();
    setFirebaseUser(null);
  }, []);

  const loadCloudData = useCallback(async (uid) => {
    if (!uid) return null;
    setIsCloudSyncing(true);
    setCloudError('');
    try {
      const data = await fetchUserCloudData(uid);
      if (data) {
        setLastSyncedAt(new Date().toISOString());
      }
      return data;
    } catch (error) {
      const message = formatFriendlyCloudError(error);
      setCloudError(message);
      throw error;
    } finally {
      setIsCloudSyncing(false);
    }
  }, []);

  const syncSnapshotToCloud = useCallback(async (snapshot) => {
    const uid = firebaseUser?.uid;
    if (!uid || !firebaseUser?.emailVerified) {
      return { synced: false, error: 'Sign in with a verified Google account to sync.' };
    }
    setIsCloudSyncing(true);
    setCloudError('');
    try {
      const result = await syncLocalSnapshotToCloud(uid, snapshot);
      if (result?.synced) {
        setLastSyncedAt(new Date().toISOString());
      }
      return result;
    } catch (error) {
      const message = formatFriendlyCloudError(error);
      setCloudError(message);
      return { synced: false, error: message };
    } finally {
      setIsCloudSyncing(false);
    }
  }, [firebaseUser]);

  const markSyncedNow = useCallback(() => {
    setLastSyncedAt(new Date().toISOString());
  }, []);

  const value = useMemo(() => ({
    authReady,
    firebaseUser,
    isCloudSyncing,
    cloudError,
    lastSyncedAt,
    setCloudError,
    markSyncedNow,
    signInWithGooglePopup,
    signOutGoogle,
    loadCloudData,
    syncSnapshotToCloud,
    getGoogleAccessToken,
  }), [
    authReady,
    firebaseUser,
    isCloudSyncing,
    cloudError,
    lastSyncedAt,
    markSyncedNow,
    signInWithGooglePopup,
    signOutGoogle,
    loadCloudData,
    syncSnapshotToCloud,
  ]);

  return (
    <FirebaseContext.Provider value={value}>
      {children}
    </FirebaseContext.Provider>
  );
}

export function useFirebase() {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebase must be used within a FirebaseProvider');
  }
  return ctx;
}

export default FirebaseContext;
