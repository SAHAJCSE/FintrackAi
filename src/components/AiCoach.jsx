import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  Volume2,
  VolumeX,
  Plus,
  Camera,
  Mic,
  MicOff,
  Pause,
  Play,
  X,
  MoreVertical,
  Send,
  Zap,
  Target,
  PiggyBank,
  HeartPulse,
  PieChart,
  ScanLine,
  Repeat,
  Users,
  Trash2,
} from 'lucide-react';
import { normalizeCategory } from '../utils/finance';
import { useFinance } from '../context/FinanceContext';
import { translate } from '../utils/i18n';
import { EmeraldAuroraBg, VoiceWaveRibbon } from './CoachVisuals';
import SignalOrb from './SignalOrb';

function formatMoney(value, currency = 'INR') {
  const num = Number(value) || 0;
  try {
    return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(Math.abs(num));
  } catch {
    return `₹${Math.round(Math.abs(num)).toLocaleString('en-IN')}`;
  }
}

function formatTimer(seconds = 0) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const CHIP_ROWS = [
  [
    { id: 'spending', label: 'Spending', icon: Zap, prompt: 'How much did I spend this month?' },
    { id: 'budget', label: 'Budget Plan', icon: Target, prompt: 'How is my budget pacing?' },
    { id: 'tips', label: 'Save Tips', icon: PiggyBank, prompt: 'How can I improve my savings?' },
    { id: 'score', label: 'Health Score', icon: HeartPulse, prompt: 'What is my financial health score?' },
  ],
  [
    { id: 'topcat', label: 'Top Category', icon: PieChart, prompt: 'Where am I overspending?' },
    { id: 'scan', label: 'Scan Receipt', icon: ScanLine, route: ['scanner', '/receipt-scanner'] },
    { id: 'subs', label: 'Subscriptions', icon: Repeat, prompt: 'What are my subscriptions?' },
    { id: 'split', label: 'Split Bill', icon: Users, route: ['split', '/split'] },
  ],
];

export default function AiCoach({ transactions: propTx }) {
  const {
    transactions: ctxTx,
    financialSummary,
    budgetUsage = {},
    subscriptions = [],
    splitGroups = [],
    onboarding,
    language,
    theme,
    navigateTo,
    showToast,
  } = useFinance();

  const transactions = propTx || ctxTx || [];
  const currency = onboarding?.currency || 'INR';
  const t = (text) => translate(text, language);
  const visualMode = theme === 'light' ? 'light' : 'dark';

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [speakerOn, setSpeakerOn] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Live voice screen state
  const [voiceMode, setVoiceMode] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [voiceSeconds, setVoiceSeconds] = useState(0);
  const [micAmplitude, setMicAmplitude] = useState(0.24);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [voiceCaption, setVoiceCaption] = useState('Listening…');
  const [voiceMenuOpen, setVoiceMenuOpen] = useState(false);

  const listEndRef = useRef(null);
  const inputRef = useRef(null);
  const recognitionRef = useRef(null);
  const audioCtxRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const ampRafRef = useRef(0);
  const voiceRestartTimerRef = useRef(0);
  const voiceSessionIdRef = useRef(0);
  const pausedRef = useRef(false);
  pausedRef.current = isPaused;

  const hasChat = messages.length > 0;

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isThinking]);

  const stopSpeech = useCallback(() => {
    try {
      window.speechSynthesis?.cancel();
    } catch {
      // ignore
    }
    setIsSpeaking(false);
  }, []);

  const speakText = useCallback(
    (text) => {
      if (!speakerOn || typeof window === 'undefined' || !window.speechSynthesis) return;
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.rate = 1.02;
        utter.pitch = 1.0;
        utter.onstart = () => setIsSpeaking(true);
        utter.onend = () => setIsSpeaking(false);
        utter.onerror = () => setIsSpeaking(false);
        window.speechSynthesis.speak(utter);
      } catch {
        setIsSpeaking(false);
      }
    },
    [speakerOn]
  );

  const getReply = useCallback(
    (question) => {
      const q = String(question || '').toLowerCase();
      const expenses = transactions.filter((tx) => Number(tx.amount) < 0);
      const incomes = transactions.filter((tx) => Number(tx.amount) > 0);
      const totalExp = expenses.reduce((sum, tx) => sum + Math.abs(Number(tx.amount) || 0), 0);
      const totalInc = incomes.reduce((sum, tx) => sum + Math.abs(Number(tx.amount) || 0), 0);

      if (q.includes('subscription') || q.includes('सदस्यता') || q.includes('ਗਾਹਕੀ')) {
        const activeSubs = (Array.isArray(subscriptions) ? subscriptions : []).filter(
          (s) => s.status !== 'Paused' && s.status !== 'Cancelled'
        );
        if (activeSubs.length > 0) {
          const monthly = activeSubs.reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
          return `You have ${activeSubs.length} active subscriptions totaling ${formatMoney(monthly, currency)}/month: ${activeSubs
            .slice(0, 4)
            .map((s) => `${s.name} (${formatMoney(s.amount, currency)})`)
            .join(', ')}.`;
        }
        const txSubs = transactions.filter((tx) =>
          /netflix|hotstar|jiohotstar|jiocinema|spotify|prime|youtube|apple/i.test(tx.merchant || '')
        );
        return txSubs.length
          ? `Found subscriptions in your transactions: ${txSubs.map((s) => `${s.merchant} (${formatMoney(s.amount, currency)})`).join(', ')}.`
          : 'No active subscriptions found yet. Open Subscriptions from More to track them.';
      }

      if (q.includes('split')) {
        const count = (Array.isArray(splitGroups) ? splitGroups : []).reduce(
          (sum, g) => sum + (g.expenses?.length || 0),
          0
        );
        return count > 0
          ? `You have ${count} saved split bills. Tap Split Bill on the dashboard to review or add a new one.`
          : 'No split bills recorded yet. Tap the Split Bill chip below to share a bill with friends.';
      }

      if (!transactions.length) {
        return 'No transactions logged yet. Use Instant Add, Voice, or Scan Receipt to add your first entry and I will analyze it right away.';
      }

      if (q.includes('health') || q.includes('score')) {
        const s = financialSummary?.healthScore ?? 0;
        const label = s >= 75 ? 'Strong' : s >= 50 ? 'Steady' : 'Needs Attention';
        return `Your Financial Health Score is ${s}/100 (${label}). Income logged: ${formatMoney(totalInc, currency)}, spending: ${formatMoney(totalExp, currency)}.`;
      }

      if (q.includes('budget') || q.includes('pacing')) {
        const over = Object.entries(budgetUsage).filter(([, u]) => u.isOver);
        if (over.length) {
          return `Over budget in: ${over.map(([c, u]) => `${c} (${u.percent}%)`).join(', ')}. Total spent so far is ${formatMoney(totalExp, currency)}.`;
        }
        return `All tracked categories look on pace! Total spent so far: ${formatMoney(totalExp, currency)}.`;
      }

      if (q.includes('save') || q.includes('tip')) {
        const r = financialSummary?.savingsRate ?? (totalInc > 0 ? Math.round(((totalInc - totalExp) / totalInc) * 100) : 0);
        return r >= 20
          ? `Nice pace — your savings rate is ${r}%. Moving surplus into a goal each payday keeps it compounding.`
          : `Your savings rate is ${r}%. Aim for 20% by trimming your highest discretionary category first.`;
      }

      if (q.includes('coffee') || q.includes('cafe') || q.includes('food') || q.includes('groc') || q.includes('snack')) {
        const foodSum = expenses
          .filter((tx) => ['Food', 'Groceries', 'Snacks'].includes(normalizeCategory(tx.category)))
          .reduce((sum, tx) => sum + Math.abs(Number(tx.amount) || 0), 0);
        return `You've spent ${formatMoney(foodSum, currency)} on food, snacks & groceries across your records.`;
      }

      if (q.includes('income') || q.includes('earn') || q.includes('salary')) {
        return `Total income recorded is ${formatMoney(totalInc, currency)}, leaving a net balance of ${formatMoney(totalInc - totalExp, currency)}.`;
      }

      if (q.includes('overspend') || q.includes('highest') || q.includes('top') || q.includes('category')) {
        const map = {};
        expenses.forEach((tx) => {
          const c = normalizeCategory(tx.category);
          map[c] = (map[c] || 0) + Math.abs(Number(tx.amount) || 0);
        });
        const top = Object.entries(map).sort((a, b) => b[1] - a[1])[0];
        if (!top) return 'No expenses recorded yet.';
        const share = totalExp > 0 ? Math.round((top[1] / totalExp) * 100) : 0;
        return `Your top category is ${top[0]} at ${formatMoney(top[1], currency)} (${share}% of your total spending).`;
      }

      if (q.includes('spend') || q.includes('month') || q.includes('total') || q.includes('खर्च') || q.includes('ਖਰਚ')) {
        return `You've spent ${formatMoney(totalExp, currency)} across ${expenses.length} expenses, with ${formatMoney(totalInc, currency)} in income.`;
      }

      return `You have ${transactions.length} transactions tracked (${formatMoney(totalExp, currency)} spent). Ask me about spending, top category, budget pacing, savings tips, or subscriptions.`;
    },
    [transactions, financialSummary, budgetUsage, subscriptions, splitGroups, currency]
  );

  const sendMessage = useCallback(
    (rawText, { speak = false } = {}) => {
      const text = String(rawText || '').trim();
      if (!text) return;

      setMessages((prev) => [...prev, { role: 'user', text }]);
      setInput('');
      setIsThinking(true);

      const delay = 420;
      setTimeout(() => {
        const reply = getReply(text);
        setMessages((prev) => [...prev, { role: 'coach', text: reply }]);
        setIsThinking(false);
        if (voiceMode) setVoiceCaption(reply);
        if (speak || (speakerOn && voiceMode)) {
          speakText(reply);
        }
      }, delay);
    },
    [getReply, speakerOn, speakText, voiceMode]
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage(input, { speak: false });
  };

  const handleClearChat = () => {
    stopSpeech();
    setMessages([]);
    setInput('');
    setVoiceCaption('Listening…');
    setVoiceMenuOpen(false);
  };

  // --- Voice mode audio analyzer & SpeechRecognition lifecycle ---
  const releaseMediaMeter = useCallback(() => {
    if (ampRafRef.current) {
      cancelAnimationFrame(ampRafRef.current);
      ampRafRef.current = 0;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((tr) => {
        try {
          tr.stop();
        } catch {
          // ignore
        }
      });
      mediaStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      try {
        audioCtxRef.current.close();
      } catch {
        // ignore
      }
      audioCtxRef.current = null;
    }
  }, []);

  const stopVoiceEngine = useCallback(() => {
    voiceSessionIdRef.current += 1;
    if (voiceRestartTimerRef.current) {
      clearTimeout(voiceRestartTimerRef.current);
      voiceRestartTimerRef.current = 0;
    }
    if (recognitionRef.current) {
      const rec = recognitionRef.current;
      recognitionRef.current = null;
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
    releaseMediaMeter();
  }, [releaseMediaMeter]);

  const startVoiceEngine = useCallback(() => {
    stopVoiceEngine();
    const sessionId = voiceSessionIdRef.current;
    const isStale = () => voiceSessionIdRef.current !== sessionId;

    let fatalError = false;
    let retriedAudioCapture = false;
    let skipMeter = false;

    const startFallbackPulse = () => {
      if (ampRafRef.current) cancelAnimationFrame(ampRafRef.current);
      const fallbackTick = () => {
        if (isStale()) return;
        if (!pausedRef.current) {
          setMicAmplitude(0.28 + Math.abs(Math.sin(performance.now() * 0.004)) * 0.25);
        }
        ampRafRef.current = requestAnimationFrame(fallbackTick);
      };
      ampRafRef.current = requestAnimationFrame(fallbackTick);
    };

    const startMicMeter = async () => {
      releaseMediaMeter();
      if (isStale()) return;
      if (skipMeter || !navigator?.mediaDevices?.getUserMedia) {
        startFallbackPulse();
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (isStale() || skipMeter) {
          stream.getTracks().forEach((t) => {
            try {
              t.stop();
            } catch {
              // ignore
            }
          });
          return;
        }
        mediaStreamRef.current = stream;
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) {
          startFallbackPulse();
          return;
        }
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        if (ctx.state === 'suspended') {
          try {
            await ctx.resume();
          } catch {
            // continue even if resume fails
          }
        }
        if (isStale()) {
          try {
            ctx.close();
          } catch {
            // ignore
          }
          return;
        }
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);

        const tick = () => {
          if (isStale()) return;
          if (!pausedRef.current) {
            analyser.getByteFrequencyData(data);
            let sum = 0;
            for (let i = 0; i < data.length; i++) sum += data[i];
            const avg = sum / data.length / 255;
            setMicAmplitude(Math.max(0.18, Math.min(1, avg * 2.9)));
          }
          ampRafRef.current = requestAnimationFrame(tick);
        };
        ampRafRef.current = requestAnimationFrame(tick);
      } catch {
        if (!isStale()) startFallbackPulse();
      }
    };

    // Offline guard — Web Speech API requires connectivity on most browsers
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setVoiceCaption('Offline — tap Back to type your question.');
      startFallbackPulse();
      return;
    }

    // Start Web Speech API first, then attach mic meter once active to avoid audio-capture conflicts
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceCaption('Voice recognition unavailable in this browser — tap Back to type.');
      return;
    }

    let restartCount = 0;
    const launchRec = () => {
      if (isStale() || fatalError || pausedRef.current) return;
      const rec = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = language === 'hi' ? 'hi-IN' : language === 'pa' ? 'pa-IN' : 'en-IN';

      rec.onstart = () => {
        if (isStale()) return;
        restartCount = 0;
        startMicMeter();
      };

      rec.onresult = (event) => {
        if (pausedRef.current || isStale()) return;
        let interim = '';
        let finalChunk = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          if (res.isFinal) finalChunk += res[0].transcript;
          else interim += res[0].transcript;
        }
        if (interim) setLiveTranscript(interim.trim());
        if (finalChunk.trim()) {
          const spoken = finalChunk.trim();
          setLiveTranscript('');
          setVoiceCaption(`"${spoken}"`);
          sendMessage(spoken, { speak: true });
        }
      };

      rec.onerror = (e) => {
        if (isStale()) return;
        const code = e?.error || '';
        if (code === 'aborted' || code === 'no-speech') return;
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          fatalError = true;
          releaseMediaMeter();
          setVoiceCaption('Microphone permission blocked. Allow mic access or tap Back to type.');
          return;
        }
        if (code === 'audio-capture') {
          releaseMediaMeter();
          if (!retriedAudioCapture) {
            retriedAudioCapture = true;
            skipMeter = true;
            voiceRestartTimerRef.current = window.setTimeout(() => {
              if (!isStale() && !fatalError && !pausedRef.current) launchRec();
            }, 240);
            return;
          }
          fatalError = true;
          setVoiceCaption('Microphone unavailable — check permissions or tap Back to type.');
          return;
        }
        if (code === 'network') {
          fatalError = true;
          releaseMediaMeter();
          setVoiceCaption('Speech service unavailable — check connection or tap Back to type.');
        }
      };

      rec.onend = () => {
        if (recognitionRef.current === rec) {
          recognitionRef.current = null;
        }
        if (!isStale() && !fatalError && !pausedRef.current && restartCount < 4) {
          restartCount += 1;
          voiceRestartTimerRef.current = window.setTimeout(launchRec, 240);
        }
      };

      recognitionRef.current = rec;
      try {
        rec.start();
      } catch {
        fatalError = true;
        releaseMediaMeter();
        setVoiceCaption('Could not start microphone — tap Back to type.');
      }
    };

    launchRec();
  }, [language, releaseMediaMeter, sendMessage, stopVoiceEngine]);

  useEffect(() => {
    if (!voiceMode) {
      stopVoiceEngine();
      setVoiceSeconds(0);
      setIsPaused(false);
      setLiveTranscript('');
      return;
    }

    startVoiceEngine();
    const timer = setInterval(() => {
      if (!pausedRef.current) setVoiceSeconds((s) => s + 1);
    }, 1000);

    return () => {
      clearInterval(timer);
      stopVoiceEngine();
    };
  }, [voiceMode, startVoiceEngine, stopVoiceEngine]);

  useEffect(() => {
    return () => {
      stopSpeech();
      stopVoiceEngine();
    };
  }, [stopSpeech, stopVoiceEngine]);

  const handleChipClick = (chip) => {
    if (chip.route) {
      navigateTo(chip.route[0], chip.route[1]);
      return;
    }
    if (chip.prompt) {
      sendMessage(chip.prompt, { speak: false });
    }
  };

  const orbState = isThinking ? 'thinking' : isSpeaking ? 'speaking' : 'idle';
  const micScale = useMemo(() => 1 + (micAmplitude - 0.18) * 0.28, [micAmplitude]);

  return (
    <div className={`ac-root is-${visualMode}`}>
      <EmeraldAuroraBg
        mode={visualMode}
        intensity={voiceMode ? 1.15 : 0.95}
        boostBottom={voiceMode}
      />

      <AnimatePresence mode="wait">
        {!voiceMode ? (
          <motion.div
            key="chat-view"
            className="ac-shell"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.22 }}
          >
            {/* Top Bar (matches Screenshot 2) */}
            <header className="ac-topbar">
              <button
                type="button"
                className="ac-glass-circle"
                onClick={() => navigateTo('dashboard', '/dashboard')}
                aria-label="Back to dashboard"
              >
                <ArrowLeft size={20} strokeWidth={2} />
              </button>

              <div className="ac-brand-pill">
                <span className="ac-brand-logo" aria-hidden="true">F</span>
                <div className="ac-brand-text">
                  <strong>FinTrack</strong>
                  <small>{t('AI Assistant')}</small>
                </div>
              </div>

              <button
                type="button"
                className="ac-glass-circle"
                onClick={() => {
                  const next = !speakerOn;
                  setSpeakerOn(next);
                  if (!next) stopSpeech();
                  showToast?.(next ? 'Voice replies enabled' : 'Voice replies muted', 'info');
                }}
                aria-label={speakerOn ? 'Mute voice replies' : 'Enable voice replies'}
                title={speakerOn ? 'Speaker on' : 'Speaker muted'}
              >
                {speakerOn ? <Volume2 size={20} strokeWidth={2} /> : <VolumeX size={20} strokeWidth={2} />}
              </button>
            </header>

            {/* Hero Orb or Active Chat Feed */}
            {!hasChat ? (
              <div className="ac-hero">
                <motion.div
                  className="ac-orb-wrap"
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                >
                  <SignalOrb
                    state={orbState}
                    size={204}
                    color="#00ff0f"
                    highlight="#00ffaa"
                    intensity={1.2}
                  />
                </motion.div>

                <p className="ac-hero-sub">{t("Hi, I'm FinTrack!")}</p>
                <h1 className="ac-hero-title">
                  {t('How can I help')}
                  <br />
                  {t('you today?')}
                </h1>
              </div>
            ) : (
              <div className="ac-chat-area">
                <div className="ac-mini-orb-bar">
                  <SignalOrb
                    state={orbState}
                    size={42}
                    color="#00ff0f"
                    highlight="#00ffaa"
                    intensity={1.2}
                    followPointer={false}
                  />
                  <span>{isThinking ? t('Thinking…') : isSpeaking ? t('Speaking…') : t('FinTrack AI Coach')}</span>
                </div>

                <div className="ac-messages">
                  {messages.map((m, idx) => (
                    <motion.div
                      key={`${m.role}-${idx}`}
                      className={`ac-msg is-${m.role}`}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2 }}
                    >
                      <p>{m.text}</p>
                      {m.role === 'coach' && (
                        <button
                          type="button"
                          className="ac-msg-speak"
                          onClick={() => speakText(m.text)}
                          aria-label="Read reply aloud"
                        >
                          <Volume2 size={13} />
                        </button>
                      )}
                    </motion.div>
                  ))}

                  {isThinking && (
                    <div className="ac-msg is-coach is-typing">
                      <span />
                      <span />
                      <span />
                    </div>
                  )}
                  <div ref={listEndRef} />
                </div>
              </div>
            )}

            {/* 2-row Quick Action Pills (matches Screenshot 2 layout) */}
            <div className="ac-bottom-dock">
              <div className="ac-chips-rows">
                {CHIP_ROWS.map((row, rIdx) => (
                  <div key={rIdx} className="ac-chips-row">
                    {row.map((chip) => {
                      const Icon = chip.icon;
                      return (
                        <button
                          key={chip.id}
                          type="button"
                          className="ac-chip"
                          onClick={() => handleChipClick(chip)}
                        >
                          <Icon size={15} strokeWidth={2} />
                          <span>{t(chip.label)}</span>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>

              {/* Composer Capsule + Glowing Green Mic Orb */}
              <form className="ac-composer-row" onSubmit={handleSubmit}>
                <div className="ac-composer-pill">
                  <button
                    type="button"
                    className="ac-composer-plus"
                    onClick={handleClearChat}
                    aria-label="New chat"
                    title="New chat"
                  >
                    <Plus size={19} strokeWidth={2.2} />
                  </button>

                  <input
                    ref={inputRef}
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={t('Message...')}
                    enterKeyHint="send"
                  />

                  {input.trim() ? (
                    <button
                      type="submit"
                      className="ac-composer-icon is-send"
                      aria-label="Send message"
                    >
                      <Send size={17} strokeWidth={2.2} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="ac-composer-icon"
                      onClick={() => navigateTo('scanner', '/receipt-scanner')}
                      aria-label="Scan receipt"
                      title="Scan receipt"
                    >
                      <Camera size={19} strokeWidth={2} />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  className="ac-mic-fab"
                  onClick={() => {
                    stopSpeech();
                    setVoiceCaption('Listening…');
                    setVoiceMode(true);
                  }}
                  aria-label="Open live voice coach"
                  title="Voice Coach"
                >
                  <Mic size={22} strokeWidth={2.2} />
                </button>
              </form>
            </div>
          </motion.div>
        ) : (
          /* Voice Coach Live Screen (matches Screenshot 1!) */
          <motion.div
            key="voice-view"
            className="ac-shell ac-voice-shell"
            initial={{ opacity: 0, scale: 1.03 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.26 }}
          >
            <header className="ac-topbar">
              <button
                type="button"
                className="ac-glass-circle"
                onClick={() => {
                  stopSpeech();
                  setVoiceMode(false);
                }}
                aria-label="Back to AI Coach chat"
              >
                <ArrowLeft size={20} strokeWidth={2} />
              </button>

              <div className="ac-menu-anchor">
                <button
                  type="button"
                  className="ac-glass-circle"
                  onClick={() => setVoiceMenuOpen((v) => !v)}
                  aria-label="Voice options"
                >
                  <MoreVertical size={20} strokeWidth={2} />
                </button>
                <AnimatePresence>
                  {voiceMenuOpen && (
                    <motion.div
                      className="ac-voice-menu"
                      initial={{ opacity: 0, y: -6, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -6, scale: 0.95 }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSpeakerOn((v) => !v);
                          setVoiceMenuOpen(false);
                        }}
                      >
                        {speakerOn ? <VolumeX size={15} /> : <Volume2 size={15} />}
                        <span>{speakerOn ? 'Mute replies' : 'Unmute replies'}</span>
                      </button>
                      <button type="button" onClick={handleClearChat}>
                        <Trash2 size={15} />
                        <span>Clear chat</span>
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </header>

            <div className="ac-voice-stage">
              <div className="ac-wave-wrap">
                <VoiceWaveRibbon
                  amplitude={isSpeaking ? 0.72 : micAmplitude}
                  active={!isPaused}
                  mode={visualMode}
                />
              </div>

              <div className="ac-voice-timer">{formatTimer(voiceSeconds)}</div>

              <p className="ac-voice-caption">
                {isPaused
                  ? t('Paused — tap play to resume')
                  : liveTranscript || voiceCaption}
              </p>
            </div>

            <div className="ac-voice-controls">
              <button
                type="button"
                className="ac-glass-circle is-lg"
                onClick={() => {
                  const next = !isPaused;
                  pausedRef.current = next;
                  setIsPaused(next);
                  if (next) {
                    stopSpeech();
                    stopVoiceEngine();
                  } else {
                    setVoiceCaption('Listening…');
                    startVoiceEngine();
                  }
                }}
                aria-label={isPaused ? 'Resume listening' : 'Pause listening'}
              >
                {isPaused ? <Play size={20} strokeWidth={2.2} /> : <Pause size={20} strokeWidth={2.2} />}
              </button>

              <div className="ac-voice-orb-wrap">
                <span
                  className="ac-voice-ring is-r1"
                  style={{ transform: `scale(${isPaused ? 1 : micScale})` }}
                  aria-hidden="true"
                />
                <span
                  className="ac-voice-ring is-r2"
                  style={{ transform: `scale(${isPaused ? 1 : 1 + (micScale - 1) * 1.45})` }}
                  aria-hidden="true"
                />
                <button
                  type="button"
                  className={`ac-voice-mic-btn ${isPaused ? 'is-paused' : ''}`}
                  onClick={() => setIsPaused((v) => !v)}
                  aria-label="Microphone control"
                >
                  {isPaused ? <MicOff size={28} strokeWidth={2.2} /> : <Mic size={30} strokeWidth={2.2} />}
                </button>
              </div>

              <button
                type="button"
                className="ac-glass-circle is-lg"
                onClick={() => {
                  stopSpeech();
                  setVoiceMode(false);
                }}
                aria-label="Close voice mode"
              >
                <X size={21} strokeWidth={2.2} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
