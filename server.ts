import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, type WebSocket } from 'ws';
import { GoogleGenAI, Modality, type LiveServerMessage } from '@google/genai';
import stocksHandler from './api/stocks.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isProd = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT) || 3000;

const CHAT_MODEL = 'gemini-helium';
const LIVE_MODEL = 'gemini-4-live';
const TRANSCRIBE_MODEL = 'gemini-3.5-transcribe';
const ALLOWED_VOICES = new Set(['Zephyr', 'Puck', 'Charon', 'Kore', 'Fenrir', 'Aoede']);
const ALLOWED_VOICE_CATEGORIES = new Set([
  'Food',
  'Groceries',
  'Transport',
  'Shopping',
  'Entertainment',
  'Bills',
  'Health',
  'Home',
  'Learning',
  'Fun',
  'Income',
  'Personal',
  'Utilities',
  'Others',
]);
const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/ogg',
  'audio/aac',
]);

let cachedKey = '';
let cachedAi: GoogleGenAI | null = null;
let cachedLiveAi: GoogleGenAI | null = null;
let cachedAudioAi: GoogleGenAI | null = null;

function getGeminiApiKey(): string {
  return (process.env.GEMINI_API_KEY || '').trim();
}

function getAiClient(): GoogleGenAI {
  const key = getGeminiApiKey();
  if (!cachedAi || cachedKey !== key) {
    cachedKey = key;
    cachedAi = new GoogleGenAI({
      apiKey: key,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    cachedLiveAi = new GoogleGenAI({
      apiKey: key,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    cachedAudioAi = new GoogleGenAI({
      apiKey: key,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedAi;
}

function getLiveAiClient(): GoogleGenAI {
  getAiClient();
  return cachedLiveAi!;
}

function getAudioAiClient(): GoogleGenAI {
  getAiClient();
  return cachedAudioAi!;
}

function sanitizeText(value: unknown, maxLen = 4000): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function buildSystemInstruction(rawContext: unknown, language: unknown, forVoice = false): string {
  const langMap: Record<string, string> = {
    en: 'English',
    hi: 'Hindi (or Hinglish if the user mixes English and Hindi)',
    pa: 'Punjabi (or natural Punjabi-English mix if appropriate)',
  };
  const langCode = typeof language === 'string' && langMap[language] ? language : 'en';
  const targetLang = langMap[langCode];

  let contextJson = '{}';
  try {
    if (rawContext && typeof rawContext === 'object') {
      contextJson = JSON.stringify(rawContext).slice(0, 8000);
    }
  } catch {
    contextJson = '{}';
  }

  const styleRules = forVoice
    ? [
        'You are in a live, two-way spoken voice conversation inside FinTrack AI.',
        'Keep responses natural, warm, concise (1 to 3 short spoken sentences), and conversational.',
        'Never use markdown, bullet symbols, asterisks, or raw JSON in your reply.',
        'Read amounts naturally for speech (for example, "twelve hundred rupees" or "forty-five dollars").',
      ].join(' ')
    : [
        'You are FinTrack AI Coach, a smart, encouraging personal finance assistant.',
        'Give concise, actionable, well-structured answers grounded strictly in the user data below.',
        'Format currency clearly matching the user currency. Avoid filler disclaimers unless genuinely needed.',
        'Keep replies readable (short paragraphs or compact bullet points, no walls of text).',
      ].join(' ');

  return [
    styleRules,
    `Respond primarily in ${targetLang}, matching the user's language if they switch.`,
    'Do not invent transactions, balances, or subscriptions that are not present in the snapshot.',
    'If the user has no transactions yet, politely guide them to add one via Instant Add, Voice Add, or Receipt Scanner.',
    'User live financial snapshot (JSON):',
    contextJson,
  ].join('\n\n');
}

function extractErrorDetails(err: unknown): string {
  if (!err || typeof err !== 'object') return String(err || '');
  const obj = err as {
    message?: unknown;
    body?: unknown;
    error?: unknown;
    cause?: unknown;
  };
  const parts: string[] = [];
  for (const field of [obj.message, obj.body, obj.error]) {
    if (typeof field === 'string' && field) {
      parts.push(field);
    } else if (field && typeof field === 'object') {
      try {
        parts.push(JSON.stringify(field));
      } catch {
        // ignore circular error object
      }
    }
  }
  if (obj.cause && obj.cause !== err) {
    parts.push(extractErrorDetails(obj.cause));
  }
  return parts.join('\n');
}

function isRetryableGeminiError(err: unknown): boolean {
  const errObj =
    err && typeof err === 'object' ? (err as { status?: number; code?: number | string }) : {};
  const status =
    typeof errObj.status === 'number'
      ? errObj.status
      : typeof errObj.code === 'number'
      ? errObj.code
      : 0;
  if (status === 429 || (status >= 500 && status < 600)) return true;
  const lower = extractErrorDetails(err).toLowerCase();
  return (
    lower.includes('econnreset') ||
    lower.includes('etimedout') ||
    lower.includes('unavailable') ||
    lower.includes('temporarily')
  );
}

function formatGeminiError(err: unknown): { status: number; message: string; reason: string } {
  const errObj =
    err && typeof err === 'object'
      ? (err as { status?: number; code?: number | string })
      : {};
  const status = typeof errObj.status === 'number' ? errObj.status : typeof errObj.code === 'number' ? errObj.code : 0;
  const details = extractErrorDetails(err);
  const lower = details.toLowerCase();

  if (!getGeminiApiKey()) {
    return {
      status: 503,
      reason: 'MISSING_API_KEY',
      message: 'Gemini API key is not configured yet. Please select or add it in Settings > Secrets.',
    };
  }
  if (
    status === 401 ||
    status === 403 ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('api key') ||
    lower.includes('permission_denied')
  ) {
    return {
      status: 403,
      reason: 'API_KEY_INVALID',
      message: 'Gemini API key is missing or invalid. Please check or select it in Settings > Secrets.',
    };
  }
  if (status === 429 || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      status: 429,
      reason: 'RESOURCE_EXHAUSTED',
      message: 'AI quota limit reached. Please wait a moment or check your billing tier in Settings > Secrets.',
    };
  }
  if (status === 404 || lower.includes('not_found')) {
    return {
      status: 404,
      reason: 'NOT_FOUND',
      message: 'The requested AI model is currently unavailable. Please try again shortly.',
    };
  }
  if (status === 400 || lower.includes('invalid_argument')) {
    return {
      status: 400,
      reason: 'INVALID_ARGUMENT',
      message: 'Could not process that chat request. Try starting a new chat or rephrasing your message.',
    };
  }
  return {
    status: status || 502,
    reason: 'UPSTREAM_ERROR',
    message: 'Could not reach FinTrack AI right now. Please try again.',
  };
}

function normalizeTurns(rawMessages: unknown[]): Array<{ role: 'user' | 'model'; text: string }> {
  const cleaned = rawMessages
    .slice(-16)
    .map((m) => {
      const item = m && typeof m === 'object' ? (m as { role?: unknown; text?: unknown }) : {};
      const role: 'user' | 'model' =
        item.role === 'coach' || item.role === 'model' || item.role === 'assistant' ? 'model' : 'user';
      return { role, text: sanitizeText(item.text, 4000) };
    })
    .filter((m) => m.text.length > 0);

  const normalized: Array<{ role: 'user' | 'model'; text: string }> = [];
  for (const msg of cleaned) {
    if (normalized.length === 0 && msg.role === 'model') continue;
    const prev = normalized[normalized.length - 1];
    if (prev && prev.role === msg.role) {
      prev.text = `${prev.text}\n\n${msg.text}`.slice(0, 6000);
    } else {
      normalized.push({ ...msg });
    }
  }
  return normalized;
}

function sendJson(res: express.Response, status: number, payload: unknown) {
  res.status(status).json(payload);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '6mb' }));

  // Preserve existing live stock market endpoint
  app.get('/api/stocks', (req, res) => {
    stocksHandler(req, res);
  });

  // Safe configuration probe (exposes no secrets)
  app.get('/api/ai/health', (_req, res) => {
    sendJson(res, 200, {
      configured: Boolean(getGeminiApiKey()),
      chatModel: CHAT_MODEL,
      liveModel: LIVE_MODEL,
    });
  });

  // Streaming multi-turn AI Coach chat powered by Gemini Interactions API
  app.post('/api/ai/chat', async (req, res) => {
    if (!getGeminiApiKey()) {
      sendJson(res, 503, {
        error: 'Gemini API key is not configured yet. Please check or select it in Settings > Secrets.',
      });
      return;
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const rawMessages = Array.isArray(body.messages) ? body.messages : [];
    const normalizedMessages = normalizeTurns(rawMessages);

    if (!normalizedMessages.length) {
      sendJson(res, 400, { error: 'Please send a non-empty message.' });
      return;
    }

    const systemInstruction = buildSystemInstruction(body.context, body.language, false);

    // Build stateless multi-turn input blocks for Interactions API
    const input =
      normalizedMessages.length === 1 && normalizedMessages[0].role === 'user'
        ? normalizedMessages[0].text
        : normalizedMessages.map((m) => ({
            type: m.role === 'model' ? 'model_output' : 'user_input',
            content: [{ type: 'text', text: m.text }],
          }));

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const writeEvent = (payload: Record<string, unknown>) => {
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    try {
      const aiClient = getAiClient();
      let stream: Awaited<ReturnType<typeof aiClient.interactions.create>> | null = null;
      let lastErr: unknown = null;

      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          stream = await aiClient.interactions.create({
            model: CHAT_MODEL,
            input: input as never,
            system_instruction: systemInstruction,
            stream: true,
            store: false,
          });
          lastErr = null;
          break;
        } catch (err) {
          lastErr = err;
          if (!isRetryableGeminiError(err) || attempt === 2 || res.writableEnded) {
            throw err;
          }
          await new Promise((resolve) => setTimeout(resolve, 350 * 2 ** attempt));
        }
      }

      if (!stream) {
        throw lastErr || new Error('Failed to create AI chat stream.');
      }

      let emittedAny = false;
      for await (const event of stream as AsyncIterable<{
        event_type?: string;
        delta?: { type?: string; text?: string };
      }>) {
        if (res.writableEnded) break;
        if (event.event_type === 'step.delta' && event.delta?.type === 'text' && event.delta.text) {
          emittedAny = true;
          writeEvent({ type: 'delta', text: event.delta.text });
        }
      }

      if (!emittedAny) {
        writeEvent({ type: 'error', message: 'FinTrack AI returned an empty response. Please try again.' });
      } else {
        writeEvent({ type: 'done' });
      }
    } catch (err) {
      const formatted = formatGeminiError(err);
      if (formatted.status >= 500) {
        console.error(`[ai/chat] ${formatted.status} (${formatted.reason}): ${formatted.message}`);
      } else {
        console.warn(`[ai/chat] ${formatted.status} (${formatted.reason}): ${formatted.message}`);
      }
      writeEvent({ type: 'error', message: formatted.message });
    } finally {
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  // Voice Entry: audio transcription (gemini-3.5-transcribe) + structured transaction extraction (gemini-helium)
  app.post('/api/ai/voice-entry', async (req, res) => {
    if (!getGeminiApiKey()) {
      sendJson(res, 503, {
        error: 'Gemini API key is not configured yet. Please check or select it in Settings > Secrets.',
      });
      return;
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const rawAudio = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
    const rawMime = typeof body.mimeType === 'string' ? body.mimeType.split(';')[0].trim().toLowerCase() : 'audio/webm';
    const mimeType = ALLOWED_AUDIO_MIMES.has(rawMime) ? rawMime : 'audio/webm';
    let transcript = sanitizeText(body.transcript, 2000);
    const currency = sanitizeText(body.currency, 8) || 'INR';
    const language = sanitizeText(body.language, 12) || 'en';
    const todayMatch = typeof body.today === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.today)
      ? body.today
      : new Date().toISOString().slice(0, 10);

    if (!rawAudio && !transcript) {
      sendJson(res, 400, { error: 'Please record audio or enter a voice transcript.' });
      return;
    }

    if (rawAudio.length > 5_000_000) {
      sendJson(res, 400, { error: 'Audio recording is too long. Please keep voice entries under 45 seconds.' });
      return;
    }

    try {
      if (rawAudio) {
        const audioClient = getAudioAiClient();
        const txInteraction = await audioClient.interactions.create({
          model: TRANSCRIBE_MODEL,
          input: [
            {
              type: 'audio',
              data: rawAudio,
              mime_type: mimeType,
            },
            {
              type: 'text',
              text: 'Transcribe this personal finance voice note accurately in the spoken language (preserving merchant names, numbers, and dates). Return only the spoken text.',
            },
          ] as never,
          store: false,
        });
        const transcribed = sanitizeText(txInteraction.output_text, 2000);
        if (transcribed) {
          transcript = transcribed;
        }
      }

      if (!transcript) {
        sendJson(res, 422, {
          error: 'Could not hear any speech in that recording. Please speak clearly and try again.',
        });
        return;
      }

      const aiClient = getAiClient();
      const parseInteraction = await aiClient.interactions.create({
        model: CHAT_MODEL,
        input: [
          `Reference today date: ${todayMatch}`,
          `User currency: ${currency}`,
          `Preferred language hint: ${language}`,
          `Voice note: "${transcript}"`,
        ].join('\n'),
        system_instruction: [
          'You extract personal finance transactions from spoken voice notes.',
          'Support English, Hindi, Hinglish, and Punjabi phrases.',
          'One voice note can contain 1 or more transactions (e.g. "Paid 240 for Uber and 40 for chai").',
          'Rules:',
          '- merchant: concise merchant or item name in Title Case (1 to 60 chars).',
          '- amount: positive number > 0 (convert "50k" to 50000, "half k" to 500, spoken words like "four fifty" to 450).',
          '- isIncome: true only if it is salary, income, freelance payment, refund, bonus, or money received; false for expenses.',
          '- category: choose exactly one of Food, Groceries, Transport, Shopping, Entertainment, Bills, Health, Home, Learning, Fun, Income, Personal, Utilities, Others.',
          `- date: ISO YYYY-MM-DD relative to ${todayMatch} (never in the future; clamp future dates to ${todayMatch}).`,
          '- note: short optional note if helpful.',
        ].join('\n'),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              transactions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    merchant: { type: 'string' },
                    amount: { type: 'number' },
                    isIncome: { type: 'boolean' },
                    category: { type: 'string', enum: Array.from(ALLOWED_VOICE_CATEGORIES) },
                    date: { type: 'string' },
                    note: { type: 'string' },
                  },
                  required: ['merchant', 'amount', 'isIncome', 'category', 'date'],
                },
              },
            },
            required: ['transactions'],
          },
        },
        store: false,
      });

      const rawJson = (parseInteraction.output_text || '{"transactions":[]}').trim();
      let parsedBody: { transactions?: unknown[] } = { transactions: [] };
      try {
        parsedBody = JSON.parse(rawJson);
      } catch {
        const match = rawJson.match(/\{[\s\S]*\}/);
        if (match) {
          parsedBody = JSON.parse(match[0]);
        }
      }

      const rawItems = Array.isArray(parsedBody?.transactions) ? parsedBody.transactions : [];
      const transactions = rawItems
        .slice(0, 10)
        .map((item) => {
          const obj = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
          const amt = Number(obj.amount);
          if (!Number.isFinite(amt) || amt <= 0 || amt > 1_000_000_000) return null;
          const isIncome = Boolean(obj.isIncome);
          const rawCat = sanitizeText(obj.category, 32);
          const category = isIncome
            ? 'Income'
            : ALLOWED_VOICE_CATEGORIES.has(rawCat)
            ? rawCat
            : 'Others';
          const merchant = sanitizeText(obj.merchant, 80) || (isIncome ? 'Income' : category);
          const rawDate = sanitizeText(obj.date, 16);
          const safeDate =
            /^\d{4}-\d{2}-\d{2}$/.test(rawDate) && rawDate <= todayMatch ? rawDate : todayMatch;
          const note = sanitizeText(obj.note, 200);
          return {
            merchant,
            amount: Math.round(amt * 100) / 100,
            isIncome,
            category,
            date: safeDate,
            note,
          };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x));

      sendJson(res, 200, {
        transcript,
        transactions,
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      console.warn(`[ai/voice-entry] ${formatted.status} (${formatted.reason}): ${formatted.message}`);
      sendJson(res, formatted.status || 502, {
        error: formatted.message,
        transcript,
      });
    }
  });

  // Ensure unknown /api/* routes return JSON 404 instead of SPA HTML
  app.use('/api', (_req, res) => {
    sendJson(res, 404, { error: 'API endpoint not found.' });
  });

  const server = http.createServer(app);

  // Real-time Gemini Live voice WebSocket bridge (/api/live)
  const wss = new WebSocketServer({ noServer: true, maxPayload: 512 * 1024 });

  server.on('upgrade', (request, socket, head) => {
    try {
      const url = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
      if (url.pathname !== '/api/live') {
        socket.destroy();
        return;
      }
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', (clientWs: WebSocket, req) => {
    const sendWs = (payload: Record<string, unknown>) => {
      if (clientWs.readyState === 1) {
        try {
          clientWs.send(JSON.stringify(payload));
        } catch {
          // ignore send errors on closing socket
        }
      }
    };

    if (!getGeminiApiKey()) {
      sendWs({
        type: 'error',
        message: 'Gemini API key is not configured yet. Please check or select it in Settings > Secrets.',
      });
      clientWs.close(1011, 'AI key missing');
      return;
    }

    const reqUrl = new URL(req.url || '/api/live', `http://${req.headers.host || 'localhost'}`);
    const queryVoice = reqUrl.searchParams.get('voice') || 'Zephyr';
    const queryLang = reqUrl.searchParams.get('lang') || 'en';
    const liveAiClient = getLiveAiClient();

    let session: Awaited<ReturnType<typeof liveAiClient.live.connect>> | null = null;
    let sessionPromise: Promise<Awaited<ReturnType<typeof liveAiClient.live.connect>> | null> | null = null;
    let closed = false;

    const cleanup = () => {
      if (closed) return;
      closed = true;
      if (session) {
        try {
          session.close();
        } catch {
          // ignore
        }
        session = null;
      }
    };

    const connectLive = (setupContext: unknown, language: string, requestedVoice: string) => {
      if (sessionPromise || closed) return sessionPromise;

      const voiceName = ALLOWED_VOICES.has(requestedVoice) ? requestedVoice : 'Zephyr';
      const systemInstruction = buildSystemInstruction(setupContext, language, true);

      sessionPromise = liveAiClient.live
        .connect({
          model: LIVE_MODEL,
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName } },
            },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            systemInstruction,
          },
          callbacks: {
            onopen: () => {
              if (!closed) sendWs({ type: 'ready', voice: voiceName, model: LIVE_MODEL });
            },
            onmessage: (message: LiveServerMessage) => {
              if (closed) return;
              const content = message.serverContent;

              if (content?.inputTranscription?.text) {
                sendWs({ type: 'inputTranscript', text: content.inputTranscription.text });
              }
              if (content?.outputTranscription?.text) {
                sendWs({ type: 'outputTranscript', text: content.outputTranscription.text });
              }
              for (const part of content?.modelTurn?.parts ?? []) {
                if (part.inlineData?.data) {
                  sendWs({ type: 'audio', data: part.inlineData.data });
                }
              }
              if (content?.interrupted) {
                sendWs({ type: 'interrupted' });
              }
              if (content?.turnComplete) {
                sendWs({ type: 'turnComplete' });
              }
            },
            onerror: (err: unknown) => {
              const formatted = formatGeminiError(err);
              console.warn(`[ai/live] ${formatted.status} (${formatted.reason}): ${formatted.message}`);
              if (!closed) {
                sendWs({ type: 'error', message: formatted.message });
              }
            },
            onclose: () => {
              if (!closed) {
                sendWs({ type: 'closed' });
                cleanup();
              }
            },
          },
        })
        .then((connected) => {
          if (closed) {
            try {
              connected.close();
            } catch {
              // ignore
            }
            return null;
          }
          session = connected;
          return connected;
        })
        .catch((err) => {
          const formatted = formatGeminiError(err);
          console.warn(`[ai/live] connect failed ${formatted.status} (${formatted.reason}): ${formatted.message}`);
          if (!closed) {
            sendWs({ type: 'error', message: formatted.message });
            try {
              clientWs.close(1011, 'Live connection failed');
            } catch {
              // ignore
            }
          }
          cleanup();
          return null;
        });

      return sessionPromise;
    };

    clientWs.on('message', (raw) => {
      if (closed) return;
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }

      const type = msg?.type;
      if (type === 'setup') {
        const lang = typeof msg.language === 'string' ? msg.language : queryLang;
        const voice = typeof msg.voice === 'string' ? msg.voice : queryVoice;
        void connectLive(msg.context, lang, voice);
        return;
      }

      if (type === 'audio' && typeof msg.data === 'string' && msg.data.length > 0) {
        if (!sessionPromise) return;
        sessionPromise.then((activeSession) => {
          if (!activeSession || closed) return;
          try {
            activeSession.sendRealtimeInput({
              audio: { data: msg.data as string, mimeType: 'audio/pcm;rate=16000' },
            });
          } catch {
            // ignore transient closed-session writes
          }
        });
        return;
      }

      if (type === 'text' && typeof msg.text === 'string' && msg.text.trim()) {
        const text = sanitizeText(msg.text, 1000);
        const promise = sessionPromise || connectLive(undefined, queryLang, queryVoice);
        promise?.then((activeSession) => {
          if (!activeSession || closed) return;
          try {
            activeSession.sendRealtimeInput({ text });
          } catch {
            // ignore
          }
        });
        return;
      }

      if (type === 'close') {
        cleanup();
        try {
          clientWs.close(1000, 'Client closed');
        } catch {
          // ignore
        }
      }
    });

    clientWs.on('close', cleanup);
    clientWs.on('error', cleanup);
  });

  // Mount Vite middleware in dev, serve dist/ in production
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);

    app.use(async (req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/')) {
        next();
        return;
      }
      try {
        const htmlPath = path.resolve(__dirname, 'index.html');
        let template = fs.readFileSync(htmlPath, 'utf-8');
        template = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (e) {
        vite.ssrFixStacktrace(e as Error);
        next(e);
      }
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`FinTrack server running on http://0.0.0.0:${PORT} (${isProd ? 'production' : 'development'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
