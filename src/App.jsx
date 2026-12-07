import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Sun,
  Moon,
  Search,
  Upload,
  Plus,
  BookOpen,
  FolderOpen,
  AlertTriangle,
  BookmarkPlus,
  Link2,
} from 'lucide-react';
import LandingPage from './components/LandingPage';
import ProjectsHub from './components/ProjectsHub';
import ProjectWorkspace from './components/ProjectWorkspace';
import UploadDocxModal from './components/UploadDocxModal';
import { GlobalSearchModal, NewProjectModal } from './components/SearchAndCreateModals';
import { fetchProjects, fetchProjectDetail, importSharedScript } from './api';
import {
  buildLandingPath,
  buildProjectsPath,
  buildScriptPath,
  navigateTo,
  parseLocation,
  resolveScriptInProject,
} from './lib/router';

const DEFAULT_TITLE = 'ScriptHouse — Documentary Script Bank & Editorial Studio';

export default function App() {
  const initialRouteRef = useRef(null);
  if (!initialRouteRef.current) {
    initialRouteRef.current = parseLocation();
  }
  const initialRoute = initialRouteRef.current;

  const [theme, setTheme] = useState(() => localStorage.getItem('scripthouse-theme') || 'light');
  const [scrolled, setScrolled] = useState(false);

  // Clean 3-view navigation synced bidirectionally with browser URL
  const [view, setView] = useState(() =>
    initialRoute.view === 'shared' ? 'workspace' : initialRoute.view
  );
  const [projects, setProjects] = useState([]);
  const [activeProject, setActiveProject] = useState(null);
  const [isSharedSnapshot, setIsSharedSnapshot] = useState(initialRoute.view === 'shared');
  const [savingShared, setSavingShared] = useState(false);
  const [jumpScriptId, setJumpScriptId] = useState(null);
  const [jumpBlockId, setJumpBlockId] = useState(initialRoute.blockId || null);
  const [urlStyleOverride, setUrlStyleOverride] = useState(initialRoute.style || null);
  const [loadingProject, setLoadingProject] = useState(initialRoute.view === 'workspace');
  const [routeError, setRouteError] = useState(null);

  const [uploadTargetProject, setUploadTargetProject] = useState(null);
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [showNewProjectModal, setShowNewProjectModal] = useState(false);

  const navSeqRef = useRef(0);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('scripthouse-theme', theme);
  }, [theme]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowSearchModal((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    fetchProjects()
      .then((res) => setProjects(res.projects || []))
      .catch((err) => console.error('Failed to load projects:', err));
  }, []);

  const applyRouteFromLocation = useCallback(async (route) => {
    const seq = ++navSeqRef.current;
    setRouteError(null);

    if (route.view === 'landing') {
      setView('landing');
      setActiveProject(null);
      setIsSharedSnapshot(false);
      setJumpScriptId(null);
      setJumpBlockId(null);
      setUrlStyleOverride(null);
      setLoadingProject(false);
      document.title = DEFAULT_TITLE;
      return;
    }

    if (route.view === 'projects') {
      setView('projects');
      setActiveProject(null);
      setIsSharedSnapshot(false);
      setJumpScriptId(null);
      setJumpBlockId(null);
      setUrlStyleOverride(null);
      setLoadingProject(false);
      document.title = 'Projects — ScriptHouse';
      return;
    }

    if (route.view === 'shared' && route.sharePayload) {
      const { project: sharedProj, script: sharedScr } = route.sharePayload;
      const effectiveScript = route.style
        ? { ...sharedScr, activeStyle: route.style }
        : sharedScr;
      const syntheticProject = {
        ...sharedProj,
        scripts: [effectiveScript],
      };
      setActiveProject(syntheticProject);
      setIsSharedSnapshot(true);
      setJumpScriptId(effectiveScript.id);
      setJumpBlockId(route.blockId || null);
      setUrlStyleOverride(route.style || null);
      setView('workspace');
      setLoadingProject(false);
      document.title = `${effectiveScript.title} — ${syntheticProject.name} | ScriptHouse`;
      return;
    }

    if (route.view === 'workspace' && route.projectId) {
      setLoadingProject(true);
      setIsSharedSnapshot(false);
      try {
        const res = await fetchProjectDetail(route.projectId);
        if (seq !== navSeqRef.current) return;

        const proj = res.project;
        const matched = resolveScriptInProject(proj, route.scriptKey);

        if (route.scriptKey && !matched) {
          setActiveProject(proj);
          setJumpScriptId(null);
          setJumpBlockId(null);
          setUrlStyleOverride(null);
          setRouteError({
            type: 'script_not_found',
            project: proj,
            scriptKey: route.scriptKey,
          });
          setView('workspace');
          document.title = `Script Not Found — ${proj.name} | ScriptHouse`;
          return;
        }

        const effectiveProject =
          matched && route.style
            ? {
                ...proj,
                scripts: (proj.scripts || []).map((s) =>
                  s.id === matched.id ? { ...s, activeStyle: route.style } : s
                ),
              }
            : proj;

        setActiveProject(effectiveProject);
        setJumpScriptId(matched?.id || null);
        setJumpBlockId(route.blockId || null);
        setUrlStyleOverride(route.style || null);
        setView('workspace');

        if (matched) {
          const canonical = buildScriptPath(proj.id, matched, {
            blockId: route.blockId,
            style: route.style,
          });
          navigateTo(canonical, { replace: true });
          document.title = `${matched.title} — ${proj.name} | ScriptHouse`;
        } else {
          navigateTo(buildScriptPath(proj.id, null), { replace: true });
          document.title = `${proj.name} | ScriptHouse`;
        }
      } catch {
        if (seq !== navSeqRef.current) return;
        setActiveProject(null);
        setJumpScriptId(null);
        setJumpBlockId(null);
        setUrlStyleOverride(null);
        setRouteError({
          type: 'project_not_found',
          projectId: route.projectId,
        });
        setView('workspace');
        document.title = 'Script Bank Not Found — ScriptHouse';
      } finally {
        if (seq === navSeqRef.current) {
          setLoadingProject(false);
        }
      }
    }
  }, []);

  // Sync initial URL on mount + browser Back/Forward (popstate)
  useEffect(() => {
    applyRouteFromLocation(initialRouteRef.current);
    const onPopState = () => {
      applyRouteFromLocation(parseLocation());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [applyRouteFromLocation]);

  const goLanding = () => {
    navSeqRef.current += 1;
    setRouteError(null);
    setView('landing');
    setActiveProject(null);
    setIsSharedSnapshot(false);
    setJumpScriptId(null);
    setJumpBlockId(null);
    setUrlStyleOverride(null);
    navigateTo(buildLandingPath());
    document.title = DEFAULT_TITLE;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goProjects = () => {
    navSeqRef.current += 1;
    setRouteError(null);
    setView('projects');
    setActiveProject(null);
    setIsSharedSnapshot(false);
    setJumpScriptId(null);
    setJumpBlockId(null);
    setUrlStyleOverride(null);
    navigateTo(buildProjectsPath());
    document.title = 'Projects — ScriptHouse';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openProject = async (projectId, scriptIdOrKey = null, blockId = null) => {
    const seq = ++navSeqRef.current;
    setLoadingProject(true);
    setRouteError(null);
    setIsSharedSnapshot(false);
    setUrlStyleOverride(null);
    try {
      const res = await fetchProjectDetail(projectId);
      if (seq !== navSeqRef.current) return;

      const proj = res.project;
      const targetScript = resolveScriptInProject(proj, scriptIdOrKey) || proj.scripts?.[0] || null;
      setActiveProject(proj);
      setJumpScriptId(targetScript?.id || null);
      setJumpBlockId(blockId);
      setView('workspace');

      const targetPath = buildScriptPath(proj.id, targetScript, { blockId });
      navigateTo(targetPath);
      document.title = targetScript
        ? `${targetScript.title} — ${proj.name} | ScriptHouse`
        : `${proj.name} | ScriptHouse`;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      if (seq !== navSeqRef.current) return;
      setRouteError({ type: 'project_not_found', projectId });
      setView('workspace');
    } finally {
      if (seq === navSeqRef.current) {
        setLoadingProject(false);
      }
    }
  };

  const handleActiveScriptChange = useCallback(
    (script, { replace = false, style = null } = {}) => {
      if (!activeProject || !script || isSharedSnapshot) return;
      setJumpScriptId(script.id);
      setJumpBlockId(null);
      if (style !== undefined) setUrlStyleOverride(style);
      const nextPath = buildScriptPath(activeProject.id, script, {
        style: style && style !== 'original' ? style : null,
      });
      navigateTo(nextPath, { replace });
      document.title = `${script.title} — ${activeProject.name} | ScriptHouse`;
    },
    [activeProject, isSharedSnapshot]
  );

  const openUploadForProject = async (projectId) => {
    if (activeProject && !isSharedSnapshot && activeProject.id === projectId) {
      setUploadTargetProject(activeProject);
      return;
    }
    await openProject(projectId);
    const res = await fetchProjectDetail(projectId);
    setUploadTargetProject(res.project);
  };

  const handleProjectMutated = (updatedProject, updatedSummary) => {
    setActiveProject(updatedProject);
    if (updatedSummary) {
      setProjects((prev) => {
        const exists = prev.some((p) => p.id === updatedSummary.id);
        return exists
          ? prev.map((p) => (p.id === updatedSummary.id ? updatedSummary : p))
          : [...prev, updatedSummary];
      });
    } else if (!isSharedSnapshot) {
      fetchProjects().then((r) => setProjects(r.projects || []));
    }
  };

  const handleSaveSharedSnapshotToStudio = async () => {
    if (!isSharedSnapshot || !activeProject?.scripts?.[0]) return;
    setSavingShared(true);
    try {
      const res = await importSharedScript(activeProject, activeProject.scripts[0]);
      const savedScript =
        res.project.scripts.find((s) => s.id === res.scriptId) || res.project.scripts[0];
      setIsSharedSnapshot(false);
      handleProjectMutated(res.project, res.summary);
      setJumpScriptId(savedScript?.id || null);
      if (savedScript) {
        navigateTo(buildScriptPath(res.project.id, savedScript), { replace: true });
        document.title = `${savedScript.title} — ${res.project.name} | ScriptHouse`;
      }
    } finally {
      setSavingShared(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Clean Sticky Navigation Header — Zero Top Banner, Zero Private Catalog Leaks */}
      <header className={`sh-navbar ${scrolled || view === 'workspace' ? 'scrolled' : ''}`}>
        <div
          className="sh-container sh-navbar-inner"
          style={{
            height: '100%',
            maxWidth: view === 'workspace' ? '100%' : 1200,
            padding: view === 'workspace' ? '0 16px' : '0 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          {/* Left: Brand Logo & Clean Breadcrumb */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: 1 }}>
            <button
              type="button"
              onClick={goLanding}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                background: 'none',
                border: 'none',
                padding: 0,
                color: 'var(--text-primary)',
                cursor: 'pointer',
                fontFamily: 'inherit',
                flexShrink: 0,
              }}
            >
              <span
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 8,
                  background: 'var(--bg-wine)',
                  color: '#ffffff',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <BookOpen size={15} />
              </span>
              <span className="sh-brand-wordmark" style={{ fontSize: 17, fontWeight: 650, letterSpacing: '-0.02em' }}>
                ScriptHouse
              </span>
            </button>

            {view === 'workspace' && activeProject && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 13.5,
                  color: 'var(--text-secondary)',
                  minWidth: 0,
                }}
              >
                <span className="hide-mobile">/</span>
                <button
                  type="button"
                  onClick={goProjects}
                  className="sh-btn-ghost hide-mobile"
                  style={{ padding: '4px 8px', fontSize: 13.5, color: 'var(--text-secondary)' }}
                >
                  Projects
                </button>
                <span>/</span>
                <strong
                  style={{
                    color: 'var(--text-primary)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {activeProject.name}
                </strong>
              </div>
            )}
          </div>

          {/* Center: Clean Product Nav (Never exposes user script bank names on homepage) */}
          {view !== 'workspace' && (
            <nav style={{ display: 'flex', alignItems: 'center', gap: 8 }} className="sh-nav-center">
              <button
                type="button"
                className="sh-btn-ghost"
                onClick={goLanding}
                style={{
                  fontWeight: view === 'landing' ? 600 : 460,
                  background: view === 'landing' ? 'var(--bg-lilac-soft)' : undefined,
                }}
              >
                Overview
              </button>
              <button
                type="button"
                className="sh-btn-ghost"
                onClick={goProjects}
                style={{
                  fontWeight: view === 'projects' ? 600 : 460,
                  background: view === 'projects' ? 'var(--bg-lilac-soft)' : undefined,
                }}
              >
                Projects
              </button>
              {view === 'landing' && (
                <a
                  href="#how-it-works"
                  className="sh-btn-ghost"
                  style={{ textDecoration: 'none' }}
                >
                  How It Works
                </a>
              )}
            </nav>
          )}

          {/* Right: Quiet Utilities + Single Clear Primary Action */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            {view !== 'landing' && (
              <button
                type="button"
                className="sh-btn-ghost"
                onClick={() => setShowSearchModal(true)}
                title="Search across all scripts (Ctrl+K)"
                style={{ padding: '6px 9px' }}
              >
                <Search size={15} />
                <span className="hide-mobile">Search</span>
              </button>
            )}

            <button
              type="button"
              className="sh-btn-outline"
              onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              aria-label="Toggle Dark and Light Mode"
              title={
                theme === 'light'
                  ? 'Switch to Dark Mode'
                  : 'Switch to Light Mode'
              }
              style={{ padding: '0 10px', gap: 6 }}
            >
              {theme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
              <span className="hide-mobile" style={{ fontSize: 12.5 }}>{theme === 'light' ? 'Dark' : 'Light'}</span>
            </button>

            {view === 'landing' && (
              <button type="button" className="sh-btn-lilac" onClick={goProjects} style={{ padding: '0 13px' }}>
                <FolderOpen size={14} />
                <span>Projects</span>
              </button>
            )}

            {view === 'projects' && (
              <button type="button" className="sh-btn-lilac" onClick={() => setShowNewProjectModal(true)} style={{ padding: '0 13px' }}>
                <Plus size={14} />
                <span>New Bank</span>
              </button>
            )}

            {view === 'workspace' && activeProject && !isSharedSnapshot && !routeError && (
              <button
                type="button"
                className="sh-btn-lilac"
                onClick={() => setUploadTargetProject(activeProject)}
                style={{ padding: '0 11px', gap: 6 }}
              >
                <Upload size={14} />
                <span className="hide-mobile">Upload .DOCX</span>
              </button>
            )}

            {view === 'workspace' && isSharedSnapshot && (
              <button
                type="button"
                className="sh-btn-lilac"
                disabled={savingShared}
                onClick={handleSaveSharedSnapshotToStudio}
              >
                <BookmarkPlus size={14} />
                <span>{savingShared ? 'Saving...' : 'Save to Studio'}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Quiet Client-Link Banner when opening a self-contained #share= snapshot */}
      {view === 'workspace' && isSharedSnapshot && activeProject && (
        <div
          style={{
            background: 'var(--bg-lilac-soft)',
            borderBottom: '1px solid var(--border-hairline)',
            padding: '9px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
            fontSize: 13,
            color: 'var(--text-primary)',
          }}
        >
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Link2 size={14} style={{ color: 'var(--text-link)' }} />
            <span>
              <strong>Direct Client Script Link</strong> — You can read, switch formats, run the teleprompter, or export <code>.docx</code> immediately.
            </span>
          </div>
          <button
            type="button"
            className="sh-btn-outline"
            style={{ height: 30, fontSize: 12.5, padding: '0 10px' }}
            disabled={savingShared}
            onClick={handleSaveSharedSnapshotToStudio}
          >
            <BookmarkPlus size={13} />
            <span>{savingShared ? 'Saving...' : 'Save Copy to My Studio'}</span>
          </button>
        </div>
      )}

      {/* Main View Router */}
      <div style={{ flex: 1 }}>
        {loadingProject ? (
          <div style={{ padding: 80, textAlign: 'center', color: 'var(--text-secondary)' }}>
            Opening script...
          </div>
        ) : routeError ? (
          <div style={{ padding: '72px 24px', maxWidth: 560, margin: '0 auto', textAlign: 'center' }}>
            <div
              className="sh-card"
              style={{ padding: 32, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}
            >
              <AlertTriangle size={28} style={{ color: 'var(--bg-wine)' }} />
              <h1 className="sh-heading-sm" style={{ fontSize: 22, margin: 0 }}>
                {routeError.type === 'script_not_found'
                  ? 'Script Link Not Found'
                  : 'Script Bank Not Found'}
              </h1>
              <p style={{ margin: 0, fontSize: 14.5, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                {routeError.type === 'script_not_found'
                  ? `We couldn't find "${routeError.scriptKey}" inside ${routeError.project.name}. If it was uploaded only on another device, ask the sender to use the "Copy Link" button inside the script toolbar.`
                  : `We couldn't find a script bank matching "${routeError.projectId}". If this bank was created locally in another browser, ask the sender to share the script using the "Copy Link" button.`}
              </p>
              <div style={{ display: 'flex', gap: 10, marginTop: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                {routeError.type === 'script_not_found' && routeError.project?.scripts?.[0] && (
                  <button
                    type="button"
                    className="sh-btn-wine"
                    onClick={() => openProject(routeError.project.id, routeError.project.scripts[0].id)}
                  >
                    Open First Script in {routeError.project.name}
                  </button>
                )}
                <button type="button" className="sh-btn-outline" onClick={goProjects}>
                  <FolderOpen size={14} />
                  <span>Browse All Projects</span>
                </button>
              </div>
            </div>
          </div>
        ) : view === 'workspace' && activeProject ? (
          <ProjectWorkspace
            project={activeProject}
            initialScriptId={jumpScriptId}
            initialBlockId={jumpBlockId}
            initialStyleOverride={urlStyleOverride}
            isSharedSnapshot={isSharedSnapshot}
            onActiveScriptChange={handleActiveScriptChange}
            onBackToProjects={goProjects}
            onOpenUploadModal={() => setUploadTargetProject(activeProject)}
            onProjectMutated={handleProjectMutated}
            onSaveSharedSnapshot={handleSaveSharedSnapshotToStudio}
          />
        ) : view === 'projects' ? (
          <ProjectsHub
            projects={projects}
            onSelectProject={(id) => openProject(id)}
            onUploadToProject={(id) => openUploadForProject(id)}
            onOpenNewProjectModal={() => setShowNewProjectModal(true)}
            onOpenSearch={() => setShowSearchModal(true)}
          />
        ) : (
          <LandingPage
            theme={theme}
            onOpenProjects={goProjects}
            onOpenNewProjectModal={() => setShowNewProjectModal(true)}
          />
        )}
      </div>

      {/* Modals */}
      {uploadTargetProject && (
        <UploadDocxModal
          project={uploadTargetProject}
          onUploaded={(updatedProj, updatedSummary, report) => {
            handleProjectMutated(updatedProj, updatedSummary);
            setUploadTargetProject(updatedProj);
            const firstNewId = report?.createdTabs?.[0]?.id || report?.updatedTabs?.[0]?.id;
            if (firstNewId) {
              const targetSc = (updatedProj.scripts || []).find((s) => s.id === firstNewId);
              setJumpScriptId(firstNewId);
              if (targetSc) {
                navigateTo(buildScriptPath(updatedProj.id, targetSc));
                document.title = `${targetSc.title} — ${updatedProj.name} | ScriptHouse`;
              }
            }
          }}
          onClose={() => setUploadTargetProject(null)}
        />
      )}

      {showSearchModal && (
        <GlobalSearchModal
          onSelectMatch={(projId, scrId, blkId) => openProject(projId, scrId, blkId)}
          onClose={() => setShowSearchModal(false)}
        />
      )}

      {showNewProjectModal && (
        <NewProjectModal
          onCreated={(newProj, newSummary) => {
            setProjects((prev) => [...prev, newSummary]);
            setActiveProject(newProj);
            setIsSharedSnapshot(false);
            setRouteError(null);
            setJumpScriptId(null);
            setView('workspace');
            navigateTo(buildScriptPath(newProj.id, null));
            document.title = `${newProj.name} | ScriptHouse`;
            setUploadTargetProject(newProj);
          }}
          onClose={() => setShowNewProjectModal(false)}
        />
      )}

      <style>{`
        @media (max-width: 860px) {
          .sh-nav-center, .hide-mobile {
            display: none !important;
          }
        }
      `}</style>
    </div>
  );
}
