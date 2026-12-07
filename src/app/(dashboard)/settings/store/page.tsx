'use client';

import { AccessRestricted } from '@/components/AccessRestricted';
import { StoreSettingsForm } from '@/components/StoreSettingsForm';
import { useWorkspace } from '@/components/WorkspaceContext';

export default function StoreSettingsPage() {
  const snapshot = useWorkspace();
  const allowed = snapshot.currentUser.role === 'ADMIN';

  return allowed ? (
    <StoreSettingsForm snapshot={snapshot} />
  ) : (
    <AccessRestricted
      requiredRoles={['ADMIN']}
      currentRole={snapshot.currentUser.role}
    />
  );
}
