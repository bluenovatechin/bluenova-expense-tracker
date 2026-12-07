import { NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { switchLocalRole } from '@/lib/data/repository';
import type { UserRole } from '@/types/domain';

export async function POST(request: Request) {
  try {
    if (isSupabaseConfigured()) {
      return NextResponse.json(
        { error: 'Role switching is only available in Local Workspace Mode.' },
        { status: 400 }
      );
    }
    const body = await request.json();
    const role = body?.role as UserRole;
    if (!['ADMIN', 'MANAGER', 'STAFF'].includes(role)) {
      return NextResponse.json({ error: 'Invalid role.' }, { status: 400 });
    }
    const user = await switchLocalRole(role);
    return NextResponse.json(user);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to switch role';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
