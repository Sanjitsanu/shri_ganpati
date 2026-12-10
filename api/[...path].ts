import {
  type ServerlessRequest,
  type ServerlessResponse,
  applySecurityHeaders,
  sendJson,
} from '../server/vercelHttp.ts';

export default function handler(
  _req: ServerlessRequest,
  res: ServerlessResponse
): void {
  applySecurityHeaders(res, true);
  sendJson(res, 404, { error: 'API route not found.' });
}
