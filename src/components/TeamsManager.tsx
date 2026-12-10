'use client';

import React, { useMemo, useState } from 'react';
import { useWorkspaceMutate, useWorkspaceRefresh } from '@/components/WorkspaceContext';
import { Eye, EyeOff, FileText, Pencil, Plus, Trash2, Users, UserPlus, Wallet, X } from 'lucide-react';
import { computePettyCashBalances } from '@/lib/analytics';
import { formatMoney } from '@/lib/format';
import { toast } from '@/components/ui';
import type { PayType, Profile, Team, UserRole, WorkspaceSnapshot } from '@/types/domain';

export function TeamsManager({ snapshot }: { snapshot: WorkspaceSnapshot }) {
  const refreshWorkspace = useWorkspaceRefresh();
  const mutateWorkspace = useWorkspaceMutate();
  const currency = snapshot.storeProfile.currency || 'INR';
  const canManageTeams = ['ADMIN', 'MANAGER'].includes(snapshot.currentUser.role);
  const isAdmin = snapshot.currentUser.role === 'ADMIN';

  const [editingTeamId, setEditingTeamId] = useState<string | null>(null);
  const [teamName, setTeamName] = useState('');
  const [teamDesc, setTeamDesc] = useState('');
  const [teamColor, setTeamColor] = useState('#3B82F6');
  const [savingTeam, setSavingTeam] = useState(false);

  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [memberPassword, setMemberPassword] = useState('');
  const [showMemberPass, setShowMemberPass] = useState(false);
  const [role, setRole] = useState<UserRole>('STAFF');
  const [teamId, setTeamId] = useState('');
  const [designation, setDesignation] = useState('');
  const [payType, setPayType] = useState<PayType>('MONTHLY');
  const [baseRate, setBaseRate] = useState('');
  const [salaryDate, setSalaryDate] = useState('');
  const [savingMember, setSavingMember] = useState(false);
  const [advPersonId, setAdvPersonId] = useState(snapshot.profiles[0]?.id || '');
  const [advAmount, setAdvAmount] = useState('');
  const [advNotes, setAdvNotes] = useState('');
  const [savingAdv, setSavingAdv] = useState(false);
  const [statementPerson, setStatementPerson] = useState<Profile | null>(null);
  const [msg, setMsg] = useState('');

  const pettyCashBalances = useMemo(
    () =>
      computePettyCashBalances(
        snapshot.profiles,
        snapshot.pettyCashAdvances,
        snapshot.ledgerEntries
      ),
    [snapshot.profiles, snapshot.pettyCashAdvances, snapshot.ledgerEntries]
  );

  function startEditTeam(t: Team) {
    setEditingTeamId(t.id);
    setTeamName(t.name);
    setTeamDesc(t.description || '');
    setTeamColor(t.color || '#3B82F6');
  }

  function startEditMember(m: Profile) {
    setEditingMemberId(m.id);
    setFullName(m.full_name);
    setEmail(m.email);
    setMemberPassword('');
    setRole(m.role);
    setTeamId(m.team_id || '');
    setDesignation(m.designation || '');
    setPayType(m.pay_type);
    setBaseRate(String(m.base_rate || ''));
    setSalaryDate(m.salary_date || '');
  }

  async function handleAddTeam(e: React.FormEvent) {
    e.preventDefault();
    setSavingTeam(true);
    setMsg('');
    try {
      if (editingTeamId) {
        const res = await fetch('/api/teams', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: editingTeamId,
            name: teamName,
            description: teamDesc,
            color: teamColor,
          }),
        });
        if (!res.ok) throw new Error((await res.json()).error || 'Failed to update team');
        mutateWorkspace((prev) => ({
          ...prev,
          teams: prev.teams.map((t) =>
            t.id === editingTeamId
              ? { ...t, name: teamName.trim(), description: teamDesc.trim(), color: teamColor }
              : t
          ),
        }));
        setEditingTeamId(null);
        setTeamName('');
        setTeamDesc('');
        toast.success('Team updated');
        return;
      }

      const res = await fetch('/api/teams', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: teamName,
          description: teamDesc,
          color: teamColor,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to add team');
      }
      const created = await res.json();
      setTeamName('');
      setTeamDesc('');
      mutateWorkspace((prev) => ({
        ...prev,
        teams: [...prev.teams, created],
      }));
      toast.success('Team created');
    } catch (err) {
      const m = err instanceof Error ? err.message : 'Error';
      setMsg(m);
      toast.error(m);
    } finally {
      setSavingTeam(false);
    }
  }

  async function handleDeleteTeam(id: string) {
    const res = await fetch(`/api/teams?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (!res.ok) {
      toast.error((await res.json()).error || 'Could not delete team');
      return;
    }
    mutateWorkspace((prev) => ({
      ...prev,
      teams: prev.teams.filter((t) => t.id !== id),
    }));
    toast.success('Team deleted');
  }

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    setSavingMember(true);
    setMsg('');
    try {
      if (editingMemberId) {
        const res = await fetch('/api/members', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: editingMemberId,
            email,
            full_name: fullName,
            role,
            team_id: teamId || null,
            designation,
            pay_type: payType,
            base_rate: Number(baseRate) || 0,
            salary_date: salaryDate || undefined,
            password: memberPassword || undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to update member');
        mutateWorkspace((prev) => ({
          ...prev,
          profiles: prev.profiles.map((p) =>
            p.id === editingMemberId
              ? {
                  ...p,
                  full_name: fullName.trim(),
                  role,
                  team_id: teamId || null,
                  designation: designation.trim(),
                  pay_type: payType,
                  base_rate: Number(baseRate) || 0,
                  salary_date: salaryDate || undefined,
                }
              : p
          ),
        }));
        setEditingMemberId(null);
        setFullName('');
        setEmail('');
        setMemberPassword('');
        setDesignation('');
        setBaseRate('');
        setSalaryDate('');
        toast.success(data.authNote || 'Team member updated');
        return;
      }

      const res = await fetch('/api/members', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName,
          email,
          role,
          team_id: teamId || null,
          designation,
          pay_type: payType,
          base_rate: Number(baseRate) || 0,
          salary_date: salaryDate || undefined,
          password: memberPassword || undefined,
        }),
      });
      const created = await res.json();
      if (!res.ok) {
        throw new Error(created.error || 'Failed to add member');
      }
      setFullName('');
      setEmail('');
      setMemberPassword('');
      setDesignation('');
      setBaseRate('');
      setSalaryDate('');
      mutateWorkspace((prev) => ({
        ...prev,
        profiles: [...prev.profiles, created],
      }));
      toast.success(created.authNote || 'Team member added');
    } catch (err) {
      const m = err instanceof Error ? err.message : 'Error';
      setMsg(m);
      toast.error(m);
    } finally {
      setSavingMember(false);
    }
  }

  async function handleDeleteMember(id: string) {
    const res = await fetch(`/api/members?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || 'Could not remove member');
      return;
    }
    mutateWorkspace((prev) => ({
      ...prev,
      profiles: prev.profiles.filter((p) => p.id !== id),
    }));
    toast.success('Member removed');
  }

  async function handleGiveAdvance(e: React.FormEvent) {
    e.preventDefault();
    setSavingAdv(true);
    setMsg('');
    try {
      const res = await fetch('/api/advances', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          person_id: advPersonId,
          amount: Number(advAmount),
          notes: advNotes,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error || 'Failed to record advance');
      setAdvAmount('');
      setAdvNotes('');
      toast.success('Advance recorded');
      await refreshWorkspace();
    } catch (err) {
      const m = err instanceof Error ? err.message : 'Error';
      setMsg(m);
      toast.error(m);
    } finally {
      setSavingAdv(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Teams & People</h2>
        <p className="text-sm text-slate-500">
          Organize office departments (Digital Marketing, Developers, Shooting, Video Editing) and staff pay rates.
        </p>
      </div>

      {msg && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-2 text-sm text-rose-700">
          {msg}
        </div>
      )}

      {/* Teams Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {snapshot.teams.map((team) => {
          const members = snapshot.profiles.filter((p) => p.team_id === team.id);
          const teamSpend = snapshot.ledgerEntries
            .filter((e) => e.team_id === team.id && e.type === 'DEBIT' && e.approval_status !== 'REJECTED')
            .reduce((sum, e) => sum + Number(e.amount), 0);

          return (
            <div
              key={team.id}
              className="rounded-xl bg-white border border-slate-200 p-4 shadow-xs space-y-2"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className="h-3 w-3 rounded-full shrink-0"
                    style={{ backgroundColor: team.color }}
                  />
                  <h3 className="font-semibold text-slate-900">{team.name}</h3>
                </div>
                <span className="text-xs font-medium text-slate-500">
                  {members.length} member{members.length === 1 ? '' : 's'}
                </span>
              </div>
              {team.description && (
                <p className="text-xs text-slate-500">{team.description}</p>
              )}
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-500">Logged Spend</span>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-800">
                    {formatMoney(teamSpend, currency)}
                  </span>
                  {canManageTeams && (
                    <button
                      type="button"
                      onClick={() => startEditTeam(team)}
                      className="p-1 text-slate-400 hover:text-slate-700"
                      title="Edit team"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleDeleteTeam(team.id)}
                      className="p-1 text-slate-400 hover:text-rose-600"
                      title="Delete team"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Team & Add Member Forms */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {canManageTeams && (
          <form
            onSubmit={handleAddTeam}
            className="rounded-xl bg-white border border-slate-200 p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-slate-700" />
                <h3 className="font-semibold text-slate-900">
                  {editingTeamId ? 'Edit Team' : 'Add New Team'}
                </h3>
              </div>
              {editingTeamId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingTeamId(null);
                    setTeamName('');
                    setTeamDesc('');
                  }}
                  className="text-xs text-slate-500 hover:text-slate-800"
                >
                  Cancel
                </button>
              )}
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Team Name *
                </label>
                <input
                  type="text"
                  required
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  placeholder="e.g. Graphic Design / QA"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={teamDesc}
                  onChange={(e) => setTeamDesc(e.target.value)}
                  placeholder="Scope of work"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Color Tag
                </label>
                <input
                  type="color"
                  value={teamColor}
                  onChange={(e) => setTeamColor(e.target.value)}
                  className="h-9 w-16 rounded border border-slate-300 p-1"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={savingTeam}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {savingTeam ? 'Adding...' : 'Create Team'}
            </button>
          </form>
        )}

        {isAdmin && (
          <form
            onSubmit={handleAddMember}
            className="rounded-xl bg-white border border-slate-200 p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-slate-700" />
                <h3 className="font-semibold text-slate-900">
                  {editingMemberId ? 'Edit Team Member' : 'Add Team Member'}
                </h3>
              </div>
              {editingMemberId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingMemberId(null);
                    setFullName('');
                    setEmail('');
                    setMemberPassword('');
                    setDesignation('');
                    setBaseRate('');
                    setSalaryDate('');
                  }}
                  className="text-xs text-slate-500 hover:text-slate-800"
                >
                  Cancel
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Priya Sharma"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="priya@company.com"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Team
                </label>
                <select
                  value={teamId}
                  onChange={(e) => setTeamId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="">Unassigned</option>
                  {snapshot.teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  RBAC Role
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="STAFF">STAFF</option>
                  <option value="MANAGER">MANAGER</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Pay Type
                </label>
                <select
                  value={payType}
                  onChange={(e) => setPayType(e.target.value as PayType)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="MONTHLY">Monthly Salary</option>
                  <option value="HOURLY">Hourly Rate</option>
                  <option value="PER_PROJECT">Per Project / Shoot</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Base Rate ({currency})
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={baseRate}
                  onChange={(e) => setBaseRate(e.target.value)}
                  placeholder={`Enter salary/rate amount (${currency})`}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Salary Date
                </label>
                <input
                  type="date"
                  value={salaryDate}
                  onChange={(e) => setSalaryDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Designation
                </label>
                <input
                  type="text"
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  placeholder="e.g. Performance Marketer / Video Editor"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Login Password (Optional, min 6 chars)
                </label>
                <div className="relative">
                  <input
                    type={showMemberPass ? 'text' : 'password'}
                    minLength={6}
                    value={memberPassword}
                    onChange={(e) => setMemberPassword(e.target.value)}
                    placeholder="Set password so member can sign in at /login"
                    className="w-full rounded-lg border border-slate-300 px-3 pr-9 py-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowMemberPass((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    aria-label={showMemberPass ? 'Hide password' : 'Show password'}
                  >
                    {showMemberPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>
            <button
              type="submit"
              disabled={savingMember}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {savingMember
                ? 'Saving...'
                : editingMemberId
                ? 'Save Member Changes'
                : 'Add Member'}
            </button>
          </form>
        )}
      </div>

      {/* Members Table */}
      <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 font-semibold text-slate-900 text-sm">
          Team Directory ({snapshot.profiles.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                <th className="py-3 px-4">Member</th>
                <th className="py-3 px-4">Team</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4 text-right">Pay Rate</th>
                {isAdmin && <th className="py-3 px-4 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {snapshot.profiles.map((m) => {
                const team = snapshot.teams.find((t) => t.id === m.team_id);
                return (
                  <tr key={m.id}>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => setStatementPerson(m)}
                        className="font-semibold text-slate-900 hover:text-blue-600 text-left inline-flex items-center gap-1.5"
                        title="View person's ledger & project expenses"
                      >
                        {m.full_name}
                        <FileText className="h-3.5 w-3.5 text-slate-400" />
                      </button>
                      <p className="text-xs text-slate-500">
                        {m.designation || 'Team Member'} • {m.email}
                        {m.salary_date ? ` • Salary Date: ${m.salary_date}` : ''}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-slate-700">
                      {team?.name || 'Unassigned'}
                    </td>
                    <td className="py-3 px-4">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                        {m.role}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-medium text-slate-800">
                      {formatMoney(m.base_rate, currency)}{' '}
                      <span className="text-xs text-slate-400">
                        / {m.pay_type.toLowerCase()}
                      </span>
                    </td>
                    {isAdmin && (
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => startEditMember(m)}
                          className="p-1 text-slate-400 hover:text-slate-700"
                          title="Edit member"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        {m.id !== snapshot.currentUser.id && (
                          <button
                            type="button"
                            onClick={() => handleDeleteMember(m.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 ml-1"
                            title="Remove member"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Employee Petty Cash / Advance Wallet */}
      <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Wallet className="h-4 w-4 text-amber-600" />
          <h3 className="font-semibold text-slate-900">
            Employee Petty Cash &amp; Advance Wallet
          </h3>
        </div>

        {canManageTeams && (
          <form onSubmit={handleGiveAdvance} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <select
              value={advPersonId}
              onChange={(e) => setAdvPersonId(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {snapshot.profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name}
                </option>
              ))}
            </select>
            <input
              type="number"
              min="1"
              step="0.01"
              required
              value={advAmount}
              onChange={(e) => setAdvAmount(e.target.value)}
              placeholder={`Enter advance amount (${currency}) *`}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={advNotes}
              onChange={(e) => setAdvNotes(e.target.value)}
              placeholder="Purpose (e.g. Shoot float)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={savingAdv}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {savingAdv ? 'Saving...' : '+ Give Advance'}
            </button>
          </form>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {pettyCashBalances.length === 0 ? (
            <p className="text-xs text-slate-500">No petty cash advances recorded yet.</p>
          ) : (
            pettyCashBalances.map((b) => (
              <div
                key={b.personId}
                className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-1"
              >
                <p className="font-bold text-slate-900 text-sm">{b.fullName}</p>
                <div className="flex justify-between text-slate-600">
                  <span>Given:</span>
                  <span>{formatMoney(b.totalGiven, currency)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Petty Spent:</span>
                  <span>{formatMoney(b.totalSpent, currency)}</span>
                </div>
                <div className="flex justify-between font-bold text-slate-900 pt-1 border-t border-slate-200">
                  <span>Cash in Hand:</span>
                  <span className={b.remainingBalance < 0 ? 'text-rose-700' : 'text-emerald-700'}>
                    {formatMoney(b.remainingBalance, currency)}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Per-Person Ledger & Project Spend Statement Modal */}
      {statementPerson && (() => {
        const personEntries = snapshot.ledgerEntries.filter(
          (e) =>
            e.approval_status !== 'REJECTED' &&
            (e.person_id === statementPerson.id || e.created_by === statementPerson.id)
        );
        const personAllocs = snapshot.salaryAllocations.filter(
          (a) => a.person_id === statementPerson.id
        );
        const totalDebits = personEntries
          .filter((e) => e.type === 'DEBIT')
          .reduce((s, e) => s + Number(e.amount), 0);
        const totalCredits = personEntries
          .filter((e) => e.type === 'CREDIT' && e.payment_status === 'PAID')
          .reduce((s, e) => s + Number(e.amount), 0);
        const totalAllocated = personAllocs.reduce((s, a) => s + Number(a.allocated_amount), 0);
        const wallet = pettyCashBalances.find((b) => b.personId === statementPerson.id);

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
          >
            <div className="w-full max-w-2xl rounded-2xl bg-white shadow-xl border border-slate-200 overflow-hidden my-8">
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {statementPerson.full_name} — Expense &amp; Ledger Statement
                  </h3>
                  <p className="text-xs text-slate-500">
                    {statementPerson.designation || statementPerson.role} • {statementPerson.email}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStatementPerson(null)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                    <p className="text-slate-500">Debits / Spent</p>
                    <p className="font-bold text-rose-700 mt-0.5">
                      {formatMoney(totalDebits, currency)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                    <p className="text-slate-500">Credits Logged</p>
                    <p className="font-bold text-emerald-700 mt-0.5">
                      {formatMoney(totalCredits, currency)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                    <p className="text-slate-500">Project Allocations</p>
                    <p className="font-bold text-indigo-700 mt-0.5">
                      {formatMoney(totalAllocated, currency)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                    <p className="text-slate-500">Wallet Balance</p>
                    <p className="font-bold text-slate-900 mt-0.5">
                      {formatMoney(wallet?.remainingBalance || 0, currency)}
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Ledger Entries ({personEntries.length})
                  </h4>
                  {personEntries.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4 text-center border border-dashed border-slate-200 rounded-lg">
                      No ledger entries recorded for {statementPerson.full_name} yet.
                    </p>
                  ) : (
                    personEntries.map((entry) => {
                      const proj = snapshot.projects.find((p) => p.id === entry.project_id);
                      const creator = snapshot.profiles.find((p) => p.id === entry.created_by);
                      return (
                        <div
                          key={entry.id}
                          className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2 text-xs"
                        >
                          <div>
                            <p className="font-semibold text-slate-800">{entry.title}</p>
                            <p className="text-slate-500">
                              {entry.entry_date} • {entry.account_name}
                              {proj ? ` • ${proj.name}` : ''}
                              {creator ? ` • Logged by ${creator.full_name}` : ''}
                            </p>
                          </div>
                          <span
                            className={`font-bold shrink-0 ${
                              entry.type === 'CREDIT' ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {entry.type === 'CREDIT' ? '+' : '-'}
                            {formatMoney(entry.amount, currency)}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
