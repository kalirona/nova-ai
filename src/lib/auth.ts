import { db } from './db';
import type { User, Workspace } from './types';
import type { WorkspaceRole } from './permissions';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

const SESSION_DURATION = 30 * 24 * 60 * 60 * 1000; // 30 days
const BCRYPT_ROUNDS = 12;

// ---------------------------------------------------------------------------
// Input validation helpers
// ---------------------------------------------------------------------------

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

/** Strip HTML tags and trim whitespace. Keeps & , . - _ ' */
function sanitize(str: string): string {
  return str
    .replace(/<[^>]*>/g, '')   // strip HTML tags
    .replace(/[<>"']|\x00/g, '')   // strip dangerous chars but keep &
    .trim()
    .slice(0, 200);            // limit length
}

function validatePassword(password: string): string | null {
  if (password.length < 6) return 'Password must be at least 6 characters';
  if (password.length > 128) return 'Password is too long';
  return null;
}

function generateToken(): string {
  return 'bh_' + crypto.randomBytes(24).toString('base64url');
}

// ---------------------------------------------------------------------------
// Auth functions
// ---------------------------------------------------------------------------

interface SessionMeta {
  userAgent?: string;
  ip?: string;
}

export async function registerUser(email: string, password: string, name?: string, meta?: SessionMeta) {
  // Server-side validation
  if (!email || typeof email !== 'string') return { error: 'Email is required' };
  if (!isValidEmail(email)) return { error: 'Invalid email address' };
  if (email.length > 254) return { error: 'Email is too long' };

  const pwdErr = validatePassword(password);
  if (pwdErr) return { error: pwdErr };

  const existing = await db.user.findUnique({ where: { email: email.toLowerCase() } });
  if (existing) {
    return { error: 'Email already registered' };
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const cleanName = sanitize(name || email.split('@')[0]) || 'User';
  const cleanEmail = email.toLowerCase().trim();

  // First user becomes platform owner
  const userCount = await db.user.count();
  const isFirstUser = userCount === 0;

  const user = await db.user.create({
    data: { email: cleanEmail, passwordHash, name: cleanName, role: isFirstUser ? 'owner' : 'member' },
  });

  // Create default workspace
  const slug = cleanEmail.split('@')[0].replace(/[^a-z0-9]/g, '-').slice(0, 48);
  const workspace = await db.workspace.create({
    data: { name: `${cleanName}'s Workspace`, slug },
  });

  // Add user as owner
  await db.workspaceMember.create({
    data: { userId: user.id, workspaceId: workspace.id, role: 'owner' },
  });

  // Create welcome activity
  await db.activity.create({
    data: { userId: user.id, type: 'account_created', description: 'Account created' },
  });

  // Send welcome email (fire-and-forget)
  import('./email').then(({ sendWelcomeEmail }) => {
    sendWelcomeEmail(cleanEmail, cleanName).catch(() => {});
  });

  const token = generateToken();
  await db.session.create({
    data: {
      userId: user.id,
      token,
      expiresAt: new Date(Date.now() + SESSION_DURATION),
      userAgent: meta?.userAgent?.slice(0, 500) || null,
      ip: meta?.ip?.slice(0, 45) || null,
      activeWorkspaceId: workspace.id,
    },
  });

  return {
    user: formatUser(user),
    workspace: formatWorkspace(workspace),
    token,
  };
}

// Legacy hash detection — old passwords start with 'h_'
function isLegacyHash(hash: string): boolean {
  return hash.startsWith('h_');
}

function legacyHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash |= 0;
  }
  return 'h_' + Math.abs(hash).toString(36) + '_' + btoa(str.slice(0, 8)).replace(/[^a-zA-Z0-9]/g, '');
}

/**
 * List all workspaces a user belongs to.
 * Used by the workspace switcher UI.
 */
export async function getUserWorkspaces(userId: string) {
  const members = await db.workspaceMember.findMany({
    where: { userId },
    include: { workspace: true },
    orderBy: { joinedAt: 'desc' },
  });
  return members.map((m) => ({
    workspaceId: m.workspaceId,
    role: m.role,
    ...formatWorkspace(m.workspace),
  }));
}

export async function loginUser(email: string, password: string, meta?: SessionMeta) {
  const cleanEmail = (email || '').toLowerCase().trim();
  if (!cleanEmail || !password) {
    return { error: 'Invalid email or password' };
  }

  const user = await db.user.findUnique({ where: { email: cleanEmail } });
  if (!user || !user.passwordHash) {
    return { error: 'Invalid email or password' };
  }

  let valid = false;

  if (isLegacyHash(user.passwordHash)) {
    // Legacy hash — compare with old method, then upgrade to bcrypt
    const legacy = legacyHash(password);
    if (legacy === user.passwordHash) {
      // Upgrade to bcrypt on successful login
      const newHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
      await db.user.update({
        where: { id: user.id },
        data: { passwordHash: newHash },
      });
      valid = true;
    }
  } else {
    valid = await bcrypt.compare(password, user.passwordHash);
  }

  if (!valid) {
    return { error: 'Invalid email or password' };
  }

  // Get workspace — pick most recent for determinism
  const member = await db.workspaceMember.findFirst({
    where: { userId: user.id },
    include: { workspace: true },
    orderBy: { joinedAt: 'desc' },
  });

  let workspace = member?.workspace;
  if (!member || !workspace) {
    // Auto-create a workspace if missing (edge case recovery)
    const slug = cleanEmail.split('@')[0].replace(/[^a-z0-9]/g, '-').slice(0, 48);
    workspace = await db.workspace.create({
      data: { name: `${user.name || cleanEmail}'s Workspace`, slug },
    });
    await db.workspaceMember.create({
      data: { userId: user.id, workspaceId: workspace.id, role: 'owner' },
    });
  }

  // Clean up expired sessions for this user
  await db.session.deleteMany({
    where: {
      userId: user.id,
      expiresAt: { lt: new Date() },
    },
  });

  const token = generateToken();
  await db.session.create({
    data: {
      userId: user.id,
      token,
      expiresAt: new Date(Date.now() + SESSION_DURATION),
      userAgent: meta?.userAgent?.slice(0, 500) || null,
      ip: meta?.ip?.slice(0, 45) || null,
      activeWorkspaceId: workspace.id,
    },
  });

  return {
    user: formatUser(user),
    workspace: formatWorkspace(workspace),
    token,
  };
}

export interface SessionResult {
  user: {
    id: string;
    email: string;
    name: string | null;
    image: string | null;
    role: string;
    credits: number;
  };
  workspace: {
    id: string;
    name: string;
    slug: string;
    image: string | null;
    plan: string;
  };
  memberRole: WorkspaceRole;
  workspaceId: string;
}

const USER_SAFE_SELECT = {
  id: true, email: true, name: true, image: true, role: true, credits: true, createdAt: true, updatedAt: true,
} as const;

export async function validateSession(
  token: string,
  options?: { workspaceId?: string },
): Promise<SessionResult | null> {
  const session = await db.session.findUnique({
    where: { token },
    include: { user: { select: USER_SAFE_SELECT } },
  });

  if (!session || session.expiresAt < new Date()) {
    if (session) {
      db.session.delete({ where: { id: session.id } }).catch(() => {});
    }
    return null;
  }

  // Priority 1: Session.activeWorkspaceId (server-side truth, set by switchWorkspace)
  if (session.activeWorkspaceId) {
    const member = await db.workspaceMember.findFirst({
      where: { userId: session.userId, workspaceId: session.activeWorkspaceId },
      include: { workspace: true },
    });
    if (member) {
      return {
        user: formatUser(session.user),
        workspace: formatWorkspace(member.workspace),
        memberRole: (member.role || 'member') as WorkspaceRole,
        workspaceId: member.workspaceId,
      };
    }
    // activeWorkspaceId points to invalid membership — clear it
    await db.session.update({
      where: { id: session.id },
      data: { activeWorkspaceId: null },
    }).catch(() => {});
  }

  // Priority 2: Explicit workspaceId option (x-workspace-id header path)
  if (options?.workspaceId) {
    const member = await db.workspaceMember.findFirst({
      where: { userId: session.userId, workspaceId: options.workspaceId },
      include: { workspace: true },
    });
    if (!member) return null;
    // Persist the workspace choice for future requests
    await db.session.update({
      where: { id: session.id },
      data: { activeWorkspaceId: options.workspaceId },
    }).catch(() => {});
    return {
      user: formatUser(session.user),
      workspace: formatWorkspace(member.workspace),
      memberRole: (member.role || 'member') as WorkspaceRole,
      workspaceId: member.workspaceId,
    };
  }

  // Priority 3: Deterministic fallback — most recently joined workspace
  const member = await db.workspaceMember.findFirst({
    where: { userId: session.userId },
    include: { workspace: true },
    orderBy: { joinedAt: 'desc' },
  });

  if (!member) return null;

  // Persist the fallback choice
  await db.session.update({
    where: { id: session.id },
    data: { activeWorkspaceId: member.workspaceId },
  }).catch(() => {});

  return {
    user: formatUser(session.user),
    workspace: formatWorkspace(member.workspace),
    memberRole: (member.role || 'member') as WorkspaceRole,
    workspaceId: member.workspaceId,
  };
}

export async function logoutUser(token: string) {
  await db.session.deleteMany({ where: { token } });
}

export async function getUserFromToken(token: string): Promise<User | null> {
  const session = await db.session.findUnique({
    where: { token },
    include: { user: { select: USER_SAFE_SELECT } },
  });
  if (!session || session.expiresAt < new Date()) return null;
  return formatUser(session.user);
}

// ---------------------------------------------------------------------------
// Rate limiting (in-memory, per endpoint)
// ---------------------------------------------------------------------------

const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_WINDOW = 60 * 1000; // 1 minute
const RATE_LIMIT_MAX = 10; // max requests per window

export function checkRateLimit(identifier: string): { allowed: boolean; retryAfter?: number } {
  const now = Date.now();
  let entry = rateLimitMap.get(identifier);

  if (!entry || now > entry.resetAt) {
    entry = { count: 0, resetAt: now + RATE_LIMIT_WINDOW };
    rateLimitMap.set(identifier, entry);
  }

  entry.count++;

  if (entry.count > RATE_LIMIT_MAX) {
    return { allowed: false, retryAfter: Math.ceil((entry.resetAt - now) / 1000) };
  }

  return { allowed: true };
}

// Clean up old rate limit entries every 5 minutes
if (typeof globalThis !== 'undefined') {
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of rateLimitMap) {
      if (now > entry.resetAt) rateLimitMap.delete(key);
    }
  }, 5 * 60 * 1000);

  // Prevent the timer from keeping the process alive in test environments
  if (typeof cleanupTimer.unref === 'function') {
    cleanupTimer.unref();
  }
}

// ---------------------------------------------------------------------------
// Formatters
// ---------------------------------------------------------------------------

function formatUser(user: {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
  role: string;
  credits: number;
  createdAt: Date;
}): User {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    image: user.image,
    role: user.role,
    credits: user.credits,
    createdAt: user.createdAt.toISOString(),
  };
}

function formatWorkspace(workspace: {
  id: string;
  name: string;
  slug: string;
  image: string | null;
  plan: string;
  createdAt: Date;
}): Workspace {
  return {
    id: workspace.id,
    name: workspace.name,
    slug: workspace.slug,
    image: workspace.image,
    plan: workspace.plan,
    createdAt: workspace.createdAt.toISOString(),
  };
}
