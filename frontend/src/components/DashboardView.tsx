import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BarChart3,
  Bell,
  Boxes,
  Calendar,
  Car,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Clock,
  DollarSign,
  Download,
  HeartHandshake,
  Leaf,
  MoreHorizontal,
  MoreVertical,
  PackageCheck,
  Plus,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trees,
  TrendingUp,
  Truck,
  Upload,
  Users,
} from 'lucide-react';
import { api } from '../services/api';
import {
  BusinessDashboardSummary,
  ExpiryAlertHistory,
  ExpiryEvaluationResponse,
  InventoryItem,
  NgoDashboardSummary,
  StockTransaction,
  SurplusNotification,
  SustainabilityMetrics,
  TimeSeriesResponse,
} from '../types';

type DashboardSection = 'business' | 'ngo' | 'sustainability';
type DateFilter = '7d' | '30d' | '90d' | 'all';
type DonutMode = 'pipeline' | 'expiry';
type TableMode = 'activity' | 'ledger';

interface DashboardViewProps {
  tenantSlug?: string;
  initialSection?: DashboardSection;
  onNavigate: (tab: any) => void;
  onOpenCreateItem: () => void;
}

interface MenuItemOption {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
}

interface AlertFeedItem {
  id: string;
  title: string;
  meta: string;
  timestamp?: string;
  tone: 'red' | 'orange' | 'blue' | 'green' | 'purple';
  icon: React.ReactNode;
  targetTab: string;
}

const formatRelativeTime = (iso?: string): string => {
  if (!iso) return 'Just recorded';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const diffMs = Date.now() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} minute${diffMin === 1 ? '' : 's'} ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hour${diffHr === 1 ? '' : 's'} ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay} day${diffDay === 1 ? '' : 's'} ago`;
  return date.toLocaleDateString();
};

const getStatusChipClass = (status: string): string => {
  const s = (status || '').toUpperCase();
  if (['COMPLETED', 'ACCEPTED', 'APPROVED', 'PICKED_UP', 'COLLECTED', 'DONATED'].includes(s)) {
    return 'chip chip-blue';
  }
  if (['AVAILABLE', 'PENDING', 'REQUESTED', 'FRESH', 'SCHEDULED', 'READY_FOR_PICKUP'].includes(s)) {
    return 'chip chip-green';
  }
  if (['RESERVED', 'WARNING', 'NOTICE', 'RESCHEDULED', 'EXPIRING_SOON'].includes(s)) {
    return 'chip chip-amber';
  }
  if (['CANCELLED', 'REJECTED', 'CRITICAL', 'EXPIRED', 'MISSED', 'DISCARDED'].includes(s)) {
    return 'chip chip-red';
  }
  return 'chip chip-slate';
};

const formatCurrency = (val: number): string => {
  const n = Number(val) || 0;
  return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

interface KpiMenuProps {
  id: string;
  label: string;
  openMenuId: string | null;
  setOpenMenuId: (id: string | null) => void;
  items: MenuItemOption[];
}

const KpiMenuButton: React.FC<KpiMenuProps> = ({ id, label, openMenuId, setOpenMenuId, items }) => {
  const isOpen = openMenuId === id;
  return (
    <div className="kpi-menu-wrap" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        className="kpi-menu-btn"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => setOpenMenuId(isOpen ? null : id)}
      >
        <MoreVertical size={16} />
      </button>
      {isOpen && (
        <div className="popover-menu" role="menu">
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              className="popover-item"
              onClick={() => {
                setOpenMenuId(null);
                item.onClick();
              }}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

const ConcentricDonut: React.FC<{ segments: DonutSegment[]; totalLabel?: string }> = ({
  segments,
  totalLabel = 'Total',
}) => {
  const total = segments.reduce((sum, s) => sum + s.value, 0);
  const maxVal = Math.max(...segments.map((s) => s.value), 1);
  const radii = [74, 58, 42];
  const strokeWidth = 10;

  return (
    <div className="donut-layout">
      <div className="donut-ring-wrap" role="img" aria-label={`Concentric chart total ${total}`}>
        <svg viewBox="0 0 180 180">
          {segments.slice(0, 3).map((seg, idx) => {
            const r = radii[idx];
            const circ = 2 * Math.PI * r;
            // Show proportional arc when data exists; zero leaves clean subtle track only
            const ratio = total > 0 && seg.value > 0 ? Math.max(0.08, Math.min(0.92, seg.value / maxVal)) : 0;
            const dashOffset = circ * (1 - ratio);
            return (
              <g key={seg.label}>
                <circle
                  cx="90"
                  cy="90"
                  r={r}
                  fill="none"
                  stroke="var(--ring-track)"
                  strokeWidth={strokeWidth}
                />
                {ratio > 0 && (
                  <circle
                    cx="90"
                    cy="90"
                    r={r}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={strokeWidth}
                    strokeLinecap="round"
                    strokeDasharray={circ}
                    strokeDashoffset={dashOffset}
                  />
                )}
              </g>
            );
          })}
        </svg>
        <div className="donut-center">
          <div className="donut-total">{total.toLocaleString()}</div>
          <div className="donut-total-label">{totalLabel}</div>
        </div>
      </div>

      <div className="donut-legend">
        {segments.slice(0, 3).map((seg) => (
          <div className="donut-legend-item" key={seg.label}>
            <div className="donut-legend-left">
              <span className="donut-legend-ring" style={{ borderColor: seg.color }} aria-hidden="true" />
              <span className="donut-legend-label">{seg.label}</span>
            </div>
            <span className="donut-legend-value">{seg.value.toLocaleString()}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  tenantSlug,
  initialSection,
  onNavigate,
  onOpenCreateItem,
}) => {
  const isNgoTenant = tenantSlug === 'community-food-bank';
  const [section, setSection] = useState<DashboardSection>(
    initialSection || (isNgoTenant ? 'ngo' : 'business')
  );

  const [dateFilter, setDateFilter] = useState<DateFilter>('30d');
  const [loading, setLoading] = useState<boolean>(true);
  const [exportingCsv, setExportingCsv] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Interactive UI controls
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [donutMode, setDonutMode] = useState<DonutMode>('pipeline');
  const [tableMode, setTableMode] = useState<TableMode>('activity');
  const [tablePage, setTablePage] = useState<number>(1);
  const [ngoPage, setNgoPage] = useState<number>(1);
  const rootRef = useRef<HTMLDivElement>(null);

  // Business state
  const [businessSummary, setBusinessSummary] = useState<BusinessDashboardSummary | null>(null);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [expiryData, setExpiryData] = useState<ExpiryEvaluationResponse | null>(null);
  const [recentTransactions, setRecentTransactions] = useState<StockTransaction[]>([]);
  const [alertHistory, setAlertHistory] = useState<ExpiryAlertHistory[]>([]);
  const [surplusNotifications, setSurplusNotifications] = useState<SurplusNotification[]>([]);

  // NGO state
  const [ngoSummary, setNgoSummary] = useState<NgoDashboardSummary | null>(null);

  // Sustainability state
  const [sustainability, setSustainability] = useState<SustainabilityMetrics | null>(null);
  const [timeSeries, setTimeSeries] = useState<TimeSeriesResponse | null>(null);

  // Sync initialSection prop if parent switches mode
  useEffect(() => {
    if (initialSection) {
      setSection(initialSection);
    }
  }, [initialSection]);

  // Close menus on outside click or Escape
  useEffect(() => {
    const handleOutsideClick = () => setOpenMenuId(null);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuId(null);
    };
    window.addEventListener('click', handleOutsideClick);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('click', handleOutsideClick);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const calculateDateRange = (filter: DateFilter): { date_from?: string; date_to?: string } => {
    const today = new Date();
    const toIso = (d: Date) => d.toISOString().split('T')[0];
    const date_to = toIso(today);

    if (filter === 'all') return {};
    const d = new Date();
    if (filter === '7d') d.setDate(d.getDate() - 7);
    if (filter === '30d') d.setDate(d.getDate() - 30);
    if (filter === '90d') d.setDate(d.getDate() - 90);
    return { date_from: toIso(d), date_to };
  };

  const loadData = async () => {
    setLoading(true);
    setError(null);

    const dates = calculateDateRange(dateFilter);

    try {
      if (section === 'business') {
        const [biz, invRes, expRes, alertsRes, notifsRes] = await Promise.all([
          api.getBusinessDashboardSummary().catch(() => null),
          api.listInventory({ size: 100 }).catch(() => ({ data: [], pagination: { total: 0 } })),
          api.getExpiringInventory('ALL_AT_RISK').catch(() => null),
          api.getAlertHistory().catch(() => []),
          api.getSurplusNotifications().catch(() => []),
        ]);

        if (biz) setBusinessSummary(biz);
        setItems(invRes.data);
        setTotalCount(invRes.pagination.total);
        setExpiryData(expRes);
        setAlertHistory(alertsRes);
        setSurplusNotifications(notifsRes);

        // Fetch recent ledger transactions
        const txPromises = invRes.data.slice(0, 5).map((item) =>
          api.getItemTransactions(item.id).catch(() => [])
        );
        const allTxLists = await Promise.all(txPromises);
        const flattened = allTxLists.flat().sort((a, b) => (b.created_at > a.created_at ? 1 : -1));
        setRecentTransactions(flattened.slice(0, 20));
        setTablePage(1);
      } else if (section === 'ngo') {
        const ngo = await api.getNgoDashboardSummary();
        setNgoSummary(ngo);
        setNgoPage(1);
      } else if (section === 'sustainability') {
        const [sust, ts] = await Promise.all([
          api.getSustainabilityMetrics(dates),
          api.getTimeSeriesAnalytics({ ...dates, interval: 'daily' }),
        ]);
        setSustainability(sust);
        setTimeSeries(ts);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load dashboard metrics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [section, dateFilter, tenantSlug]);

  const handleExportCsv = async () => {
    setExportingCsv(true);
    try {
      const dates = calculateDateRange(dateFilter);
      const blob = await api.exportSustainabilityCsv(dates);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `redistribution_sustainability_report_${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(`Export failed: ${err.message}`);
    } finally {
      setExportingCsv(false);
    }
  };

  // Real derived values for Business view
  const totalStockValue =
    businessSummary?.total_stock_value ??
    items.reduce((acc, curr) => acc + Number(curr.current_quantity) * Number(curr.cost_per_unit), 0);
  const totalSkus = businessSummary?.total_inventory_items ?? totalCount;
  const criticalCount = expiryData ? expiryData.summary.critical_count : 0;
  const expiredCount = expiryData ? expiryData.summary.expired_count : 0;
  const warningCount = expiryData ? expiryData.summary.warning_count : 0;
  const noticeCount = expiryData ? expiryData.summary.notice_count : 0;
  const freshCount = expiryData ? expiryData.summary.fresh_count : 0;
  const atRiskValue = expiryData ? expiryData.summary.total_at_risk_value : 0;
  const expiringSoonCount = businessSummary?.items_expiring_soon_count ?? criticalCount + warningCount;
  const highRiskCount = businessSummary?.high_risk_items_count ?? criticalCount;

  const activeListings = businessSummary?.active_surplus_listings_count ?? 0;
  const pendingClaims = businessSummary?.pending_claims_count ?? 0;
  const upcomingPickups = businessSummary?.upcoming_pickups_count ?? 0;
  const completedTransfers = businessSummary?.completed_transfers_count ?? 0;
  const rescuedValue = businessSummary?.total_value_rescued ?? 0;

  // Donut segments (switches cleanly between Surplus Pipeline & Expiry Horizon)
  const donutSegments: DonutSegment[] = useMemo(() => {
    if (donutMode === 'pipeline') {
      return [
        { label: 'Active Listings', value: activeListings, color: 'var(--ring-indigo)' },
        { label: 'Incoming Claims', value: pendingClaims, color: 'var(--ring-blue)' },
        { label: 'Scheduled Pickups', value: upcomingPickups, color: 'var(--ring-teal)' },
      ];
    }
    return [
      { label: 'Fresh Stock', value: freshCount, color: 'var(--ring-indigo)' },
      { label: 'Notice / Warning', value: noticeCount + warningCount, color: 'var(--ring-blue)' },
      { label: 'Critical / Expired', value: criticalCount + expiredCount, color: 'var(--ring-teal)' },
    ];
  }, [donutMode, activeListings, pendingClaims, upcomingPickups, freshCount, noticeCount, warningCount, criticalCount, expiredCount]);

  // Risk tier progress bars from real expiry evaluation counts
  const riskBars = useMemo(() => {
    const rows = [
      { label: 'Fresh / Low Risk', value: freshCount, fillClass: 'progress-fill-purple' },
      { label: 'Notice / Medium', value: noticeCount, fillClass: 'progress-fill-yellow' },
      { label: 'Warning / High', value: warningCount, fillClass: 'progress-fill-coral' },
      { label: 'Critical / Expired', value: criticalCount + expiredCount, fillClass: 'progress-fill-navy' },
    ];
    const maxVal = Math.max(...rows.map((r) => r.value), 1);
    return rows.map((r) => ({
      ...r,
      pct: r.value > 0 ? Math.max(4, (r.value / maxVal) * 100) : 0,
    }));
  }, [freshCount, noticeCount, warningCount, criticalCount, expiredCount]);

  // Combined real alerts & notifications list
  const alertFeed: AlertFeedItem[] = useMemo(() => {
    const combined: Array<AlertFeedItem & { sortMs: number }> = [];

    surplusNotifications.forEach((n) => {
      const ts = new Date(n.created_at).getTime();
      combined.push({
        id: `notif-${n.id}`,
        title: n.title,
        meta: n.message,
        timestamp: n.created_at,
        tone: n.is_read ? 'blue' : 'green',
        icon: <Bell size={16} />,
        targetTab: 'surplus',
        sortMs: Number.isNaN(ts) ? 0 : ts,
      });
    });

    alertHistory.forEach((a) => {
      const ts = new Date(a.created_at).getTime();
      const lvl = (a.alert_level || '').toUpperCase();
      combined.push({
        id: `alert-${a.id}`,
        title: a.item_name || `Expiry Alert (${a.alert_level})`,
        meta: `${a.alert_level} · ${a.days_remaining <= 0 ? 'Expired' : `${a.days_remaining}d left`}`,
        timestamp: a.created_at,
        tone: lvl === 'CRITICAL' || lvl === 'EXPIRED' ? 'red' : lvl === 'WARNING' ? 'orange' : 'purple',
        icon: lvl === 'CRITICAL' || lvl === 'EXPIRED' ? <AlertTriangle size={16} /> : <Clock size={16} />,
        targetTab: 'expiry',
        sortMs: Number.isNaN(ts) ? 0 : ts,
      });
    });

    if (combined.length === 0 && expiryData?.items?.length) {
      expiryData.items.slice(0, 5).forEach((it) => {
        const lvl = (it.alert_level || '').toUpperCase();
        combined.push({
          id: `exp-${it.item_id}`,
          title: it.name,
          meta: `${it.current_quantity} ${it.unit} · ${it.days_remaining <= 0 ? 'Expired' : `${it.days_remaining}d left`}`,
          timestamp: expiryData.evaluated_at,
          tone: lvl === 'CRITICAL' || lvl === 'EXPIRED' ? 'red' : 'orange',
          icon: <AlertTriangle size={16} />,
          targetTab: 'expiry',
          sortMs: new Date(expiryData.evaluated_at).getTime() || 0,
        });
      });
    }

    return combined.sort((a, b) => b.sortMs - a.sortMs).slice(0, 6);
  }, [surplusNotifications, alertHistory, expiryData]);

  // Business table pagination (5 rows per page)
  const activityRows = businessSummary?.recent_activity ?? [];
  const hasActivity = activityRows.length > 0;
  const activeTableMode: TableMode = tableMode === 'activity' && !hasActivity && recentTransactions.length > 0 ? 'ledger' : tableMode;
  const pageSize = 5;
  const currentRowsCount = activeTableMode === 'activity' ? activityRows.length : recentTransactions.length;
  const totalPages = Math.max(1, Math.ceil(currentRowsCount / pageSize));
  const safePage = Math.min(tablePage, totalPages);
  const pagedActivity = activityRows.slice((safePage - 1) * pageSize, safePage * pageSize);
  const pagedTransactions = recentTransactions.slice((safePage - 1) * pageSize, safePage * pageSize);

  // NGO recent claims pagination
  const ngoClaims = ngoSummary?.recent_claims ?? [];
  const ngoTotalPages = Math.max(1, Math.ceil(ngoClaims.length / pageSize));
  const safeNgoPage = Math.min(ngoPage, ngoTotalPages);
  const pagedNgoClaims = ngoClaims.slice((safeNgoPage - 1) * pageSize, safeNgoPage * pageSize);

  return (
    <div className="page-stack" ref={rootRef}>
      {/* Compact Section Switcher & Context Bar */}
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', minWidth: 0 }}>
          <span className={`chip ${isNgoTenant ? 'chip-blue' : 'chip-green'}`}>
            {isNgoTenant ? 'NGO Context' : 'Commercial Food Business'}
          </span>
          <span className="page-subtitle">
            {section === 'business' && 'Live double-entry inventory ledger, risk tiers & surplus workflow.'}
            {section === 'ngo' && 'Food bank intake, matched donations & pickup logistics.'}
            {section === 'sustainability' && 'EPA WARM v15 carbon avoidance & Feeding America meal metrics.'}
          </span>
        </div>

        <div className="page-actions">
          <div className="segmented-control" role="tablist" aria-label="Dashboard perspective">
            <button
              type="button"
              role="tab"
              aria-selected={section === 'business'}
              onClick={() => setSection('business')}
              className={`segmented-btn ${section === 'business' ? 'active' : ''}`}
            >
              <Boxes size={14} /> Business
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={section === 'ngo'}
              onClick={() => setSection('ngo')}
              className={`segmented-btn ${section === 'ngo' ? 'active' : ''}`}
            >
              <HeartHandshake size={14} /> NGO Portal
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={section === 'sustainability'}
              onClick={() => setSection('sustainability')}
              className={`segmented-btn ${section === 'sustainability' ? 'active' : ''}`}
            >
              <BarChart3 size={14} /> Sustainability
            </button>
          </div>
          <button
            type="button"
            onClick={loadData}
            aria-label="Refresh dashboard metrics"
            title="Refresh current metrics"
            className="icon-btn"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Error banner */}
      {error && (
        <div className="banner banner-danger" role="alert">
          <AlertCircle size={18} />
          <span>
            <strong>Error loading dashboard:</strong> {error}
          </span>
        </div>
      )}

      {/* Frosted-Glass Loading Skeletons */}
      {loading && (
        <div className="grid-dashboard-shell" aria-busy="true" aria-label="Loading dashboard metrics">
          <div className="dashboard-left-col">
            <div className="grid-kpi-3">
              {[0, 1, 2].map((i) => (
                <div className="skeleton-card" key={i}>
                  <div className="skeleton skeleton-circle" style={{ borderRadius: '14px' }} />
                  <div className="skeleton skeleton-title" style={{ width: '55%' }} />
                  <div className="skeleton skeleton-line" style={{ width: '75%' }} />
                </div>
              ))}
            </div>
            <div className="grid-mid-split">
              <div className="skeleton-card" style={{ minHeight: '220px', justifyContent: 'center' }}>
                <div className="skeleton skeleton-line" style={{ width: '40%' }} />
                <div style={{ display: 'flex', gap: '20px', alignItems: 'center', marginTop: '10px' }}>
                  <div className="skeleton skeleton-circle" style={{ width: '132px', height: '132px' }} />
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div className="skeleton skeleton-line" />
                    <div className="skeleton skeleton-line" />
                    <div className="skeleton skeleton-line" style={{ width: '80%' }} />
                  </div>
                </div>
              </div>
              <div className="skeleton-card" style={{ minHeight: '220px' }}>
                <div className="skeleton skeleton-line" style={{ width: '50%' }} />
                <div className="skeleton skeleton-line" style={{ height: '42px', marginTop: '8px' }} />
                <div className="skeleton skeleton-line" style={{ height: '42px', marginTop: '8px' }} />
              </div>
            </div>
            <div className="skeleton-card" style={{ minHeight: '240px' }}>
              <div className="skeleton skeleton-title" style={{ width: '35%' }} />
              <div className="skeleton skeleton-line" style={{ height: '38px' }} />
              <div className="skeleton skeleton-line" style={{ height: '38px' }} />
              <div className="skeleton skeleton-line" style={{ height: '38px' }} />
            </div>
          </div>
          <div className="dashboard-right-col">
            <div className="skeleton-card" style={{ minHeight: '240px' }}>
              <div className="skeleton skeleton-title" style={{ width: '60%' }} />
              <div className="skeleton skeleton-line" />
              <div className="skeleton skeleton-line" />
              <div className="skeleton skeleton-line" />
              <div className="skeleton skeleton-line" />
            </div>
            <div className="skeleton-card" style={{ minHeight: '280px' }}>
              <div className="skeleton skeleton-title" style={{ width: '55%' }} />
              {[0, 1, 2, 3].map((i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div className="skeleton skeleton-circle" />
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div className="skeleton skeleton-line" style={{ width: '75%' }} />
                    <div className="skeleton skeleton-line" style={{ width: '45%' }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SECTION 1: BUSINESS OPERATIONS VIEW (Matches Reference Glass Layout)  */}
      {/* ===================================================================== */}
      {!loading && section === 'business' && (
        <div className="page-stack">
          {/* Critical Expiry Alert Banner */}
          {(criticalCount > 0 || expiredCount > 0) && (
            <div className="banner banner-danger" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                <div className="icon-square icon-square-sm icon-red">
                  <AlertCircle size={18} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--danger)' }}>
                    Action Required: {criticalCount} Critical &amp; {expiredCount} Expired Lots Detected
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-primary)' }}>
                    At-risk food value: ${formatCurrency(atRiskValue)}. Flag items for NGO donation hold or markdown.
                  </div>
                </div>
              </div>
              <button type="button" className="btn btn-danger btn-sm" onClick={() => onNavigate('expiry')}>
                Review At-Risk Stock
              </button>
            </div>
          )}

          {/* Reference 2-Column Desktop Grid (~70% Left / ~30% Right) */}
          <div className="grid-dashboard-shell">
            {/* LEFT COLUMN */}
            <div className="dashboard-left-col">
              {/* Row 1: 3 Primary KPI Cards */}
              <div className="grid-kpi-3">
                <div className="kpi-card">
                  <div className="kpi-card-top">
                    <div className="icon-square icon-blue">
                      <Boxes size={20} />
                    </div>
                    <KpiMenuButton
                      id="kpi-stock"
                      label="Total stock actions"
                      openMenuId={openMenuId}
                      setOpenMenuId={setOpenMenuId}
                      items={[
                        { label: 'View Inventory Stock', icon: <Boxes size={14} />, onClick: () => onNavigate('inventory') },
                        { label: 'Add Inventory Item', icon: <Plus size={14} />, onClick: onOpenCreateItem },
                      ]}
                    />
                  </div>
                  <div>
                    <div className="kpi-value">{totalSkus.toLocaleString()}</div>
                    <div className="kpi-label">Total Stock SKUs</div>
                  </div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-card-top">
                    <div className="icon-square icon-orange">
                      <DollarSign size={20} />
                    </div>
                    <KpiMenuButton
                      id="kpi-value"
                      label="Inventory valuation actions"
                      openMenuId={openMenuId}
                      setOpenMenuId={setOpenMenuId}
                      items={[
                        { label: 'Inspect Stock Valuation', icon: <Boxes size={14} />, onClick: () => onNavigate('inventory') },
                        { label: 'Sustainability Report', icon: <BarChart3 size={14} />, onClick: () => setSection('sustainability') },
                      ]}
                    />
                  </div>
                  <div>
                    <div className="kpi-value">${formatCurrency(totalStockValue)}</div>
                    <div className="kpi-label">Inventory Valuation</div>
                  </div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-card-top">
                    <div className="icon-square icon-green">
                      <Clock size={20} />
                    </div>
                    <KpiMenuButton
                      id="kpi-expiring"
                      label="Expiring soon actions"
                      openMenuId={openMenuId}
                      setOpenMenuId={setOpenMenuId}
                      items={[
                        { label: 'Open Expiry & Alerts', icon: <Clock size={14} />, onClick: () => onNavigate('expiry') },
                        { label: 'Create Surplus Listing', icon: <HeartHandshake size={14} />, onClick: () => onNavigate('surplus') },
                      ]}
                    />
                  </div>
                  <div>
                    <div className="kpi-value">{expiringSoonCount.toLocaleString()}</div>
                    <div className="kpi-label">
                      Expiring Soon · ${formatCurrency(businessSummary?.at_risk_value ?? atRiskValue)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Row 2: Concentric Donut Chart (~60%) + Summary List Card (~40%) */}
              <div className="grid-mid-split">
                <div className="card">
                  <div className="card-header">
                    <div>
                      <h3 className="card-title">
                        {donutMode === 'pipeline' ? 'Surplus Pipeline' : 'Expiry Health'}
                      </h3>
                      <p className="card-subtitle">
                        {donutMode === 'pipeline'
                          ? 'Active listings, incoming claims & scheduled pickups'
                          : 'Distribution across shelf-life risk windows'}
                      </p>
                    </div>
                    <div className="card-arrow-group">
                      <button
                        type="button"
                        className="card-arrow-btn"
                        aria-label="Show surplus pipeline ring chart"
                        onClick={() => setDonutMode('pipeline')}
                        disabled={donutMode === 'pipeline'}
                      >
                        <ChevronLeft size={16} />
                      </button>
                      <button
                        type="button"
                        className="card-arrow-btn"
                        aria-label="Show expiry health ring chart"
                        onClick={() => setDonutMode('expiry')}
                        disabled={donutMode === 'expiry'}
                      >
                        <ChevronRight size={16} />
                      </button>
                    </div>
                  </div>
                  <ConcentricDonut
                    segments={donutSegments}
                    totalLabel={donutMode === 'pipeline' ? 'Total' : 'Lots'}
                  />
                </div>

                <div className="card">
                  <div className="card-header">
                    <h3 className="card-title">Risk &amp; Rescue</h3>
                    <KpiMenuButton
                      id="summary-cat"
                      label="Risk and rescue navigation"
                      openMenuId={openMenuId}
                      setOpenMenuId={setOpenMenuId}
                      items={[
                        { label: 'AI Forecasting & Risk', icon: <TrendingUp size={14} />, onClick: () => onNavigate('forecasting') },
                        { label: 'Surplus & NGO Hub', icon: <HeartHandshake size={14} />, onClick: () => onNavigate('surplus') },
                      ]}
                    />
                  </div>
                  <div className="summary-list">
                    <button
                      type="button"
                      className="summary-item"
                      onClick={() => onNavigate('forecasting')}
                      style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'left', width: '100%' }}
                    >
                      <div className="icon-square icon-red">
                        <AlertTriangle size={20} />
                      </div>
                      <div className="summary-item-text">
                        <span className="summary-item-title">High / Critical Risk</span>
                        <span className="summary-item-count">{highRiskCount.toLocaleString()} items flagged</span>
                      </div>
                    </button>

                    <button
                      type="button"
                      className="summary-item"
                      onClick={() => onNavigate('surplus')}
                      style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'left', width: '100%' }}
                    >
                      <div className="icon-square icon-blue">
                        <PackageCheck size={20} />
                      </div>
                      <div className="summary-item-text">
                        <span className="summary-item-title">Completed Rescues</span>
                        <span className="summary-item-count">
                          {completedTransfers.toLocaleString()} · ${formatCurrency(rescuedValue)} saved
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      className="summary-item"
                      onClick={() => onNavigate('surplus')}
                      style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'left', width: '100%' }}
                    >
                      <div className="icon-square icon-green">
                        <HeartHandshake size={20} />
                      </div>
                      <div className="summary-item-text">
                        <span className="summary-item-title">Active Donations</span>
                        <span className="summary-item-count">{activeListings.toLocaleString()} open listings</span>
                      </div>
                    </button>
                  </div>
                </div>
              </div>

              {/* Row 3: Borderless Pill-Zebra Recent Activity / Stock Ledger Table */}
              <div className="table-card">
                <div className="table-card-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                    <h3 className="card-title">
                      {activeTableMode === 'activity' ? 'Recent Surplus Activity' : 'Recent Stock Ledger'}
                    </h3>
                    <div className="segmented-control" role="tablist" aria-label="Recent table view">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTableMode === 'activity'}
                        className={`segmented-btn ${activeTableMode === 'activity' ? 'active' : ''}`}
                        onClick={() => {
                          setTableMode('activity');
                          setTablePage(1);
                        }}
                      >
                        Surplus
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTableMode === 'ledger'}
                        className={`segmented-btn ${activeTableMode === 'ledger' ? 'active' : ''}`}
                        onClick={() => {
                          setTableMode('ledger');
                          setTablePage(1);
                        }}
                      >
                        Ledger
                      </button>
                    </div>
                  </div>
                  <div className="card-arrow-group">
                    <button
                      type="button"
                      className="card-arrow-btn"
                      aria-label="Previous table page"
                      disabled={safePage <= 1}
                      onClick={() => setTablePage((p) => Math.max(1, p - 1))}
                    >
                      <ChevronsLeft size={16} />
                    </button>
                    <button
                      type="button"
                      className="card-arrow-btn"
                      aria-label="Next table page"
                      disabled={safePage >= totalPages}
                      onClick={() => setTablePage((p) => Math.min(totalPages, p + 1))}
                    >
                      <ChevronsRight size={16} />
                    </button>
                  </div>
                </div>

                {activeTableMode === 'activity' ? (
                  activityRows.length === 0 ? (
                    <div className="empty-state">
                      <div className="empty-state-icon">
                        <HeartHandshake size={24} />
                      </div>
                      <div className="empty-state-title">No recent surplus activity yet</div>
                      <p className="empty-state-desc">
                        Listings and NGO claims will appear here once surplus batches are created.
                      </p>
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => onNavigate('surplus')}>
                        Open Surplus Hub
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="table-scroll" style={{ padding: '0 16px 8px' }}>
                        <table className="data-table data-table-pill">
                          <thead>
                            <tr>
                              <th>Listing</th>
                              <th>Type</th>
                              <th>Quantity</th>
                              <th>Status</th>
                              <th style={{ textAlign: 'right' }}>Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {pagedActivity.map((act) => (
                              <tr key={act.id}>
                                <td>
                                  <div style={{ fontWeight: 600, color: 'var(--text-heading)' }}>
                                    {act.listing_title}
                                  </div>
                                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                                    {formatRelativeTime(act.created_at)}
                                  </div>
                                </td>
                                <td>{act.type}</td>
                                <td style={{ fontWeight: 600 }}>
                                  {act.claimed_quantity} {act.unit}
                                </td>
                                <td>
                                  <span className={getStatusChipClass(act.status)}>{act.status}</span>
                                </td>
                                <td style={{ textAlign: 'right' }}>
                                  <button
                                    type="button"
                                    className="card-arrow-btn"
                                    aria-label={`Open surplus hub for ${act.listing_title}`}
                                    onClick={() => onNavigate('surplus')}
                                  >
                                    <MoreHorizontal size={16} />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {totalPages > 1 && (
                        <div className="pagination">
                          <span className="pagination-info">
                            Page {safePage} of {totalPages} · {activityRows.length} entries
                          </span>
                          <div className="pagination-controls">
                            <button
                              type="button"
                              className="page-btn"
                              aria-label="Previous page"
                              disabled={safePage <= 1}
                              onClick={() => setTablePage((p) => Math.max(1, p - 1))}
                            >
                              <ChevronLeft size={14} /> Prev
                            </button>
                            <button
                              type="button"
                              className="page-btn"
                              aria-label="Next page"
                              disabled={safePage >= totalPages}
                              onClick={() => setTablePage((p) => Math.min(totalPages, p + 1))}
                            >
                              Next <ChevronRight size={14} />
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  )
                ) : recentTransactions.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-state-icon">
                      <Boxes size={24} />
                    </div>
                    <div className="empty-state-title">No stock ledger entries yet</div>
                    <p className="empty-state-desc">
                      Double-entry adjustments will be recorded here as inventory moves.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="table-scroll" style={{ padding: '0 16px 8px' }}>
                      <table className="data-table data-table-pill">
                        <thead>
                          <tr>
                            <th>Timestamp</th>
                            <th>Type</th>
                            <th>Delta</th>
                            <th>Before → After</th>
                            <th>Reason</th>
                          </tr>
                        </thead>
                        <tbody>
                          {pagedTransactions.map((tx) => (
                            <tr key={tx.id}>
                              <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                                {new Date(tx.created_at).toLocaleString()}
                              </td>
                              <td>
                                <span className="chip chip-blue">{tx.transaction_type}</span>
                              </td>
                              <td
                                style={{
                                  fontWeight: 700,
                                  color: tx.quantity_change >= 0 ? 'var(--success)' : 'var(--danger)',
                                }}
                              >
                                {tx.quantity_change > 0 ? `+${tx.quantity_change}` : tx.quantity_change}
                              </td>
                              <td style={{ fontSize: '0.8rem', whiteSpace: 'nowrap' }}>
                                {tx.quantity_before} → <strong>{tx.quantity_after}</strong>
                              </td>
                              <td style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                                {tx.reason || tx.reference_type || 'System adjustment'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {totalPages > 1 && (
                      <div className="pagination">
                        <span className="pagination-info">
                          Page {safePage} of {totalPages} · {recentTransactions.length} transactions
                        </span>
                        <div className="pagination-controls">
                          <button
                            type="button"
                            className="page-btn"
                            aria-label="Previous page"
                            disabled={safePage <= 1}
                            onClick={() => setTablePage((p) => Math.max(1, p - 1))}
                          >
                            <ChevronLeft size={14} /> Prev
                          </button>
                          <button
                            type="button"
                            className="page-btn"
                            aria-label="Next page"
                            disabled={safePage >= totalPages}
                            onClick={() => setTablePage((p) => Math.min(totalPages, p + 1))}
                          >
                            Next <ChevronRight size={14} />
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* RIGHT COLUMN */}
            <div className="dashboard-right-col">
              {/* Top Card: Waste Risk Tiers Progress Bars */}
              <div className="card">
                <div className="card-header">
                  <h3 className="card-title">Waste Risk Tiers</h3>
                  <KpiMenuButton
                    id="risk-bars"
                    label="Waste risk tier actions"
                    openMenuId={openMenuId}
                    setOpenMenuId={setOpenMenuId}
                    items={[
                      { label: 'Run Expiry Check', icon: <Clock size={14} />, onClick: () => onNavigate('expiry') },
                      { label: 'AI Waste Risk View', icon: <TrendingUp size={14} />, onClick: () => onNavigate('forecasting') },
                    ]}
                  />
                </div>
                {!expiryData && totalSkus === 0 ? (
                  <div className="empty-state" style={{ padding: '20px 8px' }}>
                    <div className="empty-state-title">No risk evaluation yet</div>
                    <p className="empty-state-desc">Add inventory items to evaluate shelf-life risk tiers.</p>
                  </div>
                ) : (
                  <>
                    <div className="progress-list">
                      {riskBars.map((bar) => (
                        <div className="progress-item" key={bar.label}>
                          <div className="progress-header">
                            <span className="progress-label">{bar.label}</span>
                            <span className="progress-value">{bar.value.toLocaleString()}</span>
                          </div>
                          <div
                            className="progress-track"
                            role="progressbar"
                            aria-valuenow={bar.value}
                            aria-valuemin={0}
                            aria-valuemax={Math.max(...riskBars.map((r) => r.value), 1)}
                            aria-label={bar.label}
                          >
                            <div className={`progress-fill ${bar.fillClass}`} style={{ width: `${bar.pct}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="progress-footnote">
                      {expiryData?.evaluated_at
                        ? `*Updated ${formatRelativeTime(expiryData.evaluated_at)}`
                        : '*Live ledger summary'}
                    </div>
                  </>
                )}
              </div>

              {/* Bottom Card: Recent Alerts & Notifications */}
              <div className="card">
                <div className="card-header">
                  <h3 className="card-title">Recent Alerts</h3>
                  <KpiMenuButton
                    id="recent-alerts"
                    label="Recent alerts actions"
                    openMenuId={openMenuId}
                    setOpenMenuId={setOpenMenuId}
                    items={[
                      { label: 'View All Expiry Alerts', icon: <Clock size={14} />, onClick: () => onNavigate('expiry') },
                      { label: 'Surplus Notifications', icon: <Bell size={14} />, onClick: () => onNavigate('surplus') },
                    ]}
                  />
                </div>
                {alertFeed.length === 0 ? (
                  <div className="empty-state" style={{ padding: '24px 8px' }}>
                    <div className="empty-state-icon">
                      <CheckCircle2 size={22} />
                    </div>
                    <div className="empty-state-title">All caught up</div>
                    <p className="empty-state-desc">No recent expiry alerts or surplus notifications.</p>
                  </div>
                ) : (
                  <div className="alert-list">
                    {alertFeed.map((item) => (
                      <button
                        type="button"
                        key={item.id}
                        className="alert-row"
                        onClick={() => onNavigate(item.targetTab)}
                        style={{ width: '100%', textAlign: 'left', cursor: 'pointer', background: 'transparent' }}
                      >
                        <div className={`icon-circle icon-${item.tone}`}>{item.icon}</div>
                        <div className="alert-row-content">
                          <div className="alert-row-title truncate">{item.title}</div>
                          <div className="alert-row-time">{formatRelativeTime(item.timestamp)}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Quick Action Shortcuts Row */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
              gap: '12px',
            }}
          >
            {[
              { tab: 'surplus', title: 'Surplus & Claims Hub', desc: 'Earmark stock & review NGOs', icon: <HeartHandshake size={18} />, tone: 'green' },
              { tab: 'expiry', title: 'Expiry Engine', desc: 'Evaluate waste horizons', icon: <Clock size={18} />, tone: 'red' },
              { tab: 'scanner', title: 'Barcode / QR Scan', desc: 'Camera & manual SKU lookup', icon: <QrCode size={18} />, tone: 'blue' },
              { tab: 'forecasting', title: 'AI Forecasting & Risk', desc: 'ML demand & smart reorders', icon: <TrendingUp size={18} />, tone: 'purple' },
              { tab: 'csv', title: 'CSV Bulk Import', desc: 'Preview & partial commit', icon: <Upload size={18} />, tone: 'orange' },
            ].map((action) => (
              <button
                type="button"
                key={action.tab}
                onClick={() => onNavigate(action.tab)}
                className="card"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  cursor: 'pointer',
                  textAlign: 'left',
                  padding: '14px 16px',
                }}
              >
                <div className={`icon-square icon-square-sm icon-${action.tone}`}>{action.icon}</div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: '0.84rem', color: 'var(--text-heading)' }}>
                    {action.title}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{action.desc}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SECTION 2: NGO RECIPIENT PORTAL VIEW                                  */}
      {/* ===================================================================== */}
      {!loading && section === 'ngo' && !ngoSummary && (
        <div className="card">
          <div className="empty-state">
            <div className="empty-state-icon">
              <HeartHandshake size={24} />
            </div>
            <div className="empty-state-title">NGO summary unavailable</div>
            <p className="empty-state-desc">
              Switch to an NGO tenant or verify authentication to inspect recipient portal metrics.
            </p>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setSection('business')}>
              Back to Business View
            </button>
          </div>
        </div>
      )}

      {!loading && section === 'ngo' && ngoSummary && (
        <div className="page-stack">
          {/* Frosted NGO Profile Header */}
          <div className="glass-card-strong">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0 }}>
                <div className="icon-square icon-square-lg icon-blue">
                  <HeartHandshake size={24} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <h3 className="card-title" style={{ fontSize: '1.15rem' }}>
                      {ngoSummary.organization_name}
                    </h3>
                    <span className={`chip ${ngoSummary.is_verified ? 'chip-green' : 'chip-amber'}`}>
                      {ngoSummary.is_verified ? <ShieldCheck size={12} /> : <Clock size={12} />}
                      {ngoSummary.is_verified ? 'Verified Recipient' : 'Verification Pending'}
                    </span>
                  </div>
                  <p className="card-subtitle">
                    {ngoSummary.organization_type} · Service Radius: <strong>{ngoSummary.service_radius_km} km</strong>
                  </p>
                  {ngoSummary.storage_facilities.length > 0 && (
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '8px' }}>
                      {ngoSummary.storage_facilities.map((fac) => (
                        <span key={fac} className="chip chip-slate">
                          {fac}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <button type="button" className="btn btn-primary" onClick={() => onNavigate('surplus')}>
                Browse Surplus Feed
              </button>
            </div>
          </div>

          {/* NGO Operational KPIs */}
          <div className="grid-kpi">
            <div className="kpi-card">
              <div className="kpi-card-top">
                <div className="icon-square icon-blue">
                  <Sparkles size={20} />
                </div>
              </div>
              <div>
                <div className="kpi-value">{ngoSummary.eligible_surplus_listings_count.toLocaleString()}</div>
                <div className="kpi-label">Available Surplus</div>
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-card-top">
                <div className="icon-square icon-orange">
                  <Clock size={20} />
                </div>
              </div>
              <div>
                <div className="kpi-value">{ngoSummary.pending_claims_count.toLocaleString()}</div>
                <div className="kpi-label">Pending Claims</div>
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-card-top">
                <div className="icon-square icon-green">
                  <PackageCheck size={20} />
                </div>
              </div>
              <div>
                <div className="kpi-value">{ngoSummary.accepted_claims_count.toLocaleString()}</div>
                <div className="kpi-label">Accepted / Ready</div>
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-card-top">
                <div className="icon-square icon-purple">
                  <Truck size={20} />
                </div>
              </div>
              <div>
                <div className="kpi-value">{ngoSummary.upcoming_pickups_count.toLocaleString()}</div>
                <div className="kpi-label">Scheduled Pickups</div>
              </div>
            </div>
          </div>

          {/* Cumulative Impact Card */}
          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Cumulative Food Assistance &amp; Rescue Impact</h3>
                <p className="card-subtitle">Verified handovers received across community programs</p>
              </div>
            </div>
            <div className="grid-kpi">
              <div>
                <div className="kpi-label">Total Food Rescued</div>
                <div className="kpi-value" style={{ fontSize: '1.5rem', marginTop: '4px' }}>
                  {Number(ngoSummary.total_food_rescued_kg || 0).toFixed(1)} <span style={{ fontSize: '0.85rem', fontWeight: 500 }}>kg</span>
                </div>
                {ngoSummary.total_food_rescued_units > 0 && (
                  <div className="card-subtitle">+ {ngoSummary.total_food_rescued_units} discrete units</div>
                )}
              </div>
              <div>
                <div className="kpi-label">Community Meals Served</div>
                <div className="kpi-value" style={{ fontSize: '1.5rem', marginTop: '4px', color: 'var(--success)' }}>
                  {ngoSummary.meals_provided.toLocaleString()}
                </div>
                <div className="card-subtitle">0.42 kg/meal (USDA standard)</div>
              </div>
              <div>
                <div className="kpi-label">Grocery Value Received</div>
                <div className="kpi-value" style={{ fontSize: '1.5rem', marginTop: '4px' }}>
                  ${formatCurrency(ngoSummary.value_received)}
                </div>
                <div className="card-subtitle">Direct budget savings</div>
              </div>
              <div>
                <div className="kpi-label">Completed Intakes</div>
                <div className="kpi-value" style={{ fontSize: '1.5rem', marginTop: '4px' }}>
                  {ngoSummary.completed_collections_count.toLocaleString()}
                </div>
                <div className="card-subtitle">Verified physical handovers</div>
              </div>
            </div>
          </div>

          {/* Recent NGO Claims Table */}
          <div className="table-card">
            <div className="table-card-header">
              <h3 className="card-title">Recent NGO Claim Requests</h3>
              <div className="card-arrow-group">
                <button
                  type="button"
                  className="card-arrow-btn"
                  aria-label="Previous claims page"
                  disabled={safeNgoPage <= 1}
                  onClick={() => setNgoPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronsLeft size={16} />
                </button>
                <button
                  type="button"
                  className="card-arrow-btn"
                  aria-label="Next claims page"
                  disabled={safeNgoPage >= ngoTotalPages}
                  onClick={() => setNgoPage((p) => Math.min(ngoTotalPages, p + 1))}
                >
                  <ChevronsRight size={16} />
                </button>
              </div>
            </div>
            {ngoClaims.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon">
                  <Truck size={24} />
                </div>
                <div className="empty-state-title">No surplus claims placed yet</div>
                <p className="empty-state-desc">Explore the surplus feed to request food donations.</p>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => onNavigate('surplus')}>
                  Browse Surplus Feed
                </button>
              </div>
            ) : (
              <>
                <div className="table-scroll" style={{ padding: '0 16px 8px' }}>
                  <table className="data-table data-table-pill">
                    <thead>
                      <tr>
                        <th>Claim ID</th>
                        <th>Item Description</th>
                        <th>Requested Qty</th>
                        <th>Status</th>
                        <th>Pickup Window</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagedNgoClaims.map((c) => (
                        <tr key={c.claim_id}>
                          <td className="text-mono" style={{ fontSize: '0.75rem' }}>
                            {c.claim_id.slice(0, 8)}...
                          </td>
                          <td style={{ fontWeight: 600, color: 'var(--text-heading)' }}>{c.listing_title}</td>
                          <td>
                            {c.quantity} {c.unit}
                          </td>
                          <td>
                            <span className={getStatusChipClass(c.status)}>{c.status}</span>
                          </td>
                          <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                            {c.pickup_time ? new Date(c.pickup_time).toLocaleString() : 'Pending confirmation'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {ngoTotalPages > 1 && (
                  <div className="pagination">
                    <span className="pagination-info">
                      Page {safeNgoPage} of {ngoTotalPages} · {ngoClaims.length} claims
                    </span>
                    <div className="pagination-controls">
                      <button
                        type="button"
                        className="page-btn"
                        disabled={safeNgoPage <= 1}
                        onClick={() => setNgoPage((p) => Math.max(1, p - 1))}
                      >
                        <ChevronLeft size={14} /> Prev
                      </button>
                      <button
                        type="button"
                        className="page-btn"
                        disabled={safeNgoPage >= ngoTotalPages}
                        onClick={() => setNgoPage((p) => Math.min(ngoTotalPages, p + 1))}
                      >
                        Next <ChevronRight size={14} />
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SECTION 3: SUSTAINABILITY & IMPACT ANALYTICS VIEW                     */}
      {/* ===================================================================== */}
      {!loading && section === 'sustainability' && !sustainability && (
        <div className="card">
          <div className="empty-state">
            <div className="empty-state-icon">
              <Leaf size={24} />
            </div>
            <div className="empty-state-title">Sustainability metrics unavailable</div>
            <p className="empty-state-desc">
              Complete surplus handovers or adjust your reporting range to populate verified impact metrics.
            </p>
          </div>
        </div>
      )}

      {!loading && section === 'sustainability' && sustainability && (
        <div className="page-stack">
          {/* Date Filter & Export Bar */}
          <div className="card" style={{ padding: '14px 18px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <Calendar size={16} color="var(--text-muted)" />
                <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-heading)' }}>
                  Reporting Horizon:
                </span>
                <div className="filter-pills">
                  {(['7d', '30d', '90d', 'all'] as DateFilter[]).map((f) => (
                    <button
                      type="button"
                      key={f}
                      onClick={() => setDateFilter(f)}
                      className={`filter-pill ${dateFilter === f ? 'active' : ''}`}
                    >
                      {f === '7d' && 'Last 7 Days'}
                      {f === '30d' && 'Last 30 Days'}
                      {f === '90d' && 'Last 90 Days'}
                      {f === 'all' && 'All Time'}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={handleExportCsv}
                disabled={exportingCsv}
                className="btn btn-secondary btn-sm"
              >
                <Download size={14} />
                {exportingCsv ? 'Generating CSV...' : 'Export Verified CSV Report'}
              </button>
            </div>
          </div>

          {/* 4 Sustainability KPI Cards */}
          <div className="grid-kpi">
            <div className="kpi-card">
              <div className="kpi-card-top">
                <div className="icon-square icon-green">
                  <Boxes size={20} />
                </div>
              </div>
              <div>
                <div className="kpi-value">
                  {Number(sustainability.total_rescued_weight_kg || 0).toFixed(1)}{' '}
                  <span style={{ fontSize: '0.9rem', fontWeight: 500, color: 'var(--text-muted)' }}>kg</span>
                </div>
                <div className="kpi-label">Verified Food Rescued</div>
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-card-top">
                <div className="icon-square icon-green">
                  <Leaf size={20} />
                </div>
              </div>
              <div>
                <div className="kpi-value" style={{ color: 'var(--success)' }}>
                  {Number(sustainability.co2e_avoided_kg || 0).toFixed(1)}{' '}
                  <span style={{ fontSize: '0.85rem', fontWeight: 500 }}>kg CO₂e</span>
                </div>
                <div className="kpi-label">Avoided GHG Emissions</div>
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-card-top">
                <div className="icon-square icon-blue">
                  <HeartHandshake size={20} />
                </div>
              </div>
              <div>
                <div className="kpi-value">{sustainability.total_meals_provided.toLocaleString()}</div>
                <div className="kpi-label">Meal Equivalents</div>
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-card-top">
                <div className="icon-square icon-orange">
                  <DollarSign size={20} />
                </div>
              </div>
              <div>
                <div className="kpi-value">${formatCurrency(sustainability.total_value_rescued)}</div>
                <div className="kpi-label">
                  Value Rescued · {sustainability.completed_claims_count} transfers
                </div>
              </div>
            </div>
          </div>

          {/* Environmental Equivalencies Card */}
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">
                <Leaf size={18} color="var(--success)" />
                Real-World Environmental Equivalencies (EPA Standard)
              </h3>
            </div>
            <div className="grid-kpi">
              <div className="summary-item">
                <div className="icon-square icon-green">
                  <Trees size={20} />
                </div>
                <div className="summary-item-text">
                  <span className="summary-item-title">
                    {Number(sustainability.equivalencies.trees_planted_equivalent || 0).toFixed(1)} Trees
                  </span>
                  <span className="summary-item-count">Urban seedlings (10 yr)</span>
                </div>
              </div>

              <div className="summary-item">
                <div className="icon-square icon-blue">
                  <Car size={20} />
                </div>
                <div className="summary-item-text">
                  <span className="summary-item-title">
                    {Number(sustainability.equivalencies.passenger_car_miles_avoided || 0).toFixed(0)} mi
                  </span>
                  <span className="summary-item-count">Car miles avoided</span>
                </div>
              </div>

              <div className="summary-item">
                <div className="icon-square icon-purple">
                  <Boxes size={20} />
                </div>
                <div className="summary-item-text">
                  <span className="summary-item-title">{sustainability.participating_businesses_count}</span>
                  <span className="summary-item-count">Donor businesses</span>
                </div>
              </div>

              <div className="summary-item">
                <div className="icon-square icon-orange">
                  <Users size={20} />
                </div>
                <div className="summary-item-text">
                  <span className="summary-item-title">{sustainability.participating_ngos_count}</span>
                  <span className="summary-item-count">Recipient partners</span>
                </div>
              </div>
            </div>
          </div>

          {/* Pure-SVG Time Series Chart */}
          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Food Redistribution Timeline</h3>
                <p className="card-subtitle">Chronological progression of rescued kilograms</p>
              </div>
              <div style={{ display: 'flex', gap: '14px', fontSize: '0.78rem', fontWeight: 600 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-heading)' }}>
                  <span className="donut-legend-ring" style={{ borderColor: 'var(--ring-teal)' }} />
                  Food Rescued (kg)
                </span>
              </div>
            </div>

            {!timeSeries || timeSeries.points.length === 0 ? (
              <div className="empty-state" style={{ padding: '32px 16px' }}>
                <div className="empty-state-icon">
                  <TrendingUp size={24} />
                </div>
                <div className="empty-state-title">No completed redistribution transfers in range</div>
                <p className="empty-state-desc">
                  Once donor claims are marked COMPLETED, verified trend points render automatically.
                </p>
              </div>
            ) : (
              <div className="table-scroll">
                {(() => {
                  const pts = timeSeries.points;
                  const maxKg = Math.max(...pts.map((p) => p.rescued_kg), 10);
                  const width = Math.max(pts.length * 64, 600);
                  const height = 220;
                  const padX = 44;
                  const padY = 28;
                  const plotW = width - padX * 2;
                  const plotH = height - padY * 2;

                  return (
                    <svg width={width} height={height} style={{ display: 'block', margin: '0 auto' }}>
                      {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                        const y = padY + plotH * (1 - ratio);
                        return (
                          <g key={ratio}>
                            <line
                              x1={padX}
                              y1={y}
                              x2={width - padX}
                              y2={y}
                              stroke="var(--table-sep)"
                              strokeDasharray="4,4"
                            />
                            <text
                              x={padX - 8}
                              y={y + 4}
                              fontSize="10"
                              fill="var(--text-muted)"
                              textAnchor="end"
                            >
                              {(maxKg * ratio).toFixed(0)}kg
                            </text>
                          </g>
                        );
                      })}
                      {pts.length > 1 && (
                        <polyline
                          fill="none"
                          stroke="var(--ring-blue)"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          points={pts
                            .map((p, i) => {
                              const x = padX + (i / (pts.length - 1)) * plotW;
                              const y = padY + plotH * (1 - p.rescued_kg / maxKg);
                              return `${x},${y}`;
                            })
                            .join(' ')}
                        />
                      )}
                      {pts.map((p, i) => {
                        const x = pts.length > 1 ? padX + (i / (pts.length - 1)) * plotW : padX + plotW / 2;
                        const y = padY + plotH * (1 - p.rescued_kg / maxKg);
                        return (
                          <g key={p.date}>
                            <circle cx={x} cy={y} r="5" fill="var(--ring-teal)" stroke="#ffffff" strokeWidth="2" />
                            <text x={x} y={height - 8} fontSize="10" fill="var(--text-muted)" textAnchor="middle">
                              {p.date.slice(5)}
                            </text>
                            <title>{`${p.date}: ${p.rescued_kg} kg rescued (${p.meals_provided} meals)`}</title>
                          </g>
                        );
                      })}
                    </svg>
                  );
                })()}
              </div>
            )}
          </div>

          {/* Category Breakdown Progress Bars & Table */}
          <div className="table-card">
            <div className="table-card-header">
              <h3 className="card-title">Redistribution Breakdown by Food Category</h3>
            </div>
            {sustainability.category_breakdown.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-title">No category data available for this range</div>
              </div>
            ) : (
              <div>
                <div className="progress-list" style={{ padding: '0 20px 20px' }}>
                  {sustainability.category_breakdown.map((cat, idx) => {
                    const totalMass = sustainability.total_rescued_weight_kg || 1;
                    const pct = Math.min(100, (cat.rescued_kg / totalMass) * 100);
                    const fills = [
                      'progress-fill-purple',
                      'progress-fill-blue',
                      'progress-fill-coral',
                      'progress-fill-yellow',
                      'progress-fill-navy',
                    ];
                    return (
                      <div className="progress-item" key={cat.category_id}>
                        <div className="progress-header">
                          <span className="progress-label">{cat.category_name}</span>
                          <span className="progress-value">
                            {Number(cat.rescued_kg || 0).toFixed(1)} kg ({pct.toFixed(0)}%)
                          </span>
                        </div>
                        <div className="progress-track">
                          <div className={`progress-fill ${fills[idx % fills.length]}`} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="table-scroll" style={{ padding: '0 16px 16px' }}>
                  <table className="data-table data-table-pill">
                    <thead>
                      <tr>
                        <th>Category</th>
                        <th>Mass Rescued (kg)</th>
                        <th>Units</th>
                        <th>Avoided CO₂e (kg)</th>
                        <th>Meals Provided</th>
                        <th>Value Rescued</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sustainability.category_breakdown.map((cat) => (
                        <tr key={cat.category_id}>
                          <td style={{ fontWeight: 600, color: 'var(--text-heading)' }}>{cat.category_name}</td>
                          <td>{Number(cat.rescued_kg || 0).toFixed(2)}</td>
                          <td>{cat.rescued_units}</td>
                          <td style={{ color: 'var(--success)', fontWeight: 600 }}>{Number(cat.co2e_avoided_kg || 0).toFixed(2)}</td>
                          <td style={{ color: 'var(--info)', fontWeight: 600 }}>{cat.meals_provided}</td>
                          <td style={{ fontWeight: 600 }}>${formatCurrency(cat.value_rescued)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* Environmental Standards Notice */}
          <div className="banner banner-info">
            <Leaf size={16} />
            <span style={{ fontSize: '0.78rem' }}>
              <strong>Methodology &amp; Environmental Standards:</strong> {sustainability.methodology_notes}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
