import { Redis } from '@upstash/redis';

export class StorageNotConfiguredError extends Error {
  readonly status = 503;

  constructor(
    message = 'Persistent session storage (Upstash Redis) is not configured. Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN in Environment Variables / Secrets, then Redeploy.'
  ) {
    super(message);
    this.name = 'StorageNotConfiguredError';
  }
}

function stripWrappingQuotes(raw: string): string {
  let val = raw.trim();
  if (
    (val.startsWith('"') && val.endsWith('"')) ||
    (val.startsWith("'") && val.endsWith("'"))
  ) {
    val = val.slice(1, -1).trim();
  }
  return val;
}

function sanitizeEnvValue(raw: string, prefixes: string[]): string {
  let val = stripWrappingQuotes(raw);
  for (const prefix of prefixes) {
    if (val.toLowerCase().startsWith(prefix.toLowerCase())) {
      val = stripWrappingQuotes(val.slice(prefix.length));
    }
  }
  return val;
}

function resolveRedisEnv(): { url: string; token: string } {
  const url = sanitizeEnvValue(
    process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '',
    ['UPSTASH_REDIS_REST_URL=', 'KV_REST_API_URL=']
  );
  const token = sanitizeEnvValue(
    process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '',
    ['UPSTASH_REDIS_REST_TOKEN=', 'KV_REST_API_TOKEN=', 'Bearer ']
  );
  return { url, token };
}

export function classifyRedisConnectionError(err: unknown): string {
  const rawMsg = err instanceof Error ? err.message : '';
  if (/wrongpass|unauthorized|http_unauthorized|401|forbidden/i.test(rawMsg)) {
    return 'Upstash Redis rejected UPSTASH_REDIS_REST_TOKEN (WRONGPASS: invalid auth token). Open Upstash Console → your database → REST API tab, copy the exact UPSTASH_REDIS_REST_TOKEN value (NOT the Read-Only token and NOT the rediss:// CLI password), update it in Environment Variables / Secrets, and restart/redeploy.';
  }
  return 'Could not connect to Upstash Redis. Verify UPSTASH_REDIS_REST_URL (https://... from REST API tab) and UPSTASH_REDIS_REST_TOKEN from the same Upstash database, then restart/redeploy.';
}

export function validateRedisConfig(): { valid: boolean; reason: string | null } {
  const { url, token } = resolveRedisEnv();
  if (!url && !token) {
    return {
      valid: false,
      reason:
        'UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are not set in Environment Variables / Secrets (or Redeploy after adding them).',
    };
  }
  if (!url) {
    return {
      valid: false,
      reason:
        'UPSTASH_REDIS_REST_URL is missing in Environment Variables / Secrets.',
    };
  }
  if (!token) {
    return {
      valid: false,
      reason:
        'UPSTASH_REDIS_REST_TOKEN is missing in Environment Variables / Secrets.',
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
