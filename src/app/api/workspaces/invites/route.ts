import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';
import { hasMinimumRole, canManageRole, type WorkspaceRole } from '@/lib/permissions';
import { sendInvitationEmail } from '@/lib/email';
import crypto from 'crypto';

const VALID_ROLES = ['owner', 'admin', 'manager', 'member', 'guest'] as const;

// ---------------------------------------------------------------------------
// POST — Create invite
// ---------------------------------------------------------------------------

export async function POST(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    // Owner / admin / manager can invite
    if (!hasMinimumRole(session.memberRole, 'manager')) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
    }

    const body = await request.json();
    const { email, role } = body as { email?: string; role?: string };

    if (!email || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      return NextResponse.json({ error: 'Invalid email address' }, { status: 400 });
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Determine allowed roles based on inviter
    let allowedRoles: string[];
    if (session.memberRole === 'owner' || session.memberRole === 'admin') {
      allowedRoles = ['member', 'guest', 'manager'];
    } else {
      allowedRoles = ['member', 'guest'];
    }

    const inviteRole = role || 'member';
    if (!allowedRoles.includes(inviteRole)) {
      return NextResponse.json({ error: `Invalid role. Allowed: ${allowedRoles.join(', ')}` }, { status: 400 });
    }

    // Check if user is already a member
    const existingUser = await db.user.findUnique({ where: { email: normalizedEmail } });
    if (existingUser) {
      const existingMember = await db.workspaceMember.findFirst({
        where: { userId: existingUser.id, workspaceId: session.workspaceId },
      });
      if (existingMember) {
        return NextResponse.json({ error: 'This user is already a member of the workspace' }, { status: 409 });
      }
    }

    // Check for existing pending invite
    const existingInvite = await db.workspaceInvite.findFirst({
      where: {
        email: normalizedEmail,
        workspaceId: session.workspaceId,
        acceptedAt: null,
        expiresAt: { gt: new Date() },
      },
    });

    if (existingInvite) {
      // Update existing invite instead of creating duplicate
      const token = `inv_${crypto.randomBytes(32).toString('hex')}`;
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      const updated = await db.workspaceInvite.update({
        where: { id: existingInvite.id },
        data: { role: inviteRole, token, expiresAt, invitedBy: session.user.id },
      });

      // Send email (fire-and-forget)
      const inviteUrl = `${process.env.NEXT_PUBLIC_APP_URL || ''}/invite?token=${token}`;
      sendInvitationEmail(normalizedEmail, session.user.name || session.user.email, session.workspace.name, inviteUrl).catch(() => {});

      return NextResponse.json({
        success: true,
        invite: { id: updated.id, email: updated.email, role: updated.role, expiresAt: updated.expiresAt.toISOString() },
      });
    }

    // Create new invite
    const token = `inv_${crypto.randomBytes(32).toString('hex')}`;
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const invite = await db.workspaceInvite.create({
      data: {
        email: normalizedEmail,
        role: inviteRole,
        workspaceId: session.workspaceId,
        invitedBy: session.user.id,
        token,
        expiresAt,
      },
    });

    // Send email (fire-and-forget)
    const inviteUrl = `${process.env.NEXT_PUBLIC_APP_URL || ''}/invite?token=${token}`;
    sendInvitationEmail(normalizedEmail, session.user.name || session.user.email, session.workspace.name, inviteUrl).catch(() => {});

    return NextResponse.json({
      success: true,
      invite: { id: invite.id, email: invite.email, role: invite.role, expiresAt: invite.expiresAt.toISOString() },
    });
  } catch (error) {
    console.error('Workspace invite POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// GET — List pending invites
// ---------------------------------------------------------------------------

export async function GET(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    // Owner / admin / manager can view
    if (!hasMinimumRole(session.memberRole, 'manager')) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
    }

    const invites = await db.workspaceInvite.findMany({
      where: {
        workspaceId: session.workspaceId,
        acceptedAt: null,
        expiresAt: { gt: new Date() },
      },
      include: { inviter: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({
      invites: invites.map((inv) => ({
        id: inv.id,
        email: inv.email,
        role: inv.role,
        expiresAt: inv.expiresAt.toISOString(),
        createdAt: inv.createdAt.toISOString(),
        inviter: inv.inviter,
      })),
    });
  } catch (error) {
    console.error('Workspace invite GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// DELETE — Revoke invite (owner / admin only)
// ---------------------------------------------------------------------------

export async function DELETE(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    // Owner / admin only
    if (!hasMinimumRole(session.memberRole, 'admin')) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
    }

    const body = await request.json();
    const { inviteId } = body as { inviteId?: string };
    if (!inviteId || typeof inviteId !== 'string') {
      return NextResponse.json({ error: 'inviteId is required' }, { status: 400 });
    }

    // Verify invite belongs to this workspace
    const invite = await db.workspaceInvite.findFirst({
      where: { id: inviteId, workspaceId: session.workspaceId },
    });
    if (!invite) {
      return NextResponse.json({ error: 'Invite not found' }, { status: 404 });
    }

    await db.workspaceInvite.delete({ where: { id: inviteId } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Workspace invite DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
