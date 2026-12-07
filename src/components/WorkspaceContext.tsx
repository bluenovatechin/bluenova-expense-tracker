'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import type { WorkspaceSnapshot } from '@/types/domain';

const WorkspaceContext = createContext<WorkspaceSnapshot | null>(null);

export function WorkspaceProvider({
  initialSnapshot,
  children,
}: {
  initialSnapshot: WorkspaceSnapshot;
  children: React.ReactNode;
}) {
  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot>(initialSnapshot);

  useEffect(() => {
    setSnapshot(initialSnapshot);
  }, [initialSnapshot]);

  return (
    <WorkspaceContext.Provider value={snapshot}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceSnapshot {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used inside WorkspaceProvider');
  }
  return ctx;
}
