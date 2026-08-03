import { NextRequest, NextResponse } from 'next/server';
import { validateSession } from '@/lib/auth';
import { isMaintenanceMode, getMaintenanceMessage } from '@/lib/platform-settings';

export async function GET(request: NextRequest) {
  try {
    // Check maintenance mode (non-blocking — returns flag)
    const [maintenance, maintenanceMessage] = await Promise.all([
      isMaintenanceMode(),
      getMaintenanceMessage(),
    ]);

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized', maintenanceMode: maintenance, maintenanceMessage: maintenance ? (maintenanceMessage || 'We\'ll be back soon!') : '' }, { status: 401 });
    }
    const result = await validateSession(token);
    if (!result) {
      return NextResponse.json({ error: 'Invalid session', maintenanceMode: maintenance, maintenanceMessage: maintenance ? (maintenanceMessage || 'We\'ll be back soon!') : '' }, { status: 401 });
    }
    return NextResponse.json({ ...result, maintenanceMode: maintenance, maintenanceMessage: maintenance ? (maintenanceMessage || 'We\'ll be back soon!') : '' });
  } catch (error) {
    console.error('Session validation error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}