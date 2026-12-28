import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Boxes,
  ChevronLeft,
  ChevronRight,
  History,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import { CategorySummary, InventoryItem, PaginationMeta } from '../types';

interface InventoryListViewProps {
  onSelectItem: (item: InventoryItem) => void;
  onOpenCreateItem: () => void;
  onEditItem: (item: InventoryItem) => void;
  onQuickAdjust: (item: InventoryItem) => void;
}

export const InventoryListView: React.FC<InventoryListViewProps> = ({
  onSelectItem,
  onOpenCreateItem,
  onEditItem,
  onQuickAdjust,
}) => {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [categories, setCategories] = useState<CategorySummary[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    size: 15,
    total: 0,
    total_pages: 0,
    has_next: false,
    has_prev: false,
  });

  const [search, setSearch] = useState<string>('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [storageReq, setStorageReq] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [sortBy, setSortBy] = useState<string>('expiry_date');
  const [sortOrder, setSortOrder] = useState<string>('asc');

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Load Categories for filter
  useEffect(() => {
    api.getCategories().then(setCategories).catch(() => {});
  }, []);

  // Fetch Inventory on search/filter changes
  const fetchInventory = async (page = 1) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listInventory({
        page,
        size: pagination.size,
        search: search.trim() || undefined,
        category_id: categoryId || undefined,
        storage_requirement: storageReq || undefined,
        status: statusFilter || undefined,
        sort_by: sortBy,
        sort_order: sortOrder,
      });
      setItems(res.data);
      setPagination(res.pagination);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch inventory');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInventory(1);
  }, [categoryId, storageReq, statusFilter, sortBy, sortOrder]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchInventory(1);
  };

  const handleDeleteItem = async (item: InventoryItem) => {
    if (!window.confirm(`Are you sure you want to deactivate item "${item.name}"?`)) return;
    try {
      await api.deleteInventoryItem(item.id);
      fetchInventory(pagination.page);
    } catch (err: any) {
      alert(`Deactivation failed: ${err.message}`);
    }
  };

  const getExpiryBadge = (status: string, daysToExpiry: number) => {
    if (status === 'EXPIRED' || daysToExpiry <= 0) {
      return <span className="chip chip-red">Expired</span>;
    } else if (daysToExpiry <= 1) {
      return <span className="chip chip-red">Critical (≤24h)</span>;
    } else if (daysToExpiry <= 3) {
      return <span className="chip chip-orange">Warning (≤3d)</span>;
    } else if (daysToExpiry <= 7) {
      return <span className="chip chip-blue">Notice (≤7d)</span>;
    }
    return <span className="chip chip-green">Fresh</span>;
  };

  const getStatusChip = (status: string) => {
    switch (status) {
      case 'ACTIVE':
        return <span className="chip chip-green">Active</span>;
      case 'EXPIRING_SOON':
        return <span className="chip chip-orange">Expiring Soon</span>;
      case 'EXPIRED':
        return <span className="chip chip-red">Expired</span>;
      case 'DONATED':
        return <span className="chip chip-blue">Donated</span>;
      case 'DEPLETED':
      case 'DISCARDED':
        return <span className="chip chip-slate">{status}</span>;
      default:
        return <span className="chip chip-slate">{status}</span>;
    }
  };

  return (
    <div className="page-stack">
      {/* Compact Header / Action Bar (main title is rendered by App topbar) */}
      <div className="page-header">
        <div className="page-header-text">
          <p className="page-subtitle">
            Search, filter, track expiry horizons, and review double-entry audit ledgers.
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => fetchInventory(pagination.page)}
            disabled={loading}
            aria-label="Refresh inventory list"
          >
            <RefreshCw size={15} className={loading ? 'spin' : undefined} />
            Refresh
          </button>
          <button type="button" className="btn btn-primary" onClick={onOpenCreateItem}>
            <Plus size={16} />
            Add New Item
          </button>
        </div>
      </div>

      {/* Glass Filter & Search Toolbar Card */}
      <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
        <form
          onSubmit={handleSearchSubmit}
          style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap', alignItems: 'center' }}
        >
          <div className="input-icon-wrap" style={{ flex: '1 1 260px', minWidth: 0 }}>
            <span className="input-icon-left" aria-hidden="true">
              <Search size={16} />
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, SKU, or barcode (e.g. Organic Milk, DAI-001)..."
              className="form-input"
              aria-label="Search inventory by name, SKU, or barcode"
            />
          </div>
          <button type="submit" className="btn btn-primary">
            <Search size={15} />
            Search
          </button>
          {search && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setSearch('');
                setTimeout(() => fetchInventory(1), 0);
              }}
              aria-label="Clear search query"
            >
              <X size={15} />
              Clear
            </button>
          )}
        </form>

        {/* Dropdown Filters */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: 'var(--space-3)',
          }}
        >
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="inv-filter-category" className="form-label">Category</label>
            <select
              id="inv-filter-category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="form-select"
            >
              <option value="">All Food Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.perishability_tier})
                </option>
              ))}
            </select>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="inv-filter-storage" className="form-label">Storage Requirement</label>
            <select
              id="inv-filter-storage"
              value={storageReq}
              onChange={(e) => setStorageReq(e.target.value)}
              className="form-select"
            >
              <option value="">All Storage Types</option>
              <option value="REFRIGERATED">Refrigerated (0-4°C)</option>
              <option value="FROZEN">Frozen (≤ -18°C)</option>
              <option value="AMBIENT">Ambient (18-22°C)</option>
              <option value="DRY_PANTRY">Dry Pantry</option>
              <option value="CLIMATE_CONTROLLED">Climate Controlled</option>
            </select>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="inv-filter-status" className="form-label">Status Horizon</label>
            <select
              id="inv-filter-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="form-select"
            >
              <option value="">All Item States</option>
              <option value="ACTIVE">Active (In Stock)</option>
              <option value="EXPIRING_SOON">Expiring Soon</option>
              <option value="EXPIRED">Expired</option>
            </select>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="inv-sort-by" className="form-label">Sort Order</label>
            <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
              <select
                id="inv-sort-by"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="form-select"
                style={{ flex: 1, minWidth: 0 }}
              >
                <option value="expiry_date">Expiry Date</option>
                <option value="current_quantity">Current Stock</option>
                <option value="name">Item Name</option>
                <option value="cost_per_unit">Unit Cost</option>
              </select>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ padding: '0 12px', flexShrink: 0 }}
                onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
                aria-label={`Sort direction: ${sortOrder === 'asc' ? 'ascending' : 'descending'}. Click to toggle.`}
                title={`Sort ${sortOrder === 'asc' ? 'Descending' : 'Ascending'}`}
              >
                {sortOrder === 'asc' ? <ArrowUp size={14} /> : <ArrowDown size={14} />}
                {sortOrder.toUpperCase()}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="banner banner-danger" role="alert">
          <AlertCircle size={18} style={{ flexShrink: 0 }} />
          <span>{error}</span>
        </div>
      )}

      {/* Borderless Soft-Zebra Inventory Table Card */}
      <div className="table-card">
        <div className="table-card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', minWidth: 0 }}>
            <span className="icon-square icon-square-sm icon-blue" aria-hidden="true">
              <Boxes size={18} />
            </span>
            <div>
              <h3 className="card-title">Inventory Lots</h3>
              <p className="card-subtitle">
                {loading
                  ? 'Fetching latest stock ledger...'
                  : `${pagination.total} ${pagination.total === 1 ? 'item' : 'items'} in catalog`}
              </p>
            </div>
          </div>
          {pagination.total_pages > 1 && (
            <div className="card-arrow-group">
              <button
                type="button"
                className="card-arrow-btn"
                disabled={!pagination.has_prev || loading}
                onClick={() => fetchInventory(pagination.page - 1)}
                aria-label="Previous page"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="pagination-info" style={{ padding: '0 4px' }}>
                {pagination.page} / {pagination.total_pages}
              </span>
              <button
                type="button"
                className="card-arrow-btn"
                disabled={!pagination.has_next || loading}
                onClick={() => fetchInventory(pagination.page + 1)}
                aria-label="Next page"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          )}
        </div>

        <div className="table-scroll" style={{ padding: '0 var(--space-2) var(--space-3)' }}>
          <table className="data-table data-table-pill" style={{ fontSize: '0.8125rem' }}>
            <thead>
              <tr>
                <th style={{ padding: '8px 8px 8px 12px' }}>Item</th>
                <th style={{ padding: '8px 8px' }}>SKU / Barcode</th>
                <th style={{ padding: '8px 8px' }}>Stock</th>
                <th style={{ padding: '8px 8px' }}>Expiry</th>
                <th style={{ padding: '8px 8px' }}>Storage</th>
                <th style={{ padding: '8px 8px' }}>Status</th>
                <th style={{ padding: '8px 12px 8px 8px', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={`skeleton-${idx}`}>
                    <td>
                      <div className="skeleton skeleton-line" style={{ width: '70%', marginBottom: 6 }} />
                      <div className="skeleton skeleton-line" style={{ width: '45%', height: 10 }} />
                    </td>
                    <td>
                      <div className="skeleton skeleton-line" style={{ width: '65%', marginBottom: 6 }} />
                      <div className="skeleton skeleton-line" style={{ width: '50%', height: 10 }} />
                    </td>
                    <td>
                      <div className="skeleton skeleton-line" style={{ width: '55%', marginBottom: 6 }} />
                      <div className="skeleton skeleton-line" style={{ width: '40%', height: 10 }} />
                    </td>
                    <td>
                      <div className="skeleton skeleton-line" style={{ width: '60%', marginBottom: 6 }} />
                      <div className="skeleton skeleton-line" style={{ width: '55%', height: 18, borderRadius: 9999 }} />
                    </td>
                    <td>
                      <div className="skeleton skeleton-line" style={{ width: '70%', marginBottom: 6 }} />
                      <div className="skeleton skeleton-line" style={{ width: '50%', height: 10 }} />
                    </td>
                    <td>
                      <div className="skeleton skeleton-line" style={{ width: 68, height: 22, borderRadius: 9999 }} />
                    </td>
                    <td>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                        <div className="skeleton" style={{ width: 64, height: 30, borderRadius: 9999 }} />
                        <div className="skeleton" style={{ width: 30, height: 30, borderRadius: 10 }} />
                        <div className="skeleton" style={{ width: 30, height: 30, borderRadius: 10 }} />
                      </div>
                    </td>
                  </tr>
                ))
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <div className="empty-state">
                      <div className="empty-state-icon" aria-hidden="true">
                        <Boxes size={24} />
                      </div>
                      <p className="empty-state-title">No inventory items found</p>
                      <p className="empty-state-desc">
                        Try clearing search filters or add a new inventory lot to start tracking stock and expiry horizons.
                      </p>
                      <button type="button" className="btn btn-primary" onClick={onOpenCreateItem}>
                        <Plus size={16} />
                        Add First Item
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id}>
                    <td style={{ padding: '10px 8px 10px 12px', maxWidth: '210px' }}>
                      <div style={{ fontWeight: 600, color: 'var(--text-heading)', lineHeight: 1.3 }}>{item.name}</div>
                      <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: 2 }}>
                        {item.category?.name || 'Uncategorized'}
                      </div>
                    </td>
                    <td style={{ padding: '10px 8px', whiteSpace: 'nowrap' }}>
                      <div className="text-mono" style={{ fontSize: '0.78rem', fontWeight: 500, color: 'var(--text-primary)' }}>
                        {item.sku || '—'}
                      </div>
                      <div className="text-mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                        {item.barcode || '—'}
                      </div>
                    </td>
                    <td style={{ padding: '10px 8px', whiteSpace: 'nowrap' }}>
                      <div
                        className="font-heading text-mono"
                        style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--primary-text)' }}
                      >
                        {item.current_quantity}{' '}
                        <span style={{ fontSize: '0.72rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
                          {item.unit}
                        </span>
                      </div>
                      <div className="text-mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                        ${Number(item.cost_per_unit || 0).toFixed(2)} / u
                      </div>
                    </td>
                    <td style={{ padding: '10px 8px', whiteSpace: 'nowrap' }}>
                      <div className="text-mono" style={{ fontWeight: 600, fontSize: '0.78rem', color: 'var(--text-heading)' }}>
                        {item.expiry_date}
                      </div>
                      <div style={{ marginTop: 3 }}>
                        {getExpiryBadge(item.status, item.days_to_expiry)}
                      </div>
                    </td>
                    <td style={{ padding: '10px 8px', maxWidth: '165px' }}>
                      <div style={{ fontSize: '0.78rem', fontWeight: 500, color: 'var(--text-primary)', lineHeight: 1.3 }}>
                        {item.storage_location || 'General Storage'}
                      </div>
                      <div style={{ fontSize: '0.71rem', color: 'var(--text-muted)', marginTop: 2 }}>
                        {item.storage_requirement.replace(/_/g, ' ')}
                      </div>
                    </td>
                    <td style={{ padding: '10px 8px', whiteSpace: 'nowrap' }}>
                      {getStatusChip(item.status)}
                    </td>
                    <td style={{ padding: '10px 12px 10px 8px', textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap' }}>
                        <button
                          type="button"
                          title="View Details & Ledger History"
                          aria-label={`View details and ledger history for ${item.name}`}
                          className="icon-btn icon-btn-sm"
                          style={{ color: 'var(--primary-text)' }}
                          onClick={() => onSelectItem(item)}
                        >
                          <History size={14} />
                        </button>
                        <button
                          type="button"
                          title="Quick Stock Adjustment"
                          aria-label={`Quick stock adjustment for ${item.name}`}
                          className="icon-btn icon-btn-sm"
                          onClick={() => onQuickAdjust(item)}
                        >
                          <SlidersHorizontal size={14} />
                        </button>
                        <button
                          type="button"
                          title="Edit Item"
                          aria-label={`Edit ${item.name}`}
                          className="icon-btn icon-btn-sm"
                          onClick={() => onEditItem(item)}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          title="Deactivate Item"
                          aria-label={`Deactivate ${item.name}`}
                          className="icon-btn icon-btn-sm"
                          style={{ color: 'var(--danger)' }}
                          onClick={() => handleDeleteItem(item)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {pagination.total_pages > 1 && (
          <div className="pagination">
            <div className="pagination-info">
              Showing page <strong>{pagination.page}</strong> of <strong>{pagination.total_pages}</strong> ({pagination.total} total items)
            </div>
            <div className="pagination-controls">
              <button
                type="button"
                className="page-btn"
                disabled={!pagination.has_prev || loading}
                onClick={() => fetchInventory(pagination.page - 1)}
                aria-label="Go to previous page"
              >
                <ChevronLeft size={15} />
                Previous
              </button>
              <button
                type="button"
                className="page-btn"
                disabled={!pagination.has_next || loading}
                onClick={() => fetchInventory(pagination.page + 1)}
                aria-label="Go to next page"
              >
                Next
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
