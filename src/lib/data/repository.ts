import { createClient as createSupabaseAdminClient } from '@supabase/supabase-js';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import {
  newId,
  readLocalWorkspace,
  writeLocalWorkspace,
} from '@/lib/data/local-store';
import type {
  ApprovalStatus,
  AuditLog,
  BillingType,
  Category,
  Client,
  CustomFieldDefinition,
  EntityScope,
  FileAttachment,
  LedgerEntry,
  Note,
  PettyCashAdvance,
  Profile,
  Project,
  RecurringRule,
  Reminder,
  ReminderStatus,
  SalaryAllocation,
  StoreProfile,
  Team,
  UserRole,
  WorkspaceSnapshot,
} from '@/types/domain';

export async function getWorkspaceSnapshot(): Promise<WorkspaceSnapshot> {
  if (!isSupabaseConfigured()) {
    const ws = await readLocalWorkspace();
    if (ws.currentUser.role === 'STAFF') {
      return {
        ...ws,
        ledgerEntries: ws.ledgerEntries.filter(
          (e) =>
            e.created_by === ws.currentUser.id ||
            e.person_id === ws.currentUser.id
        ),
      };
    }
    return ws;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return readLocalWorkspace();
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();
  const user = session?.user ?? null;

  const [
    { data: storeRows },
    { data: teams },
    { data: profiles },
    { data: clients },
    { data: projects },
    { data: categories },
    { data: customFields },
    { data: ledgerEntries },
    { data: attachments },
    { data: notes },
    { data: reminders },
    { data: salaryAllocations },
    { data: auditLogs },
    { data: pettyCashAdvances },
    { data: recurringRules },
  ] = await Promise.all([
    supabase.from('store_profiles').select('*').limit(1),
    supabase.from('teams').select('*').order('name'),
    supabase.from('profiles').select('*').order('full_name'),
    supabase.from('clients').select('*').order('name'),
    supabase.from('projects').select('*').order('created_at', { ascending: false }),
    supabase.from('categories').select('*').order('name'),
    supabase.from('custom_field_definitions').select('*').order('sort_order'),
    supabase.from('ledger_entries').select('*').order('entry_date', { ascending: false }),
    supabase.from('file_attachments').select('*').order('created_at', { ascending: false }),
    supabase.from('notes').select('*').order('created_at', { ascending: false }),
    supabase.from('reminders').select('*').order('due_at', { ascending: true }),
    supabase.from('salary_allocations').select('*').order('created_at', { ascending: false }),
    supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(50),
    supabase.from('petty_cash_advances').select('*').order('given_date', { ascending: false }),
    supabase.from('recurring_rules').select('*').order('next_run_date', { ascending: true }),
  ]);

  let currentProfile = (profiles || []).find(
    (p) =>
      p.id === user?.id ||
      (user?.email && p.email?.toLowerCase() === user.email.toLowerCase())
  );

  if (!currentProfile && user) {
    const assignedRole: UserRole = (profiles || []).length === 0 ? 'ADMIN' : 'STAFF';
    const { data: inserted } = await supabase
      .from('profiles')
      .upsert({
        id: user.id,
        full_name:
          (user.user_metadata?.full_name as string) ||
          user.email?.split('@')[0] ||
          'User',
        email: user.email || '',
        role: assignedRole,
      })
      .select()
      .single();

    currentProfile =
      inserted ||
      ({
        id: user.id,
        full_name: user.email || 'User',
        email: user.email || '',
        role: assignedRole,
        pay_type: 'MONTHLY',
        base_rate: 0,
        is_active: true,
        created_at: new Date().toISOString(),
      } as Profile);
  }

  if (!currentProfile) {
    currentProfile = {
      id: 'guest',
      full_name: 'Guest User',
      email: '',
      role: 'STAFF',
      pay_type: 'MONTHLY',
      base_rate: 0,
      is_active: true,
      created_at: new Date().toISOString(),
    } as Profile;
  }

  const storeProfile: StoreProfile = storeRows?.[0] || {
    id: 'store-default',
    business_name: 'My Business',
    currency: 'INR',
    updated_at: new Date().toISOString(),
  };

  return {
    mode: 'supabase',
    currentUser: currentProfile,
    storeProfile,
    teams: teams || [],
    profiles: profiles || [],
    clients: clients || [],
    projects: projects || [],
    categories: categories || [],
    customFields: customFields || [],
    ledgerEntries: (ledgerEntries || [])
      .filter((e) => !e.is_archived)
      .map((e) => ({
        ...e,
        amount: Number(e.amount),
        tax_amount: Number(e.tax_amount || 0),
        exchange_rate: Number(e.exchange_rate || 1),
        attachments: (attachments || []).filter((a) => a.ledger_entry_id === e.id),
      })),
    attachments: attachments || [],
    notes: notes || [],
    reminders: reminders || [],
    salaryAllocations: (salaryAllocations || []).map((a) => ({
      ...a,
      allocation_percent: Number(a.allocation_percent),
      allocated_amount: Number(a.allocated_amount),
    })),
    auditLogs: auditLogs || [],
    pettyCashAdvances: (pettyCashAdvances || []).map((a) => ({
      ...a,
      amount: Number(a.amount),
    })),
    recurringRules: (recurringRules || []).map((r) => ({
      ...r,
      amount: Number(r.amount),
    })),
  };
}

export async function updateStoreProfile(
  patch: Partial<StoreProfile>
): Promise<StoreProfile> {
  if (!isSupabaseConfigured()) {
    const ws = await readLocalWorkspace();
    ws.storeProfile = {
      ...ws.storeProfile,
      ...patch,
      updated_at: new Date().toISOString(),
    };
    await writeLocalWorkspace(ws);
    return ws.storeProfile;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');
  const { data: existing } = await supabase.from('store_profiles').select('id').limit(1);
  if (existing && existing[0]) {
    const { data, error } = await supabase
      .from('store_profiles')
      .update(patch)
      .eq('id', existing[0].id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }
  const { data, error } = await supabase
    .from('store_profiles')
    .insert(patch)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function createTeam(input: {
  name: string;
  description?: string;
  color?: string;
}): Promise<Team> {
  if (!isSupabaseConfigured()) {
    const ws = await readLocalWorkspace();
    const team: Team = {
      id: newId('team'),
      name: input.name,
      description: input.description,
      color: input.color || '#3B82F6',
      is_active: true,
      created_at: new Date().toISOString(),
    };
    ws.teams.push(team);
    await writeLocalWorkspace(ws);
    return team;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');
  const { data, error } = await supabase
    .from('teams')
    .insert({
      name: input.name,
      description: input.description,
      color: input.color || '#3B82F6',
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function createTeamMember(input: {
  id?: string;
  full_name: string;
  email: string;
  role: UserRole;
  team_id?: string | null;
  designation?: string;
  pay_type: 'MONTHLY' | 'HOURLY' | 'PER_PROJECT';
  base_rate: number;
  salary_date?: string;
}): Promise<Profile> {
  if (!isSupabaseConfigured()) {
    const ws = await readLocalWorkspace();
    const member: Profile = {
      id: input.id || newId('user'),
      full_name: input.full_name,
      email: input.email,
      role: input.role,
      team_id: input.team_id || null,
      designation: input.designation,
      pay_type: input.pay_type,
      base_rate: Number(input.base_rate) || 0,
      salary_date: input.salary_date,
      is_active: true,
      created_at: new Date().toISOString(),
    };
    ws.profiles.push(member);
    await writeLocalWorkspace(ws);
    return member;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');
  const { data, error } = await supabase
    .from('profiles')
    .upsert(
      {
        ...input,
        id: input.id || crypto.randomUUID(),
      },
      { onConflict: 'email' }
    )
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function switchLocalRole(role: UserRole): Promise<Profile> {
  const ws = await readLocalWorkspace();
  const match = ws.profiles.find((p) => p.role === role);
  if (match) {
    ws.currentUser = match;
  } else {
    ws.currentUser = { ...ws.currentUser, role };
  }
  await writeLocalWorkspace(ws);
  return ws.currentUser;
}

export async function createCategory(input: {
  name: string;
  type: 'CREDIT' | 'DEBIT';
  color?: string;
}): Promise<Category> {
  if (!isSupabaseConfigured()) {
    const ws = await readLocalWorkspace();
    const cat: Category = {
      id: newId('cat'),
      name: input.name,
      type: input.type,
      color: input.color || (input.type === 'CREDIT' ? '#10B981' : '#F97316'),
      is_system: false,
      is_active: true,
    };
    ws.categories.push(cat);
    await writeLocalWorkspace(ws);
    return cat;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');
  const { data, error } = await supabase
    .from('categories')
    .insert({
      name: input.name,
      type: input.type,
      color: input.color || (input.type === 'CREDIT' ? '#10B981' : '#F97316'),
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function createCustomField(input: {
  entity_scope: 'LEDGER_ENTRY' | 'CLIENT' | 'PROJECT';
  category_id?: string | null;
  label: string;
  field_type: CustomFieldDefinition['field_type'];
  options?: string[];
  is_required?: boolean;
  placeholder?: string;
}): Promise<CustomFieldDefinition> {
  const field_key = input.label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

  if (!isSupabaseConfigured()) {
    const ws = await readLocalWorkspace();
    const field: CustomFieldDefinition = {
      id: newId('cf'),
      entity_scope: input.entity_scope,
      category_id: input.category_id || null,
      field_key,
      label: input.label,
      field_type: input.field_type,
      options: input.options || [],
      is_required: Boolean(input.is_required),
      placeholder: input.placeholder,
      sort_order: ws.customFields.length + 1,
      is_active: true,
    };
    ws.customFields.push(field);
    await writeLocalWorkspace(ws);
    return field;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');
  const { data, error } = await supabase
    .from('custom_field_definitions')
    .insert({
      entity_scope: input.entity_scope,
      category_id: input.category_id || null,
      field_key,
      label: input.label,
      field_type: input.field_type,
      options: input.options || [],
      is_required: Boolean(input.is_required),
      placeholder: input.placeholder,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function createLedgerEntry(
  input: Omit<LedgerEntry, 'id' | 'created_at' | 'attachments'>
): Promise<LedgerEntry> {
  if (!isSupabaseConfigured()) {
    const ws = await readLocalWorkspace();
    const entry: LedgerEntry = {
      ...input,
      id: newId('entry'),
      amount: Number(input.amount),
      created_at: new Date().toISOString(),
    };
    ws.ledgerEntries.unshift(entry);
    await writeLocalWorkspace(ws);
    return entry;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');
  const { data, error } = await supabase
    .from('ledger_entries')
    .insert(input)
    .select()
    .single();
  if (error) throw error;
  return { ...data, amount: Number(data.amount) };
}

export async function updateLedgerApproval(
  entryId: string,
  approval_status: ApprovalStatus,
  approvedById?: string
): Promise<void> {
  if (!isSupabaseConfigured()) {
    const ws = await readLocalWorkspace();
    const target = ws.ledgerEntries.find((e) => e.id === entryId);
    if (target) {
      target.approval_status = approval_status;
      target.approved_by = approvedById || ws.currentUser.id;
      target.approved_at = new Date().toISOString();
      await writeLocalWorkspace(ws);
    }
    return;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');
  const { error } = await supabase
    .from('ledger_entries')
    .update({
      approval_status,
      approved_by: approvedById || null,
      approved_at: new Date().toISOString(),
    })
    .eq('id', entryId);
  if (error) throw error;
}

export async function addFileAttachment(
  input: Omit<FileAttachment, 'id' | 'created_at'>
): Promise<FileAttachment> {
  if (!isSupabaseConfigured()) {
    const ws = await readLocalWorkspace();
    const attachment: FileAttachment = {
      ...input,
      id: newId('file'),
      created_at: new Date().toISOString(),
    };
    ws.attachments.push(attachment);
    await writeLocalWorkspace(ws);
    return attachment;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');
  const { data, error } = await supabase
    .from('file_attachments')
    .insert(input)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function getFileAttachmentById(
  id: string
): Promise<FileAttachment | null> {
  if (!isSupabaseConfigured()) {
    const ws = await readLocalWorkspace();
    return ws.attachments.find((a) => a.id === id) || null;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const { data } = await supabase
    .from('file_attachments')
    .select('*')
    .eq('id', id)
    .single();
  return data || null;
}

export async function createClient(input: {
  name: string;
  company_name?: string;
  email?: string;
  phone?: string;
  store_platform?: string;
  tax_id?: string;
  address?: string;
}): Promise<Client> {
  if (!isSupabaseConfigured()) {
    const ws = await readLocalWorkspace();
    const client: Client = {
      id: newId('client'),
      name: input.name,
      company_name: input.company_name,
      email: input.email,
      phone: input.phone,
      store_platform: input.store_platform,
      tax_id: input.tax_id,
      address: input.address,
      custom_data: {},
      created_at: new Date().toISOString(),
    };
    ws.clients.push(client);
    await writeLocalWorkspace(ws);
    return client;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');
  const { data, error } = await supabase.from('clients').insert(input).select().single();
  if (error) throw error;
  return data;
}

export async function createProject(input: {
  client_id: string;
  name: string;
  product_type?: string;
  billing_type: BillingType;
  budget: number;
  team_ids?: string[];
  description?: string;
}): Promise<Project> {
  if (!isSupabaseConfigured()) {
    const ws = await readLocalWorkspace();
    const project: Project = {
      id: newId('project'),
      client_id: input.client_id,
      name: input.name,
      product_type: input.product_type,
      billing_type: input.billing_type,
      budget: Number(input.budget) || 0,
      status: 'ACTIVE',
      team_ids: Array.isArray(input.team_ids) ? input.team_ids : [],
      start_date: new Date().toISOString().slice(0, 10),
      description: input.description,
      custom_data: {},
      created_at: new Date().toISOString(),
    };
    ws.projects.unshift(project);
    await writeLocalWorkspace(ws);
    return project;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');
  const { data, error } = await supabase
    .from('projects')
    .insert({
      ...input,
      team_ids: Array.isArray(input.team_ids) ? input.team_ids : [],
      status: 'ACTIVE',
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function createSalaryAllocation(input: {
  project_id: string;
  person_id: string;
  month_key: string;
  allocation_percent: number;
  allocated_amount: number;
  notes?: string;
}): Promise<SalaryAllocation> {
  if (!isSupabaseConfigured()) {
    const ws = await readLocalWorkspace();
    const allocation: SalaryAllocation = {
      id: newId('alloc'),
      project_id: input.project_id,
      person_id: input.person_id,
      month_key: input.month_key,
      allocation_percent: Number(input.allocation_percent),
      allocated_amount: Number(input.allocated_amount),
      notes: input.notes,
      created_at: new Date().toISOString(),
    };
    ws.salaryAllocations.unshift(allocation);
    await writeLocalWorkspace(ws);
    return allocation;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');
  const { data, error } = await supabase
    .from('salary_allocations')
    .insert(input)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteSalaryAllocation(id: string): Promise<void> {
  if (!isSupabaseConfigured()) {
    const ws = await readLocalWorkspace();
    ws.salaryAllocations = ws.salaryAllocations.filter((a) => a.id !== id);
    await writeLocalWorkspace(ws);
    return;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');
  const { error } = await supabase.from('salary_allocations').delete().eq('id', id);
  if (error) throw error;
}

export async function createNote(input: {
  entity_scope: EntityScope;
  entity_id: string;
  content: string;
  created_by?: string | null;
}): Promise<Note> {
  if (!isSupabaseConfigured()) {
    const ws = await readLocalWorkspace();
    const note: Note = {
      id: newId('note'),
      entity_scope: input.entity_scope,
      entity_id: input.entity_id,
      content: input.content,
      created_by: input.created_by || ws.currentUser.id,
      created_at: new Date().toISOString(),
    };
    ws.notes.unshift(note);
    await writeLocalWorkspace(ws);
    return note;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');
  const { data, error } = await supabase.from('notes').insert(input).select().single();
  if (error) throw error;
  return data;
}

export async function createReminder(input: {
  title: string;
  due_at: string;
  entity_scope?: EntityScope | null;
  entity_id?: string | null;
  repeat_rule?: string | null;
  created_by?: string | null;
}): Promise<Reminder> {
  if (!isSupabaseConfigured()) {
    const ws = await readLocalWorkspace();
    const reminder: Reminder = {
      id: newId('rem'),
      title: input.title,
      due_at: input.due_at,
      entity_scope: input.entity_scope || null,
      entity_id: input.entity_id || null,
      status: 'PENDING',
      repeat_rule: input.repeat_rule || null,
      created_by: input.created_by || ws.currentUser.id,
      created_at: new Date().toISOString(),
    };
    ws.reminders.push(reminder);
    await writeLocalWorkspace(ws);
    return reminder;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');
  const { data, error } = await supabase
    .from('reminders')
    .insert({ ...input, status: 'PENDING' })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateReminderStatus(
  id: string,
  status: ReminderStatus,
  due_at?: string
): Promise<void> {
  if (!isSupabaseConfigured()) {
    const ws = await readLocalWorkspace();
    const target = ws.reminders.find((r) => r.id === id);
    if (target) {
      target.status = status;
      if (due_at) target.due_at = due_at;
      await writeLocalWorkspace(ws);
    }
    return;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');
  const patch: Record<string, unknown> = { status };
  if (due_at) patch.due_at = due_at;
  const { error } = await supabase.from('reminders').update(patch).eq('id', id);
  if (error) throw error;
}

export async function deleteReminder(id: string): Promise<void> {
  if (!isSupabaseConfigured()) {
    const ws = await readLocalWorkspace();
    ws.reminders = ws.reminders.filter((r) => r.id !== id);
    await writeLocalWorkspace(ws);
    return;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');
  const { error } = await supabase.from('reminders').delete().eq('id', id);
  if (error) throw error;
}

export async function recordAuditLog(input: {
  actor_id?: string | null;
  actor_name: string;
  action: string;
  entity_type: string;
  entity_id: string;
  summary: string;
}): Promise<void> {
  if (!isSupabaseConfigured()) {
    const ws = await readLocalWorkspace();
    const log: AuditLog = {
      id: newId('audit'),
      ...input,
      created_at: new Date().toISOString(),
    };
    ws.auditLogs.unshift(log);
    ws.auditLogs = ws.auditLogs.slice(0, 100);
    await writeLocalWorkspace(ws);
    return;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return;
  await supabase.from('audit_logs').insert(input);
}

export async function updateLedgerEntry(
  id: string,
  patch: Partial<LedgerEntry>
): Promise<void> {
  if (!isSupabaseConfigured()) {
    const ws = await readLocalWorkspace();
    const target = ws.ledgerEntries.find((e) => e.id === id);
    if (target) {
      Object.assign(target, patch);
      await writeLocalWorkspace(ws);
    }
    return;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');
  const { error } = await supabase.from('ledger_entries').update(patch).eq('id', id);
  if (error) throw error;
}

export async function archiveLedgerEntry(id: string): Promise<void> {
  if (!isSupabaseConfigured()) {
    const ws = await readLocalWorkspace();
    ws.ledgerEntries = ws.ledgerEntries.filter((e) => e.id !== id);
    await writeLocalWorkspace(ws);
    return;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');
  const { error } = await supabase
    .from('ledger_entries')
    .update({ is_archived: true })
    .eq('id', id);
  if (error) throw error;
}

export async function createPettyCashAdvance(input: {
  person_id: string;
  amount: number;
  given_date?: string;
  notes?: string;
  given_by?: string | null;
}): Promise<PettyCashAdvance> {
  if (!isSupabaseConfigured()) {
    const ws = await readLocalWorkspace();
    const adv: PettyCashAdvance = {
      id: newId('adv'),
      person_id: input.person_id,
      amount: Number(input.amount),
      given_date: input.given_date || new Date().toISOString().slice(0, 10),
      notes: input.notes,
      given_by: input.given_by || ws.currentUser.id,
      created_at: new Date().toISOString(),
    };
    ws.pettyCashAdvances.unshift(adv);
    await writeLocalWorkspace(ws);
    return adv;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');
  const { data, error } = await supabase
    .from('petty_cash_advances')
    .insert(input)
    .select()
    .single();
  if (error) throw error;
  return { ...data, amount: Number(data.amount) };
}

export async function createRecurringRule(input: {
  type: 'CREDIT' | 'DEBIT';
  title: string;
  amount: number;
  category_id?: string | null;
  team_id?: string | null;
  project_id?: string | null;
  is_overhead: boolean;
  frequency: 'MONTHLY' | 'WEEKLY';
  next_run_date: string;
}): Promise<RecurringRule> {
  if (!isSupabaseConfigured()) {
    const ws = await readLocalWorkspace();
    const rule: RecurringRule = {
      id: newId('rec'),
      ...input,
      amount: Number(input.amount),
      is_active: true,
      created_at: new Date().toISOString(),
    };
    ws.recurringRules.push(rule);
    await writeLocalWorkspace(ws);
    return rule;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');
  const { data, error } = await supabase
    .from('recurring_rules')
    .insert(input)
    .select()
    .single();
  if (error) throw error;
  return { ...data, amount: Number(data.amount) };
}

function advanceDateByFrequency(dateStr: string, frequency: 'MONTHLY' | 'WEEKLY'): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  if (frequency === 'WEEKLY') {
    d.setUTCDate(d.getUTCDate() + 7);
  } else {
    d.setUTCMonth(d.getUTCMonth() + 1);
  }
  return d.toISOString().slice(0, 10);
}

export async function runDueRecurringRules(actorId?: string | null): Promise<number> {
  const today = new Date().toISOString().slice(0, 10);
  const ws = await getWorkspaceSnapshot();
  const dueRules = ws.recurringRules.filter(
    (r) => r.is_active && r.next_run_date <= today
  );

  let count = 0;
  for (const rule of dueRules) {
    await createLedgerEntry({
      type: rule.type,
      title: `${rule.title} (Recurring)`,
      amount: Number(rule.amount),
      entry_date: rule.next_run_date,
      category_id: rule.category_id || null,
      payment_mode: 'Bank Transfer',
      account_name: 'Company Bank',
      client_id: null,
      project_id: rule.is_overhead ? null : rule.project_id || null,
      team_id: rule.team_id || null,
      person_id: null,
      is_overhead: rule.is_overhead,
      payment_status: 'PAID',
      approval_status: 'APPROVED',
      description: `Auto-generated from ${rule.frequency.toLowerCase()} rule`,
      custom_data: {},
      created_by: actorId || ws.currentUser.id,
      approved_by: actorId || ws.currentUser.id,
      approved_at: new Date().toISOString(),
    });

    const nextDate = advanceDateByFrequency(rule.next_run_date, rule.frequency);
    if (!isSupabaseConfigured()) {
      const local = await readLocalWorkspace();
      const target = local.recurringRules.find((r) => r.id === rule.id);
      if (target) target.next_run_date = nextDate;
      await writeLocalWorkspace(local);
    } else {
      const supabase = await createSupabaseServerClient();
      if (supabase) {
        await supabase
          .from('recurring_rules')
          .update({ next_run_date: nextDate })
          .eq('id', rule.id);
      }
    }
    count += 1;
  }

  return count;
}

export async function provisionSupabaseAuthUser(input: {
  email: string;
  password: string;
  full_name: string;
}): Promise<{ provisioned: boolean; userId?: string; note?: string }> {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (!isSupabaseConfigured() || !serviceKey || !url) {
    return {
      provisioned: false,
      note: 'Member saved to directory. Add SUPABASE_SERVICE_ROLE_KEY to set passwords directly, or have them sign up at /login.',
    };
  }

  const admin = createSupabaseAdminClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: listData } = await admin.auth.admin.listUsers();
  const existing = listData?.users?.find(
    (u) => u.email?.toLowerCase() === input.email.toLowerCase()
  );

  if (existing) {
    const { error } = await admin.auth.admin.updateUserById(existing.id, {
      password: input.password,
      user_metadata: { full_name: input.full_name },
      email_confirm: true,
    });
    if (error) throw new Error(error.message);
    return { provisioned: true, userId: existing.id };
  }

  const { data, error } = await admin.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true,
    user_metadata: { full_name: input.full_name },
  });
  if (error) throw new Error(error.message);
  return { provisioned: true, userId: data.user?.id };
}

export async function updateTeam(
  id: string,
  patch: Partial<Team>
): Promise<void> {
  if (!isSupabaseConfigured()) {
    const ws = await readLocalWorkspace();
    const target = ws.teams.find((t) => t.id === id);
    if (target) Object.assign(target, patch);
    await writeLocalWorkspace(ws);
    return;
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');
  const { error } = await supabase.from('teams').update(patch).eq('id', id);
  if (error) throw error;
}

export async function deleteTeam(id: string): Promise<void> {
  if (!isSupabaseConfigured()) {
    const ws = await readLocalWorkspace();
    ws.teams = ws.teams.filter((t) => t.id !== id);
    await writeLocalWorkspace(ws);
    return;
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');
  const { error } = await supabase.from('teams').delete().eq('id', id);
  if (error) throw error;
}

export async function updateTeamMember(
  id: string,
  patch: Partial<Profile>
): Promise<void> {
  if (!isSupabaseConfigured()) {
    const ws = await readLocalWorkspace();
    const target = ws.profiles.find((p) => p.id === id);
    if (target) Object.assign(target, patch);
    await writeLocalWorkspace(ws);
    return;
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');
  const { error } = await supabase.from('profiles').update(patch).eq('id', id);
  if (error) throw error;
}

export async function deleteTeamMember(id: string): Promise<void> {
  if (!isSupabaseConfigured()) {
    const ws = await readLocalWorkspace();
    ws.profiles = ws.profiles.filter((p) => p.id !== id);
    await writeLocalWorkspace(ws);
    return;
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');
  const { error } = await supabase.from('profiles').delete().eq('id', id);
  if (error) throw error;
}

export async function updateClient(
  id: string,
  patch: Partial<Client>
): Promise<void> {
  if (!isSupabaseConfigured()) {
    const ws = await readLocalWorkspace();
    const target = ws.clients.find((c) => c.id === id);
    if (target) Object.assign(target, patch);
    await writeLocalWorkspace(ws);
    return;
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');
  const { error } = await supabase.from('clients').update(patch).eq('id', id);
  if (error) throw error;
}

export async function deleteClient(id: string): Promise<void> {
  if (!isSupabaseConfigured()) {
    const ws = await readLocalWorkspace();
    ws.clients = ws.clients.filter((c) => c.id !== id);
    ws.projects = ws.projects.filter((p) => p.client_id !== id);
    await writeLocalWorkspace(ws);
    return;
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');
  const { error } = await supabase.from('clients').delete().eq('id', id);
  if (error) throw error;
}

export async function updateProject(
  id: string,
  patch: Partial<Project>
): Promise<void> {
  if (!isSupabaseConfigured()) {
    const ws = await readLocalWorkspace();
    const target = ws.projects.find((p) => p.id === id);
    if (target) Object.assign(target, patch);
    await writeLocalWorkspace(ws);
    return;
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');
  const { error } = await supabase.from('projects').update(patch).eq('id', id);
  if (error) throw error;
}

export async function deleteProject(id: string): Promise<void> {
  if (!isSupabaseConfigured()) {
    const ws = await readLocalWorkspace();
    ws.projects = ws.projects.filter((p) => p.id !== id);
    await writeLocalWorkspace(ws);
    return;
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');
  const { error } = await supabase.from('projects').delete().eq('id', id);
  if (error) throw error;
}

export async function deleteCategory(id: string): Promise<void> {
  if (!isSupabaseConfigured()) {
    const ws = await readLocalWorkspace();
    ws.categories = ws.categories.filter((c) => c.id !== id || c.is_system);
    await writeLocalWorkspace(ws);
    return;
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');
  const { error } = await supabase
    .from('categories')
    .delete()
    .eq('id', id)
    .eq('is_system', false);
  if (error) throw error;
}

export async function deleteCustomField(id: string): Promise<void> {
  if (!isSupabaseConfigured()) {
    const ws = await readLocalWorkspace();
    ws.customFields = ws.customFields.filter((f) => f.id !== id);
    await writeLocalWorkspace(ws);
    return;
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');
  const { error } = await supabase
    .from('custom_field_definitions')
    .delete()
    .eq('id', id);
  if (error) throw error;
}
