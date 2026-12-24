/**
 * Indian Bank Accounts catalog, CSV bank statement parser,
 * and Indian bank alert email transaction extractor.
 */

export const BANK_ACCOUNT_TYPES = [
  'Savings',
  'Salary',
  'Current',
  'Credit Card',
  'UPI Wallet',
];

export const INDIAN_BANKS = [
  { id: 'hdfc', name: 'HDFC Bank', short: 'HDFC', color: '#004c8f', ifscPrefix: 'HDFC', upiSuffix: '@okhdfcbank' },
  { id: 'sbi', name: 'State Bank of India', short: 'SBI', color: '#1b64b0', ifscPrefix: 'SBIN', upiSuffix: '@oksbi' },
  { id: 'icici', name: 'ICICI Bank', short: 'ICICI', color: '#b02a30', ifscPrefix: 'ICIC', upiSuffix: '@okicici' },
  { id: 'axis', name: 'Axis Bank', short: 'AXIS', color: '#97144d', ifscPrefix: 'UTIB', upiSuffix: '@okaxis' },
  { id: 'kotak', name: 'Kotak Mahindra Bank', short: 'KOTAK', color: '#ed1c24', ifscPrefix: 'KKBK', upiSuffix: '@kotak' },
  { id: 'pnb', name: 'Punjab National Bank', short: 'PNB', color: '#9c1d26', ifscPrefix: 'PUNB', upiSuffix: '@pnb' },
  { id: 'bob', name: 'Bank of Baroda', short: 'BOB', color: '#f26522', ifscPrefix: 'BARB', upiSuffix: '@barodampay' },
  { id: 'idfc', name: 'IDFC FIRST Bank', short: 'IDFC', color: '#9c1b29', ifscPrefix: 'IDFB', upiSuffix: '@idfcbank' },
  { id: 'yes', name: 'Yes Bank', short: 'YES', color: '#0057a3', ifscPrefix: 'YESB', upiSuffix: '@yesbank' },
  { id: 'federal', name: 'Federal Bank', short: 'FED', color: '#0d4e96', ifscPrefix: 'FDRL', upiSuffix: '@federal' },
  { id: 'upi', name: 'UPI Wallet (GPay / PhonePe / Paytm)', short: 'UPI', color: '#0f766e', ifscPrefix: 'PYTM', upiSuffix: '@ybl' },
];

export function inferCategoryFromMerchant(text = '', isCredit = false) {
  if (isCredit) return 'Income';
  const lower = String(text).toLowerCase();
  if (/(swiggy|zomato|blinkit|zepto|bigbasket|dmart|dominos|pizza|cafe|starbucks|chai|restaurant|hotel|bakery)/.test(lower)) {
    return 'Food';
  }
  if (/(uber|ola|rapido|metro|irctc|indigo|airindia|fastag|petrol|fuel|bpcl|hpcl|iocl|shell|bus|rail)/.test(lower)) {
    return 'Transport';
  }
  if (/(amazon|flipkart|myntra|ajio|nykaa|meesho|croma|reliance digital|mall|store)/.test(lower)) {
    return 'Shopping';
  }
  if (/(netflix|hotstar|jiohotstar|spotify|prime video|bookmyshow|pvr|inox|sony|zee5)/.test(lower)) {
    return 'Entertainment';
  }
  if (/(airtel|jio|vi |vodafone|bsnl|bses|tata power|adani|bescom|msedcl|electricity|water|gas|broadband|act fibernet|bill)/.test(lower)) {
    return 'Utilities';
  }
  if (/(rent|nobroker|magicbricks|cred rent|landlord)/.test(lower)) {
    return 'Rent';
  }
  if (/(apollo|pharmeasy|1mg|netmeds|medplus|hospital|clinic|pharmacy|cult\.fit|gym)/.test(lower)) {
    return 'Health';
  }
  return 'Others';
}

function normalizeDateToIso(raw = '') {
  const s = String(raw || '').trim();
  if (!s) return new Date().toISOString().slice(0, 10);

  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;

  // DD/MM/YYYY or DD-MM-YYYY or DD/MM/YY
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/);
  if (dmy) {
    const day = dmy[1].padStart(2, '0');
    const month = dmy[2].padStart(2, '0');
    const year = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
    if (Number(month) >= 1 && Number(month) <= 12 && Number(day) >= 1 && Number(day) <= 31) {
      return `${year}-${month}-${day}`;
    }
  }

  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return new Date().toISOString().slice(0, 10);
}

function parseNumberSafe(raw = '') {
  const cleaned = String(raw || '').replace(/[₹,\s]|rs\.?|inr/gi, '').trim();
  if (!cleaned || cleaned === '-') return 0;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function splitCsvLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

/**
 * Parse Indian bank statement CSV rows into FinTrack transaction candidates.
 * Supports HDFC, SBI, ICICI, Axis, Kotak, and generic Date/Description/Debit/Credit CSVs.
 */
export function parseIndianBankCsv(csvText, linkedAccount = null) {
  const lines = String(csvText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) return [];

  // Find header line in the first 10 lines (many Indian bank CSVs have metadata lines above header)
  let headerIdx = -1;
  let headers = [];
  for (let i = 0; i < Math.min(lines.length, 10); i += 1) {
    const cols = splitCsvLine(lines[i]).map((c) => c.toLowerCase());
    const hasDate = cols.some((c) => /(date|txn date|value date|transaction date)/.test(c));
    const hasDescOrAmt = cols.some((c) =>
      /(narration|description|particulars|remarks|withdrawal|debit|deposit|credit|amount)/.test(c)
    );
    if (hasDate && hasDescOrAmt) {
      headerIdx = i;
      headers = cols;
      break;
    }
  }

  if (headerIdx === -1) {
    headerIdx = 0;
    headers = splitCsvLine(lines[0]).map((c) => c.toLowerCase());
  }

  const findCol = (regex) => headers.findIndex((h) => regex.test(h));
  const dateCol = findCol(/(txn date|transaction date|value date|date)/);
  const descCol = findCol(/(narration|description|particulars|remarks|merchant|details)/);
  const debitCol = findCol(/(withdrawal|debit|dr\.?\b)/);
  const creditCol = findCol(/(deposit|credit|cr\.?\b)/);
  const amountCol = findCol(/^amount/);
  const typeCol = findCol(/(type|dr\/cr|cr\/dr)/);

  const parsedRows = [];
  const bankLabel = linkedAccount
    ? `${linkedAccount.bankName} ••${linkedAccount.last4}`
    : '';

  for (let i = headerIdx + 1; i < lines.length; i += 1) {
    const cols = splitCsvLine(lines[i]);
    if (cols.length < 2) continue;

    const rawDesc = descCol >= 0 ? cols[descCol] : cols.find((c) => /[a-zA-Z]{3,}/.test(c)) || 'Bank Transaction';
    if (!rawDesc || /opening balance|closing balance|statement summary/i.test(rawDesc)) continue;

    let signedAmount = 0;
    if (debitCol >= 0 || creditCol >= 0) {
      const debitVal = debitCol >= 0 ? Math.abs(parseNumberSafe(cols[debitCol])) : 0;
      const creditVal = creditCol >= 0 ? Math.abs(parseNumberSafe(cols[creditCol])) : 0;
      if (creditVal > 0 && debitVal === 0) signedAmount = creditVal;
      else if (debitVal > 0) signedAmount = -debitVal;
    } else if (amountCol >= 0) {
      const rawAmt = parseNumberSafe(cols[amountCol]);
      const typeFlag = typeCol >= 0 ? String(cols[typeCol] || '').toLowerCase() : '';
      if (typeFlag.includes('cr')) signedAmount = Math.abs(rawAmt);
      else if (typeFlag.includes('dr')) signedAmount = -Math.abs(rawAmt);
      else signedAmount = rawAmt;
    }

    if (!signedAmount) continue;

    const cleanMerchant = rawDesc
      .replace(/^(upi|imps|neft|rtgs|pos|atm)[\/\-:\s]+/i, '')
      .split('/')[0]
      .trim()
      .slice(0, 80) || rawDesc.slice(0, 80);

    const isCredit = signedAmount > 0;
    parsedRows.push({
      id: `csv-${Date.now()}-${i}-${Math.floor(Math.random() * 1000)}`,
      merchant: cleanMerchant,
      amount: Math.round(signedAmount * 100) / 100,
      category: inferCategoryFromMerchant(rawDesc, isCredit),
      date: normalizeDateToIso(dateCol >= 0 ? cols[dateCol] : ''),
      note: bankLabel ? `${bankLabel} · ${rawDesc.slice(0, 120)}` : rawDesc.slice(0, 160),
      bankAccountId: linkedAccount?.id || '',
      bankLabel,
    });
  }

  return parsedRows;
}

/**
 * Extract structured Indian transaction candidate from a real Gmail alert message.
 */
export function parseIndianBankAlertEmail({
  id = '',
  subject = '',
  snippet = '',
  bodyText = '',
  from = '',
  internalDate = '',
}) {
  const combined = `${subject}\n${bodyText || snippet}`.replace(/\s+/g, ' ').trim();
  if (!combined) return null;

  // Match INR / Rs. / ₹ amounts
  const amtMatch = combined.match(/(?:rs\.?|inr|₹)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i);
  const rawAmt = amtMatch ? parseNumberSafe(amtMatch[1]) : 0;

  const isCredit = /\b(credited|received|deposited|refunded|cashback)\b/i.test(combined)
    && !/\b(debited|spent|paid|withdrawn|sent|deducted)\b/i.test(combined);
  const isDebit = /\b(debited|spent|paid|withdrawn|sent|deducted|purchase)\b/i.test(combined);

  // Detect Indian bank name
  let detectedBank = '';
  const bankChecks = [
    ['HDFC Bank', /hdfc/i],
    ['State Bank of India', /\bsbi\b|state bank of india/i],
    ['ICICI Bank', /icici/i],
    ['Axis Bank', /axis\s*bank|axisbank/i],
    ['Kotak Mahindra Bank', /kotak/i],
    ['Punjab National Bank', /\bpnb\b|punjab national/i],
    ['Bank of Baroda', /bank of baroda|\bbob\b/i],
    ['IDFC FIRST Bank', /idfc/i],
    ['Yes Bank', /yes\s*bank/i],
    ['Federal Bank', /federal\s*bank/i],
    ['UPI Alert', /\bupi\b|gpay|google pay|phonepe|paytm/i],
  ];
  for (const [label, regex] of bankChecks) {
    if (regex.test(`${from} ${combined}`)) {
      detectedBank = label;
      break;
    }
  }

  // Last 4 digits if mentioned (XX1234, *1234, ending 1234)
  const last4Match = combined.match(/(?:a\/c|acct|account|card|ending|no\.?)\s*(?:x+|\*+|with)?\s*(\d{4})\b/i)
    || combined.match(/[x\*]{2,}(\d{4})\b/i);
  const last4 = last4Match ? last4Match[1] : '';

  // Try to extract merchant / VPA
  const merchantMatch = combined.match(/(?:info[:\s]+upi\/[^\/]+\/|vpa\s+[^\s]+(?:\s*\()?|to\s+|at\s+|merchant\s+)([a-zA-Z0-9 .&'_-]{2,45})/i);
  let merchant = merchantMatch ? merchantMatch[1].trim() : '';
  if (!merchant || /^(account|bank|card|rs|inr|upi)$/i.test(merchant)) {
    merchant = detectedBank ? `${detectedBank} Alert` : subject.slice(0, 48) || 'Bank Alert';
  }

  const parsedDate = internalDate && Number(internalDate)
    ? new Date(Number(internalDate)).toISOString().slice(0, 10)
    : new Date().toISOString().slice(0, 10);

  const signedAmount = rawAmt > 0 ? (isCredit && !isDebit ? rawAmt : -rawAmt) : 0;

  return {
    emailId: id,
    subject: subject || '(No subject)',
    from,
    snippet,
    detectedBank: detectedBank || 'Bank / Payment Email',
    last4,
    amount: signedAmount,
    merchant: merchant.replace(/\s+/g, ' ').slice(0, 60),
    category: inferCategoryFromMerchant(`${merchant} ${combined}`, isCredit && !isDebit),
    date: parsedDate,
    isTransactionLike: Boolean(rawAmt > 0 && (isDebit || isCredit || detectedBank)),
  };
}
