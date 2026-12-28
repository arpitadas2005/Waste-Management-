import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  FileSpreadsheet,
  Loader2,
  ShieldCheck,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { api } from '../services/api';
import { CsvImportResponse } from '../types';

export const CsvImportView: React.FC = () => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dryRun, setDryRun] = useState<boolean>(true);
  const [allowPartial, setAllowPartial] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const [uploading, setUploading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<CsvImportResponse | null>(null);

  const applyFile = (file: File) => {
    setSelectedFile(file);
    setImportResult(null);
    setErrorMsg(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      applyFile(e.target.files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      applyFile(e.dataTransfer.files[0]);
    }
  };

  const handleClearFile = (e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedFile(null);
    setImportResult(null);
    setErrorMsg(null);
    const input = document.getElementById('csvFileInput') as HTMLInputElement | null;
    if (input) input.value = '';
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setErrorMsg('Please select a CSV file first.');
      return;
    }

    setUploading(true);
    setErrorMsg(null);

    try {
      const res = await api.uploadCsv(selectedFile, dryRun, allowPartial);
      setImportResult(res);
    } catch (err: any) {
      setErrorMsg(err.message || 'CSV Ingestion failed');
      setImportResult(null);
    } finally {
      setUploading(false);
    }
  };

  const downloadTemplate = () => {
    window.open('/api/v1/inventory/bulk-import/template', '_blank');
  };

  const getStatusChipClass = (status: string) => {
    if (status === 'COMPLETED') return 'chip chip-green';
    if (status === 'COMPLETED (Dry Run)') return 'chip chip-blue';
    return 'chip chip-red';
  };

  return (
    <div className="page-stack">
      {/* Compact Page Action Bar */}
      <div className="page-header">
        <div className="page-header-text">
          <p className="page-subtitle">
            High-throughput inventory batch import with multi-stage data quality validation and CWE-1236 injection defense.
          </p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-secondary" onClick={downloadTemplate}>
            <Download size={16} aria-hidden="true" />
            Download CSV Template
          </button>
        </div>
      </div>

      {/* Upload & Configuration Card */}
      <div className="card">
        <form onSubmit={handleUpload} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div
            className={`dropzone${isDragging ? ' active' : ''}`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => document.getElementById('csvFileInput')?.click()}
          >
            <div
              className={`icon-square icon-square-lg ${selectedFile ? 'icon-green' : 'icon-blue'}`}
              aria-hidden="true"
            >
              {selectedFile ? <FileSpreadsheet size={26} /> : <Upload size={26} />}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'center', maxWidth: '100%' }}>
              <p
                className="text-heading"
                style={{ fontWeight: 600, fontSize: '0.95rem', wordBreak: 'break-word' }}
              >
                {selectedFile ? selectedFile.name : 'Select or drop inventory CSV file'}
              </p>
              <p className="form-hint">
                {selectedFile
                  ? `${(selectedFile.size / 1024).toFixed(1)} KB • Ready for ${dryRun ? 'dry-run preview' : 'database commit'}`
                  : 'RFC 4180 format • Max 10MB • Max 10,000 rows • UTF-8 / Latin-1 encoding'}
              </p>
            </div>

            <input
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              id="csvFileInput"
              className="sr-only"
            />

            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', flexWrap: 'wrap', justifyContent: 'center' }}>
              <label
                htmlFor="csvFileInput"
                className="btn btn-primary"
                style={{ cursor: 'pointer' }}
                onClick={(e) => e.stopPropagation()}
              >
                <Upload size={16} aria-hidden="true" />
                {selectedFile ? 'Choose Another File' : 'Browse Files'}
              </label>
              {selectedFile && (
                <button
                  type="button"
                  onClick={handleClearFile}
                  className="btn btn-secondary btn-sm"
                  aria-label="Clear selected CSV file"
                >
                  <X size={14} aria-hidden="true" />
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Import Policy Options */}
          <div className="grid-cols-2">
            <label
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '10px',
                cursor: 'pointer',
                padding: '14px 16px',
                borderRadius: '16px',
                background: 'rgba(255, 255, 255, 0.45)',
                border: '1px solid var(--card-border)',
              }}
            >
              <input
                type="checkbox"
                checked={dryRun}
                onChange={(e) => setDryRun(e.target.checked)}
                style={{ marginTop: '3px', width: '16px', height: '16px', accentColor: 'var(--primary)', flexShrink: 0 }}
              />
              <div>
                <span className="text-heading" style={{ fontSize: '0.85rem', fontWeight: 600, display: 'block' }}>
                  Dry Run Preview
                </span>
                <p className="form-hint" style={{ marginTop: '2px' }}>
                  Inspect validation errors without committing changes to the database.
                </p>
              </div>
            </label>

            <label
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '10px',
                cursor: 'pointer',
                padding: '14px 16px',
                borderRadius: '16px',
                background: 'rgba(255, 255, 255, 0.45)',
                border: '1px solid var(--card-border)',
              }}
            >
              <input
                type="checkbox"
                checked={allowPartial}
                onChange={(e) => setAllowPartial(e.target.checked)}
                style={{ marginTop: '3px', width: '16px', height: '16px', accentColor: 'var(--primary)', flexShrink: 0 }}
              />
              <div>
                <span className="text-heading" style={{ fontSize: '0.85rem', fontWeight: 600, display: 'block' }}>
                  Permissive Partial Import
                </span>
                <p className="form-hint" style={{ marginTop: '2px' }}>
                  Insert valid records and log row errors, instead of strict atomic rollback.
                </p>
              </div>
            </label>
          </div>

          {/* Security Note */}
          <div className="banner banner-success" style={{ padding: '10px 14px' }}>
            <ShieldCheck size={16} style={{ flexShrink: 0 }} aria-hidden="true" />
            <span style={{ fontSize: '0.8rem' }}>
              CWE-1236 Formula Injection Sanitization active for all imported strings and error reports.
            </span>
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={!selectedFile || uploading}
            className="btn btn-primary btn-lg"
            style={{ width: '100%' }}
          >
            {uploading ? (
              <>
                <Loader2 size={18} className="spin" aria-hidden="true" />
                Processing Ingestion Pipeline...
              </>
            ) : dryRun ? (
              'Execute Dry-Run Preview'
            ) : (
              'Commit CSV Records to Database'
            )}
          </button>
        </form>
      </div>

      {/* Loading Skeleton while uploading */}
      {uploading && (
        <div className="card" aria-live="polite" aria-busy="true">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-4)', gap: '12px', flexWrap: 'wrap' }}>
            <div className="skeleton skeleton-title" style={{ width: '240px' }} />
            <div className="skeleton" style={{ width: '110px', height: '26px', borderRadius: '9999px' }} />
          </div>
          <div className="grid-cols-4" style={{ marginBottom: 'var(--space-4)' }}>
            <div className="skeleton skeleton-card" style={{ height: '92px' }} />
            <div className="skeleton skeleton-card" style={{ height: '92px' }} />
            <div className="skeleton skeleton-card" style={{ height: '92px' }} />
            <div className="skeleton skeleton-card" style={{ height: '92px' }} />
          </div>
          <div className="skeleton skeleton-line" style={{ marginBottom: '10px' }} />
          <div className="skeleton skeleton-line" style={{ width: '82%' }} />
        </div>
      )}

      {/* Error alert */}
      {errorMsg && (
        <div className="banner banner-danger" role="alert" style={{ justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
            <AlertCircle size={18} style={{ flexShrink: 0 }} aria-hidden="true" />
            <span>
              <strong>Import Error:</strong> {errorMsg}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="icon-btn icon-btn-sm"
            aria-label="Dismiss import error"
            style={{ color: 'var(--danger)', borderColor: 'var(--danger-border)', background: 'rgba(255,255,255,0.65)' }}
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Empty State before any run */}
      {!uploading && !importResult && !errorMsg && (
        <div className="card">
          <div className="empty-state">
            <div className="empty-state-icon" aria-hidden="true">
              <FileSpreadsheet size={24} />
            </div>
            <h3 className="empty-state-title">No Import Results Yet</h3>
            <p className="empty-state-desc">
              Upload a CSV inventory batch above and execute a dry-run preview to review row validation diagnostics before committing.
            </p>
          </div>
        </div>
      )}

      {/* Ingestion Results Card */}
      {!uploading && importResult && (
        <div className="page-stack" style={{ gap: 'var(--space-4)' }}>
          {/* Summary Header + Counters */}
          <div className="card">
            <div className="card-header" style={{ alignItems: 'center' }}>
              <div style={{ minWidth: 0 }}>
                <h3 className="card-title" style={{ margin: 0, flexWrap: 'wrap' }}>
                  <span>Ingestion Results:</span>
                  <span style={{ color: 'var(--primary-text)', wordBreak: 'break-word' }}>
                    {importResult.filename}
                  </span>
                </h3>
                <p className="card-subtitle">
                  Job ID: <span className="text-mono">{importResult.job_id}</span>
                  {importResult.dry_run ? ' • Dry run (no database writes)' : ' • Committed run'}
                </p>
              </div>
              <span className={getStatusChipClass(importResult.status)}>
                {importResult.status}
              </span>
            </div>

            <div className="grid-cols-4">
              <div className="kpi-card" style={{ padding: 'var(--space-4)', gap: 'var(--space-2)' }}>
                <div className="kpi-card-top">
                  <div className="icon-square icon-square-sm icon-blue" aria-hidden="true">
                    <FileSpreadsheet size={18} />
                  </div>
                </div>
                <div className="kpi-value" style={{ fontSize: '1.5rem' }}>
                  {importResult.summary.total_rows}
                </div>
                <div className="kpi-label">Total Rows</div>
              </div>

              <div className="kpi-card" style={{ padding: 'var(--space-4)', gap: 'var(--space-2)' }}>
                <div className="kpi-card-top">
                  <div className="icon-square icon-square-sm icon-green" aria-hidden="true">
                    <CheckCircle2 size={18} />
                  </div>
                </div>
                <div className="kpi-value" style={{ fontSize: '1.5rem', color: 'var(--success)' }}>
                  {importResult.summary.accepted_rows}
                </div>
                <div className="kpi-label">Accepted</div>
              </div>

              <div className="kpi-card" style={{ padding: 'var(--space-4)', gap: 'var(--space-2)' }}>
                <div className="kpi-card-top">
                  <div className="icon-square icon-square-sm icon-red" aria-hidden="true">
                    <XCircle size={18} />
                  </div>
                </div>
                <div className="kpi-value" style={{ fontSize: '1.5rem', color: 'var(--danger)' }}>
                  {importResult.summary.rejected_rows}
                </div>
                <div className="kpi-label">Rejected</div>
              </div>

              <div className="kpi-card" style={{ padding: 'var(--space-4)', gap: 'var(--space-2)' }}>
                <div className="kpi-card-top">
                  <div className="icon-square icon-square-sm icon-orange" aria-hidden="true">
                    <Copy size={18} />
                  </div>
                </div>
                <div className="kpi-value" style={{ fontSize: '1.5rem', color: 'var(--orange)' }}>
                  {importResult.summary.duplicate_rows}
                </div>
                <div className="kpi-label">Duplicates</div>
              </div>
            </div>
          </div>

          {/* Row Validation Errors Table */}
          {importResult.errors && importResult.errors.length > 0 ? (
            <div className="table-card">
              <div className="table-card-header">
                <h4 className="card-title" style={{ margin: 0, color: 'var(--danger)' }}>
                  <AlertTriangle size={18} aria-hidden="true" />
                  Row Validation Errors ({importResult.errors.length})
                </h4>
                <span className="chip chip-red">Action Needed</span>
              </div>
              <div className="table-scroll" style={{ maxHeight: '340px', overflowY: 'auto', padding: '0 var(--space-4) var(--space-4)' }}>
                <table className="data-table data-table-pill">
                  <thead>
                    <tr>
                      <th>Line #</th>
                      <th>Field</th>
                      <th>Invalid Value</th>
                      <th>Error Code</th>
                      <th>Diagnostic Message</th>
                    </tr>
                  </thead>
                  <tbody>
                    {importResult.errors.map((err, idx) => (
                      <tr key={idx}>
                        <td className="text-mono" style={{ fontWeight: 700, color: 'var(--text-heading)' }}>
                          {err.row_number}
                        </td>
                        <td style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: '0.8125rem' }}>
                          {err.field_name || '—'}
                        </td>
                        <td style={{ color: 'var(--danger)', fontSize: '0.8125rem', fontWeight: 500 }}>
                          {err.invalid_value || 'None'}
                        </td>
                        <td>
                          <span className="chip chip-amber">{err.error_code}</span>
                        </td>
                        <td style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>
                          {err.error_message}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="banner banner-success" role="status">
              <CheckCircle2 size={18} style={{ flexShrink: 0 }} aria-hidden="true" />
              <span style={{ fontWeight: 600 }}>All rows passed validation with zero errors.</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
