import { metric } from '@vercel/functions';
import { jsonResponse, verifyOwnerSession } from '../_lib/auth.js';
import { getDirectSingleScript, getProjectById } from '../_lib/data.js';

function extractProjectId(request) {
  const url = new URL(request.url);
  const parts = url.pathname.split('/').filter(Boolean);
  const idx = parts.indexOf('projects');
  if (idx >= 0 && parts[idx + 1]) {
    try {
      return decodeURIComponent(parts[idx + 1]);
    } catch {
      return parts[idx + 1];
    }
  }
  return null;
}

export async function GET(request) {
  try {
    const url = new URL(request.url);
    const scriptKey = (url.searchParams.get('script') || '').trim();
    const guestOnly = Boolean(url.searchParams.get('guestOnly'));
    const projectId = extractProjectId(request);
    const isOwner = verifyOwnerSession(request);

    if (isOwner && !guestOnly) {
      const project = getProjectById(projectId);
      if (!project) {
        return jsonResponse({ error: 'not_found', message: 'Project not found.' }, 404);
      }
      return jsonResponse({ project });
    }

    if (!scriptKey) {
      metric('access.project_blocked', 1, { reason: 'unauthorized' });
      return jsonResponse(
        { error: 'unauthorized', message: 'Owner login required.' },
        401
      );
    }

    const result = getDirectSingleScript(projectId, scriptKey);
    if (!result) {
      metric('access.direct_script', 1, { outcome: 'not_found' });
      return jsonResponse(
        { error: 'not_found', message: 'Script link not found.' },
        404
      );
    }

    metric('access.direct_script', 1, { outcome: 'granted', projectId });
    return jsonResponse({ project: result.project, directGuest: true });
  } catch (err) {
    console.error('Project detail error:', err);
    return jsonResponse({ error: 'Failed to load project' }, 500);
  }
}
