import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  History,
  KeyRound,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Server,
  X,
  Zap,
} from 'lucide-react';
import { api } from '../services/api';
import { PosIntegration, PosSyncResponse } from '../types';

interface SessionSyncEntry extends PosSyncResponse {
  synced_at: string;
  integration_name: string;
}

export const PosIntegrationsView: React.FC = () => {
  const [integrations, setIntegrations] = useState<PosIntegration[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // New Integration Form
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const [provider, setProvider] = useState<string>('MOCK_SQUARE');
  const [integrationName, setIntegrationName] = useState<string>('Register Terminal #1');
  const [apiKey, setApiKey] = useState<string>('');
  const [creating, setCreating] = useState<boolean>(false);
  const [newSecretBanner, setNewSecretBanner] = useState<{ name: string; secret: string } | null>(null);

  // Syncing States
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [lastSyncResult, setLastSyncResult] = useState<PosSyncResponse | null>(null);
  const [sessionSyncLog, setSessionSyncLog] = useState<SessionSyncEntry[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const loadIntegrations = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.getPosIntegrations();
      setIntegrations(res);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to load POS integrations');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadIntegrations();
  }, []);

  // Close create modal on Escape key when not creating
  useEffect(() => {
    if (!showCreateModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !creating) {
        setShowCreateModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showCreateModal, creating]);

  const handleCreateIntegration = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setErrorMsg(null);
    try {
      const created = await api.createPosIntegration({
        provider,
        integration_name: integrationName.trim(),
        api_key: apiKey.trim() || undefined,
      });

      if (created.webhook_signing_secret) {
        setNewSecretBanner({
          name: created.integration_name,
          secret: created.webhook_signing_secret,
        });
      }

      setShowCreateModal(false);
      setApiKey('');
      setIntegrationName('Register Terminal #2');
      loadIntegrations();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to create POS integration');
    } finally {
      setCreating(false);
    }
  };

  const handleTriggerSync = async (integration: PosIntegration) => {
    setSyncingId(integration.id);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await api.syncPosIntegration(integration.id);
      setLastSyncResult(res);
      setSessionSyncLog((prev) => [
        {
          ...res,
          synced_at: new Date().toISOString(),
          integration_name: integration.integration_name,
        },
        ...prev,
      ]);
      setSuccessMsg(
        `Successfully synced ${res.synced_items_count} items from ${integration.provider} (${res.adjusted_transactions_count} stock transactions adjusted).`
      );
      loadIntegrations();
    } catch (err: any) {
      setErrorMsg(err.message || 'POS inventory sync failed');
    } finally {
      setSyncingId(null);
    }
  };

  const copyToClipboard = (text: string, keyId: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(keyId);
    window.setTimeout(() => {
      setCopiedKey((current) => (current === keyId ? null : current));
    }, 2000);
  };

  const getProviderIconClass = (providerName: string) => {
    if (providerName.includes('SQUARE')) return 'icon-square icon-blue';
    if (providerName.includes('CLOVER')) return 'icon-square icon-green';
    return 'icon-square icon-purple';
  };

  const getSyncStatusChip = (status: string) => {
    const upper = status.toUpperCase();
    if (upper.includes('SUCCESS') || upper.includes('COMPLET') || upper === 'OK') {
      return 'chip chip-green';
    }
    if (upper.includes('PEND') || upper.includes('PARTIAL') || upper.includes('WARN')) {
      return 'chip chip-amber';
    }
    if (upper.includes('FAIL') || upper.includes('ERR')) {
      return 'chip chip-red';
    }
    return 'chip chip-blue';
  };

  return (
    <div className="page-stack">
      {/* Compact Header Action Bar */}
      <div className="page-header">
        <div className="page-header-text">
          <p className="page-subtitle">
            Provider-independent adapter architecture for Square, Clover, and real-time sales webhook synchronization.
          </p>
        </div>

        <div className="page-actions">
          <button type="button" className="btn btn-primary" onClick={() => setShowCreateModal(true)}>
            <Plus size={16} aria-hidden="true" />
            Connect POS Provider
          </button>
        </div>
      </div>

      {/* Notifications */}
      {errorMsg && (
        <div className="banner banner-danger" role="alert" style={{ justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
            <AlertCircle size={18} style={{ flexShrink: 0 }} aria-hidden="true" />
            <span>
              <strong>Error:</strong> {errorMsg}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="icon-btn icon-btn-sm"
            aria-label="Dismiss error notification"
            style={{ color: 'var(--danger)', borderColor: 'var(--danger-border)', background: 'rgba(255,255,255,0.65)' }}
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      )}

      {successMsg && (
        <div className="banner banner-success" role="status" style={{ justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
            <CheckCircle2 size={18} style={{ flexShrink: 0 }} aria-hidden="true" />
            <span>{successMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMsg(null)}
            className="icon-btn icon-btn-sm"
            aria-label="Dismiss success notification"
            style={{ color: 'var(--success)', borderColor: 'var(--success-border)', background: 'rgba(255,255,255,0.65)' }}
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* New Webhook Secret Single-View Alert */}
      {newSecretBanner && (
        <div
          className="glass-card-strong"
          role="region"
          aria-label="New webhook signing secret"
          style={{
            borderColor: 'var(--info-border)',
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-3)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--space-3)' }}>
            <div className="icon-square icon-square-sm icon-blue" aria-hidden="true">
              <KeyRound size={18} />
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <h4 className="card-title" style={{ margin: 0, color: 'var(--info)' }}>
                Save Webhook Signing Secret for &quot;{newSecretBanner.name}&quot;
              </h4>
              <p className="card-subtitle" style={{ color: 'var(--text-secondary)' }}>
                This secret is used by your external POS provider to generate HMAC-SHA256 signatures. It will never be shown again.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center', flexWrap: 'wrap' }}>
            <code
              style={{
                background: 'rgba(255, 255, 255, 0.85)',
                padding: '9px 14px',
                borderRadius: '12px',
                border: '1px solid var(--info-border)',
                fontSize: '0.8125rem',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                color: 'var(--text-heading)',
                flex: '1 1 240px',
                wordBreak: 'break-all',
              }}
            >
              {newSecretBanner.secret}
            </code>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => copyToClipboard(newSecretBanner.secret, 'secret-banner')}
            >
              {copiedKey === 'secret-banner' ? (
                <>
                  <Check size={14} aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy size={14} aria-hidden="true" />
                  Copy Secret
                </>
              )}
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setNewSecretBanner(null)}>
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Integrations List */}
      <div className="card">
        <div className="card-header" style={{ alignItems: 'center' }}>
          <div style={{ minWidth: 0 }}>
            <h3 className="card-title" style={{ margin: 0 }}>
              Configured POS Adapters ({integrations.length})
            </h3>
            <p className="card-subtitle">Manage terminal connections, webhook URLs, and manual catalog syncs.</p>
          </div>
          <button
            type="button"
            className="icon-btn icon-btn-sm"
            onClick={loadIntegrations}
            disabled={loading}
            aria-label="Refresh POS integrations"
            title="Refresh POS integrations"
          >
            <RefreshCw size={15} className={loading ? 'spin' : ''} aria-hidden="true" />
          </button>
        </div>

        {loading ? (
          <div className="grid-cols-2" aria-busy="true" aria-live="polite">
            <div className="skeleton skeleton-card" style={{ height: '164px' }} />
            <div className="skeleton skeleton-card" style={{ height: '164px' }} />
          </div>
        ) : integrations.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon" aria-hidden="true">
              <Layers size={24} />
            </div>
            <h4 className="empty-state-title">No POS Integrations Configured</h4>
            <p className="empty-state-desc">
              Connect a Mock POS or Square terminal adapter to automate inventory catalog synchronization.
            </p>
            <button type="button" className="btn btn-primary" onClick={() => setShowCreateModal(true)}>
              <Plus size={16} aria-hidden="true" />
              Connect Mock POS
            </button>
          </div>
        ) : (
          <div className="grid-cols-2">
            {integrations.map((integ) => {
              const isSyncing = syncingId === integ.id;
              const isMock = integ.provider.includes('MOCK');
              return (
                <div
                  key={integ.id}
                  style={{
                    border: '1px solid var(--card-border)',
                    borderRadius: '20px',
                    padding: '18px',
                    background: integ.is_active ? 'rgba(255, 255, 255, 0.52)' : 'rgba(255, 255, 255, 0.28)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 'var(--space-3)',
                    minWidth: 0,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 'var(--space-3)' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--space-3)', minWidth: 0 }}>
                      <div className={getProviderIconClass(integ.provider)} aria-hidden="true">
                        {isMock ? <Zap size={20} /> : <Server size={20} />}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <h4
                          className="text-heading"
                          style={{ fontWeight: 600, fontSize: '0.98rem', lineHeight: 1.25, wordBreak: 'break-word' }}
                        >
                          {integ.integration_name}
                        </h4>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginTop: '6px' }}>
                          <span className={`chip ${isMock ? 'chip-blue' : 'chip-purple'}`}>
                            {integ.provider}
                          </span>
                          <span
                            className={`chip ${
                              isSyncing ? 'chip-amber' : integ.is_active ? 'chip-green' : 'chip-red'
                            }`}
                          >
                            {isSyncing ? 'Syncing' : integ.is_active ? 'Connected' : 'Disconnected'}
                          </span>
                          {isMock && <span className="chip chip-amber">Simulation</span>}
                        </div>
                      </div>
                    </div>
                  </div>

                  <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    Connected {new Date(integ.created_at).toLocaleDateString()} • Last Synced:{' '}
                    <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>
                      {integ.last_sync_at ? new Date(integ.last_sync_at).toLocaleString() : 'Never'}
                    </span>
                  </p>

                  {integ.last_error_message && (
                    <div className="banner banner-danger" style={{ padding: '8px 12px', fontSize: '0.78rem' }}>
                      <AlertCircle size={15} style={{ flexShrink: 0 }} aria-hidden="true" />
                      <span style={{ wordBreak: 'break-word' }}>{integ.last_error_message}</span>
                    </div>
                  )}

                  {/* Webhook Endpoint Info */}
                  <div
                    style={{
                      background: 'rgba(255, 255, 255, 0.56)',
                      padding: '10px 12px',
                      borderRadius: '14px',
                      fontSize: '0.75rem',
                      border: '1px solid var(--card-border-subtle)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>Webhook Callback URL</span>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(integ.webhook_url, `url-${integ.id}`)}
                        className="btn btn-ghost btn-sm"
                        style={{ padding: '2px 8px', fontSize: '0.72rem', color: 'var(--primary-text)' }}
                        aria-label={`Copy webhook URL for ${integ.integration_name}`}
                      >
                        {copiedKey === `url-${integ.id}` ? (
                          <>
                            <Check size={12} aria-hidden="true" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy size={12} aria-hidden="true" />
                            Copy URL
                          </>
                        )}
                      </button>
                    </div>
                    <code
                      style={{
                        display: 'block',
                        marginTop: '4px',
                        wordBreak: 'break-all',
                        color: 'var(--text-heading)',
                        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                        fontSize: '0.74rem',
                      }}
                    >
                      {integ.webhook_url}
                    </code>
                  </div>

                  <div style={{ marginTop: 'auto', display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={isSyncing}
                      onClick={() => handleTriggerSync(integ)}
                    >
                      {isSyncing ? (
                        <>
                          <Loader2 size={14} className="spin" aria-hidden="true" />
                          Syncing...
                        </>
                      ) : (
                        <>
                          <RefreshCw size={14} aria-hidden="true" />
                          Trigger Inventory Sync
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Sync Log / History Table */}
      <div className="table-card">
        <div className="table-card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', minWidth: 0 }}>
            <div className="icon-square icon-square-sm icon-blue" aria-hidden="true">
              <History size={18} />
            </div>
            <div style={{ minWidth: 0 }}>
              <h3 className="card-title" style={{ margin: 0 }}>Sync Activity Log</h3>
              <p className="card-subtitle">
                {lastSyncResult
                  ? `Latest response: ${lastSyncResult.provider} (${lastSyncResult.status})`
                  : 'Results from manual inventory syncs triggered in this session.'}
              </p>
            </div>
          </div>
          {sessionSyncLog.length > 0 && (
            <span className="chip chip-blue">{sessionSyncLog.length} runs</span>
          )}
        </div>

        {sessionSyncLog.length === 0 ? (
          <div className="empty-state" style={{ padding: 'var(--space-6) var(--space-5)' }}>
            <div className="empty-state-icon" aria-hidden="true">
              <History size={22} />
            </div>
            <h4 className="empty-state-title">No Sync Runs Yet</h4>
            <p className="empty-state-desc">
              Click &quot;Trigger Inventory Sync&quot; on any connected POS adapter above to inspect live sync metrics and audit summaries.
            </p>
          </div>
        ) : (
          <div className="table-scroll" style={{ padding: '0 var(--space-4) var(--space-4)' }}>
            <table className="data-table data-table-pill">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Adapter</th>
                  <th>Provider</th>
                  <th>Status</th>
                  <th>Synced Items</th>
                  <th>Adjusted Txns</th>
                  <th>Audit Summary</th>
                </tr>
              </thead>
              <tbody>
                {sessionSyncLog.map((entry, idx) => (
                  <tr key={`${entry.integration_id}-${entry.synced_at}-${idx}`}>
                    <td style={{ whiteSpace: 'nowrap', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {new Date(entry.synced_at).toLocaleTimeString()}
                    </td>
                    <td style={{ fontWeight: 600, color: 'var(--text-heading)' }}>
                      {entry.integration_name}
                    </td>
                    <td>
                      <span className={`chip ${entry.provider.includes('MOCK') ? 'chip-blue' : 'chip-purple'}`}>
                        {entry.provider}
                      </span>
                    </td>
                    <td>
                      <span className={getSyncStatusChip(entry.status)}>{entry.status}</span>
                    </td>
                    <td className="text-mono" style={{ fontWeight: 600 }}>
                      {entry.synced_items_count}
                    </td>
                    <td className="text-mono" style={{ fontWeight: 600 }}>
                      {entry.adjusted_transactions_count}
                    </td>
                    <td style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', minWidth: '200px' }}>
                      <div>{entry.audit_summary}</div>
                      {entry.errors && entry.errors.length > 0 && (
                        <div style={{ color: 'var(--danger)', fontSize: '0.75rem', marginTop: '2px' }}>
                          {entry.errors.length} error(s): {entry.errors.join('; ')}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create POS Modal */}
      {showCreateModal && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pos-create-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !creating) {
              setShowCreateModal(false);
            }
          }}
        >
          <div className="modal-content" style={{ maxWidth: '500px' }}>
            <div className="modal-header">
              <h3 id="pos-create-modal-title" className="modal-title">
                <span className="icon-square icon-square-sm icon-blue" aria-hidden="true">
                  <Zap size={18} />
                </span>
                Connect POS Adapter
              </h3>
              <button
                type="button"
                className="icon-btn icon-btn-sm"
                onClick={() => setShowCreateModal(false)}
                disabled={creating}
                aria-label="Close connect POS modal"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <form id="pos-create-form" onSubmit={handleCreateIntegration} className="modal-body" style={{ gap: 0 }}>
              <div className="form-group">
                <label htmlFor="pos-provider-select" className="form-label">Provider Adapter</label>
                <select
                  id="pos-provider-select"
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                  className="form-select"
                >
                  <option value="MOCK_SQUARE">Mock Square POS (Simulation &amp; Tests)</option>
                  <option value="MOCK_CLOVER">Mock Clover POS (Simulation &amp; Tests)</option>
                  <option value="MOCK_POS">Mock Generic POS (Testing)</option>
                  <option value="SQUARE">Square POS (Production V2 Adapter)</option>
                  <option value="GENERIC_REST">Generic REST POS API</option>
                </select>
                {provider.startsWith('MOCK') && (
                  <span className="form-hint">
                    Mock adapters simulate full catalog sync and sales webhooks without external credentials.
                  </span>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="pos-integration-name" className="form-label">Terminal / Integration Name *</label>
                <input
                  id="pos-integration-name"
                  type="text"
                  required
                  value={integrationName}
                  onChange={(e) => setIntegrationName(e.target.value)}
                  placeholder="e.g. Downtown Register #1"
                  className="form-input"
                />
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label htmlFor="pos-api-key" className="form-label">Provider API Key (Optional)</label>
                <input
                  id="pos-api-key"
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="Hashed on server; never stored in plaintext"
                  className="form-input"
                />
              </div>
            </form>

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowCreateModal(false)}
                disabled={creating}
              >
                Cancel
              </button>
              <button type="submit" form="pos-create-form" className="btn btn-primary" disabled={creating}>
                {creating ? (
                  <>
                    <Loader2 size={16} className="spin" aria-hidden="true" />
                    Registering...
                  </>
                ) : (
                  'Register Adapter'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
