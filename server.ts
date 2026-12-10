import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {
  INACTIVITY_TIMEOUT_MS,
  addStoredOrder,
  appendActivityEvent,
  authenticateAdmin,
  checkLoginRateLimit,
  deleteStoredOrder,
  getActivityEvents,
  getAuthSourceSummary,
  getPrivateSpaceInfo,
  getStoredOrders,
  isAuthConfigured,
  isPersistentStorageConfigured,
  reloadEnvAccounts,
  revokeBearerSession,
  savePrivateSpaceInfo,
  setupFourAdminAccounts,
  updateStoredOrderStatus,
  verifyBearerSession,
  type AdminSession,
} from './server/adminService.ts';
import { StorageNotConfiguredError } from './server/redisStore.ts';

interface AuthenticatedRequest extends Request {
  admin?: AdminSession;
}

function getClientIp(req: Request): string {
  // Use Express req.ip (derived securely via trust proxy = 1)
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function noStore(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  next();
}

async function requireAdminAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const session = await verifyBearerSession(req.headers.authorization, true);
    if (!session) {
      res.status(401).json({
        error: 'Authentication required. Your session has expired or is invalid.',
      });
      return;
    }
    req.admin = session;
    next();
  } catch (err) {
    console.error('[auth] Session verification failed:', err instanceof Error ? err.message : 'unknown');
    res.status(503).json({
      error: 'Persistent session storage is unavailable.',
    });
  }
}

async function startServer() {
  reloadEnvAccounts();

  try {
    const authSummary = await getAuthSourceSummary();
    if (!authSummary.storageConfigured) {
      console.warn(
        '[auth] Warning: Persistent session storage (UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN) is not configured. Admin login is locked until configured.'
      );
    } else if (authSummary.source === 'env') {
      console.log(
        '[auth] Configured via environment variables + Upstash Redis (4/4 admin accounts active).'
      );
    } else if (authSummary.source === 'redis') {
      console.log(
        '[auth] Configured via Upstash Redis persistent store (4/4 admin accounts active).'
      );
    } else if (authSummary.duplicateEnvUsernames) {
      console.warn(
        '[auth] Warning: ADMIN_1..4_USERNAME environment variables contain duplicate usernames. All 4 must be unique.'
      );
    } else if (authSummary.envSlotsReady.length > 0) {
      console.warn(
        `[auth] Partial environment config detected (ready slots: ${authSummary.envSlotsReady.join(',')}; missing slots: ${authSummary.missingEnvSlots.join(',')}).`
      );
    } else {
      console.log(
        '[auth] Upstash Redis connected; admin accounts awaiting configuration.'
      );
    }
  } catch (err) {
    console.warn(
      '[auth] Startup storage inspection warning:',
      err instanceof Error ? err.message : 'unknown'
    );
  }

  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '256kb' }));

  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    const cleanPath = req.path.replace(/\/+$/, '') || '/';
    if (
      cleanPath === '/owner-access' ||
      cleanPath === '/owner-dashboard' ||
      cleanPath.startsWith('/owner-dashboard/') ||
      cleanPath === '/admin' ||
      cleanPath.startsWith('/admin/') ||
      cleanPath.startsWith('/api/admin')
    ) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    }
    next();
  });

  // Prevent caching of all admin API responses
  app.use('/api/admin', noStore);

  // Public auth status check (never exposes usernames or passwords)
  app.get('/api/admin/auth/status', async (req: Request, res: Response) => {
    try {
      const storageConfigured = isPersistentStorageConfigured();
      if (!storageConfigured) {
        res.json({
          storageConfigured: false,
          storageError: new StorageNotConfiguredError().message,
          configured: false,
          authenticated: false,
          admin: null,
          inactivityTimeoutMs: INACTIVITY_TIMEOUT_MS,
          rateLimited: false,
          retryAfterSeconds: 0,
        });
        return;
      }

      const [configured, session, rate] = await Promise.all([
        isAuthConfigured(),
        verifyBearerSession(req.headers.authorization, false),
        checkLoginRateLimit(getClientIp(req)),
      ]);

      res.json({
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
      console.error('[auth/status] Error:', err instanceof Error ? err.message : 'unknown');
      res.status(503).json({
        storageConfigured: false,
        storageError:
          'Could not connect to persistent session storage. Verify UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN.',
        configured: false,
        authenticated: false,
        admin: null,
        inactivityTimeoutMs: INACTIVITY_TIMEOUT_MS,
        rateLimited: false,
        retryAfterSeconds: 0,
      });
    }
  });

  // One-time private setup for 4 authorized admin accounts (requires Upstash Redis)
  app.post('/api/admin/auth/setup', async (req: Request, res: Response) => {
    try {
      const accounts = (req.body as { accounts?: unknown })?.accounts;
      const result = await setupFourAdminAccounts(
        accounts as Array<{ username: string; password: string }>
      );
      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.status(201).json({ ok: true });
    } catch (err) {
      console.error('[auth/setup] Error:', err instanceof Error ? err.message : 'unknown');
      res.status(503).json({
        error: 'Could not save admin accounts to persistent storage.',
      });
    }
  });

  // Admin Login
  app.post('/api/admin/auth/login', async (req: Request, res: Response) => {
    try {
      const body = req.body as { username?: unknown; password?: unknown };
      const username = typeof body?.username === 'string' ? body.username : '';
      const password = typeof body?.password === 'string' ? body.password : '';

      if (!username.trim() || !password) {
        res.status(400).json({ error: 'Username and password are required.' });
        return;
      }

      const result = await authenticateAdmin(username, password, getClientIp(req));
      if (!result.ok) {
        res.status(result.status).json({
          error: result.error,
          retryAfterSeconds: result.retryAfterSeconds,
        });
        return;
      }

      res.json({
        token: result.token,
        admin: result.admin,
        inactivityTimeoutMs: result.inactivityTimeoutMs,
      });
    } catch (err) {
      console.error('[auth/login] Error:', err instanceof Error ? err.message : 'unknown');
      res.status(503).json({
        error: 'Authentication service is temporarily unavailable.',
      });
    }
  });

  // Admin Logout
  app.post('/api/admin/auth/logout', async (req: Request, res: Response) => {
    try {
      await revokeBearerSession(req.headers.authorization);
      res.json({ ok: true });
    } catch {
      res.json({ ok: true });
    }
  });

  // Verify active session (read-only check; does NOT extend idle timeout)
  app.get('/api/admin/me', async (req: Request, res: Response) => {
    try {
      const admin = await verifyBearerSession(req.headers.authorization, false);
      if (!admin) {
        res.status(401).json({
          error: 'Authentication required. Your session has expired or is invalid.',
        });
        return;
      }
      res.json({
        admin: { slot: admin.slot, username: admin.username },
        inactivityTimeoutMs: INACTIVITY_TIMEOUT_MS,
        lastActivityAt: admin.lastActivityAt,
      });
    } catch {
      res.status(503).json({ error: 'Session verification unavailable.' });
    }
  });

  // Admin Activity Audit Log
  app.get(
    '/api/admin/activity',
    requireAdminAuth,
    async (_req: AuthenticatedRequest, res: Response) => {
      const events = await getActivityEvents();
      res.json({ events });
    }
  );

  app.post(
    '/api/admin/activity',
    requireAdminAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const admin = req.admin!;
      const body = req.body as { action?: unknown; detail?: unknown };
      const action =
        typeof body?.action === 'string' && body.action.trim()
          ? body.action.trim()
          : 'CATALOG_UPDATE';
      const detail = typeof body?.detail === 'string' ? body.detail.trim() : '';

      const event = await appendActivityEvent(
        admin.slot,
        admin.username,
        action,
        detail
      );
      res.status(201).json({ event });
    }
  );

  // Protected Admin Orders Endpoints
  app.get(
    '/api/admin/orders',
    requireAdminAuth,
    async (_req: AuthenticatedRequest, res: Response) => {
      const orders = await getStoredOrders();
      res.json({ orders });
    }
  );

  app.patch(
    '/api/admin/orders/:id',
    requireAdminAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const admin = req.admin!;
      const orderId = String(req.params.id || '').trim();
      const status = (req.body as { status?: unknown })?.status;

      if (status !== 'new' && status !== 'confirmed' && status !== 'completed') {
        res.status(400).json({ error: 'Invalid order status.' });
        return;
      }

      const updated = await updateStoredOrderStatus(orderId, status);
      if (!updated) {
        res.status(404).json({ error: 'Order record not found.' });
        return;
      }

      await appendActivityEvent(
        admin.slot,
        admin.username,
        'ORDER_STATUS',
        `Marked order ${orderId} as ${status}`
      );
      res.json({ order: updated });
    }
  );

  app.delete(
    '/api/admin/orders/:id',
    requireAdminAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const admin = req.admin!;
      const orderId = String(req.params.id || '').trim();
      const deleted = await deleteStoredOrder(orderId);
      if (!deleted) {
        res.status(404).json({ error: 'Order record not found.' });
        return;
      }

      await appendActivityEvent(
        admin.slot,
        admin.username,
        'ORDER_DELETE',
        `Removed order record ${orderId}`
      );
      res.json({ ok: true });
    }
  );

  // Protected Private Space Booking Management
  app.put(
    '/api/admin/private-space',
    requireAdminAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const admin = req.admin!;
      const body = req.body as {
        title?: unknown;
        capacityNote?: unknown;
        pricingNote?: unknown;
        slotsNote?: unknown;
        amenities?: unknown;
        bookingOpen?: unknown;
      };

      const saved = await savePrivateSpaceInfo(
        {
          title: typeof body?.title === 'string' ? body.title : '',
          capacityNote:
            typeof body?.capacityNote === 'string' ? body.capacityNote : '',
          pricingNote:
            typeof body?.pricingNote === 'string' ? body.pricingNote : '',
          slotsNote: typeof body?.slotsNote === 'string' ? body.slotsNote : '',
          amenities: Array.isArray(body?.amenities)
            ? body.amenities.filter((a): a is string => typeof a === 'string')
            : [],
          bookingOpen:
            typeof body?.bookingOpen === 'boolean' ? body.bookingOpen : true,
        },
        admin.username
      );

      await appendActivityEvent(
        admin.slot,
        admin.username,
        'PRIVATE_SPACE_UPDATE',
        `Updated Private Space booking details (${saved.bookingOpen ? 'Open' : 'Paused'})`
      );
      res.json({ privateSpace: saved });
    }
  );

  // Public Storefront Endpoints
  app.get('/api/private-space', async (_req: Request, res: Response) => {
    try {
      const privateSpace = await getPrivateSpaceInfo();
      res.json({ privateSpace });
    } catch {
      res.status(503).json({ error: 'Unable to load private space details.' });
    }
  });

  app.post('/api/orders', async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        type?: unknown;
        customerName?: unknown;
        customerPhone?: unknown;
        note?: unknown;
        items?: unknown;
        totalAmount?: unknown;
      };

      const customerName =
        typeof body?.customerName === 'string' ? body.customerName.trim() : '';
      const customerPhone =
        typeof body?.customerPhone === 'string' ? body.customerPhone.trim() : '';
      const type = body?.type === 'private_space' ? 'private_space' : 'order';

      if (
        customerName.length < 2 ||
        customerPhone.replace(/[^\d]/g, '').length < 10
      ) {
        res
          .status(400)
          .json({ error: 'Valid customer name and phone are required.' });
        return;
      }

      const rawItems = Array.isArray(body?.items) ? body.items : [];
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
          : Math.max(0, Number(body?.totalAmount) || 0);

      const created = await addStoredOrder({
        type,
        customerName: customerName.slice(0, 80),
        customerPhone: customerPhone.slice(0, 24),
        note:
          typeof body?.note === 'string' ? body.note.trim().slice(0, 300) : '',
        items: safeItems,
        totalAmount: Math.round(computedTotal * 100) / 100,
      });

      res.status(201).json({ orderId: created?.id ?? null });
    } catch {
      res.status(503).json({ error: 'Unable to store order record.' });
    }
  });

  // Reject unknown /api/* routes with JSON 404 instead of SPA HTML
  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  const distDir = path.resolve(process.cwd(), 'dist');
  const indexFile = path.join(distDir, 'index.html');
  const runningUnderTsx =
    process.execArgv.some((arg) => arg.includes('tsx')) ||
    process.argv.some((arg) => arg.includes('tsx')) ||
    process.env.npm_lifecycle_event === 'dev';

  const shouldUseViteDev =
    process.env.NODE_ENV !== 'production' &&
    (runningUnderTsx || !fs.existsSync(indexFile));

  let viteEnabled = false;
  if (shouldUseViteDev) {
    try {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
      viteEnabled = true;
    } catch {
      viteEnabled = false;
    }
  }

  if (!viteEnabled) {
    app.use(express.static(distDir, { index: false }));
    app.get('*', (_req: Request, res: Response) => {
      if (fs.existsSync(indexFile)) {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
