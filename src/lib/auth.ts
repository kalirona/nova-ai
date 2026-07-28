import { db } from './db';
import type { User, Workspace, WorkspaceMember } from './types';

const SESSION_DURATION = 30 * 24 * 60 * 60 * 1000; // 30 days

function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash |= 0;
  }
  return 'h_' + Math.abs(hash).toString(36) + '_' + btoa(str.slice(0, 8)).replace(/[^a-zA-Z0-9]/g, '');
}

function generateToken(): string {
  return 'nova_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export async function registerUser(email: string, password: string, name?: string) {
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    return { error: 'Email already registered' };
  }

  const passwordHash = simpleHash(password);
  const user = await db.user.create({
    data: { email, passwordHash, name: name || email.split('@')[0] },
  });

  // Create default workspace
  const slug = email.split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '-');
  const workspace = await db.workspace.create({
    data: { name: `${name || email.split('@')[0]}'s Workspace`, slug },
  });

  // Add user as owner
  await db.workspaceMember.create({
    data: { userId: user.id, workspaceId: workspace.id, role: 'owner' },
  });

  // Create welcome activity
  await db.activity.create({
    data: { userId: user.id, type: 'account_created', description: 'Account created' },
  });

  const token = generateToken();
  await db.session.create({
    data: {
      userId: user.id,
      token,
      expiresAt: new Date(Date.now() + SESSION_DURATION),
    },
  });

  return {
    user: formatUser(user),
    workspace: formatWorkspace(workspace),
    token,
  };
}

export async function loginUser(email: string, password: string) {
  const user = await db.user.findUnique({ where: { email } });
  if (!user || !user.passwordHash) {
    return { error: 'Invalid email or password' };
  }

  const passwordHash = simpleHash(password);
  if (passwordHash !== user.passwordHash) {
    return { error: 'Invalid email or password' };
  }

  // Get workspace
  const member = await db.workspaceMember.findFirst({
    where: { userId: user.id },
    include: { workspace: true },
  });

  if (!member) {
    return { error: 'No workspace found' };
  }

  const token = generateToken();
  await db.session.create({
    data: {
      userId: user.id,
      token,
      expiresAt: new Date(Date.now() + SESSION_DURATION),
    },
  });

  return {
    user: formatUser(user),
    workspace: formatWorkspace(member.workspace),
    token,
  };
}

export async function validateSession(token: string) {
  const session = await db.session.findUnique({
    where: { token },
    include: { user: true },
  });

  if (!session || session.expiresAt < new Date()) {
    return null;
  }

  const member = await db.workspaceMember.findFirst({
    where: { userId: session.userId },
    include: { workspace: true },
  });

  if (!member) return null;

  return {
    user: formatUser(session.user),
    workspace: formatWorkspace(member.workspace),
  };
}

export async function logoutUser(token: string) {
  await db.session.deleteMany({ where: { token } });
}

export async function getUserFromToken(token: string): Promise<User | null> {
  const session = await db.session.findUnique({
    where: { token },
    include: { user: true },
  });
  if (!session || session.expiresAt < new Date()) return null;
  return formatUser(session.user);
}

function formatUser(user: { id: string; email: string; name: string | null; image: string | null; role: string; credits: number; createdAt: Date }): User {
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

function formatWorkspace(workspace: { id: string; name: string; slug: string; image: string | null; plan: string; createdAt: Date }): Workspace {
  return {
    id: workspace.id,
    name: workspace.name,
    slug: workspace.slug,
    image: workspace.image,
    plan: workspace.plan,
    createdAt: workspace.createdAt.toISOString(),
  };
}
