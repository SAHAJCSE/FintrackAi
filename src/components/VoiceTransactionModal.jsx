import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mic, MicOff, X, Check, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { parseNaturalLanguageTransaction } from './InstantAddBars';

export default function VoiceTransactionModal({ open, onClose }) {
  const { addTransaction, onboarding, showToast } = useFinance();
  const currency = onboarding?.currency || 'INR';

  const [transcript, setTranscript] = useState('');
  const [listening, setListening] = useState(false);
  const [supported, setSupported] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const recognitionRef = useRef(null);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
    setListening(false);
  }, []);

  const startListening = useCallback(() => {
    const SpeechRecognition =
      typeof window !== 'undefined' &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);

    if (!SpeechRecognition) {
      setSupported(false);
      setErrorMsg('Voice recognition is not supported in this browser. Type your entry below.');
      return;
    }

    stopListening();
    setErrorMsg('');

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = currency === 'INR' ? 'en-IN' : 'en-US';
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => setListening(true);
      recognition.onresult = (event) => {
        let combined = '';
        for (let i = 0; i < event.results.length; i++) {
          combined += event.results[i][0].transcript + ' ';
        }
        setTranscript(combined.trim());
      };
      recognition.onerror = (e) => {
        setListening(false);
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
          setErrorMsg('Microphone permission denied. Allow mic access or type below.');
        } else if (e.error === 'no-speech') {
          setErrorMsg('Did not catch anything. Tap the mic and try again.');
        } else {
          setErrorMsg('Could not capture voice. Tap the mic or type below.');
        }
      };
      recognition.onend = () => {
        setListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setListening(false);
      setErrorMsg('Could not start microphone.');
    }
  }, [currency, stopListening]);

  useEffect(() => {
    if (open) {
      setTranscript('');
      setErrorMsg('');
      startListening();
    } else {
      stopListening();
    }
    return () => stopListening();
  }, [open, startListening, stopListening]);

  const parsed = useMemo(() => parseNaturalLanguageTransaction(transcript), [transcript]);

  const formattedAmt = useMemo(() => {
    if (!parsed || !parsed.displayAmount) return '';
    try {
      return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
        style: 'currency',
        currency,
        maximumFractionDigits: 0,
      }).format(Math.abs(parsed.displayAmount));
    } catch {
      return `${Math.abs(parsed.displayAmount)}`;
    }
  }, [currency, parsed]);

  const handleSave = (e) => {
    e?.preventDefault();
    if (!parsed || !parsed.displayAmount || parsed.displayAmount <= 0) {
      showToast?.('Say or type an amount like "Swiggy 450" or "Salary 50k".', 'error');
      return;
    }
    if (parsed.hasFutureDate) {
      showToast?.('Please use today or a past date.', 'error');
      return;
    }
    addTransaction({
      merchant: parsed.merchant || 'Expense',
      amount: parsed.isIncome ? Math.abs(parsed.displayAmount) : -Math.abs(parsed.displayAmount),
      category: parsed.category || 'Food',
      date: parsed.date,
    });
    showToast?.(`Added ${parsed.merchant} (${formattedAmt})`, 'success');
    stopListening();
    onClose?.();
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="vt-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              stopListening();
              onClose?.();
            }}
          />
          <motion.div
            className="vt-sheet"
            initial={{ y: '100%', opacity: 0.7 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.7 }}
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            role="dialog"
            aria-label="Voice to transaction"
          >
            <div className="vt-handle" aria-hidden="true" />
            <div className="vt-head">
              <div>
                <h2 className="vt-title">Voice Add</h2>
                <p className="vt-sub">Say e.g. “Swiggy 450 yesterday” or “Salary 50k”</p>
              </div>
              <button
                type="button"
                className="vt-close"
                onClick={() => {
                  stopListening();
                  onClose?.();
                }}
                aria-label="Close voice input"
              >
                <X size={18} />
              </button>
            </div>

            {/* Animated Mic Orb */}
            <div className="vt-mic-stage">
              <button
                type="button"
                className={`vt-mic-orb ${listening ? 'is-listening' : ''}`}
                onClick={() => (listening ? stopListening() : startListening())}
                aria-label={listening ? 'Stop listening' : 'Start listening'}
              >
                {listening && <span className="vt-pulse-ring" aria-hidden="true" />}
                {listening && <span className="vt-pulse-ring is-delay" aria-hidden="true" />}
                {listening ? <Mic size={30} strokeWidth={2.3} /> : <MicOff size={28} strokeWidth={2.1} />}
              </button>
              <span className="vt-status-text">
                {listening ? 'Listening… speak now' : supported ? 'Tap mic to speak again' : 'Type below'}
              </span>
            </div>

            {errorMsg && <p className="vt-error">{errorMsg}</p>}

            {/* Live Editable Transcript Input */}
            <form onSubmit={handleSave} className="vt-form">
              <input
                type="text"
                className="vt-input"
                placeholder='e.g. "Uber 240 today"'
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                aria-label="Voice transcript"
              />

              {/* Live Parsed Preview */}
              {parsed && parsed.displayAmount > 0 && (
                <div className={`vt-preview ${parsed.isIncome ? 'is-in' : 'is-out'}`}>
                  <span className="vt-preview-icon" aria-hidden="true">
                    {parsed.isIncome ? <ArrowDownLeft size={18} /> : <ArrowUpRight size={18} />}
                  </span>
                  <div className="vt-preview-mid">
                    <span className="vt-preview-merchant">{parsed.merchant}</span>
                    <span className="vt-preview-meta">
                      {parsed.category} • {parsed.dateLabel}
                    </span>
                  </div>
                  <span className="vt-preview-amt">
                    {parsed.isIncome ? '+' : '-'}
                    {formattedAmt}
                  </span>
                </div>
              )}

              <button
                type="submit"
                className="vt-save-btn"
                disabled={!parsed || parsed.displayAmount <= 0}
              >
                <Check size={18} strokeWidth={2.6} />
                <span>Add Transaction</span>
              </button>
            </form>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
