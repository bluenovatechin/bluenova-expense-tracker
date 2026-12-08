'use client';

import React, { useState } from 'react';
import { useWorkspaceRefresh } from '@/components/WorkspaceContext';
import { Building2, Check } from 'lucide-react';
import { useUnsavedGuard } from '@/lib/ux-safety';
import type { WorkspaceSnapshot } from '@/types/domain';

export function StoreSettingsForm({ snapshot }: { snapshot: WorkspaceSnapshot }) {
  const refreshWorkspace = useWorkspaceRefresh();
  const isAdmin = snapshot.currentUser.role === 'ADMIN';
  const s = snapshot.storeProfile;

  const [businessName, setBusinessName] = useState(s.business_name || '');
  const [tagline, setTagline] = useState(s.tagline || '');
  const [businessType, setBusinessType] = useState(s.business_type || '');
  const [currency, setCurrency] = useState(s.currency || 'INR');
  const [email, setEmail] = useState(s.email || '');
  const [phone, setPhone] = useState(s.phone || '');
  const [taxId, setTaxId] = useState(s.tax_id || '');
  const [address, setAddress] = useState(s.address || '');
  const [bankDetails, setBankDetails] = useState(s.bank_details || '');
  const [upiId, setUpiId] = useState(s.upi_id || '');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const isDirty =
    businessName !== (s.business_name || '') ||
    currency !== (s.currency || 'INR') ||
    bankDetails !== (s.bank_details || '') ||
    upiId !== (s.upi_id || '');
  useUnsavedGuard(isDirty);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    setErrorMsg('');
    try {
      const res = await fetch('/api/store', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          business_name: businessName,
          tagline,
          business_type: businessType,
          currency,
          email,
          phone,
          tax_id: taxId,
          address,
          bank_details: bankDetails,
          upi_id: upiId,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to update store profile');
      }
      setSavedMsg('Store profile saved.');
      await refreshWorkspace();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Store & Business Profile</h2>
        <p className="text-sm text-slate-500">
          Configure your company/store details, default currency, GST/Tax ID, and payment info used for client follow-ups.
        </p>
      </div>

      {savedMsg && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-2 text-sm text-emerald-700 flex items-center gap-2">
          <Check className="h-4 w-4" />
          {savedMsg}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-2 text-sm text-rose-700">
          {errorMsg}
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="rounded-xl bg-white border border-slate-200 p-6 space-y-4 shadow-xs"
      >
        <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
          <Building2 className="h-4 w-4 text-slate-700" />
          <h3 className="font-semibold text-slate-900">Business Identity</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Business / Store Name *
            </label>
            <input
              type="text"
              required
              disabled={!isAdmin}
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Primary Currency *
            </label>
            <select
              disabled={!isAdmin}
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white disabled:bg-slate-50"
            >
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
              <option value="PKR">PKR (₨)</option>
              <option value="AED">AED (د.إ)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Business Type
            </label>
            <input
              type="text"
              disabled={!isAdmin}
              value={businessType}
              onChange={(e) => setBusinessType(e.target.value)}
              placeholder="Agency / Online Store / Studio"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              GST / Tax ID
            </label>
            <input
              type="text"
              disabled={!isAdmin}
              value={taxId}
              onChange={(e) => setTaxId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Accounts Email
            </label>
            <input
              type="email"
              disabled={!isAdmin}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Phone
            </label>
            <input
              type="text"
              disabled={!isAdmin}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tagline
            </label>
            <input
              type="text"
              disabled={!isAdmin}
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Office / Store Address
            </label>
            <textarea
              rows={2}
              disabled={!isAdmin}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Bank Details (for Payment Requests)
            </label>
            <input
              type="text"
              disabled={!isAdmin}
              value={bankDetails}
              onChange={(e) => setBankDetails(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              UPI ID / Payment Link
            </label>
            <input
              type="text"
              disabled={!isAdmin}
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </div>
        </div>

        {isAdmin ? (
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Store Profile'}
          </button>
        ) : (
          <p className="text-xs text-slate-500">
            Only ADMIN users can modify store settings.
          </p>
        )}
      </form>
    </div>
  );
}
