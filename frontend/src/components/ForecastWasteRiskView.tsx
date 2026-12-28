import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BarChart3,
  Boxes,
  Brain,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  DollarSign,
  HeartHandshake,
  Layers,
  Package,
  Play,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
  Truck,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import {
  ForecastSummaryResponse,
  ModelHealthResponse,
  SKUForecastResponse,
  SmartReorderItemResponse,
  WasteRiskAlertResponse,
} from '../types';

interface ForecastWasteRiskViewProps {
  onNavigateToSurplus?: () => void;
}

type TabType = 'forecast' | 'waste-risk' | 'reorders';

const PAGE_SIZE = 10;

function toNum(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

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

function getRiskChipClass(tier: string): string {
  switch (tier) {
    case 'CRITICAL':
      return 'chip chip-red';
    case 'HIGH':
      return 'chip chip-orange';
    case 'MEDIUM':
      return 'chip chip-amber';
    default:
      return 'chip chip-green';
  }
}

export const ForecastWasteRiskView: React.FC<ForecastWasteRiskViewProps> = ({
  onNavigateToSurplus,
}) => {
  const [activeTab, setActiveTab] = useState<TabType>('forecast');
  const [modelHealth, setModelHealth] = useState<ModelHealthResponse | null>(null);
  const [loadingHealth, setLoadingHealth] = useState<boolean>(true);

  // Forecast state
  const [forecastSummary, setForecastSummary] = useState<ForecastSummaryResponse | null>(null);
  const [selectedSku, setSelectedSku] = useState<string>('');
  const [skuForecast, setSkuForecast] = useState<SKUForecastResponse | null>(null);
  const [loadingForecast, setLoadingForecast] = useState<boolean>(false);
  const [horizonDays, setHorizonDays] = useState<number>(7);
  const [forecastPage, setForecastPage] = useState<number>(1);

  // Waste Risk state
  const [wasteAlerts, setWasteAlerts] = useState<WasteRiskAlertResponse[]>([]);
  const [loadingAlerts, setLoadingAlerts] = useState<boolean>(false);
  const [riskFilter, setRiskFilter] = useState<string>('HIGH');
  const [riskPage, setRiskPage] = useState<number>(1);

  // Smart Reorders state
  const [reorders, setReorders] = useState<SmartReorderItemResponse[]>([]);
  const [loadingReorders, setLoadingReorders] = useState<boolean>(false);
  const [reorderPage, setReorderPage] = useState<number>(1);

  // Batch evaluation state
  const [runningBatch, setRunningBatch] = useState<boolean>(false);
  const [batchMessage, setBatchMessage] = useState<string | null>(null);

  // Load Model Health & Summaries
  const loadInitialData = async () => {
    setLoadingHealth(true);
    try {
      const health = await api.getForecastModelHealth();
      setModelHealth(health);
    } catch {
      // Model health probe fallback
    } finally {
      setLoadingHealth(false);
    }

    try {
      const summary = await api.getTenantForecastSummary();
      setForecastSummary(summary);
      if (summary.forecasts.length > 0) {
        setSelectedSku(summary.forecasts[0].sku);
      }
    } catch {
      // Forecast summary fallback
    }
  };

  useEffect(() => {
    loadInitialData();
  }, []);

  // Fetch SKU Forecast when selected SKU or horizon changes
  useEffect(() => {
    if (!selectedSku) return;
    const fetchForecast = async () => {
      setLoadingForecast(true);
      try {
        const data = await api.getSkuForecast(selectedSku, horizonDays);
        setSkuForecast(data);
        setForecastPage(1);
      } catch {
        setSkuForecast(null);
      } finally {
        setLoadingForecast(false);
      }
    };
    fetchForecast();
  }, [selectedSku, horizonDays]);

  // Load Waste Risk Alerts when tab active or filter changes
  useEffect(() => {
    if (activeTab === 'waste-risk') {
      const fetchAlerts = async () => {
        setLoadingAlerts(true);
        try {
          const data = await api.getWasteRiskAlerts(riskFilter);
          setWasteAlerts(data);
          setRiskPage(1);
        } catch {
          setWasteAlerts([]);
        } finally {
          setLoadingAlerts(false);
        }
      };
      fetchAlerts();
    }
  }, [activeTab, riskFilter]);

  // Load Smart Reorders when tab active
  useEffect(() => {
    if (activeTab === 'reorders') {
      const fetchReorders = async () => {
        setLoadingReorders(true);
        try {
          const data = await api.getSmartReorders();
          setReorders(data);
          setReorderPage(1);
        } catch {
          setReorders([]);
        } finally {
          setLoadingReorders(false);
        }
      };
      fetchReorders();
    }
  }, [activeTab]);

  const handleRunBatch = async () => {
    setRunningBatch(true);
    setBatchMessage(null);
    try {
      const res = await api.batchEvaluateWasteRisk();
      setBatchMessage(res.message || 'Batch evaluation completed successfully!');
      // Refresh current tab data
      if (activeTab === 'waste-risk') {
        const data = await api.getWasteRiskAlerts(riskFilter);
        setWasteAlerts(data);
        setRiskPage(1);
      } else if (activeTab === 'reorders') {
        const data = await api.getSmartReorders();
        setReorders(data);
        setReorderPage(1);
      }
    } catch (err: any) {
      setBatchMessage(`Error: ${err.message}`);
    } finally {
      setRunningBatch(false);
    }
  };

  // Derived real metrics for waste risk tiers
  const riskTierStats = useMemo(() => {
    const counts = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 };
    let totalValueAtRisk = 0;
    let totalSurplus = 0;
    for (const alert of wasteAlerts) {
      if (alert.risk_tier in counts) {
        counts[alert.risk_tier] += 1;
      }
      totalValueAtRisk += toNum(alert.value_at_risk);
      totalSurplus += toNum(alert.expected_surplus);
    }
    return {
      counts,
      total: wasteAlerts.length,
      totalValueAtRisk,
      totalSurplus,
    };
  }, [wasteAlerts]);

  // Derived real metrics for smart reorders
  const reorderStats = useMemo(() => {
    const blocked = reorders.filter((r) => r.is_blocked_by_expiry_risk).length;
    const safe = reorders.length - blocked;
    const totalUnits = reorders.reduce(
      (sum, r) => sum + (r.is_blocked_by_expiry_risk ? 0 : toNum(r.recommended_quantity)),
      0
    );
    return { blocked, safe, totalUnits };
  }, [reorders]);

  // Top tracked SKU demand share from real forecastSummary
  const topForecastSkus = useMemo(() => {
    if (!forecastSummary?.forecasts.length) return [];
    return [...forecastSummary.forecasts]
      .sort((a, b) => toNum(b.predicted_7d_demand) - toNum(a.predicted_7d_demand))
      .slice(0, 5);
  }, [forecastSummary]);

  const maxSkuDemand = useMemo(() => {
    if (!topForecastSkus.length) return 1;
    return Math.max(...topForecastSkus.map((s) => toNum(s.predicted_7d_demand)), 1);
  }, [topForecastSkus]);

  // Paginated slices
  const forecastRows = skuForecast?.daily_forecasts ?? [];
  const forecastTotalPages = Math.max(1, Math.ceil(forecastRows.length / PAGE_SIZE));
  const pagedForecastRows = forecastRows.slice(
    (forecastPage - 1) * PAGE_SIZE,
    forecastPage * PAGE_SIZE
  );

  const riskTotalPages = Math.max(1, Math.ceil(wasteAlerts.length / PAGE_SIZE));
  const pagedRiskAlerts = wasteAlerts.slice((riskPage - 1) * PAGE_SIZE, riskPage * PAGE_SIZE);

  const reorderTotalPages = Math.max(1, Math.ceil(reorders.length / PAGE_SIZE));
  const pagedReorders = reorders.slice((reorderPage - 1) * PAGE_SIZE, reorderPage * PAGE_SIZE);

  // Pure SVG chart geometry
  const svgChart = useMemo(() => {
    const data = skuForecast?.daily_forecasts ?? [];
    if (!data.length) return null;

    const width = 760;
    const height = 232;
    const padLeft = 48;
    const padRight = 18;
    const padTop = 22;
    const padBottom = 38;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;
    const maxVal = Math.max(...data.map((d) => toNum(d.upper_bound_80)), 10);
    const niceMax = Math.ceil(maxVal / 5) * 5 || 10;
    const slotW = plotW / data.length;
    const barW = Math.min(34, Math.max(8, slotW * 0.52));

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
      value: niceMax * t,
      y: padTop + plotH - t * plotH,
    }));

    const labelStep = data.length <= 14 ? 1 : data.length <= 21 ? 2 : 3;

    return {
      width,
      height,
      padLeft,
      padRight,
      padTop,
      padBottom,
      plotW,
      plotH,
      niceMax,
      slotW,
      barW,
      yTicks,
      labelStep,
      data,
    };
  }, [skuForecast]);

  const progressFillClasses = [
    'progress-fill-purple',
    'progress-fill-blue',
    'progress-fill-yellow',
    'progress-fill-coral',
    'progress-fill-navy',
  ];

  return (
    <div className="page-stack">
      {/* Compact Action Header */}
      <div className="page-header">
        <div className="page-header-text">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div className="icon-square icon-purple">
              <Brain size={20} aria-hidden="true" />
            </div>
            <div>
              <h2 className="page-title">Demand Intelligence & Spoilage Risk</h2>
              <p className="page-subtitle">
                Dual-horizon ML regression, spoilage probability scoring, and automated reorder guards
              </p>
            </div>
          </div>
        </div>

        <div className="page-actions">
          <button
            type="button"
            onClick={loadInitialData}
            className="icon-btn"
            aria-label="Reload model health and forecast summary"
            title="Reload Model Health"
          >
            <RefreshCw size={16} className={loadingHealth ? 'spin' : ''} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleRunBatch}
            disabled={runningBatch}
            className="btn btn-primary"
          >
            <Play size={15} aria-hidden="true" />
            {runningBatch ? 'Evaluating Batch...' : 'Run Batch Assessment'}
          </button>
        </div>
      </div>

      {/* Batch Message Banner */}
      {batchMessage && (
        <div
          className={`banner ${batchMessage.startsWith('Error') ? 'banner-danger' : 'banner-success'}`}
          role="status"
          style={{ justifyContent: 'space-between' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
            {batchMessage.startsWith('Error') ? (
              <AlertCircle size={18} aria-hidden="true" />
            ) : (
              <CheckCircle2 size={18} aria-hidden="true" />
            )}
            <span>{batchMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setBatchMessage(null)}
            className="icon-btn icon-btn-sm"
            aria-label="Dismiss batch assessment message"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Model Health Status Strip */}
      <div className="glass-card" style={{ padding: '14px 20px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
            <span
              className={`chip ${
                modelHealth?.status === 'HEALTHY' ? 'chip-green' : 'chip-amber'
              }`}
            >
              <span
                aria-hidden="true"
                style={{
                  width: '7px',
                  height: '7px',
                  borderRadius: '50%',
                  background: 'currentColor',
                  display: 'inline-block',
                }}
              />
              Engine: {loadingHealth ? 'Checking...' : modelHealth?.status || 'Active'}
            </span>

            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              <strong style={{ color: 'var(--text-heading)' }}>1-Day:</strong>{' '}
              {modelHealth?.models?.model_1d_loaded
                ? 'RandomForestForecaster'
                : 'Moving Average'}
            </span>

            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              <strong style={{ color: 'var(--text-heading)' }}>7-Day:</strong>{' '}
              {modelHealth?.models?.model_7d_loaded ? 'RidgeForecaster' : 'Weekly Average'}
            </span>

            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              <strong style={{ color: 'var(--text-heading)' }}>Cached SKUs:</strong>{' '}
              <span className="text-mono">
                {modelHealth?.reference_skus_cached ?? '—'}
              </span>
            </span>
          </div>

          {modelHealth?.checked_at && (
            <span className="alert-row-time" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <Clock size={13} aria-hidden="true" />
              Checked {formatRelativeTime(modelHealth.checked_at)}
            </span>
          )}
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div>
        <div className="segmented-control" role="tablist" aria-label="Forecast and waste risk views">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'forecast'}
            onClick={() => setActiveTab('forecast')}
            className={`segmented-btn ${activeTab === 'forecast' ? 'active' : ''}`}
          >
            <TrendingUp size={15} aria-hidden="true" />
            Demand Forecasting
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'waste-risk'}
            onClick={() => setActiveTab('waste-risk')}
            className={`segmented-btn ${activeTab === 'waste-risk' ? 'active' : ''}`}
          >
            <ShieldAlert size={15} aria-hidden="true" />
            Waste-Risk Assessment
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'reorders'}
            onClick={() => setActiveTab('reorders')}
            className={`segmented-btn ${activeTab === 'reorders' ? 'active' : ''}`}
          >
            <Truck size={15} aria-hidden="true" />
            Smart Reorders & Safety Stock
          </button>
        </div>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* TAB 1: Demand Forecasting Explorer                                 */}
      {/* ------------------------------------------------------------------ */}
      {activeTab === 'forecast' && (
        <div className="page-stack" role="tabpanel">
          {/* Controls Card */}
          <div className="card">
            <div
              style={{
                display: 'flex',
                gap: '16px',
                alignItems: 'flex-end',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ flex: 1, minWidth: '220px' }}>
                <label htmlFor="sku-select" className="form-label" style={{ marginBottom: '6px' }}>
                  Select Tracked SKU / Product
                </label>
                <select
                  id="sku-select"
                  value={selectedSku}
                  onChange={(e) => setSelectedSku(e.target.value)}
                  className="form-select"
                >
                  {!forecastSummary?.forecasts.length && (
                    <option value="">No tracked SKUs available</option>
                  )}
                  {forecastSummary?.forecasts.map((f) => (
                    <option key={f.sku} value={f.sku}>
                      {f.sku} — {f.product_name} ({f.current_stock} {f.unit} in stock)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="form-label" style={{ marginBottom: '6px' }}>
                  Horizon Window
                </div>
                <div className="filter-pills" role="group" aria-label="Forecast horizon window">
                  {[7, 14, 28].map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => setHorizonDays(days)}
                      aria-pressed={horizonDays === days}
                      className={`filter-pill ${horizonDays === days ? 'active' : ''}`}
                    >
                      {days} Days
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {loadingForecast ? (
            <div className="page-stack" aria-busy="true" aria-label="Loading forecast trajectory">
              <div className="grid-cols-4">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="skeleton skeleton-card" />
                ))}
              </div>
              <div className="card">
                <div className="skeleton skeleton-title" style={{ marginBottom: '16px' }} />
                <div className="skeleton" style={{ height: '210px', borderRadius: '16px' }} />
              </div>
            </div>
          ) : skuForecast ? (
            <>
              {/* KPI Summary Row */}
              <div className="grid-cols-4">
                <div className="kpi-card">
                  <div className="kpi-card-top">
                    <div className="icon-square icon-blue">
                      <TrendingUp size={20} aria-hidden="true" />
                    </div>
                    <span className="chip chip-blue">{horizonDays}d</span>
                  </div>
                  <div className="kpi-value">
                    {toNum(skuForecast.predicted_7d_demand).toFixed(1)}{' '}
                    <span style={{ fontSize: '0.95rem', fontWeight: 600 }}>{skuForecast.unit}</span>
                  </div>
                  <div className="kpi-label">Predicted {horizonDays}-Day Demand</div>
                  <div className="kpi-meta">
                    <span>
                      {skuForecast.model_name} (v{skuForecast.model_version})
                    </span>
                  </div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-card-top">
                    <div className="icon-square icon-purple">
                      <BarChart3 size={20} aria-hidden="true" />
                    </div>
                    <span className="chip chip-purple">80% CI</span>
                  </div>
                  <div className="kpi-value">
                    {(toNum(skuForecast.predicted_7d_demand) / horizonDays).toFixed(2)}{' '}
                    <span style={{ fontSize: '0.95rem', fontWeight: 600 }}>
                      {skuForecast.unit}/d
                    </span>
                  </div>
                  <div className="kpi-label">Daily Average Consumption</div>
                  <div className="kpi-meta">
                    <span>
                      Generated {formatRelativeTime(skuForecast.generated_at) || 'recently'}
                    </span>
                  </div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-card-top">
                    <div className="icon-square icon-green">
                      <Package size={20} aria-hidden="true" />
                    </div>
                    <span className="chip chip-green">Active</span>
                  </div>
                  <div
                    className="kpi-value truncate"
                    style={{ fontSize: '1.25rem' }}
                    title={skuForecast.product_name}
                  >
                    {skuForecast.product_name}
                  </div>
                  <div className="kpi-label">Target Product</div>
                  <div className="kpi-meta">
                    <span className="text-mono">SKU: {skuForecast.sku}</span>
                  </div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-card-top">
                    <div className="icon-square icon-orange">
                      <Boxes size={20} aria-hidden="true" />
                    </div>
                    <span className="chip chip-orange">Tracked</span>
                  </div>
                  <div className="kpi-value">
                    {forecastSummary ? forecastSummary.total_skus_tracked : '—'}
                  </div>
                  <div className="kpi-label">Tracked SKUs in Tenant</div>
                  <div className="kpi-meta">
                    <span>
                      {forecastSummary
                        ? `${toNum(forecastSummary.total_predicted_7d_volume).toFixed(1)} total 7d vol`
                        : 'Summary loading'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Trajectory Chart + Top SKUs Progress Bars */}
              <div className="grid-dashboard-split">
                <div className="card">
                  <div className="card-header">
                    <div>
                      <h3 className="card-title">Daily Demand Trajectory</h3>
                      <p className="card-subtitle">
                        Predicted daily demand with 80% confidence interval range ({skuForecast.unit})
                      </p>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                        <span
                          aria-hidden="true"
                          style={{
                            width: '10px',
                            height: '10px',
                            borderRadius: '3px',
                            background: 'linear-gradient(180deg, #3b8df7 0%, #212f8a 100%)',
                          }}
                        />
                        Predicted
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                        <span
                          aria-hidden="true"
                          style={{
                            width: '10px',
                            height: '2px',
                            background: 'var(--bar-purple)',
                            borderRadius: '2px',
                          }}
                        />
                        80% CI
                      </span>
                    </div>
                  </div>

                  {svgChart && (
                    <div className="table-scroll">
                      <svg
                        viewBox={`0 0 ${svgChart.width} ${svgChart.height}`}
                        role="img"
                        aria-label={`Daily demand forecast chart for ${skuForecast.product_name} over ${horizonDays} days`}
                        style={{
                          width: '100%',
                          minWidth: svgChart.data.length > 14 ? '680px' : '320px',
                          height: 'auto',
                          display: 'block',
                        }}
                      >
                        <defs>
                          <linearGradient id="forecastBarGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#6dbdff" />
                            <stop offset="45%" stopColor="#3b8df7" />
                            <stop offset="100%" stopColor="#212f8a" />
                          </linearGradient>
                        </defs>

                        {/* Horizontal gridlines & Y ticks */}
                        {svgChart.yTicks.map((tick, idx) => (
                          <g key={idx}>
                            <line
                              x1={svgChart.padLeft}
                              y1={tick.y}
                              x2={svgChart.width - svgChart.padRight}
                              y2={tick.y}
                              stroke="rgba(42, 36, 80, 0.1)"
                              strokeDasharray={idx === 0 ? undefined : '4 4'}
                            />
                            <text
                              x={svgChart.padLeft - 8}
                              y={tick.y + 4}
                              textAnchor="end"
                              fill="#4b5068"
                              fontSize="11"
                              fontFamily="var(--font-body)"
                            >
                              {tick.value.toFixed(0)}
                            </text>
                          </g>
                        ))}

                        {/* Bars + 80% CI whiskers */}
                        {svgChart.data.map((d, idx) => {
                          const predSales = toNum(d.predicted_sales);
                          const upper80 = toNum(d.upper_bound_80);
                          const lower80 = toNum(d.lower_bound_80);
                          const cx = svgChart.padLeft + idx * svgChart.slotW + svgChart.slotW / 2;
                          const predH = Math.max(2, (predSales / svgChart.niceMax) * svgChart.plotH);
                          const predY = svgChart.padTop + svgChart.plotH - predH;
                          const upperY =
                            svgChart.padTop +
                            svgChart.plotH -
                            Math.min(1, upper80 / svgChart.niceMax) * svgChart.plotH;
                          const lowerY =
                            svgChart.padTop +
                            svgChart.plotH -
                            Math.max(0, lower80 / svgChart.niceMax) * svgChart.plotH;
                          const showLabel = idx % svgChart.labelStep === 0 || idx === svgChart.data.length - 1;

                          return (
                            <g key={d.date}>
                              {/* Bar */}
                              <rect
                                x={cx - svgChart.barW / 2}
                                y={predY}
                                width={svgChart.barW}
                                height={predH}
                                rx={Math.min(8, svgChart.barW / 2)}
                                fill="url(#forecastBarGrad)"
                                opacity="0.92"
                              >
                                <title>
                                  {`${d.date}: Predicted ${predSales.toFixed(2)} ${skuForecast.unit} (80% CI: ${lower80.toFixed(1)}–${upper80.toFixed(1)})`}
                                </title>
                              </rect>

                              {/* 80% CI whisker line & caps */}
                              <line
                                x1={cx}
                                y1={upperY}
                                x2={cx}
                                y2={lowerY}
                                stroke="#8b6df6"
                                strokeWidth="2"
                                strokeLinecap="round"
                                opacity="0.85"
                              />
                              <line
                                x1={cx - 5}
                                y1={upperY}
                                x2={cx + 5}
                                y2={upperY}
                                stroke="#8b6df6"
                                strokeWidth="2"
                                strokeLinecap="round"
                              />
                              <line
                                x1={cx - 5}
                                y1={lowerY}
                                x2={cx + 5}
                                y2={lowerY}
                                stroke="#8b6df6"
                                strokeWidth="2"
                                strokeLinecap="round"
                              />

                              {/* Value label for smaller horizons */}
                              {svgChart.data.length <= 14 && (
                                <text
                                  x={cx}
                                  y={Math.max(12, upperY - 6)}
                                  textAnchor="middle"
                                  fill="#2a2450"
                                  fontSize="10"
                                  fontWeight="600"
                                  fontFamily="var(--font-heading)"
                                >
                                  {predSales.toFixed(0)}
                                </text>
                              )}

                              {/* X-axis Date label */}
                              {showLabel && (
                                <text
                                  x={cx}
                                  y={svgChart.height - 14}
                                  textAnchor="middle"
                                  fill="#4b5068"
                                  fontSize="10.5"
                                  fontFamily="var(--font-body)"
                                >
                                  {d.date.slice(5)}
                                </text>
                              )}
                            </g>
                          );
                        })}
                      </svg>
                    </div>
                  )}
                </div>

                {/* Top Tracked SKUs Progress Card */}
                <div className="card">
                  <div className="card-header">
                    <div>
                      <h3 className="card-title">Top Predicted SKUs</h3>
                      <p className="card-subtitle">7-day forecast volume comparison</p>
                    </div>
                  </div>

                  {topForecastSkus.length === 0 ? (
                    <div className="empty-state" style={{ padding: '24px 12px' }}>
                      <div className="empty-state-icon">
                        <BarChart3 size={22} aria-hidden="true" />
                      </div>
                      <div className="empty-state-title">No Summary Yet</div>
                      <p className="empty-state-desc">
                        Tracked SKU demand comparisons will appear once forecast summaries load.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="progress-list">
                        {topForecastSkus.map((item, idx) => {
                          const pct = Math.min(
                            100,
                            Math.round((toNum(item.predicted_7d_demand) / maxSkuDemand) * 100)
                          );
                          return (
                            <div key={item.sku} className="progress-item">
                              <div className="progress-header">
                                <span className="progress-label truncate" title={item.product_name}>
                                  {item.product_name}
                                </span>
                                <span className="progress-value">
                                  {toNum(item.predicted_7d_demand).toFixed(1)} {item.unit}
                                </span>
                              </div>
                              <div
                                className="progress-track"
                                role="progressbar"
                                aria-valuenow={pct}
                                aria-valuemin={0}
                                aria-valuemax={100}
                                aria-label={`${item.product_name} 7-day forecast volume`}
                              >
                                <div
                                  className={`progress-fill ${progressFillClasses[idx % progressFillClasses.length]}`}
                                  style={{ width: `${Math.max(4, pct)}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      {forecastSummary?.generated_at && (
                        <div className="progress-footnote">
                          Updated {formatRelativeTime(forecastSummary.generated_at)}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Trajectory Data Table */}
              <div className="table-card">
                <div className="table-card-header">
                  <div>
                    <h3 className="card-title">Forecast Trajectory Details</h3>
                    <p className="card-subtitle">
                      {skuForecast.product_name} ({skuForecast.sku}) — {forecastRows.length} days
                    </p>
                  </div>
                  {forecastTotalPages > 1 && (
                    <div className="card-arrow-group">
                      <button
                        type="button"
                        className="card-arrow-btn"
                        disabled={forecastPage <= 1}
                        onClick={() => setForecastPage((p) => Math.max(1, p - 1))}
                        aria-label="Previous forecast page"
                      >
                        <ChevronLeft size={16} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="card-arrow-btn"
                        disabled={forecastPage >= forecastTotalPages}
                        onClick={() => setForecastPage((p) => Math.min(forecastTotalPages, p + 1))}
                        aria-label="Next forecast page"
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
                        <th>Forecast Date</th>
                        <th>Predicted Demand</th>
                        <th>Lower Bound (80%)</th>
                        <th>Upper Bound (80%)</th>
                        <th>Daily Volatility</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagedForecastRows.map((d) => (
                        <tr key={d.date}>
                          <td style={{ fontWeight: 600, color: 'var(--text-heading)' }}>{d.date}</td>
                          <td style={{ color: 'var(--primary-text)', fontWeight: 700 }} className="text-mono">
                            {toNum(d.predicted_sales).toFixed(2)} {skuForecast.unit}
                          </td>
                          <td className="text-muted text-mono">{toNum(d.lower_bound_80).toFixed(2)}</td>
                          <td className="text-muted text-mono">{toNum(d.upper_bound_80).toFixed(2)}</td>
                          <td>
                            <span className="chip chip-blue">
                              ±{((toNum(d.upper_bound_80) - toNum(d.lower_bound_80)) / 2).toFixed(1)} {skuForecast.unit}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {forecastTotalPages > 1 && (
                  <div className="pagination">
                    <span className="pagination-info">
                      Showing {(forecastPage - 1) * PAGE_SIZE + 1}–
                      {Math.min(forecastPage * PAGE_SIZE, forecastRows.length)} of {forecastRows.length} days
                    </span>
                    <div className="pagination-controls">
                      <button
                        type="button"
                        className="page-btn"
                        disabled={forecastPage <= 1}
                        onClick={() => setForecastPage((p) => Math.max(1, p - 1))}
                        aria-label="Previous forecast table page"
                      >
                        <ChevronLeft size={14} aria-hidden="true" /> Prev
                      </button>
                      <button
                        type="button"
                        className="page-btn"
                        disabled={forecastPage >= forecastTotalPages}
                        onClick={() => setForecastPage((p) => Math.min(forecastTotalPages, p + 1))}
                        aria-label="Next forecast table page"
                      >
                        Next <ChevronRight size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="card">
              <div className="empty-state">
                <div className="empty-state-icon">
                  <TrendingUp size={24} aria-hidden="true" />
                </div>
                <h3 className="empty-state-title">No Forecast Trajectory Available</h3>
                <p className="empty-state-desc">
                  Select a tracked SKU above or run a forecast refresh to generate demand predictions.
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* TAB 2: Active Waste-Risk Alerts                                    */}
      {/* ------------------------------------------------------------------ */}
      {activeTab === 'waste-risk' && (
        <div className="page-stack" role="tabpanel">
          {/* Risk Level Filter Bar */}
          <div className="card" style={{ padding: '16px 20px' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '12px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <span className="form-label" style={{ margin: 0 }}>
                  Minimum Risk Severity
                </span>
                <div className="filter-pills" role="group" aria-label="Minimum waste risk severity filter">
                  {['CRITICAL', 'HIGH', 'MEDIUM'].map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setRiskFilter(tier)}
                      aria-pressed={riskFilter === tier}
                      className={`filter-pill ${riskFilter === tier ? 'active' : ''}`}
                    >
                      {tier}
                    </button>
                  ))}
                </div>
              </div>

              <span className="chip chip-slate">
                {wasteAlerts.length} at-risk {wasteAlerts.length === 1 ? 'item' : 'items'}
              </span>
            </div>
          </div>

          {loadingAlerts ? (
            <div className="page-stack" aria-busy="true" aria-label="Loading waste risk alerts">
              <div className="grid-cols-4">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="skeleton skeleton-card" />
                ))}
              </div>
              <div className="card">
                <div className="skeleton skeleton-title" style={{ marginBottom: '16px' }} />
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="skeleton skeleton-line" style={{ marginBottom: '12px' }} />
                ))}
              </div>
            </div>
          ) : wasteAlerts.length === 0 ? (
            <div className="card">
              <div className="empty-state">
                <div className="icon-square icon-square-lg icon-green">
                  <CheckCircle2 size={28} aria-hidden="true" />
                </div>
                <h3 className="empty-state-title">Zero {riskFilter} Spoilage Risks Detected</h3>
                <p className="empty-state-desc">
                  All current stock levels are safely covered by predicted commercial demand before expiration.
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Real Summary KPI Row */}
              <div className="grid-cols-4">
                <div className="kpi-card">
                  <div className="kpi-card-top">
                    <div className="icon-square icon-orange">
                      <AlertTriangle size={20} aria-hidden="true" />
                    </div>
                  </div>
                  <div className="kpi-value">{riskTierStats.total}</div>
                  <div className="kpi-label">At-Risk Inventory Items</div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-card-top">
                    <div className="icon-square icon-red">
                      <ShieldAlert size={20} aria-hidden="true" />
                    </div>
                  </div>
                  <div className="kpi-value">{riskTierStats.counts.CRITICAL}</div>
                  <div className="kpi-label">Critical Tier Items</div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-card-top">
                    <div className="icon-square icon-purple">
                      <Layers size={20} aria-hidden="true" />
                    </div>
                  </div>
                  <div className="kpi-value">{riskTierStats.totalSurplus.toFixed(1)}</div>
                  <div className="kpi-label">Expected Surplus Volume</div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-card-top">
                    <div className="icon-square icon-red">
                      <DollarSign size={20} aria-hidden="true" />
                    </div>
                  </div>
                  <div className="kpi-value">${riskTierStats.totalValueAtRisk.toFixed(2)}</div>
                  <div className="kpi-label">Total Value at Risk</div>
                </div>
              </div>

              {/* Risk Tier Breakdown Progress Bars (Pure CSS) */}
              <div className="card">
                <div className="card-header">
                  <div>
                    <h3 className="card-title">Waste-Risk Tier Distribution</h3>
                    <p className="card-subtitle">
                      Breakdown across active items matching minimum severity: {riskFilter}
                    </p>
                  </div>
                </div>

                <div className="progress-list">
                  {[
                    { tier: 'CRITICAL', label: 'Critical Risk', fill: 'progress-fill-red', chip: 'chip chip-red' },
                    { tier: 'HIGH', label: 'High Risk', fill: 'progress-fill-orange', chip: 'chip chip-orange' },
                    { tier: 'MEDIUM', label: 'Medium Risk', fill: 'progress-fill-amber', chip: 'chip chip-amber' },
                    { tier: 'LOW', label: 'Low Risk', fill: 'progress-fill-green', chip: 'chip chip-green' },
                  ].map((item) => {
                    const count = riskTierStats.counts[item.tier as keyof typeof riskTierStats.counts];
                    const pct = riskTierStats.total > 0 ? Math.round((count / riskTierStats.total) * 100) : 0;
                    return (
                      <div key={item.tier} className="progress-item">
                        <div className="progress-header">
                          <span className="progress-label">
                            <span className={item.chip}>{item.tier}</span>
                            {item.label}
                          </span>
                          <span className="progress-value">
                            {count} ({pct}%)
                          </span>
                        </div>
                        <div
                          className="progress-track"
                          role="progressbar"
                          aria-valuenow={pct}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-label={`${item.label} percentage`}
                        >
                          <div className={`progress-fill ${item.fill}`} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Borderless Soft-Zebra Risk Table */}
              <div className="table-card">
                <div className="table-card-header">
                  <div>
                    <h3 className="card-title">At-Risk Inventory Items</h3>
                    <p className="card-subtitle">
                      Items where current stock exceeds predicted demand prior to expiry
                    </p>
                  </div>
                  {riskTotalPages > 1 && (
                    <div className="card-arrow-group">
                      <button
                        type="button"
                        className="card-arrow-btn"
                        disabled={riskPage <= 1}
                        onClick={() => setRiskPage((p) => Math.max(1, p - 1))}
                        aria-label="Previous waste risk page"
                      >
                        <ChevronLeft size={16} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="card-arrow-btn"
                        disabled={riskPage >= riskTotalPages}
                        onClick={() => setRiskPage((p) => Math.min(riskTotalPages, p + 1))}
                        aria-label="Next waste risk page"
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
                        <th>Product & SKU</th>
                        <th>Current Stock</th>
                        <th>Days to Expiry</th>
                        <th>Predicted Demand</th>
                        <th>Expected Surplus</th>
                        <th>Value at Risk</th>
                        <th>Risk Tier</th>
                        <th>Recommended Action</th>
                        {onNavigateToSurplus && <th>Action</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {pagedRiskAlerts.map((alert) => (
                        <tr key={alert.item_id}>
                          <td>
                            <div style={{ fontWeight: 600, color: 'var(--text-heading)' }}>
                              {alert.product_name}
                            </div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                              {alert.sku || 'No SKU'}
                            </div>
                          </td>
                          <td style={{ fontWeight: 600 }} className="text-mono">
                            {toNum(alert.current_stock).toFixed(1)} {alert.unit}
                          </td>
                          <td
                            className="text-mono"
                            style={{
                              fontWeight: 700,
                              color: toNum(alert.days_to_expiry) <= 2 ? 'var(--danger)' : 'var(--warning)',
                            }}
                          >
                            {toNum(alert.days_to_expiry).toFixed(1)}d
                          </td>
                          <td className="text-secondary text-mono">
                            {toNum(alert.predicted_demand_to_expiry).toFixed(1)} {alert.unit}
                          </td>
                          <td style={{ fontWeight: 700, color: 'var(--danger)' }} className="text-mono">
                            {toNum(alert.expected_surplus).toFixed(1)} {alert.unit}
                          </td>
                          <td style={{ fontWeight: 700, color: 'var(--text-heading)' }} className="text-mono">
                            ${toNum(alert.value_at_risk).toFixed(2)}
                          </td>
                          <td>
                            <span className={getRiskChipClass(alert.risk_tier)}>
                              {alert.risk_tier}
                            </span>
                          </td>
                          <td style={{ fontSize: '0.78rem', maxWidth: '200px', color: 'var(--text-secondary)' }}>
                            {alert.recommended_action.replace(/_/g, ' ')}
                          </td>
                          {onNavigateToSurplus && (
                            <td>
                              <button
                                type="button"
                                onClick={onNavigateToSurplus}
                                className="btn btn-secondary btn-sm"
                              >
                                <HeartHandshake size={14} aria-hidden="true" />
                                List Surplus
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {riskTotalPages > 1 && (
                  <div className="pagination">
                    <span className="pagination-info">
                      Showing {(riskPage - 1) * PAGE_SIZE + 1}–
                      {Math.min(riskPage * PAGE_SIZE, wasteAlerts.length)} of {wasteAlerts.length} items
                    </span>
                    <div className="pagination-controls">
                      <button
                        type="button"
                        className="page-btn"
                        disabled={riskPage <= 1}
                        onClick={() => setRiskPage((p) => Math.max(1, p - 1))}
                        aria-label="Previous waste risk table page"
                      >
                        <ChevronLeft size={14} aria-hidden="true" /> Prev
                      </button>
                      <button
                        type="button"
                        className="page-btn"
                        disabled={riskPage >= riskTotalPages}
                        onClick={() => setRiskPage((p) => Math.min(riskTotalPages, p + 1))}
                        aria-label="Next waste risk table page"
                      >
                        Next <ChevronRight size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* TAB 3: Smart Reorder Recommendations Engine                        */}
      {/* ------------------------------------------------------------------ */}
      {activeTab === 'reorders' && (
        <div className="page-stack" role="tabpanel">
          <div className="banner banner-info">
            <Truck size={18} aria-hidden="true" />
            <span>
              Dynamic replenishment engine combining lead-time velocity, safety stock calculation, and{' '}
              <strong>anti-waste expiry risk suppression guards</strong>.
            </span>
          </div>

          {loadingReorders ? (
            <div className="page-stack" aria-busy="true" aria-label="Loading smart reorder recommendations">
              <div className="grid-cols-3">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="skeleton skeleton-card" />
                ))}
              </div>
              <div className="card">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="skeleton skeleton-line" style={{ marginBottom: '12px' }} />
                ))}
              </div>
            </div>
          ) : reorders.length === 0 ? (
            <div className="card">
              <div className="empty-state">
                <div className="empty-state-icon">
                  <Package size={24} aria-hidden="true" />
                </div>
                <h3 className="empty-state-title">No Replenishment Reorders Required</h3>
                <p className="empty-state-desc">
                  All current inventory positions satisfy target safety stock margins.
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Real Reorder Summary KPI Row */}
              <div className="grid-cols-3">
                <div className="kpi-card">
                  <div className="kpi-card-top">
                    <div className="icon-square icon-blue">
                      <Truck size={20} aria-hidden="true" />
                    </div>
                  </div>
                  <div className="kpi-value">{reorders.length}</div>
                  <div className="kpi-label">Evaluated Reorder Lines</div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-card-top">
                    <div className="icon-square icon-green">
                      <CheckCircle2 size={20} aria-hidden="true" />
                    </div>
                  </div>
                  <div className="kpi-value">{reorderStats.safe}</div>
                  <div className="kpi-label">Safe to Reorder</div>
                  <div className="kpi-meta">
                    <span>+{reorderStats.totalUnits.toFixed(1)} total units suggested</span>
                  </div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-card-top">
                    <div className="icon-square icon-red">
                      <ShieldAlert size={20} aria-hidden="true" />
                    </div>
                  </div>
                  <div className="kpi-value">{reorderStats.blocked}</div>
                  <div className="kpi-label">Blocked by Expiry Guard</div>
                </div>
              </div>

              {/* Borderless Soft-Zebra Reorders Table */}
              <div className="table-card">
                <div className="table-card-header">
                  <div>
                    <h3 className="card-title">Smart Reorder Recommendations</h3>
                    <p className="card-subtitle">
                      Automated replenishment proposals with spoilage guard enforcement
                    </p>
                  </div>
                  {reorderTotalPages > 1 && (
                    <div className="card-arrow-group">
                      <button
                        type="button"
                        className="card-arrow-btn"
                        disabled={reorderPage <= 1}
                        onClick={() => setReorderPage((p) => Math.max(1, p - 1))}
                        aria-label="Previous reorders page"
                      >
                        <ChevronLeft size={16} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="card-arrow-btn"
                        disabled={reorderPage >= reorderTotalPages}
                        onClick={() => setReorderPage((p) => Math.min(reorderTotalPages, p + 1))}
                        aria-label="Next reorders page"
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
                        <th>Product & SKU</th>
                        <th>Current Stock</th>
                        <th>Daily Velocity</th>
                        <th>Safety Stock</th>
                        <th>Reorder Point</th>
                        <th>Recommended Order</th>
                        <th>Expiry Risk Guard</th>
                        <th>Order Reason</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagedReorders.map((r) => (
                        <tr key={r.item_id}>
                          <td>
                            <div style={{ fontWeight: 600, color: 'var(--text-heading)' }}>
                              {r.product_name}
                            </div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                              {r.sku || 'No SKU'}
                            </div>
                          </td>
                          <td style={{ fontWeight: 600 }} className="text-mono">
                            {toNum(r.current_stock).toFixed(1)} {r.unit}
                          </td>
                          <td className="text-secondary text-mono">
                            {toNum(r.predicted_daily_demand).toFixed(2)} {r.unit}/d
                          </td>
                          <td className="text-secondary text-mono">
                            {toNum(r.safety_stock).toFixed(1)} {r.unit}
                          </td>
                          <td style={{ fontWeight: 600 }} className="text-mono">
                            {toNum(r.reorder_point).toFixed(1)} {r.unit}
                          </td>
                          <td>
                            {r.is_blocked_by_expiry_risk ? (
                              <span style={{ color: 'var(--danger)', fontWeight: 700, fontSize: '0.82rem' }}>
                                0 (BLOCKED)
                              </span>
                            ) : (
                              <span style={{ color: 'var(--success)', fontWeight: 700, fontSize: '0.85rem' }} className="text-mono">
                                +{toNum(r.recommended_quantity).toFixed(1)} {r.unit}
                              </span>
                            )}
                          </td>
                          <td>
                            {r.is_blocked_by_expiry_risk ? (
                              <span className="chip chip-red">REORDER BLOCKED</span>
                            ) : (
                              <span className="chip chip-green">SAFE TO REORDER</span>
                            )}
                          </td>
                          <td style={{ fontSize: '0.78rem', maxWidth: '240px', color: 'var(--text-secondary)' }}>
                            {r.reason}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {reorderTotalPages > 1 && (
                  <div className="pagination">
                    <span className="pagination-info">
                      Showing {(reorderPage - 1) * PAGE_SIZE + 1}–
                      {Math.min(reorderPage * PAGE_SIZE, reorders.length)} of {reorders.length} items
                    </span>
                    <div className="pagination-controls">
                      <button
                        type="button"
                        className="page-btn"
                        disabled={reorderPage <= 1}
                        onClick={() => setReorderPage((p) => Math.max(1, p - 1))}
                        aria-label="Previous reorders table page"
                      >
                        <ChevronLeft size={14} aria-hidden="true" /> Prev
                      </button>
                      <button
                        type="button"
                        className="page-btn"
                        disabled={reorderPage >= reorderTotalPages}
                        onClick={() => setReorderPage((p) => Math.min(reorderTotalPages, p + 1))}
                        aria-label="Next reorders table page"
                      >
                        Next <ChevronRight size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
