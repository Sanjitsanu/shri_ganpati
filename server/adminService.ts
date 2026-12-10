import crypto from 'node:crypto';
import {
  StorageNotConfiguredError,
  getRedisClient,
  isRedisConfigured,
} from './redisStore.ts';

export interface StoredAdminAccount {
  slot: 1 | 2 | 3 | 4;
  username: string;
  usernameNormalized: string;
  salt: string;
  hash: string;
}

export interface AdminSession {
  tokenHash: string;
  slot: 1 | 2 | 3 | 4;
  username: string;
  createdAt: number;
  lastActivityAt: number;
}

export interface AdminActivityEvent {
  id: string;
  slot: 1 | 2 | 3 | 4;
  username: string;
  action: string;
  detail: string;
  timestamp: number;
}

export interface StoredOrderRecord {
  id: string;
  type: 'order' | 'private_space';
  customerName: string;
  customerPhone: string;
  note: string;
  items: Array<{
    name: string;
    category: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
  }>;
  totalAmount: number;
  status: 'new' | 'confirmed' | 'completed';
  createdAt: number;
}

export interface PrivateSpaceInfo {
  title: string;
  capacityNote: string;
  pricingNote: string;
  slotsNote: string;
  amenities: string[];
  bookingOpen: boolean;
  updatedAt: number;
  updatedBy: string;
}

export const INACTIVITY_TIMEOUT_MS = 15 * 60 * 1000; // 15 minutes
export const INACTIVITY_TIMEOUT_SECONDS = Math.floor(INACTIVITY_TIMEOUT_MS / 1000);
export const MAX_SESSION_LIFETIME_MS = 12 * 60 * 60 * 1000; // 12 hours
export const MAX_SESSION_LIFETIME_SECONDS = Math.floor(MAX_SESSION_LIFETIME_MS / 1000);
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const RATE_LIMIT_WINDOW_SECONDS = Math.floor(RATE_LIMIT_WINDOW_MS / 1000);
const MAX_FAILED_ATTEMPTS = 5;

const KEY_ACCOUNTS = 'sgcp:accounts';
const KEY_ACTIVITY = 'sgcp:activity';
const KEY_ORDERS = 'sgcp:orders';
const KEY_PRIVATE_SPACE = 'sgcp:private_space';

const sessionKey = (tokenHash: string) => `sgcp:session:${tokenHash}`;
const revokedKey = (tokenHash: string) => `sgcp:revoked:${tokenHash}`;
const rlCountKey = (scope: 'ip' | 'user', val: string) =>
  `sgcp:rl:cnt:${scope}:${hashToken(val)}`;
const rlLockKey = (scope: 'ip' | 'user', val: string) =>
  `sgcp:rl:lock:${scope}:${hashToken(val)}`;

const DUMMY_SALT = '00112233445566778899aabbccddeeff';
const DUMMY_HASH = crypto
  .scryptSync('dummy-password-timing-pad', DUMMY_SALT, 64)
  .toString('hex');

const DEFAULT_PRIVATE_SPACE: PrivateSpaceInfo = {
  title: 'Private Celebration Lounge',
  capacityNote: 'Comfortable seating for intimate family & birthday gatherings',
  pricingNote: 'Custom cake, snack platters & lounge booking packages available',
  slotsNote: 'Daily celebration slots · Morning, Afternoon & Evening',
  amenities: [
    'Sofa & table seating area',
    'Custom cake & snack counter service',
    'Birthday decor friendly space',
  ],
  bookingOpen: true,
  updatedAt: Date.now(),
  updatedBy: 'System',
};

function hashPassword(password: string, saltHex: string): string {
  return crypto.scryptSync(password, saltHex, 64).toString('hex');
}

function verifyPassword(
  password: string,
  saltHex: string,
  expectedHashHex: string
): boolean {
  const actualBuf = crypto.scryptSync(password, saltHex, 64);
  const expectedBuf = Buffer.from(expectedHashHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function safeParseJson<T>(raw: unknown, fallback: T): T {
  if (raw === null || raw === undefined) return fallback;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }
  if (typeof raw === 'object') {
    return raw as T;
  }
  return fallback;
}

// Inspect ADMIN_1..4 environment variables (re-evaluates if process.env values change)
interface EnvLoadInspection {
  accounts: StoredAdminAccount[] | null;
  envSlotsReady: number[];
  missingEnvSlots: number[];
  duplicateEnvUsernames: boolean;
  envSecretSeed: string;
  fingerprint: string;
}

function computeEnvFingerprint(): string {
  const parts: string[] = [];
  for (const slot of [1, 2, 3, 4] as const) {
    const u = process.env[`ADMIN_${slot}_USERNAME`]?.trim() ?? '';
    const p = process.env[`ADMIN_${slot}_PASSWORD`] ?? '';
    parts.push(`${slot}:${hashToken(`${u}\0${p}`)}`);
  }
  return parts.join('|');
}

function inspectAndLoadEnvAccounts(): EnvLoadInspection {
  const slots: Array<1 | 2 | 3 | 4> = [1, 2, 3, 4];
  const parsed: StoredAdminAccount[] = [];
  const envSlotsReady: number[] = [];
  const missingEnvSlots: number[] = [];
  const seedParts: string[] = [];
  const fingerprint = computeEnvFingerprint();

  for (const slot of slots) {
    const username = process.env[`ADMIN_${slot}_USERNAME`]?.trim() ?? '';
    const password = process.env[`ADMIN_${slot}_PASSWORD`] ?? '';
    if (!username || !password) {
      missingEnvSlots.push(slot);
      continue;
    }
    envSlotsReady.push(slot);
    const salt = crypto.randomBytes(16).toString('hex');
    parsed.push({
      slot,
      username,
      usernameNormalized: username.toLowerCase(),
      salt,
      hash: hashPassword(password, salt),
    });
    seedParts.push(`${slot}:${username.toLowerCase()}:${hashToken(password)}`);
  }

  if (missingEnvSlots.length > 0 || parsed.length !== 4) {
    return {
      accounts: null,
      envSlotsReady,
      missingEnvSlots,
      duplicateEnvUsernames: false,
      envSecretSeed: '',
      fingerprint,
    };
  }

  const unique = new Set(parsed.map((a) => a.usernameNormalized));
  if (unique.size !== 4) {
    return {
      accounts: null,
      envSlotsReady,
      missingEnvSlots: [],
      duplicateEnvUsernames: true,
      envSecretSeed: '',
      fingerprint,
    };
  }

  return {
    accounts: parsed,
    envSlotsReady,
    missingEnvSlots: [],
    duplicateEnvUsernames: false,
    envSecretSeed: seedParts.join('|'),
    fingerprint,
  };
}

let cachedEnvInspection: EnvLoadInspection | null = null;
const fallbackProcessKey = crypto.randomBytes(32).toString('hex');

function getEnvInspection(): EnvLoadInspection {
  const currentFp = computeEnvFingerprint();
  if (!cachedEnvInspection || cachedEnvInspection.fingerprint !== currentFp) {
    cachedEnvInspection = inspectAndLoadEnvAccounts();
  }
  return cachedEnvInspection;
}

export function reloadEnvAccounts(): void {
  cachedEnvInspection = inspectAndLoadEnvAccounts();
}

export function isPersistentStorageConfigured(): boolean {
  return isRedisConfigured();
}

export async function getConfiguredAccounts(): Promise<{
  accounts: StoredAdminAccount[];
  source: 'env' | 'redis' | 'unconfigured';
}> {
  const env = getEnvInspection();
  if (env.accounts && env.accounts.length === 4) {
    return { accounts: env.accounts, source: 'env' };
  }

  if (!isRedisConfigured()) {
    return { accounts: [], source: 'unconfigured' };
  }

  const redis = getRedisClient();
  const raw = await redis.get<string | null>(KEY_ACCOUNTS);
  const stored = safeParseJson<StoredAdminAccount[]>(raw, []);
  if (Array.isArray(stored) && stored.length === 4) {
    return { accounts: stored, source: 'redis' };
  }

  return { accounts: [], source: 'unconfigured' };
}

export async function isAuthConfigured(): Promise<boolean> {
  if (!isRedisConfigured()) return false;
  const { accounts } = await getConfiguredAccounts();
  return accounts.length === 4;
}

export async function getAuthSourceSummary(): Promise<{
  storageConfigured: boolean;
  source: 'env' | 'redis' | 'unconfigured';
  configuredCount: number;
  envSlotsReady: number[];
  missingEnvSlots: number[];
  duplicateEnvUsernames: boolean;
}> {
  const env = getEnvInspection();
  const storageConfigured = isRedisConfigured();
  if (!storageConfigured) {
    return {
      storageConfigured: false,
      source: 'unconfigured',
      configuredCount: 0,
      envSlotsReady: env.envSlotsReady,
      missingEnvSlots: env.missingEnvSlots,
      duplicateEnvUsernames: env.duplicateEnvUsernames,
    };
  }
  const { accounts, source } = await getConfiguredAccounts();
  return {
    storageConfigured: true,
    source,
    configuredCount: accounts.length,
    envSlotsReady: env.envSlotsReady,
    missingEnvSlots: env.missingEnvSlots,
    duplicateEnvUsernames: env.duplicateEnvUsernames,
  };
}

async function getSessionSigningKey(): Promise<Buffer> {
  const explicitSecret = process.env.SESSION_SECRET?.trim();
  if (explicitSecret) {
    return crypto.createHash('sha256').update(`sgcp:${explicitSecret}`).digest();
  }
  const env = getEnvInspection();
  const { accounts, source } = await getConfiguredAccounts();
  if (source === 'env' && env.envSecretSeed) {
    return crypto
      .createHmac('sha256', 'sgcp-admin-session-v1')
      .update(env.envSecretSeed)
      .digest();
  }
  if (source === 'redis' && accounts.length === 4) {
    const seed = accounts
      .map((a) => `${a.slot}:${a.usernameNormalized}:${a.hash}`)
      .join('|');
    return crypto
      .createHmac('sha256', 'sgcp-admin-session-v1')
      .update(seed)
      .digest();
  }
  return crypto.createHash('sha256').update(fallbackProcessKey).digest();
}

async function signSessionPayload(payload: {
  jti: string;
  slot: 1 | 2 | 3 | 4;
  username: string;
  iat: number;
  exp: number;
}): Promise<string> {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url'
  );
  const key = await getSessionSigningKey();
  const sig = crypto.createHmac('sha256', key).update(encoded).digest('hex');
  return `${encoded}.${sig}`;
}

async function verifySignedSessionToken(rawToken: string): Promise<{
  jti: string;
  slot: 1 | 2 | 3 | 4;
  username: string;
  iat: number;
  exp: number;
} | null> {
  const dotIdx = rawToken.indexOf('.');
  if (dotIdx <= 0 || dotIdx === rawToken.length - 1) return null;

  const encoded = rawToken.slice(0, dotIdx);
  const sigHex = rawToken.slice(dotIdx + 1);
  if (!/^[a-f0-9]{64}$/i.test(sigHex)) return null;

  const key = await getSessionSigningKey();
  const expectedSig = crypto
    .createHmac('sha256', key)
    .update(encoded)
    .digest('hex');

  const sigBuf = Buffer.from(sigHex, 'hex');
  const expectedBuf = Buffer.from(expectedSig, 'hex');
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const decoded = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as {
      jti?: unknown;
      slot?: unknown;
      username?: unknown;
      iat?: unknown;
      exp?: unknown;
    };

    if (
      typeof decoded.jti !== 'string' ||
      (decoded.slot !== 1 &&
        decoded.slot !== 2 &&
        decoded.slot !== 3 &&
        decoded.slot !== 4) ||
      typeof decoded.username !== 'string' ||
      typeof decoded.iat !== 'number' ||
      typeof decoded.exp !== 'number'
    ) {
      return null;
    }

    const now = Date.now();
    if (decoded.exp <= now || decoded.iat > now + 60_000) {
      return null;
    }

    const decodedUsername = decoded.username.trim().toLowerCase();
    const { accounts } = await getConfiguredAccounts();
    const matched = accounts.find(
      (a) => a.slot === decoded.slot && a.usernameNormalized === decodedUsername
    );
    if (!matched) {
      return null;
    }

    return {
      jti: decoded.jti,
      slot: matched.slot,
      username: matched.username,
      iat: decoded.iat,
      exp: decoded.exp,
    };
  } catch {
    return null;
  }
}

export async function setupFourAdminAccounts(
  inputs: Array<{ username: string; password: string }>
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  if (!isRedisConfigured()) {
    return {
      ok: false,
      status: 503,
      error: new StorageNotConfiguredError().message,
    };
  }

  if (await isAuthConfigured()) {
    return {
      ok: false,
      status: 403,
      error: 'Admin accounts are already configured.',
    };
  }

  if (!Array.isArray(inputs) || inputs.length !== 4) {
    return {
      ok: false,
      status: 400,
      error: 'Exactly 4 authorized admin accounts must be configured.',
    };
  }

  const normalizedSet = new Set<string>();
  const records: StoredAdminAccount[] = [];

  for (let i = 0; i < 4; i++) {
    const item = inputs[i];
    const username =
      typeof item?.username === 'string' ? item.username.trim() : '';
    const password = typeof item?.password === 'string' ? item.password : '';

    if (username.length < 3 || username.length > 40) {
      return {
        ok: false,
        status: 400,
        error: `Admin ${i + 1} username must be between 3 and 40 characters.`,
      };
    }

    if (!/^[a-zA-Z0-9._-]+$/.test(username)) {
      return {
        ok: false,
        status: 400,
        error: `Admin ${i + 1} username may only contain letters, numbers, dots, underscores, or hyphens.`,
      };
    }

    if (password.length < 8 || password.length > 128) {
      return {
        ok: false,
        status: 400,
        error: `Admin ${i + 1} password must be at least 8 characters long.`,
      };
    }

    const norm = username.toLowerCase();
    if (normalizedSet.has(norm)) {
      return {
        ok: false,
        status: 400,
        error: 'All 4 admin usernames must be unique.',
      };
    }
    normalizedSet.add(norm);

    const salt = crypto.randomBytes(16).toString('hex');
    records.push({
      slot: (i + 1) as 1 | 2 | 3 | 4,
      username,
      usernameNormalized: norm,
      salt,
      hash: hashPassword(password, salt),
    });
  }

  const redis = getRedisClient();
  await redis.set(KEY_ACCOUNTS, JSON.stringify(records));
  return { ok: true };
}

// Persistent rate limiting via Upstash Redis (shared across all Vercel serverless instances)
export async function checkLoginRateLimit(
  ipKey: string,
  usernameNormalized?: string
): Promise<{
  allowed: boolean;
  retryAfterSeconds: number;
}> {
  if (!isRedisConfigured()) {
    return { allowed: true, retryAfterSeconds: 0 };
  }

  const redis = getRedisClient();
  const keys = [rlLockKey('ip', ipKey)];
  if (usernameNormalized) {
    keys.push(rlLockKey('user', usernameNormalized));
  }

  const values = await redis.mget<Array<string | null>>(...keys);
  const now = Date.now();
  let maxRetry = 0;

  for (const val of values) {
    if (!val) continue;
    const lockedUntil = Number(val);
    if (Number.isFinite(lockedUntil) && lockedUntil > now) {
      const retry = Math.ceil((lockedUntil - now) / 1000);
      if (retry > maxRetry) maxRetry = retry;
    }
  }

  if (maxRetry > 0) {
    return { allowed: false, retryAfterSeconds: maxRetry };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

async function bumpAttemptBucket(
  scope: 'ip' | 'user',
  value: string,
  now: number
): Promise<{ locked: boolean; retryAfterSeconds: number }> {
  const redis = getRedisClient();
  const countKey = rlCountKey(scope, value);
  const count = await redis.incr(countKey);
  if (count === 1) {
    await redis.expire(countKey, RATE_LIMIT_WINDOW_SECONDS);
  }

  if (count >= MAX_FAILED_ATTEMPTS) {
    const lockedUntil = now + RATE_LIMIT_WINDOW_MS;
    await redis.set(rlLockKey(scope, value), String(lockedUntil), {
      ex: RATE_LIMIT_WINDOW_SECONDS,
    });
    return {
      locked: true,
      retryAfterSeconds: RATE_LIMIT_WINDOW_SECONDS,
    };
  }

  return { locked: false, retryAfterSeconds: 0 };
}

async function recordFailedAttempt(
  ipKey: string,
  usernameNormalized: string
): Promise<{ locked: boolean; retryAfterSeconds: number }> {
  const now = Date.now();
  const [ipRes, userRes] = await Promise.all([
    bumpAttemptBucket('ip', ipKey, now),
    usernameNormalized
      ? bumpAttemptBucket('user', usernameNormalized, now)
      : Promise.resolve({ locked: false, retryAfterSeconds: 0 }),
  ]);

  if (ipRes.locked || userRes.locked) {
    return {
      locked: true,
      retryAfterSeconds: Math.max(
        ipRes.retryAfterSeconds,
        userRes.retryAfterSeconds
      ),
    };
  }
  return { locked: false, retryAfterSeconds: 0 };
}

async function clearFailedAttempts(
  ipKey: string,
  usernameNormalized: string
): Promise<void> {
  const redis = getRedisClient();
  const keysToClear = [rlCountKey('ip', ipKey), rlLockKey('ip', ipKey)];
  if (usernameNormalized) {
    keysToClear.push(
      rlCountKey('user', usernameNormalized),
      rlLockKey('user', usernameNormalized)
    );
  }
  await redis.del(...keysToClear);
}

export async function authenticateAdmin(
  usernameInput: string,
  passwordInput: string,
  ipKey: string
): Promise<
  | {
      ok: true;
      token: string;
      admin: { slot: 1 | 2 | 3 | 4; username: string };
      inactivityTimeoutMs: number;
    }
  | {
      ok: false;
      status: number;
      error: string;
      retryAfterSeconds?: number;
    }
> {
  if (!isRedisConfigured()) {
    return {
      ok: false,
      status: 503,
      error: new StorageNotConfiguredError().message,
    };
  }

  const normUsername = usernameInput.trim().toLowerCase();
  const rate = await checkLoginRateLimit(ipKey, normUsername);
  if (!rate.allowed) {
    return {
      ok: false,
      status: 429,
      error: `Too many failed login attempts. Try again in ${Math.ceil(rate.retryAfterSeconds / 60)} minute(s).`,
      retryAfterSeconds: rate.retryAfterSeconds,
    };
  }

  const { accounts } = await getConfiguredAccounts();
  if (accounts.length !== 4) {
    return {
      ok: false,
      status: 503,
      error: 'Admin accounts are not configured yet.',
    };
  }

  const matchedAccount = accounts.find(
    (acc) => acc.usernameNormalized === normUsername
  );

  // Constant-time verification regardless of whether username matched
  const saltToUse = matchedAccount ? matchedAccount.salt : DUMMY_SALT;
  const hashToUse = matchedAccount ? matchedAccount.hash : DUMMY_HASH;
  const passwordValid = verifyPassword(passwordInput, saltToUse, hashToUse);

  if (!matchedAccount || !passwordValid) {
    const attemptResult = await recordFailedAttempt(ipKey, normUsername);
    if (attemptResult.locked) {
      return {
        ok: false,
        status: 429,
        error:
          'Too many failed login attempts. Login temporarily locked for 15 minutes.',
        retryAfterSeconds: attemptResult.retryAfterSeconds,
      };
    }
    return {
      ok: false,
      status: 401,
      error: 'Invalid Username or Password',
    };
  }

  await clearFailedAttempts(ipKey, normUsername);

  const now = Date.now();
  const rawToken = await signSessionPayload({
    jti: crypto.randomBytes(16).toString('hex'),
    slot: matchedAccount.slot,
    username: matchedAccount.username,
    iat: now,
    exp: now + MAX_SESSION_LIFETIME_MS,
  });
  const tokenHash = hashToken(rawToken);

  const sessionRecord: AdminSession = {
    tokenHash,
    slot: matchedAccount.slot,
    username: matchedAccount.username,
    createdAt: now,
    lastActivityAt: now,
  };

  const redis = getRedisClient();
  await redis.set(sessionKey(tokenHash), JSON.stringify(sessionRecord), {
    ex: INACTIVITY_TIMEOUT_SECONDS,
  });

  await appendActivityEvent(
    matchedAccount.slot,
    matchedAccount.username,
    'LOGIN',
    'Signed in to Admin Dashboard'
  );

  return {
    ok: true,
    token: rawToken,
    admin: {
      slot: matchedAccount.slot,
      username: matchedAccount.username,
    },
    inactivityTimeoutMs: INACTIVITY_TIMEOUT_MS,
  };
}

export async function verifyBearerSession(
  authHeader: string | undefined,
  touchActivity = true
): Promise<AdminSession | null> {
  if (!isRedisConfigured()) {
    return null;
  }

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const rawToken = authHeader.slice(7).trim();
  if (!rawToken || rawToken.length < 32) {
    return null;
  }

  const verified = await verifySignedSessionToken(rawToken);
  if (!verified) {
    return null;
  }

  const tokenHash = hashToken(rawToken);
  const redis = getRedisClient();
  const [revokedFlag, sessionRaw] = await redis.mget<Array<string | null>>(
    revokedKey(tokenHash),
    sessionKey(tokenHash)
  );

  if (revokedFlag || !sessionRaw) {
    return null;
  }

  const session = safeParseJson<AdminSession | null>(sessionRaw, null);
  if (
    !session ||
    typeof session.lastActivityAt !== 'number' ||
    typeof session.createdAt !== 'number'
  ) {
    return null;
  }

  const now = Date.now();
  if (
    now - session.lastActivityAt > INACTIVITY_TIMEOUT_MS ||
    now - session.createdAt > MAX_SESSION_LIFETIME_MS
  ) {
    await Promise.all([
      redis.del(sessionKey(tokenHash)),
      redis.set(revokedKey(tokenHash), '1', { ex: MAX_SESSION_LIFETIME_SECONDS }),
    ]);
    return null;
  }

  if (touchActivity) {
    session.lastActivityAt = now;
    await redis.set(sessionKey(tokenHash), JSON.stringify(session), {
      ex: INACTIVITY_TIMEOUT_SECONDS,
    });
  }

  return session;
}

export async function revokeBearerSession(
  authHeader: string | undefined
): Promise<boolean> {
  if (!isRedisConfigured()) {
    return false;
  }

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return false;
  }
  const rawToken = authHeader.slice(7).trim();
  if (!rawToken) return false;

  const tokenHash = hashToken(rawToken);
  const redis = getRedisClient();
  const existingRaw = await redis.get<string | null>(sessionKey(tokenHash));
  const existing = safeParseJson<AdminSession | null>(existingRaw, null);
  const verified = await verifySignedSessionToken(rawToken);

  const ttlSeconds = verified
    ? Math.max(60, Math.ceil((verified.exp - Date.now()) / 1000))
    : MAX_SESSION_LIFETIME_SECONDS;

  await Promise.all([
    redis.del(sessionKey(tokenHash)),
    redis.set(revokedKey(tokenHash), '1', { ex: ttlSeconds }),
  ]);

  const target = existing || verified;
  if (!target) return false;

  await appendActivityEvent(
    target.slot,
    target.username,
    'LOGOUT',
    'Logged out of Admin Dashboard'
  );
  return true;
}

export async function appendActivityEvent(
  slot: 1 | 2 | 3 | 4,
  username: string,
  action: string,
  detail: string
): Promise<AdminActivityEvent> {
  const event: AdminActivityEvent = {
    id: `act_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
    slot,
    username,
    action: action.slice(0, 60),
    detail: detail.slice(0, 240),
    timestamp: Date.now(),
  };

  if (!isRedisConfigured()) {
    return event;
  }

  const redis = getRedisClient();
  await redis.lpush(KEY_ACTIVITY, JSON.stringify(event));
  await redis.ltrim(KEY_ACTIVITY, 0, 199);
  return event;
}

export async function getActivityEvents(): Promise<AdminActivityEvent[]> {
  if (!isRedisConfigured()) return [];
  const redis = getRedisClient();
  const rows = await redis.lrange<string>(KEY_ACTIVITY, 0, 199);
  return rows
    .map((r) => safeParseJson<AdminActivityEvent | null>(r, null))
    .filter((e): e is AdminActivityEvent => e !== null);
}

export async function getStoredOrders(): Promise<StoredOrderRecord[]> {
  if (!isRedisConfigured()) return [];
  const redis = getRedisClient();
  const raw = await redis.get<string | null>(KEY_ORDERS);
  const list = safeParseJson<StoredOrderRecord[]>(raw, []);
  return Array.isArray(list) ? list : [];
}

export async function addStoredOrder(
  input: Omit<StoredOrderRecord, 'id' | 'status' | 'createdAt'>
): Promise<StoredOrderRecord | null> {
  const record: StoredOrderRecord = {
    ...input,
    id: `ord_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    status: 'new',
    createdAt: Date.now(),
  };

  if (!isRedisConfigured()) {
    return null;
  }

  const redis = getRedisClient();
  const existing = await getStoredOrders();
  const next = [record, ...existing].slice(0, 500);
  await redis.set(KEY_ORDERS, JSON.stringify(next));
  return record;
}

export async function updateStoredOrderStatus(
  id: string,
  status: StoredOrderRecord['status']
): Promise<StoredOrderRecord | null> {
  if (!isRedisConfigured()) return null;
  const redis = getRedisClient();
  const existing = await getStoredOrders();
  let updated: StoredOrderRecord | null = null;
  const next = existing.map((o) => {
    if (o.id === id) {
      updated = { ...o, status };
      return updated;
    }
    return o;
  });
  if (updated) {
    await redis.set(KEY_ORDERS, JSON.stringify(next));
  }
  return updated;
}

export async function deleteStoredOrder(id: string): Promise<boolean> {
  if (!isRedisConfigured()) return false;
  const redis = getRedisClient();
  const existing = await getStoredOrders();
  const next = existing.filter((o) => o.id !== id);
  if (next.length === existing.length) return false;
  await redis.set(KEY_ORDERS, JSON.stringify(next));
  return true;
}

export async function getPrivateSpaceInfo(): Promise<PrivateSpaceInfo> {
  if (!isRedisConfigured()) return DEFAULT_PRIVATE_SPACE;
  try {
    const redis = getRedisClient();
    const raw = await redis.get<string | null>(KEY_PRIVATE_SPACE);
    const stored = safeParseJson<Partial<PrivateSpaceInfo> | null>(raw, null);
    if (!stored) return DEFAULT_PRIVATE_SPACE;

    return {
      title: stored.title?.trim() || DEFAULT_PRIVATE_SPACE.title,
      capacityNote:
        stored.capacityNote?.trim() || DEFAULT_PRIVATE_SPACE.capacityNote,
      pricingNote:
        stored.pricingNote?.trim() || DEFAULT_PRIVATE_SPACE.pricingNote,
      slotsNote: stored.slotsNote?.trim() || DEFAULT_PRIVATE_SPACE.slotsNote,
      amenities: Array.isArray(stored.amenities)
        ? stored.amenities.filter(
            (a): a is string => typeof a === 'string' && a.trim().length > 0
          )
        : DEFAULT_PRIVATE_SPACE.amenities,
      bookingOpen:
        typeof stored.bookingOpen === 'boolean'
          ? stored.bookingOpen
          : DEFAULT_PRIVATE_SPACE.bookingOpen,
      updatedAt:
        typeof stored.updatedAt === 'number' ? stored.updatedAt : Date.now(),
      updatedBy:
        typeof stored.updatedBy === 'string' ? stored.updatedBy : 'Admin',
    };
  } catch {
    return DEFAULT_PRIVATE_SPACE;
  }
}

export async function savePrivateSpaceInfo(
  next: Omit<PrivateSpaceInfo, 'updatedAt' | 'updatedBy'>,
  adminUsername: string
): Promise<PrivateSpaceInfo> {
  const sanitized: PrivateSpaceInfo = {
    title: next.title.trim() || DEFAULT_PRIVATE_SPACE.title,
    capacityNote: next.capacityNote.trim() || DEFAULT_PRIVATE_SPACE.capacityNote,
    pricingNote: next.pricingNote.trim() || DEFAULT_PRIVATE_SPACE.pricingNote,
    slotsNote: next.slotsNote.trim() || DEFAULT_PRIVATE_SPACE.slotsNote,
    amenities: next.amenities
      .map((a) => a.trim())
      .filter((a) => a.length > 0)
      .slice(0, 10),
    bookingOpen: Boolean(next.bookingOpen),
    updatedAt: Date.now(),
    updatedBy: adminUsername,
  };

  const redis = getRedisClient();
  await redis.set(KEY_PRIVATE_SPACE, JSON.stringify(sanitized));
  return sanitized;
}
