import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Bell, CheckCircle2, ChevronUp, ChevronDown, Send, Trash2 } from 'lucide-react';
import {
  getNotificationPermissionState,
  isValidOneSignalAppId,
  loadPushSettings,
  parseGoogleServicesJson,
  requestBrowserPushPermission,
  savePushSettings,
  sendTestPushNotification,
  tryAcquireFcmToken,
} from '../utils/pushNotifications';

const PROVIDERS = [
  { id: 'off', label: 'Off' },
  { id: 'fcm', label: 'My Firebase (FCM)' },
  { id: 'onesignal', label: 'OneSignal' },
];

export default function PushNotificationsCard({ showToast }) {
  const [expanded, setExpanded] = useState(true);
  const [settings, setSettings] = useState(() => loadPushSettings());
  const [fileError, setFileError] = useState('');
  const [isTesting, setIsTesting] = useState(false);
  const fileInputRef = useRef(null);

  const updateAndSave = (patch) => {
    setSettings((prev) => {
      const next = savePushSettings({ ...prev, ...patch });
      return next;
    });
  };

  const handleSelectProvider = (providerId) => {
    updateAndSave({ provider: providerId });
    if (providerId === 'off') {
      showToast?.('Push notifications turned off.', 'info');
    } else if (providerId === 'fcm') {
      showToast?.('Selected My Firebase (FCM) for push notifications.', 'success');
    } else {
      showToast?.('Selected OneSignal — enter your OneSignal App ID.', 'info');
    }
  };

  const handleOneSignalChange = (e) => {
    const val = e.target.value;
    updateAndSave({ oneSignalAppId: val });
  };

  const handleGoogleServicesUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileError('');

    if (file.size > 512 * 1024) {
      setFileError('File is too large. Upload a standard google-services.json under 512KB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const parsed = parseGoogleServicesJson(text);
      if (!parsed.ok) {
        setFileError(parsed.error || 'Invalid google-services.json file.');
        return;
      }
      updateAndSave({
        provider: settings.provider === 'off' ? 'fcm' : settings.provider,
        googleServicesFileName: file.name,
        googleServicesMeta: parsed.meta,
      });
      showToast?.(`Loaded Firebase config for ${parsed.meta.projectId}`, 'success');
    };
    reader.onerror = () => {
      setFileError('Could not read the selected file.');
    };
    reader.readAsText(file);
  };

  const handleClearFile = () => {
    setFileError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
    updateAndSave({
      googleServicesFileName: '',
      googleServicesMeta: null,
    });
  };

  const handleEnableAndTest = async () => {
    if (settings.provider === 'off') {
      showToast?.('Choose My Firebase (FCM) or OneSignal first.', 'info');
      return;
    }
    if (
      settings.provider === 'onesignal' &&
      !isValidOneSignalAppId(settings.oneSignalAppId)
    ) {
      showToast?.('Enter a valid OneSignal App ID (UUID format) first.', 'error');
      return;
    }

    setIsTesting(true);
    try {
      const perm = await requestBrowserPushPermission();
      if (!perm.ok) {
        updateAndSave({ permission: perm.permission });
        showToast?.(perm.error || 'Notifications permission not granted.', 'error');
        return;
      }

      let fcmToken = settings.fcmToken;
      if (settings.provider === 'fcm') {
        const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY || '';
        const tokenRes = await tryAcquireFcmToken(vapidKey);
        if (tokenRes.ok && tokenRes.token) {
          fcmToken = tokenRes.token;
        }
      }

      const providerLabel =
        settings.provider === 'fcm' ? 'Firebase Cloud Messaging (FCM)' : 'OneSignal';
      const notifRes = await sendTestPushNotification({
        title: 'FinTrack AI Alerts Active',
        body: `Test notification via ${providerLabel}. Budget & bill alerts are ready.`,
      });

      updateAndSave({
        fcmToken,
        permission: getNotificationPermissionState(),
      });

      if (notifRes.ok) {
        showToast?.('Test push notification sent!', 'success');
      } else {
        showToast?.(notifRes.error || 'Could not display notification.', 'error');
      }
    } finally {
      setIsTesting(false);
    }
  };

  const oneSignalTrimmed = settings.oneSignalAppId.trim();
  const showOneSignalWarning =
    settings.provider === 'onesignal' &&
    oneSignalTrimmed.length > 0 &&
    !isValidOneSignalAppId(oneSignalTrimmed);

  return (
    <motion.section
      className="profile-card pn-card"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.07, ease: [0.22, 1, 0.36, 1] }}
    >
      <button
        type="button"
        className="pn-accordion-head"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
      >
        <span className="pn-accordion-title-wrap">
          <Bell size={17} className={settings.provider !== 'off' ? 'pn-bell-active' : ''} />
          <span className="pn-accordion-title">Push Notifications</span>
        </span>
        {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>

      {expanded && (
        <div className="pn-body">
          {/* 3-Option Provider Radio Cards */}
          <div className="pn-provider-grid" role="radiogroup" aria-label="Push Notifications Provider">
            {PROVIDERS.map((opt) => {
              const selected = settings.provider === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  className={`pn-provider-option ${selected ? 'is-selected' : ''}`}
                  onClick={() => handleSelectProvider(opt.id)}
                >
                  <span className={`pn-radio-dot ${selected ? 'is-selected' : ''}`} aria-hidden="true" />
                  <span className="pn-provider-label">{opt.label}</span>
                </button>
              );
            })}
          </div>

          {/* ONESIGNAL APP ID */}
          <div className={`pn-field-block ${settings.provider === 'onesignal' ? 'is-active' : ''}`}>
            <label className="pn-mono-label" htmlFor="pn-onesignal-app-id">
              ONESIGNAL APP ID
            </label>
            <input
              id="pn-onesignal-app-id"
              type="text"
              className={`pn-text-input ${showOneSignalWarning ? 'is-invalid' : ''}`}
              value={settings.oneSignalAppId}
              onChange={handleOneSignalChange}
              placeholder="XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX"
              spellCheck="false"
              autoComplete="off"
            />
            {showOneSignalWarning && (
              <span className="pn-field-error">
                Enter a valid UUID (example: 12345678-1234-1234-1234-1234567890ab).
              </span>
            )}
          </div>

          {/* GOOGLE-SERVICES.JSON */}
          <div className={`pn-field-block ${settings.provider === 'fcm' ? 'is-active' : ''}`}>
            <label className="pn-mono-label" htmlFor="pn-google-services-file">
              GOOGLE-SERVICES.JSON
            </label>
            <div className="pn-file-box">
              <input
                ref={fileInputRef}
                id="pn-google-services-file"
                type="file"
                accept=".json,application/json"
                onChange={handleGoogleServicesUpload}
                className="pn-file-native"
              />
              <button
                type="button"
                className="pn-choose-file-btn"
                onClick={() => fileInputRef.current?.click()}
              >
                Choose File
              </button>
              <span className="pn-file-status">
                {settings.googleServicesFileName || 'No file chosen'}
              </span>
              {settings.googleServicesFileName && (
                <button
                  type="button"
                  className="pn-file-clear-btn"
                  onClick={handleClearFile}
                  aria-label="Remove google-services.json"
                  title="Remove file"
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
            {fileError && <span className="pn-field-error">{fileError}</span>}

            {settings.googleServicesMeta?.projectId && (
              <div className="pn-meta-pill">
                <CheckCircle2 size={14} />
                <span>
                  Project: <strong>{settings.googleServicesMeta.projectId}</strong>
                  {settings.googleServicesMeta.packageName
                    ? ` · ${settings.googleServicesMeta.packageName}`
                    : ''}
                </span>
              </div>
            )}
          </div>

          {/* Enable / Test Action Row */}
          {settings.provider !== 'off' && (
            <div className="pn-footer-row">
              <span className="pn-perm-status">
                Browser alerts:{' '}
                <strong>
                  {settings.permission === 'granted'
                    ? 'Enabled'
                    : settings.permission === 'denied'
                    ? 'Blocked'
                    : settings.permission === 'unsupported'
                    ? 'Unavailable'
                    : 'Not enabled'}
                </strong>
              </span>
              <button
                type="button"
                className="pn-test-btn"
                onClick={handleEnableAndTest}
                disabled={isTesting}
              >
                <Send size={14} />
                <span>{isTesting ? 'Sending…' : 'Test Notification'}</span>
              </button>
            </div>
          )}
        </div>
      )}
    </motion.section>
  );
}
