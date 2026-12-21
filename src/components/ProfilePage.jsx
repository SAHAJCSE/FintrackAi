import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Camera,
  Calendar,
  Check,
  KeyRound,
  Lock,
  LogOut,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { PinKeypadModal } from './PinLockGate';
import { PWAInstallButton } from './PWAControls';

function formatCreatedAt(dateStr) {
  if (!dateStr) return 'Recently joined';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return 'Recently joined';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export default function ProfilePage() {
  const {
    currentUser,
    profilePhoto,
    updateProfilePhoto,
    updateUserProfile,
    pinEnabled,
    setPinCode,
    disablePin,
    verifyPin,
    lockApp,
    logout,
    showToast,
  } = useFinance();

  const fileInputRef = useRef(null);
  const [name, setName] = useState(currentUser?.name || '');
  const [pendingPhoto, setPendingPhoto] = useState(profilePhoto || '');
  const [savedFlag, setSavedFlag] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinModalMode, setPinModalMode] = useState('setup');

  useEffect(() => {
    setName(currentUser?.name || '');
  }, [currentUser?.name]);

  useEffect(() => {
    setPendingPhoto(profilePhoto || '');
  }, [profilePhoto]);

  const isDirty =
    name.trim() !== (currentUser?.name || '').trim() ||
    pendingPhoto !== (profilePhoto || '');

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      showToast?.('Please choose an image smaller than 2MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPendingPhoto(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = (e) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      showToast?.('Please enter your username.', 'error');
      return;
    }

    const res = updateUserProfile({ name: cleanName });
    if (!res?.success) {
      showToast?.(res?.error || 'Could not save profile.', 'error');
      return;
    }

    if (pendingPhoto !== (profilePhoto || '')) {
      updateProfilePhoto(pendingPhoto);
    }

    setSavedFlag(true);
    showToast?.('Profile changes saved!', 'success');
    window.setTimeout(() => setSavedFlag(false), 1800);
  };

  const handleTogglePin = () => {
    if (pinEnabled) {
      setPinModalMode('verify-disable');
      setPinModalOpen(true);
    } else {
      setPinModalMode('setup');
      setPinModalOpen(true);
    }
  };

  const handlePinComplete = (newPin) => {
    setPinModalOpen(false);
    if (pinModalMode === 'verify-disable') {
      disablePin();
      showToast?.('PIN lock turned off.', 'info');
    } else if (newPin) {
      setPinCode(newPin);
      showToast?.(
        pinModalMode === 'change' ? '4-digit PIN updated!' : '4-digit PIN lock enabled!',
        'success'
      );
    }
  };

  const initials = (name || currentUser?.name || 'U').trim().charAt(0).toUpperCase();

  return (
    <div className="profile-page">
      <div className="profile-shell">
        <header className="profile-header">
          <h1 className="profile-title">Profile</h1>
        </header>

        {/* Identity Card */}
        <motion.form
          className="profile-card"
          onSubmit={handleSave}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="profile-avatar-section">
            <div className="profile-avatar-wrap">
              <button
                type="button"
                className="profile-avatar-btn"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Change profile photo"
                title="Change profile photo"
              >
                {pendingPhoto ? (
                  <img src={pendingPhoto} alt={name || 'Profile'} className="profile-avatar-img" />
                ) : (
                  <span className="profile-avatar-initial">{initials}</span>
                )}
                <span className="profile-avatar-cam" aria-hidden="true">
                  <Camera size={15} strokeWidth={2.2} />
                </span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                style={{ display: 'none' }}
              />
            </div>

            <div className="profile-identity-meta">
              <strong className="profile-display-name">{name.trim() || currentUser?.name || 'User'}</strong>
              <span className="profile-created-pill">
                <Calendar size={13} />
                <span>Joined {formatCreatedAt(currentUser?.createdAt)}</span>
              </span>
            </div>
          </div>

          <div className="profile-field-group">
            <label className="profile-field" htmlFor="profile-username">
              <span className="profile-field-label">
                <User size={14} />
                Username
              </span>
              <input
                id="profile-username"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your name"
                maxLength={50}
                autoComplete="name"
              />
            </label>

            <div className="profile-readonly-row">
              <span className="profile-readonly-label">
                <Calendar size={14} />
                Created at
              </span>
              <span className="profile-readonly-val">
                {formatCreatedAt(currentUser?.createdAt)}
              </span>
            </div>
          </div>

          <button
            type="submit"
            className={`profile-save-btn ${savedFlag ? 'is-saved' : ''}`}
            disabled={!isDirty && !savedFlag}
          >
            {savedFlag ? (
              <>
                <Check size={17} strokeWidth={2.5} />
                <span>Saved</span>
              </>
            ) : (
              <span>Save Changes</span>
            )}
          </button>
        </motion.form>

        {/* Security / PIN Lock Card */}
        <motion.section
          className="profile-card"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="profile-security-row">
            <div className="profile-security-info">
              <span className={`profile-sec-icon ${pinEnabled ? 'is-on' : ''}`}>
                {pinEnabled ? <ShieldCheck size={20} /> : <Lock size={20} />}
              </span>
              <div>
                <h2 className="profile-sec-title">4-Digit PIN Lock</h2>
                <p className="profile-sec-desc">
                  {pinEnabled
                    ? 'Enabled — passcode required to unlock app'
                    : 'Protect your finances with a 4-digit passcode'}
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={pinEnabled}
              aria-label="Toggle 4-digit PIN lock"
              className={`profile-toggle ${pinEnabled ? 'is-on' : ''}`}
              onClick={handleTogglePin}
            >
              <span className="profile-toggle-thumb" />
            </button>
          </div>

          {pinEnabled && (
            <div className="profile-pin-actions">
              <button
                type="button"
                className="profile-secondary-btn"
                onClick={() => {
                  setPinModalMode('change');
                  setPinModalOpen(true);
                }}
              >
                <KeyRound size={15} />
                <span>Change PIN</span>
              </button>
              <button
                type="button"
                className="profile-secondary-btn"
                onClick={lockApp}
              >
                <Lock size={15} />
                <span>Lock Now</span>
              </button>
            </div>
          )}
        </motion.section>

        {/* In-App PWA Install Action (auto-hides when installed) */}
        <PWAInstallButton className="is-profile" />

        {/* Logout Action */}
        <motion.button
          type="button"
          className="profile-logout-btn"
          whileTap={{ scale: 0.98 }}
          onClick={logout}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.1 }}
        >
          <LogOut size={17} />
          <span>Logout</span>
        </motion.button>
      </div>

      <PinKeypadModal
        open={pinModalOpen}
        mode={pinModalMode}
        verifyPin={verifyPin}
        onClose={() => setPinModalOpen(false)}
        onComplete={handlePinComplete}
      />
    </div>
  );
}
