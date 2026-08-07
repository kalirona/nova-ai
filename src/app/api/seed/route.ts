import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import bcrypt from 'bcryptjs';

const DEMO_ACCOUNTS = [
  { email: 'owner@demo.ai', password: 'Demo123!', name: 'Owner User', role: 'owner' },
  { email: 'admin@demo.ai', password: 'Demo123!', name: 'Admin User', role: 'admin' },
  { email: 'manager@demo.ai', password: 'Demo123!', name: 'Manager User', role: 'manager' },
  { email: 'member@demo.ai', password: 'Demo123!', name: 'Member User', role: 'member' },
  { email: 'guest@demo.ai', password: 'Demo123!', name: 'Guest User', role: 'guest' },
] as const;

// Seed endpoint — requires owner or admin authentication
export async function POST(request: NextRequest) {
  try {
    // SECURITY: Require authentication
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    // Lazy import to avoid circular dependency
    const { validateSession } = await import('@/lib/auth');
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    // SECURITY: Only owner or admin can seed demo accounts
    if (!['owner', 'admin'].includes(session.memberRole)) {
      return NextResponse.json({ error: 'Forbidden — admin only' }, { status: 403 });
    }

    const results: { email: string; status: string; workspaceRole: string }[] = [];

    // Find or create a shared demo workspace
    let workspace = await db.workspace.findFirst({ where: { slug: 'demo-workspace' } });
    if (!workspace) {
      workspace = await db.workspace.create({
        data: { name: 'Demo Workspace', slug: 'demo-workspace', plan: 'business' },
      });
    }

    for (const acct of DEMO_ACCOUNTS) {
      const existing = await db.user.findUnique({ where: { email: acct.email } });
      if (existing) {
        await db.user.update({ where: { id: existing.id }, data: { role: acct.role } });
        const member = await db.workspaceMember.findUnique({
          where: { userId_workspaceId: { userId: existing.id, workspaceId: workspace.id } },
        });
        if (!member) {
          await db.workspaceMember.create({
            data: { userId: existing.id, workspaceId: workspace.id, role: acct.role },
          });
        } else {
          await db.workspaceMember.update({ where: { id: member.id }, data: { role: acct.role } });
        }
        results.push({ email: acct.email, status: 'updated', workspaceRole: acct.role });
      } else {
        const passwordHash = await bcrypt.hash(acct.password, 12);
        const user = await db.user.create({
          data: { email: acct.email, passwordHash, name: acct.name, role: acct.role, credits: 500 },
        });
        await db.workspaceMember.create({
          data: { userId: user.id, workspaceId: workspace.id, role: acct.role },
        });
        await db.activity.create({
          data: { userId: user.id, type: 'account_created', description: 'Demo account created' },
        });
        results.push({ email: acct.email, status: 'created', workspaceRole: acct.role });
      }
    }

    return NextResponse.json({ success: true, workspace: workspace.name, accounts: results });
  } catch (error) {
    console.error('Seed error:', error);
    // SECURITY: Do not leak internal error details
    return NextResponse.json({ error: 'Seed failed' }, { status: 500 });
  }
}

// GET = check which demo accounts exist (no auth needed — only returns email/name/role of known demo accounts)
export async function GET() {
  try {
    const emails = DEMO_ACCOUNTS.map(a => a.email);
    const users = await db.user.findMany({
      where: { email: { in: emails } },
      select: { email: true, name: true, role: true },
    });
    return NextResponse.json({ accounts: users });
  } catch {
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
