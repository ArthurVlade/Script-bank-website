import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Users,
  Link2,
  Check,
  Copy,
  ShieldCheck,
  ShieldOff,
  Trash2,
  PauseCircle,
  PlayCircle,
  Lock,
  Database,
  Clock,
  FileText,
  Layers,
  Edit3,
} from 'lucide-react';
import {
  createAccessPass,
  fetchAccessPasses,
  fetchProjectsCatalog,
  revokeAccessPass,
  updateAccessPass,
} from '../api';
import { buildAbsoluteShareUrl } from '../lib/router';

const LOCAL_LINKS_KEY = 'sh_owner_issued_links_v1';

function loadLocalLinks() {
  try {
    const raw = localStorage.getItem(LOCAL_LINKS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalLink(record) {
  const existing = loadLocalLinks().filter((x) => x.id !== record.id);
  const next = [record, ...existing].slice(0, 100);
  try {
    localStorage.setItem(LOCAL_LINKS_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota warnings
  }
  return next;
}

function formatDateShort(iso) {
  if (!iso) return 'Never';
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

async function copyText(str) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    await navigator.clipboard.writeText(str);
    return;
  }
  const ta = document.createElement('textarea');
  ta.value = str;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  ta.remove();
}

export default function AccessManagerModal({
  initialProject = null,
  initialScript = null,
  onClose,
}) {
  const [tab, setTab] = useState(initialScript ? 'create' : 'people');
  const [storageMode, setStorageMode] = useState('stateless');
  const [catalog, setCatalog] = useState([]);
  const [passes, setPasses] = useState([]);
  const [localIssued, setLocalIssued] = useState(loadLocalLinks);
  const [loading, setLoading] = useState(true);

  // Create form state
  const [label, setLabel] = useState('');
  const [note, setNote] = useState('');
  const [scopeType, setScopeType] = useState(initialScript ? 'single' : 'single');
  const [singleProjectId, setSingleProjectId] = useState(
    initialProject?.id || 'adnan-rashid-script-bank'
  );
  const [singleScriptId, setSingleScriptId] = useState(initialScript?.id || '');
  // Map of projectId -> Set<scriptId>
  const [selectedMap, setSelectedMap] = useState(() => {
    if (initialProject?.id && initialScript?.id) {
      return { [initialProject.id]: [initialScript.id] };
    }
    return {};
  });
  const [bankFilter, setBankFilter] = useState('');
  const [expiresInDays, setExpiresInDays] = useState('30');
  const [pin, setPin] = useState('');
  const [allowDownload, setAllowDownload] = useState(true);

  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');
  const [createdBanner, setCreatedBanner] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [editingPassId, setEditingPassId] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [catRes, passRes] = await Promise.all([
        fetchProjectsCatalog(),
        fetchAccessPasses(),
      ]);
      if (catRes.ok && Array.isArray(catRes.data?.catalog)) {
        const cat = catRes.data.catalog;
        setCatalog(cat);
        if (!initialProject?.id && cat[0]) {
          setSingleProjectId(cat[0].id);
          if (!singleScriptId && cat[0].scripts?.[0]) {
            setSingleScriptId(cat[0].scripts[0].id);
          }
        } else if (initialProject?.id && !initialScript?.id) {
          const matchedBank = cat.find((b) => b.id === initialProject.id);
          if (matchedBank?.scripts?.[0]) {
            setSingleScriptId(matchedBank.scripts[0].id);
          }
        }
      }
      if (passRes.ok) {
        setStorageMode(passRes.data?.storageMode || 'stateless');
        setPasses(passRes.data?.passes || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const activeSingleBank = useMemo(
    () => catalog.find((b) => b.id === singleProjectId) || catalog[0] || null,
    [catalog, singleProjectId]
  );

  useEffect(() => {
    if (!activeSingleBank) return;
    if (!activeSingleBank.scripts.some((s) => s.id === singleScriptId)) {
      setSingleScriptId(activeSingleBank.scripts[0]?.id || '');
    }
  }, [activeSingleBank, singleScriptId]);

  const scriptTitleLookup = useMemo(() => {
    const map = new Map();
    for (const bank of catalog) {
      map.set(`bank:${bank.id}`, bank.name);
      for (const sc of bank.scripts || []) {
        map.set(`scr:${bank.id}:${sc.id}`, sc.title);
      }
    }
    return map;
  }, [catalog]);

  const describePassScope = (pass) => {
    if (pass.scopeType === 'all') return 'All Script Banks';
    const grants =
      Array.isArray(pass.grants) && pass.grants.length > 0
        ? pass.grants
        : pass.projectId
          ? [{ projectId: pass.projectId, scriptIds: pass.scriptIds || [] }]
          : [];
    if (pass.scopeType === 'project') {
      const bName = scriptTitleLookup.get(`bank:${grants[0]?.projectId}`) || grants[0]?.projectId;
      return `Full Bank: ${bName}`;
    }
    const totalScripts = grants.reduce((acc, g) => acc + (g.scriptIds?.length || 0), 0);
    if (totalScripts === 1 && grants[0]) {
      const bName = scriptTitleLookup.get(`bank:${grants[0].projectId}`) || grants[0].projectId;
      const sName =
        scriptTitleLookup.get(`scr:${grants[0].projectId}:${grants[0].scriptIds[0]}`) ||
        grants[0].scriptIds[0];
      return `1 Script: ${sName} (${bName})`;
    }
    const bankCount = grants.filter((g) => (g.scriptIds?.length || 0) > 0).length;
    return `${totalScripts} selected scripts across ${bankCount} ${bankCount === 1 ? 'bank' : 'banks'}`;
  };

  const toggleMultiScript = (projId, scrId) => {
    setSelectedMap((prev) => {
      const current = new Set(prev[projId] || []);
      if (current.has(scrId)) current.delete(scrId);
      else current.add(scrId);
      return { ...prev, [projId]: [...current] };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (creating) return;
    setCreateError('');
    setCreatedBanner(null);

    let payload = {
      label: label.trim() || 'Client Viewer',
      note: note.trim(),
      scopeType,
      expiresInDays: expiresInDays === 'never' ? null : Number(expiresInDays),
      pin: pin.trim() || null,
      allowDownload,
    };

    if (scopeType === 'single') {
      if (!singleProjectId || !singleScriptId) {
        setCreateError('Please select a script to share.');
        return;
      }
      payload.projectId = singleProjectId;
      payload.scriptIds = [singleScriptId];
      payload.grants = [{ projectId: singleProjectId, scriptIds: [singleScriptId] }];
    } else if (scopeType === 'selected') {
      const grants = Object.entries(selectedMap)
        .filter(([, ids]) => Array.isArray(ids) && ids.length > 0)
        .map(([pid, ids]) => ({ projectId: pid, scriptIds: ids }));
      if (grants.length === 0) {
        setCreateError('Select at least one script below.');
        return;
      }
      payload.grants = grants;
      payload.projectId = grants[0].projectId;
      payload.scriptIds = grants[0].scriptIds;
    } else if (scopeType === 'project') {
      if (!singleProjectId) {
        setCreateError('Select a bank to share.');
        return;
      }
      payload.projectId = singleProjectId;
      payload.grants = [{ projectId: singleProjectId, scriptIds: [] }];
    } else {
      payload.grants = [];
    }

    setCreating(true);
    try {
      const res = await createAccessPass(payload);
      if (!res.ok) {
        setCreateError(res.data?.error || 'Could not create access link.');
        return;
      }
      const { token, pass, mode } = {
        token: res.data.token,
        pass: res.data.pass,
        mode: res.data.storageMode,
      };
      const shareUrl = buildAbsoluteShareUrl(token);
      setCreatedBanner({
        url: shareUrl,
        label: pass.label,
        scopeText: describePassScope(pass),
        hasPin: pass.hasPin,
      });

      const savedList = saveLocalLink({ ...pass, token, shareUrl });
      setLocalIssued(savedList);
      if (mode === 'redis') {
        await loadData();
      }
      try {
        await copyText(shareUrl);
        setCopiedId('new_banner');
        setTimeout(() => setCopiedId((c) => (c === 'new_banner' ? null : c)), 2500);
      } catch {
        // Ignore clipboard denial
      }
    } finally {
      setCreating(false);
    }
  };

  const handleCopyPassUrl = async (id, url) => {
    try {
      await copyText(url);
      setCopiedId(id);
      setTimeout(() => setCopiedId((c) => (c === id ? null : c)), 2200);
    } catch {
      window.prompt('Copy this access link:', url);
    }
  };

  const handleTogglePause = async (pass) => {
    const res = await updateAccessPass(pass.id, { revoked: !pass.revoked });
    if (res.ok) {
      setPasses((prev) => prev.map((p) => (p.id === pass.id ? res.data.pass : p)));
    }
  };

  const handleRevoke = async (pass) => {
    const res = await revokeAccessPass(pass.id);
    if (res.ok) {
      setPasses((prev) => prev.map((p) => (p.id === pass.id ? { ...p, revoked: true } : p)));
    } else {
      alert(res.data?.error || 'Could not revoke link.');
    }
  };

  const handleQuickEditLabel = async (pass) => {
    const nextLabel = window.prompt('Rename recipient label:', pass.label);
    if (!nextLabel || !nextLabel.trim()) return;
    const res = await updateAccessPass(pass.id, { label: nextLabel.trim() });
    if (res.ok) {
      setPasses((prev) => prev.map((p) => (p.id === pass.id ? res.data.pass : p)));
    }
  };

  const displayedPasses = storageMode === 'redis' ? passes : localIssued;

  return (
    <div className="sh-modal-backdrop" onClick={onClose}>
      <div
        className="sh-modal"
        style={{
          maxWidth: 780,
          width: '96vw',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          padding: 0,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div
          style={{
            padding: '18px 22px 14px',
            borderBottom: '1px solid var(--border-hairline)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            background: 'var(--bg-card-alt)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: 'var(--bg-lilac-soft)',
                color: 'var(--bg-wine)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Users size={18} />
            </div>
            <div>
              <h2 className="sh-label-bold" style={{ fontSize: 17, margin: 0 }}>
                People &amp; Access Manager
              </h2>
              <div className="sh-caption" style={{ marginTop: 2 }}>
                Create strictly scoped share links — external viewers see ONLY what you grant.
              </div>
            </div>
          </div>

          <button type="button" className="sh-btn-ghost" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        {/* Mode Bar & Tabs */}
        <div
          style={{
            padding: '10px 22px',
            borderBottom: '1px solid var(--border-hairline)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
            background: 'var(--bg-canvas)',
          }}
        >
          <div style={{ display: 'inline-flex', gap: 6 }}>
            <button
              type="button"
              onClick={() => setTab('create')}
              className={tab === 'create' ? 'sh-btn-wine sh-btn-wine-sm' : 'sh-btn-outline'}
              style={{ height: 34, padding: '0 13px', fontSize: 13 }}
            >
              <Link2 size={14} />
              <span>Create Access Link</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('people')}
              className={tab === 'people' ? 'sh-btn-wine sh-btn-wine-sm' : 'sh-btn-outline'}
              style={{ height: 34, padding: '0 13px', fontSize: 13 }}
            >
              <Users size={14} />
              <span>People &amp; Links ({displayedPasses.length})</span>
            </button>
          </div>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '4px 10px',
              borderRadius: 999,
              fontSize: 12,
              fontWeight: 600,
              background: storageMode === 'redis' ? 'rgba(11, 93, 59, 0.12)' : 'var(--bg-lilac-soft)',
              color: storageMode === 'redis' ? '#0b5d3b' : 'var(--text-secondary)',
            }}
            title={
              storageMode === 'redis'
                ? 'Upstash Redis connected: live view logs, per-person pause/revoke & scope edits enabled.'
                : 'Zero-DB Signed Mode: tamper-proof scoped links work now. Link free Upstash Redis in Vercel Storage to enable per-person instant revoke & view logs.'
            }
          >
            <Database size={12} />
            <span>
              {storageMode === 'redis'
                ? 'Live Control (Upstash Redis)'
                : 'Signed Token Mode (Zero-DB)'}
            </span>
          </div>
        </div>

        {/* Scrollable Body */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '18px 22px 24px' }}>
          {tab === 'create' ? (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {createdBanner && (
                <div
                  style={{
                    padding: 14,
                    borderRadius: 12,
                    border: '1px solid rgba(11, 93, 59, 0.3)',
                    background: 'rgba(11, 93, 59, 0.08)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 650, color: '#0b5d3b' }}>
                      Scoped Link Created for {createdBanner.label}
                    </div>
                    <button
                      type="button"
                      className="sh-btn-outline"
                      style={{ height: 30, fontSize: 12.5, padding: '0 10px' }}
                      onClick={() => handleCopyPassUrl('new_banner', createdBanner.url)}
                    >
                      {copiedId === 'new_banner' ? <Check size={13} /> : <Copy size={13} />}
                      <span>{copiedId === 'new_banner' ? 'Copied' : 'Copy Link'}</span>
                    </button>
                  </div>
                  <div className="sh-caption" style={{ color: 'var(--text-primary)' }}>
                    Access: <strong>{createdBanner.scopeText}</strong>
                    {createdBanner.hasPin ? ' • PIN protected' : ''}
                  </div>
                  <input
                    type="text"
                    readOnly
                    value={createdBanner.url}
                    onFocus={(e) => e.target.select()}
                    style={{
                      width: '100%',
                      padding: '8px 10px',
                      borderRadius: 8,
                      border: '1px solid var(--border-hairline)',
                      background: 'var(--bg-card)',
                      color: 'var(--text-primary)',
                      fontSize: 12.5,
                      fontFamily: 'monospace',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
              )}

              {/* Row 1: Recipient + Note */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <span style={{ fontSize: 12.5, fontWeight: 600 }}>Person / Recipient Name *</span>
                  <input
                    type="text"
                    required
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder="e.g. Adnan Rashid, Editor Bilal..."
                    style={{
                      padding: '9px 12px',
                      borderRadius: 9,
                      border: '1px solid var(--border-strong)',
                      background: 'var(--bg-canvas)',
                      color: 'var(--text-primary)',
                      fontSize: 14,
                      fontFamily: 'inherit',
                    }}
                  />
                </label>

                <label style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <span style={{ fontSize: 12.5, fontWeight: 600 }}>Internal Note (optional)</span>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="e.g. For episode #14 studio read"
                    style={{
                      padding: '9px 12px',
                      borderRadius: 9,
                      border: '1px solid var(--border-hairline)',
                      background: 'var(--bg-canvas)',
                      color: 'var(--text-primary)',
                      fontSize: 14,
                      fontFamily: 'inherit',
                    }}
                  />
                </label>
              </div>

              {/* Row 2: Scope Selector */}
              <div>
                <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 8 }}>What Can They See?</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
                  {[
                    { id: 'single', title: '1 Specific Script', desc: 'Only the selected script' },
                    { id: 'selected', title: 'Selected Scripts', desc: 'Pick multiple scripts' },
                    { id: 'project', title: 'Entire Script Bank', desc: 'One full bank only' },
                    { id: 'all', title: 'All 4 Banks', desc: 'Full guest viewer' },
                  ].map((opt) => {
                    const active = scopeType === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setScopeType(opt.id)}
                        style={{
                          textAlign: 'left',
                          padding: '10px 12px',
                          borderRadius: 10,
                          border: active ? '1.5px solid var(--bg-wine)' : '1px solid var(--border-hairline)',
                          background: active ? 'var(--bg-lilac-soft)' : 'var(--bg-canvas)',
                          color: 'var(--text-primary)',
                          cursor: 'pointer',
                          fontFamily: 'inherit',
                        }}
                      >
                        <div style={{ fontSize: 13, fontWeight: 650 }}>{opt.title}</div>
                        <div className="sh-caption" style={{ fontSize: 11.5 }}>{opt.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Scope Pickers */}
              {(scopeType === 'single' || scopeType === 'project') && (
                <div style={{ display: 'grid', gridTemplateColumns: scopeType === 'single' ? '1fr 1.3fr' : '1fr', gap: 12 }}>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                    <span style={{ fontSize: 12.5, fontWeight: 600 }}>Script Bank</span>
                    <select
                      value={singleProjectId}
                      onChange={(e) => setSingleProjectId(e.target.value)}
                      style={{
                        padding: '9px 10px',
                        borderRadius: 9,
                        border: '1px solid var(--border-strong)',
                        background: 'var(--bg-canvas)',
                        color: 'var(--text-primary)',
                        fontSize: 13.5,
                        fontFamily: 'inherit',
                      }}
                    >
                      {catalog.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} ({b.scriptCount} scripts)
                        </option>
                      ))}
                    </select>
                  </label>

                  {scopeType === 'single' && (
                    <label style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                      <span style={{ fontSize: 12.5, fontWeight: 600 }}>Script</span>
                      <select
                        value={singleScriptId}
                        onChange={(e) => setSingleScriptId(e.target.value)}
                        style={{
                          padding: '9px 10px',
                          borderRadius: 9,
                          border: '1px solid var(--border-strong)',
                          background: 'var(--bg-canvas)',
                          color: 'var(--text-primary)',
                          fontSize: 13.5,
                          fontFamily: 'inherit',
                        }}
                      >
                        {(activeSingleBank?.scripts || []).map((sc) => (
                          <option key={sc.id} value={sc.id}>
                            #{String(sc.num).padStart(2, '0')} — {sc.title}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
              )}

              {scopeType === 'selected' && (
                <div
                  style={{
                    border: '1px solid var(--border-hairline)',
                    borderRadius: 10,
                    padding: 12,
                    background: 'var(--bg-canvas)',
                  }}
                >
                  <input
                    type="text"
                    placeholder="Filter scripts across all banks..."
                    value={bankFilter}
                    onChange={(e) => setBankFilter(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '7px 10px',
                      borderRadius: 8,
                      border: '1px solid var(--border-hairline)',
                      background: 'var(--bg-card)',
                      color: 'var(--text-primary)',
                      fontSize: 13,
                      marginBottom: 10,
                      boxSizing: 'border-box',
                    }}
                  />
                  <div style={{ maxHeight: 220, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {catalog.map((bank) => {
                      const q = bankFilter.trim().toLowerCase();
                      const scripts = (bank.scripts || []).filter(
                        (s) =>
                          !q ||
                          s.title.toLowerCase().includes(q) ||
                          (s.series || '').toLowerCase().includes(q) ||
                          bank.name.toLowerCase().includes(q)
                      );
                      if (scripts.length === 0) return null;
                      const chosenSet = new Set(selectedMap[bank.id] || []);
                      return (
                        <div key={bank.id}>
                          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-link)', marginBottom: 4 }}>
                            {bank.name} ({chosenSet.size} selected)
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            {scripts.map((sc) => (
                              <label
                                key={sc.id}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 8,
                                  fontSize: 13,
                                  cursor: 'pointer',
                                  padding: '3px 6px',
                                  borderRadius: 6,
                                  background: chosenSet.has(sc.id) ? 'var(--bg-lilac-soft)' : 'transparent',
                                }}
                              >
                                <input
                                  type="checkbox"
                                  checked={chosenSet.has(sc.id)}
                                  onChange={() => toggleMultiScript(bank.id, sc.id)}
                                />
                                <span className="sh-tabular" style={{ opacity: 0.65, fontSize: 11.5 }}>
                                  #{String(sc.num).padStart(2, '0')}
                                </span>
                                <span style={{ flex: 1 }}>{sc.title}</span>
                              </label>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Row 3: Expiry, PIN, Download permission */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <span style={{ fontSize: 12.5, fontWeight: 600 }}>Link Expiration</span>
                  <select
                    value={expiresInDays}
                    onChange={(e) => setExpiresInDays(e.target.value)}
                    style={{
                      padding: '9px 10px',
                      borderRadius: 9,
                      border: '1px solid var(--border-hairline)',
                      background: 'var(--bg-canvas)',
                      color: 'var(--text-primary)',
                      fontSize: 13.5,
                      fontFamily: 'inherit',
                    }}
                  >
                    <option value="1">24 Hours</option>
                    <option value="7">7 Days</option>
                    <option value="30">30 Days</option>
                    <option value="90">90 Days</option>
                    <option value="never">Never Expires</option>
                  </select>
                </label>

                <label style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <span style={{ fontSize: 12.5, fontWeight: 600 }}>Optional PIN Lock</span>
                  <input
                    type="text"
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="Leave blank for link-only"
                    style={{
                      padding: '9px 12px',
                      borderRadius: 9,
                      border: '1px solid var(--border-hairline)',
                      background: 'var(--bg-canvas)',
                      color: 'var(--text-primary)',
                      fontSize: 13.5,
                      fontFamily: 'inherit',
                    }}
                  />
                </label>
              </div>

              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13.5, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={allowDownload}
                  onChange={(e) => setAllowDownload(e.target.checked)}
                />
                <span>Allow recipient to export / download granted script as <code>.DOCX</code> / <code>.MD</code></span>
              </label>

              {createError && (
                <div style={{ color: 'var(--bg-wine)', fontSize: 13, fontWeight: 600 }}>
                  {createError}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="sh-btn-outline" onClick={onClose}>
                  Close
                </button>
                <button type="submit" className="sh-btn-wine" disabled={creating}>
                  <Link2 size={15} />
                  <span>{creating ? 'Creating...' : 'Create & Copy Access Link'}</span>
                </button>
              </div>
            </form>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {storageMode !== 'redis' && (
                <div
                  style={{
                    padding: '11px 14px',
                    borderRadius: 10,
                    background: 'var(--bg-lilac-soft)',
                    border: '1px solid var(--border-hairline)',
                    fontSize: 12.5,
                    lineHeight: 1.55,
                    color: 'var(--text-secondary)',
                  }}
                >
                  <strong>Zero-Database Signed Mode Active:</strong> Scoped links work securely right now using HMAC signatures. Below is your browser’s log of links you generated. To unlock <strong>1-click per-person Pause/Revoke, live Scope Editing &amp; View Counts across devices</strong>, link free <strong>Upstash Redis</strong> in Vercel Dashboard &rarr; Storage.
                </div>
              )}

              {loading ? (
                <div className="sh-caption" style={{ padding: 20 }}>Loading access passes...</div>
              ) : displayedPasses.length === 0 ? (
                <div
                  className="sh-card"
                  style={{ padding: 28, textAlign: 'center', color: 'var(--text-secondary)' }}
                >
                  <Users size={26} style={{ marginBottom: 8, opacity: 0.6 }} />
                  <div style={{ fontWeight: 600, fontSize: 14.5, color: 'var(--text-primary)' }}>
                    No share links created yet
                  </div>
                  <p style={{ margin: '6px 0 14px', fontSize: 13 }}>
                    Switch to <strong>Create Access Link</strong> to give someone access to a single script or selected banks.
                  </p>
                  <button
                    type="button"
                    className="sh-btn-wine sh-btn-wine-sm"
                    onClick={() => setTab('create')}
                  >
                    Create First Link
                  </button>
                </div>
              ) : (
                displayedPasses.map((pass) => {
                  const shareUrl =
                    pass.shareUrl || buildAbsoluteShareUrl(pass.token || pass.id);
                  const expired =
                    pass.expiresAt && new Date(pass.expiresAt).getTime() < Date.now();
                  return (
                    <div
                      key={pass.id}
                      className="sh-card"
                      style={{
                        padding: '14px 16px',
                        opacity: pass.revoked || expired ? 0.72 : 1,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: 700, fontSize: 14.5 }}>{pass.label}</span>
                          {pass.revoked ? (
                            <span
                              style={{
                                fontSize: 11,
                                fontWeight: 700,
                                padding: '2px 8px',
                                borderRadius: 999,
                                background: 'rgba(139, 30, 36, 0.12)',
                                color: 'var(--bg-wine)',
                              }}
                            >
                              REVOKED
                            </span>
                          ) : expired ? (
                            <span
                              style={{
                                fontSize: 11,
                                fontWeight: 700,
                                padding: '2px 8px',
                                borderRadius: 999,
                                background: 'rgba(139, 30, 36, 0.12)',
                                color: 'var(--bg-wine)',
                              }}
                            >
                              EXPIRED
                            </span>
                          ) : (
                            <span
                              style={{
                                fontSize: 11,
                                fontWeight: 700,
                                padding: '2px 8px',
                                borderRadius: 999,
                                background: 'rgba(11, 93, 59, 0.12)',
                                color: '#0b5d3b',
                              }}
                            >
                              ACTIVE
                            </span>
                          )}
                          {pass.hasPin && (
                            <span className="sh-caption" style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                              <Lock size={11} /> PIN
                            </span>
                          )}
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="sh-btn-outline"
                            style={{ height: 30, fontSize: 12, padding: '0 9px' }}
                            onClick={() => handleCopyPassUrl(pass.id, shareUrl)}
                          >
                            {copiedId === pass.id ? <Check size={12} /> : <Copy size={12} />}
                            <span>{copiedId === pass.id ? 'Copied' : 'Copy Link'}</span>
                          </button>

                          {storageMode === 'redis' && (
                            <>
                              <button
                                type="button"
                                className="sh-btn-ghost"
                                style={{ height: 30, fontSize: 12, padding: '0 8px' }}
                                onClick={() => handleQuickEditLabel(pass)}
                                title="Rename recipient"
                              >
                                <Edit3 size={12} />
                              </button>
                              <button
                                type="button"
                                className="sh-btn-ghost"
                                style={{ height: 30, fontSize: 12, padding: '0 8px' }}
                                onClick={() => handleTogglePause(pass)}
                                title={pass.revoked ? 'Restore access' : 'Pause access'}
                              >
                                {pass.revoked ? <PlayCircle size={13} /> : <PauseCircle size={13} />}
                              </button>
                              {!pass.revoked && (
                                <button
                                  type="button"
                                  className="sh-btn-ghost"
                                  style={{ height: 30, fontSize: 12, padding: '0 8px', color: 'var(--bg-wine)' }}
                                  onClick={() => handleRevoke(pass)}
                                  title="Revoke link permanently"
                                >
                                  <Trash2 size={13} />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>

                      <div style={{ fontSize: 13, color: 'var(--text-primary)' }}>
                        <FileText size={12} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                        {describePassScope(pass)}
                      </div>

                      {pass.note && (
                        <div className="sh-caption" style={{ fontStyle: 'italic' }}>
                          Note: {pass.note}
                        </div>
                      )}

                      <div className="sh-caption sh-tabular" style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
                        <span>Created: {formatDateShort(pass.createdAt)}</span>
                        <span>Expires: {formatDateShort(pass.expiresAt)}</span>
                        {typeof pass.views === 'number' && (
                          <span>Views: {pass.views}{pass.lastAccessedAt ? ` (last ${formatDateShort(pass.lastAccessedAt)})` : ''}</span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
