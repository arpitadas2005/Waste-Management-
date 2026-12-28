import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  Award,
  Bell,
  Building,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Clock,
  Filter,
  HeartHandshake,
  MapPin,
  Package,
  Plus,
  RefreshCw,
  ShieldCheck,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import {
  SurplusListing,
  SurplusClaim,
  SurplusMatchesResponse,
  NgoProfile,
  SurplusNotification,
  InventoryItem,
} from '../types';
import { api } from '../services/api';

interface SurplusViewProps {
  currentTenantId?: string;
  userRole?: string;
}

const getSurplusStatusChip = (status: string): string => {
  const s = (status || '').toUpperCase();
  if (s === 'AVAILABLE' || s === 'PENDING' || s === 'REQUESTED' || s === 'APPROVED' || s === 'READY_FOR_PICKUP') {
    return 'chip chip-green';
  }
  if (s === 'COMPLETED' || s === 'PICKED_UP' || s === 'ACCEPTED' || s === 'COLLECTED') {
    return 'chip chip-blue';
  }
  if (s === 'RESERVED' || s === 'RESCHEDULED') {
    return 'chip chip-amber';
  }
  if (s === 'CANCELLED' || s === 'REJECTED' || s === 'EXPIRED' || s === 'MISSED') {
    return 'chip chip-red';
  }
  return 'chip chip-slate';
};

const getStorageChip = (storage: string): string => {
  const s = (storage || '').toUpperCase();
  if (s === 'REFRIGERATED') return 'chip chip-blue';
  if (s === 'FROZEN') return 'chip chip-purple';
  return 'chip chip-slate';
};

const formatRelativeTime = (iso?: string): string => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return d.toLocaleDateString();
};

export const SurplusView: React.FC<SurplusViewProps> = ({ currentTenantId, userRole }) => {
  // Mode selection: 'donor' (Business View) or 'ngo' (NGO Marketplace)
  const [viewMode, setViewMode] = useState<'donor' | 'ngo'>('donor');

  // Listings State
  const [listings, setListings] = useState<SurplusListing[]>([]);
  const [totalListings, setTotalListings] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [storageFilter, setStorageFilter] = useState<string>('');
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [tablePage, setTablePage] = useState<number>(1);
  const pageSize = 8;

  // Matching Engine Modal State
  const [matchingListing, setMatchingListing] = useState<SurplusListing | null>(null);
  const [matchResults, setMatchResults] = useState<SurplusMatchesResponse | null>(null);
  const [loadingMatches, setLoadingMatches] = useState<boolean>(false);

  // Claims Modal State (for Donor to review incoming claims)
  const [claimsListing, setClaimsListing] = useState<SurplusListing | null>(null);
  const [listingClaims, setListingClaims] = useState<SurplusClaim[]>([]);
  const [loadingClaims, setLoadingClaims] = useState<boolean>(false);
  const [rejectingClaimId, setRejectingClaimId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState<string>('');

  // Pickup Scheduling & Rescheduling Modal State (Milestone 3 - Phase 2)
  const [schedulingClaim, setSchedulingClaim] = useState<SurplusClaim | null>(null);
  const [reschedulingClaim, setReschedulingClaim] = useState<SurplusClaim | null>(null);
  const [schedDate, setSchedDate] = useState<string>('');
  const [schedStartTime, setSchedStartTime] = useState<string>('');
  const [schedEndTime, setSchedEndTime] = useState<string>('');
  const [schedLocation, setSchedLocation] = useState<string>('');
  const [schedInstructions, setSchedInstructions] = useState<string>('');
  const [schedVehicleType, setSchedVehicleType] = useState<string>('VAN');
  const [schedDriverName, setSchedDriverName] = useState<string>('');
  const [schedDriverPhone, setSchedDriverPhone] = useState<string>('');
  const [reschedReason, setReschedReason] = useState<string>('');
  const [scheduleLoading, setScheduleLoading] = useState<boolean>(false);

  // NGO View State (My Claims)
  const [myClaims, setMyClaims] = useState<SurplusClaim[]>([]);
  const [claimingListing, setClaimingListing] = useState<SurplusListing | null>(null);
  const [claimQty, setClaimQty] = useState<number>(10);
  const [claimNotes, setClaimNotes] = useState<string>('');
  const [claimPickupTime, setClaimPickupTime] = useState<string>('');
  const [submittingClaim, setSubmittingClaim] = useState<boolean>(false);

  // Create Listing Modal State
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const [selectedItemId, setSelectedItemId] = useState<string>('');
  const [listingTitle, setListingTitle] = useState<string>('');
  const [listingQty, setListingQty] = useState<number>(10);
  const [pickupAddress, setPickupAddress] = useState<string>('Main Store Front, Loading Bay 2');
  const [pickupInstructions, setPickupInstructions] = useState<string>('Bring insulated coolers for cold items.');
  const [availableUntil, setAvailableUntil] = useState<string>('');
  const [createError, setCreateError] = useState<string | null>(null);
  const [creatingListing, setCreatingListing] = useState<boolean>(false);

  // NGO Profile State
  const [showProfileModal, setShowProfileModal] = useState<boolean>(false);
  const [ngoProfile, setNgoProfile] = useState<NgoProfile | null>(null);
  const [profileSaving, setProfileSaving] = useState<boolean>(false);

  // Notifications
  const [notifications, setNotifications] = useState<SurplusNotification[]>([]);
  const [showNotifications, setShowNotifications] = useState<boolean>(false);

  // Status message / toast
  const [bannerMessage, setBannerMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setBannerMessage({ text, type });
    setTimeout(() => setBannerMessage(null), 5000);
  };

  // Close topmost modal or popover on Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (reschedulingClaim) setReschedulingClaim(null);
      else if (schedulingClaim) setSchedulingClaim(null);
      else if (showProfileModal) setShowProfileModal(false);
      else if (showCreateModal) setShowCreateModal(false);
      else if (claimingListing) setClaimingListing(null);
      else if (claimsListing) setClaimsListing(null);
      else if (matchingListing) setMatchingListing(null);
      else if (showNotifications) setShowNotifications(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [reschedulingClaim, schedulingClaim, showProfileModal, showCreateModal, claimingListing, claimsListing, matchingListing, showNotifications]);

  // 1. Load Listings & Data
  const loadData = async () => {
    setLoading(true);
    try {
      const res = await api.listSurplusListings({
        status: statusFilter || undefined,
        storage_requirement: storageFilter || undefined,
        size: 50,
      });
      setListings(res.data);
      setTotalListings(res.pagination.total);
      setTablePage(1);

      const invRes = await api.listInventory({ size: 100 });
      setInventoryItems(invRes.data);

      try {
        const claims = await api.getMyClaims();
        setMyClaims(claims);
      } catch {
        // Not an NGO or unauthenticated
      }

      try {
        const notifs = await api.getSurplusNotifications();
        setNotifications(notifs);
      } catch {
        // Ignored
      }
    } catch (err: any) {
      console.error('Failed to load surplus data:', err);
      showToast(err.message || 'Failed to load surplus listings', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [statusFilter, storageFilter, viewMode, currentTenantId, userRole]);

  // Set default available_until to tomorrow 18:00
  useEffect(() => {
    const tmrw = new Date();
    tmrw.setDate(tmrw.getDate() + 1);
    tmrw.setHours(18, 0, 0, 0);
    setAvailableUntil(tmrw.toISOString().slice(0, 16));
  }, []);

  // 2. Fetch Matching NGOs for a listing
  const handleOpenMatches = async (listing: SurplusListing) => {
    setMatchingListing(listing);
    setLoadingMatches(true);
    try {
      const results = await api.getNgoMatchesForListing(listing.id);
      setMatchResults(results);
    } catch (err: any) {
      showToast(err.message || 'Failed to calculate NGO matches', 'error');
    } finally {
      setLoadingMatches(false);
    }
  };

  // 3. Open Claims Review Modal (for donor)
  const handleOpenClaims = async (listing: SurplusListing) => {
    setClaimsListing(listing);
    setLoadingClaims(true);
    try {
      const claims = await api.getListingClaims(listing.id);
      setListingClaims(claims);
    } catch (err: any) {
      showToast(err.message || 'Failed to load claims', 'error');
    } finally {
      setLoadingClaims(false);
    }
  };

  // 4. Review Claim (Approve / Reject)
  const handleReviewClaim = async (claimId: string, action: 'APPROVE' | 'REJECT') => {
    try {
      await api.reviewClaim(claimId, action, rejectionReason || undefined);
      showToast(`Claim successfully ${action === 'APPROVE' ? 'approved' : 'rejected'}`);
      setRejectingClaimId(null);
      setRejectionReason('');
      if (claimsListing) {
        handleOpenClaims(claimsListing);
      }
      loadData();
    } catch (err: any) {
      showToast(err.message || `Failed to ${action} claim`, 'error');
    }
  };

  // 5. Complete Physical Handover (Deduct Stock)
  const handleCompleteHandover = async (claimId: string) => {
    try {
      await api.completeClaimTransfer(claimId);
      showToast('Pickup confirmed! Physical inventory ledger automatically adjusted via DONATION_DISPATCH.');
      if (claimsListing) {
        handleOpenClaims(claimsListing);
      }
      loadData();
    } catch (err: any) {
      showToast(err.message || 'Failed to complete handover', 'error');
    }
  };

  // 5b. Pickup Logistics & Milestone Handlers (Phase 2)
  const handleOpenSchedule = (claim: SurplusClaim) => {
    setSchedulingClaim(claim);
    const tmrw = new Date();
    tmrw.setDate(tmrw.getDate() + 1);
    const dateStr = tmrw.toISOString().slice(0, 10);
    setSchedDate(dateStr);

    const start = new Date(tmrw);
    start.setHours(10, 0, 0, 0);
    const end = new Date(tmrw);
    end.setHours(12, 0, 0, 0);
    setSchedStartTime(start.toISOString().slice(0, 16));
    setSchedEndTime(end.toISOString().slice(0, 16));

    setSchedLocation('Loading Bay 2, Warehouse Dock');
    setSchedInstructions('Bring thermal blankets / coolers for perishables.');
    setSchedVehicleType('VAN');
    setSchedDriverName('');
    setSchedDriverPhone('');
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schedulingClaim) return;
    if (new Date(schedEndTime) <= new Date(schedStartTime)) {
      showToast('Pickup end time must be strictly after start time', 'error');
      return;
    }
    setScheduleLoading(true);
    try {
      await api.schedulePickup(schedulingClaim.id, {
        pickup_date: schedDate,
        pickup_start_time: new Date(schedStartTime).toISOString(),
        pickup_end_time: new Date(schedEndTime).toISOString(),
        pickup_location: schedLocation,
        pickup_instructions: schedInstructions || undefined,
        vehicle_type: schedVehicleType || undefined,
        driver_name: schedDriverName || undefined,
        driver_phone: schedDriverPhone || undefined,
      });
      showToast('Pickup window scheduled successfully! Food donor notified.');
      setSchedulingClaim(null);
      if (claimsListing) {
        handleOpenClaims(claimsListing);
      }
      loadData();
    } catch (err: any) {
      showToast(err.message || 'Failed to schedule pickup', 'error');
    } finally {
      setScheduleLoading(false);
    }
  };

  const handleOpenReschedule = (claim: SurplusClaim) => {
    setReschedulingClaim(claim);
    const sched = claim.pickup_schedule;
    if (sched) {
      setSchedDate(sched.pickup_date);
      setSchedStartTime(new Date(sched.pickup_start_time).toISOString().slice(0, 16));
      setSchedEndTime(new Date(sched.pickup_end_time).toISOString().slice(0, 16));
      setSchedLocation(sched.pickup_location);
      setSchedInstructions(sched.pickup_instructions || '');
      setSchedVehicleType(sched.vehicle_type || 'VAN');
      setSchedDriverName(sched.driver_name || '');
      setSchedDriverPhone(sched.driver_phone || '');
    } else {
      const tmrw = new Date();
      tmrw.setDate(tmrw.getDate() + 2);
      setSchedDate(tmrw.toISOString().slice(0, 10));
      const s = new Date(tmrw);
      s.setHours(14, 0, 0, 0);
      const e = new Date(tmrw);
      e.setHours(16, 0, 0, 0);
      setSchedStartTime(s.toISOString().slice(0, 16));
      setSchedEndTime(e.toISOString().slice(0, 16));
    }
    setReschedReason('');
  };

  const handleSaveReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reschedulingClaim) return;
    if (!reschedReason.trim()) {
      showToast('A documented reschedule reason is required', 'error');
      return;
    }
    if (new Date(schedEndTime) <= new Date(schedStartTime)) {
      showToast('Pickup end time must be strictly after start time', 'error');
      return;
    }
    setScheduleLoading(true);
    try {
      await api.reschedulePickup(reschedulingClaim.id, {
        pickup_date: schedDate,
        pickup_start_time: new Date(schedStartTime).toISOString(),
        pickup_end_time: new Date(schedEndTime).toISOString(),
        rescheduled_reason: reschedReason,
        pickup_location: schedLocation || undefined,
        pickup_instructions: schedInstructions || undefined,
        vehicle_type: schedVehicleType || undefined,
        driver_name: schedDriverName || undefined,
        driver_phone: schedDriverPhone || undefined,
      });
      showToast('Pickup rescheduled successfully. Counterpart notified.');
      setReschedulingClaim(null);
      if (claimsListing) {
        handleOpenClaims(claimsListing);
      }
      loadData();
    } catch (err: any) {
      showToast(err.message || 'Failed to reschedule pickup', 'error');
    } finally {
      setScheduleLoading(false);
    }
  };

  const handleMarkReady = async (claimId: string) => {
    try {
      await api.markPickupReady(claimId);
      showToast('Food marked ready for collection! Recipient NGO notified.');
      if (claimsListing) {
        handleOpenClaims(claimsListing);
      }
      loadData();
    } catch (err: any) {
      showToast(err.message || 'Failed to mark ready', 'error');
    }
  };

  const handleConfirmCollection = async (claimId: string) => {
    try {
      await api.confirmPickupCollection(claimId);
      showToast('Collection underway! Food items in transit to recipient facility.');
      if (claimsListing) {
        handleOpenClaims(claimsListing);
      }
      loadData();
    } catch (err: any) {
      showToast(err.message || 'Failed to confirm collection', 'error');
    }
  };

  const handleMarkMissed = async (claimId: string) => {
    const reason = window.prompt('Enter reason for missed pickup window:');
    if (reason === null) return;
    try {
      await api.markPickupMissed(claimId, reason || undefined);
      showToast('Pickup marked as missed. Recipient NGO alerted to reschedule.');
      if (claimsListing) {
        handleOpenClaims(claimsListing);
      }
      loadData();
    } catch (err: any) {
      showToast(err.message || 'Failed to mark missed', 'error');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      const count = await api.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      showToast(`Marked ${count} notifications as read.`);
    } catch (err: any) {
      showToast(err.message || 'Failed to mark notifications read', 'error');
    }
  };

  // 6. Cancel Listing
  const handleCancelListing = async (listingId: string) => {
    if (!window.confirm('Are you sure you want to cancel this surplus listing? Reserved allocations will be released.')) {
      return;
    }
    try {
      await api.cancelSurplusListing(listingId, 'Cancelled by donor');
      showToast('Surplus listing cancelled and reserved inventory restored to commercial stock.');
      loadData();
    } catch (err: any) {
      showToast(err.message || 'Failed to cancel listing', 'error');
    }
  };

  // 7. Submit Claim (from NGO)
  const handleSubmitClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!claimingListing) return;

    setSubmittingClaim(true);
    try {
      await api.createSurplusClaim({
        listing_id: claimingListing.id,
        claimed_quantity: claimQty,
        pickup_time: claimPickupTime ? new Date(claimPickupTime).toISOString() : undefined,
        notes: claimNotes || undefined,
      });
      showToast(`Claim submitted for ${claimQty} ${claimingListing.unit} of ${claimingListing.product_name}! Donor notified.`);
      setClaimingListing(null);
      setClaimNotes('');
      loadData();
    } catch (err: any) {
      showToast(err.message || 'Failed to submit claim', 'error');
    } finally {
      setSubmittingClaim(false);
    }
  };

  // 8. Create Listing
  const handleCreateListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItemId) {
      setCreateError('Please select an inventory item.');
      return;
    }
    if (listingQty <= 0) {
      setCreateError('Quantity must be greater than zero.');
      return;
    }
    if (!availableUntil) {
      setCreateError('Please select available until date/time.');
      return;
    }

    setCreatingListing(true);
    setCreateError(null);
    try {
      const selectedItem = inventoryItems.find((i) => i.id === selectedItemId);
      await api.createSurplusListing({
        item_id: selectedItemId,
        title: listingTitle || (selectedItem ? `Surplus ${selectedItem.name}` : undefined),
        quantity: listingQty,
        pickup_address: pickupAddress,
        pickup_instructions: pickupInstructions || undefined,
        available_until: new Date(availableUntil).toISOString(),
      });
      showToast('Surplus listing created successfully! Matched NGOs can now reserve this donation.');
      setShowCreateModal(false);
      setSelectedItemId('');
      setListingTitle('');
      loadData();
    } catch (err: any) {
      setCreateError(err.message || 'Failed to create surplus listing');
    } finally {
      setCreatingListing(false);
    }
  };

  // 9. Load NGO Profile
  const handleOpenNgoProfile = async () => {
    setShowProfileModal(true);
    try {
      const profile = await api.getNgoProfile();
      setNgoProfile(profile);
    } catch (err: any) {
      showToast(err.message || 'Failed to load NGO profile', 'error');
    }
  };

  // 10. Save NGO Profile
  const handleSaveNgoProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ngoProfile) return;
    setProfileSaving(true);
    try {
      const updated = await api.updateNgoProfile({
        organization_type: ngoProfile.organization_type,
        contact_person: ngoProfile.contact_person,
        contact_phone: ngoProfile.contact_phone,
        contact_email: ngoProfile.contact_email,
        address: ngoProfile.address,
        latitude: ngoProfile.latitude,
        longitude: ngoProfile.longitude,
        service_radius_km: ngoProfile.service_radius_km,
        max_capacity_units: ngoProfile.max_capacity_units,
        accepted_categories: ngoProfile.accepted_categories,
        storage_facilities: ngoProfile.storage_facilities,
      });
      setNgoProfile(updated);
      showToast('NGO operational profile updated successfully!');
      setShowProfileModal(false);
    } catch (err: any) {
      showToast(err.message || 'Failed to update NGO profile', 'error');
    } finally {
      setProfileSaving(false);
    }
  };

  const selectedItemData = inventoryItems.find((i) => i.id === selectedItemId);
  const unreadNotifCount = notifications.filter((n) => !n.is_read).length;

  // Derived Donor KPIs (100% real data)
  const activeEarmarked = listings.filter((l) => l.status === 'AVAILABLE' || l.status === 'RESERVED').length;
  const totalPendingClaims = listings.reduce((acc, l) => acc + (l.claims_count || 0), 0);
  const completedDispatches = listings.filter((l) => l.status === 'COMPLETED').length;
  const imminentExpiry = listings.filter((l) => l.days_to_expiry <= 1 && l.status === 'AVAILABLE').length;

  // Donor Table Pagination
  const totalPages = Math.max(1, Math.ceil(listings.length / pageSize));
  const safePage = Math.min(tablePage, totalPages);
  const pagedListings = listings.slice((safePage - 1) * pageSize, safePage * pageSize);

  const availableMarketplaceListings = listings.filter(
    (l) => l.status === 'AVAILABLE' && l.remaining_claimable_quantity > 0
  );

  return (
    <div className="page-stack surplus-container">
      {/* Toast Alert Banner */}
      {bannerMessage && (
        <div
          className={`banner ${bannerMessage.type === 'success' ? 'banner-success' : 'banner-danger'}`}
          role="status"
          style={{ justifyContent: 'space-between' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
            {bannerMessage.type === 'success' ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
            <span>{bannerMessage.text}</span>
          </div>
          <button
            type="button"
            className="card-arrow-btn"
            aria-label="Dismiss message"
            onClick={() => setBannerMessage(null)}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Compact Action Header */}
      <div className="page-header">
        <div className="page-header-text">
          <p className="page-subtitle">
            Connect retail surplus food inventory to verified community pantries, soup kitchens, and charities.
          </p>
        </div>

        <div className="page-actions">
          {/* Persona Switcher */}
          <div className="segmented-control" role="tablist" aria-label="Surplus portal mode">
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'donor'}
              onClick={() => setViewMode('donor')}
              className={`segmented-btn ${viewMode === 'donor' ? 'active' : ''}`}
            >
              <Building2 size={14} /> Donor View
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'ngo'}
              onClick={() => setViewMode('ngo')}
              className={`segmented-btn ${viewMode === 'ngo' ? 'active' : ''}`}
            >
              <HeartHandshake size={14} /> NGO Marketplace
            </button>
          </div>

          {/* Notifications Popover */}
          <div className="kpi-menu-wrap">
            <button
              type="button"
              onClick={() => setShowNotifications(!showNotifications)}
              className="icon-btn bell-btn"
              aria-label="Toggle surplus notifications"
              aria-expanded={showNotifications}
              title="Surplus Notifications"
            >
              <Bell size={16} />
              {unreadNotifCount > 0 && <span className="bell-badge">{unreadNotifCount}</span>}
            </button>

            {showNotifications && (
              <div
                className="popover-menu"
                style={{ width: '320px', maxWidth: 'calc(100vw - 32px)', maxHeight: '380px', overflowY: 'auto', padding: 0 }}
              >
                <div
                  className="popover-header"
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 14px', marginBottom: 0 }}
                >
                  <span style={{ fontWeight: 600, fontSize: '0.84rem', color: 'var(--text-heading)' }}>
                    Surplus Alerts &amp; Events
                  </span>
                  {unreadNotifCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      style={{ fontSize: '0.72rem', color: 'var(--primary)', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600 }}
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                {notifications.length === 0 ? (
                  <div className="empty-state" style={{ padding: '24px 16px' }}>
                    <div className="empty-state-title" style={{ fontSize: '0.84rem' }}>No notifications yet</div>
                  </div>
                ) : (
                  <div style={{ padding: '6px' }}>
                    {notifications.map((n) => (
                      <button
                        type="button"
                        key={n.id}
                        className="popover-item"
                        style={{
                          flexDirection: 'column',
                          alignItems: 'flex-start',
                          gap: '2px',
                          background: n.is_read ? 'transparent' : 'var(--success-bg)',
                        }}
                        onClick={async () => {
                          if (!n.is_read) {
                            await api.markNotificationRead(n.id);
                            setNotifications((prev) => prev.map((item) => (item.id === n.id ? { ...item, is_read: true } : item)));
                          }
                        }}
                      >
                        <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-heading)' }}>{n.title}</div>
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', fontWeight: 400 }}>{n.message}</div>
                        <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{formatRelativeTime(n.created_at)}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {viewMode === 'donor' ? (
            <button type="button" onClick={() => setShowCreateModal(true)} className="btn btn-primary btn-sm">
              <Plus size={15} /> Create Surplus Listing
            </button>
          ) : (
            <button type="button" onClick={handleOpenNgoProfile} className="btn btn-secondary btn-sm">
              <Building size={15} /> NGO Capabilities
            </button>
          )}

          <button
            type="button"
            onClick={loadData}
            className="icon-btn"
            aria-label="Refresh surplus listings"
            title="Refresh Listings"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Donor KPI Row */}
      {viewMode === 'donor' && (
        <div className="grid-kpi">
          <div className="kpi-card">
            <div className="kpi-card-top">
              <div className="icon-square icon-blue">
                <Package size={20} />
              </div>
            </div>
            <div>
              <div className="kpi-value">{activeEarmarked.toLocaleString()}</div>
              <div className="kpi-label">Active Donations Earmarked</div>
            </div>
          </div>

          <div className="kpi-card">
            <div className="kpi-card-top">
              <div className="icon-square icon-orange">
                <Clock size={20} />
              </div>
            </div>
            <div>
              <div className="kpi-value">{totalPendingClaims.toLocaleString()}</div>
              <div className="kpi-label">Pending NGO Claims</div>
            </div>
          </div>

          <div className="kpi-card">
            <div className="kpi-card-top">
              <div className="icon-square icon-green">
                <CheckCircle2 size={20} />
              </div>
            </div>
            <div>
              <div className="kpi-value">{completedDispatches.toLocaleString()}</div>
              <div className="kpi-label">Completed Dispatches</div>
            </div>
          </div>

          <div className="kpi-card">
            <div className="kpi-card-top">
              <div className="icon-square icon-red">
                <AlertTriangle size={20} />
              </div>
            </div>
            <div>
              <div className="kpi-value">{imminentExpiry.toLocaleString()}</div>
              <div className="kpi-label">Imminent Expiry (&lt; 24h)</div>
            </div>
          </div>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="card" style={{ padding: '14px 18px' }}>
        <div style={{ display: 'flex', gap: '14px', alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: '1 1 200px', maxWidth: '280px' }}>
            <Filter size={16} color="var(--text-muted)" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="form-select"
              aria-label="Filter listings by status"
            >
              <option value="">All Statuses</option>
              <option value="AVAILABLE">Available for Rescue</option>
              <option value="RESERVED">Reserved (Claim Pending)</option>
              <option value="COMPLETED">Completed Handover</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: '1 1 200px', maxWidth: '280px' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 600, whiteSpace: 'nowrap' }}>
              Storage:
            </span>
            <select
              value={storageFilter}
              onChange={(e) => setStorageFilter(e.target.value)}
              className="form-select"
              aria-label="Filter listings by storage requirement"
            >
              <option value="">All Storage Modes</option>
              <option value="AMBIENT">Ambient / Dry</option>
              <option value="REFRIGERATED">Refrigerated (Cold Chain)</option>
              <option value="FROZEN">Frozen</option>
            </select>
          </div>

          <div style={{ marginLeft: 'auto', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            Showing <strong>{listings.length}</strong> of <strong>{totalListings}</strong> listings
          </div>
        </div>
      </div>

      {/* Listings Section */}
      {viewMode === 'donor' ? (
        <div className="table-card">
          <div className="table-card-header">
            <h3 className="card-title">Active Surplus Donation Batches</h3>
            <div className="card-arrow-group">
              <button
                type="button"
                className="card-arrow-btn"
                aria-label="Previous page"
                disabled={safePage <= 1}
                onClick={() => setTablePage((p) => Math.max(1, p - 1))}
              >
                <ChevronsLeft size={16} />
              </button>
              <button
                type="button"
                className="card-arrow-btn"
                aria-label="Next page"
                disabled={safePage >= totalPages}
                onClick={() => setTablePage((p) => Math.min(totalPages, p + 1))}
              >
                <ChevronsRight size={16} />
              </button>
            </div>
          </div>

          {loading ? (
            <div style={{ padding: '16px 20px 24px', display: 'flex', flexDirection: 'column', gap: '10px' }} aria-busy="true">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="skeleton skeleton-line" style={{ height: '42px' }} />
              ))}
            </div>
          ) : listings.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">
                <Package size={24} />
              </div>
              <div className="empty-state-title">No surplus listings found</div>
              <p className="empty-state-desc">
                Create a surplus listing from your inventory stock to match with eligible recipient NGOs.
              </p>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowCreateModal(true)}>
                <Plus size={14} /> Create Surplus Listing
              </button>
            </div>
          ) : (
            <>
              <div className="table-scroll" style={{ padding: '0 12px 10px' }}>
                <table className="data-table data-table-pill" style={{ fontSize: '0.8rem' }}>
                  <thead>
                    <tr>
                      <th style={{ minWidth: '210px', padding: '6px 10px' }}>Item &amp; Title</th>
                      <th style={{ padding: '6px 8px' }}>Qty</th>
                      <th style={{ padding: '6px 8px' }}>Expiry</th>
                      <th style={{ padding: '6px 8px' }}>Storage</th>
                      <th style={{ padding: '6px 8px' }}>Status</th>
                      <th style={{ textAlign: 'right', padding: '6px 10px', whiteSpace: 'nowrap' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedListings.map((listing) => (
                      <tr key={listing.id}>
                        <td style={{ padding: '10px 10px', minWidth: '210px', maxWidth: '290px' }}>
                          <div style={{ fontWeight: 600, color: 'var(--text-heading)', lineHeight: 1.3 }}>
                            {listing.title || listing.product_name}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginTop: '3px', fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                            <span>{listing.category_name}</span>
                            <span>·</span>
                            <span>SKU: {listing.sku || 'N/A'}</span>
                          </div>
                        </td>
                        <td style={{ padding: '10px 8px', whiteSpace: 'nowrap' }}>
                          <div style={{ fontWeight: 600, color: 'var(--text-heading)' }}>
                            {listing.remaining_claimable_quantity} / {listing.quantity} {listing.unit}
                          </div>
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                            {listing.claims_count} claims
                          </div>
                        </td>
                        <td style={{ padding: '10px 8px', whiteSpace: 'nowrap' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <Clock size={13} color={listing.days_to_expiry <= 1 ? 'var(--danger)' : 'var(--text-muted)'} />
                            <span
                              style={{
                                fontSize: '0.78rem',
                                fontWeight: 600,
                                color: listing.days_to_expiry <= 1 ? 'var(--danger)' : 'var(--text-primary)',
                              }}
                            >
                              {Number(listing.days_to_expiry) <= 0
                                ? 'Today'
                                : `${Number(listing.days_to_expiry).toFixed(0)}d left`}
                            </span>
                          </div>
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{listing.expiry_date}</div>
                        </td>
                        <td style={{ padding: '10px 8px', whiteSpace: 'nowrap' }}>
                          <span className={getStorageChip(listing.storage_requirement)} style={{ fontSize: '0.68rem', padding: '3px 8px' }}>
                            {listing.storage_requirement}
                          </span>
                        </td>
                        <td style={{ padding: '10px 8px', whiteSpace: 'nowrap' }}>
                          <span className={getSurplusStatusChip(listing.status)} style={{ fontSize: '0.68rem', padding: '3px 8px' }}>
                            {listing.status}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right', padding: '10px 10px', whiteSpace: 'nowrap' }}>
                          <div style={{ display: 'inline-flex', justifyContent: 'flex-end', alignItems: 'center', gap: '5px' }}>
                            <button
                              type="button"
                              onClick={() => handleOpenMatches(listing)}
                              className="btn btn-secondary btn-sm"
                              style={{ padding: '5px 9px', fontSize: '0.72rem', gap: '4px' }}
                              title="Calculate AI NGO Matches"
                            >
                              <Award size={13} color="var(--orange)" /> Matches
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenClaims(listing)}
                              className="btn btn-secondary btn-sm"
                              style={{ padding: '5px 9px', fontSize: '0.72rem', gap: '4px' }}
                              title="Review NGO Claims & Handover"
                            >
                              <Truck size={13} /> Claims ({listing.claims_count})
                            </button>
                            {listing.status === 'AVAILABLE' && (
                              <button
                                type="button"
                                onClick={() => handleCancelListing(listing.id)}
                                className="icon-btn icon-btn-sm"
                                style={{ color: 'var(--danger)' }}
                                aria-label={`Cancel listing ${listing.title || listing.product_name}`}
                                title="Cancel Listing & Release Stock"
                              >
                                <XCircle size={14} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {totalPages > 1 && (
                <div className="pagination">
                  <span className="pagination-info">
                    Page {safePage} of {totalPages} · {listings.length} listings
                  </span>
                  <div className="pagination-controls">
                    <button
                      type="button"
                      className="page-btn"
                      disabled={safePage <= 1}
                      onClick={() => setTablePage((p) => Math.max(1, p - 1))}
                    >
                      <ChevronLeft size={14} /> Prev
                    </button>
                    <button
                      type="button"
                      className="page-btn"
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
      ) : (
        /* NGO RESCUE MARKETPLACE VIEW */
        <div className="page-stack">
          {/* My Claims Tracker */}
          {myClaims.length > 0 && (
            <div className="card">
              <div className="card-header">
                <h3 className="card-title">
                  <div className="icon-square icon-square-sm icon-blue">
                    <Truck size={16} />
                  </div>
                  My Active Rescue Claims ({myClaims.length})
                </h3>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))', gap: '14px' }}>
                {myClaims.map((claim) => {
                  const sched = claim.pickup_schedule;
                  const isScheduled = !!sched;
                  const isReady = sched?.status === 'READY_FOR_COLLECTION' || claim.status === 'READY_FOR_PICKUP';
                  const isCollected = sched?.status === 'COLLECTED' || claim.status === 'PICKED_UP';
                  const isCompleted = sched?.status === 'COMPLETED' || claim.status === 'COMPLETED';

                  return (
                    <div
                      key={claim.id}
                      className="glass-card"
                      style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px', background: 'var(--card-bg-strong)' }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                        <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-heading)' }}>
                          {claim.listing_title}
                        </div>
                        <span className={getSurplusStatusChip(claim.status)}>{claim.status}</span>
                      </div>

                      <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                        Claimed: <strong style={{ color: 'var(--text-heading)' }}>{claim.claimed_quantity} {claim.unit}</strong>
                      </div>

                      {/* Milestone Tracker Bar */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', fontSize: '0.7rem' }}>
                        {[
                          { label: 'Sched', done: isScheduled },
                          { label: 'Ready', done: isReady },
                          { label: 'Collected', done: isCollected },
                          { label: 'Done', done: isCompleted },
                        ].map((step, idx, arr) => (
                          <React.Fragment key={step.label}>
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '3px',
                                color: step.done ? 'var(--success)' : 'var(--text-muted)',
                                fontWeight: step.done ? 700 : 500,
                              }}
                            >
                              <CheckCircle2 size={12} /> {step.label}
                            </span>
                            {idx < arr.length - 1 && <span style={{ color: 'var(--text-muted)' }}>›</span>}
                          </React.Fragment>
                        ))}
                      </div>

                      {sched ? (
                        <div className="banner banner-info" style={{ padding: '8px 10px', flexDirection: 'column', alignItems: 'flex-start', gap: '2px', fontSize: '0.75rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontWeight: 600 }}>
                            <Calendar size={12} />
                            <span>
                              {sched.pickup_date} ({new Date(sched.pickup_start_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} – {new Date(sched.pickup_end_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})
                            </span>
                          </div>
                          {sched.driver_name && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                              <Truck size={12} /> {sched.vehicle_type || 'Vehicle'} · {sched.driver_name} {sched.driver_phone ? `(${sched.driver_phone})` : ''}
                            </div>
                          )}
                          {sched.rescheduled_count > 0 && (
                            <div style={{ color: 'var(--warning)', fontWeight: 600 }}>
                              Rescheduled ({sched.rescheduled_count}x): {sched.rescheduled_reason}
                            </div>
                          )}
                        </div>
                      ) : claim.pickup_time ? (
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                          Proposed: {new Date(claim.pickup_time).toLocaleString()}
                        </div>
                      ) : null}

                      {claim.rejection_reason && (
                        <div style={{ fontSize: '0.74rem', color: 'var(--danger)', fontWeight: 500 }}>
                          Reason: {claim.rejection_reason}
                        </div>
                      )}

                      <div style={{ marginTop: 'auto', paddingTop: '8px', borderTop: '1px solid var(--table-sep)', display: 'flex', flexWrap: 'wrap', gap: '6px', justifyContent: 'flex-end' }}>
                        {!sched && (claim.status === 'APPROVED' || claim.status === 'REQUESTED' || claim.status === 'ACCEPTED') && (
                          <button type="button" onClick={() => handleOpenSchedule(claim)} className="btn btn-primary btn-sm">
                            <Calendar size={13} /> Schedule Pickup
                          </button>
                        )}
                        {sched && sched.status !== 'COMPLETED' && sched.status !== 'CANCELLED' && (
                          <button type="button" onClick={() => handleOpenReschedule(claim)} className="btn btn-secondary btn-sm">
                            <RefreshCw size={13} /> Reschedule
                          </button>
                        )}
                        {(sched?.status === 'READY_FOR_COLLECTION' || claim.status === 'READY_FOR_PICKUP') && (
                          <button type="button" onClick={() => handleConfirmCollection(claim.id)} className="btn btn-primary btn-sm">
                            <Truck size={13} /> Confirm Collected
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Marketplace Card Grid */}
          {loading ? (
            <div className="grid-cols-3" aria-busy="true">
              {[0, 1, 2].map((i) => (
                <div key={i} className="skeleton-card" style={{ minHeight: '220px' }}>
                  <div className="skeleton skeleton-line" style={{ width: '40%' }} />
                  <div className="skeleton skeleton-title" style={{ width: '75%' }} />
                  <div className="skeleton skeleton-line" style={{ width: '55%' }} />
                  <div className="skeleton skeleton-line" style={{ marginTop: 'auto', height: '38px' }} />
                </div>
              ))}
            </div>
          ) : availableMarketplaceListings.length === 0 ? (
            <div className="card">
              <div className="empty-state">
                <div className="empty-state-icon">
                  <HeartHandshake size={24} />
                </div>
                <div className="empty-state-title">No available surplus donations right now</div>
                <p className="empty-state-desc">
                  Check back soon or adjust your storage filter to browse rescue batches.
                </p>
              </div>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: '18px' }}>
              {availableMarketplaceListings.map((listing) => (
                <div key={listing.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span className="chip chip-slate">{listing.category_name}</span>
                    <span className={getStorageChip(listing.storage_requirement)}>{listing.storage_requirement}</span>
                  </div>

                  <h3 className="card-title" style={{ fontSize: '1.05rem' }}>
                    {listing.title || listing.product_name}
                  </h3>

                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
                    <span className="kpi-value" style={{ fontSize: '1.65rem', color: 'var(--primary)' }}>
                      {listing.remaining_claimable_quantity}
                    </span>
                    <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>{listing.unit} available</span>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      fontSize: '0.8rem',
                      fontWeight: 500,
                      color: listing.days_to_expiry <= 1 ? 'var(--danger)' : 'var(--text-secondary)',
                    }}
                  >
                    <Clock size={15} />
                    <span>
                      {listing.days_to_expiry <= 0
                        ? 'Expires today · Urgent pickup'
                        : `Expires in ${Number(listing.days_to_expiry || 0).toFixed(0)} days (${listing.expiry_date})`}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                    <MapPin size={15} style={{ flexShrink: 0, marginTop: '1px' }} />
                    <span>{listing.pickup_address}</span>
                  </div>

                  <div style={{ marginTop: 'auto', paddingTop: '10px', borderTop: '1px solid var(--table-sep)' }}>
                    <button
                      type="button"
                      onClick={() => {
                        setClaimingListing(listing);
                        setClaimQty(Math.min(25, listing.remaining_claimable_quantity));
                      }}
                      className="btn btn-primary"
                      style={{ width: '100%', justifyContent: 'center' }}
                    >
                      Claim This Food Donation
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ------------------------------------------------------------------- */}
      {/* MODAL 1: EXPLAINABLE NGO MATCHING RECOMMENDATIONS                   */}
      {/* ------------------------------------------------------------------- */}
      {matchingListing && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="modal-matches-title">
          <div className="modal-dialog" style={{ maxWidth: '720px' }}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div className="icon-square icon-square-sm icon-orange">
                  <Award size={18} />
                </div>
                <h2 id="modal-matches-title" className="modal-title">
                  NGO Matches for &ldquo;{matchingListing.title || matchingListing.product_name}&rdquo;
                </h2>
              </div>
              <button type="button" className="icon-btn icon-btn-sm" aria-label="Close modal" onClick={() => setMatchingListing(null)}>
                <X size={16} />
              </button>
            </div>

            <div className="modal-body">
              <div className="banner banner-info" style={{ marginBottom: '16px', fontSize: '0.82rem' }}>
                Batch: <strong>{matchingListing.quantity} {matchingListing.unit}</strong> · Storage:{' '}
                <strong>{matchingListing.storage_requirement}</strong> · Shelf Life:{' '}
                <strong>{Number(matchingListing.days_to_expiry || 0).toFixed(0)} days</strong>
              </div>

              {loadingMatches ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div className="skeleton skeleton-line" style={{ height: '72px' }} />
                  <div className="skeleton skeleton-line" style={{ height: '72px' }} />
                </div>
              ) : !matchResults || matchResults.matching_recommendations.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-state-title">No compatible recipient NGOs found</div>
                  <p className="empty-state-desc">No verified partners match this storage and category profile.</p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {matchResults.matching_recommendations.map((rec, idx) => (
                    <div
                      key={rec.ngo_tenant_id}
                      className="card"
                      style={{
                        padding: '16px',
                        background: idx === 0 ? 'var(--success-bg)' : 'var(--card-bg-strong)',
                        borderColor: idx === 0 ? 'var(--success-border)' : 'var(--card-border)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-heading)' }}>
                              {rec.ngo_name}
                            </span>
                            {rec.is_verified && (
                              <span className="chip chip-green">
                                <ShieldCheck size={12} /> Verified
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                            {rec.organization_type} · Max Capacity: {rec.max_capacity_units} units
                          </div>
                        </div>

                        <div style={{ textAlign: 'right' }}>
                          <div
                            className="kpi-value"
                            style={{
                              fontSize: '1.35rem',
                              color: rec.match_score >= 80 ? 'var(--success)' : rec.match_score >= 60 ? 'var(--warning)' : 'var(--text-secondary)',
                            }}
                          >
                            {Number(rec.match_score || 0).toFixed(0)}%
                          </div>
                          <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Fit Score</div>
                        </div>
                      </div>

                      <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px solid var(--table-sep)' }}>
                        <div style={{ fontSize: '0.68rem', textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 700, marginBottom: '4px' }}>
                          Explainable Match Factors
                        </div>
                        <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '0.78rem', color: 'var(--text-primary)' }}>
                          {rec.match_reasons.map((reason, rIdx) => (
                            <li key={rIdx} style={{ marginBottom: '2px' }}>{reason}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="modal-footer">
              <button type="button" onClick={() => setMatchingListing(null)} className="btn btn-secondary">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------------- */}
      {/* MODAL 2: CLAIMS REVIEW & PHYSICAL DISPATCH (DONOR VIEW)             */}
      {/* ------------------------------------------------------------------- */}
      {claimsListing && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="modal-claims-title">
          <div className="modal-dialog" style={{ maxWidth: '680px' }}>
            <div className="modal-header">
              <h2 id="modal-claims-title" className="modal-title">
                Review Claims for &ldquo;{claimsListing.title || claimsListing.product_name}&rdquo;
              </h2>
              <button type="button" className="icon-btn icon-btn-sm" aria-label="Close modal" onClick={() => setClaimsListing(null)}>
                <X size={16} />
              </button>
            </div>

            <div className="modal-body">
              {loadingClaims ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div className="skeleton skeleton-line" style={{ height: '72px' }} />
                  <div className="skeleton skeleton-line" style={{ height: '72px' }} />
                </div>
              ) : listingClaims.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-state-title">No claims submitted yet</div>
                  <p className="empty-state-desc">NGO requests for this batch will appear here for review.</p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {listingClaims.map((claim) => (
                    <div key={claim.id} className="card" style={{ padding: '16px', background: 'var(--card-bg-strong)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '0.94rem', color: 'var(--text-heading)' }}>
                            {claim.ngo_name}
                          </div>
                          <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                            Claimed: <strong>{claim.claimed_quantity} {claim.unit}</strong> · Contact: {claim.claimed_by_user_name}
                          </div>
                          {claim.pickup_time && (
                            <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                              Requested Pickup: {new Date(claim.pickup_time).toLocaleString()}
                            </div>
                          )}
                          {claim.notes && (
                            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontStyle: 'italic', marginTop: '2px' }}>
                              &ldquo;{claim.notes}&rdquo;
                            </div>
                          )}
                        </div>
                        <span className={getSurplusStatusChip(claim.status)}>{claim.status}</span>
                      </div>

                      {claim.pickup_schedule && (
                        <div className="banner banner-info" style={{ marginTop: '10px', flexDirection: 'column', alignItems: 'flex-start', gap: '3px', fontSize: '0.78rem' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center', gap: '8px' }}>
                            <span style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <Truck size={14} /> Logistics Schedule: {claim.pickup_schedule.pickup_date}
                            </span>
                            <span className={getSurplusStatusChip(claim.pickup_schedule.status)}>
                              {claim.pickup_schedule.status}
                            </span>
                          </div>
                          <div>
                            Window: {new Date(claim.pickup_schedule.pickup_start_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} – {new Date(claim.pickup_schedule.pickup_end_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </div>
                          {claim.pickup_schedule.driver_name && (
                            <div>
                              Driver: {claim.pickup_schedule.driver_name} ({claim.pickup_schedule.driver_phone || 'No phone'}) · {claim.pickup_schedule.vehicle_type || 'Vehicle'}
                            </div>
                          )}
                          {claim.pickup_schedule.rescheduled_count > 0 && (
                            <div style={{ color: 'var(--warning)', fontWeight: 600 }}>
                              Rescheduled ({claim.pickup_schedule.rescheduled_count}x): {claim.pickup_schedule.rescheduled_reason}
                            </div>
                          )}
                          {claim.pickup_schedule.cancellation_reason && (
                            <div style={{ color: 'var(--danger)', fontWeight: 600 }}>
                              Alert: {claim.pickup_schedule.cancellation_reason}
                            </div>
                          )}
                        </div>
                      )}

                      <div style={{ marginTop: '12px', paddingTop: '10px', borderTop: '1px solid var(--table-sep)', display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: '8px' }}>
                        {claim.status === 'REQUESTED' && (
                          <>
                            <button type="button" onClick={() => handleReviewClaim(claim.id, 'APPROVE')} className="btn btn-primary btn-sm">
                              <Check size={14} /> Approve Reservation
                            </button>
                            <button type="button" onClick={() => setRejectingClaimId(claim.id)} className="btn btn-danger btn-sm">
                              Decline
                            </button>
                          </>
                        )}
                        {!claim.pickup_schedule && (claim.status === 'APPROVED' || claim.status === 'ACCEPTED') && (
                          <button type="button" onClick={() => handleOpenSchedule(claim)} className="btn btn-secondary btn-sm">
                            <Calendar size={14} /> Schedule Pickup Window
                          </button>
                        )}
                        {claim.pickup_schedule && (claim.pickup_schedule.status === 'SCHEDULED' || claim.pickup_schedule.status === 'RESCHEDULED') && (
                          <>
                            <button type="button" onClick={() => handleMarkReady(claim.id)} className="btn btn-primary btn-sm">
                              <Package size={14} /> Mark Ready
                            </button>
                            <button type="button" onClick={() => handleMarkMissed(claim.id)} className="btn btn-danger btn-sm">
                              Flag Missed
                            </button>
                          </>
                        )}
                        {(claim.status === 'APPROVED' || claim.status === 'READY_FOR_PICKUP' || claim.status === 'PICKED_UP' || claim.pickup_schedule?.status === 'READY_FOR_COLLECTION' || claim.pickup_schedule?.status === 'COLLECTED') && claim.status !== 'COMPLETED' && (
                          <button type="button" onClick={() => handleCompleteHandover(claim.id)} className="btn btn-primary btn-sm">
                            <Truck size={14} /> Confirm Handover &amp; Deduct Stock
                          </button>
                        )}
                      </div>

                      {rejectingClaimId === claim.id && (
                        <div className="banner banner-danger" style={{ marginTop: '10px', flexDirection: 'column', alignItems: 'stretch', gap: '8px' }}>
                          <input
                            type="text"
                            placeholder="Reason for declining..."
                            value={rejectionReason}
                            onChange={(e) => setRejectionReason(e.target.value)}
                            className="form-input"
                          />
                          <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
                            <button type="button" onClick={() => setRejectingClaimId(null)} className="btn btn-secondary btn-sm">
                              Cancel
                            </button>
                            <button type="button" onClick={() => handleReviewClaim(claim.id, 'REJECT')} className="btn btn-danger btn-sm">
                              Confirm Rejection
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="modal-footer">
              <button type="button" onClick={() => setClaimsListing(null)} className="btn btn-secondary">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------------- */}
      {/* MODAL 3: NGO CLAIM SUBMISSION FORM                                  */}
      {/* ------------------------------------------------------------------- */}
      {claimingListing && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="modal-claim-submit-title">
          <div className="modal-dialog" style={{ maxWidth: '520px' }}>
            <form onSubmit={handleSubmitClaim}>
              <div className="modal-header">
                <h2 id="modal-claim-submit-title" className="modal-title">Claim Food Donation</h2>
                <button type="button" className="icon-btn icon-btn-sm" aria-label="Close modal" onClick={() => setClaimingListing(null)}>
                  <X size={16} />
                </button>
              </div>
              <div className="modal-body">
                <div className="banner banner-info" style={{ marginBottom: '16px', flexDirection: 'column', alignItems: 'flex-start', gap: '2px' }}>
                  <div style={{ fontWeight: 600 }}>{claimingListing.title || claimingListing.product_name}</div>
                  <div style={{ fontSize: '0.8rem' }}>
                    Max claimable: <strong>{claimingListing.remaining_claimable_quantity} {claimingListing.unit}</strong>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Quantity to Rescue ({claimingListing.unit}) *</label>
                  <input
                    type="number"
                    min="1"
                    max={claimingListing.remaining_claimable_quantity}
                    step="0.5"
                    value={claimQty}
                    onChange={(e) => setClaimQty(parseFloat(e.target.value) || 0)}
                    className="form-input"
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Estimated Collection Time</label>
                  <input
                    type="datetime-local"
                    value={claimPickupTime}
                    onChange={(e) => setClaimPickupTime(e.target.value)}
                    className="form-input"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Notes for Food Business Donor</label>
                  <textarea
                    rows={2}
                    placeholder="e.g. Bringing refrigerated van; distributing to shelter tonight."
                    value={claimNotes}
                    onChange={(e) => setClaimNotes(e.target.value)}
                    className="form-textarea"
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" onClick={() => setClaimingListing(null)} className="btn btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={submittingClaim} className="btn btn-primary">
                  {submittingClaim ? 'Submitting...' : 'Submit Claim Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------------- */}
      {/* MODAL 4: CREATE SURPLUS LISTING (DONOR VIEW)                        */}
      {/* ------------------------------------------------------------------- */}
      {showCreateModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="modal-create-listing-title">
          <div className="modal-dialog" style={{ maxWidth: '600px' }}>
            <form onSubmit={handleCreateListing}>
              <div className="modal-header">
                <h2 id="modal-create-listing-title" className="modal-title">Create Surplus Food Listing</h2>
                <button type="button" className="icon-btn icon-btn-sm" aria-label="Close modal" onClick={() => setShowCreateModal(false)}>
                  <X size={16} />
                </button>
              </div>
              <div className="modal-body">
                {createError && (
                  <div className="banner banner-danger" style={{ marginBottom: '14px' }} role="alert">
                    <AlertTriangle size={16} />
                    <span>{createError}</span>
                  </div>
                )}

                <div className="form-group">
                  <label className="form-label">Select Inventory Item *</label>
                  <select
                    value={selectedItemId}
                    onChange={(e) => {
                      setSelectedItemId(e.target.value);
                      const item = inventoryItems.find((i) => i.id === e.target.value);
                      if (item) {
                        setListingTitle(`Surplus ${item.name}`);
                        setListingQty(Math.min(10, item.current_quantity));
                      }
                    }}
                    className="form-select"
                    required
                  >
                    <option value="">-- Choose inventory item --</option>
                    {inventoryItems.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name} ({item.current_quantity} {item.unit} on hand · Expires: {item.expiry_date})
                      </option>
                    ))}
                  </select>
                </div>

                {selectedItemData && (
                  <div className="banner banner-info" style={{ marginBottom: '14px', fontSize: '0.8rem' }}>
                    Available On-Hand: <strong>{selectedItemData.current_quantity} {selectedItemData.unit}</strong> · Storage:{' '}
                    <strong>{selectedItemData.storage_requirement}</strong> · Expiry: <strong>{selectedItemData.expiry_date}</strong>
                  </div>
                )}

                <div className="form-group">
                  <label className="form-label">Listing Title</label>
                  <input
                    type="text"
                    value={listingTitle}
                    onChange={(e) => setListingTitle(e.target.value)}
                    className="form-input"
                    placeholder="e.g. Fresh Bakery Loaves & Pastries"
                  />
                </div>

                <div className="grid-cols-2" style={{ marginBottom: '14px' }}>
                  <div className="form-group">
                    <label className="form-label">Quantity to Earmark *</label>
                    <input
                      type="number"
                      min="0.5"
                      step="0.5"
                      value={listingQty}
                      onChange={(e) => setListingQty(parseFloat(e.target.value) || 0)}
                      className="form-input"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Available Until *</label>
                    <input
                      type="datetime-local"
                      value={availableUntil}
                      onChange={(e) => setAvailableUntil(e.target.value)}
                      className="form-input"
                      required
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Pickup Address *</label>
                  <input
                    type="text"
                    value={pickupAddress}
                    onChange={(e) => setPickupAddress(e.target.value)}
                    className="form-input"
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Pickup Instructions</label>
                  <textarea
                    rows={2}
                    value={pickupInstructions}
                    onChange={(e) => setPickupInstructions(e.target.value)}
                    className="form-textarea"
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" onClick={() => setShowCreateModal(false)} className="btn btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={creatingListing} className="btn btn-primary">
                  {creatingListing ? 'Creating...' : 'Earmark & Publish Surplus'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------------- */}
      {/* MODAL 5: NGO OPERATIONAL CAPABILITIES PROFILE                       */}
      {/* ------------------------------------------------------------------- */}
      {showProfileModal && ngoProfile && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="modal-profile-title">
          <div className="modal-dialog" style={{ maxWidth: '640px' }}>
            <form onSubmit={handleSaveNgoProfile}>
              <div className="modal-header">
                <h2 id="modal-profile-title" className="modal-title">NGO Operational Rescue Capabilities</h2>
                <button type="button" className="icon-btn icon-btn-sm" aria-label="Close modal" onClick={() => setShowProfileModal(false)}>
                  <X size={16} />
                </button>
              </div>
              <div className="modal-body">
                <div className="grid-cols-2" style={{ marginBottom: '14px' }}>
                  <div className="form-group">
                    <label className="form-label">Contact Person</label>
                    <input
                      type="text"
                      value={ngoProfile.contact_person}
                      onChange={(e) => setNgoProfile({ ...ngoProfile, contact_person: e.target.value })}
                      className="form-input"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Contact Phone</label>
                    <input
                      type="text"
                      value={ngoProfile.contact_phone}
                      onChange={(e) => setNgoProfile({ ...ngoProfile, contact_phone: e.target.value })}
                      className="form-input"
                      required
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Operating Address</label>
                  <input
                    type="text"
                    value={ngoProfile.address}
                    onChange={(e) => setNgoProfile({ ...ngoProfile, address: e.target.value })}
                    className="form-input"
                    required
                  />
                </div>

                <div className="grid-cols-2" style={{ marginBottom: '14px' }}>
                  <div className="form-group">
                    <label className="form-label">Max Single Batch Capacity (units)</label>
                    <input
                      type="number"
                      value={ngoProfile.max_capacity_units}
                      onChange={(e) => setNgoProfile({ ...ngoProfile, max_capacity_units: parseFloat(e.target.value) || 0 })}
                      className="form-input"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Service Radius (km)</label>
                    <input
                      type="number"
                      value={ngoProfile.service_radius_km}
                      onChange={(e) => setNgoProfile({ ...ngoProfile, service_radius_km: parseFloat(e.target.value) || 0 })}
                      className="form-input"
                      required
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Storage Capabilities (Cold-Chain)</label>
                  <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', marginTop: '6px' }}>
                    {['AMBIENT', 'REFRIGERATED', 'FROZEN'].map((fac) => {
                      const isChecked = ngoProfile.storage_facilities.includes(fac);
                      return (
                        <label key={fac} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', color: 'var(--text-primary)' }}>
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              const next = e.target.checked
                                ? [...ngoProfile.storage_facilities, fac]
                                : ngoProfile.storage_facilities.filter((f) => f !== fac);
                              setNgoProfile({ ...ngoProfile, storage_facilities: next });
                            }}
                          />
                          <span>{fac}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Accepted Food Categories</label>
                  <div className="form-hint" style={{ marginBottom: '6px' }}>
                    Current: {ngoProfile.accepted_categories.join(', ')}
                  </div>
                  <div className="filter-pills">
                    {['ALL', 'Bakery', 'Dairy', 'Produce', 'Meat', 'Pantry'].map((cat) => {
                      const active = ngoProfile.accepted_categories.includes(cat);
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            let next: string[];
                            if (cat === 'ALL') {
                              next = ['ALL'];
                            } else {
                              const withoutAll = ngoProfile.accepted_categories.filter((c) => c !== 'ALL');
                              next = active ? withoutAll.filter((c) => c !== cat) : [...withoutAll, cat];
                              if (next.length === 0) next = ['ALL'];
                            }
                            setNgoProfile({ ...ngoProfile, accepted_categories: next });
                          }}
                          className={`filter-pill ${active ? 'active' : ''}`}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" onClick={() => setShowProfileModal(false)} className="btn btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={profileSaving} className="btn btn-primary">
                  {profileSaving ? 'Saving...' : 'Save Profile Capabilities'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------------- */}
      {/* MODAL 6: SCHEDULE PICKUP LOGISTICS (Phase 2)                        */}
      {/* ------------------------------------------------------------------- */}
      {schedulingClaim && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="modal-sched-title" style={{ zIndex: 110 }}>
          <div className="modal-dialog" style={{ maxWidth: '580px' }}>
            <form onSubmit={handleSaveSchedule}>
              <div className="modal-header">
                <h2 id="modal-sched-title" className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Calendar size={18} color="var(--primary)" /> Schedule Pickup Logistics
                </h2>
                <button type="button" className="icon-btn icon-btn-sm" aria-label="Close modal" onClick={() => setSchedulingClaim(null)}>
                  <X size={16} />
                </button>
              </div>

              <div className="modal-body">
                <div className="banner banner-info" style={{ marginBottom: '14px', fontSize: '0.82rem' }}>
                  Rescuing: <strong>{schedulingClaim.claimed_quantity} {schedulingClaim.unit}</strong> of <em>{schedulingClaim.listing_title}</em>
                </div>

                <div className="form-group">
                  <label className="form-label">Pickup Date *</label>
                  <input type="date" value={schedDate} onChange={(e) => setSchedDate(e.target.value)} className="form-input" required />
                </div>

                <div className="grid-cols-2" style={{ marginBottom: '14px' }}>
                  <div className="form-group">
                    <label className="form-label">Window Start *</label>
                    <input type="datetime-local" value={schedStartTime} onChange={(e) => setSchedStartTime(e.target.value)} className="form-input" required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Window End *</label>
                    <input type="datetime-local" value={schedEndTime} onChange={(e) => setSchedEndTime(e.target.value)} className="form-input" required />
                  </div>
                </div>

                <div className="grid-cols-2" style={{ marginBottom: '14px' }}>
                  <div className="form-group">
                    <label className="form-label">Vehicle Type</label>
                    <select value={schedVehicleType} onChange={(e) => setSchedVehicleType(e.target.value)} className="form-select">
                      <option value="VAN">Cargo Van</option>
                      <option value="REFRIGERATED_TRUCK">Refrigerated Truck (Cold-Chain)</option>
                      <option value="CAR">Personal Car / Hatchback</option>
                      <option value="CARGO_BIKE">Cargo Bike / Courier</option>
                      <option value="OTHER">Other Logistics</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Driver / Volunteer Name</label>
                    <input type="text" placeholder="e.g. Alex Volunteer" value={schedDriverName} onChange={(e) => setSchedDriverName(e.target.value)} className="form-input" />
                  </div>
                </div>

                <div className="grid-cols-2" style={{ marginBottom: '14px' }}>
                  <div className="form-group">
                    <label className="form-label">Driver Phone</label>
                    <input type="tel" placeholder="+1-555-0100" value={schedDriverPhone} onChange={(e) => setSchedDriverPhone(e.target.value)} className="form-input" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Pickup Location</label>
                    <input type="text" value={schedLocation} onChange={(e) => setSchedLocation(e.target.value)} className="form-input" required />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Special Handling / Instructions</label>
                  <textarea rows={2} placeholder="e.g. ring back dock bell, bring coolers" value={schedInstructions} onChange={(e) => setSchedInstructions(e.target.value)} className="form-textarea" />
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" onClick={() => setSchedulingClaim(null)} className="btn btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={scheduleLoading} className="btn btn-primary">
                  {scheduleLoading ? 'Confirming...' : 'Lock Pickup Window'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------------- */}
      {/* MODAL 7: RESCHEDULE PICKUP (Phase 2)                                */}
      {/* ------------------------------------------------------------------- */}
      {reschedulingClaim && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="modal-resched-title" style={{ zIndex: 110 }}>
          <div className="modal-dialog" style={{ maxWidth: '540px' }}>
            <form onSubmit={handleSaveReschedule}>
              <div className="modal-header">
                <h2 id="modal-resched-title" className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <RefreshCw size={18} color="var(--primary)" /> Reschedule Pickup Window
                </h2>
                <button type="button" className="icon-btn icon-btn-sm" aria-label="Close modal" onClick={() => setReschedulingClaim(null)}>
                  <X size={16} />
                </button>
              </div>

              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">New Pickup Date *</label>
                  <input type="date" value={schedDate} onChange={(e) => setSchedDate(e.target.value)} className="form-input" required />
                </div>

                <div className="grid-cols-2" style={{ marginBottom: '14px' }}>
                  <div className="form-group">
                    <label className="form-label">New Window Start *</label>
                    <input type="datetime-local" value={schedStartTime} onChange={(e) => setSchedStartTime(e.target.value)} className="form-input" required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">New Window End *</label>
                    <input type="datetime-local" value={schedEndTime} onChange={(e) => setSchedEndTime(e.target.value)} className="form-input" required />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Reason for Rescheduling *</label>
                  <input
                    type="text"
                    placeholder="e.g. Vehicle delay, volunteer schedule adjustment"
                    value={reschedReason}
                    onChange={(e) => setReschedReason(e.target.value)}
                    className="form-input"
                    required
                  />
                </div>

                <div className="grid-cols-2">
                  <div className="form-group">
                    <label className="form-label">Driver Name</label>
                    <input type="text" value={schedDriverName} onChange={(e) => setSchedDriverName(e.target.value)} className="form-input" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Driver Phone</label>
                    <input type="tel" value={schedDriverPhone} onChange={(e) => setSchedDriverPhone(e.target.value)} className="form-input" />
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" onClick={() => setReschedulingClaim(null)} className="btn btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={scheduleLoading} className="btn btn-primary">
                  {scheduleLoading ? 'Updating...' : 'Update & Notify Counterpart'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
