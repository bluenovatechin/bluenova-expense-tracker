import { NextResponse } from 'next/server';
import { requireApiAuth } from '@/lib/auth-guard';

export async function GET() {
  try {
    const auth = await requireApiAuth(undefined, {
      fastRead: true,
      includeSnapshot: true,
    });
    if (!auth.ok) return auth.response;
    return NextResponse.json(auth.snapshot);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load workspace';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
