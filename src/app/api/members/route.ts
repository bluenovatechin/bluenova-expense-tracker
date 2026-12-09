import { NextResponse } from 'next/server';
import { requireApiAuth } from '@/lib/auth-guard';
import { createTeamMember, recordAuditLog } from '@/lib/data/repository';

export async function POST(request: Request) {
  try {
    const auth = await requireApiAuth(['ADMIN']);
    if (!auth.ok) return auth.response;

    const body = await request.json();
    if (!body?.full_name?.trim() || !body?.email?.trim()) {
      return NextResponse.json({ error: 'Name and email are required.' }, { status: 400 });
    }
    const member = await createTeamMember({
      full_name: body.full_name.trim(),
      email: body.email.trim().toLowerCase(),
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

    return NextResponse.json(member, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to add member';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
