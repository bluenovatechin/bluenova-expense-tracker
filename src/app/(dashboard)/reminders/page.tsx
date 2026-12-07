'use client';

import { RemindersManager } from '@/components/RemindersManager';
import { useWorkspace } from '@/components/WorkspaceContext';

export default function RemindersPage() {
  const snapshot = useWorkspace();
  return <RemindersManager snapshot={snapshot} />;
}
