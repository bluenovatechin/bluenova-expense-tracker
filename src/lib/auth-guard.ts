import { NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getWorkspaceSnapshot } from '@/lib/data/repository';
import type { UserRole, WorkspaceSnapshot } from '@/types/domain';

export async function requireApiAuth(
  allowedRoles?: UserRole[],
  options?: { fastRead?: boolean }
): Promise<
  | { ok: true; snapshot: WorkspaceSnapshot }
  | { ok: false; response: NextResponse }
> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      return {
        ok: false,
        response: NextResponse.json({ error: 'Auth unavailable.' }, { status: 500 }),
      };
    }

    if (options?.fastRead) {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.user) {
        return {
          ok: false,
          response: NextResponse.json({ error: 'Unauthorized.' }, { status: 401 }),
        };
      }
    } else {
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();
      if (error || !user) {
        return {
          ok: false,
          response: NextResponse.json({ error: 'Unauthorized.' }, { status: 401 }),
        };
      }
    }
  }

  const snapshot = await getWorkspaceSnapshot();
  if (allowedRoles && !allowedRoles.includes(snapshot.currentUser.role)) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Insufficient permissions.' }, { status: 403 }),
    };
  }

  return { ok: true, snapshot };
}
