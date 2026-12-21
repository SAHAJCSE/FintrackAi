import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Delete, Lock, ShieldCheck, X } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];

function PinPadBody({
  title,
  subtitle,
  value,
  error,
  shakeKey,
  success,
  onDigit,
  onBackspace,
}) {
  return (
    <div className="pin-pad-body">
      <motion.div
        className={`pin-lock-icon ${success ? 'is-success' : error ? 'is-error' : ''}`}
        initial={{ scale: 0.85, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 360, damping: 24 }}
      >
        {success ? <ShieldCheck size={28} strokeWidth={2.1} /> : <Lock size={26} strokeWidth={2.1} />}
      </motion.div>

      <h2 className="pin-lock-title">{title}</h2>
      {subtitle && <p className="pin-lock-subtitle">{subtitle}</p>}

      <motion.div
        key={shakeKey}
        className="pin-dots"
        aria-label={`${value.length} of 4 digits entered`}
        animate={error ? { x: [0, -10, 10, -7, 7, -3, 3, 0] } : { x: 0 }}
        transition={{ duration: 0.36 }}
      >
        {[0, 1, 2, 3].map((idx) => {
          const filled = idx < value.length;
          return (
            <motion.span
              key={idx}
              className={`pin-dot ${filled ? 'is-filled' : ''} ${error ? 'is-error' : ''} ${success ? 'is-success' : ''}`}
              animate={{ scale: filled ? 1.15 : 1 }}
              transition={{ type: 'spring', stiffness: 520, damping: 24 }}
            />
          );
        })}
      </motion.div>

      <p className={`pin-feedback ${error ? 'is-error' : success ? 'is-success' : ''}`}>
        {error || (success ? 'Unlocked!' : '\u00A0')}
      </p>

      <div className="pin-keypad" role="group" aria-label="PIN keypad">
        {DIGITS.map((key, i) => {
          if (key === '') return <span key={`empty-${i}`} className="pin-key-spacer" aria-hidden="true" />;
          if (key === 'del') {
            return (
              <motion.button
                key="del"
                type="button"
                className="pin-key pin-key-action"
                whileTap={{ scale: 0.9 }}
                onClick={onBackspace}
                aria-label="Delete digit"
                disabled={value.length === 0 || success}
              >
                <Delete size={22} />
              </motion.button>
            );
          }
          return (
            <motion.button
              key={key}
              type="button"
              className="pin-key"
              whileTap={{ scale: 0.9 }}
              onClick={() => onDigit(key)}
              disabled={value.length >= 4 || success}
            >
              {key}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Full-screen animated 4-digit PIN lock overlay shown when app is locked.
 */
export default function PinLockGate() {
  const { isLoggedIn, isAppLocked, verifyPin, unlockApp, logout, currentUser, profilePhoto } = useFinance();
  const [digits, setDigits] = useState('');
  const [error, setError] = useState('');
  const [shakeKey, setShakeKey] = useState(0);
  const [unlocked, setUnlocked] = useState(false);

  useEffect(() => {
    if (!isAppLocked) {
      setDigits('');
      setError('');
      setUnlocked(false);
    }
  }, [isAppLocked]);

  useEffect(() => {
    if (!isLoggedIn || !isAppLocked || unlocked) return;
    const onKeyDown = (e) => {
      if (/^\d$/.test(e.key)) {
        setDigits((prev) => (prev.length < 4 ? prev + e.key : prev));
        setError('');
      } else if (e.key === 'Backspace') {
        setDigits((prev) => prev.slice(0, -1));
        setError('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isLoggedIn, isAppLocked, unlocked]);

  useEffect(() => {
    if (digits.length !== 4 || !isAppLocked) return;
    const timer = window.setTimeout(() => {
      if (verifyPin(digits)) {
        setUnlocked(true);
        setError('');
        window.setTimeout(() => {
          unlockApp();
        }, 320);
      } else {
        setError('Incorrect PIN. Try again.');
        setShakeKey((k) => k + 1);
        window.setTimeout(() => setDigits(''), 260);
      }
    }, 100);
    return () => window.clearTimeout(timer);
  }, [digits, isAppLocked, verifyPin, unlockApp]);

  return (
    <AnimatePresence>
      {isLoggedIn && isAppLocked && (
        <motion.div
          className="pin-lock-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.04 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          role="dialog"
          aria-modal="true"
          aria-label="App PIN Lock"
        >
          <motion.div
            className="pin-lock-card"
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          >
            <div className="pin-lock-user">
              <div className="pin-lock-avatar">
                {profilePhoto ? (
                  <img src={profilePhoto} alt={currentUser?.name || 'User'} />
                ) : (
                  <span>{currentUser?.name ? currentUser.name.charAt(0).toUpperCase() : 'U'}</span>
                )}
              </div>
              <span className="pin-lock-name">{currentUser?.name || 'Welcome back'}</span>
            </div>

            <PinPadBody
              title="Enter PIN"
              subtitle="Enter your 4-digit passcode to unlock"
              value={digits}
              error={error}
              shakeKey={shakeKey}
              success={unlocked}
              onDigit={(d) => {
                if (digits.length < 4 && !unlocked) {
                  setDigits((p) => p + d);
                  setError('');
                }
              }}
              onBackspace={() => {
                setDigits((p) => p.slice(0, -1));
                setError('');
              }}
            />

            <button
              type="button"
              className="pin-lock-logout"
              onClick={logout}
            >
              Sign out instead
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * Reusable modal popup for setting / changing / verifying a 4-digit PIN from ProfilePage.
 * mode: 'setup' | 'verify-disable' | 'change'
 */
export function PinKeypadModal({ open, mode = 'setup', onClose, onComplete, verifyPin }) {
  const [step, setStep] = useState('enter'); // 'verify-current' | 'enter' | 'confirm'
  const [firstPin, setFirstPin] = useState('');
  const [digits, setDigits] = useState('');
  const [error, setError] = useState('');
  const [shakeKey, setShakeKey] = useState(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (open) {
      setStep(mode === 'verify-disable' || mode === 'change' ? 'verify-current' : 'enter');
      setFirstPin('');
      setDigits('');
      setError('');
      setDone(false);
    }
  }, [open, mode]);

  useEffect(() => {
    if (!open || done || digits.length !== 4) return;
    const timer = window.setTimeout(() => {
      if (step === 'verify-current') {
        if (verifyPin && verifyPin(digits)) {
          if (mode === 'verify-disable') {
            setDone(true);
            window.setTimeout(() => onComplete?.(null), 260);
          } else {
            setStep('enter');
            setDigits('');
            setError('');
          }
        } else {
          setError('Current PIN is incorrect.');
          setShakeKey((k) => k + 1);
          window.setTimeout(() => setDigits(''), 260);
        }
      } else if (step === 'enter') {
        setFirstPin(digits);
        setDigits('');
        setError('');
        setStep('confirm');
      } else if (step === 'confirm') {
        if (digits === firstPin) {
          setDone(true);
          window.setTimeout(() => onComplete?.(digits), 260);
        } else {
          setError('PINs do not match. Try again.');
          setShakeKey((k) => k + 1);
          window.setTimeout(() => {
            setDigits('');
            setFirstPin('');
            setStep('enter');
          }, 340);
        }
      }
    }, 100);
    return () => window.clearTimeout(timer);
  }, [digits, open, done, step, firstPin, mode, verifyPin, onComplete]);

  const meta =
    step === 'verify-current'
      ? {
          title: mode === 'verify-disable' ? 'Disable PIN Lock' : 'Verify Current PIN',
          subtitle: 'Enter your current 4-digit PIN',
        }
      : step === 'confirm'
      ? { title: 'Confirm PIN', subtitle: 'Re-enter your 4-digit PIN to save' }
      : { title: 'Set 4-Digit PIN', subtitle: 'Choose a passcode to lock your app' };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="pin-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="pin-modal-dialog"
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 18 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={meta.title}
          >
            <button
              type="button"
              className="pin-modal-close"
              onClick={onClose}
              aria-label="Close PIN dialog"
            >
              <X size={18} />
            </button>

            <PinPadBody
              title={meta.title}
              subtitle={meta.subtitle}
              value={digits}
              error={error}
              shakeKey={shakeKey}
              success={done}
              onDigit={(d) => {
                if (digits.length < 4 && !done) {
                  setDigits((p) => p + d);
                  setError('');
                }
              }}
              onBackspace={() => {
                setDigits((p) => p.slice(0, -1));
                setError('');
              }}
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
