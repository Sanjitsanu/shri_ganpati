import {
  INACTIVITY_TIMEOUT_MS,
  checkLoginRateLimit,
  isAuthConfigured,
  isPersistentStorageConfigured,
  verifyBearerSession,
} from '../../../server/adminService.ts';
import { StorageNotConfiguredError } from '../../../server/redisStore.ts';
import {
  type ServerlessRequest,
  type ServerlessResponse,
  applySecurityHeaders,
  getServerlessClientIp,
  methodNotAllowed,
  sendJson,
} from '../../../server/vercelHttp.ts';

export default async function handler(
  req: ServerlessRequest,
  res: ServerlessResponse
): Promise<void> {
  applySecurityHeaders(res, true);

  if (req.method !== 'GET') {
    methodNotAllowed(res, ['GET']);
    return;
  }

  try {
    if (!isPersistentStorageConfigured()) {
      sendJson(res, 200, {
        storageConfigured: false,
        storageError: new StorageNotConfiguredError().message,
        configured: false,
        authenticated: false,
        admin: null,
        inactivityTimeoutMs: INACTIVITY_TIMEOUT_MS,
        rateLimited: false,
        retryAfterSeconds: 0,
      });
      return;
    }

    const authHeader =
      typeof req.headers.authorization === 'string'
        ? req.headers.authorization
        : undefined;
    const [configured, session, rate] = await Promise.all([
      isAuthConfigured(),
      verifyBearerSession(authHeader, false),
      checkLoginRateLimit(getServerlessClientIp(req)),
    ]);

    sendJson(res, 200, {
      storageConfigured: true,
      storageError: null,
      configured,
      authenticated: Boolean(session),
      admin: session
        ? { slot: session.slot, username: session.username }
        : null,
      inactivityTimeoutMs: INACTIVITY_TIMEOUT_MS,
      rateLimited: !rate.allowed,
      retryAfterSeconds: rate.retryAfterSeconds,
    });
  } catch (err) {
    console.error('[api/admin/auth/status] Error:', err instanceof Error ? err.message : 'unknown');
    sendJson(res, 503, {
      storageConfigured: false,
      storageError:
        'Could not connect to persistent session storage. Verify UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN.',
      configured: false,
      authenticated: false,
      admin: null,
      inactivityTimeoutMs: INACTIVITY_TIMEOUT_MS,
      rateLimited: false,
      retryAfterSeconds: 0,
    });
  }
}
