import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';

export async function POST(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    const body = await request.json();
    const { token: inviteToken } = body as { token?: string };
    if (!inviteToken || typeof inviteToken !== 'string') {
      return NextResponse.json({ error: 'Token is required' }, { status: 400 });
    }

    // Find invite by token
    const invite = await db.workspaceInvite.findUnique({
      where: { token: inviteToken },
      include: { workspace: true },
    });
    if (!invite) {
      return NextResponse.json({ error: 'Invite not found' }, { status: 404 });
    }

    // Check not expired
    if (invite.expiresAt < new Date()) {
      return NextResponse.json({ error: 'This invitation has expired' }, { status: 410 });
    }

    // Check not already accepted
    if (invite.acceptedAt) {
      return NextResponse.json({ error: 'This invitation has already been accepted' }, { status: 409 });
    }

    // Check that logged-in user's email matches the invite email
    if (session.user.email.toLowerCase() !== invite.email.toLowerCase()) {
      return NextResponse.json({ error: 'This invitation was sent to a different email address' }, { status: 403 });
    }

    // Check if already a member of this workspace
    const existingMember = await db.workspaceMember.findFirst({
      where: { userId: session.user.id, workspaceId: invite.workspaceId },
    });
    if (existingMember) {
      // Mark as accepted anyway for consistency
      await db.workspaceInvite.update({
        where: { id: invite.id },
        data: { acceptedAt: new Date() },
      });
      return NextResponse.json({ success: true });
    }

    // Add user as workspace member
    await db.workspaceMember.create({
      data: {
        userId: session.user.id,
        workspaceId: invite.workspaceId,
        role: invite.role,
      },
    });

    // Mark invite as accepted
    await db.workspaceInvite.update({
      where: { id: invite.id },
      data: { acceptedAt: new Date() },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Workspace invite accept error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
