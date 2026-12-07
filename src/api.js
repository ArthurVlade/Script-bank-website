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
