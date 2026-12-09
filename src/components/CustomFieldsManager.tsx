'use client';

import React, { useState } from 'react';
import { useWorkspaceMutate } from '@/components/WorkspaceContext';
import { Plus, SlidersHorizontal, Tag, Trash2 } from 'lucide-react';
import { toast } from '@/components/ui';
import type { CustomFieldType, EntryType, WorkspaceSnapshot } from '@/types/domain';

export function CustomFieldsManager({ snapshot }: { snapshot: WorkspaceSnapshot }) {
  const mutateWorkspace = useWorkspaceMutate();
  const canManage = ['ADMIN', 'MANAGER'].includes(snapshot.currentUser.role);
  const isAdmin = snapshot.currentUser.role === 'ADMIN';

  const [catName, setCatName] = useState('');
  const [catType, setCatType] = useState<EntryType>('DEBIT');
  const [savingCat, setSavingCat] = useState(false);

  const [label, setLabel] = useState('');
  const [fieldType, setFieldType] = useState<CustomFieldType>('TEXT');
  const [categoryId, setCategoryId] = useState('');
  const [optionsText, setOptionsText] = useState('');
  const [placeholder, setPlaceholder] = useState('');
  const [isRequired, setIsRequired] = useState(false);
  const [savingField, setSavingField] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  async function handleCreateCategory(e: React.FormEvent) {
    e.preventDefault();
    setSavingCat(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: catName, type: catType }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to add category');
      }
      const created = await res.json();
      setCatName('');
      mutateWorkspace((prev) => ({
        ...prev,
        categories: [...prev.categories, created],
      }));
      toast.success('Category added');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error');
    } finally {
      setSavingCat(false);
    }
  }

  async function handleCreateField(e: React.FormEvent) {
    e.preventDefault();
    setSavingField(true);
    setErrorMsg('');
    try {
      const options =
        fieldType === 'SELECT'
          ? optionsText
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : [];

      const res = await fetch('/api/custom-fields', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entity_scope: 'LEDGER_ENTRY',
          category_id: categoryId || null,
          label,
          field_type: fieldType,
          options,
          is_required: isRequired,
          placeholder,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to add custom field');
      }
      const created = await res.json();
      setLabel('');
      setOptionsText('');
      setPlaceholder('');
      setIsRequired(false);
      mutateWorkspace((prev) => ({
        ...prev,
        customFields: [...prev.customFields, created],
      }));
      toast.success('Custom field added');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error');
    } finally {
      setSavingField(false);
    }
  }

  async function handleDeleteCategory(id: string) {
    const res = await fetch(`/api/categories?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      toast.error('Could not delete category');
      return;
    }
    mutateWorkspace((prev) => ({
      ...prev,
      categories: prev.categories.filter((c) => c.id !== id),
    }));
    toast.success('Category deleted');
  }

  async function handleDeleteField(id: string) {
    const res = await fetch(`/api/custom-fields?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      toast.error('Could not delete custom field');
      return;
    }
    mutateWorkspace((prev) => ({
      ...prev,
      customFields: prev.customFields.filter((f) => f.id !== id),
    }));
    toast.success('Custom field deleted');
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">
          Categories & Custom Data Types
        </h2>
        <p className="text-sm text-slate-500">
          Define your own Credit/Debit categories and custom form fields (e.g. Vehicle Number for Petrol, Platform for Store).
        </p>
      </div>

      {errorMsg && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-2 text-sm text-rose-700">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Categories */}
        <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Tag className="h-4 w-4 text-slate-700" />
            <h3 className="font-semibold text-slate-900">Credit & Debit Categories</h3>
          </div>

          {canManage && (
            <form onSubmit={handleCreateCategory} className="flex flex-wrap gap-2">
              <input
                type="text"
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="New category name..."
                className="flex-1 min-w-[180px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <select
                value={catType}
                onChange={(e) => setCatType(e.target.value as EntryType)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="DEBIT">DEBIT</option>
                <option value="CREDIT">CREDIT</option>
              </select>
              <button
                type="submit"
                disabled={savingCat}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                Add
              </button>
            </form>
          )}

          <div className="flex flex-wrap gap-2 pt-2">
            {snapshot.categories.map((cat) => (
              <span
                key={cat.id}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium border ${
                  cat.type === 'CREDIT'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: cat.color }}
                />
                {cat.name}
                <span className="text-[10px] opacity-70">({cat.type})</span>
                {isAdmin && !cat.is_system && (
                  <button
                    type="button"
                    onClick={() => handleDeleteCategory(cat.id)}
                    className="ml-0.5 text-slate-400 hover:text-rose-600"
                    title="Delete category"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </span>
            ))}
          </div>
        </div>

        {/* Custom Field Builder */}
        <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-slate-700" />
            <h3 className="font-semibold text-slate-900">Define Custom Data Type</h3>
          </div>

          {canManage ? (
            <form onSubmit={handleCreateField} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Field Label *
                  </label>
                  <input
                    type="text"
                    required
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder="e.g. Vehicle Number / Shoot Location"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Data Type *
                  </label>
                  <select
                    value={fieldType}
                    onChange={(e) => setFieldType(e.target.value as CustomFieldType)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="TEXT">Text</option>
                    <option value="NUMBER">Number</option>
                    <option value="CURRENCY">Currency</option>
                    <option value="DATE">Date</option>
                    <option value="SELECT">Dropdown (Select)</option>
                    <option value="CHECKBOX">Checkbox (Yes/No)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Attach to Category
                  </label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="">All Categories (Global)</option>
                    {snapshot.categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.type})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Placeholder
                  </label>
                  <input
                    type="text"
                    value={placeholder}
                    onChange={(e) => setPlaceholder(e.target.value)}
                    placeholder="Optional hint..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {fieldType === 'SELECT' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Dropdown Options (comma-separated)
                  </label>
                  <input
                    type="text"
                    required
                    value={optionsText}
                    onChange={(e) => setOptionsText(e.target.value)}
                    placeholder="Shopify, WooCommerce, Amazon, Custom"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              )}

              <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={isRequired}
                  onChange={(e) => setIsRequired(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300"
                />
                Required field
              </label>

              <div>
                <button
                  type="submit"
                  disabled={savingField}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" />
                  {savingField ? 'Saving...' : 'Add Custom Field'}
                </button>
              </div>
            </form>
          ) : (
            <p className="text-sm text-slate-500">
              Switch to ADMIN or MANAGER role to add custom fields.
            </p>
          )}
        </div>
      </div>

      {/* Active Custom Fields List */}
      <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 font-semibold text-slate-900 text-sm">
          Active Custom Fields ({snapshot.customFields.length})
        </div>
        <div className="divide-y divide-slate-100">
          {snapshot.customFields.map((field) => {
            const cat = snapshot.categories.find((c) => c.id === field.category_id);
            return (
              <div
                key={field.id}
                className="px-5 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-sm"
              >
                <div>
                  <span className="font-semibold text-slate-900">{field.label}</span>
                  <span className="ml-2 text-xs text-slate-400">
                    ({field.field_key})
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="rounded bg-blue-50 text-blue-700 px-2 py-0.5 font-medium">
                    {field.field_type}
                  </span>
                  <span className="rounded bg-slate-100 text-slate-700 px-2 py-0.5">
                    {cat ? cat.name : 'Global'}
                  </span>
                  {field.is_required && (
                    <span className="rounded bg-amber-50 text-amber-700 px-2 py-0.5">
                      Required
                    </span>
                  )}
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleDeleteField(field.id)}
                      className="p-1 text-slate-400 hover:text-rose-600"
                      title="Delete custom field"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
