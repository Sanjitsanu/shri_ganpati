import { addStoredOrder } from '../server/adminService.ts';
import {
  type ServerlessRequest,
  type ServerlessResponse,
  applySecurityHeaders,
  methodNotAllowed,
  readJsonBody,
  sendJson,
} from '../server/vercelHttp.ts';

export default async function handler(
  req: ServerlessRequest,
  res: ServerlessResponse
): Promise<void> {
  applySecurityHeaders(res, false);

  if (req.method !== 'POST') {
    methodNotAllowed(res, ['POST']);
    return;
  }

  try {
    const body = await readJsonBody(req);
    const customerName =
      typeof body.customerName === 'string' ? body.customerName.trim() : '';
    const customerPhone =
      typeof body.customerPhone === 'string' ? body.customerPhone.trim() : '';
    const type = body.type === 'private_space' ? 'private_space' : 'order';

    if (
      customerName.length < 2 ||
      customerPhone.replace(/[^\d]/g, '').length < 10
    ) {
      sendJson(res, 400, {
        error: 'Valid customer name and phone are required.',
      });
      return;
    }

    const rawItems = Array.isArray(body.items) ? body.items : [];
    const safeItems = rawItems.slice(0, 50).map((item) => {
      const obj = (item && typeof item === 'object' ? item : {}) as Record<
        string,
        unknown
      >;
      const qty = Math.max(1, Math.min(999, Number(obj.quantity) || 1));
      const unitPrice = Math.max(0, Number(obj.unitPrice) || 0);
      return {
        name: String(obj.name || 'Item').slice(0, 120),
        category: String(obj.category || '').slice(0, 80),
        quantity: qty,
        unitPrice,
        subtotal: Math.round(qty * unitPrice * 100) / 100,
      };
    });

    const computedTotal =
      safeItems.length > 0
        ? safeItems.reduce((s, i) => s + i.subtotal, 0)
        : Math.max(0, Number(body.totalAmount) || 0);

    const created = await addStoredOrder({
      type,
      customerName: customerName.slice(0, 80),
      customerPhone: customerPhone.slice(0, 24),
      note: typeof body.note === 'string' ? body.note.trim().slice(0, 300) : '',
      items: safeItems,
      totalAmount: Math.round(computedTotal * 100) / 100,
    });

    sendJson(res, 201, { orderId: created?.id ?? null });
  } catch {
    sendJson(res, 503, { error: 'Unable to store order record.' });
  }
}
