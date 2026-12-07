'use client';

import { AccessRestricted } from '@/components/AccessRestricted';
import { ClientsProjectsManager } from '@/components/ClientsProjectsManager';
import { useWorkspace } from '@/components/WorkspaceContext';

export default function ClientsPage() {
  const snapshot = useWorkspace();
  const allowed = ['ADMIN', 'MANAGER'].includes(snapshot.currentUser.role);

  return allowed ? (
    <ClientsProjectsManager snapshot={snapshot} />
  ) : (
    <AccessRestricted
      requiredRoles={['ADMIN', 'MANAGER']}
      currentRole={snapshot.currentUser.role}
    />
  );
}
