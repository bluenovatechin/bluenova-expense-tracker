import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {
  computeExecutiveSummary,
  computePettyCashBalances,
  computeProjectPnL,
  computeTaxSummary,
  computeTeamSpend,
} from '../src/lib/analytics.ts';
import { checkRateLimit } from '../src/lib/rate-limit.ts';
import { LocalDiskStorage } from '../src/lib/storage/local-storage.ts';
import type {
  LedgerEntry,
  PettyCashAdvance,
  Profile,
  Project,
  SalaryAllocation,
  Team,
} from '../src/types/domain.ts';

test('computeProjectPnL accurately calculates profit, pending balance, and budget alert', () => {
  const project: Project = {
    id: 'p1',
    client_id: 'c1',
    name: 'Brand Shoot',
    billing_type: 'ONE_TIME',
    budget: 100000,
    status: 'ACTIVE',
    custom_data: {},
    created_at: '2026-12-01T00:00:00Z',
  };

  const entries: LedgerEntry[] = [
    {
      id: 'e1',
      type: 'CREDIT',
      title: 'Advance',
      amount: 60000,
      entry_date: '2026-12-01',
      payment_mode: 'UPI',
      account_name: 'Bank',
      project_id: 'p1',
      is_overhead: false,
      payment_status: 'PAID',
      approval_status: 'APPROVED',
      custom_data: {},
      created_at: '2026-12-01T00:00:00Z',
    },
    {
      id: 'e2',
      type: 'DEBIT',
      title: 'Petrol',
      amount: 5000,
      entry_date: '2026-12-02',
      payment_mode: 'Cash',
      account_name: 'Petty Cash',
      project_id: 'p1',
      is_overhead: false,
      payment_status: 'PAID',
      approval_status: 'APPROVED',
      custom_data: {},
      created_at: '2026-12-02T00:00:00Z',
    },
    {
      id: 'e3',
      type: 'DEBIT',
      title: 'Rejected Claim',
      amount: 99999,
      entry_date: '2026-12-02',
      payment_mode: 'Cash',
      account_name: 'Petty Cash',
      project_id: 'p1',
      is_overhead: false,
      payment_status: 'PAID',
      approval_status: 'REJECTED',
      custom_data: {},
      created_at: '2026-12-02T00:00:00Z',
    },
  ];

  const allocations: SalaryAllocation[] = [
    {
      id: 'a1',
      project_id: 'p1',
      person_id: 'u1',
      month_key: '2026-12',
      allocation_percent: 50,
      allocated_amount: 20000,
      created_at: '2026-12-01T00:00:00Z',
    },
  ];

  const pnl = computeProjectPnL(project, entries, allocations);
  assert.equal(pnl.creditsReceived, 60000);
  assert.equal(pnl.pendingBalance, 40000);
  assert.equal(pnl.directExpenses, 5000);
  assert.equal(pnl.allocatedPeopleCost, 20000);
  assert.equal(pnl.totalCost, 25000);
  assert.equal(pnl.netProfit, 35000);
  assert.equal(pnl.isOverBudgetAlert, false);
});

test('computeExecutiveSummary & computeTeamSpend separate overhead and team spend', () => {
  const teams: Team[] = [
    { id: 't1', name: 'Shooting', color: '#f59e0b', is_active: true, created_at: '' },
  ];
  const entries: LedgerEntry[] = [
    {
      id: 'e1',
      type: 'CREDIT',
      title: 'Client Paid',
      amount: 50000,
      entry_date: '2026-12-01',
      payment_mode: 'Bank',
      account_name: 'Bank',
      is_overhead: false,
      payment_status: 'PAID',
      approval_status: 'APPROVED',
      custom_data: {},
      created_at: '',
    },
    {
      id: 'e2',
      type: 'DEBIT',
      title: 'Camera Rent',
      amount: 10000,
      entry_date: '2026-12-01',
      team_id: 't1',
      is_overhead: false,
      payment_mode: 'UPI',
      account_name: 'Bank',
      payment_status: 'PAID',
      approval_status: 'APPROVED',
      custom_data: {},
      created_at: '',
    },
    {
      id: 'e3',
      type: 'DEBIT',
      title: 'Office Rent',
      amount: 15000,
      entry_date: '2026-12-01',
      is_overhead: true,
      payment_mode: 'Bank',
      account_name: 'Bank',
      payment_status: 'PAID',
      approval_status: 'APPROVED',
      custom_data: {},
      created_at: '',
    },
  ];

  const summary = computeExecutiveSummary(entries, []);
  assert.equal(summary.totalCredits, 50000);
  assert.equal(summary.totalDirectProjectDebits, 10000);
  assert.equal(summary.totalOverheadDebits, 15000);
  assert.equal(summary.netProfit, 25000);

  const teamSpend = computeTeamSpend(teams, entries);
  assert.equal(teamSpend[0].directSpend, 10000);
});

test('LocalDiskStorage saves, reads, and deletes files safely', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'bluenova-test-'));
  try {
    const storage = new LocalDiskStorage(tmpDir);
    const saved = await storage.saveFile({
      buffer: Buffer.from('receipt-data'),
      originalName: '../../evil name.pdf',
      mimeType: 'application/pdf',
      folderHint: 'shoot-1',
    });

    assert.ok(saved.relativePath.includes('shoot-1'));
    const readBack = await storage.readFile(saved.relativePath);
    assert.equal(readBack.toString(), 'receipt-data');

    await storage.deleteFile(saved.relativePath);
    await assert.rejects(() => storage.readFile(saved.relativePath));
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test('LocalDiskStorage blocks SVG uploads to prevent stored XSS', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'bluenova-svg-'));
  try {
    const storage = new LocalDiskStorage(tmpDir);
    await assert.rejects(
      () =>
        storage.saveFile({
          buffer: Buffer.from('<svg></svg>'),
          originalName: 'evil.svg',
          mimeType: 'image/svg+xml',
        }),
      /Blocked potentially unsafe file type/
    );
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test('checkRateLimit enforces request cap within window', () => {
  const key = `test-rl-${Date.now()}`;
  assert.equal(checkRateLimit(key, 2, 60_000).allowed, true);
  assert.equal(checkRateLimit(key, 2, 60_000).allowed, true);
  assert.equal(checkRateLimit(key, 2, 60_000).allowed, false);
});

test('computePettyCashBalances & computeTaxSummary calculate remaining float and net GST', () => {
  const profiles: Profile[] = [
    {
      id: 'u1',
      full_name: 'Rohan',
      email: 'rohan@test.local',
      role: 'STAFF',
      pay_type: 'MONTHLY',
      base_rate: 30000,
      is_active: true,
      created_at: '',
    },
  ];
  const advances: PettyCashAdvance[] = [
    { id: 'a1', person_id: 'u1', amount: 5000, given_date: '2026-12-01', created_at: '' },
  ];
  const entries: LedgerEntry[] = [
    {
      id: 'e1',
      type: 'DEBIT',
      title: 'Petrol',
      amount: 1200,
      tax_amount: 180,
      entry_date: '2026-12-02',
      person_id: 'u1',
      payment_mode: 'Cash',
      account_name: 'Petty Cash',
      is_overhead: false,
      payment_status: 'PAID',
      approval_status: 'APPROVED',
      custom_data: {},
      created_at: '',
    },
    {
      id: 'e2',
      type: 'CREDIT',
      title: 'Client Invoice',
      amount: 20000,
      tax_amount: 3600,
      entry_date: '2026-12-02',
      payment_mode: 'Bank',
      account_name: 'Bank',
      is_overhead: false,
      payment_status: 'PAID',
      approval_status: 'APPROVED',
      custom_data: {},
      created_at: '',
    },
  ];

  const balances = computePettyCashBalances(profiles, advances, entries);
  assert.equal(balances[0].remainingBalance, 3800);

  const tax = computeTaxSummary(entries);
  assert.equal(tax.outputTaxOnCredits, 3600);
  assert.equal(tax.inputTaxOnDebits, 180);
  assert.equal(tax.netTaxPayable, 3420);
});

test('computeProjectPnL does not count PENDING credit entries as confirmed received', () => {
  const project: Project = {
    id: 'p2',
    client_id: 'c1',
    name: 'Website',
    billing_type: 'ONE_TIME',
    budget: 50000,
    status: 'ACTIVE',
    custom_data: {},
    created_at: '',
  };
  const entries: LedgerEntry[] = [
    {
      id: 'c1',
      type: 'CREDIT',
      title: 'Advance',
      amount: 20000,
      entry_date: '2026-12-01',
      project_id: 'p2',
      payment_mode: 'UPI',
      account_name: 'Bank',
      is_overhead: false,
      payment_status: 'PAID',
      approval_status: 'APPROVED',
      custom_data: {},
      created_at: '',
    },
    {
      id: 'c2',
      type: 'CREDIT',
      title: 'Milestone 2',
      amount: 15000,
      entry_date: '2026-12-05',
      project_id: 'p2',
      payment_mode: 'Bank Transfer',
      account_name: 'Bank',
      is_overhead: false,
      payment_status: 'PENDING',
      approval_status: 'APPROVED',
      custom_data: {},
      created_at: '',
    },
  ];
  const pnl = computeProjectPnL(project, entries, []);
  assert.equal(pnl.creditsReceived, 20000);
  assert.equal(pnl.pendingInvoiced, 15000);
  assert.equal(pnl.pendingBalance, 30000);
});
