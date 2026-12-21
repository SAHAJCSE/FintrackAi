import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mic, MicOff, X, Check, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { parseNaturalLanguageTransaction } from './InstantAddBars';
import SignalOrb from './SignalOrb';

const BAR_COUNT = 15;
const IDLE_BARS = new Array(BAR_COUNT).fill(0.14);

export default function VoiceTransactionModal({ open, onClose }) {
  const { addTransaction, onboarding, showToast } = useFinance();
  const currency = onboarding?.currency || 'INR';

  const [transcript, setTranscript] = useState('');
  const [listening, setListening] = useState(false);
  const [muted, setMuted] = useState(false);
  const [supported, setSupported] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [micLevel, setMicLevel] = useState(0);
  const [bars, setBars] = useState(IDLE_BARS);

  const recognitionRef = useRef(null);
  const audioCtxRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(0);
  const restartTimerRef = useRef(0);
  const sessionIdRef = useRef(0);
  const fatalErrorRef = useRef(false);
  const skipMeterRef = useRef(false);
  const retriedAudioCaptureRef = useRef(false);
  const mutedRef = useRef(false);
  mutedRef.current = muted;

  const stopAudioMeter = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => {
        try {
          tr.stop();
        } catch {
          // ignore
        }
      });
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      try {
        audioCtxRef.current.close();
      } catch {
        // ignore
      }
      audioCtxRef.current = null;
    }
    setMicLevel(0);
    setBars(IDLE_BARS);
  }, []);

  const startFallbackPulse = useCallback((sessionId) => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    const fallbackTick = () => {
      if (mutedRef.current || sessionIdRef.current !== sessionId) return;
      const t = performance.now() * 0.008;
      setBars(
        Array.from({ length: BAR_COUNT }, (_, i) => {
          const centerWeight = 1 - Math.abs(i - Math.floor(BAR_COUNT / 2)) / BAR_COUNT;
          return Math.max(0.14, (0.2 + Math.abs(Math.sin(t + i * 0.55)) * 0.45) * centerWeight);
        })
      );
      setMicLevel(0.25 + Math.abs(Math.sin(t)) * 0.2);
      rafRef.current = requestAnimationFrame(fallbackTick);
    };
    rafRef.current = requestAnimationFrame(fallbackTick);
  }, []);

  const startAudioMeter = useCallback(async (sessionId) => {
    stopAudioMeter();
    if (mutedRef.current || sessionIdRef.current !== sessionId) return;
    if (skipMeterRef.current || !navigator?.mediaDevices?.getUserMedia) {
      startFallbackPulse(sessionId);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (mutedRef.current || sessionIdRef.current !== sessionId || skipMeterRef.current) {
        stream.getTracks().forEach((t) => {
          try {
            t.stop();
          } catch {
            // ignore
          }
        });
        return;
      }
      streamRef.current = stream;

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        startFallbackPulse(sessionId);
        return;
      }

      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      if (ctx.state === 'suspended') {
        try {
          await ctx.resume();
        } catch {
          // continue even if resume rejects
        }
      }
      if (mutedRef.current || sessionIdRef.current !== sessionId) {
        try {
          ctx.close();
        } catch {
          // ignore
        }
        return;
      }

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.72;
      source.connect(analyser);

      const bins = new Uint8Array(analyser.frequencyBinCount);
      const center = Math.floor(BAR_COUNT / 2);

      const tick = () => {
        if (mutedRef.current || sessionIdRef.current !== sessionId) {
          setMicLevel(0);
          setBars(IDLE_BARS);
          return;
        }
        analyser.getByteFrequencyData(bins);

        let sum = 0;
        for (let i = 0; i < bins.length; i++) sum += bins[i];
        const avg = Math.min(1, (sum / bins.length / 255) * 2.6);
        setMicLevel(avg);

        const nextBars = new Array(BAR_COUNT);
        for (let i = 0; i < BAR_COUNT; i++) {
          const dist = Math.abs(i - center);
          const binIdx = Math.min(bins.length - 1, dist * 2 + 1);
          const raw = bins[binIdx] / 255;
          const boosted = Math.min(1, raw * 1.45);
          nextBars[i] = Math.max(0.14, boosted);
        }
        setBars(nextBars);
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      if (sessionIdRef.current === sessionId && !mutedRef.current) {
        startFallbackPulse(sessionId);
      }
    }
  }, [startFallbackPulse, stopAudioMeter]);

  const stopListening = useCallback(() => {
    sessionIdRef.current += 1;
    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current);
      restartTimerRef.current = 0;
    }
    const rec = recognitionRef.current;
    recognitionRef.current = null;
    if (rec) {
      try {
        rec.onstart = null;
        rec.onresult = null;
        rec.onerror = null;
        rec.onend = null;
        rec.abort();
      } catch {
        try {
          rec.stop();
        } catch {
          // ignore
        }
      }
    }
    setListening(false);
    stopAudioMeter();
  }, [stopAudioMeter]);

  const startListening = useCallback((options = {}) => {
    const isRetryWithoutMeter = Boolean(options.skipMeter);
    const SpeechRecognition =
      typeof window !== 'undefined' &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);

    if (!SpeechRecognition) {
      setSupported(false);
      setListening(false);
      setErrorMsg('Voice recognition is not supported in this browser. Type your entry below.');
      return;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      stopListening();
      setErrorMsg('Offline — type your entry below (e.g. Chai 40).');
      return;
    }

    stopListening();
    const sessionId = sessionIdRef.current;
    fatalErrorRef.current = false;
    if (!isRetryWithoutMeter) {
      skipMeterRef.current = false;
      retriedAudioCaptureRef.current = false;
    } else {
      skipMeterRef.current = true;
    }

    setMuted(false);
    mutedRef.current = false;
    setErrorMsg('');

    let retryCount = 0;
    const launchRecognition = () => {
      if (sessionIdRef.current !== sessionId || mutedRef.current || fatalErrorRef.current) return;

      try {
        const recognition = new SpeechRecognition();
        recognition.lang = currency === 'INR' ? 'en-IN' : 'en-US';
        recognition.interimResults = true;
        recognition.continuous = true;
        recognition.maxAlternatives = 1;

        recognition.onstart = () => {
          if (sessionIdRef.current !== sessionId || mutedRef.current) return;
          retryCount = 0;
          setListening(true);
          startAudioMeter(sessionId);
        };

        recognition.onresult = (event) => {
          if (sessionIdRef.current !== sessionId) return;
          let combined = '';
          for (let i = 0; i < event.results.length; i++) {
            combined += event.results[i][0].transcript + ' ';
          }
          setTranscript(combined.trim());
        };

        recognition.onerror = (e) => {
          if (sessionIdRef.current !== sessionId) return;
          const code = e?.error || '';
          if (code === 'aborted') {
            return;
          }
          if (code === 'no-speech') {
            setErrorMsg('');
            return;
          }
          if (code === 'not-allowed' || code === 'service-not-allowed') {
            fatalErrorRef.current = true;
            setListening(false);
            stopAudioMeter();
            setErrorMsg('Microphone permission denied. Allow mic access or type below.');
            return;
          }
          if (code === 'audio-capture') {
            stopAudioMeter();
            if (!retriedAudioCaptureRef.current) {
              retriedAudioCaptureRef.current = true;
              skipMeterRef.current = true;
              restartTimerRef.current = window.setTimeout(() => {
                if (sessionIdRef.current === sessionId && !mutedRef.current && !fatalErrorRef.current) {
                  startListening({ skipMeter: true });
                }
              }, 240);
              return;
            }
            fatalErrorRef.current = true;
            setListening(false);
            setErrorMsg('Microphone unavailable. Check mic permissions or type below.');
            return;
          }
          if (code === 'network') {
            fatalErrorRef.current = true;
            setListening(false);
            stopAudioMeter();
            setErrorMsg(
              typeof navigator !== 'undefined' && !navigator.onLine
                ? 'Offline — type your entry below (e.g. Chai 40).'
                : 'Speech service unavailable. Check connection or type below.'
            );
            return;
          }
          fatalErrorRef.current = true;
          setListening(false);
          stopAudioMeter();
          setErrorMsg('Could not capture voice. Tap Unmute or type below.');
        };

        recognition.onend = () => {
          if (recognitionRef.current === recognition) {
            recognitionRef.current = null;
          }
          if (
            sessionIdRef.current === sessionId &&
            !mutedRef.current &&
            !fatalErrorRef.current &&
            retryCount < 4
          ) {
            retryCount += 1;
            restartTimerRef.current = window.setTimeout(launchRecognition, 220);
          } else {
            setListening(false);
          }
        };

        recognitionRef.current = recognition;
        recognition.start();
      } catch {
        fatalErrorRef.current = true;
        setListening(false);
        stopAudioMeter();
        setErrorMsg('Could not start microphone. Tap Unmute or type below.');
      }
    };

    launchRecognition();
  }, [currency, startAudioMeter, stopAudioMeter, stopListening]);

  const handleToggleMute = () => {
    if (muted || !listening) {
      startListening();
    } else {
      setMuted(true);
      mutedRef.current = true;
      stopListening();
    }
  };

  useEffect(() => {
    if (open) {
      setTranscript('');
      setErrorMsg('');
      setMuted(false);
      mutedRef.current = false;
      const timer = window.setTimeout(() => startListening(), 60);
      return () => {
        clearTimeout(timer);
        mutedRef.current = true;
        stopListening();
      };
    }
    setMuted(true);
    mutedRef.current = true;
    stopListening();
    return () => {
      mutedRef.current = true;
      stopListening();
    };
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
    mutedRef.current = true;
    stopListening();
    onClose?.();
  };

  const orbState = muted || !listening
    ? 'idle'
    : micLevel > 0.28
    ? 'speaking'
    : 'listening';

  const isActiveAudio = listening && !muted;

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
              mutedRef.current = true;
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
                  mutedRef.current = true;
                  stopListening();
                  onClose?.();
                }}
                aria-label="Close voice input"
              >
                <X size={18} />
              </button>
            </div>

            {/* Animated SignalOrb + Real-time Equalizer Bars */}
            <div className="vt-mic-stage vt-orb-stage">
              <div className={`vt-signal-orb-holder ${muted ? 'is-muted' : ''}`}>
                <SignalOrb
                  state={orbState}
                  level={isActiveAudio ? micLevel : 0}
                  size={132}
                  color="#00ff0f"
                  highlight="#00ffaa"
                  intensity={1.2}
                  sensitivity={1.35}
                  onClick={handleToggleMute}
                  ariaLabel={isActiveAudio ? 'Mute microphone' : 'Unmute microphone'}
                />
              </div>

              {/* Reactive Audio Bars */}
              <div className={`vt-bars ${isActiveAudio ? 'is-live' : ''}`} aria-hidden="true">
                {bars.map((val, idx) => (
                  <span
                    key={idx}
                    className="vt-bar"
                    style={{
                      transform: `scaleY(${isActiveAudio ? Math.max(0.16, val) : 0.14})`,
                      opacity: isActiveAudio ? 0.5 + val * 0.5 : 0.3,
                    }}
                  />
                ))}
              </div>

              <span className="vt-status-text">
                {muted
                  ? 'Microphone muted'
                  : listening
                  ? micLevel > 0.22
                    ? 'Hearing you…'
                    : 'Listening… speak now'
                  : supported
                  ? 'Tap Unmute to speak'
                  : 'Type below'}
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

              {/* Mute / Unmute + Confirm Buttons */}
              <div className="vt-actions-row">
                <button
                  type="button"
                  className={`vt-mute-btn ${muted || !listening ? 'is-muted' : ''}`}
                  onClick={handleToggleMute}
                  disabled={!supported}
                >
                  {muted || !listening ? <MicOff size={18} strokeWidth={2.2} /> : <Mic size={18} strokeWidth={2.2} />}
                  <span>{muted || !listening ? 'Unmute' : 'Mute'}</span>
                </button>

                <button
                  type="submit"
                  className="vt-save-btn vt-confirm-btn"
                  disabled={!parsed || parsed.displayAmount <= 0}
                >
                  <Check size={18} strokeWidth={2.6} />
                  <span>Confirm</span>
                </button>
              </div>
            </form>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
