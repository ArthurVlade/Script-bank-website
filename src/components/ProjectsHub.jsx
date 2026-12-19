import React, { useState } from 'react';
import {
  ArrowRight,
  Upload,
  Plus,
  Search,
  FolderOpen,
} from 'lucide-react';

const THEME_ACCENTS = {
  adnan: { dot: '#0b5d3b', bg: 'var(--script-emerald-tint)' },
  history: { dot: '#14284b', bg: 'var(--script-navy-tint)' },
  crime: { dot: '#8b1e1e', bg: 'var(--script-crimson-tint)' },
  medicine: { dot: '#0c5a63', bg: 'var(--script-medicine-tint)' },
  future: { dot: '#432874', bg: 'var(--script-future-tint)' },
};

export default function ProjectsHub({
  projects,
  onSelectProject,
  onUploadToProject,
  onOpenNewProjectModal,
  onOpenSearch,
}) {
  const [filter, setFilter] = useState('');

  const filtered = filter.trim()
    ? projects.filter(
        (p) =>
          p.name.toLowerCase().includes(filter.toLowerCase()) ||
          (p.badge || '').toLowerCase().includes(filter.toLowerCase()) ||
          (p.description || '').toLowerCase().includes(filter.toLowerCase())
      )
    : projects;

  return (
    <section className="sh-projects-section" style={{ padding: '48px 0 88px' }}>
      <div className="sh-container">
        {/* Clean Projects Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: 20,
            marginBottom: 32,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <div
              style={{
                fontSize: 12,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: 'var(--text-secondary)',
                marginBottom: 8,
              }}
            >
              YOUR WORKSPACE
            </div>
            <h1 className="sh-heading-lg">Script Bank Projects</h1>
            <p style={{ margin: '10px 0 0', fontSize: 15.5, color: 'var(--text-secondary)', maxWidth: 580 }}>
              Select a project to read your scripts, switch formats, or upload new <code>.docx</code> files.
            </p>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="sh-btn-outline" onClick={onOpenSearch}>
              <Search size={14} />
              <span>Search All Scripts</span>
            </button>
            <button type="button" className="sh-btn-wine sh-btn-wine-sm" style={{ height: 38 }} onClick={onOpenNewProjectModal}>
              <Plus size={15} />
              <span>New Script Bank</span>
            </button>
          </div>
        </div>

        {/* Quiet Filter Input */}
        {projects.length > 3 && (
          <div style={{ maxWidth: 360, marginBottom: 24, position: 'relative' }}>
            <Search
              size={14}
              style={{
                position: 'absolute',
                left: 12,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
              }}
            />
            <input
              type="text"
              placeholder="Filter projects..."
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              style={{
                width: '100%',
                padding: '9px 12px 9px 34px',
                borderRadius: 10,
                border: '1px solid var(--border-hairline)',
                background: 'var(--bg-card)',
                color: 'var(--text-primary)',
                fontSize: 14,
                fontFamily: 'inherit',
              }}
            />
          </div>
        )}

        {/* Calm Project Cards Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 320px), 1fr))',
            gap: 18,
          }}
        >
          {filtered.map((proj) => {
            const accent = THEME_ACCENTS[proj.accentTheme] || THEME_ACCENTS.history;
            return (
              <article
                key={proj.id}
                className="sh-card sh-card-interactive"
                onClick={() => onSelectProject(proj.id)}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 20,
                  padding: 24,
                }}
              >
                <div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      marginBottom: 14,
                    }}
                  >
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '4px 10px',
                        borderRadius: 999,
                        background: accent.bg,
                        fontSize: 12,
                        fontWeight: 600,
                      }}
                    >
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: accent.dot }} />
                      {proj.badge}
                    </span>
                    <span className="sh-tabular sh-caption">
                      {proj.seriesCount > 1 ? `${proj.seriesCount} series • ` : ''}
                      {proj.scriptCount} {proj.scriptCount === 1 ? 'script' : 'scripts'}
                    </span>
                  </div>

                  <h2 className="sh-label-bold" style={{ fontSize: 20, marginBottom: 8 }}>
                    {proj.name}
                  </h2>

                  <p
                    style={{
                      margin: 0,
                      fontSize: 14.5,
                      lineHeight: 1.55,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    {proj.description}
                  </p>
                </div>

                <div>
                  <div
                    className="sh-tabular sh-caption"
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '10px 12px',
                      borderRadius: 8,
                      background: 'var(--bg-canvas)',
                      border: '1px solid var(--border-hairline)',
                      marginBottom: 14,
                    }}
                  >
                    <span>{(proj.totalSpokenWords || 0).toLocaleString()} spoken words</span>
                    <span>~{proj.totalRuntime175Min || 0} min runtime</span>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingTop: 12,
                      borderTop: '1px solid var(--border-hairline)',
                      gap: 10,
                    }}
                  >
                    <span className="sh-link" style={{ fontSize: 14.5, fontWeight: 500 }}>
                      <FolderOpen size={15} />
                      <span>Open Project</span>
                      <ArrowRight size={14} />
                    </span>

                    <button
                      type="button"
                      className="sh-btn-outline"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUploadToProject(proj.id);
                      }}
                    >
                      <Upload size={13} />
                      <span>Upload .DOCX</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
