import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import jsQR from 'jsqr';
import { createWorker } from 'tesseract.js';
import {
  X,
  Flashlight,
  FlashlightOff,
  QrCode,
  MoreVertical,
  Image as ImageIcon,
  SwitchCamera,
  Camera,
  RefreshCw,
  ScanText,
  RotateCw,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { getTodayDateString, validateAmount, validateDate, validateRequiredText } from '../../utils/validation';
import { buildOcrCanvases, parseReceiptOcrResult } from '../../utils/receiptParser';

// Reuse a single Tesseract worker across scans with live progress callback & error recovery
let cachedWorkerPromise = null;
let activeOcrProgressCb = null;

async function getOcrWorker(onProgress) {
  activeOcrProgressCb = onProgress || null;
  if (!cachedWorkerPromise) {
    cachedWorkerPromise = createWorker('eng', 1, {
      logger: (m) => {
        if (m.status === 'recognizing text' && typeof m.progress === 'number') {
          activeOcrProgressCb?.(Math.round(m.progress * 100));
        }
      },
    }).catch((err) => {
      cachedWorkerPromise = null;
      throw err;
    });
  }
  return cachedWorkerPromise;
}

function parseQrPayload(raw = '') {
  const text = String(raw || '').trim();
  if (!text) return null;

  if (text.toLowerCase().startsWith('upi://')) {
    try {
      const url = new URL(text);
      const pn = url.searchParams.get('pn') || url.searchParams.get('pa') || 'UPI Payment';
      const am = url.searchParams.get('am') || '';
      return {
        merchant: decodeURIComponent(pn.replace(/\+/g, ' ')),
        amount: am ? String(am) : '',
        raw: text,
      };
    } catch {
      return { merchant: 'UPI Payment', amount: '', raw: text };
    }
  }
  return { merchant: text.slice(0, 48), amount: '', raw: text };
}

function mergeParsedResults(primary, secondary) {
  if (!secondary) return primary;
  if (!primary) return secondary;

  const merchantRank = { high: 3, medium: 2, fallback: 1, low: 0 };
  const amountRank = { high: 3, medium: 2, low: 1, none: 0 };

  const pA = amountRank[primary.amountConfidence] || 0;
  const sA = amountRank[secondary.amountConfidence] || 0;
  const pickSecondaryAmount =
    sA > pA || (sA === pA && (secondary.amountScore || 0) > (primary.amountScore || 0));

  const pM = merchantRank[primary.merchantConfidence] || 0;
  const sM = merchantRank[secondary.merchantConfidence] || 0;
  const pickSecondaryMerchant = sM > pM;

  return {
    merchant: pickSecondaryMerchant ? secondary.merchant : primary.merchant,
    merchantConfidence: pickSecondaryMerchant ? secondary.merchantConfidence : primary.merchantConfidence,
    amount: pickSecondaryAmount ? secondary.amount : primary.amount,
    amountConfidence: pickSecondaryAmount ? secondary.amountConfidence : primary.amountConfidence,
    amountScore: pickSecondaryAmount ? secondary.amountScore : primary.amountScore,
    date: primary.date || secondary.date,
    category: pickSecondaryMerchant ? secondary.category : primary.category,
    rawText: pickSecondaryAmount ? secondary.rawText : primary.rawText || secondary.rawText,
  };
}

export default function ReceiptScanner({ onBackToDashboard, onAddExpense }) {
  const finance = useFinance();
  const handleAddExpense = onAddExpense || finance.addTransaction;
  const handleClose = onBackToDashboard || (() => finance.navigateTo('dashboard', '/dashboard'));

  const showToastRef = useRef(finance.showToast);
  showToastRef.current = finance.showToast;

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);
  const nativeCamInputRef = useRef(null);
  const qrTimerRef = useRef(null);
  const mountedRef = useRef(true);
  const lastImgRef = useRef(null);

  const [facingMode, setFacingMode] = useState('environment');
  const [torchOn, setTorchOn] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [cameraReady, setCameraReady] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState('');
  const [rotationDeg, setRotationDeg] = useState(0);
  const [scanModeLabel, setScanModeLabel] = useState('');
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [rawOcrText, setRawOcrText] = useState('');
  const [showRawText, setShowRawText] = useState(false);

  const todayStr = getTodayDateString();
  const [form, setForm] = useState({
    merchant: '',
    amount: '',
    category: 'Food',
    date: todayStr,
  });

  const stopCamera = useCallback(() => {
    if (qrTimerRef.current) {
      clearInterval(qrTimerRef.current);
      qrTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore
        }
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (mountedRef.current) {
      setCameraReady(false);
      setTorchOn(false);
    }
  }, []);

  const startLiveQrLoop = useCallback(() => {
    if (qrTimerRef.current) clearInterval(qrTimerRef.current);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    qrTimerRef.current = setInterval(() => {
      const video = videoRef.current;
      if (!video || video.readyState < 2 || !video.videoWidth) return;
      const targetW = Math.min(480, video.videoWidth);
      const targetH = Math.round((video.videoHeight / video.videoWidth) * targetW);
      canvas.width = targetW;
      canvas.height = targetH;
      ctx.drawImage(video, 0, 0, targetW, targetH);
      const frame = ctx.getImageData(0, 0, targetW, targetH);
      const code = jsQR(frame.data, targetW, targetH, { inversionAttempts: 'dontInvert' });
      if (code?.data) {
        const parsed = parseQrPayload(code.data);
        if (parsed) {
          clearInterval(qrTimerRef.current);
          qrTimerRef.current = null;
          setScanModeLabel('QR Code Detected');
          setForm((prev) => ({
            ...prev,
            merchant: parsed.merchant,
            amount: parsed.amount || prev.amount,
          }));
          setSheetOpen(true);
          showToastRef.current?.('QR code detected!', 'success');
        }
      }
    }, 260);
  }, []);

  const startCamera = useCallback(async (mode = 'environment') => {
    stopCamera();
    if (!mountedRef.current) return;
    setCameraError('');

    if (!navigator?.mediaDevices?.getUserMedia) {
      setCameraError('Live camera preview is blocked in this browser. Tap Open camera below to scan a receipt or QR.');
      return;
    }

    try {
      let stream = null;
      const attempts = [
        { video: { facingMode: { exact: mode } }, audio: false },
        { video: { facingMode: { ideal: mode } }, audio: false },
        { video: true, audio: false },
      ];

      let lastErr = null;
      for (const constraints of attempts) {
        try {
          stream = await navigator.mediaDevices.getUserMedia(constraints);
          break;
        } catch (err) {
          lastErr = err;
          if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError' || err?.name === 'SecurityError') {
            break;
          }
        }
      }

      if (!stream) throw lastErr || new Error('Camera unavailable');
      if (!mountedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = stream;
      const videoEl = videoRef.current;
      if (videoEl) {
        videoEl.setAttribute('playsinline', 'true');
        videoEl.setAttribute('muted', 'true');
        videoEl.muted = true;
        videoEl.srcObject = stream;
        await videoEl.play().catch(() => {});
      }
      setCameraReady(true);
      startLiveQrLoop();
    } catch (err) {
      if (!mountedRef.current) return;
      const name = err?.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
        setCameraError('Allow camera access or tap Open camera below to snap a receipt.');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setCameraError('No camera detected. Upload a receipt or QR image instead.');
      } else {
        setCameraError('Could not start live preview. Tap Open camera below to continue.');
      }
    }
  }, [startLiveQrLoop, stopCamera]);

  useEffect(() => {
    mountedRef.current = true;
    startCamera(facingMode);
    return () => {
      mountedRef.current = false;
      stopCamera();
    };
  }, [facingMode, startCamera, stopCamera]);

  const runQrAndOcrOnImage = useCallback(async (imgEl, rot = 0) => {
    lastImgRef.current = imgEl;
    setRawOcrText('');
    setShowRawText(false);

    // 1. Instant QR decode first (< 50ms) when unrotated
    if (rot === 0) {
      try {
        const qCanvas = document.createElement('canvas');
        const maxQ = 800;
        const qScale = imgEl.naturalWidth > maxQ ? maxQ / imgEl.naturalWidth : 1;
        qCanvas.width = Math.max(1, Math.round(imgEl.naturalWidth * qScale));
        qCanvas.height = Math.max(1, Math.round(imgEl.naturalHeight * qScale));
        const qCtx = qCanvas.getContext('2d', { willReadFrequently: true });
        qCtx.drawImage(imgEl, 0, 0, qCanvas.width, qCanvas.height);
        const qData = qCtx.getImageData(0, 0, qCanvas.width, qCanvas.height);
        const qr = jsQR(qData.data, qCanvas.width, qCanvas.height);
        if (qr?.data) {
          const parsed = parseQrPayload(qr.data);
          if (parsed) {
            setScanModeLabel('QR Code Detected');
            setForm((prev) => ({
              ...prev,
              merchant: parsed.merchant,
              amount: parsed.amount || prev.amount,
            }));
            showToastRef.current?.('QR code decoded!', 'success');
            return;
          }
        }
      } catch {
        // Fall through to OCR
      }
    }

    // 2. Two-pass receipt & payment-slip OCR
    setOcrLoading(true);
    setOcrProgress(8);
    setScanModeLabel('Enhancing receipt…');
    try {
      const { adaptiveCanvas, grayCanvas, isDarkImage } = buildOcrCanvases(imgEl, rot);
      const worker = await getOcrWorker((pct) => {
        if (mountedRef.current) setOcrProgress((prev) => Math.max(prev, Math.min(95, pct)));
      });

      const ocrOutputOpts = { text: true, blocks: true };

      // Pass 1: Adaptive-thresholded single block (best for thermal coffee receipts w/ shadows)
      setScanModeLabel('Reading receipt text…');
      await worker.setParameters({
        tessedit_pageseg_mode: isDarkImage ? '3' : '6',
        preserve_interword_spaces: '1',
      });
      const firstCanvas = isDarkImage ? grayCanvas : adaptiveCanvas;
      const firstResult = await worker.recognize(firstCanvas, {}, ocrOutputOpts);
      let best = parseReceiptOcrResult(firstResult?.data || {}, todayStr);

      // Pass 2: Grayscale AUTO pass if total wasn't confidently found or merchant was only a fallback
      const needsSecondPass =
        best.amountConfidence !== 'high' ||
        best.merchantConfidence === 'low' ||
        best.merchantConfidence === 'fallback';

      if (needsSecondPass && mountedRef.current) {
        setScanModeLabel('Double-checking total…');
        setOcrProgress(55);
        await worker.setParameters({
          tessedit_pageseg_mode: isDarkImage ? '6' : '3',
          preserve_interword_spaces: '1',
        });
        const secondCanvas = isDarkImage ? adaptiveCanvas : grayCanvas;
        const secondResult = await worker.recognize(secondCanvas, {}, ocrOutputOpts);
        const secondParsed = parseReceiptOcrResult(secondResult?.data || {}, todayStr);
        best = mergeParsedResults(best, secondParsed);
      }

      if (mountedRef.current) {
        setRawOcrText(best.rawText || '');
        setForm({
          merchant: best.merchant || 'Receipt',
          amount: best.amount || '',
          category: best.category || 'Food',
          date: best.date || todayStr,
        });
        setScanModeLabel(
          best.amount ? 'Receipt Scanned' : 'Confirm Amount'
        );
        setOcrProgress(100);
        if (best.amount) {
          showToastRef.current?.(`Found ${best.merchant} · ${best.amount}`, 'success');
        } else {
          showToastRef.current?.(`Noted "${best.merchant}" — please confirm the total.`, 'info');
        }
      }
    } catch {
      if (mountedRef.current) {
        setScanModeLabel('Enter Receipt Details');
        showToastRef.current?.('OCR engine could not read this image. Please enter details.', 'info');
      }
    } finally {
      if (mountedRef.current) setOcrLoading(false);
    }
  }, [todayStr]);

  const handleCaptureShutter = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) {
      nativeCamInputRef.current?.click();
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    setRotationDeg(0);
    setPreviewUrl(dataUrl);
    setForm({ merchant: '', amount: '', category: 'Food', date: todayStr });
    setSheetOpen(true);

    const img = new Image();
    img.onload = () => runQrAndOcrOnImage(img, 0);
    img.src = dataUrl;
  };

  const processSelectedFile = (file) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setRotationDeg(0);
    setPreviewUrl(url);
    setForm({ merchant: '', amount: '', category: 'Food', date: todayStr });
    setSheetOpen(true);

    const img = new Image();
    img.onload = () => runQrAndOcrOnImage(img, 0);
    img.src = url;
  };

  const handleRotateAndRescan = () => {
    const img = lastImgRef.current;
    if (!img || ocrLoading) return;
    const nextRot = (rotationDeg + 90) % 360;
    setRotationDeg(nextRot);
    runQrAndOcrOnImage(img, nextRot);
  };

  const handleRescan = () => {
    const img = lastImgRef.current;
    if (!img || ocrLoading) return;
    runQrAndOcrOnImage(img, rotationDeg);
  };

  const handleToggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks?.()[0];
    if (!track) {
      setTorchOn((v) => !v);
      return;
    }
    const next = !torchOn;
    try {
      const caps = track.getCapabilities?.();
      if (caps && caps.torch) {
        await track.applyConstraints({ advanced: [{ torch: next }] });
        setTorchOn(next);
      } else {
        setTorchOn(next);
        showToastRef.current?.('Flashlight is not supported on this camera.', 'info');
      }
    } catch {
      setTorchOn(next);
    }
  };

  const handleDismissSheet = () => {
    setSheetOpen(false);
    setPreviewUrl('');
    setRotationDeg(0);
    setScanModeLabel('');
    setOcrLoading(false);
    setOcrProgress(0);
    setRawOcrText('');
    setShowRawText(false);
    lastImgRef.current = null;
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (nativeCamInputRef.current) nativeCamInputRef.current.value = '';
    if (cameraReady) startLiveQrLoop();
  };

  const handleSave = (e) => {
    e.preventDefault();
    const merchantCheck = validateRequiredText(form.merchant, 'Merchant');
    if (!merchantCheck.valid) {
      showToastRef.current?.(merchantCheck.error, 'error');
      return;
    }
    const cleanedAmount = String(form.amount || '').replace(/[₹$€£,\s]/g, '');
    const amountCheck = validateAmount(cleanedAmount, 'Amount');
    if (!amountCheck.valid) {
      showToastRef.current?.(amountCheck.error, 'error');
      return;
    }
    const dateCheck = validateDate(form.date, { allowFuture: false, required: true, label: 'Date' });
    if (!dateCheck.valid) {
      showToastRef.current?.(dateCheck.error, 'error');
      return;
    }

    handleAddExpense?.({
      merchant: merchantCheck.value,
      amount: -Math.abs(amountCheck.value),
      category: form.category || 'Food',
      date: dateCheck.value,
    });

    showToastRef.current?.(`Saved ${merchantCheck.value}`, 'success');
    stopCamera();
    handleClose();
  };

  return (
    <div className="gscan-root" role="dialog" aria-label="QR and receipt OCR camera scanner">
      <video
        ref={videoRef}
        className={`gscan-video ${facingMode === 'user' ? 'is-mirrored' : ''}`}
        autoPlay
        playsInline
        muted
      />

      {!cameraReady && <div className="gscan-video-fallback" aria-hidden="true" />}
      <div className="gscan-mask-layer" aria-hidden="true" />

      <header className="gscan-topbar">
        <button
          type="button"
          className="gscan-icon-btn"
          onClick={() => {
            stopCamera();
            handleClose();
          }}
          aria-label="Close scanner"
        >
          <X size={24} strokeWidth={2.2} />
        </button>

        <div className="gscan-top-right">
          <button
            type="button"
            className={`gscan-icon-btn gscan-torch-btn ${torchOn ? 'is-on' : 'is-light'}`}
            onClick={handleToggleTorch}
            aria-label="Toggle flashlight"
            title="Flashlight"
          >
            {torchOn ? <FlashlightOff size={20} strokeWidth={2.1} /> : <Flashlight size={20} strokeWidth={2.1} />}
          </button>

          <button
            type="button"
            className="gscan-icon-btn"
            onClick={() => {
              setPreviewUrl('');
              setScanModeLabel('Enter Payment Details');
              setSheetOpen(true);
            }}
            aria-label="Enter payment manually"
            title="Manual entry"
          >
            <QrCode size={21} strokeWidth={2.1} />
          </button>

          <div className="gscan-menu-wrap">
            <button
              type="button"
              className="gscan-icon-btn"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="More camera options"
            >
              <MoreVertical size={21} strokeWidth={2.1} />
            </button>
            <AnimatePresence>
              {menuOpen && (
                <motion.div
                  className="gscan-menu-pop"
                  initial={{ opacity: 0, y: -6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.96 }}
                  transition={{ duration: 0.15 }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
                    }}
                  >
                    <SwitchCamera size={16} />
                    <span>Flip camera</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      nativeCamInputRef.current?.click();
                    }}
                  >
                    <Camera size={16} />
                    <span>Open camera app</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      fileInputRef.current?.click();
                    }}
                  >
                    <ImageIcon size={16} />
                    <span>Upload image</span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </header>

      <div className="gscan-center-stage">
        <div className="gscan-frame-wrap">
          <div className="gscan-cutout">
            {cameraError && (
              <div className="gscan-fallback-msg">
                <p>{cameraError}</p>
                <div className="gscan-fallback-btns">
                  <button
                    type="button"
                    className="gscan-retry-btn is-primary"
                    onClick={() => nativeCamInputRef.current?.click()}
                  >
                    <Camera size={15} />
                    <span>Open camera</span>
                  </button>
                  <button
                    type="button"
                    className="gscan-retry-btn"
                    onClick={() => startCamera(facingMode)}
                  >
                    <RefreshCw size={14} />
                    <span>Retry</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <span className="gscan-corner gscan-tl" aria-hidden="true" />
          <span className="gscan-corner gscan-tr" aria-hidden="true" />
          <span className="gscan-corner gscan-bl" aria-hidden="true" />
          <span className="gscan-corner gscan-br" aria-hidden="true" />
        </div>

        <input
          ref={nativeCamInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={(e) => processSelectedFile(e.target.files?.[0])}
          style={{ display: 'none' }}
        />

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={(e) => processSelectedFile(e.target.files?.[0])}
          style={{ display: 'none' }}
        />

        <div className="ocr-action-pills">
          <button
            type="button"
            className="gscan-gallery-pill"
            onClick={() => fileInputRef.current?.click()}
          >
            <ImageIcon size={18} strokeWidth={2.1} />
            <span>Upload from gallery</span>
          </button>
          <button
            type="button"
            className="ocr-shutter-pill"
            onClick={handleCaptureShutter}
            aria-label="Scan receipt with OCR"
            title="Scan receipt with OCR"
          >
            <ScanText size={19} strokeWidth={2.2} />
          </button>
        </div>
      </div>

      <button type="button" className="gscan-bottom-sheet" onClick={handleCaptureShutter}>
        <span className="gscan-handle" aria-hidden="true" />
        <span className="gscan-sheet-title">Scan any QR or receipt</span>
        <span className="gscan-sheet-sub">Fast QR + OCR • Google Pay • PhonePe • PayTM • UPI</span>
      </button>

      <AnimatePresence>
        {sheetOpen && (
          <>
            <motion.div
              className="gscan-modal-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={handleDismissSheet}
            />
            <motion.form
              className="gscan-entry-sheet"
              onSubmit={handleSave}
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            >
              <div className="gscan-handle" aria-hidden="true" />
              <div className="gscan-entry-head">
                <div>
                  <h2>{scanModeLabel || 'Log Scanned Expense'}</h2>
                  <p>
                    {ocrLoading
                      ? `Scanning text quickly (${ocrProgress}%)…`
                      : 'Review extracted details and tap Save.'}
                  </p>
                </div>
                <button
                  type="button"
                  className="gscan-entry-close"
                  onClick={handleDismissSheet}
                  aria-label="Close"
                >
                  <X size={18} />
                </button>
              </div>

              {ocrLoading && (
                <div className="ocr-progress-track">
                  <div className="ocr-progress-fill" style={{ width: `${ocrProgress}%` }} />
                </div>
              )}

              {previewUrl && (
                <div className="gscan-preview-strip">
                  <img
                    src={previewUrl}
                    alt="Captured receipt or QR"
                    style={{ transform: rotationDeg ? `rotate(${rotationDeg}deg)` : undefined }}
                  />
                  {!ocrLoading && (
                    <div className="gscan-preview-tools">
                      <button
                        type="button"
                        onClick={handleRotateAndRescan}
                        title="Rotate 90° and re-scan"
                        aria-label="Rotate 90 degrees and re-scan"
                      >
                        <RotateCw size={14} />
                        <span>Rotate</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleRescan}
                        title="Re-scan receipt"
                        aria-label="Re-scan receipt"
                      >
                        <RefreshCw size={14} />
                        <span>Re-scan</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {!ocrLoading && rawOcrText && (
                <div className="gscan-raw-wrap">
                  <button
                    type="button"
                    className="gscan-raw-toggle"
                    onClick={() => setShowRawText((v) => !v)}
                  >
                    <span>Scanned text</span>
                    {showRawText ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </button>
                  {showRawText && <pre className="gscan-raw-pre">{rawOcrText}</pre>}
                </div>
              )}

              <div className="gscan-form-fields">
                <label>
                  <span>Merchant</span>
                  <input
                    type="text"
                    placeholder="e.g. Starbucks"
                    value={form.merchant}
                    onChange={(e) => setForm((p) => ({ ...p, merchant: e.target.value }))}
                    required
                  />
                </label>

                <div className="gscan-form-row">
                  <label>
                    <span>Amount</span>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      placeholder="0"
                      value={form.amount}
                      onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
                      required
                    />
                  </label>
                  <label>
                    <span>Category</span>
                    <select
                      value={form.category}
                      onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                    >
                      <option value="Food">Food</option>
                      <option value="Groceries">Groceries</option>
                      <option value="Transport">Transport</option>
                      <option value="Shopping">Shopping</option>
                      <option value="Bills">Bills</option>
                      <option value="Health">Health</option>
                      <option value="Entertainment">Entertainment</option>
                      <option value="Others">Others</option>
                    </select>
                  </label>
                </div>

                <label>
                  <span>Date</span>
                  <input
                    type="date"
                    max={todayStr}
                    value={form.date}
                    onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
                    required
                  />
                </label>
              </div>

              <button type="submit" className="gscan-save-btn" disabled={ocrLoading}>
                {ocrLoading ? 'Scanning…' : 'Save Expense'}
              </button>
            </motion.form>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
