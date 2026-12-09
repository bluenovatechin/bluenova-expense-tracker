import { NextResponse } from 'next/server';
import { requireApiAuth } from '@/lib/auth-guard';
import {
  createTeamMember,
  deleteTeamMember,
  provisionSupabaseAuthUser,
  recordAuditLog,
  updateTeamMember,
} from '@/lib/data/repository';

export async function POST(request: Request) {
  try {
    const auth = await requireApiAuth(['ADMIN']);
    if (!auth.ok) return auth.response;

    const body = await request.json();
    if (!body?.full_name?.trim() || !body?.email?.trim()) {
      return NextResponse.json({ error: 'Name and email are required.' }, { status: 400 });
    }

    const email = body.email.trim().toLowerCase();
    const fullName = body.full_name.trim();
    let authNote: string | undefined;
    let authUserId: string | undefined;

    if (body.password && String(body.password).length >= 6) {
      const prov = await provisionSupabaseAuthUser({
        email,
        password: String(body.password),
        full_name: fullName,
      });
      if (!prov.provisioned) {
        authNote = prov.note;
      } else {
        authUserId = prov.userId;
      }
    }

    const member = await createTeamMember({
      id: authUserId,
      full_name: fullName,
      email,
      role: body.role || 'STAFF',
      team_id: body.team_id || null,
      designation: body.designation?.trim(),
      pay_type: body.pay_type || 'MONTHLY',
      base_rate: Number(body.base_rate) || 0,
      salary_date: body.salary_date?.trim() || undefined,
    });

    await recordAuditLog({
      actor_id: auth.currentUser.id,
      actor_name: auth.currentUser.full_name,
      action: 'CREATE',
      entity_type: 'PROFILE',
      entity_id: member.id,
      summary: `Added team member: ${member.full_name} (${member.role})`,
    });

    return NextResponse.json({ ...member, authNote }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to add member';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const auth = await requireApiAuth(['ADMIN']);
    if (!auth.ok) return auth.response;

    const body = await request.json();
    if (!body?.id || !body?.full_name?.trim()) {
      return NextResponse.json({ error: 'Member id and name are required.' }, { status: 400 });
    }

    let authNote: string | undefined;
    if (body.password && String(body.password).length >= 6 && body.email) {
      const prov = await provisionSupabaseAuthUser({
        email: String(body.email).trim().toLowerCase(),
        password: String(body.password),
        full_name: body.full_name.trim(),
      });
      if (!prov.provisioned) authNote = prov.note;
    }

    await updateTeamMember(body.id, {
      full_name: body.full_name.trim(),
      role: body.role,
      team_id: body.team_id || null,
      designation: body.designation?.trim() || '',
      pay_type: body.pay_type,
      base_rate: Number(body.base_rate) || 0,
      salary_date: body.salary_date?.trim() || '',
    });

    await recordAuditLog({
      actor_id: auth.currentUser.id,
      actor_name: auth.currentUser.full_name,
      action: 'UPDATE',
      entity_type: 'PROFILE',
      entity_id: body.id,
      summary: `Updated team member: ${body.full_name.trim()}`,
    });

    return NextResponse.json({ ok: true, authNote });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update member';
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
      return NextResponse.json({ error: 'Member id is required.' }, { status: 400 });
    }
    if (id === auth.currentUser.id) {
      return NextResponse.json({ error: 'You cannot delete your own active account.' }, { status: 400 });
    }

    await deleteTeamMember(id);
    await recordAuditLog({
      actor_id: auth.currentUser.id,
      actor_name: auth.currentUser.full_name,
      action: 'DELETE',
      entity_type: 'PROFILE',
      entity_id: id,
      summary: `Removed team member ${id}`,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to remove member';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
