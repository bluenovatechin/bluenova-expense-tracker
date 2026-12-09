import { NextResponse } from 'next/server';
import { requireApiAuth } from '@/lib/auth-guard';
import {
  createClient,
  deleteClient,
  recordAuditLog,
  updateClient,
} from '@/lib/data/repository';

export async function POST(request: Request) {
  try {
    const auth = await requireApiAuth(['ADMIN', 'MANAGER']);
    if (!auth.ok) return auth.response;

    const body = await request.json();
    if (!body?.name?.trim()) {
      return NextResponse.json({ error: 'Client name is required.' }, { status: 400 });
    }
    const client = await createClient({
      name: body.name.trim(),
      company_name: body.company_name?.trim(),
      email: body.email?.trim(),
      phone: body.phone?.trim(),
      store_platform: body.store_platform?.trim(),
      tax_id: body.tax_id?.trim(),
      address: body.address?.trim(),
    });

    await recordAuditLog({
      actor_id: auth.currentUser.id,
      actor_name: auth.currentUser.full_name,
      action: 'CREATE',
      entity_type: 'CLIENT',
      entity_id: client.id,
      summary: `Created client: ${client.name}`,
    });

    return NextResponse.json(client, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create client';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const auth = await requireApiAuth(['ADMIN', 'MANAGER']);
    if (!auth.ok) return auth.response;

    const body = await request.json();
    if (!body?.id || !body?.name?.trim()) {
      return NextResponse.json({ error: 'Client id and name are required.' }, { status: 400 });
    }

    await updateClient(body.id, {
      name: body.name.trim(),
      company_name: body.company_name?.trim() || '',
      email: body.email?.trim() || '',
      phone: body.phone?.trim() || '',
      store_platform: body.store_platform?.trim() || '',
      tax_id: body.tax_id?.trim() || '',
    });

    await recordAuditLog({
      actor_id: auth.currentUser.id,
      actor_name: auth.currentUser.full_name,
      action: 'UPDATE',
      entity_type: 'CLIENT',
      entity_id: body.id,
      summary: `Updated client: ${body.name.trim()}`,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update client';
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
      return NextResponse.json({ error: 'Client id is required.' }, { status: 400 });
    }

    await deleteClient(id);
    await recordAuditLog({
      actor_id: auth.currentUser.id,
      actor_name: auth.currentUser.full_name,
      action: 'DELETE',
      entity_type: 'CLIENT',
      entity_id: id,
      summary: `Deleted client ${id}`,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to delete client';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
