import {
  INACTIVITY_TIMEOUT_MS,
  checkLoginRateLimit,
  isAuthConfigured,
  verifyBearerSession,
} from '../../../server/adminService.ts';
import { validateRedisConfig } from '../../../server/redisStore.ts';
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
    const configCheck = validateRedisConfig();
    if (!configCheck.valid) {
      sendJson(res, 200, {
        storageConfigured: false,
        storageError: configCheck.reason,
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
    const rawMsg = err instanceof Error ? err.message : '';
    console.error('[api/admin/auth/status] Error:', rawMsg || 'unknown');

    const hint = /unauthorized|token|401|forbidden/i.test(rawMsg)
      ? 'Upstash Redis rejected the request (invalid UPSTASH_REDIS_REST_TOKEN). Copy the exact REST Token from Upstash → Details → REST API, update Vercel Environment Variables, and Redeploy.'
      : 'Could not connect to Upstash Redis. Verify UPSTASH_REDIS_REST_URL (must be https://... from REST API tab) and UPSTASH_REDIS_REST_TOKEN in Vercel → Settings → Environment Variables, then Redeploy.';

    sendJson(res, 503, {
      storageConfigured: false,
      storageError: hint,
      configured: false,
      authenticated: false,
      admin: null,
      inactivityTimeoutMs: INACTIVITY_TIMEOUT_MS,
      rateLimited: false,
      retryAfterSeconds: 0,
    });
  }
}
