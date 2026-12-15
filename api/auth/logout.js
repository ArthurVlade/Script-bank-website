import { clearOwnerCookie, jsonResponse } from '../_lib/auth.js';

export async function POST(request) {
  try {
    return jsonResponse(
      { authenticated: false },
      200,
      { 'Set-Cookie': clearOwnerCookie(request) }
    );
  } catch (err) {
    console.error('Logout error:', err);
    return jsonResponse({ authenticated: false }, 200);
  }
}
