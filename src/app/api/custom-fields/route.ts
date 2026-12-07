import { NextResponse } from 'next/server';
import { createCustomField, getWorkspaceSnapshot } from '@/lib/data/repository';

export async function POST(request: Request) {
  try {
    const snapshot = await getWorkspaceSnapshot();
    if (!['ADMIN', 'MANAGER'].includes(snapshot.currentUser.role)) {
      return NextResponse.json({ error: 'Insufficient permissions.' }, { status: 403 });
    }
    const body = await request.json();
    if (!body?.label?.trim() || !body?.field_type) {
      return NextResponse.json({ error: 'Field label and data type are required.' }, { status: 400 });
    }
    const field = await createCustomField({
      entity_scope: body.entity_scope || 'LEDGER_ENTRY',
      category_id: body.category_id || null,
      label: body.label.trim(),
      field_type: body.field_type,
      options: Array.isArray(body.options) ? body.options : [],
      is_required: Boolean(body.is_required),
      placeholder: body.placeholder?.trim(),
    });
    return NextResponse.json(field, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create custom field';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
