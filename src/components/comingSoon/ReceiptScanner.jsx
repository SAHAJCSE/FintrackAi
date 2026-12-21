import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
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
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { getTodayDateString, validateAmount, validateDate, validateRequiredText } from '../../utils/validation';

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
  const scanTimerRef = useRef(null);
  const mountedRef = useRef(true);

  const [facingMode, setFacingMode] = useState('environment');
  const [torchOn, setTorchOn] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [cameraReady, setCameraReady] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState('');
  const [detectedRaw, setDetectedRaw] = useState('');

  const todayStr = getTodayDateString();
  const [form, setForm] = useState({
    merchant: '',
    amount: '',
    category: 'Food',
    date: todayStr,
  });

  const stopCamera = useCallback(() => {
    if (scanTimerRef.current) {
      clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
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

  const startCamera = useCallback(async (mode = 'environment') => {
    stopCamera();
    if (!mountedRef.current) return;
    setCameraError('');

    if (!navigator?.mediaDevices?.getUserMedia) {
      setCameraError('Live camera preview is blocked in this browser. Tap Open camera below to capture directly.');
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

      if (!stream) {
        throw lastErr || new Error('Camera unavailable');
      }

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

      // Native QR detection when browser supports BarcodeDetector
      if (typeof window !== 'undefined' && 'BarcodeDetector' in window) {
        try {
          const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
          scanTimerRef.current = setInterval(async () => {
            if (!videoRef.current || videoRef.current.readyState < 2) return;
            try {
              const codes = await detector.detect(videoRef.current);
              if (codes && codes.length > 0 && codes[0].rawValue) {
                const parsed = parseQrPayload(codes[0].rawValue);
                if (parsed) {
                  clearInterval(scanTimerRef.current);
                  scanTimerRef.current = null;
                  setDetectedRaw(parsed.raw);
                  setForm((prev) => ({
                    ...prev,
                    merchant: parsed.merchant,
                    amount: parsed.amount || prev.amount,
                  }));
                  setSheetOpen(true);
                  showToastRef.current?.('QR code detected!', 'success');
                }
              }
            } catch {
              // ignore transient frame errors
            }
          }, 420);
        } catch {
          // BarcodeDetector not available for qr_code
        }
      }
    } catch (err) {
      if (!mountedRef.current) return;
      const name = err?.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
        setCameraError('Allow camera permission or tap Open camera below to snap a photo.');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setCameraError('No camera detected on this device. Upload an image instead.');
      } else {
        setCameraError('Could not start live preview. Tap Open camera below to continue.');
      }
    }
  }, [stopCamera]);

  useEffect(() => {
    mountedRef.current = true;
    startCamera(facingMode);
    return () => {
      mountedRef.current = false;
      stopCamera();
    };
  }, [facingMode, startCamera, stopCamera]);

  const handleToggleTorch = async () => {
    const stream = streamRef.current;
    const track = stream?.getVideoTracks?.()[0];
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

  const handleFlipCamera = () => {
    setMenuOpen(false);
    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
  };

  const processSelectedFile = (file) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    setDetectedRaw('');
    setForm({
      merchant: '',
      amount: '',
      category: 'Food',
      date: todayStr,
    });
    setSheetOpen(true);

    if (typeof window !== 'undefined' && 'BarcodeDetector' in window) {
      const img = new Image();
      img.onload = async () => {
        try {
          const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
          const codes = await detector.detect(img);
          if (codes && codes.length > 0 && codes[0].rawValue) {
            const parsed = parseQrPayload(codes[0].rawValue);
            if (parsed) {
              setDetectedRaw(parsed.raw);
              setForm((prev) => ({
                ...prev,
                merchant: parsed.merchant,
                amount: parsed.amount || prev.amount,
              }));
              showToastRef.current?.('QR code found in image!', 'success');
            }
          }
        } catch {
          // ignore
        }
      };
      img.src = url;
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    processSelectedFile(file);
  };

  const handleDismissSheet = () => {
    setSheetOpen(false);
    setPreviewUrl('');
    setDetectedRaw('');
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (nativeCamInputRef.current) nativeCamInputRef.current.value = '';
  };

  const handleSave = (e) => {
    e.preventDefault();
    const merchantCheck = validateRequiredText(form.merchant, 'Merchant');
    if (!merchantCheck.valid) {
      showToastRef.current?.(merchantCheck.error, 'error');
      return;
    }
    const cleanedAmount = String(form.amount || '').replace(/[₹,\s]/g, '');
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
    <div className="gscan-root" role="dialog" aria-label="QR and receipt camera scanner">
      {/* Live Camera Feed */}
      <video
        ref={videoRef}
        className={`gscan-video ${facingMode === 'user' ? 'is-mirrored' : ''}`}
        autoPlay
        playsInline
        muted
      />

      {!cameraReady && <div className="gscan-video-fallback" aria-hidden="true" />}
      <div className="gscan-mask-layer" aria-hidden="true" />

      {/* Top Floating Bar */}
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
            {torchOn ? (
              <FlashlightOff size={20} strokeWidth={2.1} />
            ) : (
              <Flashlight size={20} strokeWidth={2.1} />
            )}
          </button>

          <button
            type="button"
            className="gscan-icon-btn"
            onClick={() => {
              setPreviewUrl('');
              setDetectedRaw('');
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
                  <button type="button" onClick={handleFlipCamera}>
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

      {/* Center Viewfinder Cutout */}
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

        {/* Hidden native device camera capture fallback (works in sandboxed iframes on mobile) */}
        <input
          ref={nativeCamInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileChange}
          style={{ display: 'none' }}
        />

        {/* Hidden gallery picker */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          style={{ display: 'none' }}
        />

        <button
          type="button"
          className="gscan-gallery-pill"
          onClick={() => fileInputRef.current?.click()}
        >
          <ImageIcon size={18} strokeWidth={2.1} />
          <span>Upload from gallery</span>
        </button>
      </div>

      {/* Bottom Dark Rounded Sheet */}
      <button
        type="button"
        className="gscan-bottom-sheet"
        onClick={() => setSheetOpen(true)}
      >
        <span className="gscan-handle" aria-hidden="true" />
        <span className="gscan-sheet-title">Scan any QR code to pay</span>
        <span className="gscan-sheet-sub">Google Pay • PhonePe • PayTM • UPI</span>
      </button>

      {/* Expense Entry Bottom Sheet */}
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
                  <h2>{detectedRaw ? 'QR Code Detected' : 'Log Scanned Expense'}</h2>
                  <p>
                    {detectedRaw
                      ? 'Confirm details to save this payment.'
                      : 'Enter merchant and amount from your receipt or QR.'}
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

              {previewUrl && (
                <div className="gscan-preview-strip">
                  <img src={previewUrl} alt="Selected receipt or QR" />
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

              <button type="submit" className="gscan-save-btn">
                Save Expense
              </button>
            </motion.form>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
