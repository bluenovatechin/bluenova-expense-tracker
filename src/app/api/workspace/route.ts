import { NextResponse } from 'next/server';
import { getWorkspaceSnapshot } from '@/lib/data/repository';

export async function GET() {
  try {
    const snapshot = await getWorkspaceSnapshot();
    return NextResponse.json(snapshot);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load workspace';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
