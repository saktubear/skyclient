import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const SHARE_PREFIX = 'SKY1:';
const MAX_PAYLOAD_CHARS = 32768;
const TTL_SECONDS = 60 * 60 * 24 * 90; // 90 days
const CODE_REGEX = /^[A-HJ-NP-Z2-9]{6,7}$/;
const BASE64URL_REGEX = /^[A-Za-z0-9_-]+$/;

const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT_POST = 20;
const RATE_LIMIT_GET = 60;
const RATE_SALT = crypto.randomBytes(32);
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

const ALLOWED_ORIGINS = new Set([
  'https://skyclient.cyou',
  'https://www.skyclient.cyou',
]);

type VercelRequest = IncomingMessage & {
  method?: string;
  url?: string;
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
  headers: Record<string, string | string[] | undefined>;
};

type VercelResponse = ServerResponse & {
  status?: (code: number) => VercelResponse;
  json?: (data: unknown) => void;
};

function getHeaderString(req: VercelRequest, name: string): string {
  const val = req.headers[name];
  if (Array.isArray(val)) return (val[0] || '').trim();
  return typeof val === 'string' ? val.trim() : '';
}

function isAllowedOrigin(req: VercelRequest): { allowed: boolean; origin: string | null } {
  const origin = getHeaderString(req, 'origin');
  if (!origin) {
    // Non-browser clients (e.g., the desktop Java mod) omit the Origin header.
    return { allowed: true, origin: null };
  }
  if (ALLOWED_ORIGINS.has(origin)) {
    return { allowed: true, origin };
  }
  try {
    const parsedOrigin = new URL(origin);
    const reqHost = getHeaderString(req, 'x-forwarded-host') || getHeaderString(req, 'host');
    if (reqHost && parsedOrigin.host === reqHost.split(',')[0].trim()) {
      return { allowed: true, origin };
    }
  } catch {
    return { allowed: false, origin: null };
  }
  return { allowed: false, origin: null };
}

function applyCorsHeaders(res: VercelResponse, origin: string | null): void {
  res.setHeader('Vary', 'Origin');
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Max-Age', '600');
  }
}

function sendJson(res: VercelResponse, statusCode: number, data: unknown): void {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  const statusFn = res.status;
  const jsonFn = res.json;
  if (typeof statusFn === 'function' && typeof jsonFn === 'function') {
    statusFn.call(res, statusCode).json?.(data);
    return;
  }
  res.statusCode = statusCode;
  res.end(JSON.stringify(data));
}

function isBlockedHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) {
    return true;
  }
  // Block IPv4 loopback, private, link-local, and cloud metadata ranges
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const a = Number(ipv4[1]);
    const b = Number(ipv4[2]);
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    ) {
      return true;
    }
  }
  // Block IPv6 loopback, link-local, and unique local addresses
  if (
    host === '::1' ||
    host === '::' ||
    host.startsWith('fe80:') ||
    host.startsWith('fc') ||
    host.startsWith('fd')
  ) {
    return true;
  }
  return false;
}

function getRedisConfig(): { url: string; token: string } | null {
  const rawUrl = (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '').trim();
  const token = (process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
  if (!rawUrl || !token) return null;
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' || isBlockedHostname(parsed.hostname)) {
    return null;
  }
  return { url: `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, ''), token };
}

function getClientKey(req: VercelRequest): string {
  const rawIp = getHeaderString(req, 'x-forwarded-for').split(',')[0].trim() || req.socket?.remoteAddress || 'unknown';
  // Store only a salted SHA-256 digest in memory so no raw user IPs are retained.
  return crypto.createHmac('sha256', RATE_SALT).update(rawIp).digest('hex').slice(0, 24);
}

function checkRateLimit(bucketKey: string, max: number): boolean {
  const now = Date.now();
  if (rateBuckets.size > 5000) {
    for (const [k, v] of rateBuckets) {
      if (v.resetAt <= now) rateBuckets.delete(k);
    }
  }
  const existing = rateBuckets.get(bucketKey);
  if (!existing || existing.resetAt <= now) {
    rateBuckets.set(bucketKey, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (existing.count >= max) return false;
  existing.count += 1;
  return true;
}

function generateCode(length: number): string {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

function normalizeCode(raw: string | undefined): string {
  if (!raw) return '';
  return raw.toUpperCase().replace(/[\s-]+/g, '');
}

async function readJsonBody(req: VercelRequest): Promise<Record<string, unknown> | null> {
  if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    if (req.body.length > MAX_PAYLOAD_CHARS + 1024) return null;
    try {
      const parsed = JSON.parse(req.body);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : null;
    } catch {
      return null;
    }
  }

  const chunks: Buffer[] = [];
  let total = 0;
  const maxBytes = MAX_PAYLOAD_CHARS + 2048;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > maxBytes) return null;
    chunks.push(buf);
  }
  if (chunks.length === 0) return null;
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

async function redisCommand(
  cfg: { url: string; token: string },
  command: (string | number)[],
): Promise<{ ok: boolean; result: unknown }> {
  const resp = await fetch(cfg.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(command),
    signal: AbortSignal.timeout(5000),
  });
  if (!resp.ok) {
    throw new Error('Storage unavailable');
  }
  const data = (await resp.json()) as { result?: unknown; error?: string };
  if (data.error) {
    throw new Error('Storage command failed');
  }
  return { ok: true, result: data.result ?? null };
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  res.setHeader('Allow', 'GET, POST, OPTIONS');

  const originCheck = isAllowedOrigin(req);
  if (!originCheck.allowed) {
    sendJson(res, 403, { error: 'Origin not permitted.' });
    return;
  }
  applyCorsHeaders(res, originCheck.origin);

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  const cfg = getRedisConfig();
  if (!cfg) {
    sendJson(res, 503, { error: 'Short share code storage is not configured on the server.' });
    return;
  }

  const clientKey = getClientKey(req);

  if (req.method === 'GET') {
    if (!checkRateLimit(`get:${clientKey}`, RATE_LIMIT_GET)) {
      sendJson(res, 429, { error: 'Too many requests. Please try again in a moment.' });
      return;
    }

    let rawCode: string | undefined;
    if (req.query?.code) {
      rawCode = Array.isArray(req.query.code) ? req.query.code[0] : req.query.code;
    } else if (req.url) {
      const parsedUrl = new URL(req.url, 'https://skyclient.cyou');
      rawCode = parsedUrl.searchParams.get('code') ?? undefined;
    }

    const code = normalizeCode(rawCode);
    if (!CODE_REGEX.test(code)) {
      sendJson(res, 400, { error: 'Invalid share code format (expected 6-7 letters/numbers).' });
      return;
    }

    try {
      const out = await redisCommand(cfg, ['GET', `skyshare:${code}`]);
      if (typeof out.result !== 'string' || !out.result.startsWith(SHARE_PREFIX)) {
        sendJson(res, 404, { error: 'Share code not found or expired.' });
        return;
      }
      sendJson(res, 200, { code, payload: out.result });
    } catch {
      sendJson(res, 502, { error: 'Unable to reach share code storage.' });
    }
    return;
  }

  if (req.method === 'POST') {
    if (!checkRateLimit(`post:${clientKey}`, RATE_LIMIT_POST)) {
      sendJson(res, 429, { error: 'Too many share codes created. Please wait a minute.' });
      return;
    }

    const contentType = getHeaderString(req, 'content-type').toLowerCase();
    if (contentType && !contentType.includes('application/json') && !contentType.includes('text/plain')) {
      sendJson(res, 415, { error: 'Content-Type must be application/json.' });
      return;
    }

    const body = await readJsonBody(req);
    const rawPayload = body && typeof body.payload === 'string' ? body.payload.trim().replace(/\s+/g, '') : '';
    if (!rawPayload || !rawPayload.startsWith(SHARE_PREFIX)) {
      sendJson(res, 400, { error: 'Payload must be a valid SKY1: profile code.' });
      return;
    }
    if (rawPayload.length <= SHARE_PREFIX.length || rawPayload.length > MAX_PAYLOAD_CHARS) {
      sendJson(res, 400, { error: 'Profile payload size is out of bounds.' });
      return;
    }
    const encodedPart = rawPayload.slice(SHARE_PREFIX.length);
    if (!BASE64URL_REGEX.test(encodedPart)) {
      sendJson(res, 400, { error: 'Profile payload contains invalid characters.' });
      return;
    }

    try {
      let chosenCode = '';
      for (let attempt = 0; attempt < 8; attempt++) {
        const len = attempt < 5 ? 6 : 7;
        const candidate = generateCode(len);
        const saved = await redisCommand(cfg, ['SET', `skyshare:${candidate}`, rawPayload, 'NX', 'EX', TTL_SECONDS]);
        if (saved.result === 'OK') {
          chosenCode = candidate;
          break;
        }
      }
      if (!chosenCode) {
        sendJson(res, 503, { error: 'Could not allocate a unique short code. Try again.' });
        return;
      }
      sendJson(res, 201, { code: chosenCode, expiresInDays: 90 });
    } catch {
      sendJson(res, 502, { error: 'Unable to store share code right now.' });
    }
    return;
  }

  sendJson(res, 405, { error: 'Method not allowed.' });
}
