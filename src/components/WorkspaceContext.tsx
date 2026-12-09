'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { useRouter } from 'next/navigation';
import { BrandLoader } from '@/components/BrandLoader';
import { AppShell } from '@/components/AppShell';
import type { WorkspaceSnapshot } from '@/types/domain';

interface WorkspaceContextValue {
  snapshot: WorkspaceSnapshot;
  refreshWorkspace: () => Promise<void>;
  mutateWorkspace: (updater: (prev: WorkspaceSnapshot) => WorkspaceSnapshot) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);
const CACHE_KEY = 'bn_workspace_cache_v1';

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot | null>(null);

  const mutateWorkspace = useCallback(
    (updater: (prev: WorkspaceSnapshot) => WorkspaceSnapshot) => {
      setSnapshot((prev) => {
        if (!prev) return prev;
        const next = updater(prev);
        try {
          sessionStorage.setItem(CACHE_KEY, JSON.stringify(next));
        } catch {}
        return next;
      });
    },
    []
  );

  const refreshWorkspace = useCallback(async () => {
    try {
      const res = await fetch('/api/workspace', { cache: 'no-store' });
      if (res.status === 401) {
        try {
          sessionStorage.removeItem(CACHE_KEY);
        } catch {}
        router.replace('/login');
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as WorkspaceSnapshot;
      setSnapshot(data);
      try {
        sessionStorage.setItem(CACHE_KEY, JSON.stringify(data));
      } catch {}
    } catch {
      // Keep cached snapshot if offline
    }
  }, [router]);

  useEffect(() => {
    try {
      const cached = sessionStorage.getItem(CACHE_KEY);
      if (cached) {
        setSnapshot(JSON.parse(cached) as WorkspaceSnapshot);
      }
    } catch {}
    void refreshWorkspace();
  }, [refreshWorkspace]);

  if (!snapshot) {
    return (
      <BrandLoader
        label="Loading BlueNova Expense..."
        size="lg"
        fullScreen
      />
    );
  }

  return (
    <WorkspaceContext.Provider value={{ snapshot, refreshWorkspace, mutateWorkspace }}>
      <AppShell
        mode={snapshot.mode}
        currentUser={snapshot.currentUser}
        storeProfile={snapshot.storeProfile}
      >
        {children}
      </AppShell>
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceSnapshot {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used inside WorkspaceProvider');
  }
  return ctx.snapshot;
}

export function useWorkspaceRefresh(): () => Promise<void> {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspaceRefresh must be used inside WorkspaceProvider');
  }
  return ctx.refreshWorkspace;
}

export function useWorkspaceMutate() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspaceMutate must be used inside WorkspaceProvider');
  }
  return ctx.mutateWorkspace;
}
