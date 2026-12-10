import { authenticateAdmin } from '../../../server/adminService.ts';
import { classifyRedisConnectionError } from '../../../server/redisStore.ts';
import {
  type ServerlessRequest,
  type ServerlessResponse,
  applySecurityHeaders,
  getServerlessClientIp,
  methodNotAllowed,
  readJsonBody,
  sendJson,
} from '../../../server/vercelHttp.ts';

export default async function handler(
  req: ServerlessRequest,
  res: ServerlessResponse
): Promise<void> {
  applySecurityHeaders(res, true);

  if (req.method !== 'POST') {
    methodNotAllowed(res, ['POST']);
    return;
  }

  try {
    const body = await readJsonBody(req);
    const username = typeof body.username === 'string' ? body.username : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!username.trim() || !password) {
      sendJson(res, 400, { error: 'Username and password are required.' });
      return;
    }

    const result = await authenticateAdmin(
      username,
      password,
      getServerlessClientIp(req)
    );
    if (!result.ok) {
      sendJson(res, result.status, {
        error: result.error,
        retryAfterSeconds: result.retryAfterSeconds,
      });
      return;
    }

    sendJson(res, 200, {
      token: result.token,
      admin: result.admin,
      inactivityTimeoutMs: result.inactivityTimeoutMs,
    });
  } catch (err) {
    console.warn('[api/admin/auth/login] Storage error:', err instanceof Error ? err.message : 'unknown');
    sendJson(res, 503, {
      error: classifyRedisConnectionError(err),
    });
  }
}
