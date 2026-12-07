import { NextResponse } from 'next/server';
import { getWorkspaceSnapshot, updateStoreProfile } from '@/lib/data/repository';

export async function PATCH(request: Request) {
  try {
    const snapshot = await getWorkspaceSnapshot();
    if (snapshot.currentUser.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Only Admins can update store settings.' }, { status: 403 });
    }
    const body = await request.json();
    const updated = await updateStoreProfile(body);
    return NextResponse.json(updated);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update store profile';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
