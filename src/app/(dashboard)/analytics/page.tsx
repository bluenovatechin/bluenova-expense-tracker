'use client';

import { AccessRestricted } from '@/components/AccessRestricted';
import { AnalyticsDashboard } from '@/components/AnalyticsDashboard';
import { useWorkspace } from '@/components/WorkspaceContext';

export default function AnalyticsPage() {
  const snapshot = useWorkspace();
  const allowed = ['ADMIN', 'MANAGER'].includes(snapshot.currentUser.role);

  return allowed ? (
    <AnalyticsDashboard snapshot={snapshot} />
  ) : (
    <AccessRestricted
      requiredRoles={['ADMIN', 'MANAGER']}
      currentRole={snapshot.currentUser.role}
    />
  );
}
