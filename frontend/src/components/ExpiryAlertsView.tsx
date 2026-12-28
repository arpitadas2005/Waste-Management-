import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Info,
  List,
  RefreshCw,
  Save,
  Server,
  ShieldAlert,
  Table2,
  X,
  XCircle,
} from 'lucide-react';
import { api } from '../services/api';
import {
  ExpiryAlertHistory,
  ExpiryAlertItemSummary,
  ExpiryEvaluationResponse,
  TenantAlertConfig,
} from '../types';

const PAGE_SIZE = 10;

const FILTER_OPTIONS = [
  { value: 'ALL_AT_RISK', label: 'All At-Risk' },
  { value: 'CRITICAL', label: 'Critical (≤24h)' },
  { value: 'WARNING', label: 'Warning (≤3d)' },
  { value: 'NOTICE', label: 'Notice (≤7d)' },
  { value: 'EXPIRED', label: 'Expired' },
];

function formatRelativeTime(timestamp?: string): string {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

function toNum(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function formatExpiryCountdown(daysRemaining: unknown): string {
  const days = toNum(daysRemaining);
  if (days <= 0) return 'Expired';
  if (days < 1) {
    const hours = Math.max(1, Math.round(days * 24));
    return `In ${hours}h`;
  }
  return `In ${days.toFixed(1)}d`;
}

function getAlertChipClass(level: string): string {
  switch (level) {
    case 'CRITICAL':
      return 'chip chip-red';
    case 'WARNING':
      return 'chip chip-amber';
    case 'NOTICE':
      return 'chip chip-blue';
    case 'EXPIRED':
      return 'chip chip-slate';
    default:
      return 'chip chip-green';
  }
}

function getAlertIconStyle(level: string): { box: string; icon: React.ReactNode } {
  switch (level) {
    case 'CRITICAL':
      return { box: 'icon-square icon-red', icon: <ShieldAlert size={18} aria-hidden="true" /> };
    case 'WARNING':
      return { box: 'icon-square icon-orange', icon: <AlertTriangle size={18} aria-hidden="true" /> };
    case 'NOTICE':
      return { box: 'icon-square icon-blue', icon: <Info size={18} aria-hidden="true" /> };
    case 'EXPIRED':
      return { box: 'icon-square icon-slate', icon: <XCircle size={18} aria-hidden="true" /> };
    default:
      return { box: 'icon-square icon-green', icon: <CheckCircle2 size={18} aria-hidden="true" /> };
  }
}

export const ExpiryAlertsView: React.FC = () => {
  const [loading, setLoading] = useState<boolean>(true);
  const [evaluating, setEvaluating] = useState<boolean>(false);
  const [savingConfig, setSavingConfig] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [evaluation, setEvaluation] = useState<ExpiryEvaluationResponse | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('ALL_AT_RISK');
  const [config, setConfig] = useState<TenantAlertConfig | null>(null);
  const [viewMode, setViewMode] = useState<'list' | 'table'>('list');
  const [page, setPage] = useState<number>(1);

  // Form states for config
  const [critHours, setCritHours] = useState<number>(24);
  const [warnDays, setWarnDays] = useState<number>(3);
  const [noticeDays, setNoticeDays] = useState<number>(7);
  const [autoDonate, setAutoDonate] = useState<boolean>(true);

  // Preserved state from existing component
  const [selectedAlertItem, setSelectedAlertItem] = useState<ExpiryAlertItemSummary | null>(null);
  const [ackAction, setAckAction] = useState<string>('MARKED_FOR_DONATION');

  // Keep reference to ExpiryAlertHistory type intact
  void (null as ExpiryAlertHistory | null);
  void config;
  void selectedAlertItem;
  void setSelectedAlertItem;
  void ackAction;
  void setAckAction;

  const loadData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [evalRes, cfgRes] = await Promise.all([
        api.getExpiringInventory(statusFilter),
        api.getAlertConfig(),
      ]);
      setEvaluation(evalRes);
      setConfig(cfgRes);
      setCritHours(cfgRes.critical_threshold_hours);
      setWarnDays(cfgRes.warning_threshold_days);
      setNoticeDays(cfgRes.notice_threshold_days);
      setAutoDonate(cfgRes.auto_flag_for_donation);
      setPage(1);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to load expiry data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [statusFilter]);

  const handleTriggerEvaluation = async () => {
    setEvaluating(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await api.evaluateExpiry(false);
      setEvaluation(res);
      setPage(1);
      setSuccessMsg(
        `Evaluation complete! Evaluated ${res.summary.total_evaluated} lots (${res.summary.critical_count} critical, ${res.summary.expired_count} expired).`
      );
    } catch (err: any) {
      setErrorMsg(err.message || 'Evaluation run failed');
    } finally {
      setEvaluating(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const updated = await api.updateAlertConfig({
        critical_threshold_hours: critHours,
        warning_threshold_days: warnDays,
        notice_threshold_days: noticeDays,
        auto_flag_for_donation: autoDonate,
      });
      setConfig(updated);
      setSuccessMsg('Alert threshold configuration updated successfully!');
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to update alert configuration');
    } finally {
      setSavingConfig(false);
    }
  };

  const items = evaluation?.items ?? [];
  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const pagedItems = items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const summaryTotal = evaluation
    ? Math.max(evaluation.summary.total_evaluated, 1)
    : 1;

  return (
    <div className="page-stack">
      {/* Compact Header & Primary Action */}
      <div className="page-header">
        <div className="page-header-text">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div className="icon-square icon-orange">
              <Bell size={20} aria-hidden="true" />
            </div>
            <div>
              <h2 className="page-title">Expiry Tracking & Waste Horizons</h2>
              <p className="page-subtitle">
                USDA FoodKeeper / FDA Food Code 2022 classification with automated donation guardrails
              </p>
            </div>
          </div>
        </div>

        <div className="page-actions">
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="icon-btn"
            aria-label="Refresh expiry alerts and configuration"
            title="Refresh"
          >
            <RefreshCw size={16} className={loading ? 'spin' : ''} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleTriggerEvaluation}
            disabled={evaluating}
          >
            <RefreshCw className={evaluating ? 'spin' : ''} size={15} aria-hidden="true" />
            {evaluating ? 'Evaluating Items...' : 'Run Expiry Evaluation'}
          </button>
        </div>
      </div>

      {/* Feedback Banners */}
      {errorMsg && (
        <div className="banner banner-danger" role="alert" style={{ justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AlertCircle size={18} aria-hidden="true" />
            <span>
              <strong>Error:</strong> {errorMsg}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="icon-btn icon-btn-sm"
            aria-label="Dismiss error message"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      )}

      {successMsg && (
        <div className="banner banner-success" role="status" style={{ justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <CheckCircle2 size={18} aria-hidden="true" />
            <span>{successMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMsg(null)}
            className="icon-btn icon-btn-sm"
            aria-label="Dismiss success message"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* KPI Summary Cards */}
      {loading && !evaluation ? (
        <div className="grid-cols-4" aria-busy="true" aria-label="Loading expiry summary">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton skeleton-card" />
          ))}
        </div>
      ) : evaluation ? (
        <div className="grid-cols-4">
          <div className="kpi-card">
            <div className="kpi-card-top">
              <div className="icon-square icon-red">
                <ShieldAlert size={20} aria-hidden="true" />
              </div>
              <span className="chip chip-red">≤24h</span>
            </div>
            <div className="kpi-value">{evaluation.summary.critical_count}</div>
            <div className="kpi-label">Critical Risk Lots</div>
            <div className="kpi-meta">
              <span>Immediate dispatch required</span>
            </div>
          </div>

          <div className="kpi-card">
            <div className="kpi-card-top">
              <div className="icon-square icon-orange">
                <AlertTriangle size={20} aria-hidden="true" />
              </div>
              <span className="chip chip-amber">≤3d</span>
            </div>
            <div className="kpi-value">{evaluation.summary.warning_count}</div>
            <div className="kpi-label">Warning Lots</div>
            <div className="kpi-meta">
              <span>Apply 25–50% markdown</span>
            </div>
          </div>

          <div className="kpi-card">
            <div className="kpi-card-top">
              <div className="icon-square icon-blue">
                <Info size={20} aria-hidden="true" />
              </div>
              <span className="chip chip-blue">≤7d</span>
            </div>
            <div className="kpi-value">{evaluation.summary.notice_count}</div>
            <div className="kpi-label">Notice Lots</div>
            <div className="kpi-meta">
              <span>Rotate FIFO stock</span>
            </div>
          </div>

          <div className="kpi-card">
            <div className="kpi-card-top">
              <div className="icon-square icon-slate">
                <XCircle size={20} aria-hidden="true" />
              </div>
              <span className="chip chip-slate">Past</span>
            </div>
            <div className="kpi-value">{evaluation.summary.expired_count}</div>
            <div className="kpi-label">Expired Lots</div>
            <div className="kpi-meta">
              <span style={{ color: 'var(--danger)', fontWeight: 600 }}>Ineligible for donation</span>
            </div>
          </div>
        </div>
      ) : null}

      {/* Filter Pills Bar */}
      <div className="card" style={{ padding: '14px 20px' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div className="filter-pills" role="group" aria-label="Filter expiring lots by severity">
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setStatusFilter(opt.value)}
                aria-pressed={statusFilter === opt.value}
                className={`filter-pill ${statusFilter === opt.value ? 'active' : ''}`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            {evaluation?.evaluated_at && (
              <span className="alert-row-time" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <Clock size={13} aria-hidden="true" />
                Evaluated {formatRelativeTime(evaluation.evaluated_at)}
              </span>
            )}
            <div className="segmented-control" role="group" aria-label="Display mode">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-pressed={viewMode === 'list'}
                className={`segmented-btn ${viewMode === 'list' ? 'active' : ''}`}
              >
                <List size={14} aria-hidden="true" />
                Alerts
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-pressed={viewMode === 'table'}
                className={`segmented-btn ${viewMode === 'table' ? 'active' : ''}`}
              >
                <Table2 size={14} aria-hidden="true" />
                Table
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Responsive 2-Column Layout */}
      <div className="grid-dashboard-shell">
        {/* Left Column: Alert Feed or Borderless Soft-Zebra Table */}
        <div className="dashboard-left-col">
          {viewMode === 'list' ? (
            <div className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">At-Risk Expiry Alerts</h3>
                  <p className="card-subtitle">
                    {items.length} {items.length === 1 ? 'lot' : 'lots'} matching current filter
                  </p>
                </div>
                {totalPages > 1 && (
                  <div className="card-arrow-group">
                    <button
                      type="button"
                      className="card-arrow-btn"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      aria-label="Previous alerts page"
                    >
                      <ChevronLeft size={16} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="card-arrow-btn"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      aria-label="Next alerts page"
                    >
                      <ChevronRight size={16} aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>

              {loading ? (
                <div className="alert-list" aria-busy="true" aria-label="Loading expiry alerts">
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="alert-row">
                      <div className="skeleton skeleton-circle" />
                      <div className="alert-row-content" style={{ gap: '8px' }}>
                        <div className="skeleton skeleton-line" style={{ width: '55%' }} />
                        <div className="skeleton skeleton-line" style={{ width: '80%' }} />
                      </div>
                    </div>
                  ))}
                </div>
              ) : items.length === 0 ? (
                <div className="empty-state">
                  <div className="icon-square icon-square-lg icon-green">
                    <CheckCircle2 size={28} aria-hidden="true" />
                  </div>
                  <h4 className="empty-state-title">No At-Risk Lots in This Horizon</h4>
                  <p className="empty-state-desc">
                    No inventory lots match this risk threshold. All tracked stock is currently fresh!
                  </p>
                </div>
              ) : (
                <>
                  <div className="alert-list">
                    {pagedItems.map((item) => {
                      const styleInfo = getAlertIconStyle(item.alert_level);
                      return (
                        <div key={item.item_id} className="alert-row">
                          <div className={styleInfo.box}>{styleInfo.icon}</div>

                          <div className="alert-row-content">
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                                flexWrap: 'wrap',
                              }}
                            >
                              <span className="alert-row-title">{item.name}</span>
                              <span className={getAlertChipClass(item.alert_level)}>
                                {item.alert_level}
                              </span>
                              {item.donation_eligible ? (
                                <span className="chip chip-green">
                                  <CheckCircle2 size={12} aria-hidden="true" />
                                  Eligible
                                </span>
                              ) : (
                                <span className="chip chip-red">
                                  <XCircle size={12} aria-hidden="true" />
                                  Ineligible
                                </span>
                              )}
                            </div>

                            <div className="alert-row-meta">
                              {item.category_name} ·{' '}
                              <strong>
                                {item.current_quantity} {item.unit}
                              </strong>{' '}
                              · Expires {item.expiry_date}
                            </div>

                            <div className="alert-row-meta" style={{ fontWeight: 500 }}>
                              {item.recommended_action}
                            </div>
                          </div>

                          <div className="alert-row-actions">
                            <span
                              className="alert-row-time"
                              style={{
                                color: toNum(item.days_remaining) <= 1 ? 'var(--danger)' : 'var(--text-muted)',
                                fontWeight: toNum(item.days_remaining) <= 1 ? 600 : 500,
                              }}
                            >
                              {formatExpiryCountdown(item.days_remaining)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {totalPages > 1 && (
                    <div className="pagination" style={{ paddingLeft: 0, paddingRight: 0, marginTop: '12px' }}>
                      <span className="pagination-info">
                        Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, items.length)} of{' '}
                        {items.length} lots
                      </span>
                      <div className="pagination-controls">
                        <button
                          type="button"
                          className="page-btn"
                          disabled={page <= 1}
                          onClick={() => setPage((p) => Math.max(1, p - 1))}
                          aria-label="Previous alerts page"
                        >
                          <ChevronLeft size={14} aria-hidden="true" /> Prev
                        </button>
                        <button
                          type="button"
                          className="page-btn"
                          disabled={page >= totalPages}
                          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                          aria-label="Next alerts page"
                        >
                          Next <ChevronRight size={14} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          ) : (
            <div className="table-card">
              <div className="table-card-header">
                <div>
                  <h3 className="card-title">At-Risk Inventory Lots</h3>
                  <p className="card-subtitle">
                    {items.length} {items.length === 1 ? 'lot' : 'lots'} matching current filter
                  </p>
                </div>
                {totalPages > 1 && (
                  <div className="card-arrow-group">
                    <button
                      type="button"
                      className="card-arrow-btn"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      aria-label="Previous table page"
                    >
                      <ChevronLeft size={16} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="card-arrow-btn"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      aria-label="Next table page"
                    >
                      <ChevronRight size={16} aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>

              <div className="table-scroll" style={{ padding: '0 16px 12px' }}>
                <table className="data-table data-table-pill">
                  <thead>
                    <tr>
                      <th>Product & Category</th>
                      <th>Quantity</th>
                      <th>Expiry & Time Left</th>
                      <th>Horizon Level</th>
                      <th>Donation Safety</th>
                      <th>Recommended Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      [0, 1, 2, 3].map((idx) => (
                        <tr key={idx}>
                          <td colSpan={6}>
                            <div className="skeleton skeleton-line" />
                          </td>
                        </tr>
                      ))
                    ) : items.length === 0 ? (
                      <tr>
                        <td colSpan={6}>
                          <div className="empty-state" style={{ padding: '28px 16px' }}>
                            <div className="icon-square icon-green">
                              <CheckCircle2 size={22} aria-hidden="true" />
                            </div>
                            <div className="empty-state-title">No Lots Match This Filter</div>
                            <p className="empty-state-desc">
                              All tracked inventory is currently within safe freshness thresholds.
                            </p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      pagedItems.map((item) => (
                        <tr key={item.item_id}>
                          <td>
                            <div style={{ fontWeight: 600, color: 'var(--text-heading)' }}>{item.name}</div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                              {item.category_name}
                            </div>
                          </td>
                          <td className="text-mono">
                            <strong>{item.current_quantity}</strong> {item.unit}
                          </td>
                          <td>
                            <div style={{ fontSize: '0.82rem', fontWeight: 600 }}>{item.expiry_date}</div>
                            <div
                              style={{
                                fontSize: '0.74rem',
                                color: toNum(item.days_remaining) <= 1 ? 'var(--danger)' : 'var(--text-muted)',
                              }}
                            >
                              {toNum(item.days_remaining) <= 0
                                ? '0.0 days (Expired)'
                                : `${toNum(item.days_remaining).toFixed(1)} days remaining`}
                            </div>
                          </td>
                          <td>
                            <span className={getAlertChipClass(item.alert_level)}>
                              {item.alert_level}
                            </span>
                          </td>
                          <td>
                            {item.donation_eligible ? (
                              <span className="chip chip-green">
                                <CheckCircle2 size={13} aria-hidden="true" />
                                Eligible
                              </span>
                            ) : (
                              <span className="chip chip-red">
                                <XCircle size={13} aria-hidden="true" />
                                Ineligible
                              </span>
                            )}
                          </td>
                          <td style={{ fontSize: '0.78rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
                            {item.recommended_action}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <div className="pagination">
                  <span className="pagination-info">
                    Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, items.length)} of{' '}
                    {items.length} lots
                  </span>
                  <div className="pagination-controls">
                    <button
                      type="button"
                      className="page-btn"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      aria-label="Previous lots page"
                    >
                      <ChevronLeft size={14} aria-hidden="true" /> Prev
                    </button>
                    <button
                      type="button"
                      className="page-btn"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      aria-label="Next lots page"
                    >
                      Next <ChevronRight size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Distribution, Threshold Config & Scheduler Telemetry */}
        <div className="dashboard-right-col">
          {/* Horizon Breakdown Progress Bars */}
          {evaluation && (
            <div className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Horizon Breakdown</h3>
                  <p className="card-subtitle">
                    {evaluation.summary.total_evaluated} evaluated lots
                  </p>
                </div>
              </div>

              <div className="progress-list">
                {[
                  { label: 'Critical', value: evaluation.summary.critical_count, fill: 'progress-fill-red' },
                  { label: 'Warning', value: evaluation.summary.warning_count, fill: 'progress-fill-orange' },
                  { label: 'Notice', value: evaluation.summary.notice_count, fill: 'progress-fill-blue' },
                  { label: 'Fresh', value: evaluation.summary.fresh_count, fill: 'progress-fill-green' },
                  { label: 'Expired', value: evaluation.summary.expired_count, fill: 'progress-fill-navy' },
                ].map((bar) => {
                  const pct = Math.round((bar.value / summaryTotal) * 100);
                  return (
                    <div key={bar.label} className="progress-item">
                      <div className="progress-header">
                        <span className="progress-label">{bar.label}</span>
                        <span className="progress-value">
                          {bar.value} ({pct}%)
                        </span>
                      </div>
                      <div
                        className="progress-track"
                        role="progressbar"
                        aria-valuenow={pct}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`${bar.label} lots percentage`}
                      >
                        <div className={`progress-fill ${bar.fill}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="progress-footnote">
                At-risk value: ${toNum(evaluation.summary.total_at_risk_value).toFixed(2)}
              </div>
            </div>
          )}

          {/* Tenant Alert Threshold Configuration */}
          <div className="card">
            <div className="card-header" style={{ marginBottom: '12px' }}>
              <div>
                <h3 className="card-title">Alert Threshold Horizons</h3>
                <p className="card-subtitle">Configure tenant expiry cutoffs</p>
              </div>
            </div>

            <form onSubmit={handleSaveConfig}>
              <div className="form-group">
                <label htmlFor="crit-hours" className="form-label">
                  Critical Horizon (Hours)
                </label>
                <input
                  id="crit-hours"
                  type="number"
                  required
                  min="1"
                  max="168"
                  value={critHours}
                  onChange={(e) => setCritHours(parseInt(e.target.value, 10) || 24)}
                  className="form-input"
                />
                <span className="form-hint">Default: 24h (1 day)</span>
              </div>

              <div className="form-group">
                <label htmlFor="warn-days" className="form-label">
                  Warning Horizon (Days)
                </label>
                <input
                  id="warn-days"
                  type="number"
                  required
                  min="1"
                  max="30"
                  value={warnDays}
                  onChange={(e) => setWarnDays(parseInt(e.target.value, 10) || 3)}
                  className="form-input"
                />
                <span className="form-hint">Default: 3 days</span>
              </div>

              <div className="form-group">
                <label htmlFor="notice-days" className="form-label">
                  Notice Horizon (Days)
                </label>
                <input
                  id="notice-days"
                  type="number"
                  required
                  min="2"
                  max="90"
                  value={noticeDays}
                  onChange={(e) => setNoticeDays(parseInt(e.target.value, 10) || 7)}
                  className="form-input"
                />
                <span className="form-hint">Default: 7 days</span>
              </div>

              <div className="form-group">
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    cursor: 'pointer',
                    padding: '10px 12px',
                    borderRadius: '14px',
                    background: 'rgba(255, 255, 255, 0.48)',
                    border: '1px solid rgba(255, 255, 255, 0.72)',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={autoDonate}
                    onChange={(e) => setAutoDonate(e.target.checked)}
                    style={{ width: '16px', height: '16px', accentColor: 'var(--primary)' }}
                  />
                  <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-heading)' }}>
                    Auto-Flag Qualifying Stock for Donation
                  </span>
                </label>
              </div>

              <button
                type="submit"
                disabled={savingConfig}
                className="btn btn-primary"
                style={{ width: '100%' }}
              >
                <Save size={15} aria-hidden="true" />
                {savingConfig ? 'Saving Settings...' : 'Save Thresholds'}
              </button>
            </form>
          </div>

          {/* Scheduler Telemetry Card */}
          {evaluation?.scheduler_diagnostics && (
            <div className="glass-card-strong">
              <div className="card-header" style={{ marginBottom: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div className="icon-square icon-square-sm icon-slate">
                    <Server size={16} aria-hidden="true" />
                  </div>
                  <h4 className="card-title" style={{ fontSize: '0.92rem' }}>
                    Scheduler Telemetry
                  </h4>
                </div>
                <span
                  className={`chip ${
                    evaluation.scheduler_diagnostics.background_worker_active
                      ? 'chip-green'
                      : 'chip-amber'
                  }`}
                >
                  {evaluation.scheduler_diagnostics.background_worker_active ? 'Active' : 'Manual'}
                </span>
              </div>

              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '10px' }}>
                <strong style={{ color: 'var(--text-heading)' }}>Execution Mode:</strong>{' '}
                {evaluation.scheduler_diagnostics.scheduler_mode}
              </div>

              {evaluation.scheduler_diagnostics.missing_configurations.length > 0 && (
                <div
                  style={{
                    marginBottom: '10px',
                    padding: '10px 12px',
                    borderRadius: '14px',
                    background: 'var(--warning-bg)',
                    border: '1px solid var(--warning-border)',
                  }}
                >
                  <span
                    style={{
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      color: 'var(--warning)',
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em',
                    }}
                  >
                    Missing Background Daemons
                  </span>
                  <ul
                    style={{
                      paddingLeft: '16px',
                      fontSize: '0.76rem',
                      color: 'var(--text-secondary)',
                      marginTop: '4px',
                    }}
                  >
                    {evaluation.scheduler_diagnostics.missing_configurations.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
                {evaluation.scheduler_diagnostics.recommendation}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
