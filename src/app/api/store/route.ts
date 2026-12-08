import { NextResponse } from 'next/server';
import { requireApiAuth } from '@/lib/auth-guard';
import { recordAuditLog, updateStoreProfile } from '@/lib/data/repository';

export async function PATCH(request: Request) {
  try {
    const auth = await requireApiAuth(['ADMIN']);
    if (!auth.ok) return auth.response;

    const body = await request.json();
    const updated = await updateStoreProfile(body);

    await recordAuditLog({
      actor_id: auth.snapshot.currentUser.id,
      actor_name: auth.snapshot.currentUser.full_name,
      action: 'UPDATE',
      entity_type: 'STORE_PROFILE',
      entity_id: updated.id,
      summary: `Updated store profile (${updated.business_name})`,
    });

    return NextResponse.json(updated);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update store profile';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
