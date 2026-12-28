import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Brain,
  CheckCircle2,
  History,
  RefreshCw,
  TrendingUp,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import {
  InventoryItem,
  SKUForecastResponse,
  StockAdjustmentPayload,
  StockTransaction,
  WasteRiskAlertResponse,
} from '../types';

interface ItemDetailsModalProps {
  item: InventoryItem;
  onClose: () => void;
  onItemUpdated: (updatedItem: InventoryItem) => void;
}

export const ItemDetailsModal: React.FC<ItemDetailsModalProps> = ({
  item: initialItem,
  onClose,
  onItemUpdated,
}) => {
  const [item, setItem] = useState<InventoryItem>(initialItem);
  const [transactions, setTransactions] = useState<StockTransaction[]>([]);
  const [loadingTransactions, setLoadingTransactions] = useState<boolean>(true);

  // AI & Waste Risk state
  const [forecast, setForecast] = useState<SKUForecastResponse | null>(null);
  const [wasteRisk, setWasteRisk] = useState<WasteRiskAlertResponse | null>(null);
  const [loadingAi, setLoadingAi] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Adjustment Form States
  const [quantityDelta, setQuantityDelta] = useState<string>('5.0');
  const [adjustmentType, setAdjustmentType] = useState<string>('RESTOCK');
  const [reason, setReason] = useState<string>('Stock verification delivery');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [adjustError, setAdjustError] = useState<string | null>(null);
  const [adjustSuccess, setAdjustSuccess] = useState<string | null>(null);

  // Close modal on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, isSubmitting]);

  const loadTransactions = async () => {
    setLoadingTransactions(true);
    try {
      const txs = await api.getItemTransactions(item.id);
      setTransactions(txs);
    } catch {
      // Failed to load transactions
    } finally {
      setLoadingTransactions(false);
    }
  };

  const loadAiDiagnostics = async () => {
    setLoadingAi(true);
    setAiError(null);
    try {
      const skuVal = item.sku || item.name;
      const [forecastRes, riskRes] = await Promise.all([
        api.getSkuForecast(skuVal, 7).catch(() => null),
        api.evaluateWasteRisk({
          item_id: item.id,
          sku: item.sku,
          product_name: item.name,
          current_stock: Number(item.current_quantity),
          days_to_expiry: Math.max(0, item.days_to_expiry),
          unit_cost: Number(item.cost_per_unit),
          unit: item.unit,
        }).catch(() => null),
      ]);
      setForecast(forecastRes);
      setWasteRisk(riskRes);
    } catch (err: any) {
      setAiError(err.message || 'AI diagnostics currently unavailable');
    } finally {
      setLoadingAi(false);
    }
  };

  useEffect(() => {
    loadTransactions();
    loadAiDiagnostics();
  }, [item.id]);

  const handleStockAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdjustError(null);
    setAdjustSuccess(null);

    const delta = parseFloat(quantityDelta);
    if (isNaN(delta) || delta === 0) {
      setAdjustError('Quantity delta must be non-zero');
      return;
    }

    setIsSubmitting(true);
    // Generate UUIDv4 idempotency key
    const idempotencyKey = `idemp_modal_${crypto.randomUUID()}`;

    try {
      const payload: StockAdjustmentPayload = {
        quantity_delta: delta,
        adjustment_type: adjustmentType,
        reason: reason.trim(),
        reference_type: 'MANUAL_MODAL_ADJUST',
        reference_id: idempotencyKey,
        idempotency_key: idempotencyKey,
      };

      const result = await api.adjustStock(item.id, payload);
      setItem(result.item);
      onItemUpdated(result.item);
      setAdjustSuccess(`Adjusted stock by ${delta > 0 ? '+' : ''}${delta} ${item.unit}. New balance: ${result.item.current_quantity}`);
      setQuantityDelta('1.0');
      loadTransactions();
    } catch (err: any) {
      setAdjustError(err.message || 'Stock adjustment failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getRiskChipClass = (tier?: string) => {
    if (tier === 'CRITICAL') return 'chip chip-red';
    if (tier === 'HIGH') return 'chip chip-orange';
    if (tier === 'MEDIUM') return 'chip chip-amber';
    return 'chip chip-green';
  };

  return (
    <div
      className="modal-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div
        className="modal-content"
        style={{ maxWidth: '780px' }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="item-details-title"
      >
        {/* Modal Header */}
        <div className="modal-header" style={{ alignItems: 'flex-start' }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
              <h3 id="item-details-title" className="modal-title">
                {item.name}
              </h3>
              <span className={`chip ${item.days_to_expiry <= 2 ? 'chip-red' : 'chip-green'}`}>
                {item.status}
              </span>
            </div>
            <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', marginTop: 4 }}>
              Category: {item.category?.name || 'Uncategorized'} • Storage: {item.storage_requirement.replace(/_/g, ' ')}
            </p>
          </div>
          <button
            type="button"
            className="icon-btn icon-btn-sm"
            onClick={onClose}
            aria-label="Close item details"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body" style={{ gap: 'var(--space-4)' }}>
          {/* Item KPI / Metadata Pills Grid */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
              gap: 'var(--space-3)',
            }}
          >
            <div
              style={{
                background: 'var(--card-bg-strong)',
                border: '1px solid var(--card-border)',
                borderRadius: 'var(--radius-sm)',
                padding: 'var(--space-3)',
              }}
            >
              <span className="form-label" style={{ marginBottom: 4 }}>Current Stock</span>
              <div className="font-heading text-mono" style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--primary-text)' }}>
                {item.current_quantity}{' '}
                <span style={{ fontSize: '0.8rem', fontWeight: 500, color: 'var(--text-secondary)' }}>{item.unit}</span>
              </div>
            </div>

            <div
              style={{
                background: 'var(--card-bg-strong)',
                border: '1px solid var(--card-border)',
                borderRadius: 'var(--radius-sm)',
                padding: 'var(--space-3)',
              }}
            >
              <span className="form-label" style={{ marginBottom: 4 }}>SKU / Barcode</span>
              <div className="text-mono" style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-heading)' }}>
                {item.sku || 'N/A'}
              </div>
              <div className="text-mono" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                {item.barcode || 'No barcode'}
              </div>
            </div>

            <div
              style={{
                background: 'var(--card-bg-strong)',
                border: '1px solid var(--card-border)',
                borderRadius: 'var(--radius-sm)',
                padding: 'var(--space-3)',
              }}
            >
              <span className="form-label" style={{ marginBottom: 4 }}>Expiry Horizon</span>
              <div
                className="text-mono"
                style={{
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  color: item.days_to_expiry <= 2 ? 'var(--danger)' : 'var(--text-heading)',
                }}
              >
                {item.expiry_date}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                {item.days_to_expiry.toFixed(1)} days remaining
              </div>
            </div>

            <div
              style={{
                background: 'var(--card-bg-strong)',
                border: '1px solid var(--card-border)',
                borderRadius: 'var(--radius-sm)',
                padding: 'var(--space-3)',
              }}
            >
              <span className="form-label" style={{ marginBottom: 4 }}>Storage Location</span>
              <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-heading)' }}>
                {item.storage_location || 'General'}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Batch: {item.batch_number || 'None'}
              </div>
            </div>
          </div>

          {/* AI Demand Forecast & Waste-Risk Intelligence Panel */}
          <div
            style={{
              background: 'rgba(237, 233, 254, 0.42)',
              border: '1px solid var(--purple-border)',
              borderRadius: 'var(--radius-card)',
              padding: 'var(--space-4)',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 'var(--space-2)',
                marginBottom: 'var(--space-3)',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                <span className="icon-square icon-square-sm icon-purple" aria-hidden="true">
                  <Brain size={16} />
                </span>
                <h4 className="card-title" style={{ fontSize: '0.92rem' }}>
                  AI Demand Forecasting &amp; Waste Risk Intelligence
                </h4>
              </div>
              {loadingAi && (
                <span className="chip chip-purple">
                  <RefreshCw size={12} className="spin" />
                  Analyzing ML inference...
                </span>
              )}
            </div>

            {aiError ? (
              <div className="banner banner-danger" role="alert">
                <AlertCircle size={16} style={{ flexShrink: 0 }} />
                <span>{aiError}</span>
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                  gap: 'var(--space-3)',
                }}
              >
                {/* 7-Day Demand Forecast */}
                <div
                  style={{
                    background: 'rgba(255, 255, 255, 0.78)',
                    border: '1px solid var(--card-border)',
                    borderRadius: 'var(--radius-sm)',
                    padding: 'var(--space-3)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <span className="form-label" style={{ color: 'var(--purple)' }}>Predicted 7-Day Demand</span>
                    <TrendingUp size={15} color="var(--purple)" aria-hidden="true" />
                  </div>
                  <div className="font-heading text-mono" style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-heading)' }}>
                    {forecast ? `${forecast.predicted_7d_demand.toFixed(1)} ${forecast.unit}` : 'Analyzing...'}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 4 }}>
                    Model: {forecast?.model_name || 'Champion RF/Ridge Regressor'}
                  </div>
                </div>

                {/* Waste-Risk Tier */}
                <div
                  style={{
                    background: 'rgba(255, 255, 255, 0.78)',
                    border: '1px solid var(--card-border)',
                    borderRadius: 'var(--radius-sm)',
                    padding: 'var(--space-3)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <span className="form-label" style={{ color: 'var(--purple)' }}>Waste Risk Assessment</span>
                    <AlertTriangle
                      size={15}
                      color={wasteRisk?.risk_tier === 'CRITICAL' ? 'var(--danger-solid)' : 'var(--warning-solid)'}
                      aria-hidden="true"
                    />
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span className={getRiskChipClass(wasteRisk?.risk_tier)}>
                      {wasteRisk?.risk_tier || 'EVALUATING'}
                    </span>
                    {wasteRisk && (
                      <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                        {wasteRisk.expected_surplus.toFixed(1)} {wasteRisk.unit} expected surplus
                      </span>
                    )}
                  </div>
                  <div className="text-mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 6 }}>
                    Value at Risk: ${wasteRisk ? wasteRisk.value_at_risk.toFixed(2) : '0.00'}
                  </div>
                </div>

                {/* Recommended Action */}
                <div
                  style={{
                    background: 'rgba(255, 255, 255, 0.78)',
                    border: '1px solid var(--card-border)',
                    borderRadius: 'var(--radius-sm)',
                    padding: 'var(--space-3)',
                    gridColumn: '1 / -1',
                  }}
                >
                  <span className="form-label" style={{ color: 'var(--purple)' }}>Actionable Recommendation</span>
                  <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-heading)', marginTop: 4 }}>
                    {wasteRisk?.recommended_action
                      ? wasteRisk.recommended_action.replace(/_/g, ' ')
                      : 'Maintain regular FIFO stock monitoring'}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Stock Adjustment Section */}
          <div
            style={{
              background: 'var(--card-bg-strong)',
              border: '1px solid var(--card-border)',
              borderRadius: 'var(--radius-card)',
              padding: 'var(--space-4)',
            }}
          >
            <h4 className="card-title" style={{ fontSize: '0.92rem', marginBottom: 'var(--space-3)' }}>
              Adjust Physical Stock (Immutable Ledger)
            </h4>

            {adjustError && (
              <div className="banner banner-danger" role="alert" style={{ marginBottom: 'var(--space-3)' }}>
                <AlertCircle size={16} style={{ flexShrink: 0 }} />
                <span>{adjustError}</span>
              </div>
            )}

            {adjustSuccess && (
              <div className="banner banner-success" role="status" style={{ marginBottom: 'var(--space-3)' }}>
                <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
                <span>{adjustSuccess}</span>
              </div>
            )}

            <form
              onSubmit={handleStockAdjustment}
              style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}
            >
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                  gap: 'var(--space-3)',
                }}
              >
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label htmlFor="adjust-action" className="form-label">Action</label>
                  <select
                    id="adjust-action"
                    value={adjustmentType}
                    onChange={(e) => setAdjustmentType(e.target.value)}
                    className="form-select"
                  >
                    <option value="RESTOCK">Restock (+)</option>
                    <option value="POS_SALE">Point of Sale (-)</option>
                    <option value="MANUAL_ADJUSTMENT">Manual (+/-)</option>
                    <option value="SPOILAGE_DISCARD">Spoilage / Expired (-)</option>
                    <option value="DONATION_HOLD">Donation Hold (-)</option>
                  </select>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label htmlFor="adjust-delta" className="form-label">Delta ({item.unit})</label>
                  <input
                    id="adjust-delta"
                    type="number"
                    step="0.01"
                    required
                    value={quantityDelta}
                    onChange={(e) => setQuantityDelta(e.target.value)}
                    className="form-input"
                  />
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  gap: 'var(--space-3)',
                  alignItems: 'flex-end',
                  flexWrap: 'wrap',
                }}
              >
                <div className="form-group" style={{ marginBottom: 0, flex: '1 1 240px', minWidth: 0 }}>
                  <label htmlFor="adjust-reason" className="form-label">Audit Reason</label>
                  <input
                    id="adjust-reason"
                    type="text"
                    required
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    className="form-input"
                  />
                </div>

                <button type="submit" disabled={isSubmitting} className="btn btn-primary">
                  {isSubmitting ? (
                    <>
                      <RefreshCw size={15} className="spin" />
                      Adjusting...
                    </>
                  ) : (
                    'Commit Adjustment'
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Transaction History Ledger */}
          <div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 'var(--space-2)',
                marginBottom: 'var(--space-2)',
                flexWrap: 'wrap',
              }}
            >
              <h4 className="card-title" style={{ fontSize: '0.92rem' }}>
                <History size={16} aria-hidden="true" />
                Double-Entry Transaction History ({transactions.length})
              </h4>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={loadTransactions}
                disabled={loadingTransactions}
                aria-label="Refresh transaction history"
              >
                <RefreshCw size={13} className={loadingTransactions ? 'spin' : undefined} />
                Refresh History
              </button>
            </div>

            <div
              className="table-scroll"
              style={{
                maxHeight: '240px',
                overflowY: 'auto',
                background: 'rgba(255, 255, 255, 0.56)',
                border: '1px solid var(--card-border)',
                borderRadius: 'var(--radius-sm)',
              }}
            >
              {loadingTransactions ? (
                <div style={{ padding: 'var(--space-4)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="skeleton skeleton-line" />
                  <div className="skeleton skeleton-line" style={{ width: '88%' }} />
                  <div className="skeleton skeleton-line" style={{ width: '76%' }} />
                </div>
              ) : transactions.length === 0 ? (
                <div className="empty-state" style={{ padding: 'var(--space-6) var(--space-4)' }}>
                  <p className="empty-state-title" style={{ fontSize: '0.9rem' }}>No transactions yet</p>
                  <p className="empty-state-desc">
                    No ledger entries have been recorded for this inventory item.
                  </p>
                </div>
              ) : (
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Timestamp</th>
                      <th>Type</th>
                      <th>Delta</th>
                      <th>Balance</th>
                      <th>Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.map((tx) => (
                      <tr key={tx.id}>
                        <td className="text-mono" style={{ fontSize: '0.74rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                          {new Date(tx.created_at).toLocaleString()}
                        </td>
                        <td>
                          <span className="chip chip-blue" style={{ fontSize: '0.68rem' }}>
                            {tx.transaction_type}
                          </span>
                        </td>
                        <td
                          className="text-mono"
                          style={{
                            fontWeight: 700,
                            fontSize: '0.8125rem',
                            color: tx.quantity_change >= 0 ? 'var(--success)' : 'var(--danger)',
                          }}
                        >
                          {tx.quantity_change > 0 ? `+${tx.quantity_change}` : tx.quantity_change}
                        </td>
                        <td className="text-mono" style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                          {tx.quantity_before} → <strong>{tx.quantity_after}</strong>
                        </td>
                        <td style={{ fontSize: '0.76rem', color: 'var(--text-primary)' }}>
                          {tx.reason || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
