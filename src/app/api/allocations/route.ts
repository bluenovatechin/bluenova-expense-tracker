import { NextResponse } from 'next/server';
import {
  createSalaryAllocation,
  deleteSalaryAllocation,
  getWorkspaceSnapshot,
} from '@/lib/data/repository';

export async function POST(request: Request) {
  try {
    const snapshot = await getWorkspaceSnapshot();
    if (!['ADMIN', 'MANAGER'].includes(snapshot.currentUser.role)) {
      return NextResponse.json({ error: 'Insufficient permissions.' }, { status: 403 });
    }
    const body = await request.json();
    if (!body?.project_id || !body?.person_id) {
      return NextResponse.json({ error: 'Project and person are required.' }, { status: 400 });
    }
    const allocation = await createSalaryAllocation({
      project_id: body.project_id,
      person_id: body.person_id,
      month_key: body.month_key || new Date().toISOString().slice(0, 7),
      allocation_percent: Number(body.allocation_percent) || 0,
      allocated_amount: Number(body.allocated_amount) || 0,
      notes: body.notes?.trim(),
    });
    return NextResponse.json(allocation, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create allocation';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const snapshot = await getWorkspaceSnapshot();
    if (!['ADMIN', 'MANAGER'].includes(snapshot.currentUser.role)) {
      return NextResponse.json({ error: 'Insufficient permissions.' }, { status: 403 });
    }
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Allocation id is required.' }, { status: 400 });
    }
    await deleteSalaryAllocation(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to delete allocation';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
