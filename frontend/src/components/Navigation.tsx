import React from 'react';
import {
  AlertTriangle,
  BarChart3,
  Boxes,
  Brain,
  Building2,
  ChevronDown,
  HeartHandshake,
  Layers,
  LayoutDashboard,
  LucideIcon,
  QrCode,
  RefreshCw,
  Sprout,
  UploadCloud,
  X,
} from 'lucide-react';
import { UserSummary } from '../types';

export type ActiveTab =
  | 'dashboard'
  | 'inventory'
  | 'forecasting'
  | 'scanner'
  | 'expiry'
  | 'csv'
  | 'pos'
  | 'surplus'
  | 'analytics';

export interface NavItemConfig {
  id: ActiveTab;
  label: string;
  title: string;
  subtitle: string;
  icon: LucideIcon;
  keywords: string[];
}

export const NAV_ITEMS: NavItemConfig[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    title: 'Dashboard',
    subtitle: 'Operational overview, stock value, and surplus pipeline',
    icon: LayoutDashboard,
    keywords: ['home', 'overview', 'kpi', 'summary', 'pipeline'],
  },
  {
    id: 'inventory',
    label: 'Inventory Stock',
    title: 'Inventory Stock',
    subtitle: 'Manage perishable batches, quantities, and stock adjustments',
    icon: Boxes,
    keywords: ['stock', 'items', 'products', 'batches', 'sku', 'ledger'],
  },
  {
    id: 'forecasting',
    label: 'AI Forecasting & Risk',
    title: 'AI Forecasting & Risk',
    subtitle: 'Demand predictions, waste risk tiers, and smart reorders',
    icon: Brain,
    keywords: ['ml', 'ai', 'predict', 'demand', 'waste', 'risk', 'reorder'],
  },
  {
    id: 'scanner',
    label: 'Barcode & QR Scan',
    title: 'Barcode & QR Scan',
    subtitle: 'Rapid lookup and stock adjustments via barcode or QR code',
    icon: QrCode,
    keywords: ['scan', 'camera', 'qr', 'barcode', 'lookup'],
  },
  {
    id: 'expiry',
    label: 'Expiry & Alerts',
    title: 'Expiry & Alerts',
    subtitle: 'Threshold rules, expiring batches, and alert acknowledgements',
    icon: AlertTriangle,
    keywords: ['alerts', 'expiring', 'expired', 'critical', 'warning', 'notifications'],
  },
  {
    id: 'csv',
    label: 'CSV Bulk Import',
    title: 'CSV Bulk Import',
    subtitle: 'Validate and ingest inventory sheets with dry-run previews',
    icon: UploadCloud,
    keywords: ['import', 'upload', 'bulk', 'csv', 'spreadsheet'],
  },
  {
    id: 'pos',
    label: 'POS Integrations',
    title: 'POS Integrations',
    subtitle: 'Connect point-of-sale providers and monitor sync runs',
    icon: Layers,
    keywords: ['pos', 'webhook', 'sync', 'integration', 'square', 'shopify'],
  },
  {
    id: 'surplus',
    label: 'Surplus & NGO',
    title: 'Surplus & NGO',
    subtitle: 'Publish surplus listings, match NGOs, and schedule pickups',
    icon: HeartHandshake,
    keywords: ['donation', 'ngo', 'surplus', 'claims', 'pickup', 'rescue'],
  },
  {
    id: 'analytics',
    label: 'Sustainability',
    title: 'Sustainability',
    subtitle: 'Rescued food weight, meals provided, and avoided CO2e impact',
    icon: BarChart3,
    keywords: ['impact', 'co2', 'meals', 'sustainability', 'report', 'export'],
  },
];

export const TENANT_OPTIONS = [
  { slug: 'green-grocer-downtown', label: 'Green Grocer (Tenant A)', shortLabel: 'Green Grocer' },
  { slug: 'artisan-bakery-uptown', label: 'Artisan Bakery (Tenant B)', shortLabel: 'Artisan Bakery' },
  { slug: 'community-food-bank', label: 'Community Food Bank (NGO)', shortLabel: 'Community Food Bank' },
];

interface NavigationProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  tenantSlug: string;
  setTenantSlug: (slug: string) => void;
  currentUser: UserSummary | null;
  onOpenAuthModal: () => void;
  onRefreshData?: () => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  alertCount?: number | null;
}

export const Navigation: React.FC<NavigationProps> = ({
  activeTab,
  setActiveTab,
  tenantSlug,
  setTenantSlug,
  currentUser: _currentUser,
  onOpenAuthModal: _onOpenAuthModal,
  onRefreshData,
  mobileOpen = false,
  onCloseMobile,
  alertCount,
}) => {
  const isNgoMode = tenantSlug === 'community-food-bank' && activeTab === 'dashboard';
  const isSustainabilityMode = activeTab === 'analytics';
  const isBusinessMode = !isNgoMode && !isSustainabilityMode;

  const handleSelectTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    onCloseMobile?.();
  };

  const handleModeSwitch = (mode: 'business' | 'ngo' | 'sustainability') => {
    if (mode === 'business') {
      if (tenantSlug === 'community-food-bank') {
        setTenantSlug('green-grocer-downtown');
      }
      setActiveTab('dashboard');
    } else if (mode === 'ngo') {
      setTenantSlug('community-food-bank');
      setActiveTab('dashboard');
    } else {
      setActiveTab('analytics');
    }
    onCloseMobile?.();
  };

  return (
    <>
      <div
        className={`drawer-backdrop ${mobileOpen ? 'open' : ''}`}
        onClick={onCloseMobile}
        aria-hidden="true"
      />
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`} aria-label="Main navigation">
        {/* Brand Header */}
        <div className="sidebar-brand">
          <div className="sidebar-brand-left">
            <div className="sidebar-logo" aria-hidden="true">
              <Sprout size={24} strokeWidth={1.9} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div className="sidebar-brand-name">Food Waste Rescue</div>
              <div className="sidebar-brand-sub">Surplus &amp; Inventory</div>
            </div>
          </div>
          {onCloseMobile && (
            <button
              type="button"
              className="icon-btn icon-btn-sm sidebar-close-btn"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Portal Mode Switch */}
        <div className="sidebar-section">
          <span className="sidebar-label">Portal Mode</span>
          <div className="mode-switch" role="group" aria-label="Portal mode">
            <button
              type="button"
              className={`mode-switch-btn ${isBusinessMode ? 'active' : ''}`}
              aria-pressed={isBusinessMode}
              onClick={() => handleModeSwitch('business')}
            >
              Business
            </button>
            <button
              type="button"
              className={`mode-switch-btn ${isNgoMode ? 'active' : ''}`}
              aria-pressed={isNgoMode}
              onClick={() => handleModeSwitch('ngo')}
            >
              NGO
            </button>
            <button
              type="button"
              className={`mode-switch-btn ${isSustainabilityMode ? 'active' : ''}`}
              aria-pressed={isSustainabilityMode}
              onClick={() => handleModeSwitch('sustainability')}
            >
              Impact
            </button>
          </div>
        </div>

        {/* Demo Tenant Switcher */}
        <div className="sidebar-section">
          <label htmlFor="tenant-context-select" className="sidebar-label">
            Demo Tenant
          </label>
          <div className="tenant-select-wrap">
            <span className="tenant-select-icon" aria-hidden="true">
              <Building2 size={15} />
            </span>
            <select
              id="tenant-context-select"
              value={tenantSlug}
              onChange={(e) => {
                setTenantSlug(e.target.value);
                onCloseMobile?.();
              }}
              className="tenant-select"
            >
              {TENANT_OPTIONS.map((opt) => (
                <option key={opt.slug} value={opt.slug}>
                  {opt.label}
                </option>
              ))}
            </select>
            <span className="tenant-select-chevron" aria-hidden="true">
              <ChevronDown size={15} />
            </span>
          </div>
        </div>

        {/* Primary Navigation Links */}
        <nav className="sidebar-nav" aria-label="Workspace views">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const showAlertBadge = item.id === 'expiry' && typeof alertCount === 'number' && alertCount > 0;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${isActive ? 'active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => handleSelectTab(item.id)}
              >
                <Icon size={18} />
                <span className="nav-item-label">{item.label}</span>
                {showAlertBadge && (
                  <span className="nav-item-badge" aria-label={`${alertCount} active alerts`}>
                    {alertCount > 99 ? '99+' : alertCount}
                  </span>
                )}
                {isActive && <span className="nav-active-dot" aria-hidden="true" />}
              </button>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="sidebar-footer">
          <div className="sidebar-footer-row">
            <span style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>v1.0.0 • Production</span>
            {onRefreshData && (
              <button
                type="button"
                className="icon-btn icon-btn-sm"
                onClick={onRefreshData}
                title="Refresh workspace data"
                aria-label="Refresh workspace data"
              >
                <RefreshCw size={14} />
              </button>
            )}
          </div>
          <span>Strict Tenant Isolation</span>
        </div>
      </aside>
    </>
  );
};
