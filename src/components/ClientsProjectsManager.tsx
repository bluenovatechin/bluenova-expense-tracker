'use client';

import React, { useState } from 'react';
import { useWorkspaceRefresh } from '@/components/WorkspaceContext';
import {
  AlertTriangle,
  BellPlus,
  Briefcase,
  Check,
  Copy,
  MessageSquarePlus,
  Plus,
  Send,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { computeProjectPnL } from '@/lib/analytics';
import { formatMoney } from '@/lib/format';
import type { BillingType, Project, WorkspaceSnapshot } from '@/types/domain';

export function ClientsProjectsManager({ snapshot }: { snapshot: WorkspaceSnapshot }) {
  const refreshWorkspace = useWorkspaceRefresh();
  const currency = snapshot.storeProfile.currency || 'INR';
  const canManage = ['ADMIN', 'MANAGER'].includes(snapshot.currentUser.role);

  // Add Client Form
  const [clientName, setClientName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [storePlatform, setStorePlatform] = useState('');
  const [savingClient, setSavingClient] = useState(false);

  // Add Project Form
  const [projClientId, setProjClientId] = useState(snapshot.clients[0]?.id || '');
  const [projName, setProjName] = useState('');
  const [billingType, setBillingType] = useState<BillingType>('ONE_TIME');
  const [budget, setBudget] = useState('');
  const [projDesc, setProjDesc] = useState('');
  const [savingProj, setSavingProj] = useState(false);

  // Active Project Drawer (Allocations, Notes, Payment Request, Reminder)
  const [activeProject, setActiveProject] = useState<Project | null>(null);
  const [allocPersonId, setAllocPersonId] = useState(snapshot.profiles[0]?.id || '');
  const [allocPercent, setAllocPercent] = useState('50');
  const [allocMonth, setAllocMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [allocNotes, setAllocNotes] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [remTitle, setRemTitle] = useState('');
  const [remDue, setRemDue] = useState(() => new Date().toISOString().slice(0, 16));
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  async function handleAddClient(e: React.FormEvent) {
    e.preventDefault();
    setSavingClient(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/clients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: clientName,
          company_name: companyName,
          email: clientEmail,
          phone: clientPhone,
          store_platform: storePlatform,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error || 'Failed to add client');
      setClientName('');
      setCompanyName('');
      setClientEmail('');
      setClientPhone('');
      setStorePlatform('');
      await refreshWorkspace();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error');
    } finally {
      setSavingClient(false);
    }
  }

  async function handleAddProject(e: React.FormEvent) {
    e.preventDefault();
    setSavingProj(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: projClientId,
          name: projName,
          billing_type: billingType,
          budget: Number(budget) || 0,
          description: projDesc,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error || 'Failed to add project');
      setProjName('');
      setBudget('');
      setProjDesc('');
      await refreshWorkspace();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error');
    } finally {
      setSavingProj(false);
    }
  }

  async function handleAddAllocation(e: React.FormEvent) {
    e.preventDefault();
    if (!activeProject) return;
    const person = snapshot.profiles.find((p) => p.id === allocPersonId);
    const pct = Number(allocPercent) || 0;
    const computedAmount = person ? (Number(person.base_rate) * pct) / 100 : 0;

    await fetch('/api/allocations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        project_id: activeProject.id,
        person_id: allocPersonId,
        month_key: allocMonth,
        allocation_percent: pct,
        allocated_amount: computedAmount,
        notes: allocNotes,
      }),
    });
    setAllocNotes('');
    await refreshWorkspace();
  }

  async function handleDeleteAllocation(id: string) {
    await fetch(`/api/allocations?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    await refreshWorkspace();
  }

  async function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    if (!activeProject || !noteContent.trim()) return;
    await fetch('/api/notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        entity_scope: 'PROJECT',
        entity_id: activeProject.id,
        content: noteContent,
      }),
    });
    setNoteContent('');
    await refreshWorkspace();
  }

  async function handleAddReminder(e: React.FormEvent) {
    e.preventDefault();
    if (!activeProject || !remTitle.trim()) return;
    await fetch('/api/reminders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: remTitle,
        due_at: new Date(remDue).toISOString(),
        entity_scope: 'PROJECT',
        entity_id: activeProject.id,
      }),
    });
    setRemTitle('');
    await refreshWorkspace();
  }

  function buildPaymentRequestMessage(project: Project) {
    const client = snapshot.clients.find((c) => c.id === project.client_id);
    const pnl = computeProjectPnL(
      project,
      snapshot.ledgerEntries,
      snapshot.salaryAllocations
    );
    const s = snapshot.storeProfile;
    return [
      `Hi ${client?.name || 'there'},`,
      ``,
      `Hope you're doing well! This is a friendly payment follow-up from *${s.business_name}* regarding *${project.name}*.`,
      `• Agreed Budget: ${formatMoney(pnl.budget, currency)}`,
      `• Received So Far: ${formatMoney(pnl.creditsReceived, currency)}`,
      `• Pending Balance: *${formatMoney(pnl.pendingBalance, currency)}*`,
      ``,
      s.bank_details ? `Bank Details: ${s.bank_details}` : '',
      s.upi_id ? `UPI ID: ${s.upi_id}` : '',
      ``,
      `Please let us know once processed. Thank you!`,
    ]
      .filter(Boolean)
      .join('\n');
  }

  async function handleCopyPaymentRequest(project: Project) {
    const text = buildPaymentRequestMessage(project);
    await navigator.clipboard.writeText(text);
    setCopiedMsg(true);
    setTimeout(() => setCopiedMsg(false), 2500);
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">
          Clients, Projects & Profitability
        </h2>
        <p className="text-sm text-slate-500">
          Track client budgets, payments received, allocated team salaries, notes, and payment follow-ups.
        </p>
      </div>

      {errorMsg && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-2 text-sm text-rose-700">
          {errorMsg}
        </div>
      )}

      {/* Projects Profitability Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {snapshot.projects.map((project) => {
          const client = snapshot.clients.find((c) => c.id === project.client_id);
          const pnl = computeProjectPnL(
            project,
            snapshot.ledgerEntries,
            snapshot.salaryAllocations
          );

          return (
            <div
              key={project.id}
              className="rounded-xl bg-white border border-slate-200 p-5 shadow-xs space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-slate-900">{project.name}</h3>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                      {project.billing_type}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {client?.name || 'Unknown Client'}
                    {client?.store_platform ? ` • ${client.store_platform}` : ''}
                  </p>
                </div>

                {pnl.isOverBudgetAlert && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {pnl.budgetUsedPercent.toFixed(0)}% Budget Used
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-50 rounded-lg p-3">
                <div>
                  <p className="text-slate-500">Paid / Budget</p>
                  <p className="font-bold text-emerald-700 mt-0.5">
                    {formatMoney(pnl.creditsReceived, currency)}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    of {formatMoney(pnl.budget, currency)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Direct Spend</p>
                  <p className="font-bold text-rose-700 mt-0.5">
                    {formatMoney(pnl.directExpenses, currency)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">People Cost</p>
                  <p className="font-bold text-indigo-700 mt-0.5">
                    {formatMoney(pnl.allocatedPeopleCost, currency)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Net Profit</p>
                  <p
                    className={`font-bold mt-0.5 ${
                      pnl.netProfit >= 0 ? 'text-slate-900' : 'text-rose-700'
                    }`}
                  >
                    {formatMoney(pnl.netProfit, currency)}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {pnl.marginPercent.toFixed(1)}% margin
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-xs text-slate-500">
                  Pending from client:{' '}
                  <strong className="text-slate-800">
                    {formatMoney(pnl.pendingBalance, currency)}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setActiveProject(project);
                    setRemTitle(
                      `Follow up with ${client?.name || 'client'} for ${formatMoney(
                        pnl.pendingBalance,
                        currency
                      )} (${project.name})`
                    );
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Manage Cost, Notes & Follow-up
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Client & Add Project */}
      {canManage && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={handleAddClient}
            className="rounded-xl bg-white border border-slate-200 p-5 space-y-3"
          >
            <h3 className="font-semibold text-slate-900 flex items-center gap-2">
              <Plus className="h-4 w-4" /> Add Client
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Client Name *"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Company / Store Name"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="email"
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                placeholder="Email"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                placeholder="Phone / WhatsApp"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={storePlatform}
                onChange={(e) => setStorePlatform(e.target.value)}
                placeholder="Platform (Shopify, WooCommerce...)"
                className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={savingClient}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {savingClient ? 'Saving...' : 'Save Client'}
            </button>
          </form>

          <form
            onSubmit={handleAddProject}
            className="rounded-xl bg-white border border-slate-200 p-5 space-y-3"
          >
            <h3 className="font-semibold text-slate-900 flex items-center gap-2">
              <Briefcase className="h-4 w-4" /> Add Project
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                required
                value={projClientId}
                onChange={(e) => setProjClientId(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="">Select Client *</option>
                {snapshot.clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                value={projName}
                onChange={(e) => setProjName(e.target.value)}
                placeholder="Project Name *"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <select
                value={billingType}
                onChange={(e) => setBillingType(e.target.value as BillingType)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="ONE_TIME">One-Time Project</option>
                <option value="RETAINER">Monthly Retainer</option>
              </select>
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                placeholder={`Budget (${currency}) *`}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={projDesc}
                onChange={(e) => setProjDesc(e.target.value)}
                placeholder="Scope / deliverables..."
                className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={savingProj}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {savingProj ? 'Creating...' : 'Create Project'}
            </button>
          </form>
        </div>
      )}

      {/* Project Detail Modal: People Cost Allocation, Notes, Payment Request & Reminder */}
      {activeProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-3xl rounded-2xl bg-white shadow-xl border border-slate-200 overflow-hidden my-8">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {activeProject.name}
                </h3>
                <p className="text-xs text-slate-500">
                  People Cost Allocation, Notes & Client Payment Follow-Up
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveProject(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
              {/* 1. Payment Request Generator */}
              <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
                    <Send className="h-3.5 w-3.5" /> Ask Client for Payment
                  </span>
                  <div className="flex items-center gap-2">
                    {(() => {
                      const client = snapshot.clients.find((c) => c.id === activeProject.client_id);
                      const digits = (client?.phone || '').replace(/\D/g, '');
                      const msg = encodeURIComponent(buildPaymentRequestMessage(activeProject));
                      const waUrl = digits
                        ? `https://wa.me/${digits}?text=${msg}`
                        : `https://wa.me/?text=${msg}`;
                      return (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <Send className="h-3.5 w-3.5" /> Send on WhatsApp
                        </a>
                      );
                    })()}
                    <button
                      type="button"
                      onClick={() => handleCopyPaymentRequest(activeProject)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      {copiedMsg ? (
                        <>
                          <Check className="h-3.5 w-3.5" /> Copied!
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" /> Copy Message
                        </>
                      )}
                    </button>
                  </div>
                </div>
                <pre className="whitespace-pre-wrap text-xs text-slate-700 bg-white rounded-lg p-3 border border-emerald-100 font-sans">
                  {buildPaymentRequestMessage(activeProject)}
                </pre>
              </div>

              {/* 2. People Cost Allocation */}
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <UserCheck className="h-4 w-4 text-indigo-600" />
                  Allocated People Costs
                </h4>

                <div className="space-y-2">
                  {snapshot.salaryAllocations
                    .filter((a) => a.project_id === activeProject.id)
                    .map((alloc) => {
                      const person = snapshot.profiles.find((p) => p.id === alloc.person_id);
                      return (
                        <div
                          key={alloc.id}
                          className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-sm"
                        >
                          <div>
                            <span className="font-semibold text-slate-800">
                              {person?.full_name || 'Staff'}
                            </span>
                            <span className="text-xs text-slate-500 ml-2">
                              ({alloc.allocation_percent}% • {alloc.month_key})
                            </span>
                            {alloc.notes && (
                              <p className="text-xs text-slate-500">{alloc.notes}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="font-bold text-indigo-700">
                              {formatMoney(alloc.allocated_amount, currency)}
                            </span>
                            {canManage && (
                              <button
                                type="button"
                                onClick={() => handleDeleteAllocation(alloc.id)}
                                className="text-slate-400 hover:text-rose-600"
                                title="Remove allocation"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>

                {canManage && (
                  <form
                    onSubmit={handleAddAllocation}
                    className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-1"
                  >
                    <select
                      value={allocPersonId}
                      onChange={(e) => setAllocPersonId(e.target.value)}
                      className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white"
                    >
                      {snapshot.profiles.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.full_name} ({formatMoney(p.base_rate, currency)})
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      value={allocPercent}
                      onChange={(e) => setAllocPercent(e.target.value)}
                      placeholder="% Split"
                      className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                    />
                    <input
                      type="month"
                      value={allocMonth}
                      onChange={(e) => setAllocMonth(e.target.value)}
                      className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      + Allocate Cost
                    </button>
                    <input
                      type="text"
                      value={allocNotes}
                      onChange={(e) => setAllocNotes(e.target.value)}
                      placeholder="Work note (e.g. Backend API + checkout)"
                      className="sm:col-span-4 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                  </form>
                )}
              </div>

              {/* 3. Notes Timeline */}
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <MessageSquarePlus className="h-4 w-4 text-slate-700" />
                  Project Notes
                </h4>
                <form onSubmit={handleAddNote} className="flex gap-2">
                  <input
                    type="text"
                    value={noteContent}
                    onChange={(e) => setNoteContent(e.target.value)}
                    placeholder="Add a note (e.g. Client asked for invoice on Monday)..."
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Add Note
                  </button>
                </form>
                <div className="space-y-1.5">
                  {snapshot.notes
                    .filter(
                      (n) => n.entity_scope === 'PROJECT' && n.entity_id === activeProject.id
                    )
                    .map((n) => (
                      <div
                        key={n.id}
                        className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-700"
                      >
                        <p>{n.content}</p>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          {new Date(n.created_at).toLocaleString()}
                        </p>
                      </div>
                    ))}
                </div>
              </div>

              {/* 4. Set Payment Follow-up Reminder */}
              <div className="space-y-2 border-t border-slate-200 pt-4">
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <BellPlus className="h-4 w-4 text-amber-600" />
                  Set Payment / Follow-up Reminder
                </h4>
                <form onSubmit={handleAddReminder} className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    required
                    value={remTitle}
                    onChange={(e) => setRemTitle(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                  <input
                    type="datetime-local"
                    required
                    value={remDue}
                    onChange={(e) => setRemDue(e.target.value)}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700"
                  >
                    Set Reminder
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
