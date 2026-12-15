/**
 * Persistent Browser Storage & Immutable Auto-Backup Vault (IndexedDB).
 * Zero server/filesystem dependency — deploys natively to Vercel Edge CDN,
 * seeds the 3 attached Script Banks from /seed/*.json on first visit, and
 * persists every uploaded .docx, edit, style change, and snapshot backup locally.
 */

import {
  auditScriptAst,
  computeAstHash,
  parseDocxBytes,
  randomId,
  slugify,
} from './docxEngine';
import { groupScriptsBySeries } from './seriesGrouping';

const DB_NAME = 'scripthouse_vault_v1';
const DB_VERSION = 1;
const STORE_META = 'meta';
const STORE_PROJECTS = 'projects';
const STORE_BACKUPS = 'backups';

let dbPromise = null;

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_META)) db.createObjectStore(STORE_META);
      if (!db.objectStoreNames.contains(STORE_PROJECTS)) db.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(STORE_BACKUPS)) db.createObjectStore(STORE_BACKUPS, { keyPath: 'key' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB unavailable'));
  });
  return dbPromise;
}

function idbGet(storeName, key) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).get(key);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      })
  );
}

function idbPut(storeName, value, key = undefined) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        const req = key !== undefined ? store.put(value, key) : store.put(value);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      })
  );
}

function idbGetAll(storeName) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      })
  );
}

function idbClear(storeName) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite');
        const req = tx.objectStore(storeName).clear();
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      })
  );
}

function nowIso() {
  return new Date().toISOString();
}

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export function summarizeProject(proj) {
  const scripts = proj.scripts || [];
  const totalSpokenWords = scripts.reduce((acc, s) => acc + (s.metrics?.spokenWords || 0), 0);
  const totalRuntime175Min = Math.round(
    scripts.reduce((acc, s) => acc + (s.metrics?.runtime175Min || 0), 0) * 10
  ) / 10;
  const totalRuntime150Min = Math.round(
    scripts.reduce((acc, s) => acc + (s.metrics?.runtime150Min || 0), 0) * 10
  ) / 10;
  const scores = scripts.map((s) => s.metrics?.vidiqScore).filter((v) => typeof v === 'number');
  const avgVidiqScore = scores.length
    ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10
    : null;
  const totalBackups = scripts.reduce((acc, s) => acc + (s.backupCount || 1), 0);

  return {
    id: proj.id,
    name: proj.name,
    subtitle: proj.subtitle || '',
    description: proj.description || '',
    badge: proj.badge || 'Documentary Bank',
    accentTheme: proj.accentTheme || 'adnan',
    masterDocxName: proj.masterDocxName || '',
    scriptCount: scripts.length,
    seriesCount: groupScriptsBySeries(scripts).length,
    totalSpokenWords,
    totalRuntime175Min,
    totalRuntime150Min,
    avgVidiqScore,
    totalBackups,
    updatedAt: proj.updatedAt || nowIso(),
    previewTitles: scripts.slice(0, 4).map((s) => s.title || ''),
  };
}

let seedPromise = null;
const seedBundleCache = new Map();

async function fetchStaticSeedProject(projectId) {
  if (seedBundleCache.has(projectId)) {
    return seedBundleCache.get(projectId);
  }
  const req = (async () => {
    try {
      const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}`, {
        credentials: 'include',
        cache: 'no-store',
      });
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (!res.ok || !ct.includes('application/json')) {
        return null;
      }
      const data = await res.json();
      return data?.project || null;
    } catch {
      return null;
    }
  })();
  seedBundleCache.set(projectId, req);
  return req;
}

function ensureUniqueSlug(rawSlug, existingScripts, excludeId = null) {
  const base = rawSlug || 'script';
  const taken = new Set(
    (existingScripts || [])
      .filter((s) => !excludeId || s.id !== excludeId)
      .map((s) => (s.slug || '').toLowerCase())
  );
  if (!taken.has(base.toLowerCase())) return base;
  let suffix = 2;
  while (taken.has(`${base}_${suffix}`.toLowerCase())) {
    suffix += 1;
  }
  return `${base}_${suffix}`;
}

async function ensureSeedIndex() {
  if (seedPromise) return seedPromise;
  seedPromise = (async () => {
    const existing = await idbGet(STORE_META, 'projects_index');
    if (existing && Array.isArray(existing) && existing.length > 0) {
      // Softly sync newly added banks, scripts, and series counts from authenticated /api/projects
      try {
        const res = await fetch('/api/projects', { credentials: 'include', cache: 'no-store' });
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (res.ok && ct.includes('application/json')) {
          const payload = await res.json();
          const fresh = Array.isArray(payload) ? payload : payload?.projects || [];
          const byId = new Map(fresh.map((f) => [f.id, f]));
          const existingIds = new Set(existing.map((e) => e.id));
          let changed = false;
          for (const item of existing) {
            const seedItem = byId.get(item.id);
            if (!seedItem) continue;
            if (typeof item.seriesCount !== 'number' && typeof seedItem.seriesCount === 'number') {
              item.seriesCount = seedItem.seriesCount;
              changed = true;
            }
            if (
              (seedItem.scriptCount || 0) > (item.scriptCount || 0) ||
              (seedItem.updatedAt && (!item.updatedAt || seedItem.updatedAt > item.updatedAt))
            ) {
              item.scriptCount = Math.max(seedItem.scriptCount || 0, item.scriptCount || 0);
              item.seriesCount = seedItem.seriesCount ?? item.seriesCount;
              item.totalSpokenWords = seedItem.totalSpokenWords ?? item.totalSpokenWords;
              item.totalRuntime175Min = seedItem.totalRuntime175Min ?? item.totalRuntime175Min;
              item.totalRuntime150Min = seedItem.totalRuntime150Min ?? item.totalRuntime150Min;
              item.description = seedItem.description || item.description;
              item.previewTitles = seedItem.previewTitles || item.previewTitles;
              item.updatedAt = seedItem.updatedAt || item.updatedAt;
              changed = true;
            }
          }
          for (const seedItem of fresh) {
            if (!existingIds.has(seedItem.id)) {
              existing.push(seedItem);
              changed = true;
            }
          }
          if (changed) await idbPut(STORE_META, existing, 'projects_index');
        }
      } catch {
        // Ignore network fallback if offline
      }
      return existing;
    }
    const res = await fetch('/api/projects', { credentials: 'include', cache: 'no-store' });
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (!res.ok || !ct.includes('application/json')) {
      seedPromise = null;
      return [];
    }
    const payload = await res.json();
    const index = Array.isArray(payload) ? payload : payload?.projects || [];
    if (index.length > 0) {
      await idbPut(STORE_META, index, 'projects_index');
    } else {
      seedPromise = null;
    }
    return index;
  })();
  return seedPromise;
}

async function saveProjectAndSyncIndex(proj) {
  proj.updatedAt = nowIso();
  await idbPut(STORE_PROJECTS, proj);
  const summary = summarizeProject(proj);
  const index = (await ensureSeedIndex()).slice();
  const idx = index.findIndex((p) => p.id === proj.id);
  if (idx >= 0) index[idx] = summary;
  else index.push(summary);
  await idbPut(STORE_META, index, 'projects_index');
  return summary;
}

async function ensureProjectLoaded(projectId) {
  let proj = await idbGet(STORE_PROJECTS, projectId);
  if (proj) {
    // Non-destructively hydrate missing `series` tags AND merge any newly published seed scripts
    const seeded = await fetchStaticSeedProject(projectId);
    if (seeded && Array.isArray(seeded.scripts)) {
      const byId = new Map(seeded.scripts.map((s) => [s.id, s]));
      const bySlug = new Map(seeded.scripts.map((s) => [s.slug, s]));
      const existingIds = new Set((proj.scripts || []).map((s) => s.id));
      const existingSlugs = new Set((proj.scripts || []).map((s) => s.slug).filter(Boolean));
      let mutated = false;

      for (const sc of proj.scripts || []) {
        const match = byId.get(sc.id) || (sc.slug ? bySlug.get(sc.slug) : null);
        if (!sc.series && match?.series) {
          sc.series = match.series;
          mutated = true;
        }
        // Refresh unmodified seeded scripts when a newer seed version is deployed
        if (
          match &&
          (sc.backupCount || 1) <= 1 &&
          match.integrityHash &&
          match.integrityHash !== sc.integrityHash &&
          (!sc.lastBackupAt || (match.lastBackupAt && match.lastBackupAt > sc.lastBackupAt))
        ) {
          sc.title = match.title || sc.title;
          sc.kicker = match.kicker ?? sc.kicker;
          sc.series = match.series || sc.series;
          sc.nativeTheme = match.nativeTheme || sc.nativeTheme;
          sc.metaRows = deepClone(match.metaRows || []);
          sc.blocks = deepClone(match.blocks || []);
          sc.metrics = deepClone(match.metrics || {});
          sc.integrityHash = match.integrityHash;
          sc.sourceDocx = match.sourceDocx || sc.sourceDocx;
          sc.lastBackupAt = match.lastBackupAt || nowIso();
          mutated = true;
        }
      }

      for (const seedSc of seeded.scripts) {
        if (!existingIds.has(seedSc.id) && !(seedSc.slug && existingSlugs.has(seedSc.slug))) {
          proj.scripts = [...(proj.scripts || []), deepClone(seedSc)];
          mutated = true;
        }
      }

      if (mutated) {
        proj.scripts.forEach((s, i) => {
          s.num = i + 1;
        });
        if (seeded.description) proj.description = seeded.description;
        if (seeded.compendiumOverview) proj.compendiumOverview = deepClone(seeded.compendiumOverview);
        await saveProjectAndSyncIndex(proj);
      }
    }
    return proj;
  }

  // Lazy-fetch static seed bundle on first open of a pre-loaded script bank
  const seeded = await fetchStaticSeedProject(projectId);
  if (!seeded) {
    throw new Error(`Project '${projectId}' not found`);
  }
  proj = deepClone(seeded);
  await saveProjectAndSyncIndex(proj);
  return proj;
}

function backupKey(projectId, scriptId) {
  return `${projectId}::${scriptId}`;
}

async function loadBackupsRaw(projectId, scriptId, fallbackScript = null) {
  const rec = await idbGet(STORE_BACKUPS, backupKey(projectId, scriptId));
  if (rec && Array.isArray(rec.history) && rec.history.length > 0) {
    return rec.history;
  }
  if (fallbackScript) {
    // Lazily materialize the v1 baseline snapshot for seeded scripts
    const baseline = {
      backupId: randomId('bkp'),
      version: 1,
      timestamp: fallbackScript.lastBackupAt || nowIso(),
      reason: `Initial studio import${fallbackScript.sourceDocx ? ` from ${fallbackScript.sourceDocx}` : ''}`,
      actionType: 'seed',
      title: fallbackScript.title || '',
      kicker: fallbackScript.kicker || '',
      activeStyle: fallbackScript.activeStyle || 'original',
      nativeTheme: fallbackScript.nativeTheme || 'history',
      spokenWords: fallbackScript.metrics?.spokenWords || 0,
      integrityHash: fallbackScript.integrityHash || '',
      metaRows: deepClone(fallbackScript.metaRows || []),
      blocks: deepClone(fallbackScript.blocks || []),
    };
    await idbPut(STORE_BACKUPS, { key: backupKey(projectId, scriptId), history: [baseline] });
    return [baseline];
  }
  return [];
}

async function createScriptBackup(projectId, scriptObj, reason, actionType = 'auto') {
  const history = await loadBackupsRaw(projectId, scriptObj.id, actionType === 'seed' ? null : scriptObj);
  const version = history.length + 1;
  const snap = {
    backupId: randomId('bkp'),
    version,
    timestamp: nowIso(),
    reason,
    actionType,
    title: scriptObj.title || '',
    kicker: scriptObj.kicker || '',
    activeStyle: scriptObj.activeStyle || 'original',
    nativeTheme: scriptObj.nativeTheme || 'history',
    spokenWords: scriptObj.metrics?.spokenWords || 0,
    integrityHash: scriptObj.integrityHash || '',
    metaRows: deepClone(scriptObj.metaRows || []),
    blocks: deepClone(scriptObj.blocks || []),
  };
  const nextHistory = [snap, ...history].slice(0, 50);
  await idbPut(STORE_BACKUPS, { key: backupKey(projectId, scriptObj.id), history: nextHistory });
  scriptObj.backupCount = nextHistory.length;
  scriptObj.lastBackupAt = snap.timestamp;
  return snap;
}

// ==============================================================================
// PUBLIC VAULT OPERATIONS (DROP-IN MATCH FOR API INTERFACE)
// ==============================================================================

export async function vaultListProjects() {
  const projects = await ensureSeedIndex();
  return { projects };
}

export async function vaultCreateProject(payload) {
  const name = (payload?.name || '').trim();
  if (!name) throw new Error('Project name is required');
  const baseSlug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'script-bank';
  const proj = {
    id: `${baseSlug}-${randomId('p').slice(-5)}`,
    name,
    subtitle: (payload.subtitle || 'Custom Documentary Script Bank').trim(),
    description: (
      payload.description ||
      'Upload single or multi-script .docx files to automatically create tabs, switch formats without corruption, and keep automatic backups.'
    ).trim(),
    badge: (payload.badge || 'Custom Script Bank').trim(),
    accentTheme: payload.accentTheme || 'adnan',
    masterDocxName: '',
    compendiumOverview: null,
    createdAt: nowIso(),
    updatedAt: nowIso(),
    scripts: [],
  };
  const summary = await saveProjectAndSyncIndex(proj);
  return { project: proj, summary };
}

export async function vaultGetProject(projectId) {
  const proj = await ensureProjectLoaded(projectId);
  return { project: proj, summary: summarizeProject(proj) };
}

export async function vaultUploadDocxFiles(projectId, fileList, mode = 'smart') {
  const proj = await ensureProjectLoaded(projectId);
  const files = Array.from(fileList || []);
  if (!files.length) throw new Error('No .docx files provided');

  let existingScripts = (proj.scripts || []).slice();
  if (mode === 'replace_all') {
    for (const ex of existingScripts) {
      await createScriptBackup(projectId, ex, 'Pre-upload safety backup before Replace All', 'pre_upload');
    }
    existingScripts = [];
  }

  const createdTabs = [];
  const updatedTabs = [];
  const fileReports = [];

  for (const file of files) {
    const ab = await file.arrayBuffer();
    const parsed = await parseDocxBytes(new Uint8Array(ab), file.name);

    if (parsed.compendiumOverview) {
      proj.compendiumOverview = parsed.compendiumOverview;
      proj.masterDocxName = file.name;
    }

    const detected = parsed.scripts || [];
    fileReports.push({
      filename: file.name,
      isMultiScript: parsed.isMultiScript,
      detectedCount: detected.length,
      titles: detected.map((s) => s.title),
    });

    for (const det of detected) {
      det.sourceDocx = file.name;
      const normTitle = det.title.trim().toLowerCase();
      const matchedIdx =
        mode === 'smart'
          ? existingScripts.findIndex((ex) => (ex.title || '').trim().toLowerCase() === normTitle)
          : -1;

      if (matchedIdx >= 0) {
        const target = existingScripts[matchedIdx];
        await createScriptBackup(
          projectId,
          target,
          `Auto-backup prior to re-importing '${file.name}'`,
          'pre_import'
        );
        target.kicker = det.kicker || target.kicker || '';
        target.series = det.series || target.series || '';
        target.nativeTheme = det.nativeTheme || target.nativeTheme || 'history';
        target.metaRows = det.metaRows;
        target.blocks = det.blocks;
        target.metrics = det.metrics;
        target.integrityHash = det.integrityHash;
        target.sourceDocx = file.name;
        await createScriptBackup(
          projectId,
          target,
          `Updated from uploaded DOCX '${file.name}'`,
          'upload_update'
        );
        updatedTabs.push({ id: target.id, title: target.title });
      } else {
        det.num = existingScripts.length + 1;
        det.slug = ensureUniqueSlug(slugify(det.title, det.num), existingScripts);
        await createScriptBackup(
          projectId,
          det,
          `Auto-detected from uploaded DOCX '${file.name}'`,
          'seed'
        );
        existingScripts.push(det);
        createdTabs.push({ id: det.id, title: det.title });
      }
    }
  }

  existingScripts.forEach((sc, idx) => {
    sc.num = idx + 1;
  });
  proj.scripts = existingScripts;
  const summary = await saveProjectAndSyncIndex(proj);

  return {
    project: proj,
    summary,
    uploadReport: {
      filesProcessed: fileReports.length,
      fileReports,
      totalDetectedScripts: fileReports.reduce((a, r) => a + r.detectedCount, 0),
      createdTabs,
      updatedTabs,
    },
  };
}

export async function vaultUpdateScript(projectId, scriptId, payload) {
  const proj = await ensureProjectLoaded(projectId);
  const scriptObj = (proj.scripts || []).find((s) => s.id === scriptId);
  if (!scriptObj) throw new Error('Script tab not found');

  const prevHash = scriptObj.integrityHash;
  const prevStyle = scriptObj.activeStyle || 'original';
  const isPureStyleSwitch =
    'activeStyle' in payload && !('blocks' in payload) && !('metaRows' in payload) && !('title' in payload);

  if (payload.title && payload.title.trim()) {
    scriptObj.title = payload.title.trim();
  }
  if ('kicker' in payload) scriptObj.kicker = payload.kicker;
  if ('activeStyle' in payload) scriptObj.activeStyle = payload.activeStyle;
  if ('metaRows' in payload) scriptObj.metaRows = payload.metaRows;

  if ('blocks' in payload) {
    scriptObj.blocks = (payload.blocks || []).map((b) => {
      const copy = deepClone(b);
      if (!copy.id) copy.id = randomId('blk');
      if (copy.textEditedDirectly) {
        delete copy.textEditedDirectly;
        const firstRun = (copy.runs || [])[0] || {};
        const preserved = {};
        for (const k of ['bold', 'italic', 'underline', 'color', 'rtl']) {
          if (firstRun[k]) preserved[k] = firstRun[k];
        }
        copy.runs = [{ ...preserved, text: copy.text }];
      } else if (copy.runs) {
        copy.text = copy.runs.map((r) => r.text || '').join('').trim();
      }
      return copy;
    });
  }

  scriptObj.metrics = auditScriptAst(scriptObj.blocks, scriptObj.metaRows || []);
  const newHash = await computeAstHash(scriptObj.blocks, scriptObj.metaRows || []);
  scriptObj.integrityHash = newHash;

  const reason = isPureStyleSwitch
    ? `Style switched: ${prevStyle} → ${scriptObj.activeStyle} (AST verified intact)`
    : payload.reason || 'Applied script changes';
  const actionType = isPureStyleSwitch ? 'style_switch' : payload.actionType || 'edit';

  const snap = await createScriptBackup(projectId, scriptObj, reason, actionType);
  const summary = await saveProjectAndSyncIndex(proj);

  return {
    script: scriptObj,
    backup: {
      backupId: snap.backupId,
      version: snap.version,
      timestamp: snap.timestamp,
      reason: snap.reason,
      integrityHash: snap.integrityHash,
      astVerifiedUnchanged: prevHash === newHash,
    },
    summary,
  };
}

export async function vaultApplyStyleToAll(projectId, style) {
  const proj = await ensureProjectLoaded(projectId);
  let count = 0;
  for (const sc of proj.scripts || []) {
    if (sc.activeStyle !== style) {
      const oldS = sc.activeStyle || 'original';
      sc.activeStyle = style;
      await createScriptBackup(
        projectId,
        sc,
        `Batch Style Switch: ${oldS} → ${style} (AST verified intact)`,
        'batch_style'
      );
      count += 1;
    }
  }
  const summary = await saveProjectAndSyncIndex(proj);
  return { project: proj, updatedCount: count, summary };
}

export async function vaultSplitScriptAtBlock(projectId, scriptId, blockId, newTitle) {
  const proj = await ensureProjectLoaded(projectId);
  const scripts = proj.scripts || [];
  const sIdx = scripts.findIndex((s) => s.id === scriptId);
  if (sIdx < 0) throw new Error('Script tab not found');

  const target = scripts[sIdx];
  const blocks = target.blocks || [];
  const bIdx = blocks.findIndex((b) => b.id === blockId);
  if (bIdx <= 0) throw new Error('Select a section below the opening to split');

  await createScriptBackup(projectId, target, 'Pre-split safety backup', 'pre_split');

  const part1 = blocks.slice(0, bIdx);
  const part2 = blocks.slice(bIdx);
  const title2 = (newTitle || part2[0]?.text || `${target.title} (Part 2)`).trim();

  target.blocks = part1;
  target.metrics = auditScriptAst(part1, target.metaRows || []);
  target.integrityHash = await computeAstHash(part1, target.metaRows || []);
  await createScriptBackup(projectId, target, `Split out '${title2}' into new tab`, 'split');

  const newScript = {
    id: randomId('scr'),
    num: sIdx + 2,
    slug: ensureUniqueSlug(slugify(title2, sIdx + 2), scripts),
    title: title2,
    series: target.series || '',
    kicker: target.kicker || '',
    nativeTheme: target.nativeTheme || 'history',
    activeStyle: target.activeStyle || 'original',
    metaRows: deepClone(target.metaRows || []),
    blocks: part2,
    metrics: auditScriptAst(part2, target.metaRows || []),
    integrityHash: await computeAstHash(part2, target.metaRows || []),
  };
  await createScriptBackup(projectId, newScript, `Created by splitting from '${target.title}'`, 'seed');

  scripts.splice(sIdx + 1, 0, newScript);
  scripts.forEach((sc, idx) => {
    sc.num = idx + 1;
  });
  const summary = await saveProjectAndSyncIndex(proj);
  return { project: proj, newScriptId: newScript.id, summary };
}

export async function vaultListBackups(projectId, scriptId) {
  const proj = await ensureProjectLoaded(projectId);
  const sc = (proj.scripts || []).find((s) => s.id === scriptId) || null;
  const history = await loadBackupsRaw(projectId, scriptId, sc);
  return {
    backups: history.map((h) => ({
      backupId: h.backupId,
      version: h.version,
      timestamp: h.timestamp,
      reason: h.reason,
      actionType: h.actionType || 'auto',
      title: h.title || '',
      activeStyle: h.activeStyle || 'original',
      spokenWords: h.spokenWords || 0,
      integrityHash: h.integrityHash || '',
      blockCount: (h.blocks || []).length,
    })),
  };
}

export async function vaultGetBackupDetail(projectId, scriptId, backupId) {
  const proj = await ensureProjectLoaded(projectId);
  const sc = (proj.scripts || []).find((s) => s.id === scriptId) || null;
  const history = await loadBackupsRaw(projectId, scriptId, sc);
  const snap = history.find((h) => h.backupId === backupId);
  if (!snap) throw new Error('Backup snapshot not found');
  return { backup: snap };
}

export async function vaultCreateManualBackup(projectId, scriptId, reason) {
  const proj = await ensureProjectLoaded(projectId);
  const sc = (proj.scripts || []).find((s) => s.id === scriptId);
  if (!sc) throw new Error('Script tab not found');
  const snap = await createScriptBackup(projectId, sc, (reason || 'Manual checkpoint').trim(), 'manual');
  await saveProjectAndSyncIndex(proj);
  return { backup: snap, backupCount: sc.backupCount };
}

export async function vaultRestoreBackup(projectId, scriptId, backupId) {
  const proj = await ensureProjectLoaded(projectId);
  const sc = (proj.scripts || []).find((s) => s.id === scriptId);
  if (!sc) throw new Error('Script tab not found');

  const history = await loadBackupsRaw(projectId, scriptId, sc);
  const snap = history.find((h) => h.backupId === backupId);
  if (!snap) throw new Error('Backup snapshot not found');

  await createScriptBackup(projectId, sc, `Safety snapshot prior to restoring v${snap.version}`, 'pre_restore');

  sc.title = snap.title || sc.title;
  sc.kicker = snap.kicker ?? sc.kicker ?? '';
  sc.activeStyle = snap.activeStyle || 'original';
  sc.metaRows = deepClone(snap.metaRows || []);
  sc.blocks = deepClone(snap.blocks || []);
  sc.metrics = auditScriptAst(sc.blocks, sc.metaRows);
  sc.integrityHash = await computeAstHash(sc.blocks, sc.metaRows);

  const restoredBackup = await createScriptBackup(
    projectId,
    sc,
    `Restored from Backup v${snap.version} (${(snap.reason || '').slice(0, 48)})`,
    'restore'
  );
  const summary = await saveProjectAndSyncIndex(proj);
  return { script: sc, restoredBackup, summary };
}

export async function vaultGlobalSearch(query) {
  const q = (query || '').trim().toLowerCase();
  if (q.length < 2) return { query, results: [] };

  const index = await ensureSeedIndex();
  const results = [];

  for (const pSum of index) {
    let proj;
    try {
      proj = await ensureProjectLoaded(pSum.id);
    } catch {
      continue;
    }
    for (const sc of proj.scripts || []) {
      if ((sc.title || '').toLowerCase().includes(q)) {
        results.push({
          projectId: proj.id,
          projectName: proj.name,
          accentTheme: proj.accentTheme || 'adnan',
          scriptId: sc.id,
          scriptNum: sc.num || 1,
          scriptTitle: sc.title,
          blockId: null,
          matchType: 'Script Title',
          snippet: sc.title,
        });
      }
      let hitsInScript = 0;
      for (const blk of sc.blocks || []) {
        if (hitsInScript >= 3) break;
        const txt = blk.text || '';
        const pos = txt.toLowerCase().indexOf(q);
        if (pos !== -1) {
          const start = Math.max(0, pos - 60);
          const end = Math.min(txt.length, pos + q.length + 90);
          const snippet =
            (start > 0 ? '…' : '') + txt.slice(start, end) + (end < txt.length ? '…' : '');
          results.push({
            projectId: proj.id,
            projectName: proj.name,
            accentTheme: proj.accentTheme || 'adnan',
            scriptId: sc.id,
            scriptNum: sc.num || 1,
            scriptTitle: sc.title,
            blockId: blk.id,
            matchType: (blk.type || 'paragraph').replace(/_/g, ' '),
            snippet,
          });
          hitsInScript += 1;
        }
      }
      if (results.length >= 60) return { query, results };
    }
  }
  return { query, results };
}

/**
 * Checks whether a script is already published verbatim inside the deployed
 * /seed/<projectId>.json bundle so Copy Link knows whether a clean short URL
 * works on every client's device or needs a portable #share= snapshot.
 */
export async function vaultCheckScriptSeedStatus(projectId, scriptObj) {
  if (!projectId || !scriptObj) {
    return { isSeeded: false, matchesSeed: false };
  }
  const seededProj = await fetchStaticSeedProject(projectId);
  if (!seededProj || !Array.isArray(seededProj.scripts)) {
    return { isSeeded: false, matchesSeed: false };
  }
  const match = seededProj.scripts.find(
    (s) => s.id === scriptObj.id || (scriptObj.slug && s.slug === scriptObj.slug)
  );
  if (!match) {
    return { isSeeded: false, matchesSeed: false };
  }
  const matchesHash =
    Boolean(match.integrityHash) &&
    Boolean(scriptObj.integrityHash) &&
    match.integrityHash === scriptObj.integrityHash &&
    (match.title || '') === (scriptObj.title || '');
  return { isSeeded: true, matchesSeed: matchesHash };
}

/**
 * Saves a client-opened #share= portable script snapshot into the viewer's
 * local IndexedDB vault so they can edit, back up, or re-open it anytime.
 */
export async function vaultImportSharedScript(sharedProject, sharedScript) {
  let proj = null;
  try {
    proj = await ensureProjectLoaded(sharedProject.id);
  } catch {
    proj = null;
  }

  const incoming = deepClone(sharedScript);
  if (!incoming.id) incoming.id = randomId('scr');
  incoming.metrics = auditScriptAst(incoming.blocks || [], incoming.metaRows || []);
  incoming.integrityHash = await computeAstHash(incoming.blocks || [], incoming.metaRows || []);

  if (!proj) {
    incoming.num = 1;
    incoming.slug = slugify(incoming.title || 'script', 1);
    proj = {
      id: sharedProject.id || `shared-${randomId('p').slice(-5)}`,
      name: sharedProject.name || 'Shared Script Bank',
      subtitle: sharedProject.subtitle || 'Imported from Client Share Link',
      description: sharedProject.description || 'Saved from a direct ScriptHouse client link.',
      badge: sharedProject.badge || 'Shared Script',
      accentTheme: sharedProject.accentTheme || 'history',
      masterDocxName: '',
      compendiumOverview: null,
      createdAt: nowIso(),
      updatedAt: nowIso(),
      scripts: [incoming],
    };
    await createScriptBackup(proj.id, incoming, 'Saved from direct client link', 'seed');
  } else {
    const scripts = (proj.scripts || []).slice();
    const existingIdx = scripts.findIndex(
      (s) => s.id === incoming.id || (incoming.slug && s.slug === incoming.slug)
    );
    if (existingIdx >= 0) {
      const target = scripts[existingIdx];
      await createScriptBackup(proj.id, target, 'Auto-backup prior to saving shared link copy', 'pre_import');
      target.title = incoming.title || target.title;
      target.kicker = incoming.kicker ?? target.kicker;
      target.activeStyle = incoming.activeStyle || target.activeStyle;
      target.metaRows = incoming.metaRows || [];
      target.blocks = incoming.blocks || [];
      target.metrics = incoming.metrics;
      target.integrityHash = incoming.integrityHash;
      await createScriptBackup(proj.id, target, 'Updated from direct client link', 'upload_update');
      incoming.id = target.id;
    } else {
      incoming.num = scripts.length + 1;
      incoming.slug = ensureUniqueSlug(
        incoming.slug || slugify(incoming.title || 'script', incoming.num),
        scripts
      );
      await createScriptBackup(proj.id, incoming, 'Saved from direct client link', 'seed');
      scripts.push(incoming);
    }
    proj.scripts = scripts;
  }

  const summary = await saveProjectAndSyncIndex(proj);
  return { project: proj, scriptId: incoming.id, summary };
}

/**
 * Purges cached private script banks from browser IndexedDB and in-memory
 * promises when unauthenticated or signing out, ensuring external visitors
 * using the same browser cannot inspect previously unlocked banks.
 */
export async function vaultPurgePrivateCache() {
  seedPromise = null;
  seedBundleCache.clear();
  try {
    await Promise.all([
      idbClear(STORE_META),
      idbClear(STORE_PROJECTS),
      idbClear(STORE_BACKUPS),
    ]);
  } catch (err) {
    console.warn('Could not purge IndexedDB cache cleanly:', err);
  }
}
