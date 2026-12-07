-- ============================================================================
-- BlueNova Expense & Profitability Tracker - Default Seed Data
-- ============================================================================

INSERT INTO store_profiles (business_name, tagline, business_type, currency)
VALUES ('BlueNova Studio', 'Digital Agency & Operations', 'Digital Agency / Online Store', 'INR')
ON CONFLICT DO NOTHING;

-- Default Teams
INSERT INTO teams (name, description, color) VALUES
  ('Digital Marketing', 'Performance ads, SEO, and campaign management', '#3B82F6'),
  ('Social Media Handling', 'Content calendars, community & reels management', '#EC4899'),
  ('Developers', 'Frontend, web & app development', '#8B5CF6'),
  ('Backend Developers', 'APIs, databases, cloud & integrations', '#6366F1'),
  ('Shooting', 'Camera crew, lighting, on-site shoots', '#F59E0B'),
  ('Video Editing', 'Post-production, motion graphics, color grading', '#10B981')
ON CONFLICT (name) DO NOTHING;

-- Default Credit Categories
INSERT INTO categories (name, type, color, is_system) VALUES
  ('Client Project Payment', 'CREDIT', '#10B981', TRUE),
  ('Monthly Retainer', 'CREDIT', '#059669', TRUE),
  ('Advance / Milestone', 'CREDIT', '#14B8A6', TRUE),
  ('Refund / Cashback', 'CREDIT', '#06B6D4', TRUE)
ON CONFLICT (name, type) DO NOTHING;

-- Default Debit Categories
INSERT INTO categories (name, type, color, is_system) VALUES
  ('Petrol / Fuel', 'DEBIT', '#F97316', TRUE),
  ('Food & Refreshments', 'DEBIT', '#EF4444', TRUE),
  ('Client Meeting', 'DEBIT', '#EC4899', TRUE),
  ('Staff Salary', 'DEBIT', '#8B5CF6', TRUE),
  ('Freelancer Payout', 'DEBIT', '#6366F1', TRUE),
  ('Ad Spend', 'DEBIT', '#3B82F6', TRUE),
  ('Software & SaaS', 'DEBIT', '#0EA5E9', TRUE),
  ('Equipment Rental', 'DEBIT', '#F59E0B', TRUE),
  ('Office Overhead', 'DEBIT', '#64748B', TRUE)
ON CONFLICT (name, type) DO NOTHING;
