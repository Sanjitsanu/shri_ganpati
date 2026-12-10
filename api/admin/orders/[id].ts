import {
  appendActivityEvent,
  deleteStoredOrder,
  updateStoredOrderStatus,
} from '../../../server/adminService.ts';
import {
  type ServerlessRequest,
  type ServerlessResponse,
  applySecurityHeaders,
  methodNotAllowed,
  readJsonBody,
  requireServerlessAdmin,
  sendJson,
} from '../../../server/vercelHttp.ts';

function extractOrderId(req: ServerlessRequest): string {
  const qId = req.query?.id;
  if (typeof qId === 'string' && qId.trim()) {
    return qId.trim();
  }
  if (Array.isArray(qId) && typeof qId[0] === 'string' && qId[0].trim()) {
    return qId[0].trim();
  }
  const urlPath = (req.url || '').split('?')[0];
  const last = urlPath.split('/').filter(Boolean).pop() || '';
  try {
    return decodeURIComponent(last).trim();
  } catch {
    return last.trim();
  }
}

export default async function handler(
  req: ServerlessRequest,
  res: ServerlessResponse
): Promise<void> {
  applySecurityHeaders(res, true);

  if (req.method !== 'PATCH' && req.method !== 'DELETE') {
    methodNotAllowed(res, ['PATCH', 'DELETE']);
    return;
  }

  try {
    const admin = await requireServerlessAdmin(req, res, true);
    if (!admin) return;

    const orderId = extractOrderId(req);
    if (!orderId) {
      sendJson(res, 400, { error: 'Order ID is required.' });
      return;
    }

    if (req.method === 'PATCH') {
      const body = await readJsonBody(req);
      const status = body.status;
      if (status !== 'new' && status !== 'confirmed' && status !== 'completed') {
        sendJson(res, 400, { error: 'Invalid order status.' });
        return;
      }

      const updated = await updateStoredOrderStatus(orderId, status);
      if (!updated) {
        sendJson(res, 404, { error: 'Order record not found.' });
        return;
      }

      await appendActivityEvent(
        admin.slot,
        admin.username,
        'ORDER_STATUS',
        `Marked order ${orderId} as ${status}`
      );
      sendJson(res, 200, { order: updated });
      return;
    }

    const deleted = await deleteStoredOrder(orderId);
    if (!deleted) {
      sendJson(res, 404, { error: 'Order record not found.' });
      return;
    }

    await appendActivityEvent(
      admin.slot,
      admin.username,
      'ORDER_DELETE',
      `Removed order record ${orderId}`
    );
    sendJson(res, 200, { ok: true });
  } catch {
    sendJson(res, 503, { error: 'Order update service temporarily unavailable.' });
  }
}
