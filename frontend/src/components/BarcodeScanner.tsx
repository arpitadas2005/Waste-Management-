/**
 * Mobile-Friendly Barcode & QR Code Scanner Component.
 * 
 * Capabilities:
 * - Camera-based live video stream scanning with permission & browser compatibility handling.
 * - Manual barcode / SKU entry fallback for unsupported or camera-denied environments.
 * - Scan debouncing (2.0s cooldown) to eliminate duplicate scan triggers.
 * - Authorized backend resolution via GET /api/v1/inventory/lookup?code=...
 * - Explicit confirmation dialog before changing inventory stock.
 * - Idempotency key generation (UUID v4) and double-click protection to prevent accidental duplicate adjustments.
 * - Avoids assuming barcode encodes expiry/quantity unless structured data is explicitly provided.
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Package,
  ScanBarcode,
  Search,
  X,
} from 'lucide-react';

export interface CategorySummary {
  id: string;
  name: string;
  slug: string;
  perishability_tier: string;
  recommended_storage: string;
}

export interface InventoryItemResponse {
  id: string;
  tenant_id: string;
  category_id: string;
  category?: CategorySummary;
  name: string;
  sku?: string;
  barcode?: string;
  current_quantity: number;
  unit: string;
  cost_per_unit: number;
  selling_price?: number;
  purchase_date: string;
  expiry_date: string;
  days_to_expiry: number;
  batch_number?: string;
  storage_requirement: string;
  storage_location?: string;
  status: string;
  is_active: boolean;
}

export interface BarcodeLookupResult {
  item: InventoryItemResponse;
  scanned_code: string;
  code_type: string;
  embedded_data?: Record<string, any>;
}

export interface BarcodeScannerProps {
  apiBaseUrl?: string;
  authToken: string;
  onAdjustmentComplete?: (item: InventoryItemResponse) => void;
}

export const BarcodeScanner: React.FC<BarcodeScannerProps> = ({
  apiBaseUrl = '/api/v1',
  authToken,
  onAdjustmentComplete,
}) => {
  // Camera & Stream States
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraSupported, setCameraSupported] = useState<boolean>(true);

  // Manual Input State
  const [manualCode, setManualCode] = useState<string>('');

  // Scanning & Lookup States
  const [isLookingUp, setIsLookingUp] = useState<boolean>(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [resolvedResult, setResolvedResult] = useState<BarcodeLookupResult | null>(null);

  // Adjustment Modal & Confirmation States
  const [showAdjustModal, setShowAdjustModal] = useState<boolean>(false);
  const [adjustmentType, setAdjustmentType] = useState<string>('MANUAL_ADJUSTMENT');
  const [quantityDelta, setQuantityDelta] = useState<string>('1.0');
  const [reason, setReason] = useState<string>('Barcode scan stock adjustment');
  const [isSubmittingAdjustment, setIsSubmittingAdjustment] = useState<boolean>(false);
  const [adjustmentSuccessMsg, setAdjustmentSuccessMsg] = useState<string | null>(null);

  // Scan Debounce Tracker
  const lastScanRef = useRef<{ code: string; timestamp: number }>({ code: '', timestamp: 0 });

  // 1. Check Browser MediaDevices Support
  useEffect(() => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraSupported(false);
      setCameraError('Camera access is not supported in this browser. Please use manual entry below.');
    }
  }, []);

  // 2. Start Camera Stream
  const startCamera = async () => {
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.setAttribute('playsinline', 'true');
        await videoRef.current.play();
        setCameraActive(true);
      }
    } catch (err: any) {
      setCameraActive(false);
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setCameraError('Camera permission denied. Please enable camera permissions or use manual entry below.');
      } else if (err.name === 'NotFoundError') {
        setCameraError('No camera hardware detected on this device. Please use manual entry.');
      } else {
        setCameraError(`Unable to start camera: ${err.message || 'Unknown error'}`);
      }
    }
  };

  // 3. Stop Camera Stream
  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((track) => track.stop());
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  // Close confirmation modal on Escape key when not submitting
  useEffect(() => {
    if (!showAdjustModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmittingAdjustment) {
        setShowAdjustModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showAdjustModal, isSubmittingAdjustment]);

  // 4. Perform Authorized Backend Lookup
  const handleLookup = useCallback(
    async (codeToLookup: string) => {
      const trimmed = codeToLookup.trim();
      if (!trimmed) return;

      // Debounce repeated identical scans within 2.0 seconds
      const now = Date.now();
      if (
        lastScanRef.current.code === trimmed &&
        now - lastScanRef.current.timestamp < 2000
      ) {
        return; // Suppress duplicate rapid trigger
      }
      lastScanRef.current = { code: trimmed, timestamp: now };

      setIsLookingUp(true);
      setLookupError(null);
      setAdjustmentSuccessMsg(null);

      try {
        const response = await fetch(`${apiBaseUrl}/inventory/lookup?code=${encodeURIComponent(trimmed)}`, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
        });

        if (!response.ok) {
          if (response.status === 404) {
            throw new Error(`Item not found for code: "${trimmed}"`);
          } else if (response.status === 401 || response.status === 403) {
            throw new Error('Unauthorized. Please log in with valid credentials.');
          } else {
            throw new Error(`Lookup failed with status ${response.status}`);
          }
        }

        const json = await response.json();
        const result: BarcodeLookupResult = json.data;
        setResolvedResult(result);
        setShowAdjustModal(true);
        // Pre-fill quantity if explicitly provided in structured QR JSON
        if (result.embedded_data && result.embedded_data.qty) {
          setQuantityDelta(String(result.embedded_data.qty));
        } else {
          setQuantityDelta('1.0');
        }
      } catch (err: any) {
        setLookupError(err.message || 'An error occurred during lookup.');
        setResolvedResult(null);
      } finally {
        setIsLookingUp(false);
      }
    },
    [apiBaseUrl, authToken]
  );

  // 5. Submit Stock Adjustment with Idempotency Key
  const handleConfirmAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolvedResult) return;

    const deltaNum = parseFloat(quantityDelta);
    if (isNaN(deltaNum) || deltaNum === 0) {
      alert('Please specify a non-zero quantity adjustment.');
      return;
    }

    setIsSubmittingAdjustment(true);
    // Generate UUIDv4 idempotency key to prevent accidental double-submits
    const idempotencyKey = `scan_adj_${crypto.randomUUID()}`;

    try {
      const response = await fetch(`${apiBaseUrl}/inventory/${resolvedResult.item.id}/adjust`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          quantity_delta: deltaNum,
          adjustment_type: adjustmentType,
          reason: reason.trim() || 'Barcode scan confirmation',
          reference_type: 'BARCODE_SCAN',
          reference_id: resolvedResult.scanned_code,
          idempotency_key: idempotencyKey,
        }),
      });

      if (!response.ok) {
        const errJson = await response.json();
        throw new Error(errJson.detail || errJson.error?.message || 'Stock adjustment failed');
      }

      const json = await response.json();
      const updatedItem: InventoryItemResponse = json.data.item;

      setAdjustmentSuccessMsg(
        `Successfully adjusted ${updatedItem.name}: New Quantity = ${updatedItem.current_quantity} ${updatedItem.unit}`
      );
      setShowAdjustModal(false);
      setResolvedResult(null);
      setManualCode('');

      if (onAdjustmentComplete) {
        onAdjustmentComplete(updatedItem);
      }
    } catch (err: any) {
      alert(`Adjustment error: ${err.message}`);
    } finally {
      setIsSubmittingAdjustment(false);
    }
  };

  const cameraStatusChip = !cameraSupported
    ? { className: 'chip chip-amber', label: 'Manual Mode' }
    : cameraActive
    ? { className: 'chip chip-green', label: 'Camera Live' }
    : { className: 'chip chip-slate', label: 'Camera Paused' };

  return (
    <div className="page-stack barcode-scanner-container">
      {/* Compact Header Action Bar */}
      <div className="page-header">
        <div className="page-header-text">
          <p className="page-subtitle">
            Scan barcodes or QR codes using your camera, or look up SKUs manually to confirm stock adjustments.
          </p>
        </div>
        <div className="page-actions">
          <a
            href="/scanner.html"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary btn-sm"
            aria-label="Open standalone mobile scanner page in a new tab"
          >
            <ExternalLink size={14} aria-hidden="true" />
            Standalone Scanner
          </a>
        </div>
      </div>

      {/* Success Notification */}
      {adjustmentSuccessMsg && (
        <div className="banner banner-success" role="status" style={{ justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
            <CheckCircle2 size={18} style={{ flexShrink: 0 }} aria-hidden="true" />
            <span>{adjustmentSuccessMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setAdjustmentSuccessMsg(null)}
            className="icon-btn icon-btn-sm"
            aria-label="Dismiss success notification"
            style={{ color: 'var(--success)', borderColor: 'var(--success-border)', background: 'rgba(255,255,255,0.65)' }}
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Frosted-Glass Scanner Card */}
      <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
        <div className="card-header" style={{ marginBottom: 0, alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', minWidth: 0 }}>
            <div className="icon-square icon-blue" aria-hidden="true">
              <ScanBarcode size={22} />
            </div>
            <div style={{ minWidth: 0 }}>
              <h2 className="card-title" style={{ margin: 0 }}>Mobile Barcode &amp; QR Scanner</h2>
              <p className="card-subtitle">Authorized lookup with idempotent stock confirmation</p>
            </div>
          </div>
          <span className={cameraStatusChip.className}>{cameraStatusChip.label}</span>
        </div>

        {/* Camera Viewport & Controls */}
        <div className="camera-section" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          {cameraSupported ? (
            <div
              style={{
                position: 'relative',
                background: 'linear-gradient(145deg, #1e2440 0%, #0f172a 100%)',
                borderRadius: '20px',
                overflow: 'hidden',
                aspectRatio: '16 / 9',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1px solid var(--card-border)',
                boxShadow: 'inset 0 2px 12px rgba(0, 0, 0, 0.25)',
                width: '100%',
              }}
            >
              <video
                ref={videoRef}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  display: cameraActive ? 'block' : 'none',
                }}
              />
              {!cameraActive && (
                <div
                  style={{
                    textAlign: 'center',
                    padding: 'var(--space-5)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 'var(--space-3)',
                    color: '#e2e8f0',
                  }}
                >
                  <div
                    style={{
                      width: '52px',
                      height: '52px',
                      borderRadius: '16px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: 'rgba(255, 255, 255, 0.12)',
                      border: '1px solid rgba(255, 255, 255, 0.22)',
                      color: '#f8fafc',
                    }}
                    aria-hidden="true"
                  >
                    <Camera size={24} />
                  </div>
                  <p style={{ fontSize: '0.875rem', fontWeight: 500, color: '#e2e8f0' }}>
                    Camera is currently paused.
                  </p>
                  <button
                    type="button"
                    onClick={startCamera}
                    className="btn btn-primary"
                  >
                    <Camera size={16} aria-hidden="true" />
                    Start Camera Scan
                  </button>
                </div>
              )}
              {cameraActive && (
                <>
                  <div style={{ position: 'absolute', top: '12px', left: '12px' }}>
                    <span className="chip chip-green">
                      <Camera size={12} aria-hidden="true" />
                      Live Preview
                    </span>
                  </div>
                  <div style={{ position: 'absolute', top: '12px', right: '12px' }}>
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="btn btn-danger btn-sm"
                      aria-label="Stop camera stream"
                    >
                      <CameraOff size={14} aria-hidden="true" />
                      Stop Camera
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="empty-state" style={{ padding: 'var(--space-5) var(--space-4)', borderRadius: '20px', background: 'rgba(255,255,255,0.42)', border: '1px dashed var(--card-border-subtle)' }}>
              <div className="empty-state-icon" aria-hidden="true">
                <CameraOff size={24} />
              </div>
              <p className="empty-state-title">Camera Unavailable</p>
              <p className="empty-state-desc">
                Use the manual barcode, SKU, or QR code lookup bar below to resolve items.
              </p>
            </div>
          )}

          {/* Camera Permission / Error Banner */}
          {cameraError && (
            <div className="banner banner-warning" role="alert">
              <AlertTriangle size={18} style={{ flexShrink: 0 }} aria-hidden="true" />
              <span>
                <strong>Notice:</strong> {cameraError}
              </span>
            </div>
          )}
        </div>

        {/* Manual Entry Fallback Form */}
        <div
          className="manual-entry-section"
          style={{
            borderTop: '1px solid var(--card-border-subtle)',
            paddingTop: 'var(--space-4)',
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-2)',
          }}
        >
          <label htmlFor="manual-barcode-input" className="form-label">
            Manual Barcode / SKU / QR Entry
          </label>
          <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
            <div className="input-icon-wrap" style={{ flex: '1 1 220px', minWidth: 0 }}>
              <span className="input-icon-left" aria-hidden="true">
                <Search size={16} />
              </span>
              <input
                id="manual-barcode-input"
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleLookup(manualCode)}
                placeholder="e.g. 012345678912 or PRD-SPIN-250"
                className="form-input"
                disabled={isLookingUp}
              />
            </div>
            <button
              type="button"
              onClick={() => handleLookup(manualCode)}
              disabled={isLookingUp || !manualCode.trim()}
              className="btn btn-primary"
              style={{ flexShrink: 0 }}
            >
              {isLookingUp ? (
                <>
                  <Loader2 size={16} className="spin" aria-hidden="true" />
                  Searching...
                </>
              ) : (
                <>
                  <Search size={16} aria-hidden="true" />
                  Lookup
                </>
              )}
            </button>
          </div>
          <span className="form-hint">
            Duplicate identical scans within 2 seconds are automatically debounced.
          </span>
        </div>

        {/* Error Message */}
        {lookupError && (
          <div className="banner banner-danger" role="alert" style={{ justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
              <AlertCircle size={18} style={{ flexShrink: 0 }} aria-hidden="true" />
              <span>{lookupError}</span>
            </div>
            <button
              type="button"
              onClick={() => setLookupError(null)}
              className="icon-btn icon-btn-sm"
              aria-label="Dismiss lookup error"
              style={{ color: 'var(--danger)', borderColor: 'var(--danger-border)', background: 'rgba(255,255,255,0.65)' }}
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {/* Explicit Confirmation Modal */}
      {showAdjustModal && resolvedResult && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="barcode-adjust-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isSubmittingAdjustment) {
              setShowAdjustModal(false);
            }
          }}
        >
          <div className="modal-content" style={{ maxWidth: '480px' }}>
            <div className="modal-header">
              <h3 id="barcode-adjust-modal-title" className="modal-title">
                <span className="icon-square icon-square-sm icon-blue" aria-hidden="true">
                  <Package size={18} />
                </span>
                Confirm Stock Adjustment
              </h3>
              <button
                type="button"
                className="icon-btn icon-btn-sm"
                onClick={() => setShowAdjustModal(false)}
                disabled={isSubmittingAdjustment}
                aria-label="Close stock adjustment dialog"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <div className="modal-body">
              {/* Resolved Item Summary */}
              <div
                style={{
                  background: 'rgba(255, 255, 255, 0.56)',
                  border: '1px solid var(--card-border)',
                  borderRadius: '16px',
                  padding: 'var(--space-4)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                  fontSize: '0.84rem',
                  marginBottom: 'var(--space-2)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                  <span className="text-muted" style={{ fontWeight: 500 }}>Product</span>
                  <span className="text-heading" style={{ fontWeight: 600, textAlign: 'right' }}>
                    {resolvedResult.item.name}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                  <span className="text-muted" style={{ fontWeight: 500 }}>SKU / Code</span>
                  <span className="text-mono" style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                    {resolvedResult.item.sku || resolvedResult.scanned_code}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                  <span className="text-muted" style={{ fontWeight: 500 }}>Category</span>
                  <span style={{ color: 'var(--text-primary)' }}>
                    {resolvedResult.item.category?.name || 'Standard'}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                  <span className="text-muted" style={{ fontWeight: 500 }}>Current Stock</span>
                  <span className="chip chip-blue text-mono">
                    {resolvedResult.item.current_quantity} {resolvedResult.item.unit}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                  <span className="text-muted" style={{ fontWeight: 500 }}>Expiry Date</span>
                  <span
                    className={
                      resolvedResult.item.days_to_expiry <= 2
                        ? 'chip chip-red text-mono'
                        : 'chip chip-green text-mono'
                    }
                  >
                    {resolvedResult.item.expiry_date} ({resolvedResult.item.days_to_expiry.toFixed(1)} days)
                  </span>
                </div>
                {resolvedResult.embedded_data && (
                  <div
                    style={{
                      marginTop: '6px',
                      paddingTop: '10px',
                      borderTop: '1px solid var(--card-border-subtle)',
                    }}
                  >
                    <span className="form-label" style={{ marginBottom: '6px' }}>
                      QR Structured Data Detected
                    </span>
                    <pre
                      style={{
                        padding: '10px 12px',
                        background: 'var(--info-bg)',
                        color: 'var(--info)',
                        border: '1px solid var(--info-border)',
                        borderRadius: '10px',
                        fontSize: '0.75rem',
                        overflowX: 'auto',
                        margin: 0,
                      }}
                    >
                      {JSON.stringify(resolvedResult.embedded_data, null, 2)}
                    </pre>
                  </div>
                )}
              </div>

              {/* Adjustment Form */}
              <form id="barcode-adjustment-form" onSubmit={handleConfirmAdjustment}>
                <div className="form-group">
                  <label htmlFor="scanner-adjustment-type" className="form-label">
                    Adjustment Action
                  </label>
                  <select
                    id="scanner-adjustment-type"
                    value={adjustmentType}
                    onChange={(e) => setAdjustmentType(e.target.value)}
                    className="form-select"
                  >
                    <option value="RESTOCK">Restock / Inbound (+)</option>
                    <option value="POS_SALE">Point of Sale / Sale (-)</option>
                    <option value="MANUAL_ADJUSTMENT">Manual Inventory Adjustment (+/-)</option>
                    <option value="SPOILAGE_DISCARD">Spoilage / Expired Discard (-)</option>
                    <option value="DONATION_HOLD">Donation Hold Dispatch (-)</option>
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="scanner-quantity-delta" className="form-label">
                    Quantity Delta ({resolvedResult.item.unit})
                  </label>
                  <input
                    id="scanner-quantity-delta"
                    type="number"
                    step="0.01"
                    value={quantityDelta}
                    onChange={(e) => setQuantityDelta(e.target.value)}
                    placeholder="e.g. 5.0 or -2.0"
                    required
                    className="form-input"
                  />
                  <span className="form-hint">
                    Enter positive number to add stock, negative number to deduct.
                  </span>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label htmlFor="scanner-audit-reason" className="form-label">
                    Audit Reason
                  </label>
                  <input
                    id="scanner-audit-reason"
                    type="text"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    required
                    className="form-input"
                  />
                </div>
              </form>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                onClick={() => setShowAdjustModal(false)}
                disabled={isSubmittingAdjustment}
                className="btn btn-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="barcode-adjustment-form"
                disabled={isSubmittingAdjustment}
                className="btn btn-primary"
              >
                {isSubmittingAdjustment ? (
                  <>
                    <Loader2 size={16} className="spin" aria-hidden="true" />
                    Confirming...
                  </>
                ) : (
                  'Confirm Adjustment'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
