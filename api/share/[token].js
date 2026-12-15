import { metric } from '@vercel/functions';
import {
  createPinCookie,
  jsonResponse,
  verifyPin,
  verifyPinCookie,
} from '../_lib/auth.js';
import { filterDataForPass } from '../_lib/data.js';
import { recordPassView, resolveToken } from '../_lib/store.js';

function extractToken(request) {
  const url = new URL(request.url);
  const parts = url.pathname.split('/').filter(Boolean);
  const idx = parts.indexOf('share');
  if (idx >= 0 && parts[idx + 1]) {
    try {
      return decodeURIComponent(parts[idx + 1]);
    } catch {
      return parts[idx + 1];
    }
  }
  return null;
}

async function handleShareRequest(request, isPinSubmit) {
  try {
    const token = extractToken(request);
    if (!token) {
      return jsonResponse({ error: 'not_found', message: 'Invalid share link.' }, 404);
    }

    const resolved = await resolveToken(token);
    if (!resolved || !resolved.pass) {
      metric('share.link_viewed', 1, { outcome: 'not_found' });
      return jsonResponse(
        {
          error: 'not_found',
          message: 'This share link does not exist or its signature is no longer valid.',
        },
        404
      );
    }

    const { pass, isRedisRecord } = resolved;

    if (pass.revoked) {
      metric('share.link_viewed', 1, { outcome: 'revoked' });
      return jsonResponse(
        { error: 'revoked', message: 'This access link has been revoked by the owner.' },
        403
      );
    }

    if (pass.expiresAt && new Date(pass.expiresAt).getTime() < Date.now()) {
      metric('share.link_viewed', 1, { outcome: 'expired' });
      return jsonResponse(
        { error: 'expired', message: 'This access link has expired.' },
        410
      );
    }

    const extraHeaders = {};
    if (pass.pinHash) {
      if (isPinSubmit) {
        let body = {};
        try {
          body = await request.json();
        } catch {
          body = {};
        }
        const suppliedPin = String(body?.pin || '').trim();
        if (!suppliedPin || !verifyPin(suppliedPin, pass.pinHash)) {
          metric('share.link_viewed', 1, { outcome: 'bad_pin' });
          return jsonResponse(
            {
              error: 'invalid_pin',
              pinRequired: true,
              label: pass.label,
              message: 'Incorrect PIN code. Please try again.',
            },
            401
          );
        }
        extraHeaders['Set-Cookie'] = createPinCookie(pass.id, request);
      } else if (!verifyPinCookie(request, pass.id)) {
        return jsonResponse(
          {
            pinRequired: true,
            label: pass.label,
          },
          401
        );
      }
    }

    const filtered = filterDataForPass(pass);
    if (!filtered.project) {
      return jsonResponse(
        {
          error: 'empty_scope',
          message: 'The scripts assigned to this share link could not be found.',
        },
        404
      );
    }

    if (isRedisRecord) {
      await recordPassView(pass.id);
    }

    metric('share.link_viewed', 1, {
      outcome: 'success',
      scope: pass.scopeType,
    });

    return jsonResponse(
      {
        pass: {
          id: pass.id,
          label: pass.label,
          scopeType: pass.scopeType,
          expiresAt: pass.expiresAt,
          allowDownload: pass.allowDownload !== false,
        },
        project: filtered.project,
        projects: filtered.projects,
      },
      200,
      extraHeaders
    );
  } catch (err) {
    console.error('Share pass resolution error:', err);
    metric('share.link_viewed', 1, { outcome: 'error' });
    return jsonResponse({ error: 'Failed to open shared script link.' }, 500);
  }
}

export async function GET(request) {
  return handleShareRequest(request, false);
}

export async function POST(request) {
  return handleShareRequest(request, true);
}
