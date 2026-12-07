import React from 'react';
import { AppShell } from '@/components/AppShell';
import { WorkspaceProvider } from '@/components/WorkspaceContext';
import { getWorkspaceSnapshot } from '@/lib/data/repository';

export const dynamic = 'force-dynamic';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const snapshot = await getWorkspaceSnapshot();

  return (
    <WorkspaceProvider initialSnapshot={snapshot}>
      <AppShell
        mode={snapshot.mode}
        currentUser={snapshot.currentUser}
        storeProfile={snapshot.storeProfile}
      >
        {children}
      </AppShell>
    </WorkspaceProvider>
  );
}
