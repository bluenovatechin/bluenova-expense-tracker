import { NextResponse } from 'next/server';
import { createNote, getWorkspaceSnapshot } from '@/lib/data/repository';

export async function POST(request: Request) {
  try {
    const snapshot = await getWorkspaceSnapshot();
    const body = await request.json();
    if (!body?.entity_scope || !body?.entity_id || !body?.content?.trim()) {
      return NextResponse.json({ error: 'Entity and note content are required.' }, { status: 400 });
    }
    const note = await createNote({
      entity_scope: body.entity_scope,
      entity_id: body.entity_id,
      content: body.content.trim(),
      created_by: snapshot.currentUser.id,
    });
    return NextResponse.json(note, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to add note';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
