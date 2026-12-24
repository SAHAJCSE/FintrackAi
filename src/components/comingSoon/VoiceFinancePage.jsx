import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Check,
  Mic,
  MicOff,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { translate } from '../../utils/i18n';
import SignalOrb from '../SignalOrb';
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
} from '../../utils/voiceEntry';

const SAMPLE_VOICE_PROMPTS = [
  'Swiggy 450 yesterday',
  'Salary 50k credited today',
  'Uber 240 and chai 40',
  'Blinkit groceries 1,280',
];

const SPEECH_LANG_MAP = {
  en: 'en-IN',
  hi: 'hi-IN',
  pa: 'pa-IN',
};

const BAR_COUNT = 18;
const IDLE_BARS = new Array(BAR_COUNT).fill(0.14);

function VoiceFinancePage({ onBackToDashboard }) {
  const { addTransaction, onboarding, language, transactions, showToast } = useFinance();
  const currency = onboarding?.currency || 'INR';
  const t = (text) => translate(text, language);

  const [captureMode, setCaptureMode] = useState(() =>
    supportsSpeechRecognition() ? 'speech' : 'audio'
  );
  const [transcript, setTranscript] = useState('');
  const [listening, setListening] = useState(false);
  const [isAiParsing, setIsAiParsing] = useState(false);
  const [aiDrafts, setAiDrafts] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [micLevel, setMicLevel] = useState(0);
  const [bars, setBars] = useState(IDLE_BARS);
  const [sessionSavedCount, setSessionSavedCount] = useState(0);

  const recognitionRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const audioCtxRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(0);
  const sessionIdRef = useRef(0);
  const listeningRef = useRef(false);
  listeningRef.current = listening;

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
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setMicLevel(0);
    setBars(IDLE_BARS);
  }, []);

  const stopAllCapture = useCallback(() => {
    sessionIdRef.current += 1;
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
    listeningRef.current = false;
    stopAudioPipeline();
  }, [stopAudioPipeline]);

  useEffect(() => () => stopAllCapture(), [stopAllCapture]);

  const startPulse = useCallback((sessionId) => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    const tick = () => {
      if (sessionIdRef.current !== sessionId || !listeningRef.current) return;
      const now = performance.now() * 0.008;
      setBars(
        Array.from({ length: BAR_COUNT }, (_, i) => {
          const weight = 1 - Math.abs(i - Math.floor(BAR_COUNT / 2)) / BAR_COUNT;
          return Math.max(0.14, (0.22 + Math.abs(Math.sin(now + i * 0.5)) * 0.55) * weight);
        })
      );
      setMicLevel(0.24 + Math.abs(Math.sin(now)) * 0.25);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, []);

  const attachAnalyser = useCallback(
    async (stream, sessionId) => {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        startPulse(sessionId);
        return;
      }
      try {
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
        analyser.smoothingTimeConstant = 0.72;
        source.connect(analyser);
        const bins = new Uint8Array(analyser.frequencyBinCount);
        const center = Math.floor(BAR_COUNT / 2);

        const tick = () => {
          if (sessionIdRef.current !== sessionId || !listeningRef.current) return;
          analyser.getByteFrequencyData(bins);
          let sum = 0;
          for (let i = 0; i < bins.length; i++) sum += bins[i];
          setMicLevel(Math.min(1, (sum / bins.length / 255) * 2.5));
          const next = new Array(BAR_COUNT);
          for (let i = 0; i < BAR_COUNT; i++) {
            const idx = Math.min(bins.length - 1, Math.abs(i - center) * 2 + 1);
            next[i] = Math.max(0.14, Math.min(1, (bins[idx] / 255) * 1.45));
          }
          setBars(next);
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      } catch {
        startPulse(sessionId);
      }
    },
    [startPulse]
  );

  const startAudioRecording = useCallback(async () => {
    if (!supportsMediaRecorder()) {
      setErrorMsg('Audio recording is not supported in this browser. Type your entry below.');
      return;
    }
    stopAllCapture();
    const sessionId = sessionIdRef.current;
    setErrorMsg('');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      if (sessionIdRef.current !== sessionId) {
        stream.getTracks().forEach((tr) => tr.stop());
        return;
      }
      streamRef.current = stream;
      const mimeType = pickSupportedAudioMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setListening(true);
      listeningRef.current = true;
      attachAnalyser(stream, sessionId);
    } catch {
      setErrorMsg('Microphone permission denied. Allow mic access or type your entry below.');
    }
  }, [attachAnalyser, stopAllCapture]);

  const stopAudioAndExtract = useCallback(async () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === 'inactive') {
      stopAllCapture();
      return;
    }

    const activeMime = recorder.mimeType || 'audio/webm';
    setListening(false);
    listeningRef.current = false;
    setIsAiParsing(true);
    setErrorMsg('');

    const blob = await new Promise((resolve) => {
      recorder.onstop = () => resolve(new Blob(audioChunksRef.current, { type: activeMime }));
      try {
        recorder.stop();
      } catch {
        resolve(null);
      }
    });

    stopAllCapture();

    if (!blob || blob.size < 300) {
      setIsAiParsing(false);
      setErrorMsg('Recording was too short. Tap the orb and speak clearly.');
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
      if (res.transcript) setTranscript(res.transcript);
      if (!res.ok) {
        setErrorMsg(res.error || 'Could not process voice recording.');
      } else if (res.transactions.length > 0) {
        setAiDrafts(res.transactions);
      } else {
        setErrorMsg('Heard your voice, please adjust details below.');
      }
    } catch {
      setErrorMsg('Could not reach voice transcription right now.');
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

    stopAllCapture();
    const sessionId = sessionIdRef.current;
    setErrorMsg('');

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = SPEECH_LANG_MAP[language] || (currency === 'INR' ? 'en-IN' : 'en-US');
      recognition.interimResults = true;
      recognition.continuous = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        if (sessionIdRef.current !== sessionId) return;
        setListening(true);
        listeningRef.current = true;
        startPulse(sessionId);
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
        if ((code === 'network' || code === 'audio-capture') && supportsMediaRecorder()) {
          setCaptureMode('audio');
          startAudioRecording();
          return;
        }
        stopAllCapture();
        setErrorMsg(
          code === 'not-allowed'
            ? 'Microphone permission denied. Allow mic access or type below.'
            : 'Speech recognition unavailable. Try AI Audio Record or type below.'
        );
      };

      recognition.onend = () => {
        if (recognitionRef.current === recognition) {
          recognitionRef.current = null;
        }
        setListening(false);
        listeningRef.current = false;
        stopAudioPipeline();
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      if (supportsMediaRecorder()) {
        setCaptureMode('audio');
        startAudioRecording();
      } else {
        setErrorMsg('Could not start microphone.');
      }
    }
  }, [currency, language, startAudioRecording, startPulse, stopAllCapture, stopAudioPipeline]);

  const handlePrimaryMicAction = () => {
    if (captureMode === 'audio') {
      if (listening) {
        stopAudioAndExtract();
      } else {
        startAudioRecording();
      }
    } else if (listening) {
      stopAllCapture();
    } else {
      startSpeechDictation();
    }
  };

  const fallbackDrafts = useMemo(() => fallbackParseVoiceTransactions(transcript), [transcript]);
  const activeDrafts = aiDrafts && aiDrafts.length > 0 ? aiDrafts : fallbackDrafts;

  const handleSmartParse = async (overrideText) => {
    const clean = (overrideText ?? transcript).trim();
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
        setErrorMsg(res.error || 'AI parsing unavailable — using local parser.');
      } else if (res.transactions.length > 0) {
        setAiDrafts(res.transactions);
      } else {
        setErrorMsg('No valid transaction amount found. Include an amount like "450".');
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

  const handleConfirmAll = (e) => {
    e?.preventDefault();
    const valid = activeDrafts.filter((d) => Number(d.amount) > 0 && d.merchant?.trim());
    if (valid.length === 0) {
      showToast?.('Say or type a transaction like "Swiggy 450 yesterday".', 'error');
      return;
    }
    const today = getLocalTodayYMD();
    if (valid.some((d) => d.date > today)) {
      showToast?.('Transaction date cannot be in the future.', 'error');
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

    setSessionSavedCount((c) => c + valid.length);
    showToast?.(
      valid.length === 1
        ? `Added ${valid[0].merchant} (${formatVoiceCurrency(valid[0].amount, currency)})`
        : `Added ${valid.length} transactions via Voice Finance`,
      'success'
    );
    setTranscript('');
    setAiDrafts(null);
  };

  const orbState = isAiParsing
    ? 'thinking'
    : !listening
    ? 'idle'
    : micLevel > 0.28
    ? 'speaking'
    : 'listening';

  const recentEntries = useMemo(() => (Array.isArray(transactions) ? transactions.slice(0, 4) : []), [transactions]);

  return (
    <section className="vf-page-shell">
      <header className="vf-topbar">
        <button type="button" className="vf-back-btn" onClick={onBackToDashboard}>
          <ArrowLeft size={18} />
          <span>{t('Back to Dashboard')}</span>
        </button>

        {supportsSpeechRecognition() && supportsMediaRecorder() && (
          <div className="vt-mode-tabs vf-mode-tabs" role="tablist" aria-label="Voice mode">
            <button
              type="button"
              role="tab"
              aria-selected={captureMode === 'speech'}
              className={`vt-mode-tab ${captureMode === 'speech' ? 'is-active' : ''}`}
              onClick={() => {
                stopAllCapture();
                setCaptureMode('speech');
                setErrorMsg('');
              }}
            >
              Live Dictation
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={captureMode === 'audio'}
              className={`vt-mode-tab ${captureMode === 'audio' ? 'is-active' : ''}`}
              onClick={() => {
                stopAllCapture();
                setCaptureMode('audio');
                setErrorMsg('');
              }}
            >
              AI Audio Record
            </button>
          </div>
        )}
      </header>

      <div className="vf-workspace">
        <div className="vf-hero-card">
          <div className="vf-header-copy">
            <h1>{t('Voice to Finance Management')}</h1>
            <p>
              Speak naturally in English, Hindi, or Punjabi — log single or multiple expenses hands-free.
            </p>
          </div>

          <div className="vf-orb-stage">
            <SignalOrb
              state={orbState}
              level={listening ? micLevel : 0}
              size={148}
              color="#00ff0f"
              highlight="#00ffaa"
              intensity={1.2}
              sensitivity={1.35}
              onClick={handlePrimaryMicAction}
              ariaLabel={listening ? 'Stop voice capture' : 'Start voice capture'}
            />

            <div className={`vt-bars ${listening ? 'is-live' : ''}`} aria-hidden="true">
              {bars.map((val, idx) => (
                <span
                  key={idx}
                  className="vt-bar"
                  style={{
                    transform: `scaleY(${listening ? Math.max(0.16, val) : 0.14})`,
                    opacity: listening ? 0.5 + val * 0.5 : 0.3,
                  }}
                />
              ))}
            </div>

            <div className="vf-mic-controls">
              <button
                type="button"
                className={`vf-primary-mic-btn ${listening ? 'is-active' : ''}`}
                onClick={handlePrimaryMicAction}
                disabled={isAiParsing}
              >
                {captureMode === 'audio' && listening ? (
                  <>
                    <Square size={16} />
                    <span>Stop &amp; Transcribe</span>
                  </>
                ) : listening ? (
                  <>
                    <MicOff size={17} />
                    <span>Stop Listening</span>
                  </>
                ) : (
                  <>
                    <Mic size={17} />
                    <span>{captureMode === 'audio' ? 'Record Voice Note' : 'Start Speaking'}</span>
                  </>
                )}
              </button>
            </div>

            <span className="vt-status-text">
              {isAiParsing
                ? 'Transcribing audio & extracting transactions…'
                : listening
                ? captureMode === 'audio'
                  ? 'Recording audio… tap Stop & Transcribe when done'
                  : 'Listening… say merchant, amount & date'
                : sessionSavedCount > 0
                ? `${sessionSavedCount} entry saved this session`
                : 'Tap the orb or Start Speaking'}
            </span>
          </div>

          {errorMsg && <p className="vt-error">{errorMsg}</p>}

          <form onSubmit={handleConfirmAll} className="vf-form">
            <div className="vt-input-row">
              <input
                type="text"
                className="vt-input"
                placeholder='Speak or type e.g. "Paid 450 on Swiggy yesterday and 60 for auto"'
                value={transcript}
                onChange={(e) => {
                  setTranscript(e.target.value);
                  setAiDrafts(null);
                }}
                aria-label="Voice entry transcript"
              />
              <button
                type="button"
                className="vt-ai-parse-btn"
                onClick={() => handleSmartParse()}
                disabled={!transcript.trim() || isAiParsing}
              >
                <Sparkles size={15} />
                <span>{isAiParsing ? 'Parsing…' : 'AI Parse'}</span>
              </button>
            </div>

            <div className="vf-sample-row">
              <span>Try:</span>
              {SAMPLE_VOICE_PROMPTS.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  className="vf-sample-chip"
                  onClick={() => {
                    setTranscript(sample);
                    setAiDrafts(null);
                  }}
                >
                  {sample}
                </button>
              ))}
            </div>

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

            <button
              type="submit"
              className="vt-save-btn vf-confirm-btn"
              disabled={activeDrafts.length === 0 || isAiParsing}
            >
              <Check size={18} strokeWidth={2.5} />
              <span>
                {activeDrafts.length > 1
                  ? `Add ${activeDrafts.length} Transactions`
                  : 'Add Transaction'}
              </span>
            </button>
          </form>
        </div>

        {recentEntries.length > 0 && (
          <div className="vf-recent-card">
            <h2>Recent Ledger Entries</h2>
            <div className="vf-recent-list">
              {recentEntries.map((tx) => {
                const isIn = Number(tx.amount) > 0;
                return (
                  <div key={tx.id} className="vf-recent-item">
                    <div>
                      <strong>{tx.merchant}</strong>
                      <span>
                        {tx.category} · {tx.date}
                      </span>
                    </div>
                    <strong className={isIn ? 'is-in' : 'is-out'}>
                      {isIn ? '+' : '-'}
                      {formatVoiceCurrency(tx.amount, currency)}
                    </strong>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export default VoiceFinancePage;
