import { NextResponse } from 'next/server';
import { requireApiAuth } from '@/lib/auth-guard';
import {
  createRecurringRule,
  recordAuditLog,
  runDueRecurringRules,
} from '@/lib/data/repository';

export async function POST(request: Request) {
  try {
    const auth = await requireApiAuth(['ADMIN', 'MANAGER']);
    if (!auth.ok) return auth.response;

    const body = await request.json();
    if (!body?.title?.trim() || Number(body?.amount) < 0 || !['CREDIT', 'DEBIT'].includes(body?.type)) {
      return NextResponse.json(
        { error: 'Valid type, title, and amount are required.' },
        { status: 400 }
      );
    }

    const rule = await createRecurringRule({
      type: body.type,
      title: body.title.trim(),
      amount: Number(body.amount),
      category_id: body.category_id || null,
      team_id: body.team_id || null,
      project_id: body.is_overhead ? null : body.project_id || null,
      is_overhead: Boolean(body.is_overhead),
      frequency: body.frequency === 'WEEKLY' ? 'WEEKLY' : 'MONTHLY',
      next_run_date: body.next_run_date || new Date().toISOString().slice(0, 10),
    });

    await recordAuditLog({
      actor_id: auth.snapshot.currentUser.id,
      actor_name: auth.snapshot.currentUser.full_name,
      action: 'CREATE',
      entity_type: 'RECURRING_RULE',
      entity_id: rule.id,
      summary: `Created ${rule.frequency} ${rule.type} rule: ${rule.title}`,
    });

    return NextResponse.json(rule, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create recurring rule';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH() {
  try {
    const auth = await requireApiAuth(['ADMIN', 'MANAGER']);
    if (!auth.ok) return auth.response;

    const generated = await runDueRecurringRules(auth.snapshot.currentUser.id);
    return NextResponse.json({ generated });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to run recurring rules';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
