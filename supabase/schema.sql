-- ============================================================================
-- BlueNova Expense & Profitability Tracker - Supabase PostgreSQL Schema
-- Phase 1: Core Tables, Custom Data Types, Credit/Debit Ledger & Attachments
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Enums
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('ADMIN', 'MANAGER', 'STAFF');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE pay_type AS ENUM ('MONTHLY', 'HOURLY', 'PER_PROJECT');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE billing_type AS ENUM ('ONE_TIME', 'RETAINER');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE project_status AS ENUM ('ACTIVE', 'PAUSED', 'COMPLETED', 'ARCHIVED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE entry_type AS ENUM ('CREDIT', 'DEBIT');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE payment_status AS ENUM ('PAID', 'PENDING', 'PARTIAL');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE approval_status AS ENUM ('APPROVED', 'SUBMITTED', 'REJECTED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE custom_field_type AS ENUM ('TEXT', 'NUMBER', 'CURRENCY', 'DATE', 'SELECT', 'CHECKBOX');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE entity_scope AS ENUM ('LEDGER_ENTRY', 'CLIENT', 'PROJECT');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE reminder_status AS ENUM ('PENDING', 'DONE', 'SNOOZED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Helper trigger for updated_at
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 1. Store / Business Profile
CREATE TABLE IF NOT EXISTS store_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_name TEXT NOT NULL DEFAULT 'My Business',
  tagline TEXT,
  business_type TEXT DEFAULT 'Agency / Online Store',
  email TEXT,
  phone TEXT,
  address TEXT,
  tax_id TEXT,
  currency TEXT NOT NULL DEFAULT 'INR',
  bank_details TEXT,
  bank_accounts JSONB NOT NULL DEFAULT '[]'::jsonb,
  upi_id TEXT,
  invoice_footer TEXT,
  logo_url TEXT,
  signature_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_store_profiles_updated
  BEFORE UPDATE ON store_profiles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 2. Teams / Departments
CREATE TABLE IF NOT EXISTS teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  color TEXT NOT NULL DEFAULT '#3B82F6',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_teams_updated
  BEFORE UPDATE ON teams
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 3. User Profiles (directory + linked to Supabase auth.users on signup)
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role user_role NOT NULL DEFAULT 'STAFF',
  team_id UUID REFERENCES teams(id) ON DELETE SET NULL,
  designation TEXT,
  pay_type pay_type NOT NULL DEFAULT 'MONTHLY',
  base_rate NUMERIC(14, 2) NOT NULL DEFAULT 0,
  salary_date TEXT,
  phone TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_profiles_updated
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Helper function to check current user's role (defined early so all RLS policies can reference it)
CREATE OR REPLACE FUNCTION current_user_role()
RETURNS user_role AS $$
  SELECT role FROM profiles WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- 4. Clients
CREATE TABLE IF NOT EXISTS clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  company_name TEXT,
  email TEXT,
  phone TEXT,
  store_platform TEXT,
  tax_id TEXT,
  address TEXT,
  custom_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_clients_updated
  BEFORE UPDATE ON clients
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 5. Projects
CREATE TABLE IF NOT EXISTS projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  product_type TEXT,
  billing_type billing_type NOT NULL DEFAULT 'ONE_TIME',
  budget NUMERIC(14, 2) NOT NULL DEFAULT 0,
  status project_status NOT NULL DEFAULT 'ACTIVE',
  team_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  start_date DATE,
  end_date DATE,
  description TEXT,
  custom_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_projects_client ON projects(client_id);

CREATE TRIGGER trg_projects_updated
  BEFORE UPDATE ON projects
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 6. Categories (Credit & Debit)
CREATE TABLE IF NOT EXISTS categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  type entry_type NOT NULL,
  color TEXT NOT NULL DEFAULT '#64748B',
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(name, type)
);

-- 7. User-Defined Custom Field Definitions
CREATE TABLE IF NOT EXISTS custom_field_definitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_scope entity_scope NOT NULL DEFAULT 'LEDGER_ENTRY',
  category_id UUID REFERENCES categories(id) ON DELETE CASCADE,
  field_key TEXT NOT NULL,
  label TEXT NOT NULL,
  field_type custom_field_type NOT NULL DEFAULT 'TEXT',
  options JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_required BOOLEAN NOT NULL DEFAULT FALSE,
  placeholder TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(entity_scope, category_id, field_key)
);

-- 8. Credit / Debit Ledger Entries
CREATE TABLE IF NOT EXISTS ledger_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type entry_type NOT NULL,
  title TEXT NOT NULL,
  amount NUMERIC(14, 2) NOT NULL CHECK (amount >= 0),
  entry_date DATE NOT NULL DEFAULT CURRENT_DATE,
  category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
  payment_mode TEXT NOT NULL DEFAULT 'Bank Transfer',
  account_name TEXT NOT NULL DEFAULT 'Company Bank',
  client_id UUID REFERENCES clients(id) ON DELETE SET NULL,
  project_id UUID REFERENCES projects(id) ON DELETE SET NULL,
  team_id UUID REFERENCES teams(id) ON DELETE SET NULL,
  person_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  is_overhead BOOLEAN NOT NULL DEFAULT FALSE,
  payment_status payment_status NOT NULL DEFAULT 'PAID',
  approval_status approval_status NOT NULL DEFAULT 'APPROVED',
  description TEXT,
  custom_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  tax_amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
  currency_code TEXT NOT NULL DEFAULT 'INR',
  exchange_rate NUMERIC(12, 6) NOT NULL DEFAULT 1,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ledger_date ON ledger_entries(entry_date DESC);
CREATE INDEX IF NOT EXISTS idx_ledger_type ON ledger_entries(type);
CREATE INDEX IF NOT EXISTS idx_ledger_project ON ledger_entries(project_id);
CREATE INDEX IF NOT EXISTS idx_ledger_team ON ledger_entries(team_id);

CREATE TRIGGER trg_ledger_entries_updated
  BEFORE UPDATE ON ledger_entries
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 9. File Attachments (Metadata for Localhost Disk Storage)
CREATE TABLE IF NOT EXISTS file_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ledger_entry_id UUID REFERENCES ledger_entries(id) ON DELETE CASCADE,
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  original_name TEXT NOT NULL,
  stored_name TEXT NOT NULL,
  local_path TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL,
  storage_provider TEXT NOT NULL DEFAULT 'local',
  uploaded_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_attachments_ledger ON file_attachments(ledger_entry_id);

-- 10. Notes & Activity Log (Phase 4 ready)
CREATE TABLE IF NOT EXISTS notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_scope entity_scope NOT NULL,
  entity_id UUID NOT NULL,
  content TEXT NOT NULL,
  created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notes_entity ON notes(entity_scope, entity_id);

-- 11. Reminders (Phase 4 ready)
CREATE TABLE IF NOT EXISTS reminders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  due_at TIMESTAMPTZ NOT NULL,
  entity_scope entity_scope,
  entity_id UUID,
  status reminder_status NOT NULL DEFAULT 'PENDING',
  repeat_rule TEXT,
  created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_reminders_updated
  BEFORE UPDATE ON reminders
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 12. People Cost Allocations (split staff salary/rate across projects)
CREATE TABLE IF NOT EXISTS salary_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  person_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  month_key TEXT NOT NULL, -- e.g. '2026-12'
  allocation_percent NUMERIC(5, 2) NOT NULL DEFAULT 100 CHECK (allocation_percent >= 0 AND allocation_percent <= 100),
  allocated_amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_allocations_project ON salary_allocations(project_id);
ALTER TABLE salary_allocations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated read allocations" ON salary_allocations
  FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Admin/Manager manage allocations" ON salary_allocations
  FOR ALL TO authenticated USING (current_user_role() IN ('ADMIN', 'MANAGER'));

-- 13. Audit Logs (Immutable trail of financial actions)
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  actor_name TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  summary TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admin/Manager read audit_logs" ON audit_logs
  FOR SELECT TO authenticated USING (current_user_role() IN ('ADMIN', 'MANAGER'));
CREATE POLICY "Authenticated insert audit_logs" ON audit_logs
  FOR INSERT TO authenticated WITH CHECK (TRUE);

-- 14. Petty Cash Advances (Cash-in-hand tracking per employee)
CREATE TABLE IF NOT EXISTS petty_cash_advances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  person_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  amount NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
  given_date DATE NOT NULL DEFAULT CURRENT_DATE,
  notes TEXT,
  given_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE petty_cash_advances ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own or managed advances" ON petty_cash_advances
  FOR SELECT TO authenticated
  USING (person_id = auth.uid() OR current_user_role() IN ('ADMIN', 'MANAGER'));
CREATE POLICY "Admin/Manager manage advances" ON petty_cash_advances
  FOR ALL TO authenticated USING (current_user_role() IN ('ADMIN', 'MANAGER'));

-- 15. Recurring Expense / Retainer Rules
CREATE TABLE IF NOT EXISTS recurring_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type entry_type NOT NULL,
  title TEXT NOT NULL,
  amount NUMERIC(14, 2) NOT NULL CHECK (amount >= 0),
  category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
  team_id UUID REFERENCES teams(id) ON DELETE SET NULL,
  project_id UUID REFERENCES projects(id) ON DELETE SET NULL,
  is_overhead BOOLEAN NOT NULL DEFAULT TRUE,
  frequency TEXT NOT NULL DEFAULT 'MONTHLY',
  next_run_date DATE NOT NULL DEFAULT CURRENT_DATE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE recurring_rules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admin/Manager manage recurring_rules" ON recurring_rules
  FOR ALL TO authenticated USING (current_user_role() IN ('ADMIN', 'MANAGER'));

-- ============================================================================
-- Auto-create Profile on Signup (First user becomes ADMIN, others STAFF)
-- ============================================================================
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  assigned_role user_role;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.profiles) THEN
    assigned_role := 'ADMIN';
  ELSE
    assigned_role := 'STAFF';
  END IF;

  INSERT INTO public.profiles (id, full_name, email, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    NEW.email,
    assigned_role
  )
  ON CONFLICT (email) DO UPDATE SET
    full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name);

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================
ALTER TABLE store_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE custom_field_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE ledger_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE file_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE reminders ENABLE ROW LEVEL SECURITY;

-- Authenticated users can read store profile, teams, categories, custom fields
CREATE POLICY "Authenticated read store_profiles" ON store_profiles
  FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Admin manage store_profiles" ON store_profiles
  FOR ALL TO authenticated USING (current_user_role() = 'ADMIN');

CREATE POLICY "Authenticated read teams" ON teams
  FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Admin/Manager manage teams" ON teams
  FOR ALL TO authenticated USING (current_user_role() IN ('ADMIN', 'MANAGER'));

CREATE POLICY "Authenticated read profiles" ON profiles
  FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Admin manage profiles" ON profiles
  FOR ALL TO authenticated USING (current_user_role() = 'ADMIN');
CREATE POLICY "Users update own profile" ON profiles
  FOR UPDATE TO authenticated USING (id = auth.uid());
CREATE POLICY "Users insert own profile" ON profiles
  FOR INSERT TO authenticated WITH CHECK (id = auth.uid());

CREATE POLICY "Authenticated read categories" ON categories
  FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Admin/Manager manage categories" ON categories
  FOR ALL TO authenticated USING (current_user_role() IN ('ADMIN', 'MANAGER'));

CREATE POLICY "Authenticated read custom fields" ON custom_field_definitions
  FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Admin/Manager manage custom fields" ON custom_field_definitions
  FOR ALL TO authenticated USING (current_user_role() IN ('ADMIN', 'MANAGER'));

CREATE POLICY "Authenticated read clients" ON clients
  FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Admin/Manager manage clients" ON clients
  FOR ALL TO authenticated USING (current_user_role() IN ('ADMIN', 'MANAGER'));

CREATE POLICY "Authenticated read projects" ON projects
  FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Admin/Manager manage projects" ON projects
  FOR ALL TO authenticated USING (current_user_role() IN ('ADMIN', 'MANAGER'));

-- Ledger entries: Admin/Manager see all; Staff see own entries or team entries
CREATE POLICY "Read ledger_entries by role" ON ledger_entries
  FOR SELECT TO authenticated
  USING (
    current_user_role() IN ('ADMIN', 'MANAGER')
    OR created_by = auth.uid()
    OR person_id = auth.uid()
  );

CREATE POLICY "Insert ledger_entries" ON ledger_entries
  FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid() OR current_user_role() IN ('ADMIN', 'MANAGER'));

CREATE POLICY "Update ledger_entries by role" ON ledger_entries
  FOR UPDATE TO authenticated
  USING (
    current_user_role() IN ('ADMIN', 'MANAGER')
    OR (created_by = auth.uid() AND approval_status = 'SUBMITTED')
  );

CREATE POLICY "Delete ledger_entries Admin only" ON ledger_entries
  FOR DELETE TO authenticated
  USING (current_user_role() = 'ADMIN');

CREATE POLICY "Authenticated read attachments" ON file_attachments
  FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Authenticated insert attachments" ON file_attachments
  FOR INSERT TO authenticated WITH CHECK (TRUE);

CREATE POLICY "Authenticated read notes" ON notes
  FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "Authenticated insert notes" ON notes
  FOR INSERT TO authenticated WITH CHECK (TRUE);

DROP POLICY IF EXISTS "Authenticated manage reminders" ON reminders;
CREATE POLICY "Read own or managed reminders" ON reminders
  FOR SELECT TO authenticated
  USING (created_by = auth.uid() OR current_user_role() IN ('ADMIN', 'MANAGER'));
CREATE POLICY "Insert own reminders" ON reminders
  FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid() OR current_user_role() IN ('ADMIN', 'MANAGER'));
CREATE POLICY "Update/Delete own or managed reminders" ON reminders
  FOR ALL TO authenticated
  USING (created_by = auth.uid() OR current_user_role() IN ('ADMIN', 'MANAGER'));
