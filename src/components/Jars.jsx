import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronLeft,
  Plus,
  Trash2,
  Volume2,
  VolumeX,
  PartyPopper,
  X,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { formatCurrency } from '../utils/finance';
import { validateAmount, validateRequiredText } from '../utils/validation';
import MoneyJar3D from './MoneyJar3D';
import './Jars.css';

const COLORS = ['#d9a03b', '#29b465', '#60a5fa', '#f472b6', '#a78bfa', '#fb923c'];
const QUICK_AMOUNTS = [100, 500, 1000, 2500];

export default function Jars() {
  const finance = useFinance();
  const jars = finance?.jars || [];
  const currency = finance?.currency || 'INR';
  const theme = finance?.theme || 'light';
  const showToast = finance?.showToast;
  const updateJar = finance?.updateJar;
  const depositToJar = finance?.depositToJar;
  const addJar = finance?.addJar;
  const deleteJar = finance?.deleteJar;

  const [selectedJarId, setSelectedJarId] = useState(() => jars[0]?.id || null);
  const [showAddPanel, setShowAddPanel] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [customAmount, setCustomAmount] = useState('');
  const [soundEnabled, setSoundEnabled] = useState(true);

  // 3D animation triggers
  const [depositPulse, setDepositPulse] = useState(0);
  const [celebratePulse, setCelebratePulse] = useState(0);
  const [depositPopText, setDepositPopText] = useState(null);

  // Create form state
  const [newName, setNewName] = useState('');
  const [newTarget, setNewTarget] = useState('');
  const [newEmoji, setNewEmoji] = useState('🎮');

  const activeJar = useMemo(() => {
    if (!jars.length) return null;
    return jars.find((j) => j.id === selectedJarId) || jars[0];
  }, [jars, selectedJarId]);

  const totalSaved = useMemo(
    () => jars.reduce((sum, j) => sum + (Number(j.saved) || 0), 0),
    [jars]
  );

  const saved = Number(activeJar?.saved) || 0;
  const target = Math.max(0, Number(activeJar?.target) || 0);
  const pct = target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0;
  const progressRatio = target > 0 ? Math.min(1, saved / target) : 0;
  const isComplete = target > 0 && saved >= target;

  const triggerPopBanner = (label) => {
    setDepositPopText(label);
    window.setTimeout(() => {
      setDepositPopText((prev) => (prev === label ? null : prev));
    }, 1450);
  };

  const applyDeposit = (amount) => {
    if (!activeJar) return;
    const rounded = Math.round(Number(amount) || 0);
    if (rounded === 0) return;

    const prevSaved = Number(activeJar.saved) || 0;
    const nextSaved = Math.max(0, prevSaved + rounded);

    if (depositToJar) {
      depositToJar(activeJar.id, rounded);
    } else if (updateJar) {
      updateJar(activeJar.id, nextSaved);
    }

    if (rounded > 0) {
      setDepositPulse((p) => p + 1);
      triggerPopBanner(`+${formatCurrency(rounded, currency)}`);
      if (target > 0 && prevSaved < target && nextSaved >= target) {
        setCelebratePulse((p) => p + 1);
        showToast?.(`🎉 Goal reached: ${activeJar.name}!`, 'success');
      } else {
        showToast?.(`Added ${formatCurrency(rounded, currency)} to ${activeJar.name}`, 'success');
      }
    } else {
      showToast?.(`Withdrew ${formatCurrency(Math.abs(rounded), currency)} from ${activeJar.name}`, 'info');
    }
  };

  const handleCustomSubmit = (e) => {
    e.preventDefault();
    const check = validateAmount(customAmount, 'Amount');
    if (!check.valid) {
      showToast?.(check.error, 'error');
      return;
    }
    applyDeposit(check.value);
    setCustomAmount('');
    setShowAddPanel(false);
  };

  const handleCreateJar = (e) => {
    e.preventDefault();
    const nameCheck = validateRequiredText(newName, 'Jar name');
    if (!nameCheck.valid) {
      showToast?.(nameCheck.error, 'error');
      return;
    }
    const targetCheck = validateAmount(newTarget, 'Target amount');
    if (!targetCheck.valid) {
      showToast?.(targetCheck.error, 'error');
      return;
    }

    const newId = `jar_${Date.now()}`;
    if (addJar) {
      addJar({
        id: newId,
        name: nameCheck.value,
        emoji: newEmoji,
        target: targetCheck.value,
        saved: 0,
        color: COLORS[jars.length % COLORS.length],
      });
    }
    setSelectedJarId(newId);
    setNewName('');
    setNewTarget('');
    setNewEmoji('🎯');
    setShowCreateForm(false);
    setShowAddPanel(false);
    showToast?.(`Created jar "${nameCheck.value}"`, 'success');
  };

  const handleDeleteActive = () => {
    if (!activeJar || !deleteJar) return;
    const remaining = jars.filter((j) => j.id !== activeJar.id);
    deleteJar(activeJar.id);
    setSelectedJarId(remaining[0]?.id || null);
    setShowAddPanel(false);
  };

  return (
    <div className={`mj-page ${theme === 'light' ? 'is-light' : 'is-dark'}`}>
      <div className="mj-shell">
        {/* Clean Reference Header */}
        <header className="mj-header">
          <button
            type="button"
            className="mj-icon-btn"
            onClick={() => finance.navigateTo('dashboard', '/dashboard')}
            aria-label="Back to dashboard"
          >
            <ChevronLeft size={22} strokeWidth={2.2} />
          </button>

          <h1 className="mj-header-title">Savings Jar</h1>

          <div className="mj-header-actions">
            <button
              type="button"
              className="mj-icon-btn"
              onClick={() => setSoundEnabled((v) => !v)}
              aria-label={soundEnabled ? 'Mute coin sound' : 'Unmute coin sound'}
              title={soundEnabled ? 'Mute coin sound' : 'Unmute coin sound'}
            >
              {soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
            </button>
            <button
              type="button"
              className="mj-add-circle-btn"
              onClick={() => setShowCreateForm(true)}
              aria-label="Create new savings jar"
              title="New savings jar"
            >
              <Plus size={20} strokeWidth={2.6} />
            </button>
          </div>
        </header>

        {/* Interactive 3D Glass Jar Hero */}
        <section className="mj-hero-stage" data-no-swipe="true">
          <AnimatePresence>
            {depositPopText && (
              <motion.div
                key={depositPopText + depositPulse}
                className="mj-deposit-pop"
                initial={{ opacity: 0, x: '-50%', y: 12, scale: 0.88 }}
                animate={{ opacity: 1, x: '-50%', y: -6, scale: 1 }}
                exit={{ opacity: 0, x: '-50%', y: -28, scale: 0.94 }}
                transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              >
                {depositPopText}
              </motion.div>
            )}
          </AnimatePresence>

          <MoneyJar3D
            progress={activeJar ? progressRatio : 0.25}
            currency={currency}
            theme={theme}
            depositPulse={depositPulse}
            celebratePulse={celebratePulse}
            soundEnabled={soundEnabled}
          />

          {/* Curved Drag-to-Rotate Guide */}
          <div className="mj-rotate-hint" aria-hidden="true">
            <svg className="mj-rotate-arc" viewBox="0 0 220 34" fill="none">
              <path
                d="M18 10 C 48 31, 172 31, 202 10"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
              <path
                d="M194 7 L 204 10 L 198 19"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M101 25 L 110 29 L 101 33"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>Drag to rotate</span>
          </div>
        </section>

        {/* Create Jar Modal Popup */}
        <AnimatePresence>
          {showCreateForm && (
            <motion.div
              className="mj-modal-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowCreateForm(false)}
            >
              <motion.form
                className="mj-modal-dialog"
                initial={{ opacity: 0, scale: 0.94, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.94, y: 20 }}
                transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                onSubmit={handleCreateJar}
                onClick={(e) => e.stopPropagation()}
                noValidate
                role="dialog"
                aria-modal="true"
                aria-label="Create a savings jar"
              >
                <div className="mj-modal-head">
                  <h2>Create a savings jar</h2>
                  <button
                    type="button"
                    className="mj-modal-close"
                    onClick={() => setShowCreateForm(false)}
                    aria-label="Close modal"
                  >
                    <X size={18} />
                  </button>
                </div>
                <div className="mj-create-fields">
                  <label className="is-wide">
                    Goal name
                    <input
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="e.g. PlayStation 5 Pro, Goa Trip"
                      required
                      autoFocus
                    />
                  </label>
                  <label>
                    Target amount
                    <input
                      type="number"
                      min="1"
                      value={newTarget}
                      onChange={(e) => setNewTarget(e.target.value)}
                      placeholder="50000"
                      required
                    />
                  </label>
                  <label>
                    Icon
                    <select value={newEmoji} onChange={(e) => setNewEmoji(e.target.value)}>
                      {['🎮', '🎯', '✈️', '🏍️', '📱', '🎓', '💍', '🏡', '🎁', '🛡️', '💻', '🏖️'].map((em) => (
                        <option key={em} value={em}>{em}</option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="mj-create-actions">
                  <button type="button" className="mj-btn-ghost" onClick={() => setShowCreateForm(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="mj-btn-solid">
                    Create Jar
                  </button>
                </div>
              </motion.form>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Goal Sheet Card (Exact Reference Design) */}
        {activeJar ? (
          <section className="mj-sheet-card" aria-label={activeJar.name}>
            <div className="mj-sheet-head">
              <h2 className="mj-goal-title">{activeJar.name}</h2>
              {jars.length > 0 && (
                <button
                  type="button"
                  className="mj-goal-delete"
                  onClick={handleDeleteActive}
                  aria-label={`Delete ${activeJar.name}`}
                  title={`Delete ${activeJar.name}`}
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>

            <div className="mj-amount-row">
              <div className="mj-amount-main">
                <strong>{formatCurrency(saved, currency)}</strong>
                <span>{isComplete ? `/ ${formatCurrency(target, currency)} saved` : `of ${formatCurrency(target, currency)} saved`}</span>
              </div>
              <span className={`mj-pct-label ${isComplete ? 'is-complete' : ''}`}>
                {pct}%
              </span>
            </div>

            <div className="mj-progress-track">
              <motion.div
                className={`mj-progress-fill ${isComplete ? 'is-complete' : ''}`}
                initial={{ width: 0 }}
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>

            {isComplete ? (
              <>
                <p className="mj-complete-banner">
                  Congratulations! Goal Completed 🎉
                </p>
                <button
                  type="button"
                  className="mj-primary-btn"
                  onClick={() => setCelebratePulse((p) => p + 1)}
                >
                  <PartyPopper size={18} />
                  <span>Done</span>
                </button>
                <div className="mj-withdraw-row">
                  <button
                    type="button"
                    className="mj-text-btn"
                    onClick={() => applyDeposit(-500)}
                  >
                    Withdraw {formatCurrency(500, currency)}
                  </button>
                  <button
                    type="button"
                    className="mj-text-btn"
                    onClick={() => setShowCreateForm(true)}
                  >
                    + Start another goal
                  </button>
                </div>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="mj-primary-btn"
                  onClick={() => setShowAddPanel(true)}
                >
                  Add Money
                </button>
              </>
            )}
          </section>
        ) : (
          <section className="mj-empty-hero">
            <h2>Start your first 3D jar</h2>
            <p>Create a savings goal and watch real 3D gold coins and notes fill up your glass jar.</p>
            <button
              type="button"
              className="mj-primary-btn"
              onClick={() => setShowCreateForm(true)}
            >
              Create Savings Jar
            </button>
          </section>
        )}

        {/* Horizontal Jar Switcher */}
        {jars.length > 0 && (
          <section className="mj-switcher-section" aria-label="Your savings jars">
            <div className="mj-switcher-head">
              <span>All Jars ({jars.length})</span>
              <strong>{formatCurrency(totalSaved, currency)} saved</strong>
            </div>

            <div className="mj-jar-strip" data-no-swipe="true">
              {jars.map((j) => {
                const jSaved = Number(j.saved) || 0;
                const jTarget = Math.max(0, Number(j.target) || 0);
                const jPct = jTarget > 0 ? Math.min(100, Math.round((jSaved / jTarget) * 100)) : 0;
                const isSelected = activeJar?.id === j.id;
                return (
                  <button
                    key={j.id}
                    type="button"
                    className={`mj-jar-pill ${isSelected ? 'is-active' : ''}`}
                    onClick={() => {
                      setSelectedJarId(j.id);
                      setShowAddPanel(false);
                    }}
                  >
                    <div className="mj-jar-pill-top">
                      <span>{j.emoji || '🎯'}</span>
                      <span className={`mj-jar-pill-pct ${jPct >= 100 ? 'is-complete' : ''}`}>
                        {jPct}%
                      </span>
                    </div>
                    <span className="mj-jar-pill-name">{j.name}</span>
                    <div className="mj-jar-pill-bar">
                      <i className={jPct >= 100 ? 'is-complete' : ''} style={{ width: `${jPct}%` }} />
                    </div>
                  </button>
                );
              })}

              <button
                type="button"
                className="mj-jar-pill is-new"
                onClick={() => setShowCreateForm(true)}
              >
                <Plus size={18} />
                <span>New Jar</span>
              </button>
            </div>
          </section>
        )}
        {/* Add Money Modal Popup */}
        <AnimatePresence>
          {showAddPanel && activeJar && (
            <motion.div
              className="mj-modal-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAddPanel(false)}
            >
              <motion.div
                className="mj-modal-dialog"
                initial={{ opacity: 0, scale: 0.94, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.94, y: 20 }}
                transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-label={`Add money to ${activeJar.name}`}
              >
                <div className="mj-modal-head">
                  <h2>Add to {activeJar.name}</h2>
                  <button
                    type="button"
                    className="mj-modal-close"
                    onClick={() => setShowAddPanel(false)}
                    aria-label="Close modal"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="mj-quick-chips">
                  {QUICK_AMOUNTS.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      className="mj-chip-btn"
                      onClick={() => {
                        applyDeposit(amt);
                        setShowAddPanel(false);
                      }}
                    >
                      +{formatCurrency(amt, currency)}
                    </button>
                  ))}
                </div>

                <form className="mj-custom-form" onSubmit={handleCustomSubmit} noValidate>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    placeholder="Enter custom amount"
                    value={customAmount}
                    onChange={(e) => setCustomAmount(e.target.value)}
                    aria-label="Custom deposit amount"
                    autoFocus
                  />
                  <button type="submit" className="mj-custom-submit">
                    Drop In
                  </button>
                </form>

                <div className="mj-withdraw-row">
                  <button
                    type="button"
                    className="mj-text-btn"
                    onClick={() => {
                      applyDeposit(-500);
                      setShowAddPanel(false);
                    }}
                    disabled={saved <= 0}
                  >
                    Withdraw {formatCurrency(500, currency)}
                  </button>
                  <span className="mj-text-btn" style={{ cursor: 'default' }}>
                    {formatCurrency(Math.max(0, target - saved), currency)} left
                  </span>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
