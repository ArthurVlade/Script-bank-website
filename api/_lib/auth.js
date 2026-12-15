import crypto from 'node:crypto';

let loggedDevFallback = false;

export function getAdminPasscode() {
  const envPass = process.env.ADMIN_PASSCODE;
  if (envPass && String(envPass).trim().length > 0) {
    return String(envPass).trim();
  }
  const isProd =
    process.env.VERCEL === '1' ||
    process.env.VERCEL === 'true' ||
    process.env.NODE_ENV === 'production';
  if (isProd) {
    return null;
  }
  if (!loggedDevFallback) {
    loggedDevFallback = true;
    console.log(
      '[ScriptHouse Auth] ADMIN_PASSCODE unset in local dev — using fallback passcode "scripthouse-dev"'
    );
  }
  return 'scripthouse-dev';
}

export function getSigningSecret() {
  const envSecret = process.env.SCRIPT_BANK_SECRET;
  if (envSecret && String(envSecret).trim().length > 0) {
    return String(envSecret).trim();
  }
  const passcode = getAdminPasscode();
  if (!passcode) return null;
  return crypto
    .createHmac('sha256', 'scripthouse-signing-key-v1')
    .update(passcode)
    .digest('hex');
}

export function getTokenVersion() {
  return String(process.env.TOKEN_VERSION || '1');
}

export function timingSafeEqualStr(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const da = crypto.createHash('sha256').update(a).digest();
  const db = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(da, db);
}

function toBase64Url(bufOrStr) {
  return Buffer.from(bufOrStr).toString('base64url');
}

function fromBase64Url(str) {
  return Buffer.from(str, 'base64url').toString('utf8');
}

function hmacSign(dataStr, secret) {
  return crypto.createHmac('sha256', secret).update(dataStr).digest('base64url');
}

export function parseCookies(request) {
  const header = request?.headers?.get?.('cookie') || '';
  const cookies = {};
  if (!header) return cookies;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const name = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      cookies[name] = decodeURIComponent(val);
    } catch {
      cookies[name] = val;
    }
  }
  return cookies;
}

export function isSecureRequest(request) {
  if (process.env.VERCEL === '1' || process.env.VERCEL === 'true') return true;
  try {
    const u = new URL(request.url);
    return u.protocol === 'https:';
  } catch {
    return false;
  }
}

function formatCookie(name, value, maxAgeSec, request) {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    `Max-Age=${maxAgeSec}`,
  ];
  if (isSecureRequest(request)) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function createOwnerCookie(request) {
  const secret = getSigningSecret();
  if (!secret) throw new Error('Server auth secret is not configured');
  const now = Date.now();
  const maxAge = 60 * 60 * 24 * 7; // 7 days
  const payloadObj = {
    v: getTokenVersion(),
    role: 'owner',
    iat: now,
    exp: now + maxAge * 1000,
  };
  const encoded = toBase64Url(JSON.stringify(payloadObj));
  const sig = hmacSign(encoded, secret);
  return formatCookie('sh_owner_session', `${encoded}.${sig}`, maxAge, request);
}

export function clearOwnerCookie(request) {
  return formatCookie('sh_owner_session', '', 0, request);
}

export function verifyOwnerSession(request) {
  const secret = getSigningSecret();
  if (!secret) return false;
  const cookies = parseCookies(request);
  const raw = cookies.sh_owner_session;
  if (!raw || typeof raw !== 'string') return false;
  const dot = raw.indexOf('.');
  if (dot <= 0) return false;
  const encoded = raw.slice(0, dot);
  const sig = raw.slice(dot + 1);
  const expectedSig = hmacSign(encoded, secret);
  if (!timingSafeEqualStr(sig, expectedSig)) return false;
  try {
    const parsed = JSON.parse(fromBase64Url(encoded));
    if (!parsed || parsed.role !== 'owner') return false;
    if (String(parsed.v) !== getTokenVersion()) return false;
    if (typeof parsed.exp !== 'number' || Date.now() > parsed.exp) return false;
    return true;
  } catch {
    return false;
  }
}

export function hashPin(pin) {
  const clean = String(pin || '').trim();
  if (!clean) return null;
  const salt = crypto.randomBytes(8).toString('hex');
  const derived = crypto.scryptSync(clean, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPin(pin, storedHash) {
  if (!storedHash || typeof storedHash !== 'string') return false;
  const idx = storedHash.indexOf(':');
  if (idx <= 0) return false;
  const salt = storedHash.slice(0, idx);
  const expectedHex = storedHash.slice(idx + 1);
  const clean = String(pin || '').trim();
  if (!clean) return false;
  const actualBuf = crypto.scryptSync(clean, salt, 32);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function createPinCookie(passId, request) {
  const secret = getSigningSecret();
  if (!secret) throw new Error('Signing secret missing');
  const maxAge = 60 * 60 * 24; // 24 hours
  const payloadObj = {
    v: getTokenVersion(),
    passId,
    exp: Date.now() + maxAge * 1000,
  };
  const encoded = toBase64Url(JSON.stringify(payloadObj));
  const sig = hmacSign(`pin:${encoded}`, secret);
  return formatCookie(`sh_pin_${passId}`, `${encoded}.${sig}`, maxAge, request);
}

export function verifyPinCookie(request, passId) {
  const secret = getSigningSecret();
  if (!secret) return false;
  const cookies = parseCookies(request);
  const raw = cookies[`sh_pin_${passId}`];
  if (!raw || typeof raw !== 'string') return false;
  const dot = raw.indexOf('.');
  if (dot <= 0) return false;
  const encoded = raw.slice(0, dot);
  const sig = raw.slice(dot + 1);
  const expectedSig = hmacSign(`pin:${encoded}`, secret);
  if (!timingSafeEqualStr(sig, expectedSig)) return false;
  try {
    const parsed = JSON.parse(fromBase64Url(encoded));
    if (!parsed || parsed.passId !== passId) return false;
    if (String(parsed.v) !== getTokenVersion()) return false;
    if (typeof parsed.exp !== 'number' || Date.now() > parsed.exp) return false;
    return true;
  } catch {
    return false;
  }
}

export function signStatelessPass(payload) {
  const secret = getSigningSecret();
  if (!secret) throw new Error('Server secret is not configured');
  const dataObj = {
    v: getTokenVersion(),
    id: payload.id,
    label: payload.label,
    note: payload.note || '',
    scopeType: payload.scopeType,
    projectId: payload.projectId || null,
    scriptIds: payload.scriptIds || [],
    grants: payload.grants || [],
    allowDownload: payload.allowDownload !== false,
    pinHash: payload.pinHash || null,
    createdAt: payload.createdAt,
    exp: payload.expiresAt ? new Date(payload.expiresAt).getTime() : null,
  };
  const body = toBase64Url(JSON.stringify(dataObj));
  const sig = hmacSign(`pass:${body}`, secret);
  return `s1.${body}.${sig}`;
}

export function verifyStatelessPass(token) {
  const secret = getSigningSecret();
  if (!secret || typeof token !== 'string' || !token.startsWith('s1.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, body, sig] = parts;
  const expectedSig = hmacSign(`pass:${body}`, secret);
  if (!timingSafeEqualStr(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(fromBase64Url(body));
    if (!parsed || String(parsed.v) !== getTokenVersion()) return null;
    if (!parsed.id || !parsed.scopeType) return null;
    return {
      id: parsed.id,
      label: parsed.label || 'Shared Viewer',
      note: parsed.note || '',
      scopeType: parsed.scopeType,
      projectId: parsed.projectId || null,
      scriptIds: Array.isArray(parsed.scriptIds) ? parsed.scriptIds : [],
      grants: Array.isArray(parsed.grants) ? parsed.grants : [],
      allowDownload: parsed.allowDownload !== false,
      pinHash: parsed.pinHash || null,
      createdAt: parsed.createdAt || null,
      expiresAt: parsed.exp ? new Date(parsed.exp).toISOString() : null,
      revoked: false,
      views: null,
      lastAccessedAt: null,
    };
  } catch {
    return null;
  }
}

export function jsonResponse(data, status = 200, extraHeaders = {}) {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store, private',
    'X-Robots-Tag': 'noindex, nofollow',
  });
  for (const [k, v] of Object.entries(extraHeaders || {})) {
    if (Array.isArray(v)) {
      for (const item of v) headers.append(k, item);
    } else if (v !== undefined && v !== null) {
      headers.set(k, String(v));
    }
  }
  return new Response(JSON.stringify(data), { status, headers });
}
