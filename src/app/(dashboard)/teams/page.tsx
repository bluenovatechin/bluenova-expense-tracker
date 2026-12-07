'use client';

import { TeamsManager } from '@/components/TeamsManager';
import { useWorkspace } from '@/components/WorkspaceContext';

export default function TeamsPage() {
  const snapshot = useWorkspace();
  return <TeamsManager snapshot={snapshot} />;
}
