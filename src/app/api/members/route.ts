import { NextResponse } from 'next/server';
import { createTeamMember, getWorkspaceSnapshot } from '@/lib/data/repository';

export async function POST(request: Request) {
  try {
    const snapshot = await getWorkspaceSnapshot();
    if (snapshot.currentUser.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Only Admins can add team members.' }, { status: 403 });
    }
    const body = await request.json();
    if (!body?.full_name?.trim() || !body?.email?.trim()) {
      return NextResponse.json({ error: 'Name and email are required.' }, { status: 400 });
    }
    const member = await createTeamMember({
      full_name: body.full_name.trim(),
      email: body.email.trim(),
      role: body.role || 'STAFF',
      team_id: body.team_id || null,
      designation: body.designation?.trim(),
      pay_type: body.pay_type || 'MONTHLY',
      base_rate: Number(body.base_rate) || 0,
    });
    return NextResponse.json(member, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to add member';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
