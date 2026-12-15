import {
  vaultListProjects,
  vaultCreateProject,
  vaultGetProject,
  vaultUploadDocxFiles,
  vaultUpdateScript,
  vaultApplyStyleToAll,
  vaultSplitScriptAtBlock,
  vaultListBackups,
  vaultGetBackupDetail,
  vaultCreateManualBackup,
  vaultRestoreBackup,
  vaultGlobalSearch,
  vaultCheckScriptSeedStatus,
  vaultImportSharedScript,
  vaultPurgePrivateCache,
} from './lib/storageVault';
import {
  exportScriptToDocxBytes,
  exportProjectCompendiumDocxBytes,
  exportScriptToMarkdown,
} from './lib/docxEngine';

export const fetchProjects = () => vaultListProjects();
export const createProject = (payload) => vaultCreateProject(payload);
export const fetchProjectDetail = (projectId) => vaultGetProject(projectId);
export const uploadDocxFiles = (projectId, fileList, mode = 'smart') =>
  vaultUploadDocxFiles(projectId, fileList, mode);
export const updateScript = (projectId, scriptId, payload) =>
  vaultUpdateScript(projectId, scriptId, payload);
export const applyStyleToAllScripts = (projectId, style) =>
  vaultApplyStyleToAll(projectId, style);
export const splitScriptAtBlock = (projectId, scriptId, blockId, newTitle) =>
  vaultSplitScriptAtBlock(projectId, scriptId, blockId, newTitle);
export const fetchBackups = (projectId, scriptId) =>
  vaultListBackups(projectId, scriptId);
export const fetchBackupDetail = (projectId, scriptId, backupId) =>
  vaultGetBackupDetail(projectId, scriptId, backupId);
export const createManualBackup = (projectId, scriptId, reason) =>
  vaultCreateManualBackup(projectId, scriptId, reason);
export const restoreBackup = (projectId, scriptId, backupId) =>
  vaultRestoreBackup(projectId, scriptId, backupId);
export const globalSearch = (query) => vaultGlobalSearch(query);
export const checkScriptSeedStatus = (projectId, scriptObj) =>
  vaultCheckScriptSeedStatus(projectId, scriptObj);
export const importSharedScript = (sharedProject, sharedScript) =>
  vaultImportSharedScript(sharedProject, sharedScript);
export const purgePrivateCache = () => vaultPurgePrivateCache();

async function apiJson(url, options = {}) {
  const res = await fetch(url, {
    credentials: 'include',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = {};
  }
  return { ok: res.ok, status: res.status, data };
}

export async function fetchAuthSession() {
  const { ok, data } = await apiJson('/api/auth/session');
  if (!ok) {
    return { authenticated: false, configured: false, storageMode: 'stateless' };
  }
  return data;
}

export async function loginOwner(passcode) {
  return apiJson('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ passcode }),
  });
}

export async function logoutOwner() {
  const res = await apiJson('/api/auth/logout', { method: 'POST' });
  await vaultPurgePrivateCache();
  return res;
}

export async function fetchProjectsCatalog() {
  return apiJson('/api/projects?includeCatalog=1');
}

export async function fetchDirectGuestScript(projectId, scriptKey) {
  return apiJson(
    `/api/projects/${encodeURIComponent(projectId)}?script=${encodeURIComponent(scriptKey)}`
  );
}

export async function fetchAccessPasses() {
  return apiJson('/api/access');
}

export async function createAccessPass(payload) {
  return apiJson('/api/access', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateAccessPass(id, patch) {
  return apiJson(`/api/access/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
}

export async function revokeAccessPass(id) {
  return apiJson(`/api/access/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function fetchSharedPass(token) {
  return apiJson(`/api/share/${encodeURIComponent(token)}`);
}

export async function unlockSharedPassWithPin(token, pin) {
  return apiJson(`/api/share/${encodeURIComponent(token)}`, {
    method: 'POST',
    body: JSON.stringify({ pin }),
  });
}

function triggerBlobDownload(bytesOrString, mimeType, filename) {
  const blob = new Blob([bytesOrString], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadScriptDocx(scriptObj, styleOverride = null) {
  const bytes = exportScriptToDocxBytes(scriptObj, styleOverride);
  const effStyle = styleOverride || scriptObj?.activeStyle || 'original';
  const fname = `${scriptObj?.slug || 'script'}_${effStyle}.docx`;
  triggerBlobDownload(
    bytes,
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    fname
  );
}

export function downloadCompendiumDocx(projectObj, styleOverride = null) {
  const bytes = exportProjectCompendiumDocxBytes(projectObj, styleOverride);
  const safeName = (projectObj?.name || 'Script_Bank')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const effStyle = styleOverride || 'master';
  triggerBlobDownload(
    bytes,
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    `MASTER_${safeName}_${effStyle}.docx`
  );
}

export function downloadScriptMarkdown(scriptObj) {
  const md = exportScriptToMarkdown(scriptObj);
  triggerBlobDownload(md, 'text/markdown; charset=utf-8', `${scriptObj?.slug || 'script'}.md`);
}
