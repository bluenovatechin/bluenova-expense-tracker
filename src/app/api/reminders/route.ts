import { NextResponse } from 'next/server';
import { requireApiAuth } from '@/lib/auth-guard';
import {
  createReminder,
  deleteReminder,
  updateReminderStatus,
} from '@/lib/data/repository';

export async function POST(request: Request) {
  try {
    const auth = await requireApiAuth();
    if (!auth.ok) return auth.response;

    const body = await request.json();
    if (!body?.title?.trim() || !body?.due_at) {
      return NextResponse.json({ error: 'Title and due date are required.' }, { status: 400 });
    }
    const reminder = await createReminder({
      title: body.title.trim(),
      due_at: body.due_at,
      entity_scope: body.entity_scope || null,
      entity_id: body.entity_id || null,
      repeat_rule: body.repeat_rule || null,
      created_by: auth.snapshot.currentUser.id,
    });
    return NextResponse.json(reminder, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create reminder';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await requireApiAuth();
    if (!auth.ok) return auth.response;

    const body = await request.json();
    if (!body?.id || !['PENDING', 'DONE', 'SNOOZED'].includes(body?.status)) {
      return NextResponse.json({ error: 'id and valid status are required.' }, { status: 400 });
    }
    await updateReminderStatus(body.id, body.status, body.due_at);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update reminder';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await requireApiAuth();
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Reminder id is required.' }, { status: 400 });
    }
    await deleteReminder(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to delete reminder';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
