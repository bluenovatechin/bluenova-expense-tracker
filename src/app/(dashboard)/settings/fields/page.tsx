'use client';

import { AccessRestricted } from '@/components/AccessRestricted';
import { CustomFieldsManager } from '@/components/CustomFieldsManager';
import { useWorkspace } from '@/components/WorkspaceContext';

export default function CustomFieldsPage() {
  const snapshot = useWorkspace();
  const allowed = ['ADMIN', 'MANAGER'].includes(snapshot.currentUser.role);

  return allowed ? (
    <CustomFieldsManager snapshot={snapshot} />
  ) : (
    <AccessRestricted
      requiredRoles={['ADMIN', 'MANAGER']}
      currentRole={snapshot.currentUser.role}
    />
  );
}
