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
  ChevronUp,
  Palette,
  RotateCcw,
  X,
  Link2,
  Folder,
  FolderOpen,
  Layers,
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
  checkScriptSeedStatus,
} from '../api';
import {
  buildAbsoluteScriptUrl,
  buildScriptPath,
  encodeSharePayload,
} from '../lib/router';
import { getScriptSeries, groupScriptsBySeries } from '../lib/seriesGrouping';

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
  isSharedSnapshot = false,
  isGuestScoped = false,
  guestPass = null,
  allowDownload = true,
  onOpenAccessManager = null,
  onActiveScriptChange,
  onBackToProjects,
  onOpenUploadModal,
  onProjectMutated,
}) {
  const canSwitchMultiple = !isGuestScoped || (project?.scripts?.length || 0) > 1;
  const canExport = !isGuestScoped || allowDownload !== false;
  const scripts = project?.scripts || [];
  const [activeScriptId, setActiveScriptId] = useState(
    initialScriptId || scripts[0]?.id || null
  );
  const [tabFilter, setTabFilter] = useState('');
  const [copiedLinkId, setCopiedLinkId] = useState(null);

  // Progressive Disclosure Modes: Simple Mode by default! Studio Mode unlocks full broadcast deck.
  const [workspaceMode, setWorkspaceMode] = useState(
    () => localStorage.getItem('scripthouse-ws-mode') || 'simple'
  );
  const [showAdvancedInSimple, setShowAdvancedInSimple] = useState(false);

  // Left sub-tabs drawer is COLLAPSED by default for wide, distraction-free reading!
  const [showScriptsDrawer, setShowScriptsDrawer] = useState(false);

  const [editMode, setEditMode] = useState(false);
  const [showDesignPanel, setShowDesignPanel] = useState(false);
  const [showOptionsMenu, setShowOptionsMenu] = useState(false);

  const [showTeleprompter, setShowTeleprompter] = useState(false);
  const [showBackupVault, setShowBackupVault] = useState(false);
  const [showCompendiumOverview, setShowCompendiumOverview] = useState(false);
  const [highlightedBlockId, setHighlightedBlockId] = useState(initialBlockId || null);
  const [toast, setToast] = useState(null);
  const [customWpm, setCustomWpm] = useState(175);

  const optionsMenuRef = useRef(null);

  const DEFAULT_READER_PREFS = {
    fontSize: 17,
    lineHeight: 1.6,
    maxWidth: 820,
    fontFamily: 'auto',
    accentOverride: 'auto',
    showCues: true,
    showCuesInTeleprompter: false,
    highlightCitations: true,
    showMetadataSheet: undefined,
  };

  const [readerPrefs, setReaderPrefs] = useState(DEFAULT_READER_PREFS);

  const isStudio = workspaceMode === 'studio';

  useEffect(() => {
    localStorage.setItem('scripthouse-ws-mode', workspaceMode);
  }, [workspaceMode]);

  // Close popovers on outside click & Escape closes scripts drawer
  useEffect(() => {
    const onDocClick = (e) => {
      if (optionsMenuRef.current && !optionsMenuRef.current.contains(e.target)) {
        setShowOptionsMenu(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowScriptsDrawer(false);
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

  const seriesGroups = useMemo(() => groupScriptsBySeries(scripts), [scripts]);

  const orderedScripts = useMemo(
    () => seriesGroups.flatMap((g) => g.scripts),
    [seriesGroups]
  );

  const activeSeriesName = useMemo(
    () => (activeScript ? getScriptSeries(activeScript) : ''),
    [activeScript]
  );
  const activeSeriesKey = activeSeriesName.toLowerCase();

  const activeSeriesGroup = useMemo(
    () => seriesGroups.find((g) => g.key === activeSeriesKey) || seriesGroups[0] || null,
    [seriesGroups, activeSeriesKey]
  );

  const [expandedSeries, setExpandedSeries] = useState({});

  // Auto-expand the active script's series whenever the project or active script changes
  useEffect(() => {
    if (!activeSeriesKey) return;
    setExpandedSeries((prev) => {
      if (seriesGroups.length <= 1) {
        return { [activeSeriesKey]: true };
      }
      if (prev[activeSeriesKey]) return prev;
      return { ...prev, [activeSeriesKey]: true };
    });
  }, [project?.id, activeSeriesKey, seriesGroups.length]);

  const toggleSeriesGroup = (seriesKey) => {
    setExpandedSeries((prev) => ({ ...prev, [seriesKey]: !prev[seriesKey] }));
  };

  const allSeriesExpanded =
    seriesGroups.length > 0 && seriesGroups.every((g) => Boolean(expandedSeries[g.key]));

  const toggleAllSeries = () => {
    if (allSeriesExpanded) {
      setExpandedSeries(activeSeriesKey ? { [activeSeriesKey]: true } : {});
    } else {
      const next = {};
      for (const g of seriesGroups) next[g.key] = true;
      setExpandedSeries(next);
    }
  };

  const activeScriptIndex = useMemo(
    () => (activeScript ? orderedScripts.findIndex((s) => s.id === activeScript.id) : -1),
    [orderedScripts, activeScript]
  );

  const selectScript = (
    scriptObj,
    { scrollTop = true, closeDrawer = false, replace = false } = {}
  ) => {
    if (!scriptObj) return;
    setActiveScriptId(scriptObj.id);
    setHighlightedBlockId(null);
    if (closeDrawer) setShowScriptsDrawer(false);
    if (onActiveScriptChange) onActiveScriptChange(scriptObj, { replace });
    if (scrollTop) window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goRelativeScript = (delta) => {
    if (orderedScripts.length <= 1 || activeScriptIndex < 0) return;
    const nextIdx = (activeScriptIndex + delta + orderedScripts.length) % orderedScripts.length;
    selectScript(orderedScripts[nextIdx], { scrollTop: true });
  };

  const handleCopyClientLink = async (scriptToShare = activeScript) => {
    if (!project || !scriptToShare) return;
    const effStyle =
      scriptToShare.activeStyle && scriptToShare.activeStyle !== 'original'
        ? scriptToShare.activeStyle
        : null;

    let finalUrl;
    let isPortableSnapshot = false;

    if (isSharedSnapshot) {
      const encoded = encodeSharePayload(project, scriptToShare);
      finalUrl = buildAbsoluteScriptUrl(project.id, scriptToShare, {
        style: effStyle,
        shareEncoded: encoded,
      });
      isPortableSnapshot = true;
    } else {
      const seedStatus = await checkScriptSeedStatus(project.id, scriptToShare);
      if (seedStatus.matchesSeed) {
        finalUrl = buildAbsoluteScriptUrl(project.id, scriptToShare, { style: effStyle });
      } else {
        const encoded = encodeSharePayload(project, scriptToShare);
        finalUrl = buildAbsoluteScriptUrl(project.id, scriptToShare, {
          style: effStyle,
          shareEncoded: encoded,
        });
        isPortableSnapshot = true;
      }
    }

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(finalUrl);
      } else {
        const ta = document.createElement('textarea');
        ta.value = finalUrl;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      setCopiedLinkId(scriptToShare.id);
      setTimeout(() => {
        setCopiedLinkId((cur) => (cur === scriptToShare.id ? null : cur));
      }, 2200);
      showToastMsg(
        isPortableSnapshot
          ? 'Direct client link copied (includes your local script/edits — opens on any device)'
          : `Direct client link copied • ${buildScriptPath(project.id, scriptToShare)}`
      );
    } catch {
      window.prompt('Copy this direct client link:', finalUrl);
    }
  };

  const currentStyleObj =
    SCRIPT_STYLES.find((s) => s.id === (activeScript?.activeStyle || 'original')) || SCRIPT_STYLES[0];

  const filteredSeriesGroups = useMemo(() => {
    const q = tabFilter.trim().toLowerCase();
    if (!q) return seriesGroups;
    const out = [];
    for (const grp of seriesGroups) {
      if (grp.name.toLowerCase().includes(q)) {
        out.push(grp);
        continue;
      }
      const matched = grp.scripts.filter(
        (s) =>
          s.title.toLowerCase().includes(q) ||
          String(s.num).padStart(2, '0').includes(q) ||
          (s.metrics?.category || '').toLowerCase().includes(q)
      );
      if (matched.length > 0) {
        out.push({ ...grp, scripts: matched });
      }
    }
    return out;
  }, [seriesGroups, tabFilter]);

  const handleStyleChange = async (newStyle) => {
    if (!activeScript || activeScript.activeStyle === newStyle) return;
    if (isSharedSnapshot) {
      const nextProj = {
        ...project,
        scripts: project.scripts.map((s) =>
          s.id === activeScript.id ? { ...s, activeStyle: newStyle } : s
        ),
      };
      onProjectMutated?.(nextProj, null);
      showToastMsg(
        `Format preview switched to ${SCRIPT_STYLES.find((x) => x.id === newStyle)?.name}`
      );
      return;
    }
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
    const createdScript = (res.project.scripts || []).find((s) => s.id === res.newScriptId);
    if (createdScript) {
      selectScript(createdScript, { scrollTop: true });
    } else {
      setActiveScriptId(res.newScriptId);
    }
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

      {canSwitchMultiple && (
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
              {!isGuestScoped ? (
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
              ) : (
                <span className="sh-caption" style={{ fontWeight: 650 }}>
                  Granted Scripts
                </span>
              )}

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
              {seriesGroups.length > 1 ? `${seriesGroups.length} series • ` : ''}
              {scripts.length} {scripts.length === 1 ? 'script' : 'scripts'}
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
              placeholder="Filter by series, title, or #..."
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

          {seriesGroups.length > 1 && !tabFilter.trim() && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginTop: 10,
                fontSize: 11.5,
                color: 'var(--text-secondary)',
              }}
            >
              <span>Grouped by series</span>
              <button
                type="button"
                onClick={toggleAllSeries}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: '2px 4px',
                  color: 'var(--text-link)',
                  fontSize: 11.5,
                  fontWeight: 600,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }}
              >
                {allSeriesExpanded ? 'Collapse others' : 'Expand all'}
              </button>
            </div>
          )}
        </div>

        {/* Collapsible Series Parent Tabs → Indented Script Sub-Tabs */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '10px 10px 18px' }}>
          {filteredSeriesGroups.length === 0 ? (
            <div className="sh-caption" style={{ padding: 20, textAlign: 'center' }}>
              No series or scripts match &ldquo;{tabFilter}&rdquo;.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {filteredSeriesGroups.map((grp) => {
                const isFiltering = Boolean(tabFilter.trim());
                const isOpen =
                  isFiltering || seriesGroups.length === 1 || Boolean(expandedSeries[grp.key]);
                const hasActive = grp.scripts.some((s) => s.id === activeScript?.id);

                return (
                  <div key={grp.key} className="ws-series-group">
                    <button
                      type="button"
                      className={`ws-series-header ${hasActive ? 'has-active' : ''}`}
                      onClick={() => toggleSeriesGroup(grp.key)}
                      aria-expanded={isOpen}
                    >
                      {isOpen ? (
                        <ChevronDown size={14} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                      ) : (
                        <ChevronRight size={14} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                      )}
                      {isOpen ? (
                        <FolderOpen
                          size={14}
                          style={{
                            color: hasActive ? 'var(--bg-wine)' : 'var(--text-link)',
                            flexShrink: 0,
                          }}
                        />
                      ) : (
                        <Folder
                          size={14}
                          style={{
                            color: hasActive ? 'var(--bg-wine)' : 'var(--text-secondary)',
                            flexShrink: 0,
                          }}
                        />
                      )}
                      <span className="ws-series-title">{grp.name}</span>
                      <span className="ws-series-count">{grp.scripts.length}</span>
                    </button>

                    {isOpen && (
                      <div className="ws-series-subtabs">
                        {grp.scripts.map((sc) => {
                          const isActive = activeScript?.id === sc.id;
                          const scriptHref = buildScriptPath(project.id, sc);
                          return (
                            <a
                              key={sc.id}
                              href={scriptHref}
                              className={`ws-subtab-card ${isActive ? 'active' : ''}`}
                              style={{ textDecoration: 'none', boxSizing: 'border-box' }}
                              onClick={(e) => {
                                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                                  e.preventDefault();
                                  selectScript(sc, { closeDrawer: true, scrollTop: true });
                                }
                              }}
                            >
                              <span className="ws-subtab-index">
                                {String(sc.num).padStart(2, '0')}
                              </span>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div
                                  style={{
                                    fontSize: 13,
                                    fontWeight: isActive ? 650 : 500,
                                    lineHeight: 1.36,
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
                                    fontSize: 11,
                                    color: 'var(--text-secondary)',
                                    marginTop: 3,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 6,
                                  }}
                                >
                                  <span>{(sc.metrics?.spokenWords || 0).toLocaleString()} words</span>
                                  <span>•</span>
                                  <span>{sc.metrics?.runtime175Min || 0} min</span>
                                </div>
                              </div>
                            </a>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Drawer Sticky Footer Upload CTA — Owner Only */}
        {!isGuestScoped && (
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
        )}
      </aside>
      )}

      {/* Whisper-Quiet Floating Left-Edge Pull Tab (Only when drawer exists and is closed) */}
      {canSwitchMultiple && !showScriptsDrawer && scripts.length > 0 && (
        <button
          type="button"
          className="ws-edge-tab-trigger"
          onClick={() => setShowScriptsDrawer(true)}
          title="Open series & script sub-tabs drawer"
        >
          <PanelLeftOpen size={15} />
          <span>{seriesGroups.length > 1 ? 'Series' : 'Scripts'}</span>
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
            {seriesGroups.length > 1 ? seriesGroups.length : scripts.length}
          </span>
        </button>
      )}

      <div className={`ws-layout ${isStudio ? '' : 'right-collapsed'}`}>
        {/* ====================================================================
            CENTER STAGE: WIDE DISTRACTION-FREE READING CANVAS
           ==================================================================== */}
        <main style={{ minWidth: 0, background: 'var(--bg-canvas)' }}>
          {/* 2-Level Series Parent Tabs + Sub-Tabs Strip — ONLY visible in Studio Mode when multiple scripts exist */}
          {isStudio && canSwitchMultiple && scripts.length > 0 && (
            <>
              {seriesGroups.length > 1 && (
                <div className="ws-series-tabs-bar" role="tablist" aria-label="Script series">
                  {seriesGroups.map((grp) => {
                    const isSeriesActive = activeSeriesGroup?.key === grp.key;
                    return (
                      <button
                        key={grp.key}
                        type="button"
                        role="tab"
                        aria-selected={isSeriesActive}
                        className={`ws-series-pill ${isSeriesActive ? 'active' : ''}`}
                        onClick={() => {
                          if (!isSeriesActive && grp.scripts[0]) {
                            selectScript(grp.scripts[0], { scrollTop: false });
                          }
                        }}
                        title={`${grp.name} (${grp.scripts.length} ${grp.scripts.length === 1 ? 'script' : 'scripts'})`}
                      >
                        {isSeriesActive ? <FolderOpen size={13} /> : <Folder size={13} />}
                        <span>{grp.name}</span>
                        <span className="ws-series-pill-count">{grp.scripts.length}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="ws-top-tabs-bar">
                {(activeSeriesGroup?.scripts || scripts).map((sc) => {
                  const isActive = activeScript?.id === sc.id;
                  const scriptHref = buildScriptPath(project.id, sc);
                  return (
                    <a
                      key={sc.id}
                      href={scriptHref}
                      className={`ws-script-tab-pill ${isActive ? 'active' : ''}`}
                      style={{ textDecoration: 'none' }}
                      onClick={(e) => {
                        if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                          e.preventDefault();
                          selectScript(sc, { scrollTop: false });
                        }
                      }}
                      title={sc.title}
                    >
                      <span className="sh-tabular" style={{ opacity: 0.7 }}>
                        {String(sc.num).padStart(2, '0')}
                      </span>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{sc.title}</span>
                    </a>
                  );
                })}
              </div>
            </>
          )}

          {/* Clean Progressive-Disclosure Workspace Action Bar */}
          {activeScript && (
            <div
              className="ws-toolbar ws-primary-toolbar"
              style={{
                padding: '10px 20px',
                background: 'var(--bg-card)',
                borderBottom: '1px solid var(--border-hairline)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                flexWrap: 'wrap',
              }}
            >
              {/* Left: Open Sub-Tabs Drawer Button + Quick Prev/Next + Guest Pass Badge + Mode Switcher */}
              <div className="ws-primary-left" style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', minWidth: 0 }}>
                {isGuestScoped && guestPass && (
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      height: 32,
                      padding: '0 10px',
                      borderRadius: 999,
                      background: 'var(--bg-lilac-soft)',
                      color: 'var(--text-link)',
                      fontSize: 12,
                      fontWeight: 650,
                    }}
                  >
                    <ShieldCheck size={13} />
                    <span>Shared with {guestPass.label}</span>
                  </span>
                )}

                {canSwitchMultiple && (
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                  <button
                    type="button"
                    className={`${showScriptsDrawer ? 'sh-btn-lilac' : 'sh-btn-outline'} ws-mobile-compact-btn`}
                    onClick={() => setShowScriptsDrawer((v) => !v)}
                    style={{ height: 36, padding: '0 10px', gap: 5, fontWeight: 600 }}
                    title="Open or close the list of series and scripts in this project"
                  >
                    {showScriptsDrawer ? <PanelLeftClose size={14} /> : <PanelLeftOpen size={14} />}
                    <span className="hide-mobile">Series &amp; Scripts</span>
                    <span className="show-mobile-inline hide-xs">Series</span>
                    <span
                      className="sh-tabular"
                      style={{
                        fontSize: 11,
                        padding: '1px 5px',
                        borderRadius: 999,
                        background: showScriptsDrawer ? 'rgba(255,255,255,0.55)' : 'var(--bg-canvas)',
                        border: '1px solid var(--border-hairline)',
                        color: showScriptsDrawer ? '#292827' : 'var(--text-secondary)',
                      }}
                    >
                      {String(activeScript.num || 1).padStart(2, '0')}/{scripts.length}
                    </span>
                  </button>

                  {seriesGroups.length > 1 && activeSeriesName && (
                    <button
                      type="button"
                      className="sh-btn-ghost hide-mobile"
                      onClick={() => setShowScriptsDrawer(true)}
                      title={`Active Series: ${activeSeriesName} — click to browse all ${seriesGroups.length} series`}
                      style={{
                        height: 34,
                        padding: '0 10px',
                        gap: 6,
                        fontSize: 12.5,
                        fontWeight: 600,
                        color: 'var(--text-link)',
                        background: 'var(--bg-lilac-soft)',
                        borderRadius: 999,
                        maxWidth: 260,
                      }}
                    >
                      <Layers size={13} style={{ flexShrink: 0 }} />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {activeSeriesName}
                      </span>
                    </button>
                  )}

                  {scripts.length > 1 && (
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                      <button
                        type="button"
                        className="sh-btn-outline ws-mobile-icon-btn"
                        onClick={() => goRelativeScript(-1)}
                        aria-label="Previous script"
                        title="Previous script"
                        style={{ height: 36, width: 30, padding: 0 }}
                      >
                        <ChevronLeft size={15} />
                      </button>
                      <button
                        type="button"
                        className="sh-btn-outline ws-mobile-icon-btn"
                        onClick={() => goRelativeScript(1)}
                        aria-label="Next script"
                        title="Next script"
                        style={{ height: 36, width: 30, padding: 0 }}
                      >
                        <ChevronRight size={15} />
                      </button>
                    </div>
                  )}
                </div>
                )}

                {/* Prominent Design & Formatting Toggle (Tucked cleanly into Options on phones) */}
                <button
                  type="button"
                  className={`${showDesignPanel ? 'sh-btn-lilac' : 'sh-btn-outline'} hide-mobile`}
                  onClick={() => {
                    setShowDesignPanel((v) => !v);
                    setShowOptionsMenu(false);
                  }}
                  style={{
                    height: 36,
                    padding: '0 13px',
                    gap: 7,
                    fontWeight: 600,
                  }}
                  title="Customize typography, font size, spacing, page width, colors & formatting overlays"
                >
                  <Palette size={14} />
                  <span>Design &amp; Format</span>
                  {showDesignPanel ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>

                {/* Clear Simple Mode vs Studio Mode Switcher (Tucked into Options on phones) */}
                <div
                  role="group"
                  aria-label="Workspace interface mode"
                  className="hide-mobile"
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

              {/* Right: Clean Actions tailored to Mobile, Simple & Studio Modes */}
              <div className="ws-primary-right" style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                {/* 1-Tap Fullscreen Pure-Script Teleprompter Button — Always Accessible on Mobile & Desktop! */}
                <button
                  type="button"
                  className="sh-btn-wine sh-btn-wine-sm ws-mobile-compact-btn"
                  style={{ height: 36, padding: '0 11px', gap: 5, fontWeight: 600 }}
                  onClick={() => setShowTeleprompter(true)}
                  title="Open distraction-free pure-script Teleprompter"
                >
                  <Play size={13} />
                  <span>Prompter</span>
                </button>

                {!isGuestScoped && (
                  <button
                    type="button"
                    className={`${copiedLinkId === activeScript.id ? 'sh-btn-lilac' : 'sh-btn-outline'} ws-mobile-icon-only`}
                    style={{ height: 36, padding: '0 10px', gap: 6, fontWeight: 600 }}
                    onClick={() =>
                      onOpenAccessManager
                        ? onOpenAccessManager(project, activeScript)
                        : handleCopyClientLink(activeScript)
                    }
                    aria-label="Share scoped script link"
                    title="Create a private scoped link for a viewer or copy direct access link"
                  >
                    {copiedLinkId === activeScript.id ? <Check size={14} /> : <Link2 size={14} />}
                    <span className="hide-mobile">{copiedLinkId === activeScript.id ? 'Link Copied' : 'Share Link'}</span>
                  </button>
                )}

                {!isSharedSnapshot && (
                  <button
                    type="button"
                    className={`${editMode ? 'sh-btn-lilac' : 'sh-btn-outline'} hide-mobile`}
                    style={{ height: 36 }}
                    onClick={() => setEditMode((v) => !v)}
                  >
                    {editMode ? <Eye size={14} /> : <Edit3 size={14} />}
                    <span>{editMode ? 'Done Editing' : 'Edit'}</span>
                  </button>
                )}

                {/* In Studio Mode on Desktop, expose Backups & Export right on the bar */}
                {isStudio && (
                  <>
                    {!isSharedSnapshot && (
                      <button
                        type="button"
                        className="sh-btn-outline hide-mobile"
                        onClick={() => setShowBackupVault(true)}
                      >
                        <History size={14} />
                        <span className="sh-tabular">Backups ({activeScript.backupCount || 1})</span>
                      </button>
                    )}

                    {canExport && (
                      <button
                        type="button"
                        className="sh-btn-outline hide-mobile"
                        onClick={() => downloadScriptDocx(activeScript, activeScript.activeStyle)}
                      >
                        <Download size={14} />
                        <span>Export .DOCX</span>
                      </button>
                    )}
                  </>
                )}

                {/* Backups on Desktop Simple Mode + Mobile-Safe Options Sheet (Always visible on mobile, plus Simple Mode desktop) */}
                {!isStudio && !isSharedSnapshot && (
                  <button
                    type="button"
                    className="sh-btn-outline hide-mobile"
                    onClick={() => setShowBackupVault(true)}
                    title="Every change creates an automatic backup snapshot"
                  >
                    <History size={14} />
                    <span className="sh-tabular">Backups ({activeScript.backupCount || 1})</span>
                  </button>
                )}

                <div
                  ref={optionsMenuRef}
                  className={isStudio ? 'show-mobile-block' : undefined}
                  style={{ position: 'relative' }}
                >
                  <button
                    type="button"
                    className="sh-btn-outline ws-mobile-icon-only"
                    onClick={() => setShowOptionsMenu((v) => !v)}
                    aria-label="More script options"
                    style={{ height: 36, padding: '0 10px', gap: 6 }}
                  >
                    <MoreHorizontal size={15} />
                    <span className="hide-mobile">Options</span>
                  </button>

                  {showOptionsMenu && (
                    <>
                      <div
                        className="sh-popover-backdrop"
                        onClick={() => setShowOptionsMenu(false)}
                        aria-hidden="true"
                      />
                      <div className="sh-popover ws-options-popover">
                        <div className="sh-popover-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                          <div>
                            <div style={{ fontWeight: 650, fontSize: 13.5 }}>Script Tools &amp; Options</div>
                            <div className="sh-caption">
                              Formatting, editing, backups &amp; downloads.
                            </div>
                          </div>
                          <button
                            type="button"
                            className="sh-btn-ghost show-mobile-inline"
                            onClick={() => setShowOptionsMenu(false)}
                            style={{ padding: 4 }}
                            aria-label="Close options"
                          >
                            <X size={16} />
                          </button>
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
                              <div style={{ fontWeight: 600, fontSize: 13.5 }}>Fullscreen Teleprompter</div>
                              <div className="sh-caption">Pure spoken script only — scroll naturally or auto-scroll.</div>
                            </div>
                          </button>

                          <button
                            type="button"
                            className="sh-popover-item"
                            onClick={() => {
                              setShowOptionsMenu(false);
                              setShowDesignPanel((v) => !v);
                            }}
                          >
                            <div className="sh-popover-icon"><Palette size={15} /></div>
                            <div>
                              <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                                {showDesignPanel ? 'Hide Design & Formatting' : 'Design & Formatting'}
                              </div>
                              <div className="sh-caption">Customize typeface, text size, spacing &amp; colors.</div>
                            </div>
                          </button>

                          {!isSharedSnapshot && (
                            <button
                              type="button"
                              className="sh-popover-item show-mobile-flex"
                              onClick={() => {
                                setShowOptionsMenu(false);
                                setEditMode((v) => !v);
                              }}
                            >
                              <div className="sh-popover-icon">{editMode ? <Eye size={15} /> : <Edit3 size={15} />}</div>
                              <div>
                                <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                                  {editMode ? 'Finish Editing Script' : 'Edit Script Text'}
                                </div>
                                <div className="sh-caption">Tap any paragraph to edit with automatic backup.</div>
                              </div>
                            </button>
                          )}

                          {!isSharedSnapshot && (
                            <button
                              type="button"
                              className="sh-popover-item show-mobile-flex"
                              onClick={() => {
                                setShowOptionsMenu(false);
                                setShowBackupVault(true);
                              }}
                            >
                              <div className="sh-popover-icon"><History size={15} /></div>
                              <div>
                                <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                                  Version Backups ({activeScript.backupCount || 1})
                                </div>
                                <div className="sh-caption">Compare diffs or restore previous versions.</div>
                              </div>
                            </button>
                          )}

                          {canExport && (
                            <>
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
                            </>
                          )}
                        </div>

                        {/* Opt-In Advanced Settings Toggle */}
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
                              <div style={{ fontWeight: 600 }}>Show Word Count &amp; Runtime Bar</div>
                              <div className="sh-caption">
                                Reveals spoken word count, runtime stats &amp; full-bank export.
                              </div>
                            </div>
                          </label>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ====================================================================
              DIRECT IN-PANEL SCRIPT STYLE & FORMAT SELECTOR BAR (Single-Row Swipeable on Mobile!)
             ==================================================================== */}
          {activeScript && (
            <div
              className="ws-toolbar ws-style-toolbar"
              style={{
                padding: '8px 20px',
                background: 'var(--bg-card-alt)',
                borderBottom: '1px solid var(--border-hairline)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <div className="ws-style-scroll-wrap">
                <span
                  className="hide-mobile"
                  style={{
                    fontSize: 11.5,
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                    color: 'var(--text-secondary)',
                    flexShrink: 0,
                  }}
                >
                  Script Style:
                </span>

                <div className="ws-style-pills-group">
                  {SCRIPT_STYLES.map((st) => {
                    const selected = currentStyleObj.id === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => handleStyleChange(st.id)}
                        title={st.desc}
                        style={{
                          padding: '5px 11px',
                          borderRadius: 7,
                          border: selected ? '1px solid var(--border-strong)' : '1px solid transparent',
                          background: selected ? 'var(--bg-lilac)' : 'transparent',
                          color: selected ? 'var(--text-on-lilac)' : 'var(--text-secondary)',
                          fontSize: 12.5,
                          fontWeight: selected ? 650 : 500,
                          cursor: 'pointer',
                          whiteSpace: 'nowrap',
                          flexShrink: 0,
                          transition: 'all 0.14s ease',
                        }}
                      >
                        {st.short}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="hide-mobile" style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
                {!isGuestScoped && scripts.length > 1 && (isStudio || showDesignPanel || showAdvancedInSimple) && (
                  <button
                    type="button"
                    className="sh-btn-ghost"
                    style={{ fontSize: 12, padding: '5px 10px' }}
                    onClick={handleBatchStyleAll}
                    title={`Apply "${currentStyleObj.short}" format across all ${scripts.length} scripts with automatic backups`}
                  >
                    <Sparkles size={13} style={{ color: 'var(--text-link)' }} />
                    <span>Apply to all {scripts.length} scripts</span>
                  </button>
                )}

                <button
                  type="button"
                  className="sh-link"
                  style={{ fontSize: 12.5, fontWeight: 550 }}
                  onClick={() => setShowDesignPanel((v) => !v)}
                >
                  <Sliders size={13} />
                  <span>{showDesignPanel ? 'Hide Design Controls' : 'Customize Design & Formatting'}</span>
                </button>
              </div>
            </div>
          )}

          {/* ====================================================================
              EXPANDABLE DESIGN & FORMATTING STUDIO PANEL (NON-DESTRUCTIVE!)
             ==================================================================== */}
          {activeScript && showDesignPanel && (
            <div
              className="ws-toolbar"
              style={{
                padding: '16px 24px',
                background: 'var(--bg-card)',
                borderBottom: '1px solid var(--border-hairline)',
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
              }}
            >
              {/* Row 1: Typography, Text Size, Line Spacing, Page Width */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))',
                  gap: 14,
                }}
              >
                {/* Typeface */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Typeface
                  </span>
                  <select
                    value={readerPrefs.fontFamily}
                    onChange={(e) => setReaderPrefs((p) => ({ ...p, fontFamily: e.target.value }))}
                    style={{
                      padding: '7px 10px',
                      borderRadius: 8,
                      border: '1px solid var(--border-hairline)',
                      background: 'var(--bg-canvas)',
                      color: 'var(--text-primary)',
                      fontSize: 13,
                      fontFamily: 'inherit',
                    }}
                  >
                    <option value="auto">Auto (Style Default)</option>
                    <option value="serif">Editorial Serif (Source Serif)</option>
                    <option value="sans">Clean Sans (Inter)</option>
                    <option value="georgia">Classic Georgia</option>
                    <option value="mono">Courier Screenplay</option>
                  </select>
                </div>

                {/* Text Size */}
                <div className="sh-tabular" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    <span>Text Size</span>
                    <span style={{ color: 'var(--text-primary)' }}>{readerPrefs.fontSize}px</span>
                  </div>
                  <input
                    type="range"
                    min={14}
                    max={28}
                    value={readerPrefs.fontSize}
                    onChange={(e) => setReaderPrefs((p) => ({ ...p, fontSize: Number(e.target.value) }))}
                    style={{ width: '100%', marginTop: 6 }}
                  />
                </div>

                {/* Line Spacing */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Line Spacing
                  </span>
                  <div style={{ display: 'flex', gap: 4 }}>
                    {[
                      { label: 'Compact', val: 1.38 },
                      { label: 'Normal', val: 1.6 },
                      { label: 'Airy', val: 1.85 },
                    ].map((opt) => {
                      const act = Math.abs(readerPrefs.lineHeight - opt.val) < 0.08;
                      return (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => setReaderPrefs((p) => ({ ...p, lineHeight: opt.val }))}
                          style={{
                            flex: 1,
                            padding: '6px 6px',
                            borderRadius: 7,
                            border: act ? '1px solid var(--border-strong)' : '1px solid var(--border-hairline)',
                            background: act ? 'var(--bg-lilac)' : 'var(--bg-canvas)',
                            color: act ? 'var(--text-on-lilac)' : 'var(--text-secondary)',
                            fontSize: 12,
                            fontWeight: act ? 650 : 500,
                            cursor: 'pointer',
                          }}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Page Width */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Page Width
                  </span>
                  <div style={{ display: 'flex', gap: 4 }}>
                    {[
                      { label: 'Narrow', val: 680 },
                      { label: 'Editorial', val: 820 },
                      { label: 'Wide', val: 1040 },
                    ].map((opt) => {
                      const act = readerPrefs.maxWidth === opt.val;
                      return (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => setReaderPrefs((p) => ({ ...p, maxWidth: opt.val }))}
                          style={{
                            flex: 1,
                            padding: '6px 6px',
                            borderRadius: 7,
                            border: act ? '1px solid var(--border-strong)' : '1px solid var(--border-hairline)',
                            background: act ? 'var(--bg-lilac)' : 'var(--bg-canvas)',
                            color: act ? 'var(--text-on-lilac)' : 'var(--text-secondary)',
                            fontSize: 12,
                            fontWeight: act ? 650 : 500,
                            cursor: 'pointer',
                          }}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Row 2: Accent Color Palette Swatches + Formatting Overlays + Reset */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 16,
                  paddingTop: 12,
                  borderTop: '1px solid var(--border-hairline)',
                  flexWrap: 'wrap',
                  fontSize: 12.5,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Accent Color:
                  </span>
                  {[
                    { id: 'auto', label: 'DOCX Default', swatch: 'linear-gradient(135deg, #0b5d3b 50%, #a67c2e 50%)' },
                    { id: 'adnan', label: 'Emerald', swatch: '#0b5d3b' },
                    { id: 'wine', label: 'Wine', swatch: '#421d24' },
                    { id: 'history', label: 'Navy', swatch: '#14284b' },
                    { id: 'medicine', label: 'Clinical Teal', swatch: '#0c5a63' },
                    { id: 'future', label: 'Royal Indigo', swatch: '#432874' },
                    { id: 'crime', label: 'Crimson', swatch: '#8b1e1e' },
                    { id: 'violet', label: 'Violet', swatch: '#714cb6' },
                  ].map((sw) => {
                    const act = readerPrefs.accentOverride === sw.id;
                    return (
                      <button
                        key={sw.id}
                        type="button"
                        onClick={() => setReaderPrefs((p) => ({ ...p, accentOverride: sw.id }))}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          padding: '4px 10px',
                          borderRadius: 999,
                          border: act ? '1px solid var(--border-strong)' : '1px solid var(--border-hairline)',
                          background: act ? 'var(--bg-lilac)' : 'var(--bg-canvas)',
                          color: act ? 'var(--text-on-lilac)' : 'var(--text-primary)',
                          fontSize: 12,
                          fontWeight: act ? 650 : 500,
                          cursor: 'pointer',
                        }}
                      >
                        <span
                          style={{
                            width: 10,
                            height: 10,
                            borderRadius: '50%',
                            background: sw.swatch,
                            border: '1px solid rgba(0,0,0,0.18)',
                          }}
                        />
                        <span>{sw.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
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
                    <span>[B-ROLL / SFX] cues</span>
                  </label>

                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={readerPrefs.highlightCitations}
                      onChange={(e) =>
                        setReaderPrefs((p) => ({ ...p, highlightCitations: e.target.checked }))
                      }
                    />
                    <span>Highlight citations</span>
                  </label>

                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={
                        readerPrefs.showMetadataSheet !== undefined
                          ? readerPrefs.showMetadataSheet
                          : isStudio
                      }
                      onChange={(e) =>
                        setReaderPrefs((p) => ({ ...p, showMetadataSheet: e.target.checked }))
                      }
                    />
                    <span>Metadata sheet</span>
                  </label>

                  <button
                    type="button"
                    className="sh-btn-ghost"
                    style={{ fontSize: 12, padding: '4px 8px' }}
                    onClick={() => setReaderPrefs(DEFAULT_READER_PREFS)}
                  >
                    <RotateCcw size={12} /> Reset
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Opt-In Advanced Stats Strip in Simple Mode (when Show Advanced Settings is enabled) */}
          {!isStudio && activeScript && showAdvancedInSimple && (
            <div
              className="sh-tabular"
              style={{
                padding: '9px 24px',
                background: 'var(--bg-lilac-soft)',
                borderBottom: '1px solid var(--border-hairline)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 14,
                flexWrap: 'wrap',
                fontSize: 12.5,
              }}
            >
              <span>
                <strong>{(metrics.spokenWords || 0).toLocaleString()}</strong> pure spoken words •{' '}
                <strong>{metrics.runtime175Min} min</strong> (@175 WPM edited) •{' '}
                <strong>{metrics.runtime150Min} min</strong> (@150 WPM raw)
              </span>
              {!isGuestScoped && (
              <button
                type="button"
                className="sh-link"
                style={{ fontSize: 12.5 }}
                onClick={() => downloadCompendiumDocx(project, activeScript.activeStyle)}
              >
                Export All {scripts.length} Scripts (.DOCX)
              </button>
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
            {canExport && (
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
                {!isGuestScoped && project.compendiumOverview && (
                  <button
                    type="button"
                    className="sh-btn-outline"
                    style={{ justifyContent: 'flex-start' }}
                    onClick={() => setShowCompendiumOverview(true)}
                  >
                    <FileSpreadsheet size={13} /> Master Inventory Table
                  </button>
                )}
                {!isGuestScoped && (
                  <button
                    type="button"
                    className="sh-btn-outline"
                    style={{ justifyContent: 'flex-start' }}
                    onClick={() => downloadCompendiumDocx(project, activeScript.activeStyle)}
                  >
                    <Download size={13} /> Full Bank Compendium (.DOCX)
                  </button>
                )}
                <button
                  type="button"
                  className="sh-btn-outline"
                  style={{ justifyContent: 'flex-start' }}
                  onClick={() => downloadScriptDocx(activeScript, activeScript.activeStyle)}
                >
                  <Download size={13} /> Export This Script (.DOCX)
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
            )}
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
                          if (scripts[rIdx]) selectScript(scripts[rIdx], { scrollTop: true });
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
