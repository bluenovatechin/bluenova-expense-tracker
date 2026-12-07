'use client';

import { LedgerWorkspace } from '@/components/LedgerWorkspace';
import { useWorkspace } from '@/components/WorkspaceContext';

export default function HomePage() {
  const snapshot = useWorkspace();
  return <LedgerWorkspace snapshot={snapshot} />;
}
