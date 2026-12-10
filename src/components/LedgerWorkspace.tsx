'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useWorkspaceMutate, useWorkspaceRefresh } from '@/components/WorkspaceContext';
import { clearDraft, loadDraft, saveDraft, useUnsavedGuard } from '@/lib/ux-safety';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  FileText,
  Filter,
  Paperclip,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { computePettyCashBalances } from '@/lib/analytics';
import { formatFileSize, formatMoney } from '@/lib/format';
import { toast, undoable } from '@/components/ui';
import type {
  CustomFieldDefinition,
  EntryType,
  LedgerEntry,
  WorkspaceSnapshot,
} from '@/types/domain';

interface LedgerWorkspaceProps {
  snapshot: WorkspaceSnapshot;
}

export function LedgerWorkspace({ snapshot }: LedgerWorkspaceProps) {
  const refreshWorkspace = useWorkspaceRefresh();
  const mutateWorkspace = useWorkspaceMutate();
  const currency = snapshot.storeProfile.currency || 'INR';
  const canApprove = ['ADMIN', 'MANAGER'].includes(snapshot.currentUser.role);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | EntryType>('ALL');
  const [teamFilter, setTeamFilter] = useState<string>('ALL');
  const [personFilter, setPersonFilter] = useState<string>('ALL');
  const [approvalFilter, setApprovalFilter] = useState<string>('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'name_asc' | 'name_desc' | 'amount_desc' | 'amount_asc'>('newest');
  const [receiptFilter, setReceiptFilter] = useState<'ALL' | 'WITH_RECEIPT' | 'NO_RECEIPT'>('ALL');
  const [visibleLimit, setVisibleLimit] = useState(20);
  const [pendingArchiveIds, setPendingArchiveIds] = useState<string[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<LedgerEntry | null>(null);

  const bankAccounts = useMemo(
    () =>
      Array.isArray(snapshot.storeProfile.bank_accounts) &&
      snapshot.storeProfile.bank_accounts.length > 0
        ? snapshot.storeProfile.bank_accounts
        : ['Company Bank'],
    [snapshot.storeProfile.bank_accounts]
  );

  // Form State
  const [entryType, setEntryType] = useState<EntryType>('DEBIT');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [entryDate, setEntryDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [categoryId, setCategoryId] = useState('');
  const [paymentMode, setPaymentMode] = useState('UPI');
  const [accountName, setAccountName] = useState(bankAccounts[0] || 'Company Bank');
  const [entryScope, setEntryScope] = useState<'OFFICE' | 'PROJECT' | 'TEAM'>('PROJECT');
  const [isOverhead, setIsOverhead] = useState(false);
  const [clientId, setClientId] = useState('');
  const [projectId, setProjectId] = useState('');
  const [teamId, setTeamId] = useState('');
  const [personId, setPersonId] = useState('');
  const [showAllTeamsForProject, setShowAllTeamsForProject] = useState(false);
  const [showExtraDetails, setShowExtraDetails] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<'PAID' | 'PENDING' | 'PARTIAL'>('PAID');
  const [description, setDescription] = useState('');
  const [customData, setCustomData] = useState<Record<string, unknown>>({});
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const availableCategories = useMemo(
    () => snapshot.categories.filter((c) => c.type === entryType && c.is_active),
    [snapshot.categories, entryType]
  );

  const activeCustomFields = useMemo(
    () =>
      snapshot.customFields.filter(
        (f) =>
          f.is_active &&
          f.entity_scope === 'LEDGER_ENTRY' &&
          (!f.category_id || f.category_id === categoryId)
      ),
    [snapshot.customFields, categoryId]
  );

  const filteredProjects = useMemo(
    () =>
      clientId
        ? snapshot.projects.filter((p) => p.client_id === clientId)
        : snapshot.projects,
    [snapshot.projects, clientId]
  );

  const selectedProjectObj = useMemo(
    () => snapshot.projects.find((p) => p.id === projectId) || null,
    [snapshot.projects, projectId]
  );

  const projectAssignedTeams = useMemo(() => {
    const assigned = selectedProjectObj?.team_ids || [];
    if (entryScope !== 'PROJECT' || showAllTeamsForProject || assigned.length === 0) {
      return snapshot.teams;
    }
    return snapshot.teams.filter((t) => assigned.includes(t.id));
  }, [snapshot.teams, selectedProjectObj, entryScope, showAllTeamsForProject]);

  const filteredPeopleForEntry = useMemo(() => {
    if (teamId) {
      return snapshot.profiles.filter((p) => p.team_id === teamId);
    }
    const assigned = selectedProjectObj?.team_ids || [];
    if (entryScope === 'PROJECT' && !showAllTeamsForProject && assigned.length > 0) {
      return snapshot.profiles.filter((p) => p.team_id && assigned.includes(p.team_id));
    }
    return snapshot.profiles;
  }, [snapshot.profiles, teamId, selectedProjectObj, entryScope, showAllTeamsForProject]);

  const pettyCashBalances = useMemo(
    () =>
      computePettyCashBalances(
        snapshot.profiles,
        snapshot.pettyCashAdvances,
        snapshot.ledgerEntries
      ),
    [snapshot.profiles, snapshot.pettyCashAdvances, snapshot.ledgerEntries]
  );

  const selectedPersonWallet = useMemo(
    () => pettyCashBalances.find((b) => b.personId === (personId || snapshot.currentUser.id)),
    [pettyCashBalances, personId, snapshot.currentUser.id]
  );

  const filteredEntries = useMemo(() => {
    const list = snapshot.ledgerEntries.filter((entry) => {
      if (pendingArchiveIds.includes(entry.id)) return false;
      if (typeFilter !== 'ALL' && entry.type !== typeFilter) return false;
      if (teamFilter !== 'ALL' && entry.team_id !== teamFilter) return false;
      if (
        personFilter !== 'ALL' &&
        entry.person_id !== personFilter &&
        entry.created_by !== personFilter
      ) {
        return false;
      }
      if (approvalFilter !== 'ALL' && entry.approval_status !== approvalFilter) return false;
      if (dateFrom && entry.entry_date < dateFrom) return false;
      if (dateTo && entry.entry_date > dateTo) return false;
      if (receiptFilter !== 'ALL') {
        const hasAtt = snapshot.attachments.some((a) => a.ledger_entry_id === entry.id);
        if (receiptFilter === 'WITH_RECEIPT' && !hasAtt) return false;
        if (receiptFilter === 'NO_RECEIPT' && hasAtt) return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        const personName = snapshot.profiles.find((p) => p.id === entry.person_id)?.full_name || '';
        const creatorName = snapshot.profiles.find((p) => p.id === entry.created_by)?.full_name || '';
        const teamName = snapshot.teams.find((t) => t.id === entry.team_id)?.name || '';
        const clientObj = snapshot.clients.find((c) => c.id === entry.client_id);
        const projName = snapshot.projects.find((p) => p.id === entry.project_id)?.name || '';
        const hay = `${entry.title} ${entry.description || ''} ${personName} ${creatorName} ${teamName} ${clientObj?.company_name || ''} ${clientObj?.name || ''} ${projName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'oldest') return a.entry_date.localeCompare(b.entry_date);
      if (sortBy === 'name_asc') return a.title.localeCompare(b.title);
      if (sortBy === 'name_desc') return b.title.localeCompare(a.title);
      if (sortBy === 'amount_desc') return Number(b.amount) - Number(a.amount);
      if (sortBy === 'amount_asc') return Number(a.amount) - Number(b.amount);
      return b.entry_date.localeCompare(a.entry_date);
    });
  }, [
    snapshot.ledgerEntries,
    snapshot.attachments,
    snapshot.profiles,
    snapshot.teams,
    snapshot.clients,
    snapshot.projects,
    pendingArchiveIds,
    typeFilter,
    teamFilter,
    personFilter,
    approvalFilter,
    dateFrom,
    dateTo,
    receiptFilter,
    sortBy,
    search,
  ]);

  const paginatedEntries = useMemo(
    () => filteredEntries.slice(0, visibleLimit),
    [filteredEntries, visibleLimit]
  );

  const totals = useMemo(() => {
    let credits = 0;
    let debits = 0;
    let pendingApprovals = 0;
    for (const e of snapshot.ledgerEntries) {
      if (e.approval_status === 'REJECTED') continue;
      if (e.type === 'CREDIT' && e.payment_status === 'PAID') credits += Number(e.amount);
      if (e.type === 'DEBIT') debits += Number(e.amount);
      if (e.approval_status === 'SUBMITTED') pendingApprovals += 1;
    }
    return { credits, debits, net: credits - debits, pendingApprovals };
  }, [snapshot.ledgerEntries]);

  const isFormDirty = isModalOpen && (title.trim().length > 0 || amount.trim().length > 0);
  useUnsavedGuard(isFormDirty);

  useEffect(() => {
    if (!isModalOpen || editingEntry) return;
    if (!title && !amount && !description) return;
    saveDraft('ledger_new', {
      entryType,
      title,
      amount,
      categoryId,
      description,
      isOverhead,
    });
  }, [isModalOpen, editingEntry, entryType, title, amount, categoryId, description, isOverhead]);

  function openModal(defaultType: EntryType) {
    setEditingEntry(null);
    const draft = loadDraft<{
      entryType: EntryType;
      title: string;
      amount: string;
      categoryId: string;
      description: string;
      isOverhead: boolean;
    }>('ledger_new');

    if (draft && (draft.title || draft.amount)) {
      setEntryType(draft.entryType || defaultType);
      setTitle(draft.title || '');
      setAmount(draft.amount || '');
      setCategoryId(
        draft.categoryId ||
          snapshot.categories.find((c) => c.type === defaultType && c.is_active)?.id ||
          ''
      );
      setDescription(draft.description || '');
      setIsOverhead(Boolean(draft.isOverhead));
      toast.info('Restored unsaved draft');
    } else {
      setEntryType(defaultType);
      const firstCat = snapshot.categories.find((c) => c.type === defaultType && c.is_active);
      setCategoryId(firstCat?.id || '');
      setTitle('');
      setAmount('');
      setDescription('');
    }
    setAccountName(bankAccounts[0] || 'Company Bank');
    setEntryScope(isOverhead ? 'OFFICE' : 'PROJECT');
    setShowAllTeamsForProject(false);
    setShowExtraDetails(false);
    setCustomData({});
    setSelectedFile(null);
    setErrorMsg('');
    setIsModalOpen(true);
  }

  function openEditModal(entry: LedgerEntry) {
    setEditingEntry(entry);
    setEntryType(entry.type);
    setTitle(entry.title);
    setAmount(String(entry.amount));
    setEntryDate(entry.entry_date);
    setCategoryId(entry.category_id || '');
    setPaymentMode(entry.payment_mode);
    setAccountName(entry.account_name);
    setPaymentStatus(entry.payment_status);
    setEntryScope(
      entry.is_overhead
        ? 'OFFICE'
        : entry.project_id || entry.client_id
        ? 'PROJECT'
        : 'TEAM'
    );
    setShowAllTeamsForProject(true);
    setShowExtraDetails(true);
    setDescription(entry.description || '');
    setErrorMsg('');
    setIsModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg('');

    try {
      if (editingEntry) {
        const res = await fetch('/api/ledger', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: editingEntry.id,
            title,
            amount: Number(amount),
            entry_date: entryDate,
            payment_mode: paymentMode,
            payment_status: paymentStatus,
            description,
          }),
        });
        if (!res.ok) throw new Error((await res.json()).error || 'Failed to update entry');
        mutateWorkspace((prev) => ({
          ...prev,
          ledgerEntries: prev.ledgerEntries.map((item) =>
            item.id === editingEntry.id
              ? {
                  ...item,
                  title: title.trim(),
                  amount: Number(amount),
                  entry_date: entryDate,
                  payment_mode: paymentMode,
                  payment_status: paymentStatus,
                  description: description.trim(),
                }
              : item
          ),
        }));
        toast.success('Entry updated');
        setIsModalOpen(false);
        return;
      }

      const res = await fetch('/api/ledger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: entryType,
          title,
          amount: Number(amount),
          entry_date: entryDate,
          category_id: categoryId || null,
          payment_mode: paymentMode,
          account_name: accountName,
          is_overhead: isOverhead,
          client_id: isOverhead ? null : clientId || null,
          project_id: isOverhead ? null : projectId || null,
          team_id: teamId || null,
          person_id: personId || null,
          payment_status: paymentStatus,
          description,
          custom_data: customData,
        }),
      });

      const created = await res.json();
      if (!res.ok) {
        throw new Error(created.error || 'Failed to save entry');
      }

      let uploadedAttachment = null;
      if (selectedFile) {
        const fd = new FormData();
        fd.append('file', selectedFile);
        fd.append('ledgerEntryId', created.id);
        if (projectId && !isOverhead) fd.append('projectId', projectId);
        fd.append('folderHint', isOverhead ? 'overhead' : projectId || 'general');

        const upRes = await fetch('/api/upload', { method: 'POST', body: fd });
        if (!upRes.ok) {
          const upErr = await upRes.json();
          throw new Error(upErr.error || 'Entry saved, but receipt upload failed');
        }
        uploadedAttachment = await upRes.json();
      }

      clearDraft('ledger_new');
      mutateWorkspace((prev) => ({
        ...prev,
        ledgerEntries: [created, ...prev.ledgerEntries],
        attachments: uploadedAttachment
          ? [uploadedAttachment, ...prev.attachments]
          : prev.attachments,
      }));
      toast.success(`${entryType === 'CREDIT' ? 'Credit' : 'Debit'} entry saved`);
      setIsModalOpen(false);
    } catch (err) {
      const m = err instanceof Error ? err.message : 'Something went wrong';
      setErrorMsg(m);
      toast.error(m);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleApproval(entryId: string, status: 'APPROVED' | 'REJECTED') {
    const res = await fetch('/api/ledger', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entryId, approval_status: status }),
    });
    if (!res.ok) {
      toast.error('Failed to update approval');
      return;
    }
    mutateWorkspace((prev) => ({
      ...prev,
      ledgerEntries: prev.ledgerEntries.map((item) =>
        item.id === entryId ? { ...item, approval_status: status } : item
      ),
    }));
    toast.success(`Entry ${status.toLowerCase()}`);
  }

  function handleArchive(entryId: string) {
    setPendingArchiveIds((prev) => [...prev, entryId]);
    undoable(
      'Ledger entry will be archived',
      async () => {
        const res = await fetch(`/api/ledger?id=${encodeURIComponent(entryId)}`, {
          method: 'DELETE',
        });
        if (!res.ok) {
          setPendingArchiveIds((prev) => prev.filter((id) => id !== entryId));
          toast.error('Could not archive entry');
          return;
        }
        toast.success('Entry archived');
        await refreshWorkspace();
      },
      6000,
      () => setPendingArchiveIds((prev) => prev.filter((id) => id !== entryId))
    );
  }

  function renderCustomFieldInput(field: CustomFieldDefinition) {
    const val = customData[field.field_key];
    const updateVal = (next: unknown) =>
      setCustomData((prev) => ({ ...prev, [field.field_key]: next }));

    if (field.field_type === 'SELECT') {
      return (
        <select
          required={field.is_required}
          value={String(val || '')}
          onChange={(e) => updateVal(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
        >
          <option value="">Select {field.label}...</option>
          {field.options.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      );
    }

    if (field.field_type === 'CHECKBOX') {
      return (
        <label className="inline-flex items-center gap-2 text-sm text-slate-700 pt-1">
          <input
            type="checkbox"
            checked={Boolean(val)}
            onChange={(e) => updateVal(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300"
          />
          <span>Yes</span>
        </label>
      );
    }

    const inputType =
      field.field_type === 'NUMBER' || field.field_type === 'CURRENCY'
        ? 'number'
        : field.field_type === 'DATE'
        ? 'date'
        : 'text';

    return (
      <input
        type={inputType}
        step={field.field_type === 'CURRENCY' || field.field_type === 'NUMBER' ? 'any' : undefined}
        required={field.is_required}
        placeholder={field.placeholder || ''}
        value={val === undefined || val === null ? '' : String(val)}
        onChange={(e) =>
          updateVal(
            inputType === 'number' && e.target.value !== ''
              ? Number(e.target.value)
              : e.target.value
          )
        }
        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">
            Credit / Debit Ledger
          </h2>
          <p className="text-sm text-slate-500">
            Track client payments, team expenses, petrol, food, meetings & local receipts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => openModal('CREDIT')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Add Credit
          </button>
          <button
            type="button"
            onClick={() => openModal('DEBIT')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Add Debit
          </button>
        </div>
      </div>

      {/* KPI Cards: Owner/Manager vs Clean Staff Portal */}
      {!canApprove ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl bg-white p-4 border border-slate-200 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>My Wallet Balance</span>
              <ArrowDownLeft className="h-4 w-4 text-blue-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-blue-700">
              {formatMoney(selectedPersonWallet?.remainingBalance || 0, currency)}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              Use &ldquo;Employee Petty Cash Wallet&rdquo; when logging an expense
            </p>
          </div>

          <div className="rounded-xl bg-white p-4 border border-slate-200 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>My Pending Requests</span>
              <Clock className="h-4 w-4 text-amber-500" />
            </div>
            <p className="mt-2 text-2xl font-bold text-amber-600">
              {
                snapshot.ledgerEntries.filter(
                  (e) => e.approval_status === 'SUBMITTED' && (e.created_by === snapshot.currentUser.id || e.person_id === snapshot.currentUser.id)
                ).length
              }
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              Awaiting Manager/Admin approval
            </p>
          </div>

          <div className="rounded-xl bg-white p-4 border border-slate-200 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>My Reminders</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {snapshot.reminders.filter((r) => r.status !== 'DONE').length}
            </p>
            <a
              href="/reminders"
              className="text-[11px] font-semibold text-blue-600 hover:underline mt-1"
            >
              View Reminders →
            </a>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl bg-white p-4 border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Total Credits (In)</span>
              <ArrowDownLeft className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-emerald-700">
              {formatMoney(totals.credits, currency)}
            </p>
          </div>

          <div className="rounded-xl bg-white p-4 border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Total Debits (Out)</span>
              <ArrowUpRight className="h-4 w-4 text-rose-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-rose-700">
              {formatMoney(totals.debits, currency)}
            </p>
          </div>

          <div className="rounded-xl bg-white p-4 border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Net Profit / Loss</span>
              <FileText className="h-4 w-4 text-slate-500" />
            </div>
            <p
              className={`mt-2 text-2xl font-bold ${
                totals.net >= 0 ? 'text-slate-900' : 'text-rose-700'
              }`}
            >
              {formatMoney(totals.net, currency)}
            </p>
          </div>

          <div className="rounded-xl bg-white p-4 border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Pending Staff Approvals</span>
              <Clock className="h-4 w-4 text-amber-500" />
            </div>
            <p className="mt-2 text-2xl font-bold text-amber-600">
              {totals.pendingApprovals}
            </p>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="rounded-xl bg-white p-4 border border-slate-200 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, person, store, project..."
            className="w-full rounded-lg border border-slate-300 pl-9 pr-8 py-2 text-sm"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded text-slate-400 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Filter className="h-4 w-4 text-slate-400 hidden sm:block" />
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'ALL' | EntryType)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            <option value="ALL">All Types</option>
            <option value="CREDIT">Credits Only</option>
            <option value="DEBIT">Debits Only</option>
          </select>

          <select
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            <option value="ALL">All Teams</option>
            {snapshot.teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>

          <select
            value={personFilter}
            onChange={(e) => setPersonFilter(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            <option value="ALL">All People</option>
            {snapshot.profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.full_name}
              </option>
            ))}
          </select>

          <select
            value={approvalFilter}
            onChange={(e) => setApprovalFilter(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            <option value="ALL">All Statuses</option>
            <option value="APPROVED">Approved</option>
            <option value="SUBMITTED">Pending Approval</option>
            <option value="REJECTED">Rejected</option>
          </select>

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            title="From date"
            className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            title="To date"
            className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white"
          />

          <select
            value={receiptFilter}
            onChange={(e) =>
              setReceiptFilter(e.target.value as 'ALL' | 'WITH_RECEIPT' | 'NO_RECEIPT')
            }
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
          >
            <option value="ALL">All Bills</option>
            <option value="WITH_RECEIPT">With Receipt</option>
            <option value="NO_RECEIPT">No Receipt</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) =>
              setSortBy(
                e.target.value as
                  | 'newest'
                  | 'oldest'
                  | 'name_asc'
                  | 'name_desc'
                  | 'amount_desc'
                  | 'amount_asc'
              )
            }
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white font-medium"
          >
            <option value="newest">Sort: Newest First</option>
            <option value="oldest">Sort: Oldest First</option>
            <option value="name_asc">Sort: Name (A → Z)</option>
            <option value="name_desc">Sort: Name (Z → A)</option>
            <option value="amount_desc">Sort: Amount (High → Low)</option>
            <option value="amount_asc">Sort: Amount (Low → High)</option>
          </select>
        </div>
      </div>

      {/* Ledger Table */}
      <div className="rounded-xl bg-white border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-4">Date & Entry</th>
                <th className="py-3 px-4">Category / Team</th>
                <th className="py-3 px-4">Project / Overhead</th>
                <th className="py-3 px-4">Custom Data & Bills</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {paginatedEntries.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    No ledger entries match your filters.
                  </td>
                </tr>
              ) : (
                paginatedEntries.map((entry: LedgerEntry) => {
                  const category = snapshot.categories.find((c) => c.id === entry.category_id);
                  const team = snapshot.teams.find((t) => t.id === entry.team_id);
                  const person = snapshot.profiles.find((p) => p.id === entry.person_id);
                  const creator = snapshot.profiles.find((p) => p.id === entry.created_by);
                  const project = snapshot.projects.find((p) => p.id === entry.project_id);
                  const client = snapshot.clients.find((c) => c.id === entry.client_id);
                  const attachments = snapshot.attachments.filter(
                    (a) => a.ledger_entry_id === entry.id
                  );
                  const customEntries = Object.entries(entry.custom_data || {}).filter(
                    ([, v]) => v !== '' && v !== null && v !== undefined
                  );

                  return (
                    <tr key={entry.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4 align-top">
                        <div className="flex items-start gap-2.5">
                          <span
                            className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                              entry.type === 'CREDIT'
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            {entry.type === 'CREDIT' ? (
                              <ArrowDownLeft className="h-3.5 w-3.5" />
                            ) : (
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            )}
                          </span>
                          <div>
                            <p className="font-semibold text-slate-900">{entry.title}</p>
                            <p className="text-xs text-slate-500">
                              {entry.entry_date} • {entry.payment_mode} ({entry.account_name})
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              {person ? `Person: ${person.full_name}` : ''}
                              {person && creator ? ' • ' : ''}
                              {creator ? `Entered by: ${creator.full_name}` : ''}
                            </p>
                            {entry.description && (
                              <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                                {entry.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top">
                        <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                          {category?.name || 'Uncategorized'}
                        </span>
                        {team && (
                          <p className="text-xs text-slate-500 mt-1">{team.name}</p>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-top">
                        {entry.is_overhead ? (
                          <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                            Office Overhead
                          </span>
                        ) : project ? (
                          <div>
                            <p className="text-xs font-semibold text-slate-800">
                              {project.name}
                            </p>
                            {client && (
                              <p className="text-xs text-slate-500">{client.name}</p>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-top space-y-1">
                        {customEntries.map(([k, v]) => (
                          <div key={k} className="text-xs text-slate-600">
                            <span className="font-medium text-slate-700">
                              {k.replace(/_/g, ' ')}:
                            </span>{' '}
                            {String(v)}
                          </div>
                        ))}
                        {attachments.map((att) => (
                          <a
                            key={att.id}
                            href={`/api/files/${att.id}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700 hover:bg-blue-100"
                          >
                            <Paperclip className="h-3 w-3" />
                            {att.original_name} ({formatFileSize(att.size_bytes)})
                          </a>
                        ))}
                        {customEntries.length === 0 && attachments.length === 0 && (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                        <span
                          className={`font-bold ${
                            entry.type === 'CREDIT' ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {entry.type === 'CREDIT' ? '+' : '-'}
                          {formatMoney(entry.amount, currency)}
                        </span>
                        <p className="text-[11px] text-slate-400">{entry.payment_status}</p>
                      </td>

                      <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            entry.approval_status === 'APPROVED'
                              ? 'bg-emerald-50 text-emerald-700'
                              : entry.approval_status === 'REJECTED'
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {entry.approval_status}
                        </span>
                        {canApprove && entry.approval_status === 'SUBMITTED' && (
                          <div className="mt-1.5 flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => handleApproval(entry.id, 'APPROVED')}
                              className="p-1 text-emerald-600 hover:bg-emerald-50 rounded"
                              title="Approve"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleApproval(entry.id, 'REJECTED')}
                              className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                              title="Reject"
                            >
                              <XCircle className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                        {canApprove && (
                          <div className="mt-1 flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => openEditModal(entry)}
                              className="p-1 text-slate-400 hover:text-slate-700 rounded"
                              title="Edit entry"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            {snapshot.currentUser.role === 'ADMIN' && (
                              <button
                                type="button"
                                onClick={() => handleArchive(entry.id)}
                                className="p-1 text-slate-400 hover:text-rose-600 rounded"
                                title="Archive entry"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {filteredEntries.length > paginatedEntries.length && (
          <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>
              Showing {paginatedEntries.length} of {filteredEntries.length} entries
            </span>
            <button
              type="button"
              onClick={() => setVisibleLimit((v) => v + 20)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
            >
              Show 20 More
            </button>
          </div>
        )}
      </div>

      {/* Add Credit / Debit Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ledger-modal-title"
        >
          <div className="w-full max-w-2xl rounded-2xl bg-white shadow-xl border border-slate-200 overflow-hidden my-8">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h3 id="ledger-modal-title" className="text-lg font-bold text-slate-900">
                {editingEntry
                  ? `Edit ${entryType === 'CREDIT' ? 'Credit' : 'Debit'} Entry`
                  : `New ${entryType === 'CREDIT' ? 'Credit (Money In)' : 'Debit (Money Out)'} Entry`}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              {errorMsg && (
                <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-sm text-rose-700">
                  {errorMsg}
                </div>
              )}

              {/* Credit / Debit Toggle */}
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setEntryType('CREDIT');
                    const first = snapshot.categories.find((c) => c.type === 'CREDIT');
                    setCategoryId(first?.id || '');
                  }}
                  className={`py-2 rounded-md text-sm font-semibold transition-colors ${
                    entryType === 'CREDIT'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  CREDIT (Money In)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEntryType('DEBIT');
                    const first = snapshot.categories.find((c) => c.type === 'DEBIT');
                    setCategoryId(first?.id || '');
                  }}
                  className={`py-2 rounded-md text-sm font-semibold transition-colors ${
                    entryType === 'DEBIT'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  DEBIT (Money Out)
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {entryType === 'DEBIT'
                      ? 'Name (Whom money was given to / Purpose) *'
                      : 'Name (Who paid / Received from) *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={
                      entryType === 'DEBIT'
                        ? 'e.g. Rohan (Petrol for Shoot) / Office Rent'
                        : 'e.g. UrbanCraft Store / Chiragbhai Advance'
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Amount ({currency}) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder={`Enter amount (${currency})`}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={entryDate}
                    onChange={(e) => setEntryDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="">Select Category...</option>
                    {availableCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Paid From / Received Into (Bank / Wallet)
                  </label>
                  <select
                    value={accountName}
                    onChange={(e) => setAccountName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    {canApprove &&
                      bankAccounts.map((bank) => (
                        <option key={bank} value={bank}>
                          {bank}
                        </option>
                      ))}
                    <option value="Petty Cash Wallet">Employee Petty Cash Wallet</option>
                    <option value="Cash Counter">Cash Counter</option>
                  </select>
                  {accountName.toLowerCase().includes('petty') && selectedPersonWallet && (
                    <p className="mt-1 text-[11px] font-medium text-blue-700">
                      Wallet balance ({selectedPersonWallet.fullName}):{' '}
                      {formatMoney(selectedPersonWallet.remainingBalance, currency)}
                    </p>
                  )}
                </div>
              </div>

              {/* Smart 3-Way "What is this for?" Toggle */}
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    What is this for?
                  </span>
                  <div className="inline-flex rounded-lg bg-white border border-slate-200 p-0.5 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => {
                        setEntryScope('OFFICE');
                        setIsOverhead(true);
                        setClientId('');
                        setProjectId('');
                        setTeamId('');
                        setPersonId('');
                      }}
                      className={`px-2.5 py-1 rounded-md transition-colors ${
                        entryScope === 'OFFICE' ? 'bg-slate-900 text-white' : 'text-slate-600'
                      }`}
                    >
                      Office / General
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEntryScope('PROJECT');
                        setIsOverhead(false);
                      }}
                      className={`px-2.5 py-1 rounded-md transition-colors ${
                        entryScope === 'PROJECT' ? 'bg-slate-900 text-white' : 'text-slate-600'
                      }`}
                    >
                      Client Project
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEntryScope('TEAM');
                        setIsOverhead(false);
                        setClientId('');
                        setProjectId('');
                      }}
                      className={`px-2.5 py-1 rounded-md transition-colors ${
                        entryScope === 'TEAM' ? 'bg-slate-900 text-white' : 'text-slate-600'
                      }`}
                    >
                      Team / Staff
                    </button>
                  </div>
                </div>

                {entryScope === 'PROJECT' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Client / Store
                      </label>
                      <select
                        value={clientId}
                        onChange={(e) => {
                          setClientId(e.target.value);
                          setProjectId('');
                        }}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                      >
                        <option value="">Select Store / Client...</option>
                        {snapshot.clients.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.company_name ? `${c.company_name} (${c.name})` : c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Project
                      </label>
                      <select
                        value={projectId}
                        onChange={(e) => {
                          setProjectId(e.target.value);
                          setTeamId('');
                        }}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                      >
                        <option value="">Select Project...</option>
                        {filteredProjects.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {entryScope !== 'OFFICE' && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="block text-xs font-semibold text-slate-700">
                            Team / Department
                          </label>
                          {entryScope === 'PROJECT' &&
                            (selectedProjectObj?.team_ids?.length || 0) > 0 && (
                              <button
                                type="button"
                                onClick={() => setShowAllTeamsForProject((v) => !v)}
                                className="text-[11px] font-medium text-blue-600 hover:underline"
                              >
                                {showAllTeamsForProject ? 'Project teams only' : '+ Show all teams'}
                              </button>
                            )}
                        </div>
                        <select
                          value={teamId}
                          onChange={(e) => {
                            setTeamId(e.target.value);
                            setPersonId('');
                          }}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                        >
                          <option value="">Select Team...</option>
                          {projectAssignedTeams.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Team Member
                        </label>
                        <select
                          value={personId}
                          onChange={(e) => setPersonId(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                        >
                          <option value="">Select Person...</option>
                          {filteredPeopleForEntry.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.full_name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Dynamic Custom Fields */}
              {activeCustomFields.length > 0 && (
                <div className="rounded-xl bg-blue-50/50 border border-blue-200 p-4 space-y-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-blue-800">
                    Custom Fields
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {activeCustomFields.map((field) => (
                      <div key={field.id}>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {field.label}
                          {field.is_required ? ' *' : ''}
                        </label>
                        {renderCustomFieldInput(field)}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Collapsible Extra Details: Payment Mode, Status, Notes & Receipt */}
              <div className="rounded-xl border border-slate-200 bg-white">
                <button
                  type="button"
                  onClick={() => setShowExtraDetails((v) => !v)}
                  className="w-full flex items-center justify-between px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-xl"
                >
                  <span>
                    {showExtraDetails
                      ? 'Hide Optional Details (Mode, Status, Notes & Receipt)'
                      : '+ Optional Details: Payment Mode, Status, Notes & Receipt'}
                  </span>
                  <span className="text-slate-400">{showExtraDetails ? '▲' : '▼'}</span>
                </button>
                {showExtraDetails && (
                  <div className="p-4 pt-2 border-t border-slate-100 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Payment Mode
                        </label>
                        <select
                          value={paymentMode}
                          onChange={(e) => setPaymentMode(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                        >
                          <option value="UPI">UPI</option>
                          <option value="Bank Transfer">Bank Transfer</option>
                          <option value="Cash">Cash</option>
                          <option value="Card">Card</option>
                          <option value="Cheque">Cheque</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Payment Status
                        </label>
                        <select
                          value={paymentStatus}
                          onChange={(e) =>
                            setPaymentStatus(e.target.value as 'PAID' | 'PENDING' | 'PARTIAL')
                          }
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                        >
                          <option value="PAID">Paid</option>
                          <option value="PENDING">Pending</option>
                          <option value="PARTIAL">Partial</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Notes / Description
                      </label>
                      <textarea
                        rows={2}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Optional details, invoice reference, or shoot notes..."
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Attach Receipt / Bill (Saved Locally to ./uploads)
                      </label>
                      <label className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 px-4 py-3 text-sm text-slate-600 hover:bg-slate-50 cursor-pointer">
                        <Upload className="h-4 w-4 text-slate-400" />
                        <span>
                          {selectedFile
                            ? `${selectedFile.name} (${formatFileSize(selectedFile.size)})`
                            : 'Choose image or PDF receipt (max 15 MB)'}
                        </span>
                        <input
                          type="file"
                          accept="image/*,.pdf,.csv"
                          className="hidden"
                          onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>

              {!canApprove && !editingEntry && (
                <div className="rounded-lg bg-blue-50 border border-blue-200 px-3 py-2 text-xs font-medium text-blue-800">
                  As Staff, this entry will be sent to your Manager/Admin as an approval request.
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {submitting
                    ? 'Saving...'
                    : editingEntry
                    ? 'Save Changes'
                    : canApprove
                    ? 'Save Entry'
                    : 'Submit for Approval'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
