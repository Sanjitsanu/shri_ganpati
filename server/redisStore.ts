import { Redis } from '@upstash/redis';

export class StorageNotConfiguredError extends Error {
  readonly status = 503;

  constructor(
    message = 'Persistent session storage (Upstash Redis) is not configured. Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN in Vercel Project Settings → Environment Variables, then Redeploy.'
  ) {
    super(message);
    this.name = 'StorageNotConfiguredError';
  }
}

function stripWrappingQuotes(raw: string): string {
  const trimmed = raw.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function resolveRedisEnv(): { url: string; token: string } {
  const url = stripWrappingQuotes(
    process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || ''
  );
  const token = stripWrappingQuotes(
    process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || ''
  );
  return { url, token };
}

export function validateRedisConfig(): { valid: boolean; reason: string | null } {
  const { url, token } = resolveRedisEnv();
  if (!url && !token) {
    return {
      valid: false,
      reason:
        'UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are not set in Vercel Environment Variables (or click Redeploy after adding them).',
    };
  }
  if (!url) {
    return {
      valid: false,
      reason:
        'UPSTASH_REDIS_REST_URL is missing in Environment Variables (or click Redeploy after adding it).',
    };
  }
  if (!token) {
    return {
      valid: false,
      reason:
        'UPSTASH_REDIS_REST_TOKEN is missing in Environment Variables (or click Redeploy after adding it).',
    };
  }
  if (url.startsWith('redis://') || url.startsWith('rediss://')) {
    return {
      valid: false,
      reason:
        'UPSTASH_REDIS_REST_URL starts with redis:// or rediss://. Open Upstash Console → your database → REST API tab and copy the https://... REST URL instead.',
    };
  }
  if (!url.startsWith('https://') && !url.startsWith('http://')) {
    return {
      valid: false,
      reason:
        'UPSTASH_REDIS_REST_URL must be a valid https:// REST API URL from Upstash Console → REST API.',
    };
  }
  return { valid: true, reason: null };
}

export function isRedisConfigured(): boolean {
  return validateRedisConfig().valid;
}

let cachedKey = '';
let cachedClient: Redis | null = null;

export function getRedisClient(): Redis {
  const check = validateRedisConfig();
  if (!check.valid) {
    throw new StorageNotConfiguredError(check.reason || undefined);
  }

  const { url, token } = resolveRedisEnv();
  const nextKey = `${url}::${token}`;
  if (!cachedClient || cachedKey !== nextKey) {
    cachedClient = new Redis({
      url,
      token,
      automaticDeserialization: false,
    });
    cachedKey = nextKey;
  }

  return cachedClient;
}
