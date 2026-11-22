import React, { useState } from 'react';
import {
  Building2,
  CheckCircle2,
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

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: '440px' }}>
        {/* Modal Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
              }}
            >
              <KeyRound size={18} />
            </div>
            <h3 style={{ fontSize: '1.125rem', fontWeight: 700, margin: 0, color: 'var(--gray-900)' }}>
              {currentUser ? 'Active User Session' : 'Account Authentication'}
            </h3>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--gray-500)' }}>
            <X size={18} />
          </button>
        </div>

        {currentUser ? (
          /* Active Session View */
          <div>
            <div
              style={{
                background: '#f8fafc',
                border: '1px solid var(--border)',
                borderRadius: '8px',
                padding: '16px',
                marginBottom: '16px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
                <div
                  style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: '50%',
                    background: '#e0e7ff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#4338ca',
                    fontWeight: 700,
                  }}
                >
                  {currentUser.full_name.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <div style={{ fontSize: '0.9375rem', fontWeight: 700, color: 'var(--gray-900)' }}>
                    {currentUser.full_name}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--gray-500)' }}>{currentUser.email}</div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8125rem', padding: '6px 0', borderTop: '1px solid var(--border)' }}>
                <span style={{ color: 'var(--gray-500)' }}>Assigned Role:</span>
                <span className="badge badge-notice" style={{ fontSize: '0.6875rem' }}>
                  {currentUser.role}
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8125rem', padding: '6px 0' }}>
                <span style={{ color: 'var(--gray-500)' }}>Tenant ID:</span>
                <span style={{ fontWeight: 600, fontSize: '0.75rem', color: 'var(--gray-700)' }}>
                  {currentUser.tenant_id || 'Platform Admin'}
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8125rem', padding: '6px 0' }}>
                <span style={{ color: 'var(--gray-500)' }}>Security:</span>
                <span style={{ color: 'var(--success)', fontWeight: 600, fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <ShieldCheck size={14} /> Signed JWT Session Active
                </span>
              </div>
            </div>

            <button
              onClick={() => {
                onLogout();
                onClose();
              }}
              className="btn btn-secondary"
              style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', color: 'var(--danger)' }}
            >
              <LogOut size={16} /> Sign Out of Account
            </button>
          </div>
        ) : (
          /* Authentication / Registration Form */
          <div>
            {/* Mode Selector Tabs */}
            <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', background: '#f1f5f9', padding: '4px', borderRadius: '8px' }}>
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                style={{
                  flex: 1,
                  padding: '8px',
                  borderRadius: '6px',
                  border: 'none',
                  fontWeight: 600,
                  fontSize: '0.8125rem',
                  cursor: 'pointer',
                  background: mode === 'login' ? '#ffffff' : 'transparent',
                  color: mode === 'login' ? 'var(--gray-900)' : 'var(--gray-500)',
                  boxShadow: mode === 'login' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                }}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                style={{
                  flex: 1,
                  padding: '8px',
                  borderRadius: '6px',
                  border: 'none',
                  fontWeight: 600,
                  fontSize: '0.8125rem',
                  cursor: 'pointer',
                  background: mode === 'register' ? '#ffffff' : 'transparent',
                  color: mode === 'register' ? 'var(--gray-900)' : 'var(--gray-500)',
                  boxShadow: mode === 'register' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                }}
              >
                Register Account
              </button>
            </div>

            {error && (
              <div
                style={{
                  padding: '10px 12px',
                  background: 'var(--danger-bg)',
                  color: 'var(--danger)',
                  borderRadius: '6px',
                  fontSize: '0.8125rem',
                  marginBottom: '14px',
                }}
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              {mode === 'register' && (
                <>
                  <div style={{ marginBottom: '14px' }}>
                    <label className="form-label">Full Name</label>
                    <div style={{ position: 'relative' }}>
                      <User
                        size={16}
                        color="var(--gray-400)"
                        style={{ position: 'absolute', left: '10px', top: '10px' }}
                      />
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="form-input"
                        style={{ paddingLeft: '34px' }}
                        placeholder="Alex Morgan"
                      />
                    </div>
                  </div>

                  <div style={{ marginBottom: '14px' }}>
                    <label className="form-label">Assigned Role</label>
                    <select
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      className="form-select"
                    >
                      <option value="STORE_MANAGER">Store Manager (Inventory & Surplus)</option>
                      <option value="BUSINESS_OWNER">Business Owner (Executive & Reorders)</option>
                      <option value="INVENTORY_STAFF">Inventory Staff (Receiving & POS)</option>
                      <option value="RECIPIENT_NGO">Recipient NGO (Food Rescue & Claims)</option>
                    </select>
                  </div>

                  <div style={{ marginBottom: '14px' }}>
                    <label className="form-label">Organization / Business Name (Optional)</label>
                    <div style={{ position: 'relative' }}>
                      <Building2
                        size={16}
                        color="var(--gray-400)"
                        style={{ position: 'absolute', left: '10px', top: '10px' }}
                      />
                      <input
                        type="text"
                        value={tenantName}
                        onChange={(e) => setTenantName(e.target.value)}
                        className="form-input"
                        style={{ paddingLeft: '34px' }}
                        placeholder="Harbor Organic Market"
                      />
                    </div>
                  </div>

                  {tenantName && (
                    <div style={{ marginBottom: '14px' }}>
                      <label className="form-label">Business Type</label>
                      <select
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

              <div style={{ marginBottom: '14px' }}>
                <label className="form-label">Email Address</label>
                <div style={{ position: 'relative' }}>
                  <Mail
                    size={16}
                    color="var(--gray-400)"
                    style={{ position: 'absolute', left: '10px', top: '10px' }}
                  />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="form-input"
                    style={{ paddingLeft: '34px' }}
                    placeholder="name@business.example"
                  />
                </div>
              </div>

              <div style={{ marginBottom: '16px' }}>
                <label className="form-label">Password {mode === 'register' && <span style={{ fontSize: '0.75rem', color: 'var(--gray-500)' }}>(min. 8 characters)</span>}</label>
                <div style={{ position: 'relative' }}>
                  <Lock
                    size={16}
                    color="var(--gray-400)"
                    style={{ position: 'absolute', left: '10px', top: '10px' }}
                  />
                  <input
                    type="password"
                    required
                    minLength={mode === 'register' ? 8 : 1}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="form-input"
                    style={{ paddingLeft: '34px' }}
                    placeholder="••••••••••••"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn btn-primary"
                style={{ width: '100%', padding: '10px', fontSize: '0.875rem', fontWeight: 600 }}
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
              <div style={{ marginTop: '20px', paddingTop: '16px', borderTop: '1px solid var(--border)' }}>
                <span style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--gray-500)', textTransform: 'uppercase' }}>
                  Quick Demo Switcher
                </span>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '8px' }}>
                  <button
                    type="button"
                    onClick={() => setDemoCredentials('green.grocer@example.com')}
                    className="btn btn-secondary"
                    style={{ textAlign: 'left', fontSize: '0.75rem', padding: '6px 10px', display: 'flex', justifyContent: 'space-between' }}
                  >
                    <span>Green Grocer (Store Manager)</span>
                    <span style={{ color: 'var(--gray-400)' }}>STORE_MANAGER</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDemoCredentials('artisan.bakery@example.com')}
                    className="btn btn-secondary"
                    style={{ textAlign: 'left', fontSize: '0.75rem', padding: '6px 10px', display: 'flex', justifyContent: 'space-between' }}
                  >
                    <span>Artisan Bakery (Business Owner)</span>
                    <span style={{ color: 'var(--gray-400)' }}>BUSINESS_OWNER</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDemoCredentials('foodbank@example.com')}
                    className="btn btn-secondary"
                    style={{ textAlign: 'left', fontSize: '0.75rem', padding: '6px 10px', display: 'flex', justifyContent: 'space-between' }}
                  >
                    <span>Community Food Bank (NGO)</span>
                    <span style={{ color: 'var(--gray-400)' }}>RECIPIENT_NGO</span>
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
