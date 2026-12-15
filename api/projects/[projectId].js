import { jsonResponse, verifyOwnerSession } from '../_lib/auth.js';
import { getProjectById } from '../_lib/data.js';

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
    if (!verifyOwnerSession(request)) {
      return jsonResponse(
        { error: 'unauthorized', message: 'Owner login required.' },
        401
      );
    }
    const projectId = extractProjectId(request);
    const project = getProjectById(projectId);
    if (!project) {
      return jsonResponse({ error: 'not_found', message: 'Project not found.' }, 404);
    }
    return jsonResponse({ project });
  } catch (err) {
    console.error('Project detail error:', err);
    return jsonResponse({ error: 'Failed to load project' }, 500);
  }
}
