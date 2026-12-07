import React from 'react';
import {
  ArrowRight,
  Layers,
  Shield,
  Mic,
  History,
  BookOpen,
  Columns,
  FileCheck2,
  FolderOpen,
} from 'lucide-react';
import HeroMotionStage from './HeroMotionStage';

export default function LandingPage({
  theme,
  onOpenProjects,
  onOpenNewProjectModal,
}) {
  return (
    <div>
      {/* HERO SECTION — Serene Golden Hour Canvas + Clean Motion Graphic */}
      <section className="sh-hero-section" style={{ padding: '64px 0 84px' }}>
        <div className="sh-container">
          <div style={{ maxWidth: 760, margin: '0 auto', textAlign: 'center' }}>
            <h1 className="sh-display">
              Every documentary script, organized at golden hour.
            </h1>

            <p
              style={{
                fontSize: 18,
                lineHeight: 1.55,
                color: 'var(--text-secondary)',
                maxWidth: 600,
                margin: '22px auto 30px',
              }}
            >
              Upload single or multi-script Word documents, read across automatic script tabs, restyle formats without
              corrupting a single word, and keep automatic backups after every edit.
            </p>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <button
                type="button"
                className="sh-btn-wine"
                onClick={onOpenProjects}
              >
                <FolderOpen size={16} />
                <span>Open My Projects</span>
                <ArrowRight size={16} />
              </button>

              <button
                type="button"
                className="sh-btn-lilac"
                onClick={onOpenNewProjectModal}
                style={{ height: 46, padding: '0 20px', borderRadius: 12 }}
              >
                <span>Create New Script Bank</span>
              </button>
            </div>
          </div>

          {/* Serene, Art-Directed Workflow Motion Graphic */}
          <HeroMotionStage theme={theme} />
        </div>
      </section>

      {/* CORE CAPABILITIES — Clean 4-Card Editorial Row (No Private Catalog Exposure) */}
      <section id="how-it-works" style={{ padding: '24px 0 92px' }}>
        <div className="sh-container">
          <div style={{ maxWidth: 560, marginBottom: 36 }}>
            <h2 className="sh-heading-lg">Simple by default. Studio-ready when you need it.</h2>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))',
              gap: 16,
            }}
          >
            {[
              {
                icon: Layers,
                title: 'Automatic Multi-Script Tabs',
                body: 'Drop one master .docx compendium or a batch of Word files. Distinct scripts are detected and placed into clean tabs automatically.',
              },
              {
                icon: BookOpen,
                title: 'Simple & Studio Modes',
                body: 'Read distraction-free in Simple Mode with plain-English menus, or switch to Studio Mode for pacing analytics, act timelines, and broadcast tools.',
              },
              {
                icon: History,
                title: 'Automatic Snapshot Backups',
                body: 'Every edit, format switch, or file update creates an immutable backup snapshot with visual side-by-side diffs and one-click restore.',
              },
              {
                icon: Mic,
                title: 'Built-In Teleprompter',
                body: 'Turn any script into a fullscreen variable-speed teleprompter with beam-splitter mirror mode and clean spoken-only reading.',
              },
            ].map((feat) => {
              const Icon = feat.icon;
              return (
                <div key={feat.title} className="sh-card" style={{ padding: 24 }}>
                  <div
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 10,
                      background: 'var(--bg-lilac-soft)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'var(--text-link)',
                      marginBottom: 16,
                    }}
                  >
                    <Icon size={18} />
                  </div>
                  <h3 className="sh-label-bold" style={{ marginBottom: 8 }}>
                    {feat.title}
                  </h3>
                  <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.55, color: 'var(--text-secondary)' }}>
                    {feat.body}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* DEEP LAGOON DARK FEATURE BAND (#0c4243) — Zero-Corruption Formatting Storytelling */}
      <section className="sh-lagoon-band">
        <div className="sh-container">
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
              gap: 40,
              alignItems: 'center',
            }}
          >
            {/* Left: Layered Translucent Geometric Planes */}
            <div style={{ position: 'relative', minHeight: 320, display: 'flex', alignItems: 'center' }}>
              <div
                style={{
                  position: 'absolute',
                  top: 8,
                  left: 10,
                  width: '68%',
                  height: 200,
                  borderRadius: 16,
                  background: 'rgba(212, 199, 255, 0.22)',
                  border: '1px solid rgba(255,255,255,0.18)',
                  transform: 'rotate(-3deg)',
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  bottom: 10,
                  right: 14,
                  width: '66%',
                  height: 190,
                  borderRadius: 16,
                  background: 'rgba(92, 198, 206, 0.20)',
                  border: '1px solid rgba(255,255,255,0.18)',
                  transform: 'rotate(2.5deg)',
                }}
              />

              <div
                style={{
                  position: 'relative',
                  zIndex: 2,
                  width: '100%',
                  borderRadius: 16,
                  padding: 24,
                  background: 'rgba(12, 46, 47, 0.88)',
                  backdropFilter: 'blur(12px)',
                  border: '1px solid rgba(255, 255, 255, 0.22)',
                }}
              >
                <div
                  style={{
                    fontSize: 11,
                    letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                    color: '#d4c7ff',
                    marginBottom: 14,
                    fontWeight: 600,
                  }}
                >
                  SIX LOSSLESS SCRIPT STYLES
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
                  {[
                    { icon: FileCheck2, name: 'Original DOCX', desc: 'Exact Word colors & tables' },
                    { icon: BookOpen, name: 'Golden Hour', desc: 'Warm editorial reading' },
                    { icon: Mic, name: 'Teleprompter', desc: 'Airy spoken prose view' },
                    { icon: Columns, name: 'Two-Column A/V', desc: 'Timecodes + cues left' },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.name}
                        style={{
                          padding: '10px 12px',
                          borderRadius: 10,
                          background: 'rgba(255,255,255,0.07)',
                          border: '1px solid rgba(255,255,255,0.12)',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600 }}>
                          <Icon size={14} style={{ color: '#d4c7ff' }} />
                          <span>{item.name}</span>
                        </div>
                        <div style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.72)', marginTop: 3 }}>
                          {item.desc}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: 8,
                    background: 'rgba(212, 199, 255, 0.14)',
                    fontSize: 12,
                    color: '#f2f0eb',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <span>Tables • Arabic RTL • Bold Runs • Hyperlinks</span>
                  <span style={{ color: '#d4c7ff', fontWeight: 600 }}>100% Preserved</span>
                </div>
              </div>
            </div>

            {/* Right: Weight-460 White Headline */}
            <div>
              <h2 className="sh-display" style={{ color: '#ffffff', marginBottom: 20 }}>
                Switch formats. Never corrupt a word.
              </h2>

              <p
                style={{
                  fontSize: 16.5,
                  lineHeight: 1.6,
                  color: 'rgba(255, 255, 255, 0.82)',
                  marginBottom: 24,
                }}
              >
                Your script text, formatting runs, tables, citations, and right-to-left typography stay stored in a
                lossless structure. Switching styles changes only the presentation—and exports cleanly back to Word
                whenever you are ready.
              </p>

              <button
                type="button"
                onClick={onOpenProjects}
                style={{
                  background: 'transparent',
                  color: '#ffffff',
                  border: '1px solid #ffffff',
                  borderRadius: 8,
                  padding: '10px 20px',
                  fontSize: 15,
                  fontFamily: 'inherit',
                  cursor: 'pointer',
                }}
              >
                Open Workspace →
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ATMOSPHERIC RADIAL GRADIENT BAND */}
      <section className="sh-gradient-band">
        <div className="sh-container">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 24,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ maxWidth: 640 }}>
              <h2 className="sh-heading-lg">
                Ready for focused reading, studio prompting, and safe archiving.
              </h2>
            </div>

            <button
              type="button"
              className="sh-btn-wine"
              onClick={onOpenProjects}
            >
              <span>Go to Projects</span>
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </section>

      {/* MIDNIGHT WINE FOOTER (#421d24) */}
      <footer className="sh-footer">
        <div className="sh-container">
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: 32,
              marginBottom: 40,
            }}
          >
            <div>
              <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>ScriptHouse</div>
              <p style={{ fontSize: 13.5, color: 'rgba(255,255,255,0.7)', lineHeight: 1.55, margin: 0 }}>
                Editorial script bank workspace, automatic .docx tab organization, and non-destructive formatting.
              </p>
            </div>

            <div>
              <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 12 }}>Workspace</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <button
                  type="button"
                  onClick={onOpenProjects}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    textAlign: 'left',
                    color: 'rgba(255,255,255,0.75)',
                    fontSize: 14,
                    cursor: 'pointer',
                  }}
                >
                  Open Projects
                </button>
                <button
                  type="button"
                  onClick={onOpenNewProjectModal}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    textAlign: 'left',
                    color: 'rgba(255,255,255,0.75)',
                    fontSize: 14,
                    cursor: 'pointer',
                  }}
                >
                  Create New Script Bank
                </button>
              </div>
            </div>

            <div>
              <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 12 }}>Script Styles</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 14, color: 'rgba(255,255,255,0.72)' }}>
                <span>Original DOCX Fidelity</span>
                <span>Golden Hour Editorial</span>
                <span>Clean Teleprompter</span>
                <span>Two-Column A/V &amp; Screenplay</span>
              </div>
            </div>

            <div>
              <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 12 }}>Safeguards</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 14, color: 'rgba(255,255,255,0.72)' }}>
                <span>Automatic Version Backups</span>
                <span>Side-by-Side Diff &amp; Restore</span>
                <span>Zero-Corruption Style Switching</span>
              </div>
            </div>
          </div>

          <div
            style={{
              paddingTop: 22,
              borderTop: '1px solid rgba(255,255,255,0.14)',
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: 13,
              color: 'rgba(255,255,255,0.6)',
              flexWrap: 'wrap',
              gap: 12,
            }}
          >
            <span>ScriptHouse Editorial Workspace</span>
            <span>Simple &amp; Studio Modes • Dark &amp; Light Theme</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
