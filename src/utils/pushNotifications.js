import { getApp, getApps } from 'firebase/app';

const STORAGE_KEY_PUSH_SETTINGS = 'fintrack_push_settings_v1';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const DEFAULT_PUSH_SETTINGS = {
  provider: 'fcm',
  oneSignalAppId: '',
  googleServicesFileName: '',
  googleServicesMeta: null,
  fcmToken: '',
  permission: 'default',
  updatedAt: '',
};

export function isValidOneSignalAppId(value = '') {
  return UUID_RE.test(String(value || '').trim());
}

export function getNotificationPermissionState() {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission || 'default';
}

export function loadPushSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PUSH_SETTINGS);
    if (!raw) {
      return {
        ...DEFAULT_PUSH_SETTINGS,
        permission: getNotificationPermissionState(),
      };
    }
    const parsed = JSON.parse(raw);
    const provider =
      parsed?.provider === 'off' || parsed?.provider === 'fcm' || parsed?.provider === 'onesignal'
        ? parsed.provider
        : 'fcm';
    return {
      ...DEFAULT_PUSH_SETTINGS,
      ...parsed,
      provider,
      permission: getNotificationPermissionState(),
    };
  } catch {
    return {
      ...DEFAULT_PUSH_SETTINGS,
      permission: getNotificationPermissionState(),
    };
  }
}

export function savePushSettings(nextSettings) {
  const safe = {
    provider:
      nextSettings?.provider === 'off' ||
      nextSettings?.provider === 'fcm' ||
      nextSettings?.provider === 'onesignal'
        ? nextSettings.provider
        : 'off',
    oneSignalAppId: String(nextSettings?.oneSignalAppId || '').trim().slice(0, 64),
    googleServicesFileName: String(nextSettings?.googleServicesFileName || '').trim().slice(0, 120),
    googleServicesMeta: nextSettings?.googleServicesMeta || null,
    fcmToken: String(nextSettings?.fcmToken || '').trim().slice(0, 512),
    permission: getNotificationPermissionState(),
    updatedAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(STORAGE_KEY_PUSH_SETTINGS, JSON.stringify(safe));
  } catch {
    // ignore storage quota failures
  }
  return safe;
}

/**
 * Parses an Android google-services.json file and extracts only non-secret
 * project metadata (never stores API keys).
 */
export function parseGoogleServicesJson(rawText) {
  let data;
  try {
    data = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'Invalid JSON file. Please upload a valid google-services.json.' };
  }

  const projectInfo = data?.project_info;
  const firstClient = Array.isArray(data?.client) ? data.client[0] : null;
  const clientInfo = firstClient?.client_info;

  const projectId = String(projectInfo?.project_id || '').trim();
  const projectNumber = String(projectInfo?.project_number || '').trim();
  const appId = String(clientInfo?.mobilesdk_app_id || '').trim();
  const packageName = String(clientInfo?.android_client_info?.package_name || '').trim();

  if (!projectId) {
    return {
      ok: false,
      error: 'Missing project_info.project_id in google-services.json.',
    };
  }

  return {
    ok: true,
    meta: {
      projectId,
      projectNumber,
      appId,
      packageName,
    },
  };
}

export async function requestBrowserPushPermission() {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { ok: false, permission: 'unsupported', error: 'Notifications are not supported in this browser.' };
  }

  try {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      return {
        ok: false,
        permission,
        error:
          permission === 'denied'
            ? 'Notification permission was blocked in browser settings.'
            : 'Notification permission was dismissed.',
      };
    }
    return { ok: true, permission };
  } catch {
    return {
      ok: false,
      permission: getNotificationPermissionState(),
      error: 'Could not request notification permission.',
    };
  }
}

export async function tryAcquireFcmToken(vapidKey = '') {
  try {
    if (!getApps().length) return { ok: false, token: '' };
    const messagingMod = await import('firebase/messaging');
    const supported = await messagingMod.isSupported();
    if (!supported) return { ok: false, token: '' };

    const messaging = messagingMod.getMessaging(getApp());
    const swReg =
      typeof navigator !== 'undefined' && 'serviceWorker' in navigator
        ? await navigator.serviceWorker.ready.catch(() => undefined)
        : undefined;

    const options = {};
    if (vapidKey) options.vapidKey = vapidKey;
    if (swReg) options.serviceWorkerRegistration = swReg;

    const token = await messagingMod.getToken(messaging, options);
    return { ok: Boolean(token), token: token || '' };
  } catch {
    return { ok: false, token: '' };
  }
}

export async function sendTestPushNotification({
  title = 'FinTrack AI',
  body = 'Push notifications are active for spending alerts and bill reminders.',
} = {}) {
  const permRes =
    getNotificationPermissionState() === 'granted'
      ? { ok: true, permission: 'granted' }
      : await requestBrowserPushPermission();

  if (!permRes.ok) {
    return permRes;
  }

  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const reg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((resolve) => window.setTimeout(() => resolve(null), 900)),
      ]);
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: 'fintrack-push-test',
        });
        return { ok: true, permission: 'granted' };
      }
    }

    new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
    });
    return { ok: true, permission: 'granted' };
  } catch {
    return {
      ok: false,
      permission: getNotificationPermissionState(),
      error: 'Browser blocked displaying the test notification.',
    };
  }
}
