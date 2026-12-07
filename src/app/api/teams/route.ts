import { NextResponse } from 'next/server';
import { createTeam, getWorkspaceSnapshot } from '@/lib/data/repository';

export async function POST(request: Request) {
  try {
    const snapshot = await getWorkspaceSnapshot();
    if (!['ADMIN', 'MANAGER'].includes(snapshot.currentUser.role)) {
      return NextResponse.json({ error: 'Insufficient permissions.' }, { status: 403 });
    }
    const body = await request.json();
    if (!body?.name?.trim()) {
      return NextResponse.json({ error: 'Team name is required.' }, { status: 400 });
    }
    const team = await createTeam({
      name: body.name.trim(),
      description: body.description?.trim(),
      color: body.color,
    });
    return NextResponse.json(team, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create team';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
