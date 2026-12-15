import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.join(process.cwd(), 'server-data');

let indexCache = null;
const projectCache = new Map();

export function getProjectsIndex() {
  if (indexCache) return indexCache;
  const raw = fs.readFileSync(path.join(DATA_DIR, 'index.json'), 'utf8');
  const parsed = JSON.parse(raw);
  indexCache = Array.isArray(parsed) ? parsed : [];
  return indexCache;
}

export function getProjectById(projectId) {
  if (!projectId || typeof projectId !== 'string') return null;
  const idx = getProjectsIndex();
  const valid = idx.some((p) => p.id === projectId);
  if (!valid) return null;
  if (projectCache.has(projectId)) {
    return projectCache.get(projectId);
  }
  const filePath = path.join(DATA_DIR, `${projectId}.json`);
  if (!fs.existsSync(filePath)) return null;
  const raw = fs.readFileSync(filePath, 'utf8');
  const parsed = JSON.parse(raw);
  projectCache.set(projectId, parsed);
  return parsed;
}

export function getProjectsCatalog() {
  const idx = getProjectsIndex();
  return idx.map((summary) => {
    const full = getProjectById(summary.id);
    const scripts = (full?.scripts || []).map((s, i) => ({
      id: s.id,
      slug: s.slug || s.id,
      num: s.num || i + 1,
      title: s.title || `Script ${i + 1}`,
      series: s.series || summary.name,
    }));
    return {
      id: summary.id,
      name: summary.name,
      badge: summary.badge,
      accentTheme: summary.accentTheme,
      scriptCount: scripts.length,
      scripts,
    };
  });
}

function summarizeFilteredProject(proj, scripts) {
  const totalSpokenWords = scripts.reduce(
    (acc, s) => acc + (s.metrics?.spokenWords || 0),
    0
  );
  const totalRuntime175Min =
    Math.round(
      scripts.reduce((acc, s) => acc + (s.metrics?.runtime175Min || 0), 0) * 10
    ) / 10;
  const totalRuntime150Min =
    Math.round(
      scripts.reduce((acc, s) => acc + (s.metrics?.runtime150Min || 0), 0) * 10
    ) / 10;
  const seriesSet = new Set(
    scripts.map((s) => (s.series || proj.name || 'Scripts').trim().toLowerCase())
  );

  return {
    id: proj.id,
    name: proj.name,
    subtitle: proj.subtitle || '',
    description: proj.description || '',
    badge: proj.badge || 'Shared Script',
    accentTheme: proj.accentTheme || 'history',
    masterDocxName: '',
    scriptCount: scripts.length,
    seriesCount: seriesSet.size,
    totalSpokenWords,
    totalRuntime175Min,
    totalRuntime150Min,
    avgVidiqScore: null,
    totalBackups: scripts.length,
    updatedAt: proj.updatedAt || null,
    previewTitles: scripts.slice(0, 4).map((s) => s.title || ''),
  };
}

function normalizeGrants(pass) {
  if (Array.isArray(pass.grants) && pass.grants.length > 0) {
    return pass.grants
      .filter((g) => g && typeof g.projectId === 'string')
      .map((g) => ({
        projectId: g.projectId,
        scriptIds: Array.isArray(g.scriptIds) ? g.scriptIds.map(String) : [],
      }));
  }
  if (pass.projectId) {
    return [
      {
        projectId: String(pass.projectId),
        scriptIds: Array.isArray(pass.scriptIds) ? pass.scriptIds.map(String) : [],
      },
    ];
  }
  return [];
}

/**
 * Strictly slices server data to ONLY the project(s) and script(s) explicitly
 * authorized by a share pass. Ungranted script titles, blocks, and sibling banks
 * never appear anywhere in the returned payload.
 */
export function filterDataForPass(pass) {
  const index = getProjectsIndex();

  if (pass.scopeType === 'all') {
    const projectsList = [];
    let firstFull = null;
    for (const summary of index) {
      const full = getProjectById(summary.id);
      if (full) {
        if (!firstFull) firstFull = full;
        projectsList.push({
          ...full,
          compendiumOverview: null,
        });
      }
    }
    return {
      project: firstFull ? { ...firstFull, compendiumOverview: null } : null,
      projects: projectsList,
      totalScriptsGranted: projectsList.reduce(
        (acc, p) => acc + (p.scripts?.length || 0),
        0
      ),
    };
  }

  const grants = normalizeGrants(pass);

  if (pass.scopeType === 'project') {
    const pid = grants[0]?.projectId || pass.projectId;
    const full = getProjectById(pid);
    if (!full) {
      return { project: null, projects: [], totalScriptsGranted: 0 };
    }
    const scopedProject = {
      ...full,
      compendiumOverview: null,
    };
    return {
      project: scopedProject,
      projects: [scopedProject],
      totalScriptsGranted: scopedProject.scripts?.length || 0,
    };
  }

  // scopeType === 'single' | 'selected'
  const scopedProjects = [];
  for (const grant of grants) {
    const full = getProjectById(grant.projectId);
    if (!full) continue;
    const allowedSet = new Set(grant.scriptIds.map((x) => x.toLowerCase()));
    const matchedScripts = (full.scripts || []).filter((s) => {
      const idMatch = s.id && allowedSet.has(String(s.id).toLowerCase());
      const slugMatch = s.slug && allowedSet.has(String(s.slug).toLowerCase());
      const numMatch =
        s.num !== undefined && allowedSet.has(String(s.num).toLowerCase());
      return Boolean(idMatch || slugMatch || numMatch);
    });
    if (matchedScripts.length === 0) continue;

    const summary = summarizeFilteredProject(full, matchedScripts);
    scopedProjects.push({
      ...summary,
      scripts: matchedScripts,
      compendiumOverview: null,
    });
  }

  if (scopedProjects.length === 0) {
    return { project: null, projects: [], totalScriptsGranted: 0 };
  }

  // If viewer was granted scripts across multiple banks, expose each bank cleanly in projects[]
  // and set primary project to the first granted bank.
  const totalScriptsGranted = scopedProjects.reduce(
    (acc, p) => acc + (p.scripts?.length || 0),
    0
  );

  return {
    project: scopedProjects[0],
    projects: scopedProjects,
    totalScriptsGranted,
  };
}

/**
 * Strictly slices server data for a direct single-script URL (/projects/:id/:slug).
 * Matches ONLY explicit script slug or id (never numeric index/num) so external
 * viewers cannot enumerate sibling scripts or inspect bank-wide metadata.
 */
export function getDirectSingleScript(projectId, scriptKey) {
  if (
    !projectId ||
    typeof projectId !== 'string' ||
    !scriptKey ||
    typeof scriptKey !== 'string'
  ) {
    return null;
  }
  const cleanProjectId = projectId.trim();
  const keyLower = scriptKey.trim().toLowerCase();
  if (!cleanProjectId || !keyLower) return null;

  const full = getProjectById(cleanProjectId);
  if (!full) return null;

  const matched = (full.scripts || []).find((s) => {
    const slugMatch = s.slug && String(s.slug).toLowerCase() === keyLower;
    const idMatch = s.id && String(s.id).toLowerCase() === keyLower;
    return Boolean(slugMatch || idMatch);
  });
  if (!matched) return null;

  const summary = summarizeFilteredProject(full, [matched]);
  return {
    project: {
      ...summary,
      scripts: [matched],
      compendiumOverview: null,
    },
    script: matched,
  };
}
