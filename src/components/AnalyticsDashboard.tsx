'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Bell,
  Download,
  History,
  Printer,
  Receipt,
  TrendingUp,
} from 'lucide-react';
import {
  computeExecutiveSummary,
  computeProjectPnL,
  computeTaxSummary,
  computeTeamSpend,
} from '@/lib/analytics';
import { formatMoney } from '@/lib/format';
import type { WorkspaceSnapshot } from '@/types/domain';

function csvEscape(val: unknown): string {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function downloadCsv(filename: string, rows: string[][]) {
  const csv = rows.map((r) => r.map(csvEscape).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function AnalyticsDashboard({ snapshot }: { snapshot: WorkspaceSnapshot }) {
  const currency = snapshot.storeProfile.currency || 'INR';

  const summary = useMemo(
    () => computeExecutiveSummary(snapshot.ledgerEntries, snapshot.salaryAllocations),
    [snapshot.ledgerEntries, snapshot.salaryAllocations]
  );

  const teamSpend = useMemo(
    () => computeTeamSpend(snapshot.teams, snapshot.ledgerEntries),
    [snapshot.teams, snapshot.ledgerEntries]
  );

  const maxTeamSpend = Math.max(1, ...teamSpend.map((t) => t.directSpend));

  const projectPnLs = useMemo(
    () =>
      snapshot.projects.map((p) =>
        computeProjectPnL(p, snapshot.ledgerEntries, snapshot.salaryAllocations)
      ),
    [snapshot.projects, snapshot.ledgerEntries, snapshot.salaryAllocations]
  );

  const dueReminders = useMemo(
    () => snapshot.reminders.filter((r) => r.status !== 'DONE'),
    [snapshot.reminders]
  );

  const taxSummary = useMemo(
    () => computeTaxSummary(snapshot.ledgerEntries),
    [snapshot.ledgerEntries]
  );

  function exportLedgerCsv() {
    const header = [
      'Date',
      'Type',
      'Title',
      'Amount',
      'Currency',
      'Category',
      'Team',
      'Project',
      'Overhead',
      'Payment Mode',
      'Account',
      'Payment Status',
      'Approval Status',
      'Custom Data',
    ];
    const rows = snapshot.ledgerEntries.map((e) => {
      const cat = snapshot.categories.find((c) => c.id === e.category_id)?.name || '';
      const team = snapshot.teams.find((t) => t.id === e.team_id)?.name || '';
      const proj = snapshot.projects.find((p) => p.id === e.project_id)?.name || '';
      return [
        e.entry_date,
        e.type,
        e.title,
        String(e.amount),
        currency,
        cat,
        team,
        proj,
        e.is_overhead ? 'Yes' : 'No',
        e.payment_mode,
        e.account_name,
        e.payment_status,
        e.approval_status,
        JSON.stringify(e.custom_data || {}),
      ];
    });
    downloadCsv(`bluenova-ledger-${new Date().toISOString().slice(0, 10)}.csv`, [
      header,
      ...rows,
    ]);
  }

  function exportProjectPnLCsv() {
    const header = [
      'Project',
      'Budget',
      'Credits Received',
      'Pending Balance',
      'Direct Spend',
      'Allocated People Cost',
      'Total Cost',
      'Net Profit',
      'Margin %',
    ];
    const rows = projectPnLs.map((p) => [
      p.projectName,
      String(p.budget),
      String(p.creditsReceived),
      String(p.pendingBalance),
      String(p.directExpenses),
      String(p.allocatedPeopleCost),
      String(p.totalCost),
      String(p.netProfit),
      p.marginPercent.toFixed(1),
    ]);
    downloadCsv(`bluenova-project-pnl-${new Date().toISOString().slice(0, 10)}.csv`, [
      header,
      ...rows,
    ]);
  }

  return (
    <div className="space-y-6">
      {/* Header & Export Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:hidden">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">
            Profit/Loss Analytics & Reports
          </h2>
          <p className="text-sm text-slate-500">
            Live company P&L, team-wise spend, project margins, and accountant-ready exports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportLedgerCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export Ledger CSV
          </button>
          <button
            type="button"
            onClick={exportProjectPnLCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export Project P&L CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / Save PDF
          </button>
        </div>
      </div>

      {/* Executive P&L KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Total Revenue (Credits)</p>
          <p className="mt-1.5 text-xl font-bold text-emerald-700">
            {formatMoney(summary.totalCredits, currency)}
          </p>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Direct Project Debits</p>
          <p className="mt-1.5 text-xl font-bold text-rose-700">
            {formatMoney(summary.totalDirectProjectDebits, currency)}
          </p>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Allocated People Cost</p>
          <p className="mt-1.5 text-xl font-bold text-indigo-700">
            {formatMoney(summary.totalAllocatedPeopleCost, currency)}
          </p>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Office Overhead</p>
          <p className="mt-1.5 text-xl font-bold text-slate-700">
            {formatMoney(summary.totalOverheadDebits, currency)}
          </p>
        </div>
        <div className="rounded-xl bg-slate-900 text-white p-4">
          <p className="text-xs font-medium text-slate-300 flex items-center gap-1">
            <TrendingUp className="h-3.5 w-3.5" /> Net Profit ({summary.marginPercent.toFixed(1)}%)
          </p>
          <p className="mt-1.5 text-xl font-bold">
            {formatMoney(summary.netProfit, currency)}
          </p>
        </div>
      </div>

      {/* Team Spend & Due Reminders */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-4">
          <h3 className="font-semibold text-slate-900 text-sm">
            Direct Spend by Team / Department
          </h3>
          <div className="space-y-3">
            {teamSpend.map((t) => {
              const pct = Math.min(100, (t.directSpend / maxTeamSpend) * 100);
              return (
                <div key={t.teamId} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{t.teamName}</span>
                    <span className="font-semibold text-slate-900">
                      {formatMoney(t.directSpend, currency)}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: t.color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-slate-900 text-sm flex items-center gap-2">
              <Bell className="h-4 w-4 text-amber-600" />
              Active Payment & Bill Reminders ({dueReminders.length})
            </h3>
            <Link
              href="/reminders"
              className="text-xs font-medium text-blue-600 hover:underline print:hidden"
            >
              Manage all
            </Link>
          </div>
          {dueReminders.length === 0 ? (
            <p className="text-xs text-slate-500">All caught up! No active reminders.</p>
          ) : (
            <div className="space-y-2">
              {dueReminders.slice(0, 5).map((r) => (
                <div
                  key={r.id}
                  className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs"
                >
                  <p className="font-semibold text-slate-800">{r.title}</p>
                  <p className="text-slate-500 mt-0.5">
                    Due: {new Date(r.due_at).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Project P&L Table */}
      <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 font-semibold text-slate-900 text-sm">
          Project Profitability Breakdown
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                <th className="py-3 px-4">Project</th>
                <th className="py-3 px-4 text-right">Budget</th>
                <th className="py-3 px-4 text-right">Received</th>
                <th className="py-3 px-4 text-right">Direct Spend</th>
                <th className="py-3 px-4 text-right">People Cost</th>
                <th className="py-3 px-4 text-right">Net Profit</th>
                <th className="py-3 px-4 text-right">Alert</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {projectPnLs.map((p) => (
                <tr key={p.projectId}>
                  <td className="py-3 px-4 font-semibold text-slate-900">
                    {p.projectName}
                  </td>
                  <td className="py-3 px-4 text-right text-slate-600">
                    {formatMoney(p.budget, currency)}
                  </td>
                  <td className="py-3 px-4 text-right font-medium text-emerald-700">
                    {formatMoney(p.creditsReceived, currency)}
                  </td>
                  <td className="py-3 px-4 text-right text-rose-700">
                    {formatMoney(p.directExpenses, currency)}
                  </td>
                  <td className="py-3 px-4 text-right text-indigo-700">
                    {formatMoney(p.allocatedPeopleCost, currency)}
                  </td>
                  <td
                    className={`py-3 px-4 text-right font-bold ${
                      p.netProfit >= 0 ? 'text-slate-900' : 'text-rose-700'
                    }`}
                  >
                    {formatMoney(p.netProfit, currency)} ({p.marginPercent.toFixed(0)}%)
                  </td>
                  <td className="py-3 px-4 text-right">
                    {p.isOverBudgetAlert ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">
                        <AlertTriangle className="h-3 w-3" />
                        {p.budgetUsedPercent.toFixed(0)}%
                      </span>
                    ) : (
                      <span className="text-xs text-emerald-700 font-medium">Healthy</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* GST / Tax Summary & Audit Trail */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-3">
          <h3 className="font-semibold text-slate-900 text-sm flex items-center gap-2">
            <Receipt className="h-4 w-4 text-blue-600" />
            GST / Tax Summary
          </h3>
          <div className="grid grid-cols-3 gap-3 text-xs">
            <div className="rounded-lg bg-slate-50 p-3 border border-slate-200">
              <p className="text-slate-500">Output Tax (Credits)</p>
              <p className="font-bold text-slate-900 mt-1">
                {formatMoney(taxSummary.outputTaxOnCredits, currency)}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3 border border-slate-200">
              <p className="text-slate-500">Input Tax (Debits)</p>
              <p className="font-bold text-emerald-700 mt-1">
                {formatMoney(taxSummary.inputTaxOnDebits, currency)}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3 border border-slate-200">
              <p className="text-slate-500">Net Tax Payable</p>
              <p className="font-bold text-slate-900 mt-1">
                {formatMoney(taxSummary.netTaxPayable, currency)}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-3">
          <h3 className="font-semibold text-slate-900 text-sm flex items-center gap-2">
            <History className="h-4 w-4 text-slate-600" />
            Recent Financial Audit Log
          </h3>
          <div className="space-y-2 max-h-44 overflow-y-auto">
            {snapshot.auditLogs.length === 0 ? (
              <p className="text-xs text-slate-500">No audit events recorded yet.</p>
            ) : (
              snapshot.auditLogs.slice(0, 10).map((log) => (
                <div
                  key={log.id}
                  className="text-xs flex items-start justify-between gap-2 border-b border-slate-100 pb-1.5"
                >
                  <div>
                    <span className="font-semibold text-slate-800">{log.actor_name}</span>{' '}
                    <span className="text-slate-600">{log.summary}</span>
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0">
                    {new Date(log.created_at).toLocaleDateString()}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
