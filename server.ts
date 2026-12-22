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
const ALLOWED_VOICES = new Set(['Zephyr', 'Puck', 'Charon', 'Kore', 'Fenrir', 'Aoede']);

const apiKey = process.env.GEMINI_API_KEY || '';

// Module-scope Gemini clients (server-side only; never exposed to the browser)
const ai = new GoogleGenAI({
  apiKey,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// Live API (BidiGenerateContent) requires apiVersion: "v1beta"
const liveAi = new GoogleGenAI({
  apiKey,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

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

function formatGeminiError(err: unknown): { status: number; message: string } {
  const errObj =
    err && typeof err === 'object'
      ? (err as { status?: number; code?: number | string; body?: unknown; message?: string; name?: string })
      : {};
  const status = typeof errObj.status === 'number' ? errObj.status : typeof errObj.code === 'number' ? errObj.code : 0;
  const raw = err instanceof Error ? err.message : String(err || 'AI request failed');
  const bodyText = typeof errObj.body === 'string' ? errObj.body : '';
  const lower = `${raw}\n${bodyText}`.toLowerCase();

  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 503,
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
      message: 'Gemini API key is missing or invalid. Please check or select it in Settings > Secrets.',
    };
  }
  if (status === 429 || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      status: 429,
      message: 'AI quota limit reached. Please wait a moment or check your billing tier in Settings > Secrets.',
    };
  }
  if (status === 404 || lower.includes('not_found')) {
    return {
      status: 404,
      message: 'The requested AI model is currently unavailable. Please try again shortly.',
    };
  }
  return {
    status: status || 502,
    message: 'Could not reach FinTrack AI right now. Please try again.',
  };
}

function sendJson(res: express.Response, status: number, payload: unknown) {
  res.status(status).json(payload);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Preserve existing live stock market endpoint
  app.get('/api/stocks', (req, res) => {
    stocksHandler(req, res);
  });

  // Safe configuration probe (exposes no secrets)
  app.get('/api/ai/health', (_req, res) => {
    sendJson(res, 200, {
      configured: Boolean(process.env.GEMINI_API_KEY),
      chatModel: CHAT_MODEL,
      liveModel: LIVE_MODEL,
    });
  });

  // Streaming multi-turn AI Coach chat powered by Gemini Interactions API
  app.post('/api/ai/chat', async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      sendJson(res, 503, {
        error: 'AI key is not configured yet. Add your Gemini API key in Settings > Secrets.',
      });
      return;
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const rawMessages = Array.isArray(body.messages) ? body.messages : [];
    const cleanedMessages = rawMessages
      .slice(-16)
      .map((m: { role?: unknown; text?: unknown }) => ({
        role: m?.role === 'coach' || m?.role === 'model' || m?.role === 'assistant' ? 'model' : 'user',
        text: sanitizeText(m?.text, 4000),
      }))
      .filter((m: { role: string; text: string }) => m.text.length > 0);

    if (!cleanedMessages.length) {
      sendJson(res, 400, { error: 'Please send a non-empty message.' });
      return;
    }

    const systemInstruction = buildSystemInstruction(body.context, body.language, false);

    // Build stateless multi-turn input blocks for Interactions API
    const input =
      cleanedMessages.length === 1 && cleanedMessages[0].role === 'user'
        ? cleanedMessages[0].text
        : cleanedMessages.map((m: { role: string; text: string }) => ({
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
      const stream = await ai.interactions.create({
        model: CHAT_MODEL,
        input: input as never,
        system_instruction: systemInstruction,
        stream: true,
        store: false,
      });

      let emittedAny = false;
      for await (const event of stream) {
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
      console.error('AI chat error:', err);
      const formatted = formatGeminiError(err);
      writeEvent({ type: 'error', message: formatted.message });
    } finally {
      if (!res.writableEnded) {
        res.end();
      }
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

    if (!process.env.GEMINI_API_KEY) {
      sendWs({
        type: 'error',
        message: 'AI key is not configured yet. Add your Gemini API key in Settings > Secrets.',
      });
      clientWs.close(1011, 'AI key missing');
      return;
    }

    const reqUrl = new URL(req.url || '/api/live', `http://${req.headers.host || 'localhost'}`);
    const queryVoice = reqUrl.searchParams.get('voice') || 'Zephyr';
    const queryLang = reqUrl.searchParams.get('lang') || 'en';

    let session: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    let sessionPromise: Promise<Awaited<ReturnType<typeof liveAi.live.connect>> | null> | null = null;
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

      sessionPromise = liveAi.live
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
              console.error('Gemini Live error:', err);
              if (!closed) {
                const formatted = formatGeminiError(err);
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
          console.error('Gemini Live connect failed:', err);
          if (!closed) {
            const formatted = formatGeminiError(err);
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
      server: { middlewareMode: true, hmr: false },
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
