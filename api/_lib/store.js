import crypto from 'node:crypto';
import { Redis } from '@upstash/redis';
import { hashPin, signStatelessPass, verifyStatelessPass } from './auth.js';

let cachedRedis = undefined;

function getRedisClient() {
  if (cachedRedis !== undefined) return cachedRedis;
  const url =
    process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '';
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '';
  if (url && token) {
    cachedRedis = new Redis({ url, token });
  } else {
    cachedRedis = null;
  }
  return cachedRedis;
}

export function getStorageMode() {
  return getRedisClient() ? 'redis' : 'stateless';
}

function normalizeScopePayload(input) {
  const rawScope = String(input?.scopeType || 'single');
  const validScopes = new Set(['single', 'selected', 'project', 'all']);
  const scopeType = validScopes.has(rawScope) ? rawScope : 'single';

  let grants = [];
  if (Array.isArray(input?.grants) && input.grants.length > 0) {
    grants = input.grants
      .filter((g) => g && typeof g.projectId === 'string' && g.projectId.trim())
      .map((g) => ({
        projectId: g.projectId.trim(),
        scriptIds: Array.isArray(g.scriptIds)
          ? [...new Set(g.scriptIds.map((x) => String(x).trim()).filter(Boolean))]
          : [],
      }));
  } else if (input?.projectId) {
    grants = [
      {
        projectId: String(input.projectId).trim(),
        scriptIds: Array.isArray(input.scriptIds)
          ? [...new Set(input.scriptIds.map((x) => String(x).trim()).filter(Boolean))]
          : [],
      },
    ];
  }

  if (scopeType === 'single' && grants.length > 0) {
    grants = [
      {
        projectId: grants[0].projectId,
        scriptIds: grants[0].scriptIds.slice(0, 1),
      },
    ];
  }

  return {
    scopeType,
    projectId: grants[0]?.projectId || null,
    scriptIds: grants[0]?.scriptIds || [],
    grants,
  };
}

function sanitizePassForOwner(pass) {
  if (!pass) return null;
  const { pinHash, ...rest } = pass;
  return {
    ...rest,
    hasPin: Boolean(pinHash),
  };
}

export async function createPass(input) {
  const label = String(input?.label || '').trim() || 'Client Viewer';
  const note = String(input?.note || '').trim();
  const { scopeType, projectId, scriptIds, grants } = normalizeScopePayload(input);

  if (scopeType !== 'all' && grants.length === 0) {
    throw new Error('Select at least one script or bank for this access link.');
  }
  if (
    (scopeType === 'single' || scopeType === 'selected') &&
    grants.every((g) => g.scriptIds.length === 0)
  ) {
    throw new Error('Select at least one script to share.');
  }

  const daysNum =
    input?.expiresInDays === null ||
    input?.expiresInDays === undefined ||
    input?.expiresInDays === '' ||
    input?.expiresInDays === 'never'
      ? null
      : Number(input.expiresInDays);
  const expiresAt =
    typeof daysNum === 'number' && Number.isFinite(daysNum) && daysNum > 0
      ? new Date(Date.now() + daysNum * 24 * 60 * 60 * 1000).toISOString()
      : null;

  const pinHash = input?.pin ? hashPin(String(input.pin)) : null;
  const allowDownload = input?.allowDownload !== false;
  const id = crypto.randomBytes(9).toString('base64url');
  const createdAt = new Date().toISOString();

  const passObj = {
    id,
    label,
    note,
    scopeType,
    projectId,
    scriptIds,
    grants,
    allowDownload,
    pinHash,
    createdAt,
    expiresAt,
    revoked: false,
    views: 0,
    lastAccessedAt: null,
  };

  const redis = getRedisClient();
  if (redis) {
    await redis.set(`sh:pass:${id}`, passObj);
    const list = (await redis.get('sh:passes:list')) || [];
    const nextList = [id, ...list.filter((x) => x !== id)].slice(0, 500);
    await redis.set('sh:passes:list', nextList);
    return {
      mode: 'redis',
      token: id,
      pass: sanitizePassForOwner(passObj),
    };
  }

  const token = signStatelessPass(passObj);
  return {
    mode: 'stateless',
    token,
    pass: {
      ...sanitizePassForOwner(passObj),
      token,
    },
  };
}

export async function listPasses() {
  const redis = getRedisClient();
  if (!redis) {
    return { mode: 'stateless', passes: [] };
  }
  const ids = (await redis.get('sh:passes:list')) || [];
  if (!Array.isArray(ids) || ids.length === 0) {
    return { mode: 'redis', passes: [] };
  }
  const records = await Promise.all(ids.map((id) => redis.get(`sh:pass:${id}`)));
  const passes = records
    .filter(Boolean)
    .map((p) => sanitizePassForOwner({ ...p, token: p.id }));
  return { mode: 'redis', passes };
}

export async function resolveToken(token) {
  if (!token || typeof token !== 'string') return null;
  const redis = getRedisClient();

  if (token.startsWith('s1.')) {
    const decoded = verifyStatelessPass(token);
    if (!decoded) return null;
    if (redis) {
      try {
        const isRevoked = await redis.get(`sh:revoked:${decoded.id}`);
        if (isRevoked) {
          return { pass: { ...decoded, revoked: true }, isRedisRecord: false };
        }
      } catch (err) {
        console.error('Redis revocation check warning:', err);
      }
    }
    return { pass: decoded, isRedisRecord: false };
  }

  if (!redis) return null;
  const stored = await redis.get(`sh:pass:${token}`);
  if (!stored) return null;
  return { pass: stored, isRedisRecord: true };
}

export async function updatePass(id, patch) {
  const redis = getRedisClient();
  if (!redis) {
    const err = new Error(
      'Individual link editing requires Upstash Redis linked in Vercel Storage.'
    );
    err.status = 501;
    throw err;
  }
  const existing = await redis.get(`sh:pass:${id}`);
  if (!existing) {
    const err = new Error('Access pass not found');
    err.status = 404;
    throw err;
  }

  const updated = { ...existing };
  if (typeof patch?.label === 'string' && patch.label.trim()) {
    updated.label = patch.label.trim();
  }
  if (typeof patch?.note === 'string') {
    updated.note = patch.note.trim();
  }
  if (typeof patch?.revoked === 'boolean') {
    updated.revoked = patch.revoked;
  }
  if (typeof patch?.allowDownload === 'boolean') {
    updated.allowDownload = patch.allowDownload;
  }
  if (patch?.scopeType || patch?.grants || patch?.projectId || patch?.scriptIds) {
    const norm = normalizeScopePayload({
      scopeType: patch.scopeType || updated.scopeType,
      projectId: patch.projectId ?? updated.projectId,
      scriptIds: patch.scriptIds ?? updated.scriptIds,
      grants: patch.grants ?? updated.grants,
    });
    updated.scopeType = norm.scopeType;
    updated.projectId = norm.projectId;
    updated.scriptIds = norm.scriptIds;
    updated.grants = norm.grants;
  }
  if (patch?.clearPin) {
    updated.pinHash = null;
  } else if (typeof patch?.pin === 'string' && patch.pin.trim()) {
    updated.pinHash = hashPin(patch.pin.trim());
  }
  if (patch?.expiresInDays !== undefined) {
    if (patch.expiresInDays === null || patch.expiresInDays === 'never' || patch.expiresInDays === '') {
      updated.expiresAt = null;
    } else {
      const d = Number(patch.expiresInDays);
      if (Number.isFinite(d) && d > 0) {
        updated.expiresAt = new Date(Date.now() + d * 24 * 60 * 60 * 1000).toISOString();
      }
    }
  }

  await redis.set(`sh:pass:${id}`, updated);
  return sanitizePassForOwner({ ...updated, token: id });
}

export async function revokePass(id) {
  const redis = getRedisClient();
  if (!redis) {
    const err = new Error(
      'One-click individual revocation requires Upstash Redis linked in Vercel Storage. In zero-database mode, rotate ADMIN_PASSCODE / SCRIPT_BANK_SECRET or bump TOKEN_VERSION in Vercel to invalidate all signed links.'
    );
    err.status = 501;
    throw err;
  }
  const existing = await redis.get(`sh:pass:${id}`);
  if (!existing) {
    // Also support blacklisting stateless pass IDs if present
    await redis.set(`sh:revoked:${id}`, true);
    return { id, revoked: true };
  }
  existing.revoked = true;
  await redis.set(`sh:pass:${id}`, existing);
  await redis.set(`sh:revoked:${id}`, true);
  return sanitizePassForOwner({ ...existing, token: id });
}

export async function recordPassView(id) {
  const redis = getRedisClient();
  if (!redis || !id) return;
  try {
    const existing = await redis.get(`sh:pass:${id}`);
    if (!existing) return;
    existing.views = (existing.views || 0) + 1;
    existing.lastAccessedAt = new Date().toISOString();
    await redis.set(`sh:pass:${id}`, existing);
  } catch (err) {
    console.error('Failed to record share pass view:', err);
  }
}
