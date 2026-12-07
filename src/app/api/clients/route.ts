import { NextResponse } from 'next/server';
import { createClient, getWorkspaceSnapshot } from '@/lib/data/repository';

export async function POST(request: Request) {
  try {
    const snapshot = await getWorkspaceSnapshot();
    if (!['ADMIN', 'MANAGER'].includes(snapshot.currentUser.role)) {
      return NextResponse.json({ error: 'Insufficient permissions.' }, { status: 403 });
    }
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
    return NextResponse.json(client, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create client';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
