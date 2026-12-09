import { NextResponse } from 'next/server';
import { requireApiAuth } from '@/lib/auth-guard';
import { createTeam, recordAuditLog } from '@/lib/data/repository';

export async function POST(request: Request) {
  try {
    const auth = await requireApiAuth(['ADMIN', 'MANAGER']);
    if (!auth.ok) return auth.response;

    const body = await request.json();
    if (!body?.name?.trim()) {
      return NextResponse.json({ error: 'Team name is required.' }, { status: 400 });
    }
    const team = await createTeam({
      name: body.name.trim(),
      description: body.description?.trim(),
      color: body.color,
    });

    await recordAuditLog({
      actor_id: auth.currentUser.id,
      actor_name: auth.currentUser.full_name,
      action: 'CREATE',
      entity_type: 'TEAM',
      entity_id: team.id,
      summary: `Created team: ${team.name}`,
    });

    return NextResponse.json(team, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create team';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
