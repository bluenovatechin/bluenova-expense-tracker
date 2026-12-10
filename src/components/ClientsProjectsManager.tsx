'use client';

import React, { useEffect, useState } from 'react';
import { useWorkspaceMutate, useWorkspaceRefresh } from '@/components/WorkspaceContext';
import {
  AlertTriangle,
  BellPlus,
  Briefcase,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  MessageSquarePlus,
  Pencil,
  Plus,
  Printer,
  Send,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { computeProjectPnL } from '@/lib/analytics';
import { formatMoney } from '@/lib/format';
import { toast } from '@/components/ui';
import type { BillingType, Client, Project, ProjectStatus, WorkspaceSnapshot } from '@/types/domain';

const PRODUCT_TYPES = [
  'Digital Marketing',
  'Website',
  'Custom CRM Software',
  'AI Review (BlueNova Product)',
  'Another',
] as const;

export function ClientsProjectsManager({ snapshot }: { snapshot: WorkspaceSnapshot }) {
  const refreshWorkspace = useWorkspaceRefresh();
  const mutateWorkspace = useWorkspaceMutate();
  const currency = snapshot.storeProfile.currency || 'INR';
  const canManage = ['ADMIN', 'MANAGER'].includes(snapshot.currentUser.role);
  const isAdmin = snapshot.currentUser.role === 'ADMIN';

  // Add / Edit Client Form
  const [editingClientId, setEditingClientId] = useState<string | null>(null);
  const [clientName, setClientName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [storePlatform, setStorePlatform] = useState('');
  const [createWithProject, setCreateWithProject] = useState(false);
  const [quickProjName, setQuickProjName] = useState('');
  const [quickBudget, setQuickBudget] = useState('');
  const [savingClient, setSavingClient] = useState(false);

  // Add / Edit Project Form
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [projClientId, setProjClientId] = useState(snapshot.clients[0]?.id || '');
  const [projName, setProjName] = useState('');
  const [productType, setProductType] = useState<string>('Digital Marketing');
  const [customProductType, setCustomProductType] = useState('');
  const [billingType, setBillingType] = useState<BillingType>('ONE_TIME');
  const [projStatus, setProjStatus] = useState<ProjectStatus>('ACTIVE');
  const [budget, setBudget] = useState('');
  const [projTeamIds, setProjTeamIds] = useState<string[]>([]);
  const [projDesc, setProjDesc] = useState('');
  const [showAllStaffAlloc, setShowAllStaffAlloc] = useState(false);
  const [savingProj, setSavingProj] = useState(false);
  const [invoiceProject, setInvoiceProject] = useState<Project | null>(null);
  const [invoiceEntryId, setInvoiceEntryId] = useState<string>('ALL');
  const [invoicePaperSize, setInvoicePaperSize] = useState<'A4' | 'Letter' | 'A5'>('A4');
  const [manualGst, setManualGst] = useState<string>('0');

  // Active Project Drawer (Allocations, Notes, Payment Request, Reminder)
  const [activeProject, setActiveProject] = useState<Project | null>(null);
  const [allocPersonId, setAllocPersonId] = useState(snapshot.profiles[0]?.id || '');
  const [allocAmount, setAllocAmount] = useState('');
  const [allocDate, setAllocDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [allocNotes, setAllocNotes] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [remTitle, setRemTitle] = useState('');
  const [remDue, setRemDue] = useState(() => new Date().toISOString().slice(0, 16));
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Quick Record Payment Received state
  const [paymentProject, setPaymentProject] = useState<Project | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payMode, setPayMode] = useState('Bank Transfer');
  const [payNotes, setPayNotes] = useState('');
  const [savingPayment, setSavingPayment] = useState(false);

  useEffect(() => {
    if (!projClientId && snapshot.clients.length > 0) {
      setProjClientId(snapshot.clients[0].id);
    }
  }, [projClientId, snapshot.clients]);

  function startEditClient(c: Client) {
    setEditingClientId(c.id);
    setClientName(c.name);
    setCompanyName(c.company_name || '');
    setClientEmail(c.email || '');
    setClientPhone(c.phone || '');
    setStorePlatform(c.store_platform || '');
  }

  function startEditProject(p: Project) {
    setEditingProjectId(p.id);
    setProjClientId(p.client_id);
    setProjName(p.name);
    const pt = p.product_type || 'Digital Marketing';
    if ((PRODUCT_TYPES as readonly string[]).includes(pt) && pt !== 'Another') {
      setProductType(pt);
      setCustomProductType('');
    } else {
      setProductType('Another');
      setCustomProductType(pt);
    }
    setBillingType(p.billing_type);
    setProjStatus(p.status);
    setBudget(String(p.budget || ''));
    setProjTeamIds(Array.isArray(p.team_ids) ? p.team_ids : []);
    setProjDesc(p.description || '');
  }

  async function handleAddClient(e: React.FormEvent) {
    e.preventDefault();
    setSavingClient(true);
    setErrorMsg('');
    try {
      if (editingClientId) {
        const res = await fetch('/api/clients', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: editingClientId,
            name: clientName,
            company_name: companyName,
            email: clientEmail,
            phone: clientPhone,
            store_platform: storePlatform,
          }),
        });
        if (!res.ok) throw new Error((await res.json()).error || 'Failed to update client');
        mutateWorkspace((prev) => ({
          ...prev,
          clients: prev.clients.map((c) =>
            c.id === editingClientId
              ? {
                  ...c,
                  name: clientName.trim(),
                  company_name: companyName.trim(),
                  email: clientEmail.trim(),
                  phone: clientPhone.trim(),
                  store_platform: storePlatform.trim(),
                }
              : c
          ),
        }));
        setEditingClientId(null);
        setClientName('');
        setCompanyName('');
        setClientEmail('');
        setClientPhone('');
        setStorePlatform('');
        toast.success('Client updated');
        return;
      }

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
      const created = await res.json();
      let createdProject: Project | null = null;
      if (createWithProject && quickProjName.trim() && created?.id) {
        const projRes = await fetch('/api/projects', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            client_id: created.id,
            name: quickProjName.trim(),
            product_type: productType === 'Another' ? customProductType.trim() || 'Custom Service' : productType,
            billing_type: billingType,
            budget: Number(quickBudget) || 0,
            team_ids: projTeamIds,
          }),
        });
        if (projRes.ok) {
          createdProject = await projRes.json();
        }
      }
      setClientName('');
      setCompanyName('');
      setClientEmail('');
      setClientPhone('');
      setStorePlatform('');
      setCreateWithProject(false);
      setQuickProjName('');
      setQuickBudget('');
      if (created?.id) setProjClientId(created.id);
      mutateWorkspace((prev) => ({
        ...prev,
        clients: [...prev.clients, created],
        projects: createdProject ? [createdProject, ...prev.projects] : prev.projects,
      }));
      toast.success(createdProject ? 'Client & first project saved' : 'Client saved');
    } catch (err) {
      const m = err instanceof Error ? err.message : 'Error';
      setErrorMsg(m);
      toast.error(m);
    } finally {
      setSavingClient(false);
    }
  }

  async function handleDeleteClient(id: string) {
    const res = await fetch(`/api/clients?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (!res.ok) {
      toast.error((await res.json()).error || 'Could not delete client');
      return;
    }
    mutateWorkspace((prev) => ({
      ...prev,
      clients: prev.clients.filter((c) => c.id !== id),
      projects: prev.projects.filter((p) => p.client_id !== id),
    }));
    toast.success('Client deleted');
  }

  async function handleDeleteProject(id: string) {
    const res = await fetch(`/api/projects?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (!res.ok) {
      toast.error((await res.json()).error || 'Could not delete project');
      return;
    }
    mutateWorkspace((prev) => ({
      ...prev,
      projects: prev.projects.filter((p) => p.id !== id),
    }));
    toast.success('Project deleted');
  }

  async function handleAddProject(e: React.FormEvent) {
    e.preventDefault();
    setSavingProj(true);
    setErrorMsg('');
    try {
      const resolvedProductType =
        productType === 'Another'
          ? customProductType.trim() || 'Custom Service'
          : productType;

      if (editingProjectId) {
        const res = await fetch('/api/projects', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: editingProjectId,
            name: projName,
            product_type: resolvedProductType,
            billing_type: billingType,
            status: projStatus,
            budget: Number(budget) || 0,
            team_ids: projTeamIds,
            description: projDesc,
          }),
        });
        if (!res.ok) throw new Error((await res.json()).error || 'Failed to update project');
        mutateWorkspace((prev) => ({
          ...prev,
          projects: prev.projects.map((p) =>
            p.id === editingProjectId
              ? {
                  ...p,
                  name: projName.trim(),
                  product_type: resolvedProductType,
                  billing_type: billingType,
                  status: projStatus,
                  budget: Number(budget) || 0,
                  team_ids: projTeamIds,
                  description: projDesc.trim(),
                }
              : p
          ),
        }));
        setEditingProjectId(null);
        setProjName('');
        setCustomProductType('');
        setBudget('');
        setProjTeamIds([]);
        setProjDesc('');
        toast.success('Project updated');
        return;
      }

      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: projClientId,
          name: projName,
          product_type: resolvedProductType,
          billing_type: billingType,
          budget: Number(budget) || 0,
          team_ids: projTeamIds,
          description: projDesc,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error || 'Failed to add project');
      const created = await res.json();
      setProjName('');
      setCustomProductType('');
      setBudget('');
      setProjTeamIds([]);
      setProjDesc('');
      mutateWorkspace((prev) => ({
        ...prev,
        projects: [created, ...prev.projects],
      }));
      toast.success('Project created');
    } catch (err) {
      const m = err instanceof Error ? err.message : 'Error';
      setErrorMsg(m);
      toast.error(m);
    } finally {
      setSavingProj(false);
    }
  }

  async function handleAddAllocation(e: React.FormEvent) {
    e.preventDefault();
    if (!activeProject) return;
    const person = snapshot.profiles.find((p) => p.id === allocPersonId);
    const amountNum = Number(allocAmount) || 0;
    if (amountNum <= 0) {
      toast.error('Please enter a valid amount');
      return;
    }

    const baseRate = Number(person?.base_rate) || 0;
    const pct = baseRate > 0 ? Math.min(100, Math.round((amountNum / baseRate) * 100)) : 100;

    const res = await fetch('/api/allocations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        project_id: activeProject.id,
        person_id: allocPersonId,
        month_key: allocDate,
        allocation_percent: pct,
        allocated_amount: amountNum,
        notes: allocNotes,
      }),
    });
    if (!res.ok) {
      toast.error('Failed to allocate cost');
      return;
    }
    setAllocAmount('');
    setAllocNotes('');
    toast.success('People cost allocated');
    await refreshWorkspace();
  }

  async function handleConfirmPendingCredit(entryId: string, title: string, amount: number, entryDate: string, paymentMode: string) {
    const res = await fetch('/api/ledger', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: entryId,
        title,
        amount,
        entry_date: entryDate,
        payment_mode: paymentMode,
        payment_status: 'PAID',
      }),
    });
    if (!res.ok) {
      toast.error('Could not confirm payment');
      return;
    }
    toast.success('Pending payment confirmed as Received');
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

  async function handleConfirmPayment(e: React.FormEvent, openInvoiceAfter = false) {
    e.preventDefault();
    if (!paymentProject) return;
    const targetProject = paymentProject;
    setSavingPayment(true);
    try {
      const creditCategory = snapshot.categories.find(
        (c) => c.type === 'CREDIT' && c.is_active
      );
      const res = await fetch('/api/ledger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'CREDIT',
          title: `Payment received — ${targetProject.name}`,
          amount: Number(payAmount),
          entry_date: payDate,
          category_id: creditCategory?.id || null,
          payment_mode: payMode,
          account_name: payMode === 'Cash' ? 'Cash Counter' : (snapshot.storeProfile.bank_accounts?.[0] || 'Company Bank'),
          client_id: targetProject.client_id,
          project_id: targetProject.id,
          is_overhead: false,
          payment_status: 'PAID',
          description: payNotes.trim() || 'Client payment confirmed from Projects view',
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error || 'Failed to record payment');
      const created = await res.json();
      mutateWorkspace((prev) => ({
        ...prev,
        ledgerEntries: [created, ...prev.ledgerEntries],
      }));
      toast.success('Client payment confirmed and added to Ledger');
      setPaymentProject(null);
      setPayAmount('');
      setPayNotes('');
      if (openInvoiceAfter) {
        setInvoiceProject(targetProject);
        setInvoiceEntryId(created?.id || 'ALL');
        setManualGst('0');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to confirm payment');
    } finally {
      setSavingPayment(false);
    }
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
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-slate-900 text-base">
                      {client?.company_name || client?.name || project.name}
                    </h3>
                    <span className="rounded bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                      {project.product_type || project.name} • {project.billing_type}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {client?.name || 'Unknown Client'}
                    {client?.phone ? ` • ${client.phone}` : ''}
                    {client?.email ? ` • ${client.email}` : ''}
                    {client?.store_platform ? ` • ${client.store_platform}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                      pnl.pendingBalance <= 0 && pnl.budget > 0
                        ? 'bg-emerald-100 text-emerald-800'
                        : pnl.creditsReceived > 0
                        ? 'bg-blue-100 text-blue-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {pnl.pendingBalance <= 0 && pnl.budget > 0
                      ? 'Paid'
                      : pnl.creditsReceived > 0
                      ? 'Partial'
                      : 'Unpaid'}
                  </span>
                  {pnl.isOverBudgetAlert && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      {pnl.budgetUsedPercent.toFixed(0)}% Budget Used
                    </span>
                  )}
                </div>
              </div>

              {(project.team_ids?.length || 0) > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-slate-500 font-medium">Teams:</span>
                  {project.team_ids?.map((tid) => {
                    const team = snapshot.teams.find((t) => t.id === tid);
                    if (!team) return null;
                    return (
                      <span
                        key={tid}
                        className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700"
                      >
                        {team.name}
                      </span>
                    );
                  })}
                </div>
              )}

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
                <div className="text-xs text-slate-500 space-y-0.5">
                  <p>
                    Remaining to collect:{' '}
                    <strong className="text-slate-800">
                      {formatMoney(pnl.pendingBalance, currency)}
                    </strong>
                  </p>
                  {pnl.pendingInvoiced > 0 && (
                    <p className="text-amber-700 font-medium">
                      Unconfirmed pending entries: {formatMoney(pnl.pendingInvoiced, currency)}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentProject(project);
                        setPayAmount(
                          pnl.pendingBalance > 0 ? String(pnl.pendingBalance) : ''
                        );
                        setPayNotes('');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Confirm Payment
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setInvoiceProject(project);
                      setInvoiceEntryId('ALL');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    Invoice
                  </button>
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => startEditProject(project)}
                      className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-50"
                      title="Edit project"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleDeleteProject(project.id)}
                      className="p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      title="Delete project"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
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
                    Manage Cost, Notes &amp; Follow-up
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Clients Directory */}
      <div className="rounded-xl bg-white border border-slate-200 overflow-hidden shadow-xs">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-semibold text-slate-900 text-sm">
            Clients Directory ({snapshot.clients.length})
          </h3>
          <span className="text-xs text-slate-500">
            Select a client below when creating a project
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                <th className="py-2.5 px-4">Store / Company &amp; Client</th>
                <th className="py-2.5 px-4">Contact</th>
                <th className="py-2.5 px-4">Platform</th>
                <th className="py-2.5 px-4 text-right">Projects</th>
                {canManage && <th className="py-2.5 px-4 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {snapshot.clients.length === 0 ? (
                <tr>
                  <td colSpan={canManage ? 5 : 4} className="py-6 text-center text-xs text-slate-500">
                    No clients added yet. Use the Add Client form below.
                  </td>
                </tr>
              ) : (
                snapshot.clients.map((c) => {
                  const projCount = snapshot.projects.filter((p) => p.client_id === c.id).length;
                  return (
                    <tr key={c.id}>
                      <td className="py-2.5 px-4">
                        <p className="font-semibold text-slate-900">
                          {c.company_name || c.name}
                        </p>
                        {c.company_name && (
                          <p className="text-xs text-slate-500">{c.name}</p>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600">
                        {c.phone || '—'}
                        {c.email ? ` • ${c.email}` : ''}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600">
                        {c.store_platform || '—'}
                      </td>
                      <td className="py-2.5 px-4 text-right text-xs font-semibold text-slate-800">
                        {projCount}
                      </td>
                      {canManage && (
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => startEditClient(c)}
                            className="p-1 text-slate-400 hover:text-slate-700"
                            title="Edit client"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => handleDeleteClient(c.id)}
                              className="p-1 text-slate-400 hover:text-rose-600 ml-1"
                              title="Delete client"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Client & Add Project */}
      {canManage && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={handleAddClient}
            className="rounded-xl bg-white border border-slate-200 p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-slate-900 flex items-center gap-2">
                <Plus className="h-4 w-4" />
                {editingClientId ? 'Edit Client' : 'Add Client'}
              </h3>
              {editingClientId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingClientId(null);
                    setClientName('');
                    setCompanyName('');
                    setClientEmail('');
                    setClientPhone('');
                    setStorePlatform('');
                  }}
                  className="text-xs text-slate-500 hover:text-slate-800"
                >
                  Cancel
                </button>
              )}
            </div>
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
            {!editingClientId && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2.5">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={createWithProject}
                    onChange={(e) => setCreateWithProject(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  Also create their first Project now (1-step setup)
                </label>
                {createWithProject && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <input
                      type="text"
                      required={createWithProject}
                      value={quickProjName}
                      onChange={(e) => setQuickProjName(e.target.value)}
                      placeholder="First Project Name *"
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
                    />
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={quickBudget}
                      onChange={(e) => setQuickBudget(e.target.value)}
                      placeholder={`Project Budget (${currency})`}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
                    />
                  </div>
                )}
              </div>
            )}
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
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-slate-900 flex items-center gap-2">
                <Briefcase className="h-4 w-4" />
                {editingProjectId ? 'Edit Project' : 'Add Project'}
              </h3>
              {editingProjectId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingProjectId(null);
                    setProjName('');
                    setCustomProductType('');
                    setBudget('');
                    setProjDesc('');
                  }}
                  className="text-xs text-slate-500 hover:text-slate-800"
                >
                  Cancel
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                required
                value={projClientId}
                onChange={(e) => setProjClientId(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="">Select Store / Client *</option>
                {snapshot.clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.company_name ? `${c.company_name} (${c.name})` : c.name}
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
                value={productType}
                onChange={(e) => setProductType(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {PRODUCT_TYPES.map((pt) => (
                  <option key={pt} value={pt}>
                    {pt === 'Another' ? 'Another (Custom Label)' : pt}
                  </option>
                ))}
              </select>
              {productType === 'Another' && (
                <input
                  type="text"
                  required
                  value={customProductType}
                  onChange={(e) => setCustomProductType(e.target.value)}
                  placeholder="Enter custom product / service label *"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              )}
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
                placeholder={`Enter budget amount (${currency}) *`}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={projDesc}
                onChange={(e) => setProjDesc(e.target.value)}
                placeholder="Scope / deliverables..."
                className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              {snapshot.teams.length > 0 && (
                <div className="sm:col-span-2 rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
                  <p className="text-xs font-semibold text-slate-700">
                    Assigned Teams (optional — filters people for this project)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {snapshot.teams.map((t) => {
                      const checked = projTeamIds.includes(t.id);
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() =>
                            setProjTeamIds((prev) =>
                              checked ? prev.filter((id) => id !== t.id) : [...prev, t.id]
                            )
                          }
                          className={`rounded-full px-3 py-1 text-xs font-medium border transition-colors ${
                            checked
                              ? 'bg-blue-600 text-white border-blue-600'
                              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                          }`}
                        >
                          {checked ? '✓ ' : '+ '}
                          {t.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
            <button
              type="submit"
              disabled={savingProj}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {savingProj
                ? 'Saving...'
                : editingProjectId
                ? 'Save Project Changes'
                : 'Create Project'}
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
              {/* 0. Client Payments Breakdown & Confirm Pending */}
              {(() => {
                const pnl = computeProjectPnL(
                  activeProject,
                  snapshot.ledgerEntries,
                  snapshot.salaryAllocations
                );
                const creditEntries = snapshot.ledgerEntries.filter(
                  (e) =>
                    e.project_id === activeProject.id &&
                    e.type === 'CREDIT' &&
                    e.approval_status !== 'REJECTED'
                );
                return (
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-bold text-slate-900">
                        Client Payments Breakdown
                      </h4>
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => {
                            setPaymentProject(activeProject);
                            setPayAmount(
                              pnl.pendingBalance > 0 ? String(pnl.pendingBalance) : ''
                            );
                            setPayNotes('');
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <Plus className="h-3.5 w-3.5" /> Record New Payment
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div className="rounded-lg bg-white p-2.5 border border-slate-200">
                        <p className="text-slate-500">Agreed Budget</p>
                        <p className="font-bold text-slate-900 mt-0.5">
                          {formatMoney(pnl.budget, currency)}
                        </p>
                      </div>
                      <div className="rounded-lg bg-white p-2.5 border border-slate-200">
                        <p className="text-slate-500">Confirmed Received</p>
                        <p className="font-bold text-emerald-700 mt-0.5">
                          {formatMoney(pnl.creditsReceived, currency)}
                        </p>
                      </div>
                      <div className="rounded-lg bg-white p-2.5 border border-slate-200">
                        <p className="text-slate-500">Pending Balance</p>
                        <p className="font-bold text-amber-700 mt-0.5">
                          {formatMoney(pnl.pendingBalance, currency)}
                        </p>
                      </div>
                    </div>

                    {creditEntries.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        {creditEntries.map((entry) => (
                          <div
                            key={entry.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white border border-slate-200 px-3 py-2 text-xs"
                          >
                            <div>
                              <span className="font-semibold text-slate-800">{entry.title}</span>
                              <span className="text-slate-500 ml-2">
                                {entry.entry_date} • {entry.payment_mode}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-emerald-700">
                                {formatMoney(entry.amount, currency)}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                  entry.payment_status === 'PAID'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-amber-50 text-amber-700'
                                }`}
                              >
                                {entry.payment_status}
                              </span>
                              {canManage && entry.payment_status !== 'PAID' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleConfirmPendingCredit(
                                      entry.id,
                                      entry.title,
                                      entry.amount,
                                      entry.entry_date,
                                      entry.payment_mode
                                    )
                                  }
                                  className="rounded-md bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                                >
                                  Confirm Received
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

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
                  <div className="space-y-1.5 pt-1">
                    {(activeProject.team_ids?.length || 0) > 0 && (
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-500">
                          Showing members from assigned teams
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowAllStaffAlloc((v) => !v)}
                          className="text-blue-600 font-medium hover:underline"
                        >
                          {showAllStaffAlloc ? 'Assigned teams only' : '+ Show all staff'}
                        </button>
                      </div>
                    )}
                    <form
                      onSubmit={handleAddAllocation}
                      className="grid grid-cols-1 sm:grid-cols-4 gap-2"
                    >
                      <select
                        value={allocPersonId}
                        onChange={(e) => setAllocPersonId(e.target.value)}
                        className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white"
                      >
                        {(showAllStaffAlloc || !(activeProject.team_ids?.length)
                          ? snapshot.profiles
                          : snapshot.profiles.filter(
                              (p) => p.team_id && activeProject.team_ids?.includes(p.team_id)
                            )
                        ).map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.full_name} ({formatMoney(p.base_rate, currency)})
                          </option>
                        ))}
                    </select>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      required
                      value={allocAmount}
                      onChange={(e) => setAllocAmount(e.target.value)}
                      placeholder={`Amount (${currency})`}
                      className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                    />
                    <input
                      type="date"
                      required
                      value={allocDate}
                      onChange={(e) => setAllocDate(e.target.value)}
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
                  </div>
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

      {/* Confirm Client Payment Modal */}
      {paymentProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl bg-white shadow-xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Confirm Payment Received
                </h3>
                <p className="text-xs text-slate-500">{paymentProject.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setPaymentProject(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmPayment} className="p-5 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Amount Received ({currency}) *
                </label>
                <input
                  type="number"
                  required
                  min="0.01"
                  step="0.01"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  placeholder={`Enter amount received (${currency})`}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Payment Mode
                  </label>
                  <select
                    value={payMode}
                    onChange={(e) => setPayMode(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="UPI">UPI</option>
                    <option value="Cash">Cash</option>
                    <option value="Card">Card</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Notes / Transaction Reference
                </label>
                <input
                  type="text"
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  placeholder="e.g. NEFT ref #12345"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPaymentProject(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPayment}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {savingPayment ? 'Saving...' : 'Confirm Payment'}
                </button>
                <button
                  type="button"
                  disabled={savingPayment}
                  onClick={(e) => handleConfirmPayment(e as unknown as React.FormEvent, true)}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {savingPayment ? 'Saving...' : 'Save & Open Invoice'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Client Tax / GST Invoice Modal */}
      {invoiceProject && (() => {
        const client = snapshot.clients.find((c) => c.id === invoiceProject.client_id);
        const pnl = computeProjectPnL(
          invoiceProject,
          snapshot.ledgerEntries,
          snapshot.salaryAllocations
        );
        const projectCredits = snapshot.ledgerEntries.filter(
          (e) =>
            e.project_id === invoiceProject.id &&
            e.type === 'CREDIT' &&
            e.payment_status === 'PAID' &&
            e.approval_status !== 'REJECTED'
        );
        const selectedBill =
          invoiceEntryId !== 'ALL'
            ? projectCredits.find((c) => c.id === invoiceEntryId) || null
            : null;
        const s = snapshot.storeProfile;
        const invNo = selectedBill
          ? `INV-${selectedBill.entry_date.replace(/-/g, '')}-${selectedBill.id.slice(-4).toUpperCase()}`
          : `INV-${new Date().toISOString().slice(0, 7).replace('-', '')}-${invoiceProject.id.slice(-4).toUpperCase()}`;

        const invDate = selectedBill ? selectedBill.entry_date : new Date().toISOString().slice(0, 10);
        const subtotal = selectedBill ? Number(selectedBill.amount) : pnl.budget;
        const billTax = Math.max(0, Number(manualGst) || 0);
        const netBase = subtotal;
        const invoiceTotal = subtotal + billTax;
        const paidOnThisInvoice = selectedBill ? Number(selectedBill.amount) : pnl.creditsReceived;
        const balanceDue = selectedBill
          ? Math.max(0, invoiceTotal - paidOnThisInvoice)
          : Math.max(0, pnl.pendingBalance + billTax);

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto print:static print:bg-white print:p-0 print:block"
            role="dialog"
            aria-modal="true"
          >
            <style>{`
              @media print {
                @page { size: ${invoicePaperSize}; margin: 12mm; }
                body * { visibility: hidden; }
                #bn-printable-invoice, #bn-printable-invoice * { visibility: visible; }
                #bn-printable-invoice { position: absolute; left: 0; top: 0; width: 100%; }
              }
            `}</style>
            <div
              id="bn-printable-invoice"
              className="w-full max-w-2xl rounded-2xl bg-white shadow-xl border border-slate-200 overflow-hidden my-8 print:shadow-none print:border-none print:my-0 print:max-w-none print:rounded-none"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-4 border-b border-slate-200 print:hidden">
                <h3 className="text-base font-bold text-slate-900">
                  Standardized Tax Invoice
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={invoiceEntryId}
                    onChange={(e) => setInvoiceEntryId(e.target.value)}
                    aria-label="Select individual bill or full project"
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white font-medium max-w-[200px]"
                  >
                    <option value="ALL">Full Project Summary</option>
                    {projectCredits.map((c, idx) => (
                      <option key={c.id} value={c.id}>
                        Bill #{idx + 1}: {c.title} ({formatMoney(c.amount, currency)})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={manualGst}
                    onChange={(e) => setManualGst(e.target.value)}
                    placeholder="Manual GST (₹)"
                    aria-label="Manual GST amount"
                    title="Optional manual GST amount for this invoice"
                    className="w-28 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white font-medium"
                  />
                  <select
                    value={invoicePaperSize}
                    onChange={(e) => setInvoicePaperSize(e.target.value as 'A4' | 'Letter' | 'A5')}
                    aria-label="Invoice paper size"
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white font-medium"
                  >
                    <option value="A4">A4</option>
                    <option value="Letter">Letter</option>
                    <option value="A5">A5</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    <Printer className="h-3.5 w-3.5" /> Print / Save PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => setInvoiceProject(null)}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="p-8 space-y-6 text-sm bg-white text-slate-900">
                {/* Brand Header */}
                <div className="flex justify-between items-start gap-6 border-b-2 border-slate-900 pb-5">
                  <div className="flex items-start gap-3.5">
                    <img
                      src={s.logo_url || '/logo.png'}
                      alt={s.business_name}
                      className="h-14 w-14 rounded-lg object-contain border border-slate-200 p-1 shrink-0"
                    />
                    <div className="space-y-0.5">
                      <h4 className="text-xl font-bold tracking-tight text-slate-900">
                        {s.business_name}
                      </h4>
                      {s.address && <p className="text-xs text-slate-600 max-w-xs">{s.address}</p>}
                      <p className="text-xs text-slate-600">
                        {[s.phone, s.email].filter(Boolean).join(' • ')}
                      </p>
                      {s.tax_id && (
                        <p className="text-xs font-semibold text-slate-800 pt-0.5">
                          GSTIN / Tax ID: {s.tax_id}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-lg font-extrabold uppercase tracking-wider text-slate-900">
                      TAX INVOICE
                    </p>
                    <p className="text-xs text-slate-600 mt-1">
                      Invoice No: <strong className="text-slate-900">{invNo}</strong>
                    </p>
                    <p className="text-xs text-slate-600">
                      Date: <strong className="text-slate-900">{invDate}</strong>
                    </p>
                    <p className="text-xs mt-1">
                      <span
                        className={`inline-block rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                          balanceDue <= 0
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {balanceDue <= 0 ? 'PAID' : paidOnThisInvoice > 0 ? 'PARTIAL' : 'UNPAID'}
                      </span>
                    </p>
                  </div>
                </div>

                {/* Bill To */}
                <div className="grid grid-cols-2 gap-6 text-xs">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Billed To
                    </p>
                    <p className="font-bold text-slate-900 text-sm">
                      {client?.company_name || client?.name || 'Client'}
                    </p>
                    {client?.company_name && client?.name && (
                      <p className="text-slate-700">Attn: {client.name}</p>
                    )}
                    {client?.address && <p className="text-slate-600">{client.address}</p>}
                    {(client?.phone || client?.email) && (
                      <p className="text-slate-600">
                        {[client.phone, client.email].filter(Boolean).join(' • ')}
                      </p>
                    )}
                    {client?.tax_id && (
                      <p className="text-slate-800 font-semibold mt-0.5">
                        GSTIN: {client.tax_id}
                      </p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Service Summary
                    </p>
                    <p className="font-bold text-slate-900 text-sm">
                      {invoiceProject.product_type || invoiceProject.name}
                    </p>
                    {selectedBill && (
                      <p className="text-slate-600">
                        Mode: {selectedBill.payment_mode}
                      </p>
                    )}
                  </div>
                </div>

                {/* Standardized Line Items Table */}
                <table className="w-full text-xs border border-slate-300">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-300 text-slate-700">
                      <th className="py-2.5 px-3 text-left w-10">#</th>
                      <th className="py-2.5 px-3 text-left">Description</th>
                      <th className="py-2.5 px-3 text-right">Qty</th>
                      <th className="py-2.5 px-3 text-right">Taxable</th>
                      <th className="py-2.5 px-3 text-right">GST / Tax</th>
                      <th className="py-2.5 px-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    <tr>
                      <td className="py-2.5 px-3 text-slate-600">1</td>
                      <td className="py-2.5 px-3 font-medium text-slate-900">
                        {selectedBill
                          ? selectedBill.title
                          : `${invoiceProject.product_type || invoiceProject.name}`}
                      </td>
                      <td className="py-2.5 px-3 text-right">1</td>
                      <td className="py-2.5 px-3 text-right">{formatMoney(netBase, currency)}</td>
                      <td className="py-2.5 px-3 text-right">{formatMoney(billTax, currency)}</td>
                      <td className="py-2.5 px-3 text-right font-semibold">
                        {formatMoney(invoiceTotal, currency)}
                      </td>
                    </tr>
                  </tbody>
                </table>

                {/* Totals Block */}
                <div className="flex justify-end">
                  <div className="w-64 space-y-1.5 text-xs">
                    <div className="flex justify-between text-slate-600">
                      <span>Subtotal (Taxable)</span>
                      <span>{formatMoney(netBase, currency)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Total GST / Tax</span>
                      <span>{formatMoney(billTax, currency)}</span>
                    </div>
                    <div className="flex justify-between font-bold text-slate-900 pt-1.5 border-t border-slate-300 text-sm">
                      <span>Invoice Total</span>
                      <span>{formatMoney(invoiceTotal, currency)}</span>
                    </div>
                    <div className="flex justify-between text-emerald-700 font-semibold">
                      <span>Amount Paid</span>
                      <span>{formatMoney(paidOnThisInvoice, currency)}</span>
                    </div>
                    <div className="flex justify-between font-bold text-slate-900 pt-1 border-t border-slate-200">
                      <span>Balance Due</span>
                      <span>{formatMoney(balanceDue, currency)}</span>
                    </div>
                  </div>
                </div>

                {/* Payment & Signatory Footer */}
                <div className="pt-4 border-t border-slate-200 flex flex-wrap items-end justify-between gap-4 text-xs text-slate-600">
                  <div className="space-y-0.5 max-w-sm">
                    {(s.bank_details || s.upi_id) && (
                      <p className="font-semibold text-slate-800">Payment Details</p>
                    )}
                    {s.bank_details && <p>{s.bank_details}</p>}
                    {s.upi_id && <p>UPI ID: {s.upi_id}</p>}
                    <p className="pt-1 text-slate-500">
                      {s.invoice_footer || 'Thank you for your business!'}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-slate-800">For {s.business_name}</p>
                    {s.signature_url && (
                      <img
                        src={s.signature_url}
                        alt="Digital Signature"
                        className="h-12 w-28 object-contain ml-auto mt-2"
                      />
                    )}
                    <p className={`${s.signature_url ? 'mt-1' : 'mt-6'} border-t border-slate-400 pt-1 text-[11px]`}>
                      Authorized Signatory
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
