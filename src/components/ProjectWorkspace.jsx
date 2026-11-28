import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Upload,
  History,
  Play,
  Edit3,
  Eye,
  Download,
  Sliders,
  CheckCircle2,
  ShieldCheck,
  ExternalLink,
  Search,
  Sparkles,
  FileSpreadsheet,
  Printer,
  ChevronDown,
  Check,
  MoreHorizontal,
  AlertTriangle,
  Columns,
  BookOpen,
  FileText,
  Mic,
  Type,
  ClipboardList,
  PanelLeftOpen,
  PanelLeftClose,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import ScriptRenderer from './ScriptRenderer';
import TeleprompterModal from './TeleprompterModal';
import BackupVaultModal from './BackupVaultModal';
import {
  updateScript,
  applyStyleToAllScripts,
  splitScriptAtBlock,
  downloadScriptDocx,
  downloadCompendiumDocx,
  downloadScriptMarkdown,
} from '../api';

export const SCRIPT_STYLES = [
  {
    id: 'original',
    name: 'Original DOCX Style',
    short: 'Original DOCX',
    desc: 'Preserves your Word file’s exact studio theme colors, Georgia prose, and callout boxes.',
    icon: FileText,
  },
  {
    id: 'editorial',
    name: 'Golden Hour Editorial',
    short: 'Golden Hour',
    desc: 'Warm parchment reading canvas with light-weight display headings and clean spacing.',
    icon: BookOpen,
  },
  {
    id: 'teleprompter',
    name: 'Clean Teleprompter',
    short: 'Teleprompter',
    desc: 'High-contrast, airy spoken prose that tucks away non-spoken B-roll brackets cleanly.',
    icon: Mic,
  },
  {
    id: 'av_two_column',
    name: 'Two-Column A/V Script',
    short: 'Two-Column A/V',
    desc: 'Broadcast grid placing timecodes and visual cues on the left, spoken audio on the right.',
    icon: Columns,
  },
  {
    id: 'screenplay',
    name: 'Courier Screenplay',
    short: 'Screenplay',
    desc: 'Classic 12pt monospace manuscript with uppercase section sluglines and indented quotes.',
    icon: Type,
  },
  {
    id: 'dossier',
    name: 'Forensic Dossier',
    short: 'Forensic Dossier',
    desc: 'Numbered [¶001] paragraphs ideal for fact-checking, citations, and producer reviews.',
    icon: ClipboardList,
  },
];

export default function ProjectWorkspace({
  project,
  initialScriptId,
  initialBlockId,
  onBackToProjects,
  onOpenUploadModal,
  onProjectMutated,
}) {
  const scripts = project?.scripts || [];
  const [activeScriptId, setActiveScriptId] = useState(
    initialScriptId || scripts[0]?.id || null
  );
  const [tabFilter, setTabFilter] = useState('');

  // Progressive Disclosure Modes: Simple Mode by default! Studio Mode unlocks full broadcast deck.
  const [workspaceMode, setWorkspaceMode] = useState(
    () => localStorage.getItem('scripthouse-ws-mode') || 'simple'
  );
  const [showAdvancedInSimple, setShowAdvancedInSimple] = useState(false);

  // Left sub-tabs drawer is COLLAPSED by default for wide, distraction-free reading!
  const [showScriptsDrawer, setShowScriptsDrawer] = useState(false);

  const [editMode, setEditMode] = useState(false);
  const [showStyleMenu, setShowStyleMenu] = useState(false);
  const [showOptionsMenu, setShowOptionsMenu] = useState(false);
  const [showReadingControls, setShowReadingControls] = useState(false);

  const [showTeleprompter, setShowTeleprompter] = useState(false);
  const [showBackupVault, setShowBackupVault] = useState(false);
  const [showCompendiumOverview, setShowCompendiumOverview] = useState(false);
  const [highlightedBlockId, setHighlightedBlockId] = useState(initialBlockId || null);
  const [toast, setToast] = useState(null);
  const [customWpm, setCustomWpm] = useState(175);

  const styleMenuRef = useRef(null);
  const optionsMenuRef = useRef(null);

  const [readerPrefs, setReaderPrefs] = useState({
    fontSize: 17,
    lineHeight: 1.6,
    maxWidth: 800,
    showCues: true,
    showCuesInTeleprompter: false,
    highlightCitations: true,
  });

  const isStudio = workspaceMode === 'studio';

  useEffect(() => {
    localStorage.setItem('scripthouse-ws-mode', workspaceMode);
  }, [workspaceMode]);

  // Close popovers on outside click & Escape closes scripts drawer
  useEffect(() => {
    const onDocClick = (e) => {
      if (styleMenuRef.current && !styleMenuRef.current.contains(e.target)) {
        setShowStyleMenu(false);
      }
      if (optionsMenuRef.current && !optionsMenuRef.current.contains(e.target)) {
        setShowOptionsMenu(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowScriptsDrawer(false);
        setShowStyleMenu(false);
        setShowOptionsMenu(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (initialScriptId && scripts.some((s) => s.id === initialScriptId)) {
      setActiveScriptId(initialScriptId);
    } else if (!scripts.some((s) => s.id === activeScriptId)) {
      setActiveScriptId(scripts[0]?.id || null);
    }
  }, [project?.id, initialScriptId, scripts.length]);

  useEffect(() => {
    if (initialBlockId) {
      setHighlightedBlockId(initialBlockId);
      setTimeout(() => {
        const el = document.getElementById(initialBlockId);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 150);
    }
  }, [initialBlockId, activeScriptId]);

  const showToastMsg = (msg) => {
    setToast(msg);
    setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 4200);
  };

  const activeScript = useMemo(
    () => scripts.find((s) => s.id === activeScriptId) || scripts[0] || null,
    [scripts, activeScriptId]
  );

  const activeScriptIndex = useMemo(
    () => (activeScript ? scripts.findIndex((s) => s.id === activeScript.id) : -1),
    [scripts, activeScript]
  );

  const goRelativeScript = (delta) => {
    if (scripts.length <= 1 || activeScriptIndex < 0) return;
    const nextIdx = (activeScriptIndex + delta + scripts.length) % scripts.length;
    setActiveScriptId(scripts[nextIdx].id);
    setHighlightedBlockId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const currentStyleObj =
    SCRIPT_STYLES.find((s) => s.id === (activeScript?.activeStyle || 'original')) || SCRIPT_STYLES[0];

  const filteredTabs = useMemo(() => {
    if (!tabFilter.trim()) return scripts;
    const q = tabFilter.toLowerCase();
    return scripts.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        String(s.num).padStart(2, '0').includes(q) ||
        (s.metrics?.category || '').toLowerCase().includes(q)
    );
  }, [scripts, tabFilter]);

  const handleStyleChange = async (newStyle) => {
    setShowStyleMenu(false);
    if (!activeScript || activeScript.activeStyle === newStyle) return;
    const res = await updateScript(project.id, activeScript.id, { activeStyle: newStyle });
    const nextProj = {
      ...project,
      scripts: project.scripts.map((s) => (s.id === activeScript.id ? res.script : s)),
    };
    onProjectMutated(nextProj, res.summary);
    showToastMsg(
      `Format changed to ${SCRIPT_STYLES.find((x) => x.id === newStyle)?.name} • Backup v${res.backup.version} saved automatically`
    );
  };

  const handleBatchStyleAll = async () => {
    setShowStyleMenu(false);
    if (!activeScript) return;
    const curStyle = activeScript.activeStyle || 'original';
    const res = await applyStyleToAllScripts(project.id, curStyle);
    onProjectMutated(res.project, res.summary);
    showToastMsg(
      `Applied "${currentStyleObj.name}" across all ${scripts.length} scripts • Automatic backups saved`
    );
  };

  const handleSaveScriptPatch = async (patchPayload) => {
    if (!activeScript) return;
    const res = await updateScript(project.id, activeScript.id, patchPayload);
    const nextProj = {
      ...project,
      scripts: project.scripts.map((s) => (s.id === activeScript.id ? res.script : s)),
    };
    onProjectMutated(nextProj, res.summary);
    showToastMsg(`Changes saved • Automatic Backup v${res.backup.version} created`);
  };

  const handleSplitTab = async (blockId, headingText) => {
    if (!activeScript) return;
    const res = await splitScriptAtBlock(project.id, activeScript.id, blockId, headingText);
    onProjectMutated(res.project, res.summary);
    setActiveScriptId(res.newScriptId);
    showToastMsg(`Split "${headingText}" into a new tab (both scripts backed up)`);
  };

  if (!project) return null;

  const metrics = activeScript?.metrics || {};
  const customRuntimeMin = metrics.spokenWords
    ? (metrics.spokenWords / Math.max(customWpm, 60)).toFixed(1)
    : '0.0';

  return (
    <div>
      {/* Quiet Auto-Backup Confirmation Toast */}
      {toast && (
        <div
          style={{
            position: 'fixed',
            bottom: 24,
            right: 24,
            zIndex: 120,
            padding: '12px 18px',
            borderRadius: 12,
            background: 'var(--bg-wine)',
            color: '#ffffff',
            fontSize: 13.5,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            border: '1px solid rgba(255,255,255,0.2)',
          }}
        >
          <ShieldCheck size={16} style={{ color: '#d4c7ff', flexShrink: 0 }} />
          <span>{toast}</span>
        </div>
      )}

      {/* ====================================================================
          COLLAPSIBLE LEFT SCRIPT SUB-TABS DRAWER (HIDDEN BY DEFAULT!)
         ==================================================================== */}
      <div
        className={`ws-drawer-backdrop ${showScriptsDrawer ? 'open' : ''}`}
        onClick={() => setShowScriptsDrawer(false)}
        aria-hidden={!showScriptsDrawer}
      />

      <aside
        className={`ws-scripts-drawer ${showScriptsDrawer ? 'open' : ''}`}
        aria-label="Project script tabs"
        aria-hidden={!showScriptsDrawer}
      >
        <div
          style={{
            padding: '16px 16px 14px',
            borderBottom: '1px solid var(--border-hairline)',
            background: 'var(--bg-card-alt)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <button
              type="button"
              className="sh-btn-ghost"
              onClick={() => {
                setShowScriptsDrawer(false);
                onBackToProjects();
              }}
              style={{ padding: '4px 8px', marginLeft: -8, fontSize: 12.5, color: 'var(--text-secondary)' }}
            >
              <ArrowLeft size={13} /> All Projects
            </button>

            <button
              type="button"
              className="sh-btn-outline"
              onClick={() => setShowScriptsDrawer(false)}
              aria-label="Close scripts drawer"
              style={{ height: 30, padding: '0 9px', gap: 4, fontSize: 12 }}
            >
              <X size={13} />
              <span>Close</span>
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
            <h2 className="sh-label-bold" style={{ fontSize: 17, lineHeight: 1.25 }}>
              {project.name}
            </h2>
            <span
              className="sh-tabular"
              style={{
                fontSize: 11.5,
                fontWeight: 600,
                padding: '2px 8px',
                borderRadius: 999,
                background: 'var(--bg-lilac-soft)',
                color: 'var(--text-link)',
                flexShrink: 0,
              }}
            >
              {scripts.length} {scripts.length === 1 ? 'tab' : 'tabs'}
            </span>
          </div>

          <div style={{ position: 'relative', marginTop: 12 }}>
            <Search
              size={14}
              style={{
                position: 'absolute',
                left: 11,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
              }}
            />
            <input
              type="text"
              placeholder="Filter script tabs by title or #..."
              value={tabFilter}
              onChange={(e) => setTabFilter(e.target.value)}
              style={{
                width: '100%',
                padding: '8px 30px 8px 32px',
                borderRadius: 10,
                border: '1px solid var(--border-hairline)',
                background: 'var(--bg-card)',
                color: 'var(--text-primary)',
                fontSize: 13,
                fontFamily: 'inherit',
              }}
            />
            {tabFilter && (
              <button
                type="button"
                aria-label="Clear filter"
                onClick={() => setTabFilter('')}
                style={{
                  position: 'absolute',
                  right: 8,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  padding: 2,
                }}
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>

        {/* Polished Script Sub-Tabs List */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '10px 10px 18px' }}>
          {filteredTabs.length === 0 ? (
            <div className="sh-caption" style={{ padding: 20, textAlign: 'center' }}>
              No scripts match &ldquo;{tabFilter}&rdquo;.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {filteredTabs.map((sc) => {
                const isActive = activeScript?.id === sc.id;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    className={`ws-subtab-card ${isActive ? 'active' : ''}`}
                    onClick={() => {
                      setActiveScriptId(sc.id);
                      setHighlightedBlockId(null);
                      setShowScriptsDrawer(false);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  >
                    <span className="ws-subtab-index">
                      {String(sc.num).padStart(2, '0')}
                    </span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 13.5,
                          fontWeight: isActive ? 650 : 500,
                          lineHeight: 1.38,
                          color: 'var(--text-primary)',
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                        }}
                      >
                        {sc.title}
                      </div>
                      <div
                        className="sh-tabular"
                        style={{
                          fontSize: 11.5,
                          color: 'var(--text-secondary)',
                          marginTop: 4,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                        }}
                      >
                        <span>{(sc.metrics?.spokenWords || 0).toLocaleString()} words</span>
                        <span>•</span>
                        <span>{sc.metrics?.runtime175Min || 0} min</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Drawer Sticky Footer Upload CTA */}
        <div
          style={{
            padding: '12px 14px',
            borderTop: '1px solid var(--border-hairline)',
            background: 'var(--bg-card-alt)',
          }}
        >
          <button
            type="button"
            className="sh-btn-wine sh-btn-wine-sm"
            style={{ width: '100%' }}
            onClick={() => {
              setShowScriptsDrawer(false);
              onOpenUploadModal();
            }}
          >
            <Upload size={14} /> Upload .DOCX Files
          </button>
        </div>
      </aside>

      {/* Whisper-Quiet Floating Left-Edge Pull Tab (Only when drawer is closed) */}
      {!showScriptsDrawer && scripts.length > 0 && (
        <button
          type="button"
          className="ws-edge-tab-trigger"
          onClick={() => setShowScriptsDrawer(true)}
          title="Open script sub-tabs drawer"
        >
          <PanelLeftOpen size={15} />
          <span>Scripts</span>
          <span
            className="sh-tabular"
            style={{
              fontSize: 11,
              padding: '1px 6px',
              borderRadius: 999,
              background: 'var(--bg-lilac-soft)',
              color: 'var(--text-link)',
            }}
          >
            {scripts.length}
          </span>
        </button>
      )}

      <div className={`ws-layout ${isStudio ? '' : 'right-collapsed'}`}>
        {/* ====================================================================
            CENTER STAGE: WIDE DISTRACTION-FREE READING CANVAS
           ==================================================================== */}
        <main style={{ minWidth: 0, background: 'var(--bg-canvas)' }}>
          {/* Horizontal Quick-Tabs Strip — ONLY visible in Studio Mode */}
          {isStudio && scripts.length > 0 && (
            <div className="ws-top-tabs-bar">
              {scripts.map((sc) => {
                const isActive = activeScript?.id === sc.id;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    className={`ws-script-tab-pill ${isActive ? 'active' : ''}`}
                    onClick={() => {
                      setActiveScriptId(sc.id);
                      setHighlightedBlockId(null);
                    }}
                    title={sc.title}
                  >
                    <span className="sh-tabular" style={{ opacity: 0.7 }}>
                      {String(sc.num).padStart(2, '0')}
                    </span>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{sc.title}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Clean Progressive-Disclosure Workspace Action Bar */}
          {activeScript && (
            <div
              className="ws-toolbar"
              style={{
                padding: '12px 24px',
                background: 'var(--bg-card)',
                borderBottom: '1px solid var(--border-hairline)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              {/* Left: Open Sub-Tabs Drawer Button + Quick Prev/Next + Format Picker + Mode Switcher */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <button
                    type="button"
                    className={showScriptsDrawer ? 'sh-btn-lilac' : 'sh-btn-outline'}
                    onClick={() => setShowScriptsDrawer((v) => !v)}
                    style={{ height: 36, padding: '0 12px', gap: 7, fontWeight: 600 }}
                    title="Open or close the list of scripts in this project"
                  >
                    {showScriptsDrawer ? <PanelLeftClose size={15} /> : <PanelLeftOpen size={15} />}
                    <span>Scripts</span>
                    <span
                      className="sh-tabular"
                      style={{
                        fontSize: 11.5,
                        padding: '1px 7px',
                        borderRadius: 999,
                        background: showScriptsDrawer ? 'rgba(255,255,255,0.55)' : 'var(--bg-canvas)',
                        border: '1px solid var(--border-hairline)',
                        color: showScriptsDrawer ? '#292827' : 'var(--text-secondary)',
                      }}
                    >
                      {String(activeScript.num || 1).padStart(2, '0')}/{scripts.length}
                    </span>
                  </button>

                  {scripts.length > 1 && (
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                      <button
                        type="button"
                        className="sh-btn-outline"
                        onClick={() => goRelativeScript(-1)}
                        aria-label="Previous script"
                        title="Previous script"
                        style={{ height: 36, width: 32, padding: 0 }}
                      >
                        <ChevronLeft size={15} />
                      </button>
                      <button
                        type="button"
                        className="sh-btn-outline"
                        onClick={() => goRelativeScript(1)}
                        aria-label="Next script"
                        title="Next script"
                        style={{ height: 36, width: 32, padding: 0 }}
                      >
                        <ChevronRight size={15} />
                      </button>
                    </div>
                  )}
                </div>

                {/* Friendly Style Picker Dropdown (Shows clear descriptions for every style!) */}
                <div ref={styleMenuRef} style={{ position: 'relative' }}>
                  <button
                    type="button"
                    className="sh-btn-outline"
                    onClick={() => {
                      setShowStyleMenu((v) => !v);
                      setShowOptionsMenu(false);
                    }}
                    style={{
                      height: 36,
                      padding: '0 13px',
                      gap: 8,
                      fontWeight: 500,
                    }}
                  >
                    <span style={{ color: 'var(--text-secondary)', fontSize: 12.5 }}>Format:</span>
                    <span>{currentStyleObj.short}</span>
                    <ChevronDown size={14} style={{ color: 'var(--text-secondary)' }} />
                  </button>

                  {showStyleMenu && (
                    <div className="sh-popover" style={{ left: 0, width: 340 }}>
                      <div className="sh-popover-header">
                        <div style={{ fontWeight: 650, fontSize: 13 }}>Choose Script Format</div>
                        <div className="sh-caption">
                          Changes layout &amp; typography without altering your script text.
                        </div>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: 6 }}>
                        {SCRIPT_STYLES.map((st) => {
                          const Icon = st.icon;
                          const selected = currentStyleObj.id === st.id;
                          return (
                            <button
                              key={st.id}
                              type="button"
                              onClick={() => handleStyleChange(st.id)}
                              className={`sh-popover-item ${selected ? 'active' : ''}`}
                            >
                              <div className="sh-popover-icon">
                                <Icon size={15} />
                              </div>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                  <span style={{ fontWeight: 600, fontSize: 13.5 }}>{st.name}</span>
                                  {selected && <Check size={14} />}
                                </div>
                                <div style={{ fontSize: 12, opacity: 0.78, marginTop: 2, lineHeight: 1.38 }}>
                                  {st.desc}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {(isStudio || showAdvancedInSimple) && scripts.length > 1 && (
                        <div style={{ padding: '8px 10px', borderTop: '1px solid var(--border-hairline)' }}>
                          <button
                            type="button"
                            className="sh-btn-ghost"
                            onClick={handleBatchStyleAll}
                            style={{ width: '100%', justifyContent: 'flex-start', fontSize: 12.5 }}
                          >
                            <Sparkles size={13} style={{ color: 'var(--text-link)' }} />
                            <span>Apply &ldquo;{currentStyleObj.short}&rdquo; to all {scripts.length} scripts</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Clear Simple Mode vs Studio Mode Switcher */}
                <div
                  role="group"
                  aria-label="Workspace interface mode"
                  style={{
                    display: 'inline-flex',
                    padding: 3,
                    borderRadius: 10,
                    background: 'var(--bg-canvas)',
                    border: '1px solid var(--border-hairline)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setWorkspaceMode('simple')}
                    title="Simple Mode: Clean, distraction-free reading with advanced tools tucked into Options"
                    style={{
                      padding: '5px 12px',
                      borderRadius: 7,
                      border: !isStudio ? '1px solid var(--border-strong)' : '1px solid transparent',
                      background: !isStudio ? 'var(--bg-lilac)' : 'transparent',
                      color: !isStudio ? 'var(--text-on-lilac)' : 'var(--text-secondary)',
                      fontSize: 12.5,
                      fontWeight: !isStudio ? 650 : 500,
                      cursor: 'pointer',
                    }}
                  >
                    Simple Mode
                  </button>
                  <button
                    type="button"
                    onClick={() => setWorkspaceMode('studio')}
                    title="Studio Mode: Reveals pacing inspector, act timeline, teleprompter, batch tools & exports"
                    style={{
                      padding: '5px 12px',
                      borderRadius: 7,
                      border: isStudio ? '1px solid var(--border-strong)' : '1px solid transparent',
                      background: isStudio ? 'var(--bg-lilac)' : 'transparent',
                      color: isStudio ? 'var(--text-on-lilac)' : 'var(--text-secondary)',
                      fontSize: 12.5,
                      fontWeight: isStudio ? 650 : 500,
                      cursor: 'pointer',
                    }}
                  >
                    Studio Mode
                  </button>
                </div>
              </div>

              {/* Right: Clean Actions tailored to Simple vs Studio Mode */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={editMode ? 'sh-btn-lilac' : 'sh-btn-outline'}
                  style={{ height: 36 }}
                  onClick={() => setEditMode((v) => !v)}
                >
                  {editMode ? <Eye size={14} /> : <Edit3 size={14} />}
                  <span>{editMode ? 'Done Editing' : 'Edit'}</span>
                </button>

                {/* In Studio Mode, expose direct Broadcast Tools right on the bar */}
                {isStudio && (
                  <>
                    <button
                      type="button"
                      className="sh-btn-outline"
                      onClick={() => setShowTeleprompter(true)}
                    >
                      <Play size={14} />
                      <span>Teleprompter</span>
                    </button>

                    <button
                      type="button"
                      className="sh-btn-outline"
                      onClick={() => setShowBackupVault(true)}
                    >
                      <History size={14} />
                      <span className="sh-tabular">Backups ({activeScript.backupCount || 1})</span>
                    </button>

                    <button
                      type="button"
                      className="sh-btn-wine sh-btn-wine-sm"
                      onClick={() => downloadScriptDocx(activeScript, activeScript.activeStyle)}
                    >
                      <Download size={14} />
                      <span>Export .DOCX</span>
                    </button>
                  </>
                )}

                {/* In Simple Mode, keep ONLY Backups + a clear descriptive Options Menu! */}
                {!isStudio && (
                  <>
                    <button
                      type="button"
                      className="sh-btn-outline"
                      onClick={() => setShowBackupVault(true)}
                      title="Every change creates an automatic backup snapshot"
                    >
                      <History size={14} />
                      <span className="sh-tabular">Backups ({activeScript.backupCount || 1})</span>
                    </button>

                    <div ref={optionsMenuRef} style={{ position: 'relative' }}>
                      <button
                        type="button"
                        className="sh-btn-outline"
                        onClick={() => {
                          setShowOptionsMenu((v) => !v);
                          setShowStyleMenu(false);
                        }}
                      >
                        <MoreHorizontal size={15} />
                        <span>Options</span>
                      </button>

                      {showOptionsMenu && (
                        <div className="sh-popover" style={{ right: 0, width: 320 }}>
                          <div className="sh-popover-header">
                            <div style={{ fontWeight: 650, fontSize: 13 }}>Script Options</div>
                            <div className="sh-caption">
                              Tools stay tucked here until you need them.
                            </div>
                          </div>

                          <div style={{ display: 'flex', flexDirection: 'column', gap: 3, padding: 6 }}>
                            <button
                              type="button"
                              className="sh-popover-item"
                              onClick={() => {
                                setShowOptionsMenu(false);
                                setShowTeleprompter(true);
                              }}
                            >
                              <div className="sh-popover-icon"><Play size={15} /></div>
                              <div>
                                <div style={{ fontWeight: 600, fontSize: 13.5 }}>Start Teleprompter</div>
                                <div className="sh-caption">Fullscreen scrolling reader with speed &amp; mirror controls.</div>
                              </div>
                            </button>

                            <button
                              type="button"
                              className="sh-popover-item"
                              onClick={() => {
                                setShowOptionsMenu(false);
                                setShowReadingControls((v) => !v);
                              }}
                            >
                              <div className="sh-popover-icon"><Sliders size={15} /></div>
                              <div>
                                <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                                  {showReadingControls ? 'Hide Reading Settings' : 'Reading Settings'}
                                </div>
                                <div className="sh-caption">Adjust text size, line spacing, and cue visibility.</div>
                              </div>
                            </button>

                            <button
                              type="button"
                              className="sh-popover-item"
                              onClick={() => {
                                setShowOptionsMenu(false);
                                downloadScriptDocx(activeScript, activeScript.activeStyle);
                              }}
                            >
                              <div className="sh-popover-icon"><Download size={15} /></div>
                              <div>
                                <div style={{ fontWeight: 600, fontSize: 13.5 }}>Export Styled .DOCX</div>
                                <div className="sh-caption">Download this script formatted as {currentStyleObj.short}.</div>
                              </div>
                            </button>

                            <button
                              type="button"
                              className="sh-popover-item"
                              onClick={() => {
                                setShowOptionsMenu(false);
                                downloadScriptMarkdown(activeScript);
                              }}
                            >
                              <div className="sh-popover-icon"><FileText size={15} /></div>
                              <div>
                                <div style={{ fontWeight: 600, fontSize: 13.5 }}>Export Clean Markdown (.MD)</div>
                                <div className="sh-caption">Plain-text copy with headings and citations preserved.</div>
                              </div>
                            </button>

                            <button
                              type="button"
                              className="sh-popover-item"
                              onClick={() => {
                                setShowOptionsMenu(false);
                                window.print();
                              }}
                            >
                              <div className="sh-popover-icon"><Printer size={15} /></div>
                              <div>
                                <div style={{ fontWeight: 600, fontSize: 13.5 }}>Print or Save PDF</div>
                                <div className="sh-caption">Clean page-ready print layout without UI chrome.</div>
                              </div>
                            </button>
                          </div>

                          {/* Opt-In Advanced Settings Toggle inside Simple Mode */}
                          <div style={{ padding: '10px 12px', borderTop: '1px solid var(--border-hairline)', background: 'var(--bg-canvas)' }}>
                            <label
                              style={{
                                display: 'flex',
                                alignItems: 'flex-start',
                                gap: 10,
                                cursor: 'pointer',
                                fontSize: 13,
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={showAdvancedInSimple}
                                onChange={(e) => setShowAdvancedInSimple(e.target.checked)}
                                style={{ marginTop: 3 }}
                              />
                              <div>
                                <div style={{ fontWeight: 600 }}>Show Advanced Settings</div>
                                <div className="sh-caption">
                                  Reveals quick word count, runtime stats, reading sliders &amp; full-bank exports in Simple Mode.
                                </div>
                              </div>
                            </label>
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Opt-In Reading Settings / Advanced Settings Tray (ONLY shown in Simple Mode when enabled!) */}
          {!isStudio && activeScript && (showReadingControls || showAdvancedInSimple) && (
            <div
              style={{
                padding: '12px 24px',
                background: 'var(--bg-card-alt)',
                borderBottom: '1px solid var(--border-hairline)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 18,
                flexWrap: 'wrap',
                fontSize: 13,
              }}
            >
              <div className="sh-tabular" style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Text size ({readerPrefs.fontSize}px)</span>
                  <input
                    type="range"
                    min={14}
                    max={26}
                    value={readerPrefs.fontSize}
                    onChange={(e) => setReaderPrefs((p) => ({ ...p, fontSize: Number(e.target.value) }))}
                    style={{ width: 90 }}
                  />
                </label>

                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Spacing ({readerPrefs.lineHeight}x)</span>
                  <input
                    type="range"
                    min={1.3}
                    max={1.9}
                    step={0.05}
                    value={readerPrefs.lineHeight}
                    onChange={(e) => setReaderPrefs((p) => ({ ...p, lineHeight: Number(e.target.value) }))}
                    style={{ width: 90 }}
                  />
                </label>

                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={readerPrefs.showCues}
                    onChange={(e) =>
                      setReaderPrefs((p) => ({
                        ...p,
                        showCues: e.target.checked,
                        showCuesInTeleprompter: e.target.checked,
                      }))
                    }
                  />
                  <span>Show [B-ROLL / SFX] cues</span>
                </label>

                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={readerPrefs.highlightCitations}
                    onChange={(e) =>
                      setReaderPrefs((p) => ({ ...p, highlightCitations: e.target.checked }))
                    }
                  />
                  <span>Highlight inline citations</span>
                </label>
              </div>

              {showAdvancedInSimple && (
                <div className="sh-tabular" style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>
                    <strong>{(metrics.spokenWords || 0).toLocaleString()}</strong> spoken words •{' '}
                    <strong>{metrics.runtime175Min} min</strong> (@175 WPM)
                  </span>
                  <button
                    type="button"
                    className="sh-link"
                    style={{ fontSize: 12.5 }}
                    onClick={() => downloadCompendiumDocx(project, activeScript.activeStyle)}
                  >
                    Export All {scripts.length} Scripts (.DOCX)
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Manuscript Reading Surface */}
          {!activeScript ? (
            <div style={{ padding: '80px 24px', textAlign: 'center', maxWidth: 500, margin: '0 auto' }}>
              <h3 className="sh-heading-sm" style={{ marginBottom: 10 }}>
                Upload your first .DOCX script
              </h3>
              <p style={{ color: 'var(--text-secondary)', marginBottom: 22 }}>
                Drop a single script or a multi-script Word compendium. ScriptHouse automatically splits scripts into
                tabs, preserves all formatting, and records automatic backups.
              </p>
              <button type="button" className="sh-btn-wine" onClick={onOpenUploadModal}>
                <Upload size={16} /> Upload .DOCX Files
              </button>
            </div>
          ) : (
            <div className="script-canvas-wrap">
              <ScriptRenderer
                script={activeScript}
                activeStyle={activeScript.activeStyle || 'original'}
                readerPrefs={readerPrefs}
                editMode={editMode}
                simpleMode={!isStudio}
                highlightedBlockId={highlightedBlockId}
                onSaveScriptPatch={handleSaveScriptPatch}
                onSplitAtBlock={handleSplitTab}
              />
            </div>
          )}
        </main>

        {/* ====================================================================
            RIGHT STUDIO INSPECTOR — ONLY VISIBLE IN STUDIO MODE
           ==================================================================== */}
        {isStudio && activeScript && (
          <aside className="ws-inspector">
            {/* Reading Comfort */}
            <div style={{ padding: 16, borderBottom: '1px solid var(--border-hairline)' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 12,
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  marginBottom: 12,
                }}
              >
                <Sliders size={13} /> Reading Comfort
              </div>

              <div className="sh-tabular" style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 12.5 }}>
                <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>Font Size ({readerPrefs.fontSize}px)</span>
                  <input
                    type="range"
                    min={14}
                    max={26}
                    value={readerPrefs.fontSize}
                    onChange={(e) => setReaderPrefs((p) => ({ ...p, fontSize: Number(e.target.value) }))}
                    style={{ width: 110 }}
                  />
                </label>

                <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>Line Spacing ({readerPrefs.lineHeight}x)</span>
                  <input
                    type="range"
                    min={1.3}
                    max={1.9}
                    step={0.05}
                    value={readerPrefs.lineHeight}
                    onChange={(e) => setReaderPrefs((p) => ({ ...p, lineHeight: Number(e.target.value) }))}
                    style={{ width: 110 }}
                  />
                </label>

                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={readerPrefs.showCues}
                    onChange={(e) =>
                      setReaderPrefs((p) => ({
                        ...p,
                        showCues: e.target.checked,
                        showCuesInTeleprompter: e.target.checked,
                      }))
                    }
                  />
                  <span>Show [B-ROLL / SFX] cues ({metrics.cueCount || 0})</span>
                </label>

                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={readerPrefs.highlightCitations}
                    onChange={(e) =>
                      setReaderPrefs((p) => ({ ...p, highlightCitations: e.target.checked }))
                    }
                  />
                  <span>Highlight inline Surah &amp; Hadith refs</span>
                </label>
              </div>
            </div>

            {/* Pacing & Anti-Slop Telemetry */}
            <div style={{ padding: 16, borderBottom: '1px solid var(--border-hairline)' }}>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  marginBottom: 12,
                }}
              >
                Studio Pacing &amp; Audit
              </div>

              <div
                className="sh-tabular"
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 8,
                  marginBottom: 12,
                }}
              >
                <div style={{ padding: 10, borderRadius: 8, background: 'var(--bg-canvas)' }}>
                  <div className="sh-caption">Pure Spoken</div>
                  <div style={{ fontSize: 16, fontWeight: 650 }}>
                    {(metrics.spokenWords || 0).toLocaleString()}w
                  </div>
                </div>
                <div style={{ padding: 10, borderRadius: 8, background: 'var(--bg-canvas)' }}>
                  <div className="sh-caption">vidIQ Score</div>
                  <div style={{ fontSize: 16, fontWeight: 650 }}>
                    {metrics.vidiqScore ? `${metrics.vidiqScore}/100` : 'Verified'}
                  </div>
                </div>
                <div style={{ padding: 10, borderRadius: 8, background: 'var(--bg-canvas)' }}>
                  <div className="sh-caption">Edited Cut (175)</div>
                  <div style={{ fontSize: 15, fontWeight: 650 }}>{metrics.runtime175Min} min</div>
                </div>
                <div style={{ padding: 10, borderRadius: 8, background: 'var(--bg-canvas)' }}>
                  <div className="sh-caption">Raw Read (150)</div>
                  <div style={{ fontSize: 15, fontWeight: 650 }}>{metrics.runtime150Min} min</div>
                </div>
              </div>

              <div
                className="sh-tabular"
                style={{
                  padding: '9px 11px',
                  borderRadius: 8,
                  background: 'var(--bg-lilac-soft)',
                  fontSize: 12,
                  marginBottom: 10,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span>Custom Pace: <strong>{customWpm} WPM</strong></span>
                  <strong>{customRuntimeMin} min</strong>
                </div>
                <input
                  type="range"
                  min={110}
                  max={220}
                  step={5}
                  value={customWpm}
                  onChange={(e) => setCustomWpm(Number(e.target.value))}
                  style={{ width: '100%' }}
                />
              </div>

              <div
                style={{
                  padding: '8px 10px',
                  borderRadius: 8,
                  background:
                    (metrics.slopHits || []).length === 0
                      ? 'var(--script-emerald-tint)'
                      : 'var(--script-crimson-tint)',
                  color:
                    (metrics.slopHits || []).length === 0
                      ? 'var(--script-emerald)'
                      : 'var(--script-crimson)',
                  fontSize: 12,
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 7,
                }}
              >
                {(metrics.slopHits || []).length === 0 ? (
                  <>
                    <CheckCircle2 size={14} /> 0 AI-Slop Clichés Detected
                  </>
                ) : (
                  <>
                    <AlertTriangle size={14} /> Flagged:{' '}
                    {metrics.slopHits.map((h) => `${h.term} (${h.count})`).join(', ')}
                  </>
                )}
              </div>
            </div>

            {/* Act Outline & Jump Anchors */}
            <div style={{ padding: 16, borderBottom: '1px solid var(--border-hairline)' }}>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  marginBottom: 10,
                }}
              >
                Act Outline ({(metrics.acts || []).length})
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {(metrics.acts || []).map((act) => (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => {
                      const el = document.getElementById(act.blockId);
                      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      setHighlightedBlockId(act.blockId);
                    }}
                    style={{
                      textAlign: 'left',
                      padding: '8px 10px',
                      borderRadius: 8,
                      border: '1px solid var(--border-hairline)',
                      background: 'var(--bg-canvas)',
                      color: 'var(--text-primary)',
                      cursor: 'pointer',
                    }}
                  >
                    <div
                      style={{
                        fontSize: 12,
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {act.title}
                    </div>
                    <div
                      className="sh-tabular"
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: 11,
                        color: 'var(--text-secondary)',
                        marginTop: 3,
                      }}
                    >
                      <span>@{act.startTimecode}</span>
                      <span>
                        {act.words}w ({act.durationMin}m)
                      </span>
                    </div>
                    <div
                      style={{
                        marginTop: 5,
                        height: 3,
                        borderRadius: 999,
                        background: 'var(--border-hairline)',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          width: `${Math.min(100, act.sharePct)}%`,
                          height: '100%',
                          background: 'var(--text-link)',
                        }}
                      />
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Studio Exports & Compendium Inventory */}
            <div style={{ padding: 16 }}>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  marginBottom: 10,
                }}
              >
                Studio Exports
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 18 }}>
                {project.compendiumOverview && (
                  <button
                    type="button"
                    className="sh-btn-outline"
                    style={{ justifyContent: 'flex-start' }}
                    onClick={() => setShowCompendiumOverview(true)}
                  >
                    <FileSpreadsheet size={13} /> Master Inventory Table
                  </button>
                )}
                <button
                  type="button"
                  className="sh-btn-outline"
                  style={{ justifyContent: 'flex-start' }}
                  onClick={() => downloadCompendiumDocx(project, activeScript.activeStyle)}
                >
                  <Download size={13} /> Full Bank Compendium (.DOCX)
                </button>
                <button
                  type="button"
                  className="sh-btn-outline"
                  style={{ justifyContent: 'flex-start' }}
                  onClick={() => downloadScriptMarkdown(activeScript)}
                >
                  <Download size={13} /> Clean Markdown (.MD)
                </button>
                <button
                  type="button"
                  className="sh-btn-outline"
                  style={{ justifyContent: 'flex-start' }}
                  onClick={() => window.print()}
                >
                  <Printer size={13} /> Print / Save PDF
                </button>
              </div>

              {(metrics.links || []).length > 0 && (
                <div>
                  <div
                    style={{
                      fontSize: 12,
                      fontWeight: 700,
                      letterSpacing: '0.06em',
                      textTransform: 'uppercase',
                      marginBottom: 8,
                    }}
                  >
                    Archival &amp; Video Links ({metrics.totalLinks})
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {metrics.links.slice(0, 12).map((lk, i) => (
                      <a
                        key={i}
                        href={lk.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="sh-link"
                        style={{
                          fontSize: 12,
                          padding: '6px 8px',
                          borderRadius: 6,
                          background: 'var(--bg-canvas)',
                          border: '1px solid var(--border-hairline)',
                          justifyContent: 'space-between',
                        }}
                      >
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {lk.label}
                        </span>
                        <ExternalLink size={12} style={{ flexShrink: 0 }} />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Fullscreen Teleprompter */}
      {showTeleprompter && activeScript && (
        <TeleprompterModal script={activeScript} onClose={() => setShowTeleprompter(false)} />
      )}

      {/* Auto-Backup Vault & Diff Inspector */}
      {showBackupVault && activeScript && (
        <BackupVaultModal
          projectId={project.id}
          script={activeScript}
          onBackupCreated={(newCount) => {
            const nextProj = {
              ...project,
              scripts: project.scripts.map((s) =>
                s.id === activeScript.id ? { ...s, backupCount: newCount } : s
              ),
            };
            onProjectMutated(nextProj, null);
          }}
          onRestored={(restoredScript, summary) => {
            const nextProj = {
              ...project,
              scripts: project.scripts.map((s) =>
                s.id === restoredScript.id ? restoredScript : s
              ),
            };
            onProjectMutated(nextProj, summary);
          }}
          onClose={() => setShowBackupVault(false)}
        />
      )}

      {/* Master Compendium Inventory Modal */}
      {showCompendiumOverview && project.compendiumOverview && (
        <div className="sh-modal-backdrop" onClick={() => setShowCompendiumOverview(false)}>
          <div
            className="sh-modal"
            style={{ maxWidth: 880 }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="sh-heading-sm" style={{ marginBottom: 12 }}>
              {project.compendiumOverview.title}
            </h2>
            {(project.compendiumOverview.notes || []).map((n, i) => (
              <p key={i} style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                {n}
              </p>
            ))}
            {(project.compendiumOverview.inventoryRows || []).length > 0 && (
              <div className="sc-table-wrap">
                <table className="sc-table">
                  <thead>
                    <tr>
                      {project.compendiumOverview.inventoryRows[0].map((h, i) => (
                        <th key={i} style={{ background: 'var(--bg-wine)' }}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {project.compendiumOverview.inventoryRows.slice(1).map((r, rIdx) => (
                      <tr
                        key={rIdx}
                        style={{ cursor: 'pointer' }}
                        onClick={() => {
                          if (scripts[rIdx]) setActiveScriptId(scripts[rIdx].id);
                          setShowCompendiumOverview(false);
                        }}
                      >
                        {r.map((c, cIdx) => (
                          <td key={cIdx}>{c}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
