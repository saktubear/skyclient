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
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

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

function sendJson(res: VercelResponse, statusCode: number, data: unknown): void {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const statusFn = res.status;
  const jsonFn = res.json;
  if (typeof statusFn === 'function' && typeof jsonFn === 'function') {
    statusFn.call(res, statusCode).json?.(data);
    return;
  }
  res.statusCode = statusCode;
  res.end(JSON.stringify(data));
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
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
  return { url: rawUrl.replace(/\/+$/, ''), token };
}

function getClientIp(req: VercelRequest): string {
  const xff = req.headers['x-forwarded-for'];
  const raw = Array.isArray(xff) ? xff[0] : xff;
  if (raw && typeof raw === 'string') {
    return raw.split(',')[0].trim() || 'unknown';
  }
  return req.socket?.remoteAddress || 'unknown';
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
  });
  if (!resp.ok) {
    throw new Error(`Storage error (${resp.status})`);
  }
  const data = (await resp.json()) as { result?: unknown; error?: string };
  if (data.error) {
    throw new Error('Storage command failed');
  }
  return { ok: true, result: data.result ?? null };
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  res.setHeader('Allow', 'GET, POST, OPTIONS');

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

  const ip = getClientIp(req);

  if (req.method === 'GET') {
    if (!checkRateLimit(`get:${ip}`, RATE_LIMIT_GET)) {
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
    if (!checkRateLimit(`post:${ip}`, RATE_LIMIT_POST)) {
      sendJson(res, 429, { error: 'Too many share codes created. Please wait a minute.' });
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
