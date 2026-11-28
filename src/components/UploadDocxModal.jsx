import React, { useRef, useState } from 'react';
import { Upload, FileText, CheckCircle2, Layers, X, AlertCircle } from 'lucide-react';
import { uploadDocxFiles } from '../api';

export default function UploadDocxModal({ project, onUploaded, onClose }) {
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [mode, setMode] = useState('smart');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [report, setReport] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef(null);

  const acceptFiles = (fileList) => {
    const valid = Array.from(fileList || []).filter((f) => f.name.toLowerCase().endsWith('.docx'));
    if (valid.length === 0) {
      setError('Please select one or more Word .docx files.');
      return;
    }
    setError('');
    setSelectedFiles((prev) => [...prev, ...valid]);
  };

  const handleUpload = async () => {
    if (selectedFiles.length === 0) return;
    setUploading(true);
    setError('');
    try {
      const res = await uploadDocxFiles(project.id, selectedFiles, mode);
      setReport(res.uploadReport);
      onUploaded?.(res.project, res.summary, res.uploadReport);
    } catch (err) {
      setError(err.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="sh-modal-backdrop" onClick={onClose}>
      <div className="sh-modal" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingBottom: 16,
            borderBottom: '1px solid var(--border-hairline)',
            marginBottom: 20,
          }}
        >
          <div>
            <h2 className="sh-heading-sm" style={{ fontSize: 23 }}>
              Upload .DOCX into {project?.name}
            </h2>
            <div className="sh-caption" style={{ marginTop: 4 }}>
              Automatically detects single scripts OR multi-script Master Compendiums, creates tabs, and backs up changes.
            </div>
          </div>
          <button type="button" className="sh-btn-outline" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        {report ? (
          <div>
            <div
              style={{
                padding: 16,
                borderRadius: 12,
                background: 'var(--script-emerald-tint)',
                color: 'var(--script-emerald)',
                marginBottom: 18,
                display: 'flex',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <CheckCircle2 size={20} />
              <div>
                <div style={{ fontWeight: 700, fontSize: 15 }}>
                  Detected {report.totalDetectedScripts} script(s) across {report.filesProcessed} .docx file(s)!
                </div>
                <div style={{ fontSize: 13 }}>
                  Created {report.createdTabs.length} new tab(s) • Updated {report.updatedTabs.length} existing tab(s) with automatic backups.
                </div>
              </div>
            </div>

            <div
              style={{
                maxHeight: 260,
                overflowY: 'auto',
                border: '1px solid var(--border-hairline)',
                borderRadius: 10,
                padding: 12,
                marginBottom: 20,
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              {report.fileReports.map((fr, idx) => (
                <div key={idx} style={{ fontSize: 13 }}>
                  <div style={{ fontWeight: 650, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Layers size={14} style={{ color: 'var(--text-link)' }} />
                    <span>{fr.filename}</span>
                    <span className="sh-caption">
                      ({fr.detectedCount} {fr.isMultiScript ? 'multi-script tabs auto-split' : 'script tab'})
                    </span>
                  </div>
                  <div style={{ paddingLeft: 20, marginTop: 4, color: 'var(--text-secondary)', fontSize: 12.5 }}>
                    {fr.titles.slice(0, 8).map((t, i) => (
                      <div key={i}>• {t}</div>
                    ))}
                    {fr.titles.length > 8 && <div>…and {fr.titles.length - 8} more tabs</div>}
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="button" className="sh-btn-wine" onClick={onClose}>
                Done — View Script Tabs
              </button>
            </div>
          </div>
        ) : (
          <div>
            {/* Dropzone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                acceptFiles(e.dataTransfer.files);
              }}
              onClick={() => inputRef.current?.click()}
              style={{
                padding: '36px 24px',
                borderRadius: 16,
                border: dragOver ? '2px dashed var(--text-link)' : '1.5px dashed var(--border-hairline)',
                background: dragOver ? 'var(--bg-lilac-soft)' : 'var(--bg-canvas)',
                textAlign: 'center',
                cursor: 'pointer',
                marginBottom: 18,
                transition: 'all 0.18s ease',
              }}
            >
              <input
                ref={inputRef}
                type="file"
                accept=".docx"
                multiple
                style={{ display: 'none' }}
                onChange={(e) => acceptFiles(e.target.files)}
              />
              <Upload size={28} style={{ color: 'var(--text-link)', marginBottom: 10 }} />
              <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 4 }}>
                Drop single or multi-script <code>.docx</code> files here, or click to browse
              </div>
              <div className="sh-caption">
                Supports Master Compendiums (e.g., 24 scripts in 1 DOCX), batch uploads, RTL Arabic, tables, hyperlinks &amp; cues
              </div>
            </div>

            {/* Selected Files List */}
            {selectedFiles.length > 0 && (
              <div style={{ marginBottom: 18, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ fontSize: 12.5, fontWeight: 650 }}>Selected Files ({selectedFiles.length}):</div>
                {selectedFiles.map((f, idx) => (
                  <div
                    key={`${f.name}_${idx}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 12px',
                      borderRadius: 8,
                      background: 'var(--bg-card-alt)',
                      border: '1px solid var(--border-hairline)',
                      fontSize: 13,
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                      <FileText size={14} style={{ color: 'var(--text-link)' }} />
                      {f.name}{' '}
                      <span className="sh-caption">({(f.size / 1024).toFixed(1)} KB)</span>
                    </span>
                    <button
                      type="button"
                      className="sh-btn-ghost"
                      onClick={() => setSelectedFiles((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      <X size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Import Mode Selector */}
            <div style={{ marginBottom: 20 }}>
              <div style={{ fontSize: 12.5, fontWeight: 650, marginBottom: 8 }}>Tab Detection &amp; Merge Mode:</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 8 }}>
                {[
                  {
                    id: 'smart',
                    title: 'Smart Merge & Auto-Tab',
                    desc: 'Updates matching titles (with auto-backup) & adds new scripts as tabs',
                  },
                  {
                    id: 'append',
                    title: 'Append All as New Tabs',
                    desc: 'Always creates fresh script tabs at the end of this bank',
                  },
                  {
                    id: 'replace_all',
                    title: 'Replace Project Tabs',
                    desc: 'Backs up existing tabs first, then replaces with uploaded DOCX',
                  },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMode(opt.id)}
                    style={{
                      textAlign: 'left',
                      padding: '10px 12px',
                      borderRadius: 10,
                      cursor: 'pointer',
                      background: mode === opt.id ? 'var(--bg-lilac)' : 'var(--bg-card-alt)',
                      color: mode === opt.id ? 'var(--text-on-lilac)' : 'var(--text-primary)',
                      border: mode === opt.id ? '1px solid var(--border-strong)' : '1px solid var(--border-hairline)',
                    }}
                  >
                    <div style={{ fontSize: 13, fontWeight: 650 }}>{opt.title}</div>
                    <div style={{ fontSize: 11.5, opacity: 0.78, marginTop: 3 }}>{opt.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div
                style={{
                  padding: '10px 14px',
                  borderRadius: 8,
                  background: 'var(--script-crimson-tint)',
                  color: 'var(--script-crimson)',
                  fontSize: 13,
                  marginBottom: 16,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <AlertCircle size={15} /> {error}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="sh-btn-outline" onClick={onClose}>
                Cancel
              </button>
              <button
                type="button"
                className="sh-btn-wine"
                disabled={selectedFiles.length === 0 || uploading}
                onClick={handleUpload}
              >
                <Upload size={15} />
                <span>{uploading ? 'Scanning OOXML & Creating Tabs...' : 'Detect Scripts & Create Tabs'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
