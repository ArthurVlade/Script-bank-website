import React, { useEffect, useState } from 'react';
import {
  Sun,
  Moon,
  Search,
  Upload,
  Plus,
  BookOpen,
  FolderOpen,
} from 'lucide-react';
import LandingPage from './components/LandingPage';
import ProjectsHub from './components/ProjectsHub';
import ProjectWorkspace from './components/ProjectWorkspace';
import UploadDocxModal from './components/UploadDocxModal';
import { GlobalSearchModal, NewProjectModal } from './components/SearchAndCreateModals';
import { fetchProjects, fetchProjectDetail } from './api';

export default function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem('scripthouse-theme') || 'light');
  const [scrolled, setScrolled] = useState(false);

  // Clean 3-view navigation: 'landing' | 'projects' | 'workspace'
  const [view, setView] = useState('landing');
  const [projects, setProjects] = useState([]);
  const [activeProject, setActiveProject] = useState(null);
  const [jumpScriptId, setJumpScriptId] = useState(null);
  const [jumpBlockId, setJumpBlockId] = useState(null);
  const [loadingProject, setLoadingProject] = useState(false);

  const [uploadTargetProject, setUploadTargetProject] = useState(null);
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [showNewProjectModal, setShowNewProjectModal] = useState(false);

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

  const goLanding = () => {
    setView('landing');
    setActiveProject(null);
    setJumpScriptId(null);
    setJumpBlockId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goProjects = () => {
    setView('projects');
    setActiveProject(null);
    setJumpScriptId(null);
    setJumpBlockId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openProject = async (projectId, scriptId = null, blockId = null) => {
    setLoadingProject(true);
    try {
      const res = await fetchProjectDetail(projectId);
      setActiveProject(res.project);
      setJumpScriptId(scriptId);
      setJumpBlockId(blockId);
      setView('workspace');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setLoadingProject(false);
    }
  };

  const openUploadForProject = async (projectId) => {
    if (activeProject && activeProject.id === projectId) {
      setUploadTargetProject(activeProject);
      return;
    }
    const res = await fetchProjectDetail(projectId);
    setActiveProject(res.project);
    setView('workspace');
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
    } else {
      fetchProjects().then((r) => setProjects(r.projects || []));
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Clean Sticky Navigation Header — Zero Top Banner, Zero Private Catalog Leaks */}
      <header className={`sh-navbar ${scrolled || view === 'workspace' ? 'scrolled' : ''}`}>
        <div
          className="sh-container"
          style={{
            height: '100%',
            maxWidth: view === 'workspace' ? '100%' : 1200,
            padding: view === 'workspace' ? '0 20px' : '0 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
          }}
        >
          {/* Left: Brand Logo & Clean Breadcrumb */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <button
              type="button"
              onClick={goLanding}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 9,
                background: 'none',
                border: 'none',
                padding: 0,
                color: 'var(--text-primary)',
                cursor: 'pointer',
                fontFamily: 'inherit',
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
              <span style={{ fontSize: 17, fontWeight: 650, letterSpacing: '-0.02em' }}>
                ScriptHouse
              </span>
            </button>

            {view === 'workspace' && activeProject && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: 14,
                  color: 'var(--text-secondary)',
                  minWidth: 0,
                }}
              >
                <span>/</span>
                <button
                  type="button"
                  onClick={goProjects}
                  className="sh-btn-ghost"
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
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {view !== 'landing' && (
              <button
                type="button"
                className="sh-btn-ghost"
                onClick={() => setShowSearchModal(true)}
                title="Search across all scripts (Ctrl+K)"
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
              style={{ padding: '0 11px', gap: 6 }}
            >
              {theme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
              <span style={{ fontSize: 12.5 }}>{theme === 'light' ? 'Dark' : 'Light'}</span>
            </button>

            {view === 'landing' && (
              <button type="button" className="sh-btn-lilac" onClick={goProjects}>
                <FolderOpen size={14} />
                <span>Open Projects</span>
              </button>
            )}

            {view === 'projects' && (
              <button type="button" className="sh-btn-lilac" onClick={() => setShowNewProjectModal(true)}>
                <Plus size={14} />
                <span>New Bank</span>
              </button>
            )}

            {view === 'workspace' && activeProject && (
              <button
                type="button"
                className="sh-btn-lilac"
                onClick={() => setUploadTargetProject(activeProject)}
              >
                <Upload size={14} />
                <span>Upload .DOCX</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main View Router */}
      <div style={{ flex: 1 }}>
        {loadingProject ? (
          <div style={{ padding: 80, textAlign: 'center', color: 'var(--text-secondary)' }}>
            Opening script bank...
          </div>
        ) : view === 'workspace' && activeProject ? (
          <ProjectWorkspace
            project={activeProject}
            initialScriptId={jumpScriptId}
            initialBlockId={jumpBlockId}
            onBackToProjects={goProjects}
            onOpenUploadModal={() => setUploadTargetProject(activeProject)}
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

      {/* Modals */}
      {uploadTargetProject && (
        <UploadDocxModal
          project={uploadTargetProject}
          onUploaded={(updatedProj, updatedSummary, report) => {
            handleProjectMutated(updatedProj, updatedSummary);
            setUploadTargetProject(updatedProj);
            if (report?.createdTabs?.length > 0) {
              setJumpScriptId(report.createdTabs[0].id);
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
            setView('workspace');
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
