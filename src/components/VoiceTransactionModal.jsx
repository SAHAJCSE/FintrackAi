import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mic,
  MicOff,
  X,
  Check,
  ArrowDownLeft,
  ArrowUpRight,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import SignalOrb from './SignalOrb';
import {
  VOICE_CATEGORIES,
  blobToBase64,
  extractTransactionsWithAi,
  fallbackParseVoiceTransactions,
  formatVoiceCurrency,
  getLocalTodayYMD,
  pickSupportedAudioMimeType,
  supportsMediaRecorder,
  supportsSpeechRecognition,
} from '../utils/voiceEntry';

const BAR_COUNT = 15;
const IDLE_BARS = new Array(BAR_COUNT).fill(0.14);

const SPEECH_LANG_MAP = {
  en: 'en-IN',
  hi: 'hi-IN',
  pa: 'pa-IN',
};

export default function VoiceTransactionModal({ open, onClose }) {
  const { addTransaction, onboarding, language, showToast } = useFinance();
  const currency = onboarding?.currency || 'INR';

  const [captureMode, setCaptureMode] = useState(() =>
    supportsSpeechRecognition() ? 'speech' : 'audio'
  );
  const [transcript, setTranscript] = useState('');
  const [listening, setListening] = useState(false);
  const [muted, setMuted] = useState(false);
  const [isAiParsing, setIsAiParsing] = useState(false);
  const [aiDrafts, setAiDrafts] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [micLevel, setMicLevel] = useState(0);
  const [bars, setBars] = useState(IDLE_BARS);

  const recognitionRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const audioCtxRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(0);
  const restartTimerRef = useRef(0);
  const sessionIdRef = useRef(0);
  const fatalErrorRef = useRef(false);
  const mutedRef = useRef(false);
  mutedRef.current = muted;

  const stopAudioPipeline = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (mediaRecorderRef.current) {
      try {
        if (mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.onstop = null;
          mediaRecorderRef.current.stop();
        }
      } catch {
        // ignore
      }
      mediaRecorderRef.current = null;
    }
    audioChunksRef.current = [];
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
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    const tick = () => {
      if (mutedRef.current || sessionIdRef.current !== sessionId) return;
      const t = performance.now() * 0.008;
      setBars(
        Array.from({ length: BAR_COUNT }, (_, i) => {
          const centerWeight = 1 - Math.abs(i - Math.floor(BAR_COUNT / 2)) / BAR_COUNT;
          return Math.max(0.14, (0.2 + Math.abs(Math.sin(t + i * 0.55)) * 0.45) * centerWeight);
        })
      );
      setMicLevel(0.25 + Math.abs(Math.sin(t)) * 0.2);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, []);

  const attachAnalyserToStream = useCallback(
    async (stream, sessionId) => {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        startFallbackPulse(sessionId);
        return;
      }

      try {
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        if (ctx.state === 'suspended') {
          await ctx.resume().catch(() => {});
        }
        if (mutedRef.current || sessionIdRef.current !== sessionId) {
          ctx.close().catch(() => {});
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
          setMicLevel(Math.min(1, (sum / bins.length / 255) * 2.6));

          const nextBars = new Array(BAR_COUNT);
          for (let i = 0; i < BAR_COUNT; i++) {
            const dist = Math.abs(i - center);
            const binIdx = Math.min(bins.length - 1, dist * 2 + 1);
            nextBars[i] = Math.max(0.14, Math.min(1, (bins[binIdx] / 255) * 1.45));
          }
          setBars(nextBars);
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      } catch {
        startFallbackPulse(sessionId);
      }
    },
    [startFallbackPulse]
  );

  const stopAllCapture = useCallback(() => {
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
        // ignore
      }
    }
    setListening(false);
    stopAudioPipeline();
  }, [stopAudioPipeline]);

  const startAudioRecording = useCallback(async () => {
    if (!supportsMediaRecorder()) {
      setErrorMsg('Audio recording is unavailable here. Type your entry below.');
      setMuted(true);
      mutedRef.current = true;
      return;
    }

    stopAllCapture();
    const sessionId = sessionIdRef.current;
    setMuted(false);
    mutedRef.current = false;
    setErrorMsg('');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      if (sessionIdRef.current !== sessionId || mutedRef.current) {
        stream.getTracks().forEach((tr) => tr.stop());
        return;
      }
      streamRef.current = stream;

      const mimeType = pickSupportedAudioMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onerror = () => {
        if (sessionIdRef.current !== sessionId) return;
        setErrorMsg('Could not record audio. Check mic permission or type below.');
        stopAllCapture();
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setListening(true);
      attachAnalyserToStream(stream, sessionId);
    } catch {
      if (sessionIdRef.current !== sessionId) return;
      setListening(false);
      setMuted(true);
      mutedRef.current = true;
      setErrorMsg('Microphone permission denied. Allow mic access or type below.');
    }
  }, [attachAnalyserToStream, stopAllCapture]);

  const finishAudioRecordingAndExtract = useCallback(async () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === 'inactive') {
      stopAllCapture();
      return;
    }

    const activeMime = recorder.mimeType || 'audio/webm';
    setListening(false);
    setMuted(true);
    mutedRef.current = true;
    setIsAiParsing(true);
    setErrorMsg('');

    const blob = await new Promise((resolve) => {
      recorder.onstop = () => {
        resolve(new Blob(audioChunksRef.current, { type: activeMime }));
      };
      try {
        recorder.stop();
      } catch {
        resolve(null);
      }
    });

    stopAllCapture();

    if (!blob || blob.size < 300) {
      setIsAiParsing(false);
      setErrorMsg('Recording was too short. Tap Unmute and speak clearly.');
      return;
    }

    try {
      const audioBase64 = await blobToBase64(blob);
      const res = await extractTransactionsWithAi({
        audioBase64,
        mimeType: activeMime,
        currency,
        language,
      });

      if (res.transcript) {
        setTranscript(res.transcript);
      }

      if (!res.ok) {
        setErrorMsg(res.error || 'Could not transcribe recording. You can type your entry below.');
      } else if (res.transactions.length > 0) {
        setAiDrafts(res.transactions);
      } else {
        setAiDrafts(null);
        setErrorMsg('Heard your voice, please verify amount/merchant below.');
      }
    } catch {
      setErrorMsg('Could not reach voice transcription right now. Type your entry below.');
    } finally {
      setIsAiParsing(false);
    }
  }, [currency, language, stopAllCapture]);

  const startSpeechDictation = useCallback(() => {
    const SpeechRecognition =
      typeof window !== 'undefined' &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);

    if (!SpeechRecognition) {
      setCaptureMode('audio');
      startAudioRecording();
      return;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      stopAllCapture();
      setErrorMsg('Offline — type your entry below (e.g. Chai 40).');
      return;
    }

    stopAllCapture();
    const sessionId = sessionIdRef.current;
    fatalErrorRef.current = false;
    setMuted(false);
    mutedRef.current = false;
    setErrorMsg('');

    let retryCount = 0;
    const launchRecognition = () => {
      if (sessionIdRef.current !== sessionId || mutedRef.current || fatalErrorRef.current) return;

      try {
        const recognition = new SpeechRecognition();
        recognition.lang = SPEECH_LANG_MAP[language] || (currency === 'INR' ? 'en-IN' : 'en-US');
        recognition.interimResults = true;
        recognition.continuous = true;
        recognition.maxAlternatives = 1;

        recognition.onstart = () => {
          if (sessionIdRef.current !== sessionId || mutedRef.current) return;
          retryCount = 0;
          setListening(true);
          // Pulse cleanly without seizing a conflicting duplicate getUserMedia lock
          startFallbackPulse(sessionId);
        };

        recognition.onresult = (event) => {
          if (sessionIdRef.current !== sessionId) return;
          let combined = '';
          for (let i = 0; i < event.results.length; i++) {
            combined += event.results[i][0].transcript + ' ';
          }
          setTranscript(combined.trim());
          setAiDrafts(null);
        };

        recognition.onerror = (e) => {
          if (sessionIdRef.current !== sessionId) return;
          const code = e?.error || '';
          if (code === 'aborted' || code === 'no-speech') return;

          if (code === 'not-allowed' || code === 'service-not-allowed') {
            fatalErrorRef.current = true;
            setListening(false);
            setMuted(true);
            mutedRef.current = true;
            stopAudioPipeline();
            setErrorMsg('Microphone permission denied. Allow mic access or type below.');
            return;
          }

          // Seamlessly switch to MediaRecorder + AI transcription if browser SpeechRecognition hits network/audio-capture limits
          if ((code === 'network' || code === 'audio-capture') && supportsMediaRecorder()) {
            fatalErrorRef.current = true;
            setCaptureMode('audio');
            startAudioRecording();
            return;
          }

          fatalErrorRef.current = true;
          setListening(false);
          stopAudioPipeline();
          setErrorMsg('Speech service unavailable. Switch to AI Record or type below.');
        };

        recognition.onend = () => {
          if (recognitionRef.current === recognition) {
            recognitionRef.current = null;
          }
          if (
            sessionIdRef.current === sessionId &&
            !mutedRef.current &&
            !fatalErrorRef.current &&
            retryCount < 3
          ) {
            retryCount += 1;
            restartTimerRef.current = window.setTimeout(launchRecognition, 240);
          } else {
            setListening(false);
          }
        };

        recognitionRef.current = recognition;
        recognition.start();
      } catch {
        if (supportsMediaRecorder()) {
          setCaptureMode('audio');
          startAudioRecording();
        } else {
          setErrorMsg('Could not start microphone. Type your entry below.');
        }
      }
    };

    launchRecognition();
  }, [currency, language, startAudioRecording, startFallbackPulse, stopAllCapture, stopAudioPipeline]);

  const handleToggleCapture = () => {
    if (captureMode === 'audio') {
      if (listening) {
        finishAudioRecordingAndExtract();
      } else {
        startAudioRecording();
      }
      return;
    }

    if (muted || !listening) {
      startSpeechDictation();
    } else {
      setMuted(true);
      mutedRef.current = true;
      stopAllCapture();
    }
  };

  const handleSwitchMode = (nextMode) => {
    if (nextMode === captureMode) return;
    stopAllCapture();
    setErrorMsg('');
    setCaptureMode(nextMode);
    if (nextMode === 'audio') {
      startAudioRecording();
    } else {
      startSpeechDictation();
    }
  };

  useEffect(() => {
    if (open) {
      setTranscript('');
      setAiDrafts(null);
      setErrorMsg('');
      setIsAiParsing(false);
      setMuted(false);
      mutedRef.current = false;
      const initialMode = supportsSpeechRecognition() ? 'speech' : 'audio';
      setCaptureMode(initialMode);
      const timer = window.setTimeout(() => {
        if (initialMode === 'speech') {
          startSpeechDictation();
        } else {
          startAudioRecording();
        }
      }, 80);
      return () => {
        clearTimeout(timer);
        mutedRef.current = true;
        stopAllCapture();
      };
    }
    mutedRef.current = true;
    stopAllCapture();
    return undefined;
  }, [open, startAudioRecording, startSpeechDictation, stopAllCapture]);

  const fallbackDrafts = useMemo(() => fallbackParseVoiceTransactions(transcript), [transcript]);
  const activeDrafts = aiDrafts && aiDrafts.length > 0 ? aiDrafts : fallbackDrafts;

  const handleSmartParse = async () => {
    const clean = transcript.trim();
    if (!clean || isAiParsing) return;
    setIsAiParsing(true);
    setErrorMsg('');
    try {
      const res = await extractTransactionsWithAi({
        transcript: clean,
        currency,
        language,
      });
      if (!res.ok) {
        setErrorMsg(res.error || 'AI parse failed — using instant local parser instead.');
      } else if (res.transactions.length > 0) {
        setAiDrafts(res.transactions);
      } else {
        setErrorMsg('No valid amounts detected. Check the transcript or enter amount (e.g. Swiggy 450).');
      }
    } catch {
      setErrorMsg('Could not reach AI parser right now.');
    } finally {
      setIsAiParsing(false);
    }
  };

  const updateDraftField = (idx, field, value) => {
    const base = [...activeDrafts];
    const target = base[idx];
    if (!target) return;
    const next = { ...target, [field]: value };
    if (field === 'isIncome') {
      next.category = value ? 'Income' : target.category === 'Income' ? 'Food' : target.category;
    }
    base[idx] = next;
    setAiDrafts(base);
  };

  const removeDraft = (idx) => {
    const next = activeDrafts.filter((_, i) => i !== idx);
    setAiDrafts(next.length > 0 ? next : []);
  };

  const handleSave = (e) => {
    e?.preventDefault();
    const valid = activeDrafts.filter((d) => Number(d.amount) > 0 && d.merchant?.trim());
    if (valid.length === 0) {
      showToast?.('Say or type an amount like "Swiggy 450" or "Salary 50k".', 'error');
      return;
    }
    const today = getLocalTodayYMD();
    if (valid.some((d) => d.date > today)) {
      showToast?.('Please use today or a past date.', 'error');
      return;
    }

    for (const item of valid) {
      addTransaction({
        merchant: item.merchant.trim(),
        amount: item.isIncome ? Math.abs(Number(item.amount)) : -Math.abs(Number(item.amount)),
        category: item.isIncome ? 'Income' : item.category || 'Food',
        date: item.date || today,
        note: item.note || '',
      });
    }

    showToast?.(
      valid.length === 1
        ? `Added ${valid[0].merchant} (${formatVoiceCurrency(valid[0].amount, currency)})`
        : `Added ${valid.length} voice transactions`,
      'success'
    );
    mutedRef.current = true;
    stopAllCapture();
    onClose?.();
  };

  const orbState = isAiParsing
    ? 'thinking'
    : muted || !listening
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
              stopAllCapture();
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
                <p className="vt-sub">Say e.g. “Swiggy 450 yesterday” or “Uber 240 and chai 40”</p>
              </div>
              <button
                type="button"
                className="vt-close"
                onClick={() => {
                  mutedRef.current = true;
                  stopAllCapture();
                  onClose?.();
                }}
                aria-label="Close voice input"
              >
                <X size={18} />
              </button>
            </div>

            {/* Capture Mode Switcher */}
            {supportsSpeechRecognition() && supportsMediaRecorder() && (
              <div className="vt-mode-tabs" role="tablist" aria-label="Voice capture mode">
                <button
                  type="button"
                  role="tab"
                  aria-selected={captureMode === 'speech'}
                  className={`vt-mode-tab ${captureMode === 'speech' ? 'is-active' : ''}`}
                  onClick={() => handleSwitchMode('speech')}
                >
                  Live Dictation
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={captureMode === 'audio'}
                  className={`vt-mode-tab ${captureMode === 'audio' ? 'is-active' : ''}`}
                  onClick={() => handleSwitchMode('audio')}
                >
                  AI Audio Record
                </button>
              </div>
            )}

            {/* Animated SignalOrb + Real-time Equalizer Bars */}
            <div className="vt-mic-stage vt-orb-stage">
              <div className={`vt-signal-orb-holder ${muted ? 'is-muted' : ''}`}>
                <SignalOrb
                  state={orbState}
                  level={isActiveAudio ? micLevel : 0}
                  size={122}
                  color="#00ff0f"
                  highlight="#00ffaa"
                  intensity={1.2}
                  sensitivity={1.35}
                  onClick={handleToggleCapture}
                  ariaLabel={isActiveAudio ? 'Stop listening' : 'Start listening'}
                />
              </div>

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
                {isAiParsing
                  ? 'Transcribing & extracting with AI…'
                  : isActiveAudio
                  ? captureMode === 'audio'
                    ? 'Recording… tap orb or Stop to extract'
                    : 'Listening… speak naturally'
                  : 'Tap orb or mic to speak'}
              </span>
            </div>

            {errorMsg && <p className="vt-error">{errorMsg}</p>}

            {/* Live Editable Transcript + Smart AI Parse */}
            <form onSubmit={handleSave} className="vt-form">
              <div className="vt-input-row">
                <input
                  type="text"
                  className="vt-input"
                  placeholder='e.g. "Uber 240 and chai 40 yesterday"'
                  value={transcript}
                  onChange={(e) => {
                    setTranscript(e.target.value);
                    setAiDrafts(null);
                  }}
                  aria-label="Voice transcript"
                />
                <button
                  type="button"
                  className="vt-ai-parse-btn"
                  onClick={handleSmartParse}
                  disabled={!transcript.trim() || isAiParsing}
                  title="Extract transactions with Gemini AI"
                >
                  <Sparkles size={15} />
                  <span>{isAiParsing ? 'Parsing…' : 'AI Parse'}</span>
                </button>
              </div>

              {/* Editable Parsed Preview Cards */}
              {activeDrafts.length > 0 && (
                <div className="vt-draft-list">
                  {activeDrafts.map((item, idx) => (
                    <div
                      key={item.id || idx}
                      className={`vt-preview vt-preview-editable ${item.isIncome ? 'is-in' : 'is-out'}`}
                    >
                      <button
                        type="button"
                        className="vt-preview-icon vt-type-toggle"
                        onClick={() => updateDraftField(idx, 'isIncome', !item.isIncome)}
                        title={item.isIncome ? 'Switch to Expense' : 'Switch to Income'}
                        aria-label="Toggle income or expense"
                      >
                        {item.isIncome ? <ArrowDownLeft size={17} /> : <ArrowUpRight size={17} />}
                      </button>

                      <div className="vt-preview-mid">
                        <input
                          type="text"
                          className="vt-inline-merchant"
                          value={item.merchant}
                          onChange={(e) => updateDraftField(idx, 'merchant', e.target.value)}
                          aria-label="Merchant"
                        />
                        <div className="vt-inline-meta-row">
                          <select
                            className="vt-inline-select"
                            value={item.category}
                            onChange={(e) => updateDraftField(idx, 'category', e.target.value)}
                            aria-label="Category"
                          >
                            {VOICE_CATEGORIES.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                          <input
                            type="date"
                            className="vt-inline-date"
                            max={getLocalTodayYMD()}
                            value={item.date}
                            onChange={(e) => updateDraftField(idx, 'date', e.target.value)}
                            aria-label="Date"
                          />
                        </div>
                      </div>

                      <div className="vt-inline-amt-wrap">
                        <span className="vt-preview-amt">
                          {item.isIncome ? '+' : '-'}
                          {formatVoiceCurrency(item.amount, currency)}
                        </span>
                        {activeDrafts.length > 1 && (
                          <button
                            type="button"
                            className="vt-draft-del"
                            onClick={() => removeDraft(idx)}
                            aria-label="Remove item"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Controls Row */}
              <div className="vt-actions-row">
                <button
                  type="button"
                  className={`vt-mute-btn ${muted || !listening ? 'is-muted' : ''}`}
                  onClick={handleToggleCapture}
                  disabled={isAiParsing}
                >
                  {captureMode === 'audio' && listening ? (
                    <>
                      <Square size={15} strokeWidth={2.3} />
                      <span>Stop &amp; Extract</span>
                    </>
                  ) : muted || !listening ? (
                    <>
                      <MicOff size={18} strokeWidth={2.2} />
                      <span>{captureMode === 'audio' ? 'Record' : 'Unmute'}</span>
                    </>
                  ) : (
                    <>
                      <Mic size={18} strokeWidth={2.2} />
                      <span>Mute</span>
                    </>
                  )}
                </button>

                <button
                  type="submit"
                  className="vt-save-btn vt-confirm-btn"
                  disabled={activeDrafts.length === 0 || isAiParsing}
                >
                  <Check size={18} strokeWidth={2.6} />
                  <span>
                    {activeDrafts.length > 1 ? `Confirm (${activeDrafts.length})` : 'Confirm'}
                  </span>
                </button>
              </div>
            </form>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
