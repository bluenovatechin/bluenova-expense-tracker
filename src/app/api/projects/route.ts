import { NextResponse } from 'next/server';
import { createProject, getWorkspaceSnapshot } from '@/lib/data/repository';

export async function POST(request: Request) {
  try {
    const snapshot = await getWorkspaceSnapshot();
    if (!['ADMIN', 'MANAGER'].includes(snapshot.currentUser.role)) {
      return NextResponse.json({ error: 'Insufficient permissions.' }, { status: 403 });
    }
    const body = await request.json();
    if (!body?.client_id || !body?.name?.trim()) {
      return NextResponse.json({ error: 'Client and project name are required.' }, { status: 400 });
    }
    const project = await createProject({
      client_id: body.client_id,
      name: body.name.trim(),
      billing_type: body.billing_type || 'ONE_TIME',
      budget: Number(body.budget) || 0,
      description: body.description?.trim(),
    });
    return NextResponse.json(project, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create project';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
