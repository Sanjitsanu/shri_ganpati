import { Redis } from '@upstash/redis';

export class StorageNotConfiguredError extends Error {
  readonly status = 503;

  constructor(
    message = 'Persistent session storage (Upstash Redis) is not configured. Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN in Vercel Project Settings → Environment Variables.'
  ) {
    super(message);
    this.name = 'StorageNotConfiguredError';
  }
}

function resolveRedisEnv(): { url: string; token: string } {
  const url = (
    process.env.UPSTASH_REDIS_REST_URL ||
    process.env.KV_REST_API_URL ||
    ''
  ).trim();
  const token = (
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.KV_REST_API_TOKEN ||
    ''
  ).trim();
  return { url, token };
}

export function isRedisConfigured(): boolean {
  const { url, token } = resolveRedisEnv();
  return Boolean(url && token);
}

let cachedKey = '';
let cachedClient: Redis | null = null;

export function getRedisClient(): Redis {
  const { url, token } = resolveRedisEnv();
  if (!url || !token) {
    throw new StorageNotConfiguredError();
  }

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
