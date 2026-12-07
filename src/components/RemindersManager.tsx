'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, CheckCircle2, Clock, Plus, Trash2 } from 'lucide-react';
import type { Reminder, WorkspaceSnapshot } from '@/types/domain';

export function RemindersManager({ snapshot }: { snapshot: WorkspaceSnapshot }) {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [dueAt, setDueAt] = useState(() => new Date().toISOString().slice(0, 16));
  const [projectId, setProjectId] = useState('');
  const [repeatRule, setRepeatRule] = useState('');
  const [filter, setFilter] = useState<'ALL' | 'PENDING' | 'DONE'>('PENDING');
  const [saving, setSaving] = useState(false);

  const visibleReminders = useMemo(() => {
    return snapshot.reminders.filter((r) => {
      if (filter === 'PENDING') return r.status !== 'DONE';
      if (filter === 'DONE') return r.status === 'DONE';
      return true;
    });
  }, [snapshot.reminders, filter]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await fetch('/api/reminders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          due_at: new Date(dueAt).toISOString(),
          entity_scope: projectId ? 'PROJECT' : null,
          entity_id: projectId || null,
          repeat_rule: repeatRule || null,
        }),
      });
      setTitle('');
      setRepeatRule('');
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleStatus(rem: Reminder, status: 'PENDING' | 'DONE' | 'SNOOZED') {
    let nextDue: string | undefined;
    if (status === 'SNOOZED') {
      const d = new Date(rem.due_at);
      d.setDate(d.getDate() + 1);
      nextDue = d.toISOString();
    }
    await fetch('/api/reminders', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: rem.id, status, due_at: nextDue }),
    });
    router.refresh();
  }

  async function handleDelete(id: string) {
    await fetch(`/api/reminders?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    router.refresh();
  }

  const nowMs = Date.now();

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">
            Reminders & Payment Follow-Ups
          </h2>
          <p className="text-sm text-slate-500">
            Never miss a client payment follow-up, monthly retainer invoice, or recurring SaaS/salary bill.
          </p>
        </div>

        <div className="flex rounded-lg bg-white border border-slate-200 p-1 text-xs font-medium">
          {(['PENDING', 'DONE', 'ALL'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-3 py-1.5 rounded-md ${
                filter === tab ? 'bg-slate-900 text-white' : 'text-slate-600'
              }`}
            >
              {tab === 'PENDING' ? 'Active' : tab === 'DONE' ? 'Completed' : 'All'}
            </button>
          ))}
        </div>
      </div>

      {/* Create Reminder */}
      <form
        onSubmit={handleCreate}
        className="rounded-xl bg-white border border-slate-200 p-5 space-y-3"
      >
        <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
          <Plus className="h-4 w-4" /> New Reminder
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Ask UrbanCraft for ₹60,000 balance"
            className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="datetime-local"
            required
            value={dueAt}
            onChange={(e) => setDueAt(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            <option value="">General Reminder</option>
            {snapshot.projects.map((p) => (
              <option key={p.id} value={p.id}>
                Project: {p.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <select
            value={repeatRule}
            onChange={(e) => setRepeatRule(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs bg-white"
          >
            <option value="">One-time</option>
            <option value="MONTHLY">Repeat Monthly</option>
            <option value="WEEKLY">Repeat Weekly</option>
          </select>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Create Reminder'}
          </button>
        </div>
      </form>

      {/* Reminders List */}
      <div className="space-y-2.5">
        {visibleReminders.length === 0 ? (
          <div className="rounded-xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-500">
            No reminders in this view.
          </div>
        ) : (
          visibleReminders.map((rem) => {
            const isOverdue =
              rem.status !== 'DONE' && new Date(rem.due_at).getTime() < nowMs;
            const project = rem.entity_id
              ? snapshot.projects.find((p) => p.id === rem.entity_id)
              : null;

            return (
              <div
                key={rem.id}
                className={`rounded-xl bg-white border p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
                  isOverdue ? 'border-amber-300 bg-amber-50/30' : 'border-slate-200'
                }`}
              >
                <div className="flex items-start gap-3">
                  <Bell
                    className={`h-5 w-5 mt-0.5 shrink-0 ${
                      rem.status === 'DONE'
                        ? 'text-emerald-600'
                        : isOverdue
                        ? 'text-amber-600'
                        : 'text-slate-600'
                    }`}
                  />
                  <div>
                    <p
                      className={`font-semibold text-sm ${
                        rem.status === 'DONE'
                          ? 'line-through text-slate-400'
                          : 'text-slate-900'
                      }`}
                    >
                      {rem.title}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Due: {new Date(rem.due_at).toLocaleString()}
                      {project ? ` • ${project.name}` : ''}
                      {rem.repeat_rule ? ` • ${rem.repeat_rule}` : ''}
                      {isOverdue && (
                        <span className="ml-2 font-semibold text-amber-700">
                          (Due / Overdue)
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  {rem.status !== 'DONE' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleStatus(rem, 'DONE')}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Done
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStatus(rem, 'SNOOZED')}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200"
                      >
                        <Clock className="h-3.5 w-3.5" /> +1 Day
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDelete(rem.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded"
                    title="Delete"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
