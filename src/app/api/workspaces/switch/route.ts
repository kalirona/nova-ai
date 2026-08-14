import { NextRequest, NextResponse } from 'next/server';
import { switchWorkspace } from '@/lib/workspace-scope';
import { logAuditEvent } from '@/lib/permissions';

export async function POST(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { workspaceId } = await request.json();
    if (!workspaceId) return NextResponse.json({ error: 'workspaceId required' }, { status: 400 });
    const result = await switchWorkspace(token, workspaceId);
    if (!result.session) return result.response;
    await logAuditEvent({ userId: result.session.user.id, workspaceId, action: 'workspace:switch', resource: 'workspace', resourceId: workspaceId, status: 'success' });
    return NextResponse.json(result.session);
  } catch (error) {
    console.error('Workspace switch error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
