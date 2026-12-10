import { getStoredOrders } from '../../../server/adminService.ts';
import {
  type ServerlessRequest,
  type ServerlessResponse,
  applySecurityHeaders,
  methodNotAllowed,
  requireServerlessAdmin,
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
    const admin = await requireServerlessAdmin(req, res, true);
    if (!admin) return;

    const orders = await getStoredOrders();
    sendJson(res, 200, { orders });
  } catch {
    sendJson(res, 503, { error: 'Orders service temporarily unavailable.' });
  }
}
