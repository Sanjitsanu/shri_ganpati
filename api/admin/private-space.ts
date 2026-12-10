import {
  appendActivityEvent,
  savePrivateSpaceInfo,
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

  if (req.method !== 'PUT') {
    methodNotAllowed(res, ['PUT']);
    return;
  }

  try {
    const admin = await requireServerlessAdmin(req, res, true);
    if (!admin) return;

    const body = await readJsonBody(req);
    const saved = await savePrivateSpaceInfo(
      {
        title: typeof body.title === 'string' ? body.title : '',
        capacityNote:
          typeof body.capacityNote === 'string' ? body.capacityNote : '',
        pricingNote:
          typeof body.pricingNote === 'string' ? body.pricingNote : '',
        slotsNote: typeof body.slotsNote === 'string' ? body.slotsNote : '',
        amenities: Array.isArray(body.amenities)
          ? body.amenities.filter((a): a is string => typeof a === 'string')
          : [],
        bookingOpen:
          typeof body.bookingOpen === 'boolean' ? body.bookingOpen : true,
      },
      admin.username
    );

    await appendActivityEvent(
      admin.slot,
      admin.username,
      'PRIVATE_SPACE_UPDATE',
      `Updated Private Space booking details (${saved.bookingOpen ? 'Open' : 'Paused'})`
    );
    sendJson(res, 200, { privateSpace: saved });
  } catch {
    sendJson(res, 503, {
      error: 'Unable to update Private Space details right now.',
    });
  }
}
