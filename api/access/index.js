import { metric } from '@vercel/functions';
import { jsonResponse, verifyOwnerSession } from '../_lib/auth.js';
import { createPass, getStorageMode, listPasses } from '../_lib/store.js';

export async function GET(request) {
  try {
    if (!verifyOwnerSession(request)) {
      return jsonResponse(
        { error: 'unauthorized', message: 'Owner login required.' },
        401
      );
    }
    const result = await listPasses();
    return jsonResponse({
      storageMode: result.mode,
      passes: result.passes,
    });
  } catch (err) {
    console.error('List access passes error:', err);
    return jsonResponse({ error: 'Failed to list access passes' }, 500);
  }
}

export async function POST(request) {
  try {
    if (!verifyOwnerSession(request)) {
      return jsonResponse(
        { error: 'unauthorized', message: 'Owner login required.' },
        401
      );
    }
    let body = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }

    const created = await createPass(body);
    metric('access.pass_created', 1, {
      scope: created.pass.scopeType,
      mode: created.mode,
    });

    return jsonResponse(
      {
        storageMode: created.mode,
        pass: created.pass,
        token: created.token,
        sharePath: `/s/${encodeURIComponent(created.token)}`,
      },
      201
    );
  } catch (err) {
    console.error('Create access pass error:', err);
    const status = err?.status || 400;
    return jsonResponse(
      { error: err?.message || 'Failed to create access link', storageMode: getStorageMode() },
      status
    );
  }
}
