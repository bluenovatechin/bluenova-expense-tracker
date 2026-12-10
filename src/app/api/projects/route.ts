import { NextResponse } from 'next/server';
import { requireApiAuth } from '@/lib/auth-guard';
import {
  createProject,
  deleteProject,
  recordAuditLog,
  updateProject,
} from '@/lib/data/repository';

export async function POST(request: Request) {
  try {
    const auth = await requireApiAuth(['ADMIN', 'MANAGER']);
    if (!auth.ok) return auth.response;

    const body = await request.json();
    if (!body?.client_id || !body?.name?.trim()) {
      return NextResponse.json({ error: 'Client and project name are required.' }, { status: 400 });
    }
    const project = await createProject({
      client_id: body.client_id,
      name: body.name.trim(),
      product_type: body.product_type?.trim() || undefined,
      billing_type: body.billing_type || 'ONE_TIME',
      budget: Number(body.budget) || 0,
      team_ids: Array.isArray(body.team_ids) ? body.team_ids : [],
      description: body.description?.trim(),
    });

    await recordAuditLog({
      actor_id: auth.currentUser.id,
      actor_name: auth.currentUser.full_name,
      action: 'CREATE',
      entity_type: 'PROJECT',
      entity_id: project.id,
      summary: `Created project: ${project.name}`,
    });

    return NextResponse.json(project, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create project';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const auth = await requireApiAuth(['ADMIN', 'MANAGER']);
    if (!auth.ok) return auth.response;

    const body = await request.json();
    if (!body?.id || !body?.name?.trim()) {
      return NextResponse.json({ error: 'Project id and name are required.' }, { status: 400 });
    }

    await updateProject(body.id, {
      name: body.name.trim(),
      product_type: body.product_type?.trim() || '',
      billing_type: body.billing_type,
      budget: Number(body.budget) || 0,
      status: body.status,
      ...(Array.isArray(body.team_ids) ? { team_ids: body.team_ids } : {}),
      description: body.description?.trim() || '',
    });

    await recordAuditLog({
      actor_id: auth.currentUser.id,
      actor_name: auth.currentUser.full_name,
      action: 'UPDATE',
      entity_type: 'PROJECT',
      entity_id: body.id,
      summary: `Updated project: ${body.name.trim()}`,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update project';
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
      return NextResponse.json({ error: 'Project id is required.' }, { status: 400 });
    }

    await deleteProject(id);
    await recordAuditLog({
      actor_id: auth.currentUser.id,
      actor_name: auth.currentUser.full_name,
      action: 'DELETE',
      entity_type: 'PROJECT',
      entity_id: id,
      summary: `Deleted project ${id}`,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to delete project';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
