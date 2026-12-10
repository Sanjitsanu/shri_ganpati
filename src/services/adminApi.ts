import {
  AdminActivityEvent,
  AdminIdentity,
  PrivateSpaceInfo,
  StoredOrderRecord,
} from '../types/catalog';

export interface AuthStatusResponse {
  storageConfigured: boolean;
  storageError: string | null;
  configured: boolean;
  authenticated: boolean;
  admin: AdminIdentity | null;
  inactivityTimeoutMs: number;
  rateLimited: boolean;
  retryAfterSeconds: number;
}

export interface LoginResponse {
  token: string;
  admin: AdminIdentity;
  inactivityTimeoutMs: number;
}

async function parseJsonSafe(res: Response): Promise<Record<string, unknown>> {
  try {
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function authHeaders(token: string | null): HeadersInit {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export async function fetchAuthStatus(
  token: string | null
): Promise<AuthStatusResponse> {
  const res = await fetch('/api/admin/auth/status', {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    cache: 'no-store',
  });
  const data = await parseJsonSafe(res);
  if (typeof data.storageConfigured === 'boolean') {
    return data as unknown as AuthStatusResponse;
  }
  if (!res.ok) {
    const serverMsg =
      typeof data.storageError === 'string'
        ? data.storageError
        : typeof data.error === 'string'
          ? data.error
          : `Authentication API returned HTTP ${res.status}. Check Vercel Function Logs for /api/admin/auth/status.`;
    throw new Error(serverMsg);
  }
  throw new Error(
    'Authentication API returned an unexpected response instead of JSON. Check Vercel rewrites and /api/admin/auth/status.'
  );
}

export async function setupAdminAccountsApi(
  accounts: Array<{ username: string; password: string }>
): Promise<void> {
  const res = await fetch('/api/admin/auth/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ accounts }),
  });
  if (!res.ok) {
    const data = await parseJsonSafe(res);
    throw new Error(
      typeof data.error === 'string'
        ? data.error
        : 'Failed to configure admin accounts.'
    );
  }
}

export async function loginAdminApi(
  username: string,
  password: string
): Promise<LoginResponse> {
  const res = await fetch('/api/admin/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw new Error(
      typeof data.error === 'string'
        ? data.error
        : 'Invalid Username or Password'
    );
  }
  return data as unknown as LoginResponse;
}

export async function logoutAdminApi(token: string | null): Promise<void> {
  if (!token) return;
  await fetch('/api/admin/auth/logout', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  }).catch(() => {});
}

export async function verifySessionApi(token: string): Promise<boolean> {
  try {
    const res = await fetch('/api/admin/me', {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function recordActivityApi(
  token: string,
  action: string,
  detail: string
): Promise<void> {
  await fetch('/api/admin/activity', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ action, detail }),
  }).catch(() => {});
}

export async function fetchActivityApi(
  token: string
): Promise<AdminActivityEvent[]> {
  const res = await fetch('/api/admin/activity', {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (res.status === 401) {
    throw new Error('UNAUTHORIZED');
  }
  if (!res.ok) {
    throw new Error('Failed to load activity log.');
  }
  const data = (await res.json()) as { events: AdminActivityEvent[] };
  return data.events ?? [];
}

export async function fetchOrdersApi(
  token: string
): Promise<StoredOrderRecord[]> {
  const res = await fetch('/api/admin/orders', {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (res.status === 401) {
    throw new Error('UNAUTHORIZED');
  }
  if (!res.ok) {
    throw new Error('Failed to load stored orders.');
  }
  const data = (await res.json()) as { orders: StoredOrderRecord[] };
  return data.orders ?? [];
}

export async function updateOrderStatusApi(
  token: string,
  orderId: string,
  status: StoredOrderRecord['status']
): Promise<StoredOrderRecord> {
  const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify({ status }),
  });
  if (res.status === 401) {
    throw new Error('UNAUTHORIZED');
  }
  if (!res.ok) {
    throw new Error('Failed to update order status.');
  }
  const data = (await res.json()) as { order: StoredOrderRecord };
  return data.order;
}

export async function deleteOrderApi(
  token: string,
  orderId: string
): Promise<void> {
  const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) {
    throw new Error('UNAUTHORIZED');
  }
  if (!res.ok) {
    throw new Error('Failed to delete order.');
  }
}

export async function fetchPublicPrivateSpaceApi(): Promise<PrivateSpaceInfo> {
  const res = await fetch('/api/private-space', { cache: 'no-store' });
  if (!res.ok) {
    throw new Error('Failed to load private space info.');
  }
  const data = (await res.json()) as { privateSpace: PrivateSpaceInfo };
  return data.privateSpace;
}

export async function updatePrivateSpaceApi(
  token: string,
  payload: Omit<PrivateSpaceInfo, 'updatedAt' | 'updatedBy'>
): Promise<PrivateSpaceInfo> {
  const res = await fetch('/api/admin/private-space', {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  if (res.status === 401) {
    throw new Error('UNAUTHORIZED');
  }
  if (!res.ok) {
    throw new Error('Failed to update private space details.');
  }
  const data = (await res.json()) as { privateSpace: PrivateSpaceInfo };
  return data.privateSpace;
}

export async function submitCustomerOrderApi(payload: {
  type: 'order' | 'private_space';
  customerName: string;
  customerPhone: string;
  note: string;
  items: Array<{
    name: string;
    category: string;
    quantity: number;
    unitPrice: number;
  }>;
  totalAmount: number;
}): Promise<void> {
  await fetch('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  }).catch(() => {});
}
