import { NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { readLocalWorkspace } from '@/lib/data/local-store';
import { getWorkspaceSnapshot } from '@/lib/data/repository';
import type { Profile, UserRole, WorkspaceSnapshot } from '@/types/domain';

export async function requireApiAuth(
  allowedRoles?: UserRole[],
  options?: { fastRead?: boolean; includeSnapshot?: boolean }
): Promise<
  | { ok: true; currentUser: Profile; snapshot?: WorkspaceSnapshot }
  | { ok: false; response: NextResponse }
> {
  if (!isSupabaseConfigured()) {
    if (options?.includeSnapshot) {
      const snapshot = await getWorkspaceSnapshot();
      if (allowedRoles && !allowedRoles.includes(snapshot.currentUser.role)) {
        return {
          ok: false,
          response: NextResponse.json({ error: 'Insufficient permissions.' }, { status: 403 }),
        };
      }
      return { ok: true, currentUser: snapshot.currentUser, snapshot };
    }
    const ws = await readLocalWorkspace();
    if (allowedRoles && !allowedRoles.includes(ws.currentUser.role)) {
      return {
        ok: false,
        response: NextResponse.json({ error: 'Insufficient permissions.' }, { status: 403 }),
      };
    }
    return { ok: true, currentUser: ws.currentUser };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Auth unavailable.' }, { status: 500 }),
    };
  }

  let userId: string | null = null;
  let userEmail = '';
  let userMetaName = '';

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
    userId = session.user.id;
    userEmail = session.user.email || '';
    userMetaName = (session.user.user_metadata?.full_name as string) || '';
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
    userId = user.id;
    userEmail = user.email || '';
    userMetaName = (user.user_metadata?.full_name as string) || '';
  }

  if (options?.includeSnapshot) {
    const snapshot = await getWorkspaceSnapshot();
    if (allowedRoles && !allowedRoles.includes(snapshot.currentUser.role)) {
      return {
        ok: false,
        response: NextResponse.json({ error: 'Insufficient permissions.' }, { status: 403 }),
      };
    }
    return { ok: true, currentUser: snapshot.currentUser, snapshot };
  }

  // Fast single-row profile lookup by auth id, with email fallback for pre-created directory members
  let { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (!profile && userEmail) {
    const { data: byEmail } = await supabase
      .from('profiles')
      .select('*')
      .ilike('email', userEmail)
      .maybeSingle();
    profile = byEmail;
  }

  const currentUser: Profile = profile || {
    id: userId,
    full_name: userMetaName || userEmail.split('@')[0] || 'User',
    email: userEmail,
    role: 'STAFF',
    pay_type: 'MONTHLY',
    base_rate: 0,
    is_active: true,
    created_at: new Date().toISOString(),
  };

  if (allowedRoles && !allowedRoles.includes(currentUser.role)) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Insufficient permissions.' }, { status: 403 }),
    };
  }

  return { ok: true, currentUser };
}
