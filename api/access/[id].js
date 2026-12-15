import { metric } from '@vercel/functions';
import { jsonResponse, verifyOwnerSession } from '../_lib/auth.js';
import { revokePass, updatePass } from '../_lib/store.js';

function extractPassId(request) {
  const url = new URL(request.url);
  const parts = url.pathname.split('/').filter(Boolean);
  const idx = parts.indexOf('access');
  if (idx >= 0 && parts[idx + 1]) {
    try {
      return decodeURIComponent(parts[idx + 1]);
    } catch {
      return parts[idx + 1];
    }
  }
  return null;
}

export async function PATCH(request) {
  try {
    if (!verifyOwnerSession(request)) {
      return jsonResponse(
        { error: 'unauthorized', message: 'Owner login required.' },
        401
      );
    }
    const id = extractPassId(request);
    if (!id) return jsonResponse({ error: 'Missing pass id' }, 400);

    let body = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }

    const updated = await updatePass(id, body);
    return jsonResponse({ pass: updated });
  } catch (err) {
    console.error('Update access pass error:', err);
    return jsonResponse(
      { error: err?.message || 'Failed to update access pass' },
      err?.status || 500
    );
  }
}

export async function DELETE(request) {
  try {
    if (!verifyOwnerSession(request)) {
      return jsonResponse(
        { error: 'unauthorized', message: 'Owner login required.' },
        401
      );
    }
    const id = extractPassId(request);
    if (!id) return jsonResponse({ error: 'Missing pass id' }, 400);

    const revoked = await revokePass(id);
    metric('access.pass_revoked', 1, { outcome: 'success' });
    return jsonResponse({ pass: revoked });
  } catch (err) {
    console.error('Revoke access pass error:', err);
    metric('access.pass_revoked', 1, { outcome: 'error' });
    return jsonResponse(
      { error: err?.message || 'Failed to revoke access pass' },
      err?.status || 500
    );
  }
}
