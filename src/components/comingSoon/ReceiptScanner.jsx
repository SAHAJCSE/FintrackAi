import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import jsQR from 'jsqr';
import { createWorker } from 'tesseract.js';
import {
  ArrowLeft,
  Camera,
  ChevronDown,
  ChevronUp,
  Flashlight,
  FlashlightOff,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  PenLine,
  ReceiptText,
  RefreshCw,
  RotateCw,
  ScanText,
  SwitchCamera,
  X,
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
      const pn = url.searchParams.get('pn') || url.searchParams.get('pa') || 'Payment';
      const am = url.searchParams.get('am') || '';
      return {
        merchant: decodeURIComponent(pn.replace(/\+/g, ' ')),
        amount: am ? String(am) : '',
        raw: text,
      };
    } catch {
      return { merchant: 'Payment', amount: '', raw: text };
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
  const objectUrlRef = useRef('');

  const [facingMode, setFacingMode] = useState('environment');
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [cameraReady, setCameraReady] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState('');
  const [expandedPreview, setExpandedPreview] = useState(false);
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

  const revokePreviewObjectUrl = useCallback(() => {
    if (objectUrlRef.current) {
      try {
        URL.revokeObjectURL(objectUrlRef.current);
      } catch {
        // ignore
      }
      objectUrlRef.current = '';
    }
  }, []);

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
      setTorchSupported(false);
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
          setScanModeLabel('Code Detected');
          setForm((prev) => ({
            ...prev,
            merchant: parsed.merchant,
            amount: parsed.amount || prev.amount,
          }));
          setSheetOpen(true);
          showToastRef.current?.('Payment details detected!', 'success');
        }
      }
    }, 280);
  }, []);

  const startCamera = useCallback(async (mode = 'environment') => {
    stopCamera();
    if (!mountedRef.current) return;
    setCameraError('');

    if (!navigator?.mediaDevices?.getUserMedia) {
      setCameraError('Live preview is unavailable in this browser. Upload a receipt or open camera below.');
      return;
    }

    try {
      let stream = null;
      const attempts = [
        { video: { facingMode: { exact: mode }, height: { ideal: 1920 }, width: { ideal: 1080 } }, audio: false },
        { video: { facingMode: { ideal: mode }, height: { ideal: 1920 }, width: { ideal: 1080 } }, audio: false },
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
      const track = stream.getVideoTracks?.()[0];
      const caps = track?.getCapabilities?.();
      setTorchSupported(Boolean(caps && caps.torch));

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
        setCameraError('Camera access blocked. Allow camera permission, or upload a long receipt image.');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setCameraError('No camera found on this device. Upload or drop a receipt image below.');
      } else {
        setCameraError('Could not start live camera. Open your device camera or upload a receipt image.');
      }
    }
  }, [startLiveQrLoop, stopCamera]);

  useEffect(() => {
    mountedRef.current = true;
    startCamera(facingMode);
    return () => {
      mountedRef.current = false;
      stopCamera();
      revokePreviewObjectUrl();
    };
  }, [facingMode, revokePreviewObjectUrl, startCamera, stopCamera]);

  const runQrAndOcrOnImage = useCallback(async (imgEl, rot = 0) => {
    lastImgRef.current = imgEl;
    setRawOcrText('');
    setShowRawText(false);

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
          if (parsed && parsed.amount) {
            setScanModeLabel('Code Detected');
            setForm((prev) => ({
              ...prev,
              merchant: parsed.merchant,
              amount: parsed.amount || prev.amount,
            }));
            showToastRef.current?.('Payment details decoded!', 'success');
            return;
          }
        }
      } catch {
        // Fall through to OCR
      }
    }

    setOcrLoading(true);
    setOcrProgress(8);
    setScanModeLabel('Enhancing receipt…');
    try {
      const { adaptiveCanvas, grayCanvas, isDarkImage } = buildOcrCanvases(imgEl, rot);
      const worker = await getOcrWorker((pct) => {
        if (mountedRef.current) setOcrProgress((prev) => Math.max(prev, Math.min(95, pct)));
      });

      const ocrOutputOpts = { text: true, blocks: true };

      setScanModeLabel('Reading receipt text…');
      await worker.setParameters({
        tessedit_pageseg_mode: isDarkImage ? '3' : '6',
        preserve_interword_spaces: '1',
      });
      const firstCanvas = isDarkImage ? grayCanvas : adaptiveCanvas;
      const firstResult = await worker.recognize(firstCanvas, {}, ocrOutputOpts);
      let best = parseReceiptOcrResult(firstResult?.data || {}, todayStr);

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
        setScanModeLabel(best.amount ? 'Receipt Scanned' : 'Confirm Amount');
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
        showToastRef.current?.('Could not read receipt text clearly. Please enter details.', 'info');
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
    revokePreviewObjectUrl();
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    setRotationDeg(0);
    setExpandedPreview(false);
    setPreviewUrl(dataUrl);
    setForm({ merchant: '', amount: '', category: 'Food', date: todayStr });
    setSheetOpen(true);

    const img = new Image();
    img.onload = () => runQrAndOcrOnImage(img, 0);
    img.src = dataUrl;
  };

  const processSelectedFile = (file) => {
    if (!file) return;
    if (!file.type?.startsWith('image/')) {
      showToastRef.current?.('Please select a receipt image file.', 'error');
      return;
    }
    revokePreviewObjectUrl();
    const url = URL.createObjectURL(file);
    objectUrlRef.current = url;
    setRotationDeg(0);
    setExpandedPreview(false);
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
    if (!track) return;
    const next = !torchOn;
    try {
      const caps = track.getCapabilities?.();
      if (caps && caps.torch) {
        await track.applyConstraints({ advanced: [{ torch: next }] });
        setTorchOn(next);
      }
    } catch {
      // ignore unsupported hardware torch error
    }
  };

  const handleDismissSheet = () => {
    setSheetOpen(false);
    setPreviewUrl('');
    setExpandedPreview(false);
    setRotationDeg(0);
    setScanModeLabel('');
    setOcrLoading(false);
    setOcrProgress(0);
    setRawOcrText('');
    setShowRawText(false);
    lastImgRef.current = null;
    revokePreviewObjectUrl();
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (nativeCamInputRef.current) nativeCamInputRef.current.value = '';
    if (cameraReady) startLiveQrLoop();
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) processSelectedFile(file);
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
    <div className="rscan-root" role="dialog" aria-label="Receipt scanner">
      <header className="rscan-topbar">
        <div className="rscan-top-left">
          <button
            type="button"
            className="rscan-back-btn"
            onClick={() => {
              stopCamera();
              handleClose();
            }}
          >
            <ArrowLeft size={16} strokeWidth={2.2} />
            <span>Back</span>
          </button>
          <div className="rscan-title-group">
            <h1>Receipt Scanner</h1>
            <p>Fit tall receipts top-to-bottom</p>
          </div>
        </div>

        <div className="rscan-top-right">
          {torchSupported && cameraReady && (
            <button
              type="button"
              className={`rscan-tool-btn ${torchOn ? 'is-active' : ''}`}
              onClick={handleToggleTorch}
              aria-label="Toggle flashlight"
              title="Toggle flashlight"
            >
              {torchOn ? <FlashlightOff size={17} /> : <Flashlight size={17} />}
            </button>
          )}

          {cameraReady && (
            <button
              type="button"
              className="rscan-tool-btn"
              onClick={() => setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))}
              aria-label="Flip camera"
              title="Flip camera"
            >
              <SwitchCamera size={17} />
            </button>
          )}

          <button
            type="button"
            className="rscan-manual-btn"
            onClick={() => {
              revokePreviewObjectUrl();
              setPreviewUrl('');
              setScanModeLabel('Enter Receipt Details');
              setSheetOpen(true);
            }}
          >
            <PenLine size={15} />
            <span>Manual</span>
          </button>
        </div>
      </header>

      <main className="rscan-stage">
        <div
          className={`rscan-frame ${cameraReady ? 'is-live' : 'is-idle'} ${isDragging ? 'is-dragging' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
        >
          <video
            ref={videoRef}
            className={`rscan-video ${facingMode === 'user' ? 'is-mirrored' : ''} ${cameraReady ? 'is-visible' : ''}`}
            autoPlay
            playsInline
            muted
          />

          {cameraReady && <div className="rscan-scan-sweep" aria-hidden="true" />}

          {!cameraReady && (
            <div className="rscan-placeholder">
              <div className="rscan-receipt-guide" aria-hidden="true">
                <ReceiptText size={32} strokeWidth={1.7} />
              </div>
              <p className="rscan-placeholder-title">
                {isDragging ? 'Drop receipt image to scan' : 'Tall receipt capture'}
              </p>
              <p className="rscan-placeholder-copy">
                {cameraError || 'Position the full receipt vertically inside the frame, or drag & drop a receipt photo.'}
              </p>
              <div className="rscan-placeholder-actions">
                <button
                  type="button"
                  className="rscan-btn-primary"
                  onClick={() => nativeCamInputRef.current?.click()}
                >
                  <Camera size={16} />
                  <span>Open camera</span>
                </button>
                <button
                  type="button"
                  className="rscan-btn-secondary"
                  onClick={() => startCamera(facingMode)}
                >
                  <RefreshCw size={15} />
                  <span>Retry</span>
                </button>
              </div>
            </div>
          )}

          <span className="rscan-corner rscan-tl" aria-hidden="true" />
          <span className="rscan-corner rscan-tr" aria-hidden="true" />
          <span className="rscan-corner rscan-bl" aria-hidden="true" />
          <span className="rscan-corner rscan-br" aria-hidden="true" />
        </div>
      </main>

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

      <footer className="rscan-dock">
        <div className="rscan-dock-inner">
          <button
            type="button"
            className="rscan-dock-btn is-secondary"
            onClick={() => fileInputRef.current?.click()}
          >
            <ImageIcon size={17} strokeWidth={2.1} />
            <span>Upload receipt</span>
          </button>

          <button
            type="button"
            className="rscan-dock-btn is-primary"
            onClick={handleCaptureShutter}
          >
            <ScanText size={17} strokeWidth={2.2} />
            <span>{cameraReady ? 'Scan receipt' : 'Take photo'}</span>
          </button>
        </div>
      </footer>

      <AnimatePresence>
        {sheetOpen && (
          <>
            <motion.div
              className="rscan-modal-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={handleDismissSheet}
            />
            <motion.form
              className="rscan-entry-sheet"
              onSubmit={handleSave}
              noValidate
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            >
              <div className="rscan-handle" aria-hidden="true" />
              <div className="rscan-entry-head">
                <div>
                  <h2>{scanModeLabel || 'Log Receipt Expense'}</h2>
                  <p>
                    {ocrLoading
                      ? `Reading receipt text (${ocrProgress}%)…`
                      : 'Verify extracted merchant, amount, and date before saving.'}
                  </p>
                </div>
                <button
                  type="button"
                  className="rscan-entry-close"
                  onClick={handleDismissSheet}
                  aria-label="Close"
                >
                  <X size={17} />
                </button>
              </div>

              {ocrLoading && (
                <div className="rscan-progress-track">
                  <div className="rscan-progress-fill" style={{ width: `${ocrProgress}%` }} />
                </div>
              )}

              {previewUrl && (
                <div className={`rscan-preview-strip ${expandedPreview ? 'is-expanded' : ''}`}>
                  <img
                    src={previewUrl}
                    alt="Captured receipt"
                    style={{ transform: rotationDeg ? `rotate(${rotationDeg}deg)` : undefined }}
                  />
                  <div className="rscan-preview-tools">
                    <button
                      type="button"
                      onClick={() => setExpandedPreview((v) => !v)}
                      title={expandedPreview ? 'Compact receipt preview' : 'Expand tall receipt'}
                      aria-label={expandedPreview ? 'Compact receipt preview' : 'Expand tall receipt'}
                    >
                      {expandedPreview ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                      <span>{expandedPreview ? 'Compact' : 'Expand'}</span>
                    </button>
                    {!ocrLoading && (
                      <>
                        <button
                          type="button"
                          onClick={handleRotateAndRescan}
                          title="Rotate 90° and re-scan"
                          aria-label="Rotate 90 degrees and re-scan"
                        >
                          <RotateCw size={13} />
                          <span>Rotate</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleRescan}
                          title="Re-scan receipt"
                          aria-label="Re-scan receipt"
                        >
                          <RefreshCw size={13} />
                          <span>Re-scan</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}

              {!ocrLoading && rawOcrText && (
                <div className="rscan-raw-wrap">
                  <button
                    type="button"
                    className="rscan-raw-toggle"
                    onClick={() => setShowRawText((v) => !v)}
                  >
                    <span>Scanned text</span>
                    {showRawText ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </button>
                  {showRawText && <pre className="rscan-raw-pre">{rawOcrText}</pre>}
                </div>
              )}

              <div className="rscan-form-fields">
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

                <div className="rscan-form-row">
                  <label>
                    <span>Amount</span>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      placeholder="0.00"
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

              <button type="submit" className="rscan-save-btn" disabled={ocrLoading}>
                {ocrLoading ? 'Scanning receipt…' : 'Save Expense'}
              </button>
            </motion.form>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
