import React from 'react';
import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import type { UserRole } from '@/types/domain';

export function AccessRestricted({
  requiredRoles,
  currentRole,
}: {
  requiredRoles: UserRole[];
  currentRole: UserRole;
}) {
  return (
    <div className="max-w-lg mx-auto mt-12 rounded-2xl bg-white border border-slate-200 p-6 text-center space-y-3 shadow-xs">
      <div className="mx-auto h-12 w-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
        <ShieldAlert className="h-6 w-6" />
      </div>
      <h2 className="text-lg font-bold text-slate-900">Access Restricted</h2>
      <p className="text-sm text-slate-500">
        Your current role (<strong>{currentRole}</strong>) does not have permission to view this section. Required role: {requiredRoles.join(' or ')}.
      </p>
      <div className="pt-2">
        <Link
          href="/"
          className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
        >
          Return to Ledger
        </Link>
      </div>
    </div>
  );
}
