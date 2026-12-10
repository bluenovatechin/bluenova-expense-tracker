import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import type { WorkspaceSnapshot } from '@/types/domain';

const DATA_FILE = path.resolve(process.cwd(), 'data', 'workspace.json');
let writeChain: Promise<void> = Promise.resolve();

function createInitialSnapshot(): WorkspaceSnapshot {
  const now = new Date().toISOString();
  const today = now.slice(0, 10);

  const teamMarketingId = 'team-marketing';
  const teamSocialId = 'team-social';
  const teamDevId = 'team-dev';
  const teamBackendId = 'team-backend';
  const teamShootingId = 'team-shooting';
  const teamEditingId = 'team-editing';

  const catClientPaymentId = 'cat-client-payment';
  const catRetainerId = 'cat-retainer';
  const catPetrolId = 'cat-petrol';
  const catFoodId = 'cat-food';
  const catMeetingId = 'cat-meeting';
  const catSalaryId = 'cat-salary';
  const catAdsId = 'cat-ads';
  const catSaasId = 'cat-saas';
  const catOverheadId = 'cat-overhead';

  const client1Id = 'client-1';
  const client2Id = 'client-2';
  const project1Id = 'project-1';
  const project2Id = 'project-2';

  const adminId = 'user-admin';
  const shooterId = 'user-shooter';
  const editorId = 'user-editor';
  const devId = 'user-dev';

  return {
    mode: 'local',
    currentUser: {
      id: adminId,
      full_name: 'Office Admin',
      email: 'admin@bluenova.local',
      role: 'ADMIN',
      team_id: teamDevId,
      designation: 'Founder / Admin',
      pay_type: 'MONTHLY',
      base_rate: 0,
      is_active: true,
      created_at: now,
    },
    storeProfile: {
      id: 'store-default',
      business_name: 'BlueNova Studio & Store',
      tagline: 'Multi-Team Digital Agency & Operations',
      business_type: 'Agency / Online Store',
      email: 'accounts@bluenova.local',
      phone: '+91 98765 43210',
      address: '2nd Floor, Tech Park, Main Road',
      tax_id: '27AABCU9603R1ZM',
      currency: 'INR',
      bank_details: 'HDFC Bank | A/C: 50200012345678 | IFSC: HDFC0001234',
      bank_accounts: ['Company Bank', 'HDFC Current Account'],
      upi_id: 'bluenova@hdfcbank',
      invoice_footer: 'Thank you for your business!',
      updated_at: now,
    },
    teams: [
      { id: teamMarketingId, name: 'Digital Marketing', description: 'Performance ads, SEO & campaigns', color: '#3B82F6', is_active: true, created_at: now },
      { id: teamSocialId, name: 'Social Media Handling', description: 'Content calendars & community', color: '#EC4899', is_active: true, created_at: now },
      { id: teamDevId, name: 'Developers', description: 'Web, storefront & frontend builds', color: '#8B5CF6', is_active: true, created_at: now },
      { id: teamBackendId, name: 'Backend Developers', description: 'APIs, databases & integrations', color: '#6366F1', is_active: true, created_at: now },
      { id: teamShootingId, name: 'Shooting', description: 'On-site camera crew & lighting', color: '#F59E0B', is_active: true, created_at: now },
      { id: teamEditingId, name: 'Video Editing', description: 'Reels, promos & post-production', color: '#10B981', is_active: true, created_at: now },
    ],
    profiles: [
      {
        id: adminId,
        full_name: 'Office Admin',
        email: 'admin@bluenova.local',
        role: 'ADMIN',
        team_id: teamDevId,
        designation: 'Founder / Admin',
        pay_type: 'MONTHLY',
        base_rate: 0,
        is_active: true,
        created_at: now,
      },
      {
        id: shooterId,
        full_name: 'Rohan Mehta',
        email: 'rohan@bluenova.local',
        role: 'STAFF',
        team_id: teamShootingId,
        designation: 'Lead Cinematographer',
        pay_type: 'MONTHLY',
        base_rate: 32000,
        is_active: true,
        created_at: now,
      },
      {
        id: editorId,
        full_name: 'Aisha Khan',
        email: 'aisha@bluenova.local',
        role: 'MANAGER',
        team_id: teamEditingId,
        designation: 'Senior Video Editor',
        pay_type: 'MONTHLY',
        base_rate: 38000,
        is_active: true,
        created_at: now,
      },
      {
        id: devId,
        full_name: 'Vikram Patel',
        email: 'vikram@bluenova.local',
        role: 'STAFF',
        team_id: teamBackendId,
        designation: 'Backend Engineer',
        pay_type: 'MONTHLY',
        base_rate: 55000,
        is_active: true,
        created_at: now,
      },
    ],
    clients: [
      {
        id: client1Id,
        name: 'UrbanCraft Apparel',
        company_name: 'UrbanCraft Retail Pvt Ltd',
        email: 'billing@urbancraft.example',
        phone: '+91 98111 22334',
        store_platform: 'Shopify',
        custom_data: {},
        created_at: now,
      },
      {
        id: client2Id,
        name: 'FreshBite Organics',
        company_name: 'FreshBite Foods',
        email: 'finance@freshbite.example',
        phone: '+91 98222 33445',
        store_platform: 'WooCommerce',
        custom_data: {},
        created_at: now,
      },
    ],
    projects: [
      {
        id: project1Id,
        client_id: client1Id,
        name: 'Winter Campaign & Reels Shoot',
        billing_type: 'ONE_TIME',
        budget: 120000,
        status: 'ACTIVE',
        start_date: today,
        description: 'Product shoot, 12 reels, and Meta ads management',
        custom_data: {},
        created_at: now,
      },
      {
        id: project2Id,
        client_id: client2Id,
        name: 'Monthly Social Media & Store Dev',
        billing_type: 'RETAINER',
        budget: 65000,
        status: 'ACTIVE',
        start_date: today,
        description: 'Social media handling + backend checkout optimization',
        custom_data: {},
        created_at: now,
      },
    ],
    categories: [
      { id: catClientPaymentId, name: 'Client Project Payment', type: 'CREDIT', color: '#10B981', is_system: true, is_active: true },
      { id: catRetainerId, name: 'Monthly Retainer', type: 'CREDIT', color: '#059669', is_system: true, is_active: true },
      { id: 'cat-advance', name: 'Advance / Milestone', type: 'CREDIT', color: '#14B8A6', is_system: true, is_active: true },
      { id: catPetrolId, name: 'Petrol / Fuel', type: 'DEBIT', color: '#F97316', is_system: true, is_active: true },
      { id: catFoodId, name: 'Food & Refreshments', type: 'DEBIT', color: '#EF4444', is_system: true, is_active: true },
      { id: catMeetingId, name: 'Client Meeting', type: 'DEBIT', color: '#EC4899', is_system: true, is_active: true },
      { id: catSalaryId, name: 'Staff Salary', type: 'DEBIT', color: '#8B5CF6', is_system: true, is_active: true },
      { id: 'cat-freelancer', name: 'Freelancer Payout', type: 'DEBIT', color: '#6366F1', is_system: true, is_active: true },
      { id: catAdsId, name: 'Ad Spend', type: 'DEBIT', color: '#3B82F6', is_system: true, is_active: true },
      { id: catSaasId, name: 'Software & SaaS', type: 'DEBIT', color: '#0EA5E9', is_system: true, is_active: true },
      { id: catOverheadId, name: 'Office Overhead', type: 'DEBIT', color: '#64748B', is_system: true, is_active: true },
    ],
    customFields: [
      {
        id: 'cf-petrol-vehicle',
        entity_scope: 'LEDGER_ENTRY',
        category_id: catPetrolId,
        field_key: 'vehicle_number',
        label: 'Vehicle Number',
        field_type: 'TEXT',
        options: [],
        is_required: false,
        placeholder: 'e.g. MH-12-AB-1234',
        sort_order: 1,
        is_active: true,
      },
      {
        id: 'cf-petrol-km',
        entity_scope: 'LEDGER_ENTRY',
        category_id: catPetrolId,
        field_key: 'odometer_km',
        label: 'Distance / Odometer (km)',
        field_type: 'NUMBER',
        options: [],
        is_required: false,
        placeholder: 'e.g. 42',
        sort_order: 2,
        is_active: true,
      },
      {
        id: 'cf-meeting-attendees',
        entity_scope: 'LEDGER_ENTRY',
        category_id: catMeetingId,
        field_key: 'meeting_location',
        label: 'Meeting Venue / Cafe',
        field_type: 'TEXT',
        options: [],
        is_required: false,
        placeholder: 'e.g. Third Wave Coffee',
        sort_order: 1,
        is_active: true,
      },
    ],
    ledgerEntries: [
      {
        id: 'entry-1',
        type: 'CREDIT',
        title: 'UrbanCraft 50% Campaign Advance',
        amount: 60000,
        entry_date: today,
        category_id: catClientPaymentId,
        payment_mode: 'Bank Transfer',
        account_name: 'Company Bank',
        client_id: client1Id,
        project_id: project1Id,
        team_id: teamMarketingId,
        is_overhead: false,
        payment_status: 'PAID',
        approval_status: 'APPROVED',
        description: 'Initial 50% milestone received via NEFT',
        custom_data: {},
        created_by: adminId,
        created_at: now,
      },
      {
        id: 'entry-2',
        type: 'DEBIT',
        title: 'Petrol for Outdoor Shoot Location',
        amount: 1450,
        entry_date: today,
        category_id: catPetrolId,
        payment_mode: 'UPI',
        account_name: 'Petty Cash',
        client_id: client1Id,
        project_id: project1Id,
        team_id: teamShootingId,
        person_id: shooterId,
        is_overhead: false,
        payment_status: 'PAID',
        approval_status: 'SUBMITTED',
        description: 'Travel to studio & warehouse shoot',
        custom_data: { vehicle_number: 'MH-12-XY-4490', odometer_km: 38 },
        created_by: shooterId,
        created_at: now,
      },
      {
        id: 'entry-3',
        type: 'DEBIT',
        title: 'Client Kickoff Meeting & Lunch',
        amount: 2200,
        entry_date: today,
        category_id: catMeetingId,
        payment_mode: 'Card',
        account_name: 'Company Bank',
        client_id: client2Id,
        project_id: project2Id,
        team_id: teamSocialId,
        is_overhead: false,
        payment_status: 'PAID',
        approval_status: 'APPROVED',
        description: 'Q4 content strategy discussion with FreshBite founder',
        custom_data: { meeting_location: 'Blue Tokai Roasters' },
        created_by: adminId,
        created_at: now,
      },
      {
        id: 'entry-4',
        type: 'DEBIT',
        title: 'Office Internet & Tea/Snacks',
        amount: 3500,
        entry_date: today,
        category_id: catOverheadId,
        payment_mode: 'UPI',
        account_name: 'Petty Cash',
        is_overhead: true,
        payment_status: 'PAID',
        approval_status: 'APPROVED',
        description: 'Monthly fiber internet + office pantry',
        custom_data: {},
        created_by: adminId,
        created_at: now,
      },
    ],
    attachments: [],
    notes: [
      {
        id: 'note-1',
        entity_scope: 'PROJECT',
        entity_id: project1Id,
        content: 'Client confirmed 50% balance will be cleared after final 12 reels delivery.',
        created_by: adminId,
        created_at: now,
      },
    ],
    reminders: [
      {
        id: 'rem-1',
        title: 'Follow up with UrbanCraft Apparel for remaining 50% payment (₹60,000)',
        due_at: now,
        entity_scope: 'PROJECT',
        entity_id: project1Id,
        status: 'PENDING',
        repeat_rule: null,
        created_by: adminId,
        created_at: now,
      },
    ],
    salaryAllocations: [
      {
        id: 'alloc-1',
        project_id: project1Id,
        person_id: shooterId,
        month_key: today.slice(0, 7),
        allocation_percent: 50,
        allocated_amount: 16000,
        notes: 'On-site product shoot & lighting',
        created_at: now,
      },
      {
        id: 'alloc-2',
        project_id: project1Id,
        person_id: editorId,
        month_key: today.slice(0, 7),
        allocation_percent: 40,
        allocated_amount: 15200,
        notes: '12 reels post-production',
        created_at: now,
      },
    ],
    auditLogs: [
      {
        id: 'audit-1',
        actor_id: adminId,
        actor_name: 'Office Admin',
        action: 'CREATE',
        entity_type: 'LEDGER_ENTRY',
        entity_id: 'entry-1',
        summary: 'Created CREDIT: UrbanCraft 50% Campaign Advance',
        created_at: now,
      },
    ],
    pettyCashAdvances: [
      {
        id: 'adv-1',
        person_id: shooterId,
        amount: 5000,
        given_date: today,
        notes: 'Outdoor shoot petrol & food float',
        given_by: adminId,
        created_at: now,
      },
    ],
    recurringRules: [
      {
        id: 'rec-1',
        type: 'DEBIT',
        title: 'Adobe Creative Cloud & SaaS Tools',
        amount: 4200,
        category_id: catSaasId,
        team_id: teamEditingId,
        is_overhead: true,
        frequency: 'MONTHLY',
        next_run_date: today,
        is_active: true,
        created_at: now,
      },
    ],
  };
}

export async function readLocalWorkspace(): Promise<WorkspaceSnapshot> {
  try {
    const raw = await fs.readFile(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<WorkspaceSnapshot>;
    const fallback = createInitialSnapshot();
    return {
      ...fallback,
      ...parsed,
      notes: parsed.notes ?? fallback.notes,
      reminders: parsed.reminders ?? fallback.reminders,
      salaryAllocations: parsed.salaryAllocations ?? fallback.salaryAllocations,
      auditLogs: parsed.auditLogs ?? fallback.auditLogs,
      pettyCashAdvances: parsed.pettyCashAdvances ?? fallback.pettyCashAdvances,
      recurringRules: parsed.recurringRules ?? fallback.recurringRules,
    };
  } catch {
    const initial = createInitialSnapshot();
    await writeLocalWorkspace(initial);
    return initial;
  }
}

export async function writeLocalWorkspace(snapshot: WorkspaceSnapshot): Promise<void> {
  const next = writeChain.then(async () => {
    await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
    const tmpFile = `${DATA_FILE}.${crypto.randomUUID().slice(0, 8)}.tmp`;
    await fs.writeFile(tmpFile, JSON.stringify(snapshot, null, 2), 'utf-8');
    await fs.rename(tmpFile, DATA_FILE);
  });
  writeChain = next.catch(() => {});
  return next;
}

export function newId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}
