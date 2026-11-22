import React, { useState, useEffect } from 'react';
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

  // Auto-authenticate default demo credentials on tenant switch
  useEffect(() => {
    let demoEmail = 'green.grocer@example.com';
    let tenantId = 'tenant_green_grocer_01';
    let userId = 'user_green_grocer_manager';

    if (tenantSlug === 'artisan-bakery-uptown') {
      demoEmail = 'artisan.bakery@example.com';
      tenantId = 'tenant_artisan_bakery_02';
      userId = 'user_artisan_bakery_owner';
    } else if (tenantSlug === 'community-food-bank') {
      demoEmail = 'foodbank@example.com';
      tenantId = 'tenant_food_bank_03';
      userId = 'user_food_bank_ngo';
    }

    localStorage.setItem('test_tenant_id', tenantId);
    localStorage.setItem('test_user_id', userId);

    // Attempt real login with demo credentials
    api
      .login(demoEmail, 'Password123!')
      .then((data) => {
        setCurrentUser(data.user);
      })
      .catch(() => {
        // Fallback to checking existing token
        api
          .getMe()
          .then((res) => setCurrentUser(res.user))
          .catch(() => setCurrentUser(null));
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
