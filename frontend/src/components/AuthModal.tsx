import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import { UserSummary } from '../types';

interface AuthModalProps {
  currentUser: UserSummary | null;
  onClose: () => void;
  onLoginSuccess: (user: UserSummary, token: string) => void;
  onLogout: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  currentUser,
  onClose,
  onLoginSuccess,
  onLogout,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState<string>('green.grocer@example.com');
  const [password, setPassword] = useState<string>('Password123!');
  const [fullName, setFullName] = useState<string>('');
  const [role, setRole] = useState<string>('STORE_MANAGER');
  const [tenantName, setTenantName] = useState<string>('');
  const [businessType, setBusinessType] = useState<string>('SUPERMARKET');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (mode === 'login') {
        const data = await api.login(email.trim(), password);
        onLoginSuccess(data.user, data.access_token);
        onClose();
      } else {
        if (password.length < 8) {
          throw new Error('Password must be at least 8 characters long.');
        }
        if (!fullName.trim()) {
          throw new Error('Full name is required.');
        }
        const data = await api.register({
          email: email.trim(),
          password,
          full_name: fullName.trim(),
          role,
          tenant_name: tenantName.trim() || undefined,
          business_type: businessType,
        });
        onLoginSuccess(data.user, data.access_token);
        onClose();
      }
    } catch (err: any) {
      setError(err.message || 'Authentication failed. Please verify input fields.');
    } finally {
      setSubmitting(false);
    }
  };

  const setDemoCredentials = (demoEmail: string) => {
    setMode('login');
    setEmail(demoEmail);
    setPassword('Password123!');
    setError(null);
  };

  const initials = currentUser
    ? currentUser.full_name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() || '')
        .join('')
    : '';

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-content" style={{ maxWidth: '460px' }}>
        {/* Modal Header */}
        <div className="modal-header">
          <div className="modal-title" id="auth-modal-title">
            <span className="icon-square icon-square-sm icon-green" aria-hidden="true">
              <KeyRound size={18} />
            </span>
            <span>{currentUser ? 'Active User Session' : 'Account Authentication'}</span>
          </div>
          <button
            type="button"
            className="icon-btn icon-btn-sm"
            onClick={onClose}
            aria-label="Close authentication modal"
          >
            <X size={16} />
          </button>
        </div>

        {currentUser ? (
          <div className="modal-body">
            <div
              className="glass-card"
              style={{
                padding: '16px',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div className="user-avatar" style={{ width: '44px', height: '44px', fontSize: '0.9rem' }}>
                  {initials || 'U'}
                </div>
                <div style={{ minWidth: 0 }}>
                  <div
                    className="font-heading"
                    style={{ fontSize: '0.98rem', fontWeight: 600, color: 'var(--text-heading)' }}
                  >
                    {currentUser.full_name}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }} className="truncate">
                    {currentUser.email}
                  </div>
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: '0.82rem',
                  paddingTop: '10px',
                  borderTop: '1px solid var(--card-border-subtle)',
                }}
              >
                <span className="text-muted">Assigned Role</span>
                <span className="chip chip-blue">{currentUser.role.replace(/_/g, ' ')}</span>
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: '0.82rem',
                }}
              >
                <span className="text-muted">Tenant ID</span>
                <span
                  className="text-mono"
                  style={{ fontWeight: 600, fontSize: '0.78rem', color: 'var(--text-secondary)' }}
                >
                  {currentUser.tenant_id || 'Platform Admin'}
                </span>
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: '0.82rem',
                }}
              >
                <span className="text-muted">Security</span>
                <span className="chip chip-green">
                  <ShieldCheck size={13} /> Signed JWT Active
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onLogout();
                onClose();
              }}
              className="btn btn-secondary"
              style={{ width: '100%', color: 'var(--danger)' }}
            >
              <LogOut size={16} /> Sign Out of Account
            </button>
          </div>
        ) : (
          <div className="modal-body">
            {/* Mode Selector Tabs */}
            <div className="segmented-control" style={{ width: '100%', display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
              <button
                type="button"
                className={`segmented-btn ${mode === 'login' ? 'active' : ''}`}
                style={{ justifyContent: 'center' }}
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
              >
                Sign In
              </button>
              <button
                type="button"
                className={`segmented-btn ${mode === 'register' ? 'active' : ''}`}
                style={{ justifyContent: 'center' }}
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
              >
                Register Account
              </button>
            </div>

            {error && (
              <div className="banner banner-danger" role="alert">
                <AlertCircle size={16} style={{ flexShrink: 0 }} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit}>
              {mode === 'register' && (
                <>
                  <div className="form-group">
                    <label htmlFor="auth-full-name" className="form-label">
                      Full Name
                    </label>
                    <div className="input-icon-wrap">
                      <span className="input-icon-left" aria-hidden="true">
                        <User size={16} />
                      </span>
                      <input
                        id="auth-full-name"
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="form-input"
                        placeholder="Alex Morgan"
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <label htmlFor="auth-role" className="form-label">
                      Assigned Role
                    </label>
                    <select
                      id="auth-role"
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      className="form-select"
                    >
                      <option value="STORE_MANAGER">Store Manager (Inventory &amp; Surplus)</option>
                      <option value="BUSINESS_OWNER">Business Owner (Executive &amp; Reorders)</option>
                      <option value="INVENTORY_STAFF">Inventory Staff (Receiving &amp; POS)</option>
                      <option value="RECIPIENT_NGO">Recipient NGO (Food Rescue &amp; Claims)</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label htmlFor="auth-tenant-name" className="form-label">
                      Organization Name (Optional)
                    </label>
                    <div className="input-icon-wrap">
                      <span className="input-icon-left" aria-hidden="true">
                        <Building2 size={16} />
                      </span>
                      <input
                        id="auth-tenant-name"
                        type="text"
                        value={tenantName}
                        onChange={(e) => setTenantName(e.target.value)}
                        className="form-input"
                        placeholder="Harbor Organic Market"
                      />
                    </div>
                  </div>

                  {tenantName && (
                    <div className="form-group">
                      <label htmlFor="auth-business-type" className="form-label">
                        Business Type
                      </label>
                      <select
                        id="auth-business-type"
                        value={businessType}
                        onChange={(e) => setBusinessType(e.target.value)}
                        className="form-select"
                      >
                        <option value="SUPERMARKET">Supermarket / Grocery</option>
                        <option value="RESTAURANT">Restaurant / Cafe</option>
                        <option value="BAKERY">Bakery</option>
                        <option value="HOTEL">Hotel / Hospitality</option>
                        <option value="WHOLESALER">Wholesaler / Distributor</option>
                        <option value="NGO_RECIPIENT">NGO / Food Bank</option>
                      </select>
                    </div>
                  )}
                </>
              )}

              <div className="form-group">
                <label htmlFor="auth-email" className="form-label">
                  Email Address
                </label>
                <div className="input-icon-wrap">
                  <span className="input-icon-left" aria-hidden="true">
                    <Mail size={16} />
                  </span>
                  <input
                    id="auth-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="form-input"
                    placeholder="name@business.example"
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="auth-password" className="form-label">
                  Password {mode === 'register' && <span style={{ textTransform: 'none', fontWeight: 500 }}>(min. 8 characters)</span>}
                </label>
                <div className="input-icon-wrap">
                  <span className="input-icon-left" aria-hidden="true">
                    <Lock size={16} />
                  </span>
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={mode === 'register' ? 8 : 1}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="form-input"
                    placeholder="Enter password"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn btn-primary"
                style={{ width: '100%' }}
              >
                {submitting
                  ? mode === 'login'
                    ? 'Authenticating...'
                    : 'Creating Account...'
                  : mode === 'login'
                  ? 'Sign In with JWT'
                  : 'Register Account & Sign In'}
              </button>
            </form>

            {/* Quick Demo Credentials */}
            {mode === 'login' && (
              <div
                style={{
                  marginTop: '8px',
                  paddingTop: '14px',
                  borderTop: '1px solid var(--card-border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <span className="sidebar-label" style={{ padding: 0 }}>
                  Quick Demo Switcher
                </span>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <button
                    type="button"
                    onClick={() => setDemoCredentials('green.grocer@example.com')}
                    className="btn btn-secondary btn-sm"
                    style={{ width: '100%', justifyContent: 'space-between' }}
                  >
                    <span>Green Grocer</span>
                    <span className="chip chip-blue" style={{ padding: '2px 8px', fontSize: '0.65rem' }}>
                      STORE_MANAGER
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDemoCredentials('artisan.bakery@example.com')}
                    className="btn btn-secondary btn-sm"
                    style={{ width: '100%', justifyContent: 'space-between' }}
                  >
                    <span>Artisan Bakery</span>
                    <span className="chip chip-orange" style={{ padding: '2px 8px', fontSize: '0.65rem' }}>
                      BUSINESS_OWNER
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDemoCredentials('foodbank@example.com')}
                    className="btn btn-secondary btn-sm"
                    style={{ width: '100%', justifyContent: 'space-between' }}
                  >
                    <span>Community Food Bank</span>
                    <span className="chip chip-green" style={{ padding: '2px 8px', fontSize: '0.65rem' }}>
                      RECIPIENT_NGO
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
