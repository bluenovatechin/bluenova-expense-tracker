import { NextResponse } from 'next/server';
import { requireApiAuth } from '@/lib/auth-guard';
import {
  createTeam,
  deleteTeam,
  recordAuditLog,
  updateTeam,
} from '@/lib/data/repository';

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

export async function PUT(request: Request) {
  try {
    const auth = await requireApiAuth(['ADMIN', 'MANAGER']);
    if (!auth.ok) return auth.response;

    const body = await request.json();
    if (!body?.id || !body?.name?.trim()) {
      return NextResponse.json({ error: 'Team id and name are required.' }, { status: 400 });
    }

    await updateTeam(body.id, {
      name: body.name.trim(),
      description: body.description?.trim() || '',
      color: body.color || '#3B82F6',
    });

    await recordAuditLog({
      actor_id: auth.currentUser.id,
      actor_name: auth.currentUser.full_name,
      action: 'UPDATE',
      entity_type: 'TEAM',
      entity_id: body.id,
      summary: `Updated team: ${body.name.trim()}`,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update team';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await requireApiAuth(['ADMIN']);
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Team id is required.' }, { status: 400 });
    }

    await deleteTeam(id);
    await recordAuditLog({
      actor_id: auth.currentUser.id,
      actor_name: auth.currentUser.full_name,
      action: 'DELETE',
      entity_type: 'TEAM',
      entity_id: id,
      summary: `Deleted team ${id}`,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to delete team';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
