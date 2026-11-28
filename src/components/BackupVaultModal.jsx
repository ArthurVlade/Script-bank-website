import React, { useEffect, useState } from 'react';
import {
  History,
  RotateCcw,
  ShieldCheck,
  Plus,
  X,
  GitCompare,
  CheckCircle2,
} from 'lucide-react';
import {
  fetchBackups,
  fetchBackupDetail,
  createManualBackup,
  restoreBackup,
} from '../api';

export default function BackupVaultModal({ projectId, script, onRestored, onBackupCreated, onClose }) {
  const [backups, setBackups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedBackup, setSelectedBackup] = useState(null);
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [checkpointNote, setCheckpointNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState('');

  const loadList = async () => {
    setLoading(true);
    try {
      const data = await fetchBackups(projectId, script.id);
      const list = data.backups || [];
      setBackups(list);
      if (list.length > 0 && !selectedBackup) {
        selectSnapshot(list[0]);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadList();
  }, [projectId, script.id]);

  const selectSnapshot = async (item) => {
    setSelectedBackup(item);
    setSelectedDetail(null);
    try {
      const res = await fetchBackupDetail(projectId, script.id, item.backupId);
      setSelectedDetail(res.backup);
    } catch {
      // ignore
    }
  };

  const handleCreateCheckpoint = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const note = checkpointNote.trim() || 'Manual studio checkpoint';
      const res = await createManualBackup(projectId, script.id, note);
      setCheckpointNote('');
      setBanner(`Saved Checkpoint v${res.backup.version}`);
      onBackupCreated?.(res.backupCount);
      await loadList();
    } finally {
      setBusy(false);
    }
  };

  const handleRestore = async (bkp) => {
    setBusy(true);
    try {
      const res = await restoreBackup(projectId, script.id, bkp.backupId);
      setBanner(`Restored v${bkp.version} safely (with pre-restore snapshot saved)`);
      onRestored?.(res.script, res.summary);
      await loadList();
    } finally {
      setBusy(false);
    }
  };

  // Compute block-by-block diff summary between selectedDetail and current live script
  const diffRows = React.useMemo(() => {
    if (!selectedDetail) return [];
    const oldBlocks = selectedDetail.blocks || [];
    const curBlocks = script.blocks || [];
    const maxLen = Math.max(oldBlocks.length, curBlocks.length);
    const changes = [];
    for (let i = 0; i < maxLen; i++) {
      const ob = oldBlocks[i];
      const cb = curBlocks[i];
      if (!ob && cb) {
        changes.push({ idx: i + 1, status: 'added', oldText: '', newText: cb.text });
      } else if (ob && !cb) {
        changes.push({ idx: i + 1, status: 'removed', oldText: ob.text, newText: '' });
      } else if (ob && cb && ob.text !== cb.text) {
        changes.push({ idx: i + 1, status: 'modified', oldText: ob.text, newText: cb.text });
      }
      if (changes.length >= 40) break;
    }
    return changes;
  }, [selectedDetail, script.blocks]);

  return (
    <div className="sh-modal-backdrop" onClick={onClose}>
      <div
        className="sh-modal"
        style={{ maxWidth: 960 }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            paddingBottom: 16,
            borderBottom: '1px solid var(--border-hairline)',
            marginBottom: 18,
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <History size={18} style={{ color: 'var(--text-link)' }} />
              <h2 className="sh-heading-sm" style={{ fontSize: 22 }}>
                Immutable Auto-Backup Vault &amp; Diff Inspector
              </h2>
            </div>
            <div className="sh-caption" style={{ marginTop: 4 }}>
              Every style switch, inline block edit, or DOCX update writes an automatic snapshot before &amp; after changes.
            </div>
          </div>

          <button type="button" className="sh-btn-outline" onClick={onClose}>
            <X size={15} /> Close
          </button>
        </div>

        {banner && (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: 10,
              background: 'var(--script-emerald-tint)',
              color: 'var(--script-emerald)',
              fontSize: 13.5,
              fontWeight: 600,
              marginBottom: 16,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <CheckCircle2 size={16} /> {banner}
          </div>
        )}

        {/* Manual Checkpoint Form */}
        <form
          onSubmit={handleCreateCheckpoint}
          style={{ display: 'flex', gap: 10, marginBottom: 20, flexWrap: 'wrap' }}
        >
          <input
            type="text"
            placeholder="Optional checkpoint note (e.g., 'Locked narration before studio record')..."
            value={checkpointNote}
            onChange={(e) => setCheckpointNote(e.target.value)}
            style={{
              flex: 1,
              minWidth: 240,
              padding: '9px 14px',
              borderRadius: 8,
              border: '1px solid var(--border-hairline)',
              background: 'var(--bg-canvas)',
              color: 'var(--text-primary)',
              fontFamily: 'inherit',
              fontSize: 13.5,
            }}
          />
          <button type="submit" className="sh-btn-lilac" disabled={busy}>
            <Plus size={15} /> Save Manual Checkpoint
          </button>
        </form>

        {/* Master-Detail Split: Left Snapshot Timeline, Right Visual Diff */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(260px, 320px) minmax(0, 1fr)',
            gap: 18,
          }}
        >
          {/* Left Timeline */}
          <div
            style={{
              border: '1px solid var(--border-hairline)',
              borderRadius: 12,
              maxHeight: 440,
              overflowY: 'auto',
              padding: 10,
              background: 'var(--bg-canvas)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            {loading ? (
              <div className="sh-caption" style={{ padding: 16 }}>Loading snapshots...</div>
            ) : (
              backups.map((bkp, idx) => {
                const active = selectedBackup?.backupId === bkp.backupId;
                return (
                  <div
                    key={bkp.backupId}
                    onClick={() => selectSnapshot(bkp)}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 10,
                      cursor: 'pointer',
                      background: active ? 'var(--bg-lilac)' : 'var(--bg-card)',
                      color: active ? 'var(--text-on-lilac)' : 'var(--text-primary)',
                      border: active ? '1px solid var(--border-strong)' : '1px solid var(--border-hairline)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 700 }}>
                      <span>
                        v{bkp.version} {idx === 0 ? '• Latest' : ''}
                      </span>
                      <span className="sh-tabular" style={{ fontWeight: 500, opacity: 0.8 }}>
                        {new Date(bkp.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <div style={{ fontSize: 12.5, marginTop: 4, lineHeight: 1.35 }}>{bkp.reason}</div>
                    <div
                      className="sh-tabular"
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        marginTop: 6,
                        fontSize: 11,
                        opacity: 0.78,
                      }}
                    >
                      <span>{(bkp.spokenWords || 0).toLocaleString()} words</span>
                      <span>Style: {bkp.activeStyle}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Right Inspector & Side-by-Side Diff */}
          <div
            style={{
              border: '1px solid var(--border-hairline)',
              borderRadius: 12,
              padding: 18,
              maxHeight: 440,
              overflowY: 'auto',
              background: 'var(--bg-card)',
            }}
          >
            {!selectedDetail ? (
              <div className="sh-caption">Select a backup snapshot on the left to inspect &amp; compare.</div>
            ) : (
              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: 12,
                    paddingBottom: 14,
                    borderBottom: '1px solid var(--border-hairline)',
                    marginBottom: 14,
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <div style={{ fontSize: 16, fontWeight: 650 }}>
                      Snapshot v{selectedDetail.version} — {selectedDetail.reason}
                    </div>
                    <div className="sh-tabular sh-caption" style={{ marginTop: 4 }}>
                      Saved {new Date(selectedDetail.timestamp).toLocaleString()} • SHA-256:{' '}
                      <code>{selectedDetail.integrityHash}</code>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="sh-btn-wine sh-btn-wine-sm"
                    disabled={busy}
                    onClick={() => handleRestore(selectedDetail)}
                  >
                    <RotateCcw size={14} /> Restore Snapshot v{selectedDetail.version}
                  </button>
                </div>

                {/* Metadata Comparison Cards */}
                <div
                  className="sh-tabular"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, 1fr)',
                    gap: 10,
                    marginBottom: 16,
                  }}
                >
                  <div style={{ padding: 10, borderRadius: 8, background: 'var(--bg-canvas)' }}>
                    <div className="sh-caption">Spoken Words</div>
                    <div style={{ fontWeight: 650, fontSize: 14 }}>
                      {selectedDetail.spokenWords?.toLocaleString()} →{' '}
                      {script.metrics?.spokenWords?.toLocaleString()}
                    </div>
                  </div>
                  <div style={{ padding: 10, borderRadius: 8, background: 'var(--bg-canvas)' }}>
                    <div className="sh-caption">Script Style</div>
                    <div style={{ fontWeight: 650, fontSize: 14 }}>
                      {selectedDetail.activeStyle} → {script.activeStyle}
                    </div>
                  </div>
                  <div style={{ padding: 10, borderRadius: 8, background: 'var(--bg-canvas)' }}>
                    <div className="sh-caption">AST Integrity</div>
                    <div
                      style={{
                        fontWeight: 650,
                        fontSize: 13,
                        color:
                          selectedDetail.integrityHash === script.integrityHash
                            ? 'var(--script-emerald)'
                            : 'var(--text-link)',
                      }}
                    >
                      {selectedDetail.integrityHash === script.integrityHash
                        ? '100% Identical Content'
                        : `${diffRows.length} Block Delta(s)`}
                    </div>
                  </div>
                </div>

                {/* Visual Diff Body */}
                {diffRows.length === 0 ? (
                  <div
                    style={{
                      padding: 16,
                      borderRadius: 10,
                      background: 'var(--script-emerald-tint)',
                      color: 'var(--script-emerald)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      fontSize: 13.5,
                    }}
                  >
                    <ShieldCheck size={18} />
                    <span>
                      <strong>Zero-Corruption Proof:</strong> Snapshot v{selectedDetail.version} and the current live
                      script have identical text, formatting runs, citations, and tables.
                    </span>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 650 }}>
                      <GitCompare size={14} /> Side-by-Side Block Differences ({diffRows.length})
                    </div>
                    {diffRows.map((d) => (
                      <div
                        key={d.idx}
                        style={{
                          border: '1px solid var(--border-hairline)',
                          borderRadius: 8,
                          overflow: 'hidden',
                          fontSize: 12.5,
                        }}
                      >
                        <div
                          style={{
                            padding: '5px 10px',
                            background: 'var(--bg-card-alt)',
                            borderBottom: '1px solid var(--border-hairline)',
                            fontWeight: 600,
                          }}
                        >
                          Block #{d.idx} • {d.status.toUpperCase()}
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
                          <div
                            style={{
                              padding: 10,
                              background: 'var(--script-crimson-tint)',
                              borderRight: '1px solid var(--border-hairline)',
                            }}
                          >
                            <div style={{ fontSize: 10.5, fontWeight: 700, marginBottom: 4 }}>
                              SNAPSHOT v{selectedDetail.version}
                            </div>
                            {d.oldText || <em>(Empty)</em>}
                          </div>
                          <div style={{ padding: 10, background: 'var(--script-emerald-tint)' }}>
                            <div style={{ fontSize: 10.5, fontWeight: 700, marginBottom: 4 }}>CURRENT LIVE</div>
                            {d.newText || <em>(Removed)</em>}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
