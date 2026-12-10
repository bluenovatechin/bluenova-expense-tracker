export type UserRole = 'ADMIN' | 'MANAGER' | 'STAFF';
export type PayType = 'MONTHLY' | 'HOURLY' | 'PER_PROJECT';
export type BillingType = 'ONE_TIME' | 'RETAINER';
export type ProjectStatus = 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'ARCHIVED';
export type EntryType = 'CREDIT' | 'DEBIT';
export type PaymentStatus = 'PAID' | 'PENDING' | 'PARTIAL';
export type ApprovalStatus = 'APPROVED' | 'SUBMITTED' | 'REJECTED';
export type CustomFieldType = 'TEXT' | 'NUMBER' | 'CURRENCY' | 'DATE' | 'SELECT' | 'CHECKBOX';
export type EntityScope = 'LEDGER_ENTRY' | 'CLIENT' | 'PROJECT';
export type ReminderStatus = 'PENDING' | 'DONE' | 'SNOOZED';

export interface StoreProfile {
  id: string;
  business_name: string;
  tagline?: string;
  business_type?: string;
  email?: string;
  phone?: string;
  address?: string;
  tax_id?: string;
  currency: string;
  bank_details?: string;
  bank_accounts?: string[];
  upi_id?: string;
  invoice_footer?: string;
  logo_url?: string;
  signature_url?: string;
  updated_at: string;
}

export interface Team {
  id: string;
  name: string;
  description?: string;
  color: string;
  is_active: boolean;
  created_at: string;
}

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  team_id?: string | null;
  designation?: string;
  pay_type: PayType;
  base_rate: number;
  salary_date?: string;
  phone?: string;
  is_active: boolean;
  created_at: string;
}

export interface Client {
  id: string;
  name: string;
  company_name?: string;
  email?: string;
  phone?: string;
  store_platform?: string;
  tax_id?: string;
  address?: string;
  custom_data: Record<string, unknown>;
  created_at: string;
}

export interface Project {
  id: string;
  client_id: string;
  name: string;
  product_type?: string;
  billing_type: BillingType;
  budget: number;
  status: ProjectStatus;
  team_ids?: string[];
  start_date?: string;
  end_date?: string;
  description?: string;
  custom_data: Record<string, unknown>;
  created_at: string;
}

export interface Category {
  id: string;
  name: string;
  type: EntryType;
  color: string;
  is_system: boolean;
  is_active: boolean;
}

export interface CustomFieldDefinition {
  id: string;
  entity_scope: EntityScope;
  category_id?: string | null;
  field_key: string;
  label: string;
  field_type: CustomFieldType;
  options: string[];
  is_required: boolean;
  placeholder?: string;
  sort_order: number;
  is_active: boolean;
}

export interface FileAttachment {
  id: string;
  ledger_entry_id?: string | null;
  project_id?: string | null;
  original_name: string;
  stored_name: string;
  local_path: string;
  mime_type: string;
  size_bytes: number;
  storage_provider: 'local' | 'supabase';
  uploaded_by?: string | null;
  created_at: string;
}

export interface LedgerEntry {
  id: string;
  type: EntryType;
  title: string;
  amount: number;
  entry_date: string;
  category_id?: string | null;
  payment_mode: string;
  account_name: string;
  client_id?: string | null;
  project_id?: string | null;
  team_id?: string | null;
  person_id?: string | null;
  is_overhead: boolean;
  payment_status: PaymentStatus;
  approval_status: ApprovalStatus;
  description?: string;
  custom_data: Record<string, unknown>;
  tax_amount?: number;
  currency_code?: string;
  exchange_rate?: number;
  is_archived?: boolean;
  created_by?: string | null;
  approved_by?: string | null;
  approved_at?: string | null;
  created_at: string;
  attachments?: FileAttachment[];
}

export interface Note {
  id: string;
  entity_scope: EntityScope;
  entity_id: string;
  content: string;
  created_by?: string | null;
  created_at: string;
}

export interface Reminder {
  id: string;
  title: string;
  due_at: string;
  entity_scope?: EntityScope | null;
  entity_id?: string | null;
  status: ReminderStatus;
  repeat_rule?: string | null;
  created_by?: string | null;
  created_at: string;
}

export interface SalaryAllocation {
  id: string;
  project_id: string;
  person_id: string;
  month_key: string;
  allocation_percent: number;
  allocated_amount: number;
  notes?: string;
  created_at: string;
}

export interface AuditLog {
  id: string;
  actor_id?: string | null;
  actor_name: string;
  action: string;
  entity_type: string;
  entity_id: string;
  summary: string;
  created_at: string;
}

export interface PettyCashAdvance {
  id: string;
  person_id: string;
  amount: number;
  given_date: string;
  notes?: string;
  given_by?: string | null;
  created_at: string;
}

export interface RecurringRule {
  id: string;
  type: EntryType;
  title: string;
  amount: number;
  category_id?: string | null;
  team_id?: string | null;
  project_id?: string | null;
  is_overhead: boolean;
  frequency: 'MONTHLY' | 'WEEKLY';
  next_run_date: string;
  is_active: boolean;
  created_at: string;
}

export interface WorkspaceSnapshot {
  mode: 'supabase' | 'local';
  currentUser: Profile;
  storeProfile: StoreProfile;
  teams: Team[];
  profiles: Profile[];
  clients: Client[];
  projects: Project[];
  categories: Category[];
  customFields: CustomFieldDefinition[];
  ledgerEntries: LedgerEntry[];
  attachments: FileAttachment[];
  notes: Note[];
  reminders: Reminder[];
  salaryAllocations: SalaryAllocation[];
  auditLogs: AuditLog[];
  pettyCashAdvances: PettyCashAdvance[];
  recurringRules: RecurringRule[];
}
