import { parseIndianBankAlertEmail } from './indianBanks';

const GMAIL_API_BASE = 'https://gmail.googleapis.com/gmail/v1/users/me';

export class GmailAuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.name = 'GmailAuthError';
    this.status = status;
  }
}

function decodeBase64UrlUtf8(encoded = ''): string {
  if (!encoded) return '';
  try {
    const b64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (b64.length % 4)) % 4;
    const padded = b64 + '='.repeat(padLen);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  } catch {
    return '';
  }
}

function encodeBase64UrlUtf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function stripHtmlSafely(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractBodyTextFromPayload(payload: any): string {
  if (!payload) return '';
  if (payload.mimeType === 'text/plain' && payload.body?.data) {
    return decodeBase64UrlUtf8(payload.body.data);
  }
  if (Array.isArray(payload.parts)) {
    for (const part of payload.parts) {
      const plain = extractBodyTextFromPayload(part);
      if (plain) return plain;
    }
  }
  if (payload.mimeType === 'text/html' && payload.body?.data) {
    return stripHtmlSafely(decodeBase64UrlUtf8(payload.body.data));
  }
  return '';
}

function getHeader(headers: { name?: string; value?: string }[] = [], target: string): string {
  const match = headers.find((h) => (h.name || '').toLowerCase() === target.toLowerCase());
  return match?.value || '';
}

async function gmailFetchJson(url: string, accessToken: string, init: RequestInit = {}) {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init.headers || {}),
    },
  });

  if (res.status === 401 || res.status === 403) {
    const errBody = await res.json().catch(() => ({}));
    const msg =
      errBody?.error?.message ||
      'Gmail session expired or missing Gmail permissions. Please reconnect with Google.';
    throw new GmailAuthError(msg, res.status);
  }

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody?.error?.message || `Gmail request failed (${res.status}).`);
  }

  return res.json();
}

export interface GmailBankAlertCandidate {
  emailId: string;
  subject: string;
  from: string;
  snippet: string;
  detectedBank: string;
  last4: string;
  amount: number;
  merchant: string;
  category: string;
  date: string;
  isTransactionLike: boolean;
}

export async function fetchGmailProfile(accessToken: string): Promise<{ emailAddress: string; messagesTotal: number }> {
  const data = await gmailFetchJson(`${GMAIL_API_BASE}/profile`, accessToken);
  return {
    emailAddress: data.emailAddress || '',
    messagesTotal: Number(data.messagesTotal) || 0,
  };
}

export async function fetchBankAlertEmails(
  accessToken: string,
  maxResults = 12
): Promise<GmailBankAlertCandidate[]> {
  const q = encodeURIComponent(
    '(debited OR credited OR UPI OR HDFC OR SBI OR ICICI OR Axis OR Kotak OR "payment" OR "transaction")'
  );
  let listData = await gmailFetchJson(
    `${GMAIL_API_BASE}/messages?maxResults=${maxResults}&q=${q}`,
    accessToken
  );

  let messageRefs: { id: string }[] = Array.isArray(listData?.messages) ? listData.messages : [];

  // Fallback: if no bank-specific messages exist, list recent inbox messages (still real inbox data)
  if (messageRefs.length === 0) {
    listData = await gmailFetchJson(`${GMAIL_API_BASE}/messages?maxResults=6`, accessToken);
    messageRefs = Array.isArray(listData?.messages) ? listData.messages : [];
  }

  if (messageRefs.length === 0) return [];

  const details = await Promise.all(
    messageRefs.slice(0, maxResults).map((ref) =>
      gmailFetchJson(`${GMAIL_API_BASE}/messages/${encodeURIComponent(ref.id)}?format=full`, accessToken).catch(() => null)
    )
  );

  const parsed: GmailBankAlertCandidate[] = [];
  for (const msg of details) {
    if (!msg) continue;
    const headers = msg.payload?.headers || [];
    const subject = getHeader(headers, 'Subject');
    const from = getHeader(headers, 'From');
    const bodyText = extractBodyTextFromPayload(msg.payload);
    const candidate = parseIndianBankAlertEmail({
      id: msg.id,
      subject,
      snippet: msg.snippet || '',
      bodyText,
      from,
      internalDate: msg.internalDate || '',
    });
    if (candidate) parsed.push(candidate);
  }

  return parsed;
}

function sanitizeHeaderValue(value: string): string {
  return String(value || '').replace(/[\r\n]+/g, ' ').trim();
}

export async function sendGmailEmail(
  accessToken: string,
  params: { to: string; subject: string; bodyText: string }
): Promise<{ id: string; threadId?: string }> {
  const cleanTo = sanitizeHeaderValue(params.to);
  const cleanSubject = sanitizeHeaderValue(params.subject);
  const cleanBody = String(params.bodyText || '').trim();

  if (!cleanTo || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanTo)) {
    throw new Error('Please enter a valid recipient email address.');
  }
  if (!cleanSubject) {
    throw new Error('Please enter an email subject.');
  }
  if (!cleanBody) {
    throw new Error('Please enter a message body before sending.');
  }

  // RFC 2047 UTF-8 encoded Subject so ₹ symbol & Unicode render cleanly
  const encodedSubject = `=?UTF-8?B?${btoa(
    Array.from(new TextEncoder().encode(cleanSubject))
      .map((b) => String.fromCharCode(b))
      .join('')
  )}?=`;

  const rawMime = [
    `To: ${cleanTo}`,
    `Subject: ${encodedSubject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    cleanBody,
  ].join('\r\n');

  const raw = encodeBase64UrlUtf8(rawMime);

  return gmailFetchJson(`${GMAIL_API_BASE}/messages/send`, accessToken, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw }),
  });
}
