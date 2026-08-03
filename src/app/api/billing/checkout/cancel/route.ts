import { NextRequest, NextResponse } from 'next/server';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

export async function GET(_request: NextRequest) {
  return NextResponse.redirect(`${APP_URL}/?billing=cancelled`);
}
