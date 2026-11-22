import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Boxes,
  Brain,
  Calendar,
  CheckCircle2,
  Clock,
  DollarSign,
  HeartHandshake,
  Layers,
  Package,
  Play,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Truck,
  Zap,
} from 'lucide-react';
import { api } from '../services/api';
import {
  ForecastSummaryItem,
  ForecastSummaryResponse,
  InventoryItem,
  ModelHealthResponse,
  SKUForecastResponse,
  SmartReorderItemResponse,
  WasteRiskAlertResponse,
} from '../types';

interface ForecastWasteRiskViewProps {
  onNavigateToSurplus?: () => void;
}

type TabType = 'forecast' | 'waste-risk' | 'reorders';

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

  // Waste Risk state
  const [wasteAlerts, setWasteAlerts] = useState<WasteRiskAlertResponse[]>([]);
  const [loadingAlerts, setLoadingAlerts] = useState<boolean>(false);
  const [riskFilter, setRiskFilter] = useState<string>('HIGH');

  // Smart Reorders state
  const [reorders, setReorders] = useState<SmartReorderItemResponse[]>([]);
  const [loadingReorders, setLoadingReorders] = useState<boolean>(false);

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
      } else if (activeTab === 'reorders') {
        const data = await api.getSmartReorders();
        setReorders(data);
      }
    } catch (err: any) {
      setBatchMessage(`Error: ${err.message}`);
    } finally {
      setRunningBatch(false);
    }
  };

  return (
    <div style={{ padding: '4px 0' }}>
      {/* Top Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
          marginBottom: '20px',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
              }}
            >
              <Brain size={20} />
            </div>
            <div>
              <h2 style={{ fontSize: '1.375rem', fontWeight: 700, color: 'var(--gray-900)', margin: 0 }}>
                AI Demand Forecasting & Waste Risk Intelligence
              </h2>
              <p style={{ fontSize: '0.8125rem', color: 'var(--gray-500)', margin: 0 }}>
                Dual-horizon ML regression, spoilage probability scoring, and automated reorder guards
              </p>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            onClick={handleRunBatch}
            disabled={runningBatch}
            className="btn btn-secondary"
            style={{ fontSize: '0.8125rem', display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <Play size={14} />
            {runningBatch ? 'Evaluating Batch...' : 'Run Batch Assessment'}
          </button>
        </div>
      </div>

      {/* Batch Message Banner */}
      {batchMessage && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: '8px',
            marginBottom: '16px',
            fontSize: '0.8125rem',
            background: batchMessage.startsWith('Error') ? 'var(--danger-bg)' : 'var(--success-bg)',
            color: batchMessage.startsWith('Error') ? 'var(--danger)' : 'var(--success)',
            border: `1px solid ${batchMessage.startsWith('Error') ? '#fca5a5' : '#86efac'}`,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span>{batchMessage}</span>
          <button
            onClick={() => setBatchMessage(null)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700 }}
          >
            ✕
          </button>
        </div>
      )}

      {/* Model Health Status Bar */}
      <div
        style={{
          background: '#ffffff',
          borderRadius: '10px',
          border: '1px solid var(--border)',
          padding: '14px 18px',
          marginBottom: '20px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span
              style={{
                width: '10px',
                height: '10px',
                borderRadius: '50%',
                background: modelHealth?.status === 'HEALTHY' ? '#22c55e' : '#eab308',
                display: 'inline-block',
              }}
            />
            <span style={{ fontSize: '0.8125rem', fontWeight: 600 }}>
              Engine: {modelHealth?.status || 'Active'}
            </span>
          </div>

          <div style={{ fontSize: '0.75rem', color: 'var(--gray-600)' }}>
            <strong>1-Day Horizon:</strong>{' '}
            {modelHealth?.models?.model_1d_loaded ? (
              <span style={{ color: 'var(--success)' }}>RandomForestForecaster (Loaded)</span>
            ) : (
              <span style={{ color: 'var(--gray-500)' }}>Moving Average</span>
            )}
          </div>

          <div style={{ fontSize: '0.75rem', color: 'var(--gray-600)' }}>
            <strong>7-Day Horizon:</strong>{' '}
            {modelHealth?.models?.model_7d_loaded ? (
              <span style={{ color: 'var(--success)' }}>RidgeForecaster (Loaded)</span>
            ) : (
              <span style={{ color: 'var(--gray-500)' }}>Weekly Average</span>
            )}
          </div>

          <div style={{ fontSize: '0.75rem', color: 'var(--gray-600)' }}>
            <strong>Cached SKUs:</strong> {modelHealth?.reference_skus_cached ?? 19}
          </div>
        </div>

        <button
          onClick={loadInitialData}
          title="Reload Model Health"
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--primary)' }}
        >
          <RefreshCw size={14} className={loadingHealth ? 'spin' : ''} />
        </button>
      </div>

      {/* Navigation Sub-Tabs */}
      <div
        style={{
          display: 'flex',
          gap: '4px',
          borderBottom: '1px solid var(--border)',
          marginBottom: '20px',
        }}
      >
        <button
          onClick={() => setActiveTab('forecast')}
          style={{
            padding: '10px 16px',
            border: 'none',
            background: 'none',
            borderBottom: activeTab === 'forecast' ? '2px solid var(--primary)' : '2px solid transparent',
            color: activeTab === 'forecast' ? 'var(--primary)' : 'var(--gray-600)',
            fontWeight: activeTab === 'forecast' ? 700 : 500,
            cursor: 'pointer',
            fontSize: '0.875rem',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          <TrendingUp size={16} />
          Demand Forecasting
        </button>

        <button
          onClick={() => setActiveTab('waste-risk')}
          style={{
            padding: '10px 16px',
            border: 'none',
            background: 'none',
            borderBottom: activeTab === 'waste-risk' ? '2px solid var(--primary)' : '2px solid transparent',
            color: activeTab === 'waste-risk' ? 'var(--primary)' : 'var(--gray-600)',
            fontWeight: activeTab === 'waste-risk' ? 700 : 500,
            cursor: 'pointer',
            fontSize: '0.875rem',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          <ShieldAlert size={16} />
          Waste-Risk Assessment
        </button>

        <button
          onClick={() => setActiveTab('reorders')}
          style={{
            padding: '10px 16px',
            border: 'none',
            background: 'none',
            borderBottom: activeTab === 'reorders' ? '2px solid var(--primary)' : '2px solid transparent',
            color: activeTab === 'reorders' ? 'var(--primary)' : 'var(--gray-600)',
            fontWeight: activeTab === 'reorders' ? 700 : 500,
            cursor: 'pointer',
            fontSize: '0.875rem',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          <Truck size={16} />
          Smart Reorders & Safety Stock
        </button>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* TAB 1: Demand Forecasting Explorer */}
      {/* ------------------------------------------------------------------ */}
      {activeTab === 'forecast' && (
        <div>
          {/* SKU Selector & Controls */}
          <div
            style={{
              background: '#ffffff',
              borderRadius: '10px',
              border: '1px solid var(--border)',
              padding: '16px',
              marginBottom: '20px',
              display: 'flex',
              gap: '16px',
              alignItems: 'flex-end',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ flex: 1, minWidth: '220px' }}>
              <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 600 }}>
                Select Tracked SKU / Product
              </label>
              <select
                value={selectedSku}
                onChange={(e) => setSelectedSku(e.target.value)}
                className="form-select"
                style={{ fontSize: '0.875rem' }}
              >
                {forecastSummary?.forecasts.map((f) => (
                  <option key={f.sku} value={f.sku}>
                    {f.sku} — {f.product_name} ({f.current_stock} {f.unit} in stock)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 600 }}>
                Horizon Window
              </label>
              <div style={{ display: 'flex', gap: '6px' }}>
                {[7, 14, 28].map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setHorizonDays(days)}
                    className={`btn ${horizonDays === days ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ fontSize: '0.75rem', padding: '6px 12px' }}
                  >
                    {days} Days
                  </button>
                ))}
              </div>
            </div>
          </div>

          {loadingForecast ? (
            <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--gray-500)' }}>
              <RefreshCw size={24} className="spin" style={{ marginBottom: '8px' }} />
              <div>Generating machine learning trajectory...</div>
            </div>
          ) : skuForecast ? (
            <div>
              {/* Metric Highlights */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                  gap: '12px',
                  marginBottom: '20px',
                }}
              >
                <div className="stat-card">
                  <div className="stat-label">Predicted {horizonDays}-Day Demand</div>
                  <div className="stat-value" style={{ color: 'var(--primary)' }}>
                    {skuForecast.predicted_7d_demand.toFixed(1)} {skuForecast.unit}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--gray-500)', marginTop: '4px' }}>
                    Model: {skuForecast.model_name} (v{skuForecast.model_version})
                  </div>
                </div>

                <div className="stat-card">
                  <div className="stat-label">Daily Average Consumption</div>
                  <div className="stat-value">
                    {(skuForecast.predicted_7d_demand / horizonDays).toFixed(2)} {skuForecast.unit}/day
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--gray-500)', marginTop: '4px' }}>
                    Confidence Interval: 80%
                  </div>
                </div>

                <div className="stat-card">
                  <div className="stat-label">Target Product</div>
                  <div style={{ fontSize: '1.125rem', fontWeight: 700, color: 'var(--gray-900)' }}>
                    {skuForecast.product_name}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--gray-500)', marginTop: '4px' }}>
                    SKU: {skuForecast.sku}
                  </div>
                </div>
              </div>

              {/* Trajectory Visual Bars (Pure SVG) */}
              <div
                style={{
                  background: '#ffffff',
                  borderRadius: '10px',
                  border: '1px solid var(--border)',
                  padding: '20px',
                  marginBottom: '20px',
                }}
              >
                <h4 style={{ fontSize: '0.9375rem', fontWeight: 700, marginBottom: '16px' }}>
                  Daily Demand Trajectory & 80% Confidence Interval
                </h4>

                <div style={{ height: '180px', width: '100%', display: 'flex', alignItems: 'flex-end', gap: '12px', paddingBottom: '24px' }}>
                  {skuForecast.daily_forecasts.map((d, idx) => {
                    const maxVal = Math.max(...skuForecast.daily_forecasts.map((f) => f.upper_bound_80), 10);
                    const barHeightPct = Math.min(100, (d.predicted_sales / maxVal) * 100);
                    const upperHeightPct = Math.min(100, (d.upper_bound_80 / maxVal) * 100);

                    return (
                      <div
                        key={idx}
                        style={{
                          flex: 1,
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          height: '100%',
                          justifyContent: 'flex-end',
                          position: 'relative',
                        }}
                      >
                        {/* Upper Bound Marker */}
                        <div
                          title={`Upper 80% CI: ${d.upper_bound_80.toFixed(1)}`}
                          style={{
                            width: '4px',
                            background: '#cbd5e1',
                            height: `${upperHeightPct}%`,
                            position: 'absolute',
                            bottom: 0,
                            borderRadius: '2px',
                            zIndex: 1,
                          }}
                        />

                        {/* Forecast Bar */}
                        <div
                          title={`Predicted: ${d.predicted_sales.toFixed(1)} ${skuForecast.unit}`}
                          style={{
                            width: '28px',
                            background: 'linear-gradient(180deg, #6366f1 0%, #4338ca 100%)',
                            height: `${barHeightPct}%`,
                            borderRadius: '4px 4px 0 0',
                            zIndex: 2,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#ffffff',
                            fontSize: '0.6875rem',
                            fontWeight: 700,
                          }}
                        >
                          {barHeightPct > 25 ? d.predicted_sales.toFixed(0) : ''}
                        </div>

                        {/* Date Label */}
                        <span
                          style={{
                            position: 'absolute',
                            bottom: '-22px',
                            fontSize: '0.6875rem',
                            color: 'var(--gray-500)',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {d.date.slice(5)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Trajectory Table */}
              <div className="table-container">
                <table>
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
                    {skuForecast.daily_forecasts.map((d, idx) => (
                      <tr key={idx}>
                        <td style={{ fontWeight: 600 }}>{d.date}</td>
                        <td style={{ color: 'var(--primary)', fontWeight: 700 }}>
                          {d.predicted_sales.toFixed(2)} {skuForecast.unit}
                        </td>
                        <td style={{ color: 'var(--gray-500)' }}>{d.lower_bound_80.toFixed(2)}</td>
                        <td style={{ color: 'var(--gray-500)' }}>{d.upper_bound_80.toFixed(2)}</td>
                        <td>
                          <span className="badge badge-notice" style={{ fontSize: '0.6875rem' }}>
                            ±{((d.upper_bound_80 - d.lower_bound_80) / 2).toFixed(1)} {skuForecast.unit}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: '40px', color: 'var(--gray-500)' }}>
              No forecast trajectory available for this SKU.
            </div>
          )}
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* TAB 2: Active Waste-Risk Alerts */}
      {/* ------------------------------------------------------------------ */}
      {activeTab === 'waste-risk' && (
        <div>
          {/* Risk Level Filter Controls */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '16px',
              flexWrap: 'wrap',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--gray-700)' }}>
                Minimum Risk Severity:
              </span>
              {['CRITICAL', 'HIGH', 'MEDIUM'].map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setRiskFilter(tier)}
                  className={`btn ${riskFilter === tier ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ fontSize: '0.75rem', padding: '4px 10px' }}
                >
                  {tier}
                </button>
              ))}
            </div>

            <span style={{ fontSize: '0.8125rem', color: 'var(--gray-500)' }}>
              Identified <strong>{wasteAlerts.length}</strong> at-risk inventory items
            </span>
          </div>

          {loadingAlerts ? (
            <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--gray-500)' }}>
              <RefreshCw size={24} className="spin" style={{ marginBottom: '8px' }} />
              <div>Evaluating inventory waste risks...</div>
            </div>
          ) : wasteAlerts.length === 0 ? (
            <div
              style={{
                textAlign: 'center',
                padding: '40px 20px',
                background: '#ffffff',
                borderRadius: '10px',
                border: '1px solid var(--border)',
              }}
            >
              <CheckCircle2 size={36} color="var(--success)" style={{ marginBottom: '10px' }} />
              <h4 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--gray-900)' }}>
                Zero {riskFilter} Spoilage Risks Detected
              </h4>
              <p style={{ fontSize: '0.8125rem', color: 'var(--gray-500)', maxWidth: '420px', margin: '6px auto 0' }}>
                All current stock levels are safely covered by predicted commercial demand before expiration.
              </p>
            </div>
          ) : (
            <div className="table-container">
              <table>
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
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {wasteAlerts.map((alert) => (
                    <tr key={alert.item_id}>
                      <td>
                        <div style={{ fontWeight: 700, color: 'var(--gray-900)' }}>{alert.product_name}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--gray-500)' }}>{alert.sku || 'No SKU'}</div>
                      </td>
                      <td style={{ fontWeight: 600 }}>
                        {alert.current_stock.toFixed(1)} {alert.unit}
                      </td>
                      <td
                        style={{
                          fontWeight: 700,
                          color: alert.days_to_expiry <= 2 ? 'var(--danger)' : 'var(--warning)',
                        }}
                      >
                        {alert.days_to_expiry.toFixed(1)}d
                      </td>
                      <td style={{ color: 'var(--gray-600)' }}>
                        {alert.predicted_demand_to_expiry.toFixed(1)} {alert.unit}
                      </td>
                      <td style={{ fontWeight: 700, color: 'var(--danger)' }}>
                        {alert.expected_surplus.toFixed(1)} {alert.unit}
                      </td>
                      <td style={{ fontWeight: 700 }}>${alert.value_at_risk.toFixed(2)}</td>
                      <td>
                        <span
                          className={`badge ${
                            alert.risk_tier === 'CRITICAL'
                              ? 'badge-critical'
                              : alert.risk_tier === 'HIGH'
                              ? 'badge-warning'
                              : 'badge-notice'
                          }`}
                        >
                          {alert.risk_tier}
                        </span>
                      </td>
                      <td style={{ fontSize: '0.75rem', maxWidth: '200px' }}>
                        {alert.recommended_action.replace(/_/g, ' ')}
                      </td>
                      <td>
                        {onNavigateToSurplus && (
                          <button
                            onClick={onNavigateToSurplus}
                            className="btn btn-secondary"
                            style={{ fontSize: '0.6875rem', padding: '4px 8px', display: 'flex', alignItems: 'center', gap: '4px' }}
                          >
                            <HeartHandshake size={12} />
                            List Surplus
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* TAB 3: Smart Reorder Recommendations Engine */}
      {/* ------------------------------------------------------------------ */}
      {activeTab === 'reorders' && (
        <div>
          <div style={{ marginBottom: '16px', fontSize: '0.8125rem', color: 'var(--gray-600)' }}>
            Dynamic replenishment engine combining lead-time velocity, safety stock calculation, and <strong>anti-waste expiry risk suppression guards</strong>.
          </div>

          {loadingReorders ? (
            <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--gray-500)' }}>
              <RefreshCw size={24} className="spin" style={{ marginBottom: '8px' }} />
              <div>Computing safety stock and reorder targets...</div>
            </div>
          ) : reorders.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px', background: '#ffffff', borderRadius: '10px', border: '1px solid var(--border)' }}>
              <Package size={36} color="var(--gray-400)" style={{ marginBottom: '10px' }} />
              <h4 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--gray-900)' }}>
                No Replenishment Reorders Required
              </h4>
              <p style={{ fontSize: '0.8125rem', color: 'var(--gray-500)', maxWidth: '420px', margin: '6px auto 0' }}>
                All current inventory positions satisfy target safety stock margins.
              </p>
            </div>
          ) : (
            <div className="table-container">
              <table>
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
                  {reorders.map((r) => (
                    <tr key={r.item_id}>
                      <td>
                        <div style={{ fontWeight: 700, color: 'var(--gray-900)' }}>{r.product_name}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--gray-500)' }}>{r.sku || 'No SKU'}</div>
                      </td>
                      <td style={{ fontWeight: 600 }}>
                        {r.current_stock.toFixed(1)} {r.unit}
                      </td>
                      <td style={{ color: 'var(--gray-600)' }}>
                        {r.predicted_daily_demand.toFixed(2)} {r.unit}/d
                      </td>
                      <td style={{ color: 'var(--gray-600)' }}>
                        {r.safety_stock.toFixed(1)} {r.unit}
                      </td>
                      <td style={{ fontWeight: 600 }}>
                        {r.reorder_point.toFixed(1)} {r.unit}
                      </td>
                      <td>
                        {r.is_blocked_by_expiry_risk ? (
                          <span style={{ color: 'var(--danger)', fontWeight: 700, fontSize: '0.8125rem' }}>
                            0 (BLOCKED)
                          </span>
                        ) : (
                          <span style={{ color: 'var(--success)', fontWeight: 700, fontSize: '0.875rem' }}>
                            +{r.recommended_quantity.toFixed(1)} {r.unit}
                          </span>
                        )}
                      </td>
                      <td>
                        {r.is_blocked_by_expiry_risk ? (
                          <span className="badge badge-critical" style={{ fontSize: '0.6875rem' }}>
                            REORDER BLOCKED
                          </span>
                        ) : (
                          <span className="badge badge-fresh" style={{ fontSize: '0.6875rem' }}>
                            SAFE TO REORDER
                          </span>
                        )}
                      </td>
                      <td style={{ fontSize: '0.75rem', maxWidth: '240px', color: 'var(--gray-700)' }}>
                        {r.reason}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
