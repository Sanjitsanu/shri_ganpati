import { setupFourAdminAccounts } from '../../../server/adminService.ts';
import {
  type ServerlessRequest,
  type ServerlessResponse,
  applySecurityHeaders,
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
    const result = await setupFourAdminAccounts(
      body.accounts as Array<{ username: string; password: string }>
    );
    if (!result.ok) {
      sendJson(res, result.status, { error: result.error });
      return;
    }
    sendJson(res, 201, { ok: true });
  } catch (err) {
    console.error('[api/admin/auth/setup] Error:', err instanceof Error ? err.message : 'unknown');
    sendJson(res, 503, {
      error: 'Could not save admin accounts to persistent storage.',
    });
  }
}
