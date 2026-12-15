import { zlibSync, unzlibSync, strToU8, strFromU8 } from 'fflate';

export const VALID_STYLE_IDS = new Set([
  'original',
  'editorial',
  'teleprompter',
  'av_two_column',
  'screenplay',
  'dossier',
]);

function bytesToBase64Url(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode.apply(null, chunk);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(b64url) {
  const normalized = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  const binary = atob(normalized + pad);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

/**
 * Encodes a self-contained project+script snapshot for local-only uploaded or
 * locally edited scripts so a client can open the exact script on any device
 * via URL fragment (#share=...) without requiring server storage.
 */
export function encodeSharePayload(project, script) {
  if (!project || !script) return null;
  const compact = {
    v: 1,
    project: {
      id: project.id,
      name: project.name,
      subtitle: project.subtitle || '',
      description: project.description || '',
      badge: project.badge || 'Shared Script',
      accentTheme: project.accentTheme || 'history',
    },
    script: {
      id: script.id,
      num: script.num || 1,
      slug: script.slug || script.id,
      title: script.title || 'Untitled Script',
      series: script.series || '',
      kicker: script.kicker || '',
      nativeTheme: script.nativeTheme || 'history',
      activeStyle: script.activeStyle || 'original',
      metaRows: script.metaRows || [],
      blocks: script.blocks || [],
      metrics: script.metrics || {},
      integrityHash: script.integrityHash || '',
      sourceDocx: script.sourceDocx || '',
    },
  };
  const compressed = zlibSync(strToU8(JSON.stringify(compact)), { level: 9 });
  return bytesToBase64Url(compressed);
}

export function decodeSharePayload(hashStr) {
  if (!hashStr) return null;
  const cleaned = hashStr.startsWith('#') ? hashStr.slice(1) : hashStr;
  const match = cleaned.match(/(?:^|&)share=([A-Za-z0-9_-]+)/);
  if (!match) return null;
  try {
    const bytes = base64UrlToBytes(match[1]);
    const jsonStr = strFromU8(unzlibSync(bytes));
    const parsed = JSON.parse(jsonStr);
    if (!parsed || !parsed.project || !parsed.script || !Array.isArray(parsed.script.blocks)) {
      return null;
    }
    return parsed;
  } catch (err) {
    console.error('Failed to decode shared script link:', err);
    return null;
  }
}

export function buildLandingPath() {
  return '/';
}

export function buildProjectsPath() {
  return '/projects';
}

export function buildSharePath(token, { scriptKey = null, style = null } = {}) {
  const base = `/s/${encodeURIComponent(token)}`;
  const params = new URLSearchParams();
  if (scriptKey) params.set('script', scriptKey);
  if (style && style !== 'original' && VALID_STYLE_IDS.has(style)) {
    params.set('style', style);
  }
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

export function buildAbsoluteShareUrl(token, { scriptKey = null, style = null } = {}) {
  return `${window.location.origin}${buildSharePath(token, { scriptKey, style })}`;
}

export function getScriptRouteKey(script) {
  if (!script) return '';
  return script.slug || script.id || String(script.num || 1);
}

export function buildScriptPath(projectId, scriptOrKey, { blockId = null, style = null } = {}) {
  const safeProj = encodeURIComponent(projectId);
  const key =
    typeof scriptOrKey === 'string' ? scriptOrKey : getScriptRouteKey(scriptOrKey);
  const base = key
    ? `/projects/${safeProj}/${encodeURIComponent(key)}`
    : `/projects/${safeProj}`;

  const params = new URLSearchParams();
  if (blockId) params.set('block', blockId);
  if (style && style !== 'original' && VALID_STYLE_IDS.has(style)) {
    params.set('style', style);
  }
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

export function buildAbsoluteScriptUrl(
  projectId,
  script,
  { blockId = null, style = null, shareEncoded = null } = {}
) {
  const origin = window.location.origin;
  const path = buildScriptPath(projectId, script, { blockId, style });
  return shareEncoded ? `${origin}${path}#share=${shareEncoded}` : `${origin}${path}`;
}

export function parseLocation(loc = window.location) {
  const pathname = (loc.pathname || '/').replace(/\/+$/, '') || '/';
  const searchParams = new URLSearchParams(loc.search || '');
  const blockId = searchParams.get('block') || null;
  const rawStyle = searchParams.get('style') || null;
  const style = rawStyle && VALID_STYLE_IDS.has(rawStyle) ? rawStyle : null;

  // Check self-contained client snapshot fragment first (#share=...)
  const sharePayload = decodeSharePayload(loc.hash || '');
  if (sharePayload) {
    return {
      view: 'shared',
      projectId: sharePayload.project.id,
      scriptKey: getScriptRouteKey(sharePayload.script),
      blockId,
      style,
      sharePayload,
    };
  }

  if (pathname === '/' || pathname === '') {
    return { view: 'landing', projectId: null, scriptKey: null, blockId: null, style: null, sharePayload: null };
  }

  if (pathname === '/projects') {
    return { view: 'projects', projectId: null, scriptKey: null, blockId: null, style: null, sharePayload: null };
  }

  const segments = pathname.split('/').filter(Boolean).map((seg) => {
    try {
      return decodeURIComponent(seg);
    } catch {
      return seg;
    }
  });

  if (segments[0] === 's' && segments[1]) {
    return {
      view: 'guest_share',
      shareToken: segments[1],
      projectId: null,
      scriptKey: searchParams.get('script') || null,
      blockId,
      style,
      sharePayload: null,
    };
  }

  if (segments[0] === 'projects' && segments.length >= 2) {
    const projectId = segments[1];
    // Supports /projects/:projectId, /projects/:projectId/:scriptKey, or /projects/:projectId/scripts/:scriptKey
    const scriptKey =
      segments[2] === 'scripts' && segments[3] ? segments[3] : segments[2] || null;
    return {
      view: 'workspace',
      projectId,
      scriptKey,
      blockId,
      style,
      sharePayload: null,
    };
  }

  return { view: 'landing', projectId: null, scriptKey: null, blockId: null, style: null, sharePayload: null };
}

export function resolveScriptInProject(project, scriptKey) {
  const scripts = project?.scripts || [];
  if (!scripts.length) return null;
  if (!scriptKey) return scripts[0];

  const keyLower = String(scriptKey).trim().toLowerCase();
  return (
    scripts.find((s) => s.slug === scriptKey || s.id === scriptKey) ||
    scripts.find(
      (s) =>
        (s.slug || '').toLowerCase() === keyLower ||
        (s.id || '').toLowerCase() === keyLower ||
        String(s.num) === keyLower ||
        String(s.num).padStart(2, '0') === keyLower
    ) ||
    null
  );
}

export function navigateTo(path, { replace = false } = {}) {
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (current === path) return;
  if (replace) {
    window.history.replaceState({}, '', path);
  } else {
    window.history.pushState({}, '', path);
  }
}
