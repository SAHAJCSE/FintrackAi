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
  RotateCcw,
  RefreshCw,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { translate } from '../utils/i18n';
import { buildAiFinancialContext } from '../utils/aiContext';
import {
  LivePlaybackQueue,
  computeRms,
  downsampleFloat32,
  float32ToPcm16Base64,
} from '../utils/liveAudio';
import { EmeraldAuroraBg, VoiceWaveRibbon } from './CoachVisuals';
import SignalOrb from './SignalOrb';

function formatTimer(seconds = 0) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const LIVE_VOICES = ['Zephyr', 'Puck', 'Charon', 'Kore', 'Fenrir', 'Aoede'];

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
    jars = [],
    onboarding,
    language,
    theme,
    navigateTo,
    showToast,
  } = useFinance();

  const transactions = propTx || ctxTx || [];
  const t = (text) => translate(text, language);
  const visualMode = theme === 'light' ? 'light' : 'dark';

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [speakerOn, setSpeakerOn] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [selectedVoice, setSelectedVoice] = useState('Zephyr');
  const [lastFailedPrompt, setLastFailedPrompt] = useState('');

  // Live voice screen state (powered by Gemini 4 Live WebSocket)
  const [voiceMode, setVoiceMode] = useState(false);
  const [liveStatus, setLiveStatus] = useState('idle'); // 'idle' | 'connecting' | 'live' | 'error'
  const [liveError, setLiveError] = useState('');
  const [isPaused, setIsPaused] = useState(false);
  const [voiceSeconds, setVoiceSeconds] = useState(0);
  const [micAmplitude, setMicAmplitude] = useState(0.22);
  const [userLiveText, setUserLiveText] = useState('');
  const [coachLiveText, setCoachLiveText] = useState('');
  const [voiceCaption, setVoiceCaption] = useState('Connecting…');
  const [voiceMenuOpen, setVoiceMenuOpen] = useState(false);

  const listEndRef = useRef(null);
  const inputRef = useRef(null);
  const chatAbortRef = useRef(null);

  // Refs for live audio session lifecycle (avoids stale closures in audio callbacks)
  const wsRef = useRef(null);
  const inputCtxRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const processorRef = useRef(null);
  const sourceRef = useRef(null);
  const playbackQueueRef = useRef(null);
  const liveSessionIdRef = useRef(0);
  const pausedRef = useRef(false);
  const speakerOnRef = useRef(true);
  const isModelSpeakingRef = useRef(false);
  const pendingUserTurnRef = useRef('');
  const pendingCoachTurnRef = useRef('');
  const messagesRef = useRef(messages);

  pausedRef.current = isPaused;
  speakerOnRef.current = speakerOn;
  messagesRef.current = messages;

  const financialContext = useMemo(
    () =>
      buildAiFinancialContext({
        transactions,
        financialSummary,
        budgetUsage,
        subscriptions,
        splitGroups,
        jars,
        onboarding,
      }),
    [transactions, financialSummary, budgetUsage, subscriptions, splitGroups, jars, onboarding]
  );
  const contextRef = useRef(financialContext);
  contextRef.current = financialContext;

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
      if (!speakerOn || typeof window === 'undefined' || !window.speechSynthesis || !text) return;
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

  // --- Streaming Chat via /api/ai/chat (Gemini Interactions API) ---
  const sendMessage = useCallback(
    async (rawText, { isRetry = false } = {}) => {
      const text = String(rawText || '').trim();
      if (!text || isThinking) return;

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setMessages((prev) => [
          ...prev,
          ...(isRetry ? [] : [{ role: 'user', text }]),
          { role: 'error', text: 'You appear to be offline. Reconnect to chat with FinTrack AI.' },
        ]);
        setLastFailedPrompt(text);
        return;
      }

      stopSpeech();
      chatAbortRef.current?.abort();
      const controller = new AbortController();
      chatAbortRef.current = controller;

      const baseHistory = isRetry
        ? messagesRef.current.filter((m) => m.role === 'user' || m.role === 'coach')
        : [...messagesRef.current.filter((m) => m.role === 'user' || m.role === 'coach'), { role: 'user', text }];

      setMessages((prev) => {
        const cleaned = isRetry ? prev.filter((m, i) => !(i === prev.length - 1 && m.role === 'error')) : prev;
        return isRetry ? [...cleaned, { role: 'coach', text: '', streaming: true }] : [...cleaned, { role: 'user', text }, { role: 'coach', text: '', streaming: true }];
      });
      setInput('');
      setLastFailedPrompt('');
      setIsThinking(true);

      let accumulated = '';
      try {
        const res = await fetch('/api/ai/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: baseHistory,
            context: contextRef.current,
            language,
          }),
          signal: controller.signal,
        });

        if (!res.ok) {
          let errMsg = 'Could not reach FinTrack AI right now. Please try again.';
          try {
            const errBody = await res.json();
            if (errBody?.error) errMsg = errBody.error;
          } catch {
            // keep default
          }
          throw new Error(errMsg);
        }

        const reader = res.body?.getReader();
        if (!reader) throw new Error('Streaming response unavailable.');

        const decoder = new TextDecoder();
        let buffer = '';
        let streamError = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith('data:')) continue;
            const payloadStr = trimmed.slice(5).trim();
            if (!payloadStr) continue;
            let event;
            try {
              event = JSON.parse(payloadStr);
            } catch {
              continue;
            }
            if (event.type === 'delta' && event.text) {
              accumulated += event.text;
              setMessages((prev) => {
                const next = [...prev];
                const lastIdx = next.length - 1;
                if (lastIdx >= 0 && next[lastIdx].role === 'coach') {
                  next[lastIdx] = { ...next[lastIdx], text: accumulated, streaming: true };
                }
                return next;
              });
            } else if (event.type === 'error') {
              streamError = event.message || 'FinTrack AI encountered an error.';
            }
          }
        }

        if (streamError && !accumulated) {
          throw new Error(streamError);
        }

        setMessages((prev) => {
          const next = [...prev];
          const lastIdx = next.length - 1;
          if (lastIdx >= 0 && next[lastIdx].role === 'coach') {
            next[lastIdx] = { role: 'coach', text: accumulated.trim() };
          }
          return next;
        });

        if (streamError) {
          setMessages((prev) => [...prev, { role: 'error', text: streamError }]);
          setLastFailedPrompt(text);
        }
      } catch (err) {
        if (err?.name === 'AbortError') return;
        const message = err instanceof Error ? err.message : 'Could not reach FinTrack AI right now.';
        setLastFailedPrompt(text);
        setMessages((prev) => {
          const withoutEmptyStream = prev.filter((m, idx) => !(idx === prev.length - 1 && m.role === 'coach' && !m.text));
          return [...withoutEmptyStream, { role: 'error', text: message }];
        });
      } finally {
        if (chatAbortRef.current === controller) {
          chatAbortRef.current = null;
        }
        setIsThinking(false);
      }
    },
    [isThinking, language, stopSpeech]
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleClearChat = () => {
    chatAbortRef.current?.abort();
    stopSpeech();
    setMessages([]);
    setInput('');
    setLastFailedPrompt('');
    setVoiceCaption(liveStatus === 'live' ? 'Listening…' : 'Connecting…');
    setVoiceMenuOpen(false);
  };

  // --- Real-Time Two-Way Audio via Gemini 4 Live (/api/live WebSocket) ---
  const flushLiveTranscripts = useCallback(() => {
    const userTxt = pendingUserTurnRef.current.trim();
    const coachTxt = pendingCoachTurnRef.current.trim();
    pendingUserTurnRef.current = '';
    pendingCoachTurnRef.current = '';
    if (!userTxt && !coachTxt) return;

    setMessages((prev) => {
      const additions = [];
      if (userTxt) additions.push({ role: 'user', text: userTxt });
      if (coachTxt) additions.push({ role: 'coach', text: coachTxt });
      return [...prev, ...additions];
    });
  }, []);

  const stopLiveSession = useCallback(() => {
    liveSessionIdRef.current += 1;
    flushLiveTranscripts();

    if (processorRef.current) {
      try {
        processorRef.current.onaudioprocess = null;
        processorRef.current.disconnect();
      } catch {
        // ignore
      }
      processorRef.current = null;
    }
    if (sourceRef.current) {
      try {
        sourceRef.current.disconnect();
      } catch {
        // ignore
      }
      sourceRef.current = null;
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
    if (inputCtxRef.current) {
      try {
        inputCtxRef.current.close();
      } catch {
        // ignore
      }
      inputCtxRef.current = null;
    }
    if (playbackQueueRef.current) {
      playbackQueueRef.current.close();
      playbackQueueRef.current = null;
    }
    if (wsRef.current) {
      const ws = wsRef.current;
      wsRef.current = null;
      try {
        ws.onopen = null;
        ws.onmessage = null;
        ws.onerror = null;
        ws.onclose = null;
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'close' }));
        }
        ws.close();
      } catch {
        // ignore
      }
    }

    isModelSpeakingRef.current = false;
    setIsSpeaking(false);
    setLiveStatus('idle');
    setMicAmplitude(0.22);
    setUserLiveText('');
    setCoachLiveText('');
  }, [flushLiveTranscripts]);

  const startLiveSession = useCallback(
    async (voiceOverride) => {
      stopLiveSession();
      const sessionId = liveSessionIdRef.current;
      const isStale = () => liveSessionIdRef.current !== sessionId;

      setLiveError('');
      setUserLiveText('');
      setCoachLiveText('');
      setIsPaused(false);
      pausedRef.current = false;

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setLiveStatus('error');
        setLiveError('Offline — reconnect to start a live voice conversation.');
        setVoiceCaption('Offline');
        return;
      }

      if (!navigator?.mediaDevices?.getUserMedia) {
        setLiveStatus('error');
        setLiveError('Microphone access is not supported in this browser.');
        setVoiceCaption('Microphone unavailable');
        return;
      }

      setLiveStatus('connecting');
      setVoiceCaption('Connecting to FinTrack Live…');

      const voiceToUse = voiceOverride || selectedVoice;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/api/live?lang=${encodeURIComponent(language || 'en')}&voice=${encodeURIComponent(voiceToUse)}`;

      const playbackQueue = new LivePlaybackQueue({
        onStateChange: (playing) => {
          if (isStale()) return;
          isModelSpeakingRef.current = playing;
          setIsSpeaking(playing);
        },
        onAmplitude: (amp) => {
          if (isStale()) return;
          if (isModelSpeakingRef.current) setMicAmplitude(amp);
        },
      });
      playbackQueueRef.current = playbackQueue;

      // Unlock 24kHz playback context inside the live session launch gesture
      playbackQueue.ensureContext().catch(() => {});

      // 1. Capture microphone cleanly at 16kHz PCM (with automatic JS resampling fallback)
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      } catch {
        if (isStale()) return;
        setLiveStatus('error');
        setLiveError('Microphone permission was blocked. Allow microphone access and tap Reconnect.');
        setVoiceCaption('Mic permission needed');
        playbackQueue.close();
        playbackQueueRef.current = null;
        return;
      }

      if (isStale()) {
        stream.getTracks().forEach((tr) => {
          try {
            tr.stop();
          } catch {
            // ignore
          }
        });
        return;
      }
      mediaStreamRef.current = stream;

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const inputCtx = new AudioCtx({ sampleRate: 16000 });
      inputCtxRef.current = inputCtx;
      if (inputCtx.state === 'suspended') {
        try {
          await inputCtx.resume();
        } catch {
          // continue
        }
      }

      if (isStale()) return;

      // 2. Connect WebSocket bridge to server (/api/live -> gemini-4-live)
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (isStale()) return;
        ws.send(
          JSON.stringify({
            type: 'setup',
            language: language || 'en',
            voice: voiceToUse,
            context: contextRef.current,
          })
        );
      };

      ws.onmessage = (event) => {
        if (isStale()) return;
        let msg;
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }

        if (msg.type === 'ready') {
          setLiveStatus('live');
          setVoiceCaption('Listening… speak naturally');
          return;
        }

        if (msg.type === 'audio' && msg.data) {
          if (speakerOnRef.current && !pausedRef.current) {
            playbackQueue.enqueue(msg.data).catch(() => {});
          }
          return;
        }

        if (msg.type === 'inputTranscript' && msg.text) {
          if (pendingCoachTurnRef.current.trim()) {
            flushLiveTranscripts();
          }
          pendingUserTurnRef.current += msg.text;
          setUserLiveText(pendingUserTurnRef.current.trim());
          return;
        }

        if (msg.type === 'outputTranscript' && msg.text) {
          pendingCoachTurnRef.current += msg.text;
          setCoachLiveText(pendingCoachTurnRef.current.trim());
          return;
        }

        if (msg.type === 'interrupted') {
          playbackQueue.stopAll();
          pendingCoachTurnRef.current = '';
          setCoachLiveText('');
          return;
        }

        if (msg.type === 'turnComplete') {
          flushLiveTranscripts();
          setUserLiveText('');
          setVoiceCaption('Listening…');
          return;
        }

        if (msg.type === 'error') {
          setLiveStatus('error');
          setLiveError(msg.message || 'Live voice connection encountered an error.');
          setVoiceCaption(msg.message || 'Connection error');
          playbackQueue.stopAll();
          return;
        }

        if (msg.type === 'closed') {
          if (!isStale()) {
            flushLiveTranscripts();
            setLiveStatus((prev) => (prev === 'error' ? 'error' : 'idle'));
            setVoiceCaption((prev) => (prev.startsWith('Connection') ? prev : 'Session ended — tap Reconnect.'));
          }
        }
      };

      ws.onerror = () => {
        if (isStale()) return;
        setLiveStatus('error');
        setLiveError('Could not connect to FinTrack Live. Check your connection and try again.');
        setVoiceCaption('Connection failed');
      };

      ws.onclose = () => {
        if (isStale()) return;
        flushLiveTranscripts();
        setLiveStatus((prev) => (prev === 'error' ? 'error' : 'idle'));
      };

      // 3. Stream raw 16kHz PCM audio frames to the server WebSocket
      const source = inputCtx.createMediaStreamSource(stream);
      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      sourceRef.current = source;
      processorRef.current = processor;

      processor.onaudioprocess = (e) => {
        if (isStale() || pausedRef.current) return;
        const channel = e.inputBuffer.getChannelData(0);

        if (!isModelSpeakingRef.current) {
          const rms = computeRms(channel);
          setMicAmplitude(Math.max(0.2, Math.min(1, rms * 4.5)));
        }

        const socket = wsRef.current;
        if (!socket || socket.readyState !== WebSocket.OPEN) return;

        const resampled = downsampleFloat32(channel, e.inputBuffer.sampleRate, 16000);
        const pcmBase64 = float32ToPcm16Base64(resampled);
        try {
          socket.send(JSON.stringify({ type: 'audio', data: pcmBase64 }));
        } catch {
          // ignore transient send error
        }
      };

      source.connect(processor);
      processor.connect(inputCtx.destination);
    },
    [flushLiveTranscripts, language, selectedVoice, stopLiveSession]
  );

  useEffect(() => {
    if (!voiceMode) {
      stopLiveSession();
      setVoiceSeconds(0);
      setIsPaused(false);
      setLiveError('');
      return;
    }

    startLiveSession();
    const timer = setInterval(() => {
      if (!pausedRef.current) setVoiceSeconds((s) => s + 1);
    }, 1000);

    return () => {
      clearInterval(timer);
      stopLiveSession();
    };
  }, [voiceMode, startLiveSession, stopLiveSession]);

  useEffect(() => {
    return () => {
      chatAbortRef.current?.abort();
      stopSpeech();
      stopLiveSession();
    };
  }, [stopLiveSession, stopSpeech]);

  const handleTogglePause = () => {
    if (liveStatus === 'error' || liveStatus === 'idle') {
      startLiveSession();
      return;
    }
    const next = !isPaused;
    pausedRef.current = next;
    setIsPaused(next);
    if (next) {
      playbackQueueRef.current?.stopAll();
      setMicAmplitude(0.18);
    }
  };

  const handleChipClick = (chip) => {
    if (chip.route) {
      navigateTo(chip.route[0], chip.route[1]);
      return;
    }
    if (chip.prompt) {
      sendMessage(chip.prompt);
    }
  };

  const orbState = isThinking ? 'thinking' : isSpeaking ? 'speaking' : 'idle';
  const micScale = useMemo(() => 1 + (micAmplitude - 0.18) * 0.28, [micAmplitude]);

  const liveCaptionText = useMemo(() => {
    if (liveError) return liveError;
    if (isPaused) return t('Paused — tap play to resume');
    if (coachLiveText) return coachLiveText;
    if (userLiveText) return `"${userLiveText}"`;
    return voiceCaption;
  }, [coachLiveText, isPaused, liveError, t, userLiveText, voiceCaption]);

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
                <span className="ac-brand-logo" aria-hidden="true">
                  <img
                    src="/assets/aistudio/Gemini_Generated_Image__1__aad9d41a.png"
                    alt=""
                    className="ac-brand-logo-img"
                  />
                </span>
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
                      {m.role === 'coach' && m.streaming && !m.text ? (
                        <div className="ac-typing-dots" aria-label="Thinking">
                          <span />
                          <span />
                          <span />
                        </div>
                      ) : (
                        <p>{m.text}</p>
                      )}

                      {m.role === 'coach' && m.text && !m.streaming && (
                        <button
                          type="button"
                          className="ac-msg-speak"
                          onClick={() => speakText(m.text)}
                          aria-label="Read reply aloud"
                        >
                          <Volume2 size={13} />
                        </button>
                      )}

                      {m.role === 'error' && idx === messages.length - 1 && lastFailedPrompt && (
                        <button
                          type="button"
                          className="ac-retry-btn"
                          onClick={() => sendMessage(lastFailedPrompt, { isRetry: true })}
                        >
                          <RotateCcw size={13} />
                          <span>Retry</span>
                        </button>
                      )}
                    </motion.div>
                  ))}
                  <div ref={listEndRef} />
                </div>
              </div>
            )}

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
                      disabled={isThinking}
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
                    setVoiceMode(true);
                  }}
                  aria-label="Open live voice coach"
                  title="Live Voice Conversation"
                >
                  <Mic size={22} strokeWidth={2.2} />
                </button>
              </form>
            </div>
          </motion.div>
        ) : (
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
                  stopLiveSession();
                  setVoiceMode(false);
                }}
                aria-label="Back to AI Coach chat"
              >
                <ArrowLeft size={20} strokeWidth={2} />
              </button>

              <div className="ac-live-status-pill">
                <span
                  className={`ac-live-dot ${liveStatus === 'live' ? 'is-live' : liveStatus === 'error' ? 'is-error' : ''}`}
                />
                <span>
                  {liveStatus === 'connecting'
                    ? 'Connecting'
                    : liveStatus === 'live'
                    ? isSpeaking
                      ? 'Speaking'
                      : isPaused
                      ? 'Paused'
                      : 'Live'
                    : liveStatus === 'error'
                    ? 'Disconnected'
                    : 'Ready'}
                </span>
              </div>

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
                          const next = !speakerOn;
                          setSpeakerOn(next);
                          if (!next) playbackQueueRef.current?.stopAll();
                          setVoiceMenuOpen(false);
                        }}
                      >
                        {speakerOn ? <VolumeX size={15} /> : <Volume2 size={15} />}
                        <span>{speakerOn ? 'Mute AI audio' : 'Unmute AI audio'}</span>
                      </button>

                      <div className="ac-voice-picker">
                        <span className="ac-voice-picker-label">AI Voice</span>
                        <div className="ac-voice-picker-grid">
                          {LIVE_VOICES.map((voiceName) => (
                            <button
                              key={voiceName}
                              type="button"
                              className={`ac-voice-chip ${selectedVoice === voiceName ? 'is-active' : ''}`}
                              onClick={() => {
                                setSelectedVoice(voiceName);
                                setVoiceMenuOpen(false);
                                startLiveSession(voiceName);
                              }}
                            >
                              {voiceName}
                            </button>
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setVoiceMenuOpen(false);
                          startLiveSession();
                        }}
                      >
                        <RefreshCw size={15} />
                        <span>Reconnect</span>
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
                  amplitude={isSpeaking ? Math.max(0.55, micAmplitude) : micAmplitude}
                  active={liveStatus === 'live' && !isPaused}
                  mode={visualMode}
                />
              </div>

              <div className="ac-voice-timer">{formatTimer(voiceSeconds)}</div>

              <p className={`ac-voice-caption ${liveError ? 'is-error' : ''}`}>
                {liveCaptionText}
              </p>

              {(liveStatus === 'error' || liveStatus === 'idle') && (
                <button
                  type="button"
                  className="ac-retry-btn is-live"
                  onClick={() => startLiveSession()}
                >
                  <RefreshCw size={14} />
                  <span>Reconnect Live Voice</span>
                </button>
              )}
            </div>

            <div className="ac-voice-controls">
              <button
                type="button"
                className="ac-glass-circle is-lg"
                onClick={handleTogglePause}
                aria-label={isPaused ? 'Resume listening' : 'Pause listening'}
              >
                {isPaused || liveStatus === 'error' || liveStatus === 'idle' ? (
                  <Play size={20} strokeWidth={2.2} />
                ) : (
                  <Pause size={20} strokeWidth={2.2} />
                )}
              </button>

              <div className="ac-voice-orb-wrap">
                <span
                  className="ac-voice-ring is-r1"
                  style={{ transform: `scale(${isPaused || liveStatus !== 'live' ? 1 : micScale})` }}
                  aria-hidden="true"
                />
                <span
                  className="ac-voice-ring is-r2"
                  style={{
                    transform: `scale(${isPaused || liveStatus !== 'live' ? 1 : 1 + (micScale - 1) * 1.45})`,
                  }}
                  aria-hidden="true"
                />
                <button
                  type="button"
                  className={`ac-voice-mic-btn ${isPaused || liveStatus !== 'live' ? 'is-paused' : ''}`}
                  onClick={handleTogglePause}
                  aria-label="Microphone control"
                >
                  {isPaused || liveStatus !== 'live' ? (
                    <MicOff size={28} strokeWidth={2.2} />
                  ) : (
                    <Mic size={30} strokeWidth={2.2} />
                  )}
                </button>
              </div>

              <button
                type="button"
                className="ac-glass-circle is-lg"
                onClick={() => {
                  stopLiveSession();
                  setVoiceMode(false);
                }}
                aria-label="End live voice session"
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
