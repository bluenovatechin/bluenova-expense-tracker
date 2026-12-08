import { NextResponse } from 'next/server';
import { requireApiAuth } from '@/lib/auth-guard';
import { createPettyCashAdvance, recordAuditLog } from '@/lib/data/repository';

export async function POST(request: Request) {
  try {
    const auth = await requireApiAuth(['ADMIN', 'MANAGER']);
    if (!auth.ok) return auth.response;

    const body = await request.json();
    if (!body?.person_id || Number(body?.amount) <= 0) {
      return NextResponse.json(
        { error: 'Person and positive advance amount are required.' },
        { status: 400 }
      );
    }

    const advance = await createPettyCashAdvance({
      person_id: body.person_id,
      amount: Number(body.amount),
      given_date: body.given_date || new Date().toISOString().slice(0, 10),
      notes: body.notes?.trim(),
      given_by: auth.snapshot.currentUser.id,
    });

    await recordAuditLog({
      actor_id: auth.snapshot.currentUser.id,
      actor_name: auth.snapshot.currentUser.full_name,
      action: 'CREATE',
      entity_type: 'PETTY_CASH_ADVANCE',
      entity_id: advance.id,
      summary: `Issued petty cash advance of ${advance.amount} to ${advance.person_id}`,
    });

    return NextResponse.json(advance, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to record advance';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
