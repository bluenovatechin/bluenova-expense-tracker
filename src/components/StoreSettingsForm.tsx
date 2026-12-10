'use client';

import React, { useState } from 'react';
import { useWorkspaceMutate } from '@/components/WorkspaceContext';
import { Building2, Check, Plus, Trash2, Upload } from 'lucide-react';
import { toast } from '@/components/ui';
import { useUnsavedGuard } from '@/lib/ux-safety';
import type { WorkspaceSnapshot } from '@/types/domain';

export function StoreSettingsForm({ snapshot }: { snapshot: WorkspaceSnapshot }) {
  const mutateWorkspace = useWorkspaceMutate();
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
  const [bankAccounts, setBankAccounts] = useState<string[]>(
    Array.isArray(s.bank_accounts) && s.bank_accounts.length > 0
      ? s.bank_accounts
      : ['Company Bank']
  );
  const [newBankName, setNewBankName] = useState('');
  const [upiId, setUpiId] = useState(s.upi_id || '');
  const [logoUrl, setLogoUrl] = useState(s.logo_url || '');
  const [signatureUrl, setSignatureUrl] = useState(s.signature_url || '');
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingSig, setUploadingSig] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const isDirty =
    businessName !== (s.business_name || '') ||
    currency !== (s.currency || 'INR') ||
    bankDetails !== (s.bank_details || '') ||
    upiId !== (s.upi_id || '');
  useUnsavedGuard(isDirty);

  async function handleLogoUpload(file: File | null) {
    if (!file) return;
    setUploadingLogo(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folderHint', 'store-logo');
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Logo upload failed');
      setLogoUrl(`/api/files/${data.id}`);
      toast.success('Logo uploaded — click Save Store Profile to apply');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Logo upload failed');
    } finally {
      setUploadingLogo(false);
    }
  }

  async function handleSignatureUpload(file: File | null) {
    if (!file) return;
    setUploadingSig(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folderHint', 'store-signature');
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Signature upload failed');
      setSignatureUrl(`/api/files/${data.id}`);
      toast.success('Digital signature uploaded — click Save Store Profile to apply');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Signature upload failed');
    } finally {
      setUploadingSig(false);
    }
  }

  function addBankAccount() {
    const trimmed = newBankName.trim();
    if (!trimmed || bankAccounts.includes(trimmed)) return;
    setBankAccounts((prev) => [...prev, trimmed]);
    setNewBankName('');
  }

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
          bank_accounts: bankAccounts,
          upi_id: upiId,
          logo_url: logoUrl,
          signature_url: signatureUrl,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to update store profile');
      }
      const updated = await res.json();
      mutateWorkspace((prev) => ({
        ...prev,
        storeProfile: updated,
      }));
      setSavedMsg('Store profile saved.');
      toast.success('Store profile saved');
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
          <h3 className="font-semibold text-slate-900">Business Identity &amp; Store Logo</h3>
        </div>

        <div className="flex flex-wrap items-center gap-4 pb-2">
          <img
            src={logoUrl || '/logo.png'}
            alt="Store Logo"
            className="h-14 w-14 rounded-xl object-contain border border-slate-200 bg-slate-50 p-1"
          />
          {isAdmin && (
            <div className="space-y-1">
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
                <Upload className="h-3.5 w-3.5" />
                {uploadingLogo ? 'Uploading...' : 'Upload Store Logo'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleLogoUpload(e.target.files?.[0] || null)}
                />
              </label>
              <p className="text-[11px] text-slate-500">
                Shown on printed Client Tax Invoices.
              </p>
            </div>
          )}

          {signatureUrl && (
            <img
              src={signatureUrl}
              alt="Digital Signature"
              className="h-14 w-28 rounded-xl object-contain border border-slate-200 bg-slate-50 p-1"
            />
          )}
          {isAdmin && (
            <div className="space-y-1">
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
                <Upload className="h-3.5 w-3.5" />
                {uploadingSig ? 'Uploading...' : 'Upload Digital Signature'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleSignatureUpload(e.target.files?.[0] || null)}
                />
              </label>
              <p className="text-[11px] text-slate-500">
                Shown above Authorized Signatory on invoices.
              </p>
            </div>
          )}
        </div>

        {/* Live Invoice Header & Signature Preview */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Live Invoice Branding &amp; Signature Preview
          </p>
          <div className="rounded-lg bg-white border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <img
                src={logoUrl || '/logo.png'}
                alt="Preview Logo"
                className="h-11 w-11 rounded-lg object-contain border border-slate-200 p-1"
              />
              <div>
                <p className="text-sm font-bold text-slate-900">
                  {businessName || 'Your Business Name'}
                </p>
                <p className="text-[11px] text-slate-500">
                  {[phone, email].filter(Boolean).join(' • ') || 'Contact details'}
                </p>
                {taxId && (
                  <p className="text-[11px] font-semibold text-slate-700">
                    GSTIN: {taxId}
                  </p>
                )}
              </div>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-semibold text-slate-700">
                For {businessName || 'Your Business'}
              </p>
              {signatureUrl ? (
                <img
                  src={signatureUrl}
                  alt="Signature Preview"
                  className="h-10 w-24 object-contain ml-auto mt-1"
                />
              ) : (
                <p className="text-[10px] text-slate-400 italic mt-3">No signature uploaded</p>
              )}
              <p className="border-t border-slate-300 pt-1 text-[10px] text-slate-500 mt-1">
                Authorized Signatory
              </p>
            </div>
          </div>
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

          <div className="sm:col-span-2 space-y-2">
            <label className="block text-xs font-semibold text-slate-700">
              Bank Accounts (Selectable in Credit / Debit Entries)
            </label>
            <div className="flex flex-wrap gap-2">
              {bankAccounts.map((bank) => (
                <span
                  key={bank}
                  className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 border border-slate-200 px-3 py-1 text-xs font-medium text-slate-800"
                >
                  {bank}
                  {isAdmin && bankAccounts.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setBankAccounts((prev) => prev.filter((b) => b !== bank))
                      }
                      className="text-slate-400 hover:text-rose-600"
                      title="Remove bank"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </span>
              ))}
            </div>
            {isAdmin && (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newBankName}
                  onChange={(e) => setNewBankName(e.target.value)}
                  placeholder="Add bank name (e.g. HDFC Current, ICICI Business)"
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  onClick={addBankAccount}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Bank
                </button>
              </div>
            )}
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Bank Details (for Payment Requests &amp; Invoices)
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
