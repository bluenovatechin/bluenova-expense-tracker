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
import type { UserRole, WorkspaceSnapshot } from '@/types/domain';

interface WorkspaceContextValue {
  snapshot: WorkspaceSnapshot;
  actualRole: UserRole;
  previewRole: UserRole | null;
  setPreviewRole: (role: UserRole | null) => void;
  refreshWorkspace: () => Promise<void>;
  mutateWorkspace: (updater: (prev: WorkspaceSnapshot) => WorkspaceSnapshot) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);
const CACHE_KEY = 'bn_workspace_cache_v1';
const PREVIEW_ROLE_KEY = 'bn_preview_role_v1';

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot | null>(null);
  const [previewRole, setPreviewRoleState] = useState<UserRole | null>(null);

  const setPreviewRole = useCallback((role: UserRole | null) => {
    setPreviewRoleState(role);
    try {
      if (role) sessionStorage.setItem(PREVIEW_ROLE_KEY, role);
      else sessionStorage.removeItem(PREVIEW_ROLE_KEY);
    } catch {}
  }, []);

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
      const savedPreview = sessionStorage.getItem(PREVIEW_ROLE_KEY);
      if (savedPreview === 'ADMIN' || savedPreview === 'MANAGER' || savedPreview === 'STAFF') {
        setPreviewRoleState(savedPreview);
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

  const actualRole = snapshot.currentUser.role;
  const effectiveRole =
    actualRole === 'ADMIN' && previewRole ? previewRole : actualRole;

  const effectiveSnapshot: WorkspaceSnapshot =
    effectiveRole === actualRole
      ? snapshot
      : {
          ...snapshot,
          currentUser: { ...snapshot.currentUser, role: effectiveRole },
          ledgerEntries:
            effectiveRole === 'STAFF'
              ? snapshot.ledgerEntries.filter(
                  (e) =>
                    e.created_by === snapshot.currentUser.id ||
                    e.person_id === snapshot.currentUser.id
                )
              : snapshot.ledgerEntries,
        };

  return (
    <WorkspaceContext.Provider
      value={{
        snapshot: effectiveSnapshot,
        actualRole,
        previewRole,
        setPreviewRole,
        refreshWorkspace,
        mutateWorkspace,
      }}
    >
      <AppShell
        mode={effectiveSnapshot.mode}
        currentUser={effectiveSnapshot.currentUser}
        storeProfile={effectiveSnapshot.storeProfile}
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

export function useWorkspacePreviewRole() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspacePreviewRole must be used inside WorkspaceProvider');
  }
  return {
    actualRole: ctx.actualRole,
    previewRole: ctx.previewRole,
    setPreviewRole: ctx.setPreviewRole,
  };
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
