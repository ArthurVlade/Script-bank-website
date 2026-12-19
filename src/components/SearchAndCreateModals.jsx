import React, { useEffect, useState } from 'react';
import { Search, X, ArrowRight, Plus } from 'lucide-react';
import { globalSearch, createProject } from '../api';

export function GlobalSearchModal({ onSelectMatch, onClose }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      return undefined;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await globalSearch(q);
        setResults(res.results || []);
      } finally {
        setSearching(false);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [query]);

  return (
    <div className="sh-modal-backdrop" onClick={onClose}>
      <div className="sh-modal" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            paddingBottom: 14,
            borderBottom: '1px solid var(--border-hairline)',
          }}
        >
          <Search size={18} style={{ color: 'var(--text-link)' }} />
          <input
            type="text"
            autoFocus
            placeholder="Search across all 49+ scripts (e.g., 'Dolmabahçe', 'Bukhari', '536 AD', 'Shadbagh')..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{
              flex: 1,
              border: 'none',
              outline: 'none',
              background: 'transparent',
              color: 'var(--text-primary)',
              fontSize: 16,
              fontFamily: 'inherit',
            }}
          />
          <button type="button" className="sh-btn-ghost" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div style={{ maxHeight: 420, overflowY: 'auto', marginTop: 14 }}>
          {searching ? (
            <div className="sh-caption" style={{ padding: 16 }}>Searching script banks...</div>
          ) : query.trim().length < 2 ? (
            <div className="sh-caption" style={{ padding: 16 }}>
              Type at least 2 characters to search titles, spoken narration, citations, Roman Urdu cases, and dossiers.
            </div>
          ) : results.length === 0 ? (
            <div className="sh-caption" style={{ padding: 16 }}>No matches found for &ldquo;{query}&rdquo;.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {results.map((r, idx) => (
                <button
                  key={`${r.scriptId}_${r.blockId}_${idx}`}
                  type="button"
                  onClick={() => {
                    onSelectMatch(r.projectId, r.scriptId, r.blockId);
                    onClose();
                  }}
                  style={{
                    textAlign: 'left',
                    padding: '12px 14px',
                    borderRadius: 10,
                    border: '1px solid var(--border-hairline)',
                    background: 'var(--bg-canvas)',
                    color: 'var(--text-primary)',
                    cursor: 'pointer',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: 11.5,
                      color: 'var(--text-link)',
                      fontWeight: 600,
                      marginBottom: 3,
                    }}
                  >
                    <span>
                      {r.projectName} → Tab #{String(r.scriptNum).padStart(2, '0')}
                    </span>
                    <span>{r.matchType}</span>
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 650, marginBottom: 4 }}>{r.scriptTitle}</div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                    {r.snippet}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function NewProjectModal({ onCreated, onClose }) {
  const [name, setName] = useState('');
  const [badge, setBadge] = useState('Documentary Series');
  const [description, setDescription] = useState('');
  const [accentTheme, setAccentTheme] = useState('adnan');
  const [creating, setCreating] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    try {
      const res = await createProject({
        name: name.trim(),
        badge: badge.trim() || 'Documentary Series',
        description: description.trim() || undefined,
        accentTheme,
      });
      onCreated(res.project, res.summary);
      onClose();
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="sh-modal-backdrop" onClick={onClose}>
      <div className="sh-modal" style={{ maxWidth: 540 }} onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingBottom: 14,
            borderBottom: '1px solid var(--border-hairline)',
            marginBottom: 18,
          }}
        >
          <h2 className="sh-heading-sm" style={{ fontSize: 22 }}>
            Create New Script Bank Project
          </h2>
          <button type="button" className="sh-btn-outline" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13.5 }}>
            <span style={{ fontWeight: 600 }}>Project / Channel Name *</span>
            <input
              type="text"
              required
              autoFocus
              placeholder="e.g., Science & Space Documentary Bank"
              value={name}
              onChange={(e) => setName(e.target.value)}
              style={{
                padding: '10px 12px',
                borderRadius: 8,
                border: '1px solid var(--border-hairline)',
                background: 'var(--bg-canvas)',
                color: 'var(--text-primary)',
                fontSize: 14.5,
              }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13.5 }}>
            <span style={{ fontWeight: 600 }}>Genre / Category Badge</span>
            <input
              type="text"
              value={badge}
              onChange={(e) => setBadge(e.target.value)}
              style={{
                padding: '10px 12px',
                borderRadius: 8,
                border: '1px solid var(--border-hairline)',
                background: 'var(--bg-canvas)',
                color: 'var(--text-primary)',
                fontSize: 14,
              }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13.5 }}>
            <span style={{ fontWeight: 600 }}>Default Studio Palette</span>
            <select
              value={accentTheme}
              onChange={(e) => setAccentTheme(e.target.value)}
              style={{
                padding: '10px 12px',
                borderRadius: 8,
                border: '1px solid var(--border-hairline)',
                background: 'var(--bg-canvas)',
                color: 'var(--text-primary)',
                fontSize: 14,
              }}
            >
              <option value="adnan">Scholarly Emerald &amp; Burnished Gold</option>
              <option value="history">Archival Deep Navy</option>
              <option value="medicine">Clinical Deep Teal (Medicine)</option>
              <option value="future">Royal Indigo (AI &amp; Future)</option>
              <option value="crime">Forensic Crimson</option>
            </select>
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13.5 }}>
            <span style={{ fontWeight: 600 }}>Description</span>
            <textarea
              rows={3}
              placeholder="Optional description of this documentary bank..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              style={{
                padding: '10px 12px',
                borderRadius: 8,
                border: '1px solid var(--border-hairline)',
                background: 'var(--bg-canvas)',
                color: 'var(--text-primary)',
                fontFamily: 'inherit',
                fontSize: 14,
              }}
            />
          </label>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
            <button type="button" className="sh-btn-outline" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="sh-btn-wine" disabled={creating || !name.trim()}>
              <Plus size={15} /> Create &amp; Open Project
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
