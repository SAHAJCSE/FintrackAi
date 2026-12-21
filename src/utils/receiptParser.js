/**
 * Receipt & payment-slip preprocessing and OCR text parsing utilities.
 * Designed for narrow thermal receipts (coffee shops, cafes, retail),
 * shadowed photos, and mobile UPI / payment confirmation screenshots.
 */

const KNOWN_BRANDS = [
  { pattern: /\bstarbucks\b/i, name: 'Starbucks', category: 'Food' },
  { pattern: /\bblue\s*tokai\b/i, name: 'Blue Tokai Coffee', category: 'Food' },
  { pattern: /\bthird\s*wave\b/i, name: 'Third Wave Coffee', category: 'Food' },
  { pattern: /\bcaf[eé]\s*coffee\s*day\b|\bccd\b/i, name: 'Cafe Coffee Day', category: 'Food' },
  { pattern: /\bcosta\s*coffee\b|\bcosta\b/i, name: 'Costa Coffee', category: 'Food' },
  { pattern: /\btim\s*hortons\b/i, name: 'Tim Hortons', category: 'Food' },
  { pattern: /\bbarista\b/i, name: 'Barista', category: 'Food' },
  { pattern: /\bdunkin'?(\s*donuts)?\b/i, name: "Dunkin'", category: 'Food' },
  { pattern: /\bpret\s*a\s*manger\b/i, name: 'Pret A Manger', category: 'Food' },
  { pattern: /\bchaayos\b/i, name: 'Chaayos', category: 'Food' },
  { pattern: /\bchai\s*point\b/i, name: 'Chai Point', category: 'Food' },
  { pattern: /\bsubko\b/i, name: 'Subko Coffee', category: 'Food' },
  { pattern: /\btoit\b/i, name: 'Toit', category: 'Food' },
  { pattern: /\bmcdonald'?s\b/i, name: "McDonald's", category: 'Food' },
  { pattern: /\bdomino'?s\b/i, name: "Domino's", category: 'Food' },
  { pattern: /\bpizza\s*hut\b/i, name: 'Pizza Hut', category: 'Food' },
  { pattern: /\bkfc\b/i, name: 'KFC', category: 'Food' },
  { pattern: /\bsubway\b/i, name: 'Subway', category: 'Food' },
  { pattern: /\bburger\s*king\b/i, name: 'Burger King', category: 'Food' },
  { pattern: /\bhaldiram'?s?\b/i, name: "Haldiram's", category: 'Food' },
  { pattern: /\bswiggy\b/i, name: 'Swiggy', category: 'Food' },
  { pattern: /\bzomato\b/i, name: 'Zomato', category: 'Food' },
  { pattern: /\bblinkit\b/i, name: 'Blinkit', category: 'Groceries' },
  { pattern: /\bzepto\b/i, name: 'Zepto', category: 'Groceries' },
  { pattern: /\bbig\s*basket\b/i, name: 'BigBasket', category: 'Groceries' },
  { pattern: /\bd\s*mart\b|\bdmart\b/i, name: 'DMart', category: 'Groceries' },
  { pattern: /\bapollo\s*pharmacy\b/i, name: 'Apollo Pharmacy', category: 'Health' },
  { pattern: /\bamazon\b/i, name: 'Amazon', category: 'Shopping' },
  { pattern: /\bflipkart\b/i, name: 'Flipkart', category: 'Shopping' },
  { pattern: /\bmyntra\b/i, name: 'Myntra', category: 'Shopping' },
  { pattern: /\buber\b/i, name: 'Uber', category: 'Transport' },
  { pattern: /\bola\b/i, name: 'Ola', category: 'Transport' },
  { pattern: /\bpvr\b/i, name: 'PVR Cinemas', category: 'Entertainment' },
  { pattern: /\binox\b/i, name: 'INOX', category: 'Entertainment' },
];

const MONTH_MAP = {
  jan: '01', january: '01',
  feb: '02', february: '02',
  mar: '03', march: '03',
  apr: '04', april: '04',
  may: '05',
  jun: '06', june: '06',
  jul: '07', july: '07',
  aug: '08', august: '08',
  sep: '09', sept: '09', september: '09',
  oct: '10', october: '10',
  nov: '11', november: '11',
  dec: '12', december: '12',
};

// ---------------------------------------------------------------------------
// Image Preprocessing (Grayscale percentile stretch + Bradley-Roth Adaptive)
// ---------------------------------------------------------------------------

export function rotateImageToCanvas(imgEl, rotationDeg = 0) {
  const rad = ((rotationDeg % 360) + 360) % 360;
  const swap = rad === 90 || rad === 270;
  const srcW = imgEl.naturalWidth || imgEl.width || 1;
  const srcH = imgEl.naturalHeight || imgEl.height || 1;

  // Target width between 1100 and 1600px so small thermal receipt fonts stay crisp
  const maxDim = 1650;
  const minWidth = 1000;
  const outW0 = swap ? srcH : srcW;
  const outH0 = swap ? srcW : srcH;

  let scale = 1;
  if (Math.max(outW0, outH0) > maxDim) {
    scale = maxDim / Math.max(outW0, outH0);
  } else if (outW0 < minWidth) {
    scale = Math.min(2.2, minWidth / outW0);
  }

  const w = Math.max(1, Math.round(outW0 * scale));
  const h = Math.max(1, Math.round(outH0 * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate((rad * Math.PI) / 180);
  ctx.drawImage(imgEl, (-srcW * scale) / 2, (-srcH * scale) / 2, srcW * scale, srcH * scale);
  ctx.restore();

  return canvas;
}

export function buildOcrCanvases(imgEl, rotationDeg = 0) {
  const baseCanvas = rotateImageToCanvas(imgEl, rotationDeg);
  const w = baseCanvas.width;
  const h = baseCanvas.height;
  const baseCtx = baseCanvas.getContext('2d', { willReadFrequently: true });
  const srcData = baseCtx.getImageData(0, 0, w, h).data;
  const pixelCount = w * h;

  // Compute grayscale array & luminance histogram for percentile stretch
  const gray = new Uint8Array(pixelCount);
  const hist = new Uint32Array(256);
  let lumSum = 0;

  for (let i = 0, p = 0; i < srcData.length; i += 4, p++) {
    const lum = Math.round(0.299 * srcData[i] + 0.587 * srcData[i + 1] + 0.114 * srcData[i + 2]);
    gray[p] = lum;
    hist[lum]++;
    lumSum += lum;
  }

  const avgLum = lumSum / Math.max(1, pixelCount);
  const isDarkImage = avgLum < 105;

  // 2nd / 98th percentile contrast stretch (preserves faint thermal ink)
  const lowTarget = Math.floor(pixelCount * 0.02);
  const highTarget = Math.floor(pixelCount * 0.98);
  let acc = 0;
  let low = 0;
  let high = 255;
  for (let v = 0; v < 256; v++) {
    acc += hist[v];
    if (acc >= lowTarget) {
      low = v;
      break;
    }
  }
  acc = 0;
  for (let v = 0; v < 256; v++) {
    acc += hist[v];
    if (acc >= highTarget) {
      high = v;
      break;
    }
  }
  const range = Math.max(30, high - low);

  const grayCanvas = document.createElement('canvas');
  grayCanvas.width = w;
  grayCanvas.height = h;
  const grayCtx = grayCanvas.getContext('2d', { willReadFrequently: true });
  const grayImg = grayCtx.createImageData(w, h);
  const gOut = grayImg.data;
  const stretched = new Uint8Array(pixelCount);

  for (let p = 0, i = 0; p < pixelCount; p++, i += 4) {
    let val = Math.round(((gray[p] - low) * 255) / range);
    if (val < 0) val = 0;
    else if (val > 255) val = 255;
    if (isDarkImage) val = 255 - val; // Invert dark-mode payment screenshots cleanly
    stretched[p] = val;
    gOut[i] = val;
    gOut[i + 1] = val;
    gOut[i + 2] = val;
    gOut[i + 3] = 255;
  }
  grayCtx.putImageData(grayImg, 0, 0);

  // Bradley-Roth integral-image adaptive thresholding (crushes uneven shadows on thermal slips)
  const stride = w + 1;
  const integral = new Uint32Array(stride * (h + 1));
  for (let y = 0; y < h; y++) {
    let rowSum = 0;
    const rowOff = y * w;
    const iCur = (y + 1) * stride;
    const iPrev = y * stride;
    for (let x = 0; x < w; x++) {
      rowSum += stretched[rowOff + x];
      integral[iCur + x + 1] = integral[iPrev + x + 1] + rowSum;
    }
  }

  const radius = Math.max(10, Math.min(28, Math.round(Math.min(w, h) / 36)));
  const thresholdFactor = 0.87; // Pixels < 87% of local neighborhood mean become crisp ink

  const adaptiveCanvas = document.createElement('canvas');
  adaptiveCanvas.width = w;
  adaptiveCanvas.height = h;
  const adCtx = adaptiveCanvas.getContext('2d', { willReadFrequently: true });
  const adImg = adCtx.createImageData(w, h);
  const aOut = adImg.data;

  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - radius);
    const y1 = Math.min(h, y + radius + 1);
    const r0 = y0 * stride;
    const r1 = y1 * stride;
    const rowOff = y * w;
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(w, x + radius + 1);
      const count = (x1 - x0) * (y1 - y0);
      const sum = integral[r1 + x1] - integral[r1 + x0] - integral[r0 + x1] + integral[r0 + x0];
      const pix = stretched[rowOff + x];
      // Avoid turning large pure-white areas speckled: only mark dark if below local avg AND not bright white
      const ink = pix * count < sum * thresholdFactor && pix < 215 ? 0 : 255;
      const idx = (rowOff + x) * 4;
      aOut[idx] = ink;
      aOut[idx + 1] = ink;
      aOut[idx + 2] = ink;
      aOut[idx + 3] = 255;
    }
  }
  adCtx.putImageData(adImg, 0, 0);

  return { adaptiveCanvas, grayCanvas, isDarkImage };
}

// ---------------------------------------------------------------------------
// Tesseract Blocks -> Line Meta (text + bbox height)
// ---------------------------------------------------------------------------

export function extractLinesMeta(ocrData) {
  const result = [];
  const blocks = ocrData?.blocks;
  if (Array.isArray(blocks) && blocks.length > 0) {
    for (const block of blocks) {
      const paragraphs = block?.paragraphs || [];
      for (const para of paragraphs) {
        const lines = para?.lines || [];
        for (const line of lines) {
          const text = String(line?.text || '').replace(/\s+/g, ' ').trim();
          if (text.length < 2) continue;
          const bbox = line?.bbox || {};
          const height =
            typeof bbox.y1 === 'number' && typeof bbox.y0 === 'number'
              ? Math.max(0, bbox.y1 - bbox.y0)
              : 0;
          result.push({ text, height, y0: bbox.y0 ?? result.length });
        }
      }
    }
  }

  if (result.length > 0) return result;

  // Fallback to raw text split
  return String(ocrData?.text || '')
    .split(/\r?\n/)
    .map((text, idx) => ({ text: text.trim(), height: 0, y0: idx }))
    .filter((l) => l.text.length >= 2);
}

// ---------------------------------------------------------------------------
// OCR Numeric Cleanup & Candidate Extraction
// ---------------------------------------------------------------------------

function sanitizeLineForAmounts(line = '') {
  let s = String(line || '');

  // Strip URLs, emails, GSTIN/FSSAI/CIN/UTR/Ref/Invoice/Order/Token numbers
  s = s.replace(/https?:\/\/\S+|www\.\S+|\S+@\S+/gi, ' ');
  s = s.replace(
    /\b(?:gstin?|fssai|cin|pan|hsn|sac|utr|rrn|txn|txnid|ref(?:\s*no\.?)?|inv(?:oice)?(?:\s*no\.?)?|bill\s*no\.?|receipt\s*no\.?|order\s*(?:id|no\.?)?|token\s*(?:no\.?)?|table\s*(?:no\.?)?|card\s*no\.?|a\/c|acc(?:ount)?|phone|tel|mob(?:ile)?|pin(?:code)?|zip)\s*[:#.-]?\s*[A-Za-z0-9/-]{3,}/gi,
    ' '
  );
  // Strip #1234 order/token tags
  s = s.replace(/#\s*\d{1,8}\b/g, ' ');
  // Strip dates (2026-12-21, 21/12/2026, 21 Dec 2026, Dec 21 2026)
  s = s.replace(/\b20\d{2}[-/.](?:0?[1-9]|1[0-2])[-/.](?:0?[1-9]|[12]\d|3[01])\b/g, ' ');
  s = s.replace(/\b(?:0?[1-9]|[12]\d|3[01])[-/.](?:0?[1-9]|1[0-2])[-/.](?:20\d{2}|\d{2})\b/g, ' ');
  s = s.replace(
    /\b(?:0?[1-9]|[12]\d|3[01])\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?,?\s*(?:20\d{2}|\d{2})?\b/gi,
    ' '
  );
  // Strip times (14:35, 2:35 PM, 09:12:45)
  s = s.replace(/\b\d{1,2}:\d{2}(?::\d{2})?\s*(?:am|pm)?\b/gi, ' ');
  // Strip long IDs / phone numbers (8+ contiguous digits)
  s = s.replace(/\b\d{8,}\b/g, ' ');
  // Strip percentages like "5%", "2.5% GST", "18 %"
  s = s.replace(/\b\d{1,2}(?:\.\d{1,2})?\s*%/g, ' ');

  // Collapse OCR spaces inside decimals: "240 . 00" -> "240.00"
  s = s.replace(/(\d)\s*\.\s*(\d{2})\b/g, '$1.$2');
  // Handle European decimal comma when 2 digits follow: "12,50" -> "12.50"
  s = s.replace(/(\d),(\d{2})(?!\d)/g, '$1.$2');
  // Handle spaced decimal right before end: "240 00" on currency/total lines only handled in regex below

  // Fix common OCR substitutions inside decimal tokens like "240.OO" -> "240.00" or "l80.00" -> "180.00"
  s = s.replace(/([0-9lIO|]+)\.([0-9Oo]{2})\b/g, (_, intPart, decPart) => {
    const cleanInt = intPart.replace(/[Oo]/g, '0').replace(/[lI|]/g, '1');
    const cleanDec = decPart.replace(/[Oo]/g, '0');
    return `${cleanInt}.${cleanDec}`;
  });
  // Fix "Rs. 45O" / "₹ 18O" / "25O/-"
  s = s.replace(/((?:₹|rs\.?|inr|\$|€|£)\s*[0-9,]+)([Oo]{1,2})\b/gi, (_, prefix, os) => `${prefix}${'0'.repeat(os.length)}`);
  s = s.replace(/([0-9,]+)([Oo]{1,2})\s*\/-/g, (_, prefix, os) => `${prefix}${'0'.repeat(os.length)}`);

  return s;
}

function extractAmountCandidatesFromLine(rawLine, allowPlainIntegers = true) {
  const cleaned = sanitizeLineForAmounts(rawLine);
  const candidates = [];

  // Match optional currency marker + numeric amount + optional "/-"
  const regex =
    /(₹|rs\.?|inr|\$|€|£|usd|eur|gbp|re\.?)?\s*(\d{1,3}(?:,\d{2,3})+(?:\.\d{1,2})?|\d+\.\d{1,2}|\d{1,6})(?:\s*\/-)?/gi;

  let m;
  while ((m = regex.exec(cleaned)) !== null) {
    const rawCurrency = m[1] || '';
    const numStr = m[2].replace(/,/g, '');
    const value = parseFloat(numStr);
    if (!Number.isFinite(value) || value <= 0 || value >= 5000000) continue;

    const hasCurrency = Boolean(rawCurrency);
    const hasDecimal = numStr.includes('.');

    // Skip likely unit quantities like "2 x" or "3 pcs" when no currency/decimal
    const after = cleaned.slice(m.index + m[0].length, m.index + m[0].length + 6).toLowerCase();
    const before = cleaned.slice(Math.max(0, m.index - 6), m.index).toLowerCase();
    if (!hasCurrency && !hasDecimal && /^\s*(x|×|pcs|pc|nos|qty|ml|gm|g|kg|oz|ltr|l|items?)\b/.test(after)) {
      continue;
    }
    if (!hasCurrency && !hasDecimal && /\b(qty|item|no\.?|#)\s*$/.test(before)) {
      continue;
    }
    if (!hasCurrency && !hasDecimal && !allowPlainIntegers) continue;
    // Skip bare 1-digit integers unless currency marked (avoids "Table 2" or "Rate 5")
    if (!hasCurrency && !hasDecimal && value < 10) continue;
    // Skip calendar years when standalone without currency/decimal
    if (!hasCurrency && !hasDecimal && value >= 2018 && value <= 2035) continue;

    candidates.push({
      value,
      hasCurrency,
      hasDecimal,
      positionRatio: cleaned.length > 0 ? m.index / cleaned.length : 0,
      matchEnd: m.index + m[0].length,
    });
  }

  return candidates;
}

function classifyTotalLine(lower = '') {
  // Strongly ignore non-payable summary lines
  if (/\b(total\s*(?:qty|quantity|items?|pcs|units?|count)|no\.?\s*of\s*items|qty\s*total)\b/.test(lower)) {
    return { tier: -2, bonus: -150 };
  }
  if (
    /\b(change\s*(?:due|return)?|cash\s*tendered|tendered|balance\s*return|you\s*saved|total\s*sav(?:ings|ed)|discount|cashback|mrp)\b/.test(
      lower
    )
  ) {
    return { tier: -1, bonus: -90 };
  }
  if (/\b(cgst|sgst|igst|utgst|vat|cess|service\s*charge|packing\s*charge|delivery\s*fee|tip)\b/.test(lower) && !/\bgrand\s*total\b/.test(lower)) {
    return { tier: -1, bonus: -75 };
  }
  if (/\btax\b/.test(lower) && !/\b(incl|after|total|grand|net)\b/.test(lower)) {
    return { tier: -1, bonus: -65 };
  }

  // Tier 1: Final payable / paid total
  if (
    /\b(grand\s*t[o0]t[ai1]l|net\s*payable|net\s*t[o0]t[ai1]l|net\s*amt|net\s*amount|amount\s*paid|amt\s*paid|t[o0]t[ai1]l\s*paid|you\s*paid|paid\s*successfully|payment\s*successful|bill\s*amt|bill\s*amount|t[o0]t[ai1]l\s*payable|final\s*t[o0]t[ai1]l|t[o0]t[ai1]l\s*due|amount\s*due|t[o0]\s*pay|payable\s*amt|payable\s*amount|t[o0]t[ai1]l\s*amount|total\s*bill)\b/.test(
      lower
    )
  ) {
    return { tier: 1, bonus: 130 };
  }

  // Subtotal (lower than true total)
  if (/\bsub\s*[- ]?\s*t[o0]t[ai1]l\b/.test(lower)) {
    return { tier: 4, bonus: 32 };
  }

  // Tier 2: Standard TOTAL (including OCR typos like T0TAL, TOTAI, TOT.)
  if (/\b(t[o0]t[ai1]l|tot\.?|payable|balance\s*due|bal\s*due)\b/.test(lower)) {
    return { tier: 2, bonus: 95 };
  }

  // Tier 3: Payment method lines (UPI, Card, Paid, GPay, PhonePe, Cash Paid, Payment)
  if (
    /\b(paid\s*via|cash\s*paid|upi\s*paid|card\s*paid|card\s*payment|upi\s*payment|payment\b|paid\b|upi\b|gpay|google\s*pay|phonepe|paytm|visa|mastercard|rupay|debit\s*card|credit\s*card)\b/.test(
      lower
    )
  ) {
    return { tier: 3, bonus: 58 };
  }

  // Generic "Amount" / "Amt" label
  if (/\b(amount|amt)\b/.test(lower)) {
    return { tier: 3, bonus: 42 };
  }

  return { tier: 0, bonus: 0 };
}

function getMedianHeight(linesMeta) {
  const heights = linesMeta.map((l) => l.height).filter((h) => h > 0).sort((a, b) => a - b);
  if (heights.length === 0) return 0;
  return heights[Math.floor(heights.length / 2)];
}

// ---------------------------------------------------------------------------
// Merchant Extraction
// ---------------------------------------------------------------------------

const MERCHANT_SKIP_RE =
  /^(?:tax\s*invoice|invoice|retail\s*invoice|receipt|cash\s*memo|bill|order|token|table|dine\s*in|take\s*away|takeaway|delivery|pick\s*up|pickup|welcome|thank\s*you|thanks|visit\s*again|please\s*visit|have\s*a\s*nice|gst|gstin|cin|pan|fssai|vat|reg|date|time|tel|phone|ph\.?|mob|mobile|email|www|http|pos|terminal|register|cashier|server|waiter|operator|counter|queue|duplicate|original|customer\s*copy|merchant\s*copy|payment\s*successful|transaction\s*successful|paid|completed|debited|sent|upi|utr|rrn|ref|sub\s*total|subtotal|grand\s*total|total|cgst|sgst|igst|tax|discount|round\s*off|qty|item|items|description|desc|particulars|rate|price|amount|amt|hsn|sac|mode|branch|store\s*no|shop\s*no|cash|card|balance|change|savings|inclusive|exclusive|powered\s*by|bill\s*no|inv\s*no|receipt\s*no|slip|copy|kot)\b/i;

const ADDRESS_HINT_RE =
  /\b(road|rd\.?|street|st\.?|lane|ln\.?|avenue|ave\.?|blvd|sector|sec\.?|block|plot|floor|flr|ground|basement|mall|plaza|complex|tower|opp\.?|opposite|near|behind|next\s*to|pin\s*code|pincode|\d{6}|india|karnataka|maharashtra|delhi|tamil\s*nadu|telangana|gujarat|bangalore|bengaluru|mumbai|pune|hyderabad|chennai|kolkata|noida|gurgaon|gurugram|jaipur|ahmedabad|chandigarh|kochi|lucknow|pvt\.?\s*ltd|private\s*limited|llp)\b/i;

const VENUE_HINT_RE =
  /\b(coffee|caf[eé]|espresso|roast(?:ery|ers)?|brew(?:s|ery)?|bakery|bakehouse|bistro|kitchen|restaurant|restro|chai|tea|juice|shakes?|bar|mart|store|shop|supermarket|pharmacy|chemist|hotel|diner|grill|pizza|burger|sweets|patisserie|canteen|eatery|deli|lounge|studio|salon|spa|clinic|hospital|motors|fuels|petrol)\b/i;

function cleanMerchantText(raw = '') {
  return String(raw || '')
    .replace(/[|_*~=<>[\]{}`^]+/g, ' ')
    .replace(/^[\s.,:;#/\\-]+|[\s.,:;#/\\-]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 44);
}

function toDisplayCaseIfAllCaps(text = '') {
  if (text.length <= 4) return text; // Keep short acronyms like CCD, KFC, PVR
  const letters = text.replace(/[^A-Za-z]/g, '');
  if (letters.length > 0 && letters === letters.toUpperCase()) {
    return text
      .toLowerCase()
      .replace(/\b([a-z])/g, (m) => m.toUpperCase());
  }
  return text;
}

function extractMerchant(linesMeta, rawText, medianH) {
  // 1. Explicit UPI / payment slip labels ("Paid to <Merchant>", "To: <Name>", "Merchant: <Name>")
  const labelPatterns = [
    /(?:paid\s*to|payment\s*to|sent\s*to|paying|merchant|store\s*name|outlet|billed\s*by|sold\s*by)\s*[:\-–]?\s*([A-Za-z][A-Za-z0-9 &'.-]{2,40})/i,
    /^\s*to\s*[:\-–]\s*([A-Za-z][A-Za-z0-9 &'.-]{2,40})/i,
  ];
  for (const line of linesMeta) {
    for (const re of labelPatterns) {
      const m = line.text.match(re);
      if (m && m[1]) {
        const candidate = cleanMerchantText(m[1]);
        if (candidate.length >= 3 && !MERCHANT_SKIP_RE.test(candidate) && !/^(upi|bank|successfully|confirmed|using|via)$/i.test(candidate)) {
          return { name: toDisplayCaseIfAllCaps(candidate), confidence: 'high' };
        }
      }
    }
  }

  // 2. Known brand match in top 12 lines (or anywhere for coffee/food chains)
  const topText = linesMeta.slice(0, 12).map((l) => l.text).join('\n');
  for (const brand of KNOWN_BRANDS) {
    if (brand.pattern.test(topText) || brand.pattern.test(rawText)) {
      return { name: brand.name, confidence: 'high', brandCategory: brand.category };
    }
  }

  // 3. Score top header lines (using bbox font height when available)
  const searchLimit = Math.min(linesMeta.length, Math.max(10, Math.ceil(linesMeta.length * 0.45)));
  let best = null;

  for (let i = 0; i < searchLimit; i++) {
    const { text, height } = linesMeta[i];
    const cleaned = cleanMerchantText(text);
    if (cleaned.length < 3) continue;
    if (MERCHANT_SKIP_RE.test(cleaned)) continue;
    if (/\b(?:gstin?|fssai|cin|invoice|receipt|tax|bill\s*no|order\s*no|token)\b/i.test(cleaned)) continue;

    // Must have enough letters (skip dates, prices, phone numbers, codes)
    const letters = (cleaned.match(/[A-Za-z]/g) || []).length;
    const digits = (cleaned.match(/\d/g) || []).length;
    if (letters < 3) continue;
    const alphaRatio = letters / cleaned.length;
    if (alphaRatio < 0.52) continue;
    if (digits > letters) continue;
    if (/\d{1,3}(?:,\d{3})*\.\d{2}/.test(cleaned)) continue; // Price/item line
    if (/^\d+\s*[x×]?\s+[A-Za-z]/.test(cleaned)) continue; // Qty + item line like "1 Espresso 140"
    if (/\s\d{2,5}$/.test(cleaned) && !/\b(?:cafe|coffee|shop|store|mart|studio|bar)\s+\d{1,3}$/i.test(cleaned)) continue; // Trailing integer price
    if (/[₹$€£]\s*\d/.test(cleaned)) continue; // Currency line
    if (/^(?:rs\.?|inr)\s*\d/i.test(cleaned)) continue;

    let score = 0;
    // Earlier lines are much more likely to be the header
    score += Math.max(0, 42 - i * 4.5);
    // Larger font size = store logo/name
    if (medianH > 0 && height > 0) {
      const ratio = height / medianH;
      if (ratio >= 1.35) score += 40;
      else if (ratio >= 1.15) score += 22;
      else if (ratio < 0.8) score -= 12;
    }
    // Bonus for café / coffee / food / store words
    if (VENUE_HINT_RE.test(cleaned)) score += 32;
    // Clean readability bonus
    if (alphaRatio >= 0.78) score += 12;
    if (cleaned.split(/\s+/).length >= 2 && cleaned.split(/\s+/).length <= 4) score += 8;
    // Penalize address lines, pincodes, cities, Pvt Ltd boilerplate
    if (ADDRESS_HINT_RE.test(cleaned)) score -= 35;
    if (/\b(you\s*are|serving|fresh|since|est\.?|open|daily|follow|instagram|wifi|password)\b/i.test(cleaned)) {
      score -= 22;
    }

    if (!best || score > best.score) {
      best = { name: toDisplayCaseIfAllCaps(cleaned), score };
    }
  }

  if (best && best.score >= 22) {
    return { name: best.name, confidence: best.score >= 55 ? 'high' : 'medium' };
  }

  // 4. Smart venue inference when no merchant header is readable
  const l = rawText.toLowerCase();
  if (/cappuccino|latte|espresso|americano|mocha|macchiato|frappe|cold\s*brew|flat\s*white|cortado|pour\s*over|coffee|caf[eé]/.test(l)) {
    return { name: 'Coffee Shop', confidence: 'fallback' };
  }
  if (/croissant|muffin|pastry|donut|brownie|cookie|cheesecake|cake|bakery|bake/.test(l)) {
    return { name: 'Cafe & Bakery', confidence: 'fallback' };
  }
  if (/chai|matcha|green\s*tea|masala\s*tea|oolong/.test(l)) {
    return { name: 'Tea & Cafe', confidence: 'fallback' };
  }
  if (/biryani|pizza|burger|pasta|noodles|thali|dosa|idli|paneer|chicken|meal|dine/.test(l)) {
    return { name: 'Restaurant', confidence: 'fallback' };
  }
  if (/grocery|milk|bread|eggs|vegetable|fruit|rice|atta|dal|oil|mart/.test(l)) {
    return { name: 'Grocery Store', confidence: 'fallback' };
  }
  if (/petrol|diesel|fuel|litre|pump|shell|hpcl|bpcl|iocl/.test(l)) {
    return { name: 'Fuel Station', confidence: 'fallback' };
  }
  if (/pharmacy|tablet|capsule|syrup|medicine|pharma|clinic/.test(l)) {
    return { name: 'Pharmacy', confidence: 'fallback' };
  }

  return { name: 'Receipt', confidence: 'low' };
}

// ---------------------------------------------------------------------------
// Category & Date Inference
// ---------------------------------------------------------------------------

export function guessCategoryFromText(text = '') {
  const l = String(text || '').toLowerCase();
  if (
    /restaurant|cafe|caf[eé]|coffee|starbucks|blue\s*tokai|third\s*wave|costa|barista|ccd|espresso|latte|cappuccino|americano|mocha|chai|tea|bakery|croissant|swiggy|zomato|pizza|burger|food|kitchen|hotel|dine|bistro|snack/.test(
      l
    )
  ) {
    return 'Food';
  }
  if (/grocery|groceries|mart|supermarket|blinkit|zepto|bigbasket|fresh|dmart|vegetable|fruit|milk|bread/.test(l)) {
    return 'Groceries';
  }
  if (/uber|ola|fuel|petrol|diesel|shell|metro|irctc|flight|parking|toll|taxi|cab|bus|train/.test(l)) {
    return 'Transport';
  }
  if (/pharmacy|medical|hospital|clinic|doctor|apollo|health|medicine|tablet|chemist/.test(l)) {
    return 'Health';
  }
  if (/electricity|water|broadband|wifi|airtel|jio|bill|utility|power|gas|recharge/.test(l)) {
    return 'Bills';
  }
  if (/cinema|movie|pvr|inox|netflix|spotify|concert|game|bookmyshow/.test(l)) {
    return 'Entertainment';
  }
  if (/amazon|flipkart|myntra|zara|mall|store|fashion|apparel|retail|clothing|shoes/.test(l)) {
    return 'Shopping';
  }
  return 'Food';
}

function extractDate(rawText, fallbackDate = '') {
  const text = String(rawText || '');

  // ISO: 2026-12-21
  const iso = text.match(/\b(20\d{2})[-/.](0?[1-9]|1[0-2])[-/.](0?[1-9]|[12]\d|3[01])\b/);
  if (iso) {
    const [, y, m, d] = iso;
    const candidate = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    return fallbackDate && candidate > fallbackDate ? fallbackDate : candidate;
  }

  // Named month: "21 Dec 2026" or "21-Dec-26"
  const dMonY = text.match(
    /\b(0?[1-9]|[12]\d|3[01])[\s,-]+(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?[\s,-]+(20\d{2}|\d{2})\b/i
  );
  if (dMonY) {
    const [, d, mon, yRaw] = dMonY;
    const m = MONTH_MAP[mon.toLowerCase()];
    const y = yRaw.length === 2 ? `20${yRaw}` : yRaw;
    if (m) {
      const candidate = `${y}-${m}-${String(d).padStart(2, '0')}`;
      return fallbackDate && candidate > fallbackDate ? fallbackDate : candidate;
    }
  }

  // Named month: "Dec 21, 2026"
  const monDY = text.match(
    /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(0?[1-9]|[12]\d|3[01]),?\s+(20\d{2}|\d{2})\b/i
  );
  if (monDY) {
    const [, mon, d, yRaw] = monDY;
    const m = MONTH_MAP[mon.toLowerCase()];
    const y = yRaw.length === 2 ? `20${yRaw}` : yRaw;
    if (m) {
      const candidate = `${y}-${m}-${String(d).padStart(2, '0')}`;
      return fallbackDate && candidate > fallbackDate ? fallbackDate : candidate;
    }
  }

  // DMY: 21/12/2026 or 21-12-26 (if second token > 12, swap as MDY)
  const dmy = text.match(/\b(0?[1-9]|[12]\d|3[01])[-/.](0?[1-9]|[12]\d|3[01])[-/.](20\d{2}|\d{2})\b/);
  if (dmy) {
    const [, aStr, bStr, yRaw] = dmy;
    let d = Number(aStr);
    let m = Number(bStr);
    if (m > 12 && d <= 12) {
      const tmp = d;
      d = m;
      m = tmp;
    }
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      const y = yRaw.length === 2 ? `20${yRaw}` : yRaw;
      const candidate = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      return fallbackDate && candidate > fallbackDate ? fallbackDate : candidate;
    }
  }

  return fallbackDate;
}

// ---------------------------------------------------------------------------
// Main Receipt Parser
// ---------------------------------------------------------------------------

export function parseReceiptOcrResult(ocrDataOrText, fallbackDate = '') {
  const isString = typeof ocrDataOrText === 'string';
  const rawText = isString ? ocrDataOrText : String(ocrDataOrText?.text || '');
  const linesMeta = isString
    ? rawText
        .split(/\r?\n/)
        .map((text, idx) => ({ text: text.trim(), height: 0, y0: idx }))
        .filter((l) => l.text.length >= 2)
    : extractLinesMeta(ocrDataOrText);

  const medianH = getMedianHeight(linesMeta);
  const totalLines = linesMeta.length;

  // 1. Score every candidate amount across all lines
  const scoredAmounts = [];
  const pushLineCandidates = (lineMeta, lineIdx, overrideBonus = null, allowInt = true) => {
    const { text, height } = lineMeta;
    const lower = text.toLowerCase();
    const cls = classifyTotalLine(lower);
    const contextBonus = overrideBonus !== null ? overrideBonus : cls.bonus;
    if (contextBonus <= -120) return;

    const candidates = extractAmountCandidatesFromLine(text, allowInt);
    if (candidates.length === 0) return;

    const maxEnd = Math.max(...candidates.map((c) => c.matchEnd));
    const isBottomHalf = totalLines > 0 && lineIdx / totalLines >= 0.42;
    const heightRatio = medianH > 0 && height > 0 ? height / medianH : 1;

    for (const c of candidates) {
      let score = contextBonus;
      if (c.hasCurrency) score += 38;
      if (c.hasDecimal) score += 26;
      if (c.matchEnd === maxEnd && candidates.length > 1) score += 18;
      if (c.positionRatio >= 0.45) score += 10;
      if (isBottomHalf) score += 12;
      if (heightRatio >= 1.3) score += 34;
      else if (heightRatio >= 1.15) score += 16;

      // Prefer non-tiny amounts when there's no explicit label/currency
      if (contextBonus === 0 && !c.hasCurrency && !c.hasDecimal && c.value < 20) score -= 20;

      // Slight preference for later lines when tied (GRAND TOTAL sits below SUBTOTAL)
      score += (lineIdx / Math.max(1, totalLines)) * 8;

      scoredAmounts.push({
        value: c.value,
        score,
        hasLabel: contextBonus >= 40,
        hasCurrency: c.hasCurrency,
        hasDecimal: c.hasDecimal,
        line: text,
      });
    }
  };

  for (let i = 0; i < totalLines; i++) {
    const meta = linesMeta[i];
    const lower = meta.text.toLowerCase();
    const cls = classifyTotalLine(lower);
    const sameLineCands = extractAmountCandidatesFromLine(meta.text, true);

    if (sameLineCands.length > 0) {
      pushLineCandidates(meta, i, null, true);
    } else if (cls.tier === 1 || cls.tier === 2) {
      // Next-line rescue: "GRAND TOTAL" on one line, "₹ 340.00" on the next!
      for (let j = 1; j <= 2 && i + j < totalLines; j++) {
        const nextMeta = linesMeta[i + j];
        const nextCands = extractAmountCandidatesFromLine(nextMeta.text, true);
        if (nextCands.length > 0) {
          pushLineCandidates(nextMeta, i + j, cls.bonus - 6, true);
          break;
        }
      }
    }
  }

  // Pick highest-scoring candidate (tie-break by larger value only on same/similar context)
  scoredAmounts.sort((a, b) => b.score - a.score || b.value - a.value);
  const topAmount = scoredAmounts[0];
  const amountStr = topAmount
    ? Number.isInteger(topAmount.value)
      ? String(topAmount.value)
      : topAmount.value.toFixed(2).replace(/\.00$/, '')
    : '';

  // 2. Merchant name
  const merchantRes = extractMerchant(linesMeta, rawText, medianH);

  // 3. Date & category
  const date = extractDate(rawText, fallbackDate);
  const category = merchantRes.brandCategory || guessCategoryFromText(`${merchantRes.name} ${rawText}`);

  // 4. Overall confidence score (used by multi-pass OCR runner to stop early or retry)
  const amountConf = topAmount
    ? topAmount.hasLabel || (topAmount.hasCurrency && topAmount.hasDecimal)
      ? 'high'
      : topAmount.hasCurrency || topAmount.hasDecimal
      ? 'medium'
      : 'low'
    : 'none';

  return {
    merchant: merchantRes.name,
    merchantConfidence: merchantRes.confidence,
    amount: amountStr,
    amountConfidence: amountConf,
    amountScore: topAmount?.score || 0,
    date,
    category,
    rawText: rawText.trim(),
  };
}
