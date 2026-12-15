import { jsonResponse, verifyOwnerSession } from '../_lib/auth.js';
import { getProjectsCatalog, getProjectsIndex } from '../_lib/data.js';

export async function GET(request) {
  try {
    if (!verifyOwnerSession(request)) {
      return jsonResponse(
        { error: 'unauthorized', message: 'Owner login required.' },
        401
      );
    }
    const url = new URL(request.url);
    const includeCatalog = url.searchParams.get('includeCatalog') === '1';
    const projects = getProjectsIndex();
    if (includeCatalog) {
      return jsonResponse({ projects, catalog: getProjectsCatalog() });
    }
    return jsonResponse({ projects });
  } catch (err) {
    console.error('Projects list error:', err);
    return jsonResponse({ error: 'Failed to load projects' }, 500);
  }
}
