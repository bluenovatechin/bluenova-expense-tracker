import { NextResponse } from 'next/server';
import { createCategory, getWorkspaceSnapshot } from '@/lib/data/repository';

export async function POST(request: Request) {
  try {
    const snapshot = await getWorkspaceSnapshot();
    if (!['ADMIN', 'MANAGER'].includes(snapshot.currentUser.role)) {
      return NextResponse.json({ error: 'Insufficient permissions.' }, { status: 403 });
    }
    const body = await request.json();
    if (!body?.name?.trim() || !['CREDIT', 'DEBIT'].includes(body?.type)) {
      return NextResponse.json({ error: 'Valid category name and type (CREDIT/DEBIT) are required.' }, { status: 400 });
    }
    const category = await createCategory({
      name: body.name.trim(),
      type: body.type,
      color: body.color,
    });
    return NextResponse.json(category, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create category';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
