import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bell,
  ChevronDown,
  LogIn,
  LogOut,
  Menu,
  RefreshCw,
  Search,
  User,
} from 'lucide-react';
import { ActiveTab, NAV_ITEMS, Navigation, TENANT_OPTIONS } from './components/Navigation';
import { DashboardView } from './components/DashboardView';
import { InventoryListView } from './components/InventoryListView';
import { ForecastWasteRiskView } from './components/ForecastWasteRiskView';
import { BarcodeScanner } from './components/BarcodeScanner';
import { ExpiryAlertsView } from './components/ExpiryAlertsView';
import { CsvImportView } from './components/CsvImportView';
import { PosIntegrationsView } from './components/PosIntegrationsView';
import { SurplusView } from './components/SurplusView';
import { ItemFormModal } from './components/ItemFormModal';
import { ItemDetailsModal } from './components/ItemDetailsModal';
import { AuthModal } from './components/AuthModal';
import { InventoryItem, UserSummary } from './types';
import { api, getStoredToken } from './services/api';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [tenantSlug, setTenantSlug] = useState<string>('green-grocer-downtown');

  // Shell UI State
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchFocused, setSearchFocused] = useState<boolean>(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(0);
  const [userMenuOpen, setUserMenuOpen] = useState<boolean>(false);
  const [alertCount, setAlertCount] = useState<number | null>(null);

  // Authentication State
  const [currentUser, setCurrentUser] = useState<UserSummary | null>(null);
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);

  // Modals
  const [showItemForm, setShowItemForm] = useState<boolean>(false);
  const [itemToEdit, setItemToEdit] = useState<InventoryItem | null>(null);
  const [selectedItemForDetails, setSelectedItemForDetails] = useState<InventoryItem | null>(null);

  // Key to force refresh of screens when data mutates
  const [refreshKey, setRefreshKey] = useState<number>(0);
  const hasMountedRef = useRef<boolean>(false);
  const searchWrapRef = useRef<HTMLDivElement | null>(null);
  const userMenuRef = useRef<HTMLDivElement | null>(null);

  const getDemoEmailForSlug = (slug: string): string => {
    if (slug === 'artisan-bakery-uptown') return 'artisan.bakery@example.com';
    if (slug === 'community-food-bank') return 'foodbank@example.com';
    return 'green.grocer@example.com';
  };

  // Preserve existing JWT session on reload; only auto-login demo account when no session exists or user switches demo tenant
  useEffect(() => {
    const demoEmail = getDemoEmailForSlug(tenantSlug);
    const isInitialMount = !hasMountedRef.current;
    hasMountedRef.current = true;

    const existingToken = getStoredToken();
    if (isInitialMount && existingToken) {
      api
        .getMe()
        .then((res) => {
          setCurrentUser(res.user);
          if (res.tenant?.slug) {
            setTenantSlug(res.tenant.slug);
          }
        })
        .catch(() => {
          localStorage.removeItem('auth_token');
          setCurrentUser(null);
        })
        .finally(() => {
          setRefreshKey((k) => k + 1);
        });
      return;
    }

    // Attempt login with demo credentials when switching demo tenant or starting without a session
    api
      .login(demoEmail, 'Password123!')
      .then((data) => {
        setCurrentUser(data.user);
      })
      .catch(() => {
        setCurrentUser(null);
      })
      .finally(() => {
        setRefreshKey((k) => k + 1);
      });
  }, [tenantSlug]);

  // Fetch real alert badge count from existing endpoints when authenticated
  useEffect(() => {
    let cancelled = false;
    if (!currentUser || !getStoredToken()) {
      setAlertCount(null);
      return;
    }

    if (currentUser.role === 'RECIPIENT_NGO') {
      api
        .getSurplusNotifications(true)
        .then((items) => {
          if (!cancelled) setAlertCount(Array.isArray(items) ? items.length : 0);
        })
        .catch(() => {
          if (!cancelled) setAlertCount(null);
        });
    } else {
      api
        .getExpiringInventory()
        .then((res) => {
          if (!cancelled) {
            const summary = res?.summary;
            const total = summary
              ? (summary.critical_count || 0) + (summary.warning_count || 0) + (summary.expired_count || 0)
              : 0;
            setAlertCount(total);
          }
        })
        .catch(() => {
          if (!cancelled) setAlertCount(null);
        });
    }

    return () => {
      cancelled = true;
    };
  }, [currentUser, refreshKey]);

  // Close popovers and mobile drawer on Escape / outside click
  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(event.target as Node)) {
        setSearchFocused(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
        setSearchFocused(false);
        setUserMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const currentNavItem = useMemo(
    () => NAV_ITEMS.find((item) => item.id === activeTab) || NAV_ITEMS[0],
    [activeTab]
  );

  const currentTenant = useMemo(
    () => TENANT_OPTIONS.find((opt) => opt.slug === tenantSlug),
    [tenantSlug]
  );

  const filteredNavMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return NAV_ITEMS;
    return NAV_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.keywords.some((kw) => kw.includes(q))
    );
  }, [searchQuery]);

  const handleJumpToTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    setSearchQuery('');
    setSearchFocused(false);
    setHighlightedIndex(0);
    setMobileMenuOpen(false);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!searchFocused || filteredNavMatches.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % filteredNavMatches.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev - 1 + filteredNavMatches.length) % filteredNavMatches.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = filteredNavMatches[highlightedIndex] || filteredNavMatches[0];
      if (target) handleJumpToTab(target.id);
    }
  };

  const handleItemCreatedOrUpdated = (_item: InventoryItem) => {
    setRefreshKey((k) => k + 1);
  };

  const handleOpenEdit = (item: InventoryItem) => {
    setItemToEdit(item);
    setShowItemForm(true);
  };

  const handleQuickAdjust = (item: InventoryItem) => {
    setSelectedItemForDetails(item);
  };

  const handleLogout = () => {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('test_user_id');
    localStorage.removeItem('test_tenant_id');
    setCurrentUser(null);
    setAlertCount(null);
    setUserMenuOpen(false);
    setRefreshKey((k) => k + 1);
  };

  const userInitials = currentUser
    ? currentUser.full_name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() || '')
        .join('')
    : '';

  const pageTitle =
    activeTab === 'dashboard' && tenantSlug === 'community-food-bank'
      ? 'NGO Portal'
      : currentNavItem.title;

  return (
    <>
      {/* Fixed blurred warm gradient background */}
      <div className="ambient-bg" aria-hidden="true" />

      <div className="app-viewport">
        <div className="app-shell">
          {/* Navigation Sidebar */}
          <Navigation
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            tenantSlug={tenantSlug}
            setTenantSlug={setTenantSlug}
            currentUser={currentUser}
            onOpenAuthModal={() => setShowAuthModal(true)}
            onRefreshData={() => setRefreshKey((k) => k + 1)}
            mobileOpen={mobileMenuOpen}
            onCloseMobile={() => setMobileMenuOpen(false)}
            alertCount={alertCount}
          />

          {/* Main Column (Top Bar + View Content) */}
          <div className="main-column">
            <header className="topbar">
              <div className="topbar-left">
                <button
                  type="button"
                  className="icon-btn mobile-menu-btn"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Open navigation menu"
                >
                  <Menu size={20} />
                </button>
                <div className="topbar-title-group">
                  <h1 className="topbar-title">{pageTitle}</h1>
                  <p className="topbar-subtitle">
                    {currentTenant ? `${currentTenant.shortLabel} · ` : ''}
                    {currentNavItem.subtitle}
                  </p>
                </div>
              </div>

              {/* Glass Quick-Jump Search */}
              <div className="topbar-search" ref={searchWrapRef}>
                <input
                  type="search"
                  className="topbar-search-input"
                  placeholder="Search"
                  aria-label="Search or jump to a page"
                  value={searchQuery}
                  onFocus={() => setSearchFocused(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setHighlightedIndex(0);
                    setSearchFocused(true);
                  }}
                  onKeyDown={handleSearchKeyDown}
                />
                <span className="topbar-search-icon" aria-hidden="true">
                  <Search size={16} />
                </span>
                {searchFocused && (
                  <div className="search-results-popover" role="listbox" aria-label="Workspace pages">
                    {filteredNavMatches.length === 0 ? (
                      <div className="search-result-empty">
                        No matching pages for &ldquo;{searchQuery}&rdquo;
                      </div>
                    ) : (
                      filteredNavMatches.map((item, idx) => {
                        const Icon = item.icon;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            role="option"
                            aria-selected={idx === highlightedIndex}
                            className={`search-result-item ${idx === highlightedIndex ? 'highlighted' : ''}`}
                            onMouseEnter={() => setHighlightedIndex(idx)}
                            onClick={() => handleJumpToTab(item.id)}
                          >
                            <span className="search-result-left">
                              <Icon size={16} />
                              <span className="truncate">{item.label}</span>
                            </span>
                            <ArrowRight size={14} aria-hidden="true" />
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              {/* Right Cluster: Notifications + User Profile / Sign In */}
              <div className="topbar-right">
                <button
                  type="button"
                  className="btn-ghost bell-btn"
                  style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '50%',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'var(--text-heading)',
                  }}
                  aria-label={
                    typeof alertCount === 'number' && alertCount > 0
                      ? `View ${alertCount} active alerts`
                      : 'View alerts'
                  }
                  onClick={() =>
                    handleJumpToTab(currentUser?.role === 'RECIPIENT_NGO' ? 'surplus' : 'expiry')
                  }
                >
                  <Bell size={19} />
                  {typeof alertCount === 'number' && alertCount > 0 && (
                    <span className="bell-badge" aria-hidden="true">
                      {alertCount > 99 ? '99+' : alertCount}
                    </span>
                  )}
                </button>

                {currentUser ? (
                  <div className="user-menu-wrap" ref={userMenuRef}>
                    <button
                      type="button"
                      className="user-trigger"
                      aria-haspopup="menu"
                      aria-expanded={userMenuOpen}
                      aria-label={`Account menu for ${currentUser.full_name}`}
                      onClick={() => setUserMenuOpen((prev) => !prev)}
                    >
                      <span className="user-avatar" aria-hidden="true">
                        {userInitials || 'U'}
                      </span>
                      <span className="user-trigger-text">
                        <span className="user-trigger-name">{currentUser.full_name}</span>
                        <span className="user-trigger-role">
                          {currentUser.role.replace(/_/g, ' ')}
                        </span>
                      </span>
                      <ChevronDown size={15} color="var(--text-muted)" aria-hidden="true" />
                    </button>

                    {userMenuOpen && (
                      <div className="popover-menu" role="menu">
                        <div className="popover-header">
                          <div
                            className="font-heading truncate"
                            style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-heading)' }}
                          >
                            {currentUser.full_name}
                          </div>
                          <div className="truncate" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            {currentUser.email}
                          </div>
                        </div>
                        <button
                          type="button"
                          role="menuitem"
                          className="popover-item"
                          onClick={() => {
                            setUserMenuOpen(false);
                            setShowAuthModal(true);
                          }}
                        >
                          <User size={15} /> Account &amp; Session
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          className="popover-item"
                          onClick={() => {
                            setUserMenuOpen(false);
                            setRefreshKey((k) => k + 1);
                          }}
                        >
                          <RefreshCw size={15} /> Refresh Data
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          className="popover-item danger"
                          onClick={handleLogout}
                        >
                          <LogOut size={15} /> Sign Out
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => setShowAuthModal(true)}
                  >
                    <LogIn size={15} />
                    <span>Sign In</span>
                  </button>
                )}
              </div>
            </header>

            {/* Main Content Area */}
            <main className="main-content" key={refreshKey}>
              {activeTab === 'dashboard' && (
                <DashboardView
                  tenantSlug={tenantSlug}
                  initialSection={tenantSlug === 'community-food-bank' ? 'ngo' : 'business'}
                  onNavigate={(tab) => setActiveTab(tab)}
                  onOpenCreateItem={() => {
                    setItemToEdit(null);
                    setShowItemForm(true);
                  }}
                />
              )}

              {activeTab === 'analytics' && (
                <DashboardView
                  tenantSlug={tenantSlug}
                  initialSection="sustainability"
                  onNavigate={(tab) => setActiveTab(tab)}
                  onOpenCreateItem={() => {
                    setItemToEdit(null);
                    setShowItemForm(true);
                  }}
                />
              )}

              {activeTab === 'inventory' && (
                <InventoryListView
                  onSelectItem={(item) => setSelectedItemForDetails(item)}
                  onOpenCreateItem={() => {
                    setItemToEdit(null);
                    setShowItemForm(true);
                  }}
                  onEditItem={handleOpenEdit}
                  onQuickAdjust={handleQuickAdjust}
                />
              )}

              {activeTab === 'forecasting' && (
                <ForecastWasteRiskView onNavigateToSurplus={() => setActiveTab('surplus')} />
              )}

              {activeTab === 'scanner' && (
                <div style={{ maxWidth: '680px', margin: '0 auto', width: '100%' }}>
                  <BarcodeScanner
                    authToken={getStoredToken()}
                    onAdjustmentComplete={() => setRefreshKey((k) => k + 1)}
                  />
                </div>
              )}

              {activeTab === 'expiry' && <ExpiryAlertsView />}

              {activeTab === 'csv' && <CsvImportView />}

              {activeTab === 'pos' && <PosIntegrationsView />}

              {activeTab === 'surplus' && <SurplusView />}
            </main>
          </div>
        </div>
      </div>

      {/* User Session / Login Modal */}
      {showAuthModal && (
        <AuthModal
          currentUser={currentUser}
          onClose={() => setShowAuthModal(false)}
          onLoginSuccess={(user) => {
            setCurrentUser(user);
            setRefreshKey((k) => k + 1);
          }}
          onLogout={handleLogout}
        />
      )}

      {/* Item Create / Edit Modal */}
      {showItemForm && (
        <ItemFormModal
          itemToEdit={itemToEdit}
          onClose={() => {
            setShowItemForm(false);
            setItemToEdit(null);
          }}
          onSuccess={handleItemCreatedOrUpdated}
        />
      )}

      {/* Item Details & Stock Ledger Modal */}
      {selectedItemForDetails && (
        <ItemDetailsModal
          item={selectedItemForDetails}
          onClose={() => setSelectedItemForDetails(null)}
          onItemUpdated={handleItemCreatedOrUpdated}
        />
      )}
    </>
  );
};

export default App;
