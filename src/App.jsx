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
  Users,
  LogOut,
  Lock,
} from 'lucide-react';
import LandingPage from './components/LandingPage';
import ProjectsHub from './components/ProjectsHub';
import ProjectWorkspace from './components/ProjectWorkspace';
import UploadDocxModal from './components/UploadDocxModal';
import OwnerGate from './components/OwnerGate';
import AccessManagerModal from './components/AccessManagerModal';
import GuestShareView from './components/GuestShareView';
import { GlobalSearchModal, NewProjectModal } from './components/SearchAndCreateModals';
import {
  fetchAuthSession,
  fetchProjects,
  fetchProjectDetail,
  fetchDirectGuestScript,
  importSharedScript,
  logoutOwner,
  purgePrivateCache,
} from './api';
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

  const [auth, setAuth] = useState({
    loading: true,
    authenticated: false,
    configured: true,
    storageMode: 'stateless',
  });

  const [view, setView] = useState(() =>
    initialRoute.view === 'shared' ? 'workspace' : initialRoute.view
  );
  const [shareToken, setShareToken] = useState(initialRoute.shareToken || null);
  const [guestHeaderMeta, setGuestHeaderMeta] = useState(null);

  const [projects, setProjects] = useState([]);
  const [activeProject, setActiveProject] = useState(null);
  const [isSharedSnapshot, setIsSharedSnapshot] = useState(initialRoute.view === 'shared');
  const [isDirectGuestView, setIsDirectGuestView] = useState(
    () => initialRoute.view === 'workspace' && Boolean(initialRoute.projectId && initialRoute.scriptKey)
  );
  const [savingShared, setSavingShared] = useState(false);
  const [jumpScriptId, setJumpScriptId] = useState(null);
  const [jumpScriptKey, setJumpScriptKey] = useState(initialRoute.scriptKey || null);
  const [jumpBlockId, setJumpBlockId] = useState(initialRoute.blockId || null);
  const [urlStyleOverride, setUrlStyleOverride] = useState(initialRoute.style || null);
  const [loadingProject, setLoadingProject] = useState(initialRoute.view === 'workspace');
  const [routeError, setRouteError] = useState(null);

  const [uploadTargetProject, setUploadTargetProject] = useState(null);
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [showNewProjectModal, setShowNewProjectModal] = useState(false);
  const [accessManagerTarget, setAccessManagerTarget] = useState(null); // { project, script } | null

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
        if (!auth.authenticated || view === 'guest_share') return;
        e.preventDefault();
        setShowSearchModal((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [auth.authenticated, view]);

  // Check owner session on mount & clean unauthenticated browser caches
  useEffect(() => {
    let active = true;
    fetchAuthSession()
      .then(async (session) => {
        if (!active) return;
        const nextAuth = {
          loading: false,
          authenticated: Boolean(session.authenticated),
          configured: session.configured !== false,
          storageMode: session.storageMode || 'stateless',
        };
        setAuth(nextAuth);
        if (!nextAuth.authenticated) {
          await purgePrivateCache();
        }
      })
      .catch(async () => {
        if (!active) return;
        await purgePrivateCache();
        setAuth({
          loading: false,
          authenticated: false,
          configured: true,
          storageMode: 'stateless',
        });
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!auth.authenticated) {
      setProjects([]);
      return;
    }
    fetchProjects()
      .then((res) => setProjects(res.projects || []))
      .catch((err) => console.error('Failed to load projects:', err));
  }, [auth.authenticated]);

  const applyRouteFromLocation = useCallback(
    async (route) => {
      const seq = ++navSeqRef.current;
      setRouteError(null);

      if (route.view === 'guest_share' && route.shareToken) {
        setIsDirectGuestView(false);
        setView('guest_share');
        setShareToken(route.shareToken);
        setGuestHeaderMeta(null);
        setActiveProject(null);
        setIsSharedSnapshot(false);
        setJumpScriptId(null);
        setJumpScriptKey(route.scriptKey || null);
        setJumpBlockId(route.blockId || null);
        setUrlStyleOverride(route.style || null);
        setLoadingProject(false);
        document.title = 'Shared Script — ScriptHouse';
        return;
      }

      setShareToken(null);
      setGuestHeaderMeta(null);

      if (route.view === 'shared' && route.sharePayload) {
        setIsDirectGuestView(false);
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

      if (route.view === 'landing') {
        setIsDirectGuestView(false);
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
        setIsDirectGuestView(false);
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

      if (route.view === 'workspace' && route.projectId) {
        if (auth.loading) return;
        if (!auth.authenticated) {
          if (!route.scriptKey) {
            setIsDirectGuestView(false);
            setView('workspace');
            setActiveProject(null);
            setLoadingProject(false);
            document.title = 'Private Studio — ScriptHouse';
            return;
          }

          setIsDirectGuestView(true);
          setIsSharedSnapshot(false);
          setLoadingProject(true);
          setRouteError(null);
          setView('workspace');

          try {
            const res = await fetchDirectGuestScript(route.projectId, route.scriptKey);
            if (seq !== navSeqRef.current) return;

            if (res.ok && res.data?.project && res.data.project.scripts?.length === 1) {
              const proj = res.data.project;
              const onlyScript = proj.scripts[0];
              const effectiveProject = route.style
                ? {
                    ...proj,
                    scripts: [{ ...onlyScript, activeStyle: route.style }],
                  }
                : proj;

              setActiveProject(effectiveProject);
              setJumpScriptId(onlyScript.id);
              setJumpBlockId(route.blockId || null);
              setUrlStyleOverride(route.style || null);
              setView('workspace');

              const canonical = buildScriptPath(proj.id, onlyScript, {
                blockId: route.blockId,
                style: route.style,
              });
              navigateTo(canonical, { replace: true });
              document.title = `${onlyScript.title} — ${proj.name} | ScriptHouse`;
            } else {
              setActiveProject(null);
              setJumpScriptId(null);
              setJumpBlockId(null);
              setUrlStyleOverride(null);
              setRouteError({ type: 'direct_script_not_found' });
              setView('workspace');
              document.title = 'Script Unavailable — ScriptHouse';
            }
          } catch {
            if (seq !== navSeqRef.current) return;
            setActiveProject(null);
            setJumpScriptId(null);
            setJumpBlockId(null);
            setUrlStyleOverride(null);
            setRouteError({ type: 'direct_script_not_found' });
            setView('workspace');
            document.title = 'Script Unavailable — ScriptHouse';
          } finally {
            if (seq === navSeqRef.current) {
              setLoadingProject(false);
            }
          }
          return;
        }

        setIsDirectGuestView(false);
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
    },
    [auth.loading, auth.authenticated]
  );

  // Sync URL on mount / auth resolve + Back/Forward (popstate)
  useEffect(() => {
    applyRouteFromLocation(parseLocation());
    const onPopState = () => {
      applyRouteFromLocation(parseLocation());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [applyRouteFromLocation]);

  const handleOwnerAuthenticated = async (sessionData) => {
    await purgePrivateCache();
    setAuth({
      loading: false,
      authenticated: true,
      configured: true,
      storageMode: sessionData.storageMode || 'stateless',
    });
  };

  const handleOwnerSignOut = async () => {
    await logoutOwner();
    setAuth((prev) => ({ ...prev, authenticated: false }));
    setProjects([]);
    setActiveProject(null);
    setIsDirectGuestView(false);
    setAccessManagerTarget(null);
    setUploadTargetProject(null);
    setShowSearchModal(false);
    setShowNewProjectModal(false);
    setView('landing');
    navigateTo(buildLandingPath());
    document.title = DEFAULT_TITLE;
  };

  const goLanding = () => {
    navSeqRef.current += 1;
    setRouteError(null);
    setShareToken(null);
    setIsDirectGuestView(false);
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
    if (!auth.authenticated) return;
    navSeqRef.current += 1;
    setRouteError(null);
    setShareToken(null);
    setIsDirectGuestView(false);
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
    if (!auth.authenticated) return;
    const seq = ++navSeqRef.current;
    setLoadingProject(true);
    setRouteError(null);
    setShareToken(null);
    setIsDirectGuestView(false);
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
    if (!auth.authenticated) return;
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
    } else if (!isSharedSnapshot && auth.authenticated) {
      fetchProjects().then((r) => setProjects(r.projects || []));
    }
  };

  const handleSaveSharedSnapshotToStudio = async () => {
    if (!isSharedSnapshot || !activeProject?.scripts?.[0] || !auth.authenticated) return;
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

  const isGuestMode = view === 'guest_share' || isSharedSnapshot || isDirectGuestView;
  const showLockedGate = !isGuestMode && !auth.loading && !auth.authenticated;

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Clean Sticky Navigation Header — Flush at y = 0, Zero Above-Header Banners */}
      <header className={`sh-navbar ${scrolled || view === 'workspace' || view === 'guest_share' ? 'scrolled' : ''}`}>
        <div
          className="sh-container sh-navbar-inner"
          style={{
            height: '100%',
            maxWidth: view === 'workspace' || view === 'guest_share' ? '100%' : 1200,
            padding: view === 'workspace' || view === 'guest_share' ? '0 16px' : '0 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          {/* Left: Brand Logo & Owner-Only Breadcrumb */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: 1 }}>
            <button
              type="button"
              onClick={auth.authenticated && !isGuestMode ? goLanding : undefined}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                background: 'none',
                border: 'none',
                padding: 0,
                color: 'var(--text-primary)',
                cursor: auth.authenticated && !isGuestMode ? 'pointer' : 'default',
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

            {view === 'guest_share' && guestHeaderMeta?.projectName && (
              <div
                className="hide-mobile"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 13.5,
                  color: 'var(--text-secondary)',
                  minWidth: 0,
                }}
              >
                <span>/</span>
                <strong style={{ color: 'var(--text-primary)' }}>
                  {guestHeaderMeta.projectName}
                </strong>
              </div>
            )}

            {isDirectGuestView && view !== 'guest_share' && activeProject && (
              <div
                className="hide-mobile"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 13.5,
                  color: 'var(--text-secondary)',
                  minWidth: 0,
                }}
              >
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

            {auth.authenticated && !isGuestMode && view === 'workspace' && activeProject && (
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

          {/* Center Nav (Owner Authenticated Only) */}
          {auth.authenticated && !isGuestMode && view !== 'workspace' && (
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
            </nav>
          )}

          {/* Right Controls */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            {auth.authenticated && !isGuestMode && view !== 'landing' && (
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
              title={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
              style={{ padding: '0 10px', gap: 6 }}
            >
              {theme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
              <span className="hide-mobile" style={{ fontSize: 12.5 }}>{theme === 'light' ? 'Dark' : 'Light'}</span>
            </button>

            {auth.authenticated && isGuestMode && (
              <button type="button" className="sh-btn-lilac" onClick={goProjects} style={{ padding: '0 12px' }}>
                <FolderOpen size={14} />
                <span>Owner Studio</span>
              </button>
            )}

            {auth.authenticated && !isGuestMode && (
              <button
                type="button"
                className="sh-btn-outline"
                onClick={() => setAccessManagerTarget({ project: activeProject, script: null })}
                title="Manage viewer share links and people permissions"
                style={{ padding: '0 10px', gap: 6 }}
              >
                <Users size={14} />
                <span className="hide-mobile">Manage Access</span>
              </button>
            )}

            {auth.authenticated && !isGuestMode && view === 'landing' && (
              <button type="button" className="sh-btn-lilac" onClick={goProjects} style={{ padding: '0 13px' }}>
                <FolderOpen size={14} />
                <span>Projects</span>
              </button>
            )}

            {auth.authenticated && !isGuestMode && view === 'projects' && (
              <button type="button" className="sh-btn-lilac" onClick={() => setShowNewProjectModal(true)} style={{ padding: '0 13px' }}>
                <Plus size={14} />
                <span>New Bank</span>
              </button>
            )}

            {auth.authenticated && !isGuestMode && view === 'workspace' && activeProject && !routeError && (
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

            {auth.authenticated && !isGuestMode && (
              <button
                type="button"
                className="sh-btn-ghost"
                onClick={handleOwnerSignOut}
                title="Sign out and lock studio"
                style={{ padding: '6px 9px', color: 'var(--text-secondary)' }}
              >
                <LogOut size={14} />
                <span className="hide-mobile" style={{ fontSize: 12.5 }}>Lock</span>
              </button>
            )}

            {view === 'workspace' && isSharedSnapshot && auth.authenticated && (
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

      {/* Main View Router */}
      <div style={{ flex: 1 }}>
        {view === 'guest_share' && shareToken ? (
          <GuestShareView
            shareToken={shareToken}
            initialScriptKey={jumpScriptKey}
            initialBlockId={jumpBlockId}
            initialStyleOverride={urlStyleOverride}
            onMetaChange={(meta) => {
              setGuestHeaderMeta(meta);
              if (meta?.projectName) {
                document.title = `${meta.projectName} — Shared Script | ScriptHouse`;
              }
            }}
          />
        ) : auth.loading && !isSharedSnapshot ? (
          <div style={{ padding: 80, textAlign: 'center', color: 'var(--text-secondary)' }}>
            Checking studio access...
          </div>
        ) : showLockedGate ? (
          <OwnerGate
            configured={auth.configured}
            onAuthenticated={handleOwnerAuthenticated}
          />
        ) : loadingProject ? (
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
                {routeError.type === 'direct_script_not_found'
                  ? 'Script Link Unavailable'
                  : routeError.type === 'script_not_found'
                    ? 'Script Link Not Found'
                    : 'Script Bank Not Found'}
              </h1>
              <p style={{ margin: 0, fontSize: 14.5, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                {routeError.type === 'direct_script_not_found'
                  ? 'This script link could not be found. Check that you have the full URL from the studio owner.'
                  : routeError.type === 'script_not_found'
                    ? `We couldn't find "${routeError.scriptKey}" inside ${routeError.project.name}.`
                    : `We couldn't find a script bank matching "${routeError.projectId}".`}
              </p>
              {routeError.type !== 'direct_script_not_found' && (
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
              )}
            </div>
          </div>
        ) : view === 'workspace' && activeProject ? (
          <ProjectWorkspace
            project={activeProject}
            initialScriptId={jumpScriptId}
            initialBlockId={jumpBlockId}
            initialStyleOverride={urlStyleOverride}
            isSharedSnapshot={isSharedSnapshot || isDirectGuestView}
            isGuestScoped={isSharedSnapshot || isDirectGuestView}
            onOpenAccessManager={
              isSharedSnapshot || isDirectGuestView
                ? null
                : (proj, scr) => setAccessManagerTarget({ project: proj, script: scr })
            }
            onActiveScriptChange={isDirectGuestView ? undefined : handleActiveScriptChange}
            onBackToProjects={isDirectGuestView ? undefined : goProjects}
            onOpenUploadModal={
              isDirectGuestView ? undefined : () => setUploadTargetProject(activeProject)
            }
            onProjectMutated={handleProjectMutated}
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

      {/* Owner Modals */}
      {auth.authenticated && uploadTargetProject && (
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

      {auth.authenticated && showSearchModal && (
        <GlobalSearchModal
          onSelectMatch={(projId, scrId, blkId) => openProject(projId, scrId, blkId)}
          onClose={() => setShowSearchModal(false)}
        />
      )}

      {auth.authenticated && showNewProjectModal && (
        <NewProjectModal
          onCreated={(newProj, newSummary) => {
            setProjects((prev) => [...prev, newSummary]);
            setActiveProject(newProj);
            setIsDirectGuestView(false);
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

      {auth.authenticated && accessManagerTarget && (
        <AccessManagerModal
          initialProject={accessManagerTarget.project}
          initialScript={accessManagerTarget.script}
          onClose={() => setAccessManagerTarget(null)}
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
