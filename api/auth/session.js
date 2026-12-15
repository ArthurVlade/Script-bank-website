import {
  getAdminPasscode,
  jsonResponse,
  verifyOwnerSession,
} from '../_lib/auth.js';
import { getStorageMode } from '../_lib/store.js';

export async function GET(request) {
  try {
    const passcode = getAdminPasscode();
    const configured = Boolean(passcode);
    const authenticated = configured ? verifyOwnerSession(request) : false;
    return jsonResponse({
      authenticated,
      configured,
      storageMode: getStorageMode(),
    });
  } catch (err) {
    console.error('Session check failed:', err);
    return jsonResponse(
      { authenticated: false, configured: false, error: 'Session check failed' },
      500
    );
  }
}
