import { NextResponse } from 'next/server';
import { requireApiAuth } from '@/lib/auth-guard';
import { checkRateLimit } from '@/lib/rate-limit';
import { broadcastWorkspaceChange } from '@/lib/events';
import {
  archiveLedgerEntry,
  createLedgerEntry,
  recordAuditLog,
  updateLedgerApproval,
  updateLedgerEntry,
} from '@/lib/data/repository';

export async function POST(request: Request) {
  try {
    const auth = await requireApiAuth();
    if (!auth.ok) return auth.response;
    const { snapshot } = auth;

    const rl = checkRateLimit(`ledger:${snapshot.currentUser.id}`, 60, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
    }

    const body = await request.json();
    if (!['CREDIT', 'DEBIT'].includes(body?.type)) {
      return NextResponse.json({ error: 'Type must be CREDIT or DEBIT.' }, { status: 400 });
    }
    if (!body?.title?.trim() || Number(body?.amount) < 0 || Number.isNaN(Number(body?.amount))) {
      return NextResponse.json({ error: 'Valid title and non-negative amount are required.' }, { status: 400 });
    }

    const isPrivileged = ['ADMIN', 'MANAGER'].includes(snapshot.currentUser.role);
    const exchangeRate = Number(body.exchange_rate) > 0 ? Number(body.exchange_rate) : 1;
    const baseAmount = Number(body.amount) * exchangeRate;

    const entry = await createLedgerEntry({
      type: body.type,
      title: body.title.trim(),
      amount: baseAmount,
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
      tax_amount: Number(body.tax_amount) || 0,
      currency_code: body.currency_code || snapshot.storeProfile.currency || 'INR',
      exchange_rate: exchangeRate,
      created_by: snapshot.currentUser.id,
      approved_by: isPrivileged ? snapshot.currentUser.id : null,
      approved_at: isPrivileged ? new Date().toISOString() : null,
    });

    await recordAuditLog({
      actor_id: snapshot.currentUser.id,
      actor_name: snapshot.currentUser.full_name,
      action: 'CREATE',
      entity_type: 'LEDGER_ENTRY',
      entity_id: entry.id,
      summary: `Created ${entry.type}: ${entry.title} (${entry.amount})`,
    });
    broadcastWorkspaceChange('ledger:create');

    return NextResponse.json(entry, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create ledger entry';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await requireApiAuth(['ADMIN', 'MANAGER']);
    if (!auth.ok) return auth.response;
    const { snapshot } = auth;

    const body = await request.json();
    if (!body?.entryId || !['APPROVED', 'REJECTED'].includes(body?.approval_status)) {
      return NextResponse.json({ error: 'entryId and valid approval_status are required.' }, { status: 400 });
    }
    await updateLedgerApproval(body.entryId, body.approval_status, snapshot.currentUser.id);

    await recordAuditLog({
      actor_id: snapshot.currentUser.id,
      actor_name: snapshot.currentUser.full_name,
      action: body.approval_status,
      entity_type: 'LEDGER_ENTRY',
      entity_id: body.entryId,
      summary: `Marked entry ${body.entryId} as ${body.approval_status}`,
    });
    broadcastWorkspaceChange('ledger:approval');

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update approval';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const auth = await requireApiAuth(['ADMIN', 'MANAGER']);
    if (!auth.ok) return auth.response;
    const { snapshot } = auth;

    const body = await request.json();
    if (!body?.id || !body?.title?.trim() || Number(body?.amount) < 0) {
      return NextResponse.json({ error: 'id, title, and valid amount are required.' }, { status: 400 });
    }

    await updateLedgerEntry(body.id, {
      title: body.title.trim(),
      amount: Number(body.amount),
      entry_date: body.entry_date,
      payment_mode: body.payment_mode,
      payment_status: body.payment_status,
      tax_amount: Number(body.tax_amount) || 0,
      description: body.description?.trim() || '',
    });

    await recordAuditLog({
      actor_id: snapshot.currentUser.id,
      actor_name: snapshot.currentUser.full_name,
      action: 'UPDATE',
      entity_type: 'LEDGER_ENTRY',
      entity_id: body.id,
      summary: `Updated entry: ${body.title.trim()} (${body.amount})`,
    });
    broadcastWorkspaceChange('ledger:update');

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update entry';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await requireApiAuth(['ADMIN']);
    if (!auth.ok) return auth.response;
    const { snapshot } = auth;

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Entry id is required.' }, { status: 400 });
    }

    await archiveLedgerEntry(id);
    await recordAuditLog({
      actor_id: snapshot.currentUser.id,
      actor_name: snapshot.currentUser.full_name,
      action: 'ARCHIVE',
      entity_type: 'LEDGER_ENTRY',
      entity_id: id,
      summary: `Archived ledger entry ${id}`,
    });
    broadcastWorkspaceChange('ledger:archive');

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to archive entry';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
