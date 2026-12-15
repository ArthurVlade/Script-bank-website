import { metric } from '@vercel/functions';
import {
  createOwnerCookie,
  getAdminPasscode,
  jsonResponse,
  timingSafeEqualStr,
} from '../_lib/auth.js';
import { getStorageMode } from '../_lib/store.js';

export async function POST(request) {
  try {
    const expectedPasscode = getAdminPasscode();
    if (!expectedPasscode) {
      metric('auth.owner_login', 1, { outcome: 'unconfigured' });
      return jsonResponse(
        {
          error: 'server_unconfigured',
          message:
            'ADMIN_PASSCODE is not configured in Vercel Environment Variables yet.',
        },
        503
      );
    }

    let body = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }

    const supplied = String(body?.passcode || '').trim();
    if (!supplied || !timingSafeEqualStr(supplied, expectedPasscode)) {
      metric('auth.owner_login', 1, { outcome: 'invalid' });
      return jsonResponse(
        { error: 'invalid_passcode', message: 'Incorrect owner passcode.' },
        401
      );
    }

    const cookieHeader = createOwnerCookie(request);
    metric('auth.owner_login', 1, { outcome: 'success' });
    return jsonResponse(
      {
        authenticated: true,
        configured: true,
        storageMode: getStorageMode(),
      },
      200,
      { 'Set-Cookie': cookieHeader }
    );
  } catch (err) {
    console.error('Owner login error:', err);
    metric('auth.owner_login', 1, { outcome: 'error' });
    return jsonResponse({ error: 'Login failed' }, 500);
  }
}
