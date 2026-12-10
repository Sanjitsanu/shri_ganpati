import {
  appendActivityEvent,
  getActivityEvents,
} from '../../server/adminService.ts';
import {
  type ServerlessRequest,
  type ServerlessResponse,
  applySecurityHeaders,
  methodNotAllowed,
  readJsonBody,
  requireServerlessAdmin,
  sendJson,
} from '../../server/vercelHttp.ts';

export default async function handler(
  req: ServerlessRequest,
  res: ServerlessResponse
): Promise<void> {
  applySecurityHeaders(res, true);

  if (req.method !== 'GET' && req.method !== 'POST') {
    methodNotAllowed(res, ['GET', 'POST']);
    return;
  }

  try {
    const admin = await requireServerlessAdmin(req, res, true);
    if (!admin) return;

    if (req.method === 'GET') {
      const events = await getActivityEvents();
      sendJson(res, 200, { events });
      return;
    }

    const body = await readJsonBody(req);
    const action =
      typeof body.action === 'string' && body.action.trim()
        ? body.action.trim()
        : 'CATALOG_UPDATE';
    const detail = typeof body.detail === 'string' ? body.detail.trim() : '';

    const event = await appendActivityEvent(
      admin.slot,
      admin.username,
      action,
      detail
    );
    sendJson(res, 201, { event });
  } catch {
    sendJson(res, 503, { error: 'Activity service temporarily unavailable.' });
  }
}
