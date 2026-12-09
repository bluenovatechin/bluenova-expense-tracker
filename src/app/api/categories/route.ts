import { NextResponse } from 'next/server';
import { requireApiAuth } from '@/lib/auth-guard';
import { createCategory, deleteCategory } from '@/lib/data/repository';

export async function POST(request: Request) {
  try {
    const auth = await requireApiAuth(['ADMIN', 'MANAGER']);
    if (!auth.ok) return auth.response;

    const body = await request.json();
    if (!body?.name?.trim() || !['CREDIT', 'DEBIT'].includes(body?.type)) {
      return NextResponse.json(
        { error: 'Valid category name and type (CREDIT/DEBIT) are required.' },
        { status: 400 }
      );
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

export async function DELETE(request: Request) {
  try {
    const auth = await requireApiAuth(['ADMIN']);
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Category id is required.' }, { status: 400 });
    }
    await deleteCategory(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to delete category';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
