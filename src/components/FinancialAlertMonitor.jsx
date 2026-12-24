import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, Mail, Send, X } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { GmailAuthError, sendGmailEmail } from '../utils/gmailClient';

export default function FinancialAlertMonitor() {
  const {
    isLoggedIn,
    pendingGmailAlert,
    alertModalOpen,
    setAlertModalOpen,
    dismissPendingGmailAlert,
    clearPendingGmailAlertBanner,
    markGmailAlertSent,
    balanceHealthStatus,
    alertQuotaStatus,
    hasGmailToken,
    gmailAccessToken,
    invalidateGmailToken,
    loginWithGoogle,
    showToast,
  } = useFinance();

  const [recipient, setRecipient] = useState('');
  const [subject, setSubject] = useState('');
  const [bodyText, setBodyText] = useState('');
  const [sending, setSending] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!pendingGmailAlert) return;
    setRecipient(pendingGmailAlert.recipientEmail || '');
    setSubject(pendingGmailAlert.subject || 'FinTrack Financial Alert');
    setBodyText(pendingGmailAlert.bodyText || '');
    setErrorMsg('');
  }, [pendingGmailAlert]);

  useEffect(() => {
    if (!alertModalOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape' && !sending) {
        dismissPendingGmailAlert();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [alertModalOpen, sending, dismissPendingGmailAlert]);

  if (!isLoggedIn || !pendingGmailAlert) {
    return null;
  }

  const cap = alertQuotaStatus?.cap || 3;
  const countsMap = alertQuotaStatus?.counts || {};
  const targetKeys = Array.isArray(pendingGmailAlert.targetAccountKeys) && pendingGmailAlert.targetAccountKeys.length > 0
    ? pendingGmailAlert.targetAccountKeys
    : (alertQuotaStatus?.targetAccountKeys || []);
  const eligibleTargetKeys = targetKeys.filter((k) => Number(countsMap[k] || 0) < cap);
  const isCapReached = targetKeys.length > 0 ? eligibleTargetKeys.length === 0 : Boolean(alertQuotaStatus?.isCapReached);
  const usedToday = targetKeys.length > 0
    ? (eligibleTargetKeys.length > 0
        ? Math.max(...eligibleTargetKeys.map((k) => Number(countsMap[k] || 0)))
        : Math.max(...targetKeys.map((k) => Number(countsMap[k] || 0))))
    : (alertQuotaStatus?.usedToday || 0);
  const remainingToday = Math.max(0, cap - usedToday);

  const handleConnectGoogle = async () => {
    setConnecting(true);
    setErrorMsg('');
    const res = await loginWithGoogle({ navigateAfter: false });
    setConnecting(false);
    if (res?.success && res.accessToken) {
      showToast('Gmail authorized! Review details and click Confirm & Send.', 'success');
    } else if (res?.success && !res.accessToken) {
      setErrorMsg('Google signed in, but Gmail send permission was not granted. Please try again and allow Gmail access.');
    } else if (res?.error) {
      setErrorMsg(res.error);
    }
  };

  const handleSendConfirmed = async (e) => {
    e.preventDefault();
    if (isCapReached) {
      setErrorMsg(`Daily limit reached (${cap}/${cap} alert emails sent today for this account).`);
      return;
    }
    const cleanTo = recipient.trim();
    if (!cleanTo || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanTo)) {
      setErrorMsg('Please enter a valid recipient email address.');
      return;
    }
    if (!subject.trim() || !bodyText.trim()) {
      setErrorMsg('Subject and message body are required.');
      return;
    }
    if (!gmailAccessToken) {
      setErrorMsg('Please sign in with Google below to authorize Gmail sending.');
      return;
    }

    setSending(true);
    setErrorMsg('');
    try {
      await sendGmailEmail(gmailAccessToken, {
        to: cleanTo,
        subject: subject.trim(),
        bodyText: bodyText.trim(),
      });
      markGmailAlertSent(pendingGmailAlert.signature, eligibleTargetKeys.length > 0 ? eligibleTargetKeys : targetKeys);
      showToast(`Alert sent via Gmail to ${cleanTo}`, 'success', 4500);
    } catch (err) {
      if (err instanceof GmailAuthError) {
        invalidateGmailToken();
      }
      const msg = err instanceof Error ? err.message : 'Failed to send Gmail alert.';
      setErrorMsg(msg);
      showToast(msg, 'error', 4500);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <AnimatePresence>
        {!alertModalOpen && !isCapReached && (
          <motion.div
            className="fam-banner"
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
          >
            <div className="fam-banner-icon" aria-hidden="true">
              <AlertTriangle size={17} />
            </div>
            <div className="fam-banner-copy">
              <strong>
                {pendingGmailAlert.isLowBalance && pendingGmailAlert.isLowHealthScore
                  ? 'Low Balance & Low Health Score Alert'
                  : pendingGmailAlert.isLowBalance
                    ? 'Low Balance Alert Detected'
                    : 'Low Financial Health Score'}
              </strong>
              <span>{pendingGmailAlert.reasons?.[0] || 'Financial threshold triggered.'}</span>
            </div>
            <button
              type="button"
              className="fam-banner-action"
              onClick={() => setAlertModalOpen(true)}
            >
              <Mail size={14} />
              <span>Send Gmail</span>
            </button>
            <button
              type="button"
              className="fam-banner-close"
              onClick={clearPendingGmailAlertBanner}
              aria-label="Dismiss financial alert"
            >
              <X size={15} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {alertModalOpen && (
          <motion.div
            className="bank-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !sending && dismissPendingGmailAlert()}
          >
            <motion.form
              className="bank-modal fam-modal"
              role="dialog"
              aria-modal="true"
              aria-label="Confirm Gmail Balance and Health Alert"
              initial={{ opacity: 0, y: 20, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.97 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSendConfirmed}
            >
              <div className="bank-modal-head">
                <div className="fam-modal-title-wrap">
                  <span className="fam-modal-badge">
                    <AlertTriangle size={15} />
                  </span>
                  <h3>Send Financial Alert via Gmail</h3>
                </div>
                <button
                  type="button"
                  className="bank-mini-btn"
                  disabled={sending}
                  onClick={dismissPendingGmailAlert}
                  aria-label="Close alert dialog"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="fam-reasons-box">
                <div className="fam-reasons-chips">
                  {pendingGmailAlert.isLowBalance && (
                    <span className="bank-status-pill is-alert">Low Balance Alert</span>
                  )}
                  {pendingGmailAlert.isLowHealthScore && (
                    <span className="bank-status-pill is-alert">
                      Health: {balanceHealthStatus?.healthScore ?? 0}/100
                    </span>
                  )}
                  <span className={`bank-status-pill ${isCapReached ? 'is-alert' : 'is-healthy'}`}>
                    Alerts today: {usedToday}/{cap} ({remainingToday} left)
                  </span>
                </div>
                {pendingGmailAlert.reasons?.length > 0 && (
                  <ul className="fam-reasons-list">
                    {pendingGmailAlert.reasons.map((reason, idx) => (
                      <li key={idx}>{reason}</li>
                    ))}
                  </ul>
                )}
              </div>

              {isCapReached && (
                <div className="gmail-alert-banner is-error" role="status">
                  <span>Daily limit reached ({cap}/{cap} alert emails sent for this account today). Resets tomorrow.</span>
                </div>
              )}

              {errorMsg && (
                <div className="gmail-alert-banner is-error" role="alert">
                  <span>{errorMsg}</span>
                </div>
              )}

              <label className="bank-field">
                <span>Recipient (To)</span>
                <input
                  type="email"
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  placeholder="your-email@gmail.com"
                  required
                />
              </label>

              <label className="bank-field">
                <span>Subject</span>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  maxLength={140}
                  required
                />
              </label>

              <label className="bank-field">
                <span>Alert Message</span>
                <textarea
                  rows={6}
                  value={bodyText}
                  onChange={(e) => setBodyText(e.target.value)}
                  required
                />
              </label>

              {!hasGmailToken ? (
                <div className="fam-auth-prompt">
                  <p>Connect your Google account once this session to confirm and send alerts (max 3/day per account).</p>
                  <button
                    type="button"
                    className="gsi-material-button"
                    onClick={handleConnectGoogle}
                    disabled={connecting || isCapReached}
                  >
                    <div className="gsi-material-button-state" />
                    <div className="gsi-material-button-content-wrapper">
                      <div className="gsi-material-button-icon">
                        <svg viewBox="0 0 48 48" style={{ display: 'block' }} aria-hidden="true">
                          <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                          <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                          <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                          <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                          <path fill="none" d="M0 0h48v48H0z" />
                        </svg>
                      </div>
                      <span className="gsi-material-button-contents">
                        {connecting ? 'Connecting Gmail…' : 'Sign in with Google to Send'}
                      </span>
                    </div>
                  </button>
                </div>
              ) : (
                <div className="bank-modal-actions">
                  <button
                    type="button"
                    className="bank-secondary-btn"
                    disabled={sending}
                    onClick={dismissPendingGmailAlert}
                  >
                    Later
                  </button>
                  <button
                    type="submit"
                    className="bank-primary-btn"
                    disabled={sending || isCapReached}
                  >
                    <Send size={15} />
                    <span>
                      {isCapReached
                        ? `Limit Reached (${cap}/${cap})`
                        : sending
                          ? 'Sending…'
                          : 'Confirm & Send Gmail Alert'}
                    </span>
                  </button>
                </div>
              )}
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
