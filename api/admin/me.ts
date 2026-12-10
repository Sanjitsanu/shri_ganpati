import { INACTIVITY_TIMEOUT_MS } from '../../server/adminService.ts';
import {
  type ServerlessRequest,
  type ServerlessResponse,
  applySecurityHeaders,
  methodNotAllowed,
  requireServerlessAdmin,
  sendJson,
} from '../../server/vercelHttp.ts';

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
    // Read-only check: must NOT extend server-side idle timeout
    const admin = await requireServerlessAdmin(req, res, false);
    if (!admin) return;

    sendJson(res, 200, {
      admin: { slot: admin.slot, username: admin.username },
      inactivityTimeoutMs: INACTIVITY_TIMEOUT_MS,
      lastActivityAt: admin.lastActivityAt,
    });
  } catch {
    sendJson(res, 503, { error: 'Session verification unavailable.' });
  }
}
