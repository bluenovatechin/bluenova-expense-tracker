import { NextResponse } from 'next/server';
import {
  createLedgerEntry,
  getWorkspaceSnapshot,
  updateLedgerApproval,
} from '@/lib/data/repository';

export async function POST(request: Request) {
  try {
    const snapshot = await getWorkspaceSnapshot();
    const body = await request.json();

    if (!['CREDIT', 'DEBIT'].includes(body?.type)) {
      return NextResponse.json({ error: 'Type must be CREDIT or DEBIT.' }, { status: 400 });
    }
    if (!body?.title?.trim() || Number(body?.amount) < 0 || Number.isNaN(Number(body?.amount))) {
      return NextResponse.json({ error: 'Valid title and non-negative amount are required.' }, { status: 400 });
    }

    const isPrivileged = ['ADMIN', 'MANAGER'].includes(snapshot.currentUser.role);
    const entry = await createLedgerEntry({
      type: body.type,
      title: body.title.trim(),
      amount: Number(body.amount),
      entry_date: body.entry_date || new Date().toISOString().slice(0, 10),
      category_id: body.category_id || null,
      payment_mode: body.payment_mode || 'Bank Transfer',
      account_name: body.account_name || 'Company Bank',
      client_id: body.is_overhead ? null : body.client_id || null,
      project_id: body.is_overhead ? null : body.project_id || null,
      team_id: body.team_id || null,
      person_id: body.person_id || null,
      is_overhead: Boolean(body.is_overhead),
      payment_status: body.payment_status || 'PAID',
      approval_status: isPrivileged ? 'APPROVED' : 'SUBMITTED',
      description: body.description?.trim() || '',
      custom_data: body.custom_data || {},
      created_by: snapshot.currentUser.id,
      approved_by: isPrivileged ? snapshot.currentUser.id : null,
      approved_at: isPrivileged ? new Date().toISOString() : null,
    });

    return NextResponse.json(entry, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create ledger entry';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const snapshot = await getWorkspaceSnapshot();
    if (!['ADMIN', 'MANAGER'].includes(snapshot.currentUser.role)) {
      return NextResponse.json({ error: 'Only Admin/Manager can approve or reject entries.' }, { status: 403 });
    }
    const body = await request.json();
    if (!body?.entryId || !['APPROVED', 'REJECTED'].includes(body?.approval_status)) {
      return NextResponse.json({ error: 'entryId and valid approval_status are required.' }, { status: 400 });
    }
    await updateLedgerApproval(body.entryId, body.approval_status, snapshot.currentUser.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update approval';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
