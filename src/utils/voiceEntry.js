import { parseNaturalLanguageTransaction } from '../components/InstantAddBars';

export const VOICE_CATEGORIES = [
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
];

export function getLocalTodayYMD() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function supportsSpeechRecognition() {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)
  );
}

export function supportsMediaRecorder() {
  return (
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined'
  );
}

export function pickSupportedAudioMimeType() {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  return candidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
}

export function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not read recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Local offline-safe fallback parser supporting single or multi-item entries
 * separated by "and" / "&" / "," when multiple amounts are present.
 */
export function fallbackParseVoiceTransactions(transcript = '') {
  const text = String(transcript || '').trim();
  if (!text) return [];

  const segments = text
    .split(/\s+(?:and|aur|te)\s+|,\s*(?=[a-zA-Z])/i)
    .map((s) => s.trim())
    .filter(Boolean);

  const targets = segments.length > 1 ? segments : [text];
  const parsedList = targets
    .map((seg, idx) => {
      const parsed = parseNaturalLanguageTransaction(seg);
      if (!parsed || !parsed.displayAmount || parsed.displayAmount <= 0 || parsed.hasFutureDate) {
        return null;
      }
      return {
        id: `voice-draft-${Date.now()}-${idx}`,
        merchant: parsed.merchant || 'Expense',
        amount: Math.abs(parsed.displayAmount),
        isIncome: Boolean(parsed.isIncome),
        category: parsed.isIncome ? 'Income' : parsed.category || 'Food',
        date: parsed.date || getLocalTodayYMD(),
        note: '',
      };
    })
    .filter(Boolean);

  if (parsedList.length > 0) return parsedList;

  const whole = parseNaturalLanguageTransaction(text);
  if (whole && whole.displayAmount > 0 && !whole.hasFutureDate) {
    return [
      {
        id: `voice-draft-${Date.now()}-0`,
        merchant: whole.merchant || 'Expense',
        amount: Math.abs(whole.displayAmount),
        isIncome: Boolean(whole.isIncome),
        category: whole.isIncome ? 'Income' : whole.category || 'Food',
        date: whole.date || getLocalTodayYMD(),
        note: '',
      },
    ];
  }

  return [];
}

/**
 * Calls the backend /api/ai/voice-entry route (Gemini audio transcription +
 * structured JSON transaction extraction).
 */
export async function extractTransactionsWithAi({
  audioBase64 = '',
  mimeType = 'audio/webm',
  transcript = '',
  currency = 'INR',
  language = 'en',
}) {
  const res = await fetch('/api/ai/voice-entry', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      audioBase64,
      mimeType,
      transcript,
      currency,
      language,
      today: getLocalTodayYMD(),
    }),
  });

  let data = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }

  if (!res.ok) {
    return {
      ok: false,
      transcript: data?.transcript || transcript || '',
      transactions: [],
      error: data?.error || 'Could not process voice entry right now.',
    };
  }

  const list = Array.isArray(data?.transactions)
    ? data.transactions.map((item, idx) => ({
        id: `voice-ai-${Date.now()}-${idx}`,
        merchant: String(item.merchant || 'Entry'),
        amount: Math.abs(Number(item.amount) || 0),
        isIncome: Boolean(item.isIncome),
        category: item.isIncome ? 'Income' : item.category || 'Food',
        date: item.date || getLocalTodayYMD(),
        note: item.note || '',
      }))
    : [];

  return {
    ok: true,
    transcript: data?.transcript || transcript || '',
    transactions: list,
    error: '',
  };
}

export function formatVoiceCurrency(amount, currency = 'INR') {
  try {
    return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(Math.abs(Number(amount) || 0));
  } catch {
    return `${Math.abs(Number(amount) || 0)}`;
  }
}
