import React, { useState, useEffect, useRef } from 'react';
import { ActiveTab, Navigation } from './components/Navigation';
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
import { api, getStoredToken, setStoredToken } from './services/api';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [tenantSlug, setTenantSlug] = useState<string>('green-grocer-downtown');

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

  const handleItemCreatedOrUpdated = (item: InventoryItem) => {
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
    setRefreshKey((k) => k + 1);
  };

  return (
    <div className="app-container">
      {/* Navigation Sidebar */}
      <Navigation
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        tenantSlug={tenantSlug}
        setTenantSlug={setTenantSlug}
        currentUser={currentUser}
        onOpenAuthModal={() => setShowAuthModal(true)}
        onRefreshData={() => setRefreshKey((k) => k + 1)}
      />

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
          <ForecastWasteRiskView
            onNavigateToSurplus={() => setActiveTab('surplus')}
          />
        )}

        {activeTab === 'scanner' && (
          <div style={{ maxWidth: '600px', margin: '0 auto', width: '100%' }}>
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

      {/* User Session / Login Modal */}
      {showAuthModal && (
        <AuthModal
          currentUser={currentUser}
          onClose={() => setShowAuthModal(false)}
          onLoginSuccess={(user, token) => {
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
    </div>
  );
};

export default App;
