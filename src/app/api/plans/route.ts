import { NextResponse } from 'next/server';
import { getActivePlans } from '@/lib/plan-service';

// ---------------------------------------------------------------------------
// GET /api/plans — Public endpoint, returns active plans for pricing UI
// ---------------------------------------------------------------------------

export async function GET() {
  try {
    const plans = await getActivePlans();
    return NextResponse.json(plans);
  } catch (error) {
    console.error('Public plans GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
