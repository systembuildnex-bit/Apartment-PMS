import express, { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';

dotenv.config();

type UserRole = 'super_admin' | 'function_admin' | 'manager' | 'caretaker' | 'accountant' | 'tenant';
type AccountApprovalStatus = 'approved' | 'pending' | 'rejected';

interface StoredUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  ownerAdminId?: string;
  buildingId?: string;
  tenantId?: string;
  propertyLabel?: string;
  active: boolean;
  approvalStatus?: AccountApprovalStatus;
  phone?: string;
  nidNumber?: string;
  requestedUnit?: string;
  requestedMoveInDate?: string;
  registrationNotes?: string;
  approvedAt?: string;
  approvedBy?: string;
  rejectedAt?: string;
  rejectedBy?: string;
  rejectionReason?: string;
  authProvider: 'password' | 'google';
  passwordHash?: string;
  passwordSalt?: string;
  createdAt: string;
  createdBy: string;
  updatedAt: string;
}

interface PublicUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  ownerAdminId?: string;
  buildingId?: string;
  tenantId?: string;
  propertyLabel?: string;
  active: boolean;
  approvalStatus?: AccountApprovalStatus;
  phone?: string;
  nidNumber?: string;
  requestedUnit?: string;
  requestedMoveInDate?: string;
  registrationNotes?: string;
  approvedAt?: string;
  approvedBy?: string;
  rejectedAt?: string;
  rejectedBy?: string;
  rejectionReason?: string;
  authProvider: 'password' | 'google';
  createdAt: string;
  createdBy: string;
  updatedAt: string;
}

interface SessionRecord {
  userId: string;
  email: string;
  role: UserRole;
  name: string;
  ownerAdminId?: string;
  buildingId?: string;
  tenantId?: string;
  authProvider: 'password' | 'google';
  expiresAt: number;
}

interface AuthedRequest extends Request {
  sessionUser?: SessionRecord;
  sessionToken?: string;
}

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const STORE_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(STORE_DIR, 'auth-store.json');

// Session signing/lookup secret kept strictly in memory with env override.
const _sessionSecret = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
void _sessionSecret;

const VALID_ROLES: UserRole[] = [
  'super_admin',
  'function_admin',
  'manager',
  'caretaker',
  'accountant',
  'tenant',
];

const FUNCTION_ADMIN_ASSIGNABLE_ROLES: UserRole[] = ['manager', 'caretaker', 'accountant', 'tenant'];

// In-memory session store (tokens are opaque random 32-byte values; never stored in web storage)
const sessions = new Map<string, SessionRecord>();

// Simple sliding-window login attempt tracker to throttle brute force attempts
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const MAX_LOGIN_ATTEMPTS = 12;
const LOGIN_WINDOW_MS = 10 * 60 * 1000;

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
    return true;
  }
  if (entry.count >= MAX_LOGIN_ATTEMPTS) return false;
  entry.count += 1;
  return true;
}

function clearRateLimit(key: string): void {
  loginAttempts.delete(key);
}

function normalizeEmail(input: unknown): string {
  return typeof input === 'string' ? input.trim().toLowerCase() : '';
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 160;
}

function hashPassword(password: string): Promise<{ hash: string; salt: string }> {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString('hex');
    crypto.scrypt(password, salt, 64, (err, derivedKey) => {
      if (err) reject(err);
      else resolve({ hash: derivedKey.toString('hex'), salt });
    });
  });
}

function verifyPassword(password: string, storedHash: string, storedSalt: string): Promise<boolean> {
  return new Promise((resolve) => {
    crypto.scrypt(password, storedSalt, 64, (err, derivedKey) => {
      if (err) return resolve(false);
      const expected = Buffer.from(storedHash, 'hex');
      if (expected.length !== derivedKey.length) return resolve(false);
      resolve(crypto.timingSafeEqual(expected, derivedKey));
    });
  });
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function toPublicUser(u: StoredUser): PublicUser {
  const { passwordHash: _h, passwordSalt: _s, ...safe } = u;
  return {
    ...safe,
    approvalStatus: safe.approvalStatus || 'approved',
  };
}

function loadUsers(): StoredUser[] {
  try {
    if (!fs.existsSync(STORE_PATH)) return [];
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

let users: StoredUser[] = loadUsers();

function saveUsers(nextUsers: StoredUser[]): void {
  users = nextUsers;
  if (!fs.existsSync(STORE_DIR)) {
    fs.mkdirSync(STORE_DIR, { recursive: true, mode: 0o700 });
  }
  const tmpPath = path.resolve(STORE_DIR, `auth-store.${Date.now()}.tmp`);
  if (!tmpPath.startsWith(STORE_DIR + path.sep) || !STORE_PATH.startsWith(STORE_DIR + path.sep)) {
    throw new Error('Invalid store path');
  }
  fs.writeFileSync(tmpPath, JSON.stringify(users, null, 2), { encoding: 'utf-8', mode: 0o600 });
  fs.renameSync(tmpPath, STORE_PATH);
}

function getEnvSuperAdmin() {
  const envEmail = normalizeEmail(process.env.SUPER_ADMIN_EMAIL || '');
  const envPassword = process.env.SUPER_ADMIN_PASSWORD || '';
  return {
    configured: Boolean(envPassword.trim().length > 0),
    email: envEmail || 'admin@tenantreg.local',
    password: envPassword,
  };
}

function hasSuperAdminAccount(): boolean {
  const env = getEnvSuperAdmin();
  if (env.configured) return true;
  return users.some((u) => u.role === 'super_admin' && u.active);
}

function createSession(record: Omit<SessionRecord, 'expiresAt'>): string {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, { ...record, expiresAt: Date.now() + SESSION_TTL_MS });
  return token;
}

function revokeUserSessions(userId: string): void {
  for (const [tok, sess] of sessions.entries()) {
    if (sess.userId === userId) {
      sessions.delete(tok);
    }
  }
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = match[1].trim();
  const sess = sessions.get(token);
  if (!sess || Date.now() > sess.expiresAt) {
    if (sess) sessions.delete(token);
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
    return;
  }
  req.sessionUser = sess;
  req.sessionToken = token;
  next();
}

function requireRole(...allowed: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.sessionUser || !allowed.includes(req.sessionUser.role)) {
      res.status(403).json({ error: 'Insufficient permissions for this action.' });
      return;
    }
    next();
  };
}

function generateUserId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', true);
  app.use(express.json({ limit: '1mb' }));

  // Basic security headers (no X-Frame-Options so AI Studio preview iframe works seamlessly)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // 1. Public auth status (no secrets leaked)
  app.get('/api/auth/status', (_req, res) => {
    const env = getEnvSuperAdmin();
    res.json({
      superAdminConfigured: hasSuperAdminAccount(),
      envOverride: env.configured,
      requiresSetup: !hasSuperAdminAccount(),
    });
  });

  // 2. First-run System Administrator (Super Admin) claim/setup (locks atomically once claimed)
  app.post('/api/auth/setup', async (req, res) => {
    if (hasSuperAdminAccount()) {
      res.status(409).json({ error: 'System Administrator account is already configured.' });
      return;
    }
    const email = normalizeEmail(req.body?.email);
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Enter a valid administrator email address.' });
      return;
    }
    if (name.length < 2 || name.length > 80) {
      res.status(400).json({ error: 'Enter a valid administrator name.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    const { hash, salt } = await hashPassword(password);
    const now = new Date().toISOString();
    const superAdmin: StoredUser = {
      id: generateUserId('SA'),
      email,
      name,
      role: 'super_admin',
      propertyLabel: 'All Properties (System Wide)',
      active: true,
      authProvider: 'password',
      passwordHash: hash,
      passwordSalt: salt,
      createdAt: now,
      createdBy: 'initial-setup',
      updatedAt: now,
    };
    saveUsers([superAdmin, ...users]);

    const token = createSession({
      userId: superAdmin.id,
      email: superAdmin.email,
      name: superAdmin.name,
      role: superAdmin.role,
      authProvider: 'password',
    });

    res.status(201).json({
      token,
      user: toPublicUser(superAdmin),
    });
  });

  // 2b. Public new tenant self-registration (always queued as pending for System Admin approval)
  app.post('/api/auth/register-tenant', async (req, res) => {
    const email = normalizeEmail(req.body?.email);
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    const nidNumber = typeof req.body?.nidNumber === 'string' ? req.body.nidNumber.trim().slice(0, 40) : '';
    const requestedUnit = typeof req.body?.requestedUnit === 'string' ? req.body.requestedUnit.trim().slice(0, 120) : '';
    const requestedMoveInDate =
      typeof req.body?.requestedMoveInDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.requestedMoveInDate.trim())
        ? req.body.requestedMoveInDate.trim()
        : undefined;
    const registrationNotes =
      typeof req.body?.registrationNotes === 'string' ? req.body.registrationNotes.trim().slice(0, 500) : undefined;
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    const rateKey = `reg:${req.ip || 'ip'}:${email || 'anon'}`;
    if (!checkRateLimit(rateKey)) {
      res.status(429).json({ error: 'Too many registration attempts. Please try again in a few minutes.' });
      return;
    }

    if (name.length < 2 || name.length > 80) {
      res.status(400).json({ error: 'Enter your full name (2–80 characters).' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    if (phone.replace(/\D/g, '').length < 7 || phone.length > 24) {
      res.status(400).json({ error: 'Enter a valid mobile phone number.' });
      return;
    }
    if (nidNumber.length < 4) {
      res.status(400).json({ error: 'Enter a valid NID or passport number.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }
    if (users.some((u) => u.email === email)) {
      res.status(409).json({ error: 'An account or registration request with this email already exists.' });
      return;
    }

    const { hash, salt } = await hashPassword(password);
    const now = new Date().toISOString();
    const pendingTenant: StoredUser = {
      id: generateUserId('REG'),
      email,
      name,
      role: 'tenant',
      active: false,
      approvalStatus: 'pending',
      phone,
      nidNumber,
      requestedUnit: requestedUnit || undefined,
      requestedMoveInDate,
      registrationNotes: registrationNotes || undefined,
      propertyLabel: requestedUnit || 'New Tenant Registration',
      authProvider: 'password',
      passwordHash: hash,
      passwordSalt: salt,
      createdAt: now,
      createdBy: 'tenant-self-registration',
      updatedAt: now,
    };

    saveUsers([pendingTenant, ...users]);

    res.status(201).json({
      ok: true,
      registration: {
        id: pendingTenant.id,
        email: pendingTenant.email,
        name: pendingTenant.name,
        approvalStatus: 'pending' as AccountApprovalStatus,
        createdAt: pendingTenant.createdAt,
      },
      message:
        'Registration submitted successfully. You can sign in once the System Administrator approves your request.',
    });
  });

  // 3. Password login (verifies env Super Admin override first, then salted scrypt store)
  app.post('/api/auth/login', async (req, res) => {
    const email = normalizeEmail(req.body?.email);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const rateKey = `${req.ip || 'ip'}:${email}`;

    if (!checkRateLimit(rateKey)) {
      res.status(429).json({ error: 'Too many sign-in attempts. Please wait a few minutes.' });
      return;
    }
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const env = getEnvSuperAdmin();
    if (env.configured && timingSafeStringEqual(email, env.email) && timingSafeStringEqual(password, env.password)) {
      clearRateLimit(rateKey);
      const token = createSession({
        userId: 'ENV-SUPER-ADMIN',
        email: env.email,
        name: 'System Administrator',
        role: 'super_admin',
        authProvider: 'password',
      });
      res.json({
        token,
        user: {
          id: 'ENV-SUPER-ADMIN',
          email: env.email,
          name: 'System Administrator',
          role: 'super_admin',
          propertyLabel: 'All Properties (System Wide)',
          active: true,
          authProvider: 'password',
          createdAt: new Date().toISOString(),
          createdBy: 'env',
          updatedAt: new Date().toISOString(),
        } satisfies PublicUser,
      });
      return;
    }

    const matched = users.find((u) => u.email === email);
    if (!matched || !matched.passwordHash || !matched.passwordSalt) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    if (matched.approvalStatus === 'pending') {
      res.status(403).json({
        error: 'Your tenant registration is pending System Administrator approval.',
      });
      return;
    }
    if (matched.approvalStatus === 'rejected') {
      const reason = matched.rejectionReason ? ` Reason: ${matched.rejectionReason}` : '';
      res.status(403).json({
        error: `Your tenant registration was rejected by the System Administrator.${reason}`,
      });
      return;
    }
    if (!matched.active) {
      res.status(403).json({ error: 'This account is disabled. Contact your administrator.' });
      return;
    }

    const ok = await verifyPassword(password, matched.passwordHash, matched.passwordSalt);
    if (!ok) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    clearRateLimit(rateKey);
    const token = createSession({
      userId: matched.id,
      email: matched.email,
      name: matched.name,
      role: matched.role,
      ownerAdminId: matched.ownerAdminId,
      buildingId: matched.buildingId,
      tenantId: matched.tenantId,
      authProvider: 'password',
    });

    res.json({
      token,
      user: toPublicUser(matched),
    });
  });

  // 4. Google Workspace session bridge (verifies OAuth access token directly with Google userinfo)
  app.post('/api/auth/google-session', async (req, res) => {
    const googleAccessToken = typeof req.body?.accessToken === 'string' ? req.body.accessToken.trim() : '';
    if (!googleAccessToken) {
      res.status(400).json({ error: 'Missing Google access token.' });
      return;
    }
    try {
      const infoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${googleAccessToken}` },
      });
      if (!infoRes.ok) {
        res.status(401).json({ error: 'Google token verification failed.' });
        return;
      }
      const profile = (await infoRes.json()) as { email?: string; email_verified?: boolean; name?: string };
      const email = normalizeEmail(profile.email);
      if (!email || profile.email_verified === false) {
        res.status(401).json({ error: 'Verified Google email is required.' });
        return;
      }
      const name = (profile.name || email.split('@')[0]).trim();
      const existing = users.find((u) => u.email === email);

      if (existing) {
        if (existing.approvalStatus === 'pending') {
          res.status(403).json({
            error: 'Your tenant registration is pending System Administrator approval.',
          });
          return;
        }
        if (existing.approvalStatus === 'rejected') {
          res.status(403).json({
            error: 'Your tenant registration was rejected by the System Administrator.',
          });
          return;
        }
        if (!existing.active) {
          res.status(403).json({ error: 'This account is disabled. Contact your administrator.' });
          return;
        }
        const token = createSession({
          userId: existing.id,
          email: existing.email,
          name: existing.name || name,
          role: existing.role,
          ownerAdminId: existing.ownerAdminId,
          buildingId: existing.buildingId,
          tenantId: existing.tenantId,
          authProvider: 'google',
        });
        res.json({ token, user: toPublicUser(existing) });
        return;
      }

      // First verified Google user becomes System Administrator (Super Admin) if none exists via Google yet,
      // otherwise Function Admin so they can manage their own property workspace & user roles.
      const env = getEnvSuperAdmin();
      const isEnvSuper = env.configured && env.email === email;
      const anySuperAdmin = users.some((u) => u.role === 'super_admin' && u.active);
      const assignedRole: UserRole = isEnvSuper || !anySuperAdmin ? 'super_admin' : 'function_admin';
      const now = new Date().toISOString();
      const created: StoredUser = {
        id: generateUserId(assignedRole === 'super_admin' ? 'SA' : 'FA'),
        email,
        name,
        role: assignedRole,
        propertyLabel: assignedRole === 'super_admin' ? 'All Properties (System Wide)' : `${name}'s Property`,
        active: true,
        authProvider: 'google',
        createdAt: now,
        createdBy: 'google-sso',
        updatedAt: now,
      };
      saveUsers([created, ...users]);

      const token = createSession({
        userId: created.id,
        email: created.email,
        name: created.name,
        role: created.role,
        ownerAdminId: created.ownerAdminId,
        buildingId: created.buildingId,
        tenantId: created.tenantId,
        authProvider: 'google',
      });
      res.json({ token, user: toPublicUser(created) });
    } catch {
      res.status(502).json({ error: 'Unable to verify Google session right now.' });
    }
  });

  // 5. Current authenticated session info
  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const sess = req.sessionUser!;
    if (sess.userId === 'ENV-SUPER-ADMIN') {
      res.json({
        user: {
          id: 'ENV-SUPER-ADMIN',
          email: sess.email,
          name: sess.name,
          role: 'super_admin',
          propertyLabel: 'All Properties (System Wide)',
          active: true,
          authProvider: 'password',
          createdAt: new Date().toISOString(),
          createdBy: 'env',
          updatedAt: new Date().toISOString(),
        } satisfies PublicUser,
      });
      return;
    }
    const found = users.find((u) => u.id === sess.userId);
    if (!found || !found.active || found.approvalStatus === 'pending' || found.approvalStatus === 'rejected') {
      sessions.delete(req.sessionToken!);
      res.status(401).json({ error: 'Account is no longer active.' });
      return;
    }
    res.json({ user: toPublicUser(found) });
  });

  // 6. Logout (revoke session token)
  app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
    if (req.sessionToken) sessions.delete(req.sessionToken);
    res.json({ ok: true });
  });

  // 7. Self password change
  app.post('/api/auth/change-password', requireAuth, async (req: AuthedRequest, res) => {
    const sess = req.sessionUser!;
    if (sess.userId === 'ENV-SUPER-ADMIN') {
      res.status(400).json({ error: 'Environment Super Admin password is managed in Secrets settings.' });
      return;
    }
    const target = users.find((u) => u.id === sess.userId);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (newPassword.length < 8) {
      res.status(400).json({ error: 'New password must be at least 8 characters long.' });
      return;
    }
    if (target.passwordHash && target.passwordSalt) {
      const ok = await verifyPassword(currentPassword, target.passwordHash, target.passwordSalt);
      if (!ok) {
        res.status(401).json({ error: 'Current password is incorrect.' });
        return;
      }
    }
    const { hash, salt } = await hashPassword(newPassword);
    const updated = users.map((u) =>
      u.id === target.id
        ? { ...u, passwordHash: hash, passwordSalt: salt, updatedAt: new Date().toISOString() }
        : u
    );
    saveUsers(updated);
    res.json({ ok: true });
  });

  // 8. List users (Super Admin sees all incl. pending registrations; Function Admin sees only own created property users + self)
  app.get('/api/users', requireAuth, requireRole('super_admin', 'function_admin'), (req: AuthedRequest, res) => {
    const sess = req.sessionUser!;
    const visible =
      sess.role === 'super_admin'
        ? users
        : users.filter((u) => u.id === sess.userId || u.ownerAdminId === sess.userId);
    res.json({ users: visible.map(toPublicUser) });
  });

  // 8b. Pending registration summary count (System Admin only)
  app.get('/api/auth/registrations/count', requireAuth, requireRole('super_admin'), (_req: AuthedRequest, res) => {
    const pending = users.filter((u) => u.approvalStatus === 'pending').length;
    res.json({ pending });
  });

  // 8c. System Admin: Approve pending tenant registration
  app.post('/api/users/:id/approve', requireAuth, requireRole('super_admin'), (req: AuthedRequest, res) => {
    const sess = req.sessionUser!;
    const target = users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Registration record not found.' });
      return;
    }
    if (target.approvalStatus !== 'pending' && target.approvalStatus !== 'rejected') {
      res.status(409).json({ error: 'This account is already approved.' });
      return;
    }
    const buildingId =
      typeof req.body?.buildingId === 'string' && req.body.buildingId.trim()
        ? req.body.buildingId.trim().slice(0, 80)
        : target.buildingId;
    const tenantId =
      typeof req.body?.tenantId === 'string' && req.body.tenantId.trim()
        ? req.body.tenantId.trim().slice(0, 80)
        : target.tenantId;
    const propertyLabel =
      typeof req.body?.propertyLabel === 'string' && req.body.propertyLabel.trim()
        ? req.body.propertyLabel.trim().slice(0, 120)
        : target.propertyLabel;

    const now = new Date().toISOString();
    const updated: StoredUser = {
      ...target,
      role: 'tenant',
      active: true,
      approvalStatus: 'approved',
      buildingId,
      tenantId,
      propertyLabel,
      approvedAt: now,
      approvedBy: sess.email,
      rejectedAt: undefined,
      rejectedBy: undefined,
      rejectionReason: undefined,
      updatedAt: now,
    };
    saveUsers(users.map((u) => (u.id === target.id ? updated : u)));
    res.json({ user: toPublicUser(updated) });
  });

  // 8d. System Admin: Reject pending tenant registration
  app.post('/api/users/:id/reject', requireAuth, requireRole('super_admin'), (req: AuthedRequest, res) => {
    const sess = req.sessionUser!;
    const target = users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Registration record not found.' });
      return;
    }
    if (target.role === 'super_admin') {
      res.status(400).json({ error: 'Cannot reject a Super Admin account.' });
      return;
    }
    if (target.approvalStatus !== 'pending') {
      res.status(409).json({ error: 'Only pending registrations can be rejected.' });
      return;
    }
    const reason =
      typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 300) : undefined;
    const now = new Date().toISOString();
    const updated: StoredUser = {
      ...target,
      active: false,
      approvalStatus: 'rejected',
      rejectedAt: now,
      rejectedBy: sess.email,
      rejectionReason: reason || undefined,
      updatedAt: now,
    };
    saveUsers(users.map((u) => (u.id === target.id ? updated : u)));
    revokeUserSessions(target.id);
    res.json({ user: toPublicUser(updated) });
  });

  // 9. Create user with login password (strict hierarchy enforcement)
  app.post('/api/users', requireAuth, requireRole('super_admin', 'function_admin'), async (req: AuthedRequest, res) => {
    const sess = req.sessionUser!;
    const email = normalizeEmail(req.body?.email);
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const role = req.body?.role as UserRole;
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const buildingId = typeof req.body?.buildingId === 'string' && req.body.buildingId.trim() ? req.body.buildingId.trim() : undefined;
    const tenantId = typeof req.body?.tenantId === 'string' && req.body.tenantId.trim() ? req.body.tenantId.trim() : undefined;
    const propertyLabel = typeof req.body?.propertyLabel === 'string' ? req.body.propertyLabel.trim().slice(0, 120) : undefined;
    const active = req.body?.active !== false;

    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    if (name.length < 2 || name.length > 80) {
      res.status(400).json({ error: 'Enter a full name (2–80 characters).' });
      return;
    }
    if (!VALID_ROLES.includes(role)) {
      res.status(400).json({ error: 'Invalid user role.' });
      return;
    }
    if (sess.role === 'function_admin' && !FUNCTION_ADMIN_ASSIGNABLE_ROLES.includes(role)) {
      res.status(403).json({
        error: 'Function Admins can only create Manager, Caretaker, Accountant, or Tenant accounts.',
      });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Login password must be at least 8 characters long.' });
      return;
    }
    if (users.some((u) => u.email === email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }
    if ((role === 'manager' || role === 'caretaker') && !buildingId) {
      res.status(400).json({ error: 'Assign a building for Manager or Caretaker accounts.' });
      return;
    }
    if (role === 'tenant' && !tenantId) {
      res.status(400).json({ error: 'Link a tenant profile for Tenant login accounts.' });
      return;
    }

    const { hash, salt } = await hashPassword(password);
    const now = new Date().toISOString();
    const ownerAdminId =
      role === 'super_admin' || role === 'function_admin'
        ? undefined
        : sess.role === 'function_admin'
        ? sess.userId
        : typeof req.body?.ownerAdminId === 'string' && req.body.ownerAdminId.trim()
        ? req.body.ownerAdminId.trim()
        : undefined;

    const newUser: StoredUser = {
      id: generateUserId(role === 'super_admin' ? 'SA' : role === 'function_admin' ? 'FA' : 'USR'),
      email,
      name,
      role,
      ownerAdminId,
      buildingId: role === 'manager' || role === 'caretaker' ? buildingId : undefined,
      tenantId: role === 'tenant' ? tenantId : undefined,
      propertyLabel: propertyLabel || (role === 'super_admin' ? 'All Properties (System Wide)' : undefined),
      active,
      authProvider: 'password',
      passwordHash: hash,
      passwordSalt: salt,
      createdAt: now,
      createdBy: sess.email,
      updatedAt: now,
    };

    saveUsers([newUser, ...users]);
    res.status(201).json({ user: toPublicUser(newUser) });
  });

  // 10. Update user / reset password (strict ownership & role boundary checks)
  app.patch('/api/users/:id', requireAuth, requireRole('super_admin', 'function_admin'), async (req: AuthedRequest, res) => {
    const sess = req.sessionUser!;
    const targetId = req.params.id;
    const target = users.find((u) => u.id === targetId);
    if (!target) {
      res.status(404).json({ error: 'User account not found.' });
      return;
    }

    if (sess.role === 'function_admin') {
      if (target.ownerAdminId !== sess.userId && target.id !== sess.userId) {
        res.status(403).json({ error: 'You can only manage accounts you created.' });
        return;
      }
      if (req.body?.role && req.body.role !== target.role && !FUNCTION_ADMIN_ASSIGNABLE_ROLES.includes(req.body.role)) {
        res.status(403).json({ error: 'Function Admins cannot promote accounts to Admin roles.' });
        return;
      }
      if (target.id === sess.userId && req.body?.active === false) {
        res.status(400).json({ error: 'You cannot disable your own account.' });
        return;
      }
    }

    if (target.id === sess.userId && req.body?.active === false) {
      res.status(400).json({ error: 'You cannot disable your own active account.' });
      return;
    }

    const nextEmail = req.body?.email ? normalizeEmail(req.body.email) : target.email;
    if (!isValidEmail(nextEmail)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    if (nextEmail !== target.email && users.some((u) => u.email === nextEmail && u.id !== target.id)) {
      res.status(409).json({ error: 'Another account already uses this email.' });
      return;
    }

    const nextRole = (req.body?.role as UserRole) || target.role;
    if (!VALID_ROLES.includes(nextRole)) {
      res.status(400).json({ error: 'Invalid user role.' });
      return;
    }
    if (sess.role === 'function_admin' && target.id === sess.userId && nextRole !== 'function_admin') {
      res.status(403).json({ error: 'Cannot change your own Function Admin role.' });
      return;
    }

    const nextName = typeof req.body?.name === 'string' && req.body.name.trim() ? req.body.name.trim() : target.name;
    const nextActive = typeof req.body?.active === 'boolean' ? req.body.active : target.active;
    const nextPropertyLabel =
      typeof req.body?.propertyLabel === 'string' ? req.body.propertyLabel.trim().slice(0, 120) : target.propertyLabel;
    const nextBuildingId =
      nextRole === 'manager' || nextRole === 'caretaker'
        ? (typeof req.body?.buildingId === 'string' ? req.body.buildingId.trim() : target.buildingId)
        : undefined;
    const nextTenantId =
      nextRole === 'tenant'
        ? (typeof req.body?.tenantId === 'string' ? req.body.tenantId.trim() : target.tenantId)
        : undefined;

    let passwordHash = target.passwordHash;
    let passwordSalt = target.passwordSalt;
    if (typeof req.body?.newPassword === 'string' && req.body.newPassword.length > 0) {
      if (req.body.newPassword.length < 8) {
        res.status(400).json({ error: 'New password must be at least 8 characters long.' });
        return;
      }
      const hashed = await hashPassword(req.body.newPassword);
      passwordHash = hashed.hash;
      passwordSalt = hashed.salt;
    }

    const updatedUser: StoredUser = {
      ...target,
      email: nextEmail,
      name: nextName,
      role: nextRole,
      buildingId: nextBuildingId,
      tenantId: nextTenantId,
      propertyLabel: nextPropertyLabel,
      active: nextActive,
      passwordHash,
      passwordSalt,
      updatedAt: new Date().toISOString(),
    };

    saveUsers(users.map((u) => (u.id === target.id ? updatedUser : u)));
    if (!nextActive) {
      revokeUserSessions(target.id);
    }
    res.json({ user: toPublicUser(updatedUser) });
  });

  // 11. Delete user (strict ownership checks)
  app.delete('/api/users/:id', requireAuth, requireRole('super_admin', 'function_admin'), (req: AuthedRequest, res) => {
    const sess = req.sessionUser!;
    const targetId = req.params.id;
    const target = users.find((u) => u.id === targetId);
    if (!target) {
      res.status(404).json({ error: 'User account not found.' });
      return;
    }
    if (target.id === sess.userId) {
      res.status(400).json({ error: 'You cannot delete your own active account.' });
      return;
    }
    if (sess.role === 'function_admin' && target.ownerAdminId !== sess.userId) {
      res.status(403).json({ error: 'You can only delete accounts you created.' });
      return;
    }

    saveUsers(users.filter((u) => u.id !== target.id));
    revokeUserSessions(target.id);
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------------------
  // Official Meta WhatsApp Business Cloud API Proxy (server-side secret only)
  // ---------------------------------------------------------------------------
  const whatsappAttempts = new Map<string, { count: number; resetAt: number }>();
  const MAX_WA_PER_MIN = 40;

  function checkWhatsAppRateLimit(userId: string): boolean {
    const now = Date.now();
    const entry = whatsappAttempts.get(userId);
    if (!entry || now > entry.resetAt) {
      whatsappAttempts.set(userId, { count: 1, resetAt: now + 60_000 });
      return true;
    }
    if (entry.count >= MAX_WA_PER_MIN) return false;
    entry.count += 1;
    return true;
  }

  function normalizeWhatsAppRecipient(raw: unknown): string {
    if (typeof raw !== 'string') return '';
    let digits = raw.replace(/\D/g, '');
    // Normalize Bangladesh local mobile numbers (e.g., 017xxxxxxxx -> 88017xxxxxxxx)
    if (digits.startsWith('01') && digits.length === 11) {
      digits = `88${digits}`;
    } else if (digits.startsWith('00')) {
      digits = digits.slice(2);
    }
    return digits;
  }

  function getWhatsAppConfig(overridePhoneId?: unknown) {
    const token = (process.env.WHATSAPP_ACCESS_TOKEN || '').trim();
    const envPhoneId = (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
    const rawVersion = (process.env.WHATSAPP_GRAPH_API_VERSION || 'v21.0').trim();
    const graphVersion = /^v\d{1,2}\.\d$/.test(rawVersion) ? rawVersion : 'v21.0';
    const candidatePhoneId =
      envPhoneId || (typeof overridePhoneId === 'string' ? overridePhoneId.trim() : '');
    const validPhoneId = /^\d{6,24}$/.test(candidatePhoneId) ? candidatePhoneId : '';
    return {
      tokenConfigured: token.length > 0,
      token,
      envPhoneIdConfigured: /^\d{6,24}$/.test(envPhoneId),
      phoneNumberId: validPhoneId,
      graphVersion,
    };
  }

  app.get('/api/whatsapp/status', requireAuth, (req: AuthedRequest, res) => {
    const rawPhoneId = typeof req.query.phoneId === 'string' ? req.query.phoneId : '';
    const cfg = getWhatsAppConfig(rawPhoneId);
    res.json({
      configured: cfg.tokenConfigured && Boolean(cfg.phoneNumberId),
      tokenConfigured: cfg.tokenConfigured,
      envPhoneNumberIdSet: cfg.envPhoneIdConfigured,
      phoneNumberIdReady: Boolean(cfg.phoneNumberId),
      graphVersion: cfg.graphVersion,
    });
  });

  app.post(
    '/api/whatsapp/send',
    requireAuth,
    requireRole('super_admin', 'function_admin', 'manager', 'accountant'),
    async (req: AuthedRequest, res) => {
      const sess = req.sessionUser!;
      if (!checkWhatsAppRateLimit(sess.userId)) {
        res.status(429).json({
          error: 'WhatsApp rate limit reached. Please wait a minute before sending more messages.',
        });
        return;
      }

      const cfg = getWhatsAppConfig(req.body?.phoneNumberId);
      if (!cfg.tokenConfigured) {
        res.status(503).json({
          error:
            'WhatsApp Cloud API is not configured yet. Add WHATSAPP_ACCESS_TOKEN in Settings → Secrets.',
          code: 'WA_NOT_CONFIGURED',
        });
        return;
      }
      if (!cfg.phoneNumberId) {
        res.status(400).json({
          error:
            'Missing valid WhatsApp Phone Number ID. Set WHATSAPP_PHONE_NUMBER_ID in Secrets or in System Settings.',
          code: 'WA_PHONE_ID_MISSING',
        });
        return;
      }

      const to = normalizeWhatsAppRecipient(req.body?.to);
      if (to.length < 7 || to.length > 15) {
        res.status(400).json({ error: 'Enter a valid recipient mobile number with country code.' });
        return;
      }

      const templateRaw = req.body?.template;
      let graphPayload: Record<string, unknown>;

      if (templateRaw && typeof templateRaw === 'object') {
        const name = typeof templateRaw.name === 'string' ? templateRaw.name.trim() : '';
        const languageCode =
          typeof templateRaw.languageCode === 'string' && /^[a-z]{2}(_[A-Z]{2})?$/.test(templateRaw.languageCode.trim())
            ? templateRaw.languageCode.trim()
            : 'en_US';
        if (!/^[a-z0-9_]{1,128}$/.test(name)) {
          res.status(400).json({ error: 'Invalid WhatsApp template name.' });
          return;
        }
        const rawParams = Array.isArray(templateRaw.bodyParams) ? templateRaw.bodyParams : [];
        const bodyParams = rawParams.slice(0, 12).map((p: unknown) => ({
          type: 'text',
          text: String(p ?? '').slice(0, 500),
        }));
        graphPayload = {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to,
          type: 'template',
          template: {
            name,
            language: { code: languageCode },
            ...(bodyParams.length > 0
              ? {
                  components: [
                    {
                      type: 'body',
                      parameters: bodyParams,
                    },
                  ],
                }
              : {}),
          },
        };
      } else {
        const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
        if (!message) {
          res.status(400).json({ error: 'Message text is required.' });
          return;
        }
        if (message.length > 4096) {
          res.status(400).json({ error: 'Message exceeds the WhatsApp 4,096-character limit.' });
          return;
        }
        graphPayload = {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to,
          type: 'text',
          text: {
            preview_url: false,
            body: message,
          },
        };
      }

      // Allowlisted Meta Graph API endpoint constructed strictly from validated segments
      const endpoint = `https://graph.facebook.com/${cfg.graphVersion}/${cfg.phoneNumberId}/messages`;

      try {
        const graphRes = await fetch(endpoint, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${cfg.token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(graphPayload),
        });

        const data = (await graphRes.json().catch(() => ({}))) as {
          messages?: Array<{ id?: string }>;
          error?: { message?: string; code?: number; type?: string };
        };

        if (!graphRes.ok) {
          const detail = data?.error?.message || `Meta Graph API returned HTTP ${graphRes.status}`;
          res.status(graphRes.status >= 400 && graphRes.status < 600 ? graphRes.status : 502).json({
            error: `WhatsApp delivery failed: ${detail}`,
            code: data?.error?.code,
          });
          return;
        }

        const messageId = data?.messages?.[0]?.id || '';
        res.json({
          ok: true,
          messageId,
          to,
          sentAt: new Date().toISOString(),
        });
      } catch (err) {
        res.status(502).json({
          error:
            err instanceof Error
              ? `Could not reach Meta WhatsApp Cloud API: ${err.message}`
              : 'Could not reach Meta WhatsApp Cloud API.',
        });
      }
    }
  );

  // Serve Vite dev middleware in development or built dist/ in production
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TENANT REGISTRATION server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
