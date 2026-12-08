'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  ChevronLeft,
  ChevronRight,
  Database,
  LayoutDashboard,
  Menu,
  Moon,
  SlidersHorizontal,
  Sun,
  Users,
  X,
  ShieldCheck,
  LogIn,
  LogOut,
} from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import type { Profile, StoreProfile, UserRole } from '@/types/domain';

interface AppShellProps {
  mode: 'supabase' | 'local';
  currentUser: Profile;
  storeProfile: StoreProfile;
  children: React.ReactNode;
}

interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  group: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
  mobilePrimary?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  {
    href: '/',
    label: 'Ledger & Overview',
    shortLabel: 'Ledger',
    group: '',
    icon: LayoutDashboard,
    roles: ['ADMIN', 'MANAGER', 'STAFF'],
    mobilePrimary: true,
  },
  {
    href: '/clients',
    label: 'Clients & Projects',
    shortLabel: 'Projects',
    group: 'Operations',
    icon: Briefcase,
    roles: ['ADMIN', 'MANAGER'],
    mobilePrimary: true,
  },
  {
    href: '/analytics',
    label: 'Analytics & P&L',
    shortLabel: 'P&L',
    group: 'Operations',
    icon: BarChart3,
    roles: ['ADMIN', 'MANAGER'],
    mobilePrimary: true,
  },
  {
    href: '/reminders',
    label: 'Reminders',
    shortLabel: 'Alerts',
    group: 'Operations',
    icon: Bell,
    roles: ['ADMIN', 'MANAGER', 'STAFF'],
    mobilePrimary: true,
  },
  {
    href: '/teams',
    label: 'Teams & People',
    shortLabel: 'Teams',
    group: 'System',
    icon: Users,
    roles: ['ADMIN', 'MANAGER', 'STAFF'],
  },
  {
    href: '/settings/fields',
    label: 'Custom Data Types',
    shortLabel: 'Fields',
    group: 'System',
    icon: SlidersHorizontal,
    roles: ['ADMIN', 'MANAGER'],
  },
  {
    href: '/settings/store',
    label: 'Store Profile',
    shortLabel: 'Store',
    group: 'System',
    icon: Building2,
    roles: ['ADMIN'],
  },
];

export function AppShell({
  mode,
  currentUser,
  storeProfile,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [switchingRole, setSwitchingRole] = useState(false);

  useEffect(() => {
    const savedCol = localStorage.getItem('bn_expense_sidebar') === '1';
    setCollapsed(savedCol);
    const savedTheme = localStorage.getItem('bn_expense_theme') === 'dark' ? 'dark' : 'light';
    setTheme(savedTheme);
    document.documentElement.setAttribute('data-theme', savedTheme);
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('bn_expense_sidebar', next ? '1' : '0');
      return next;
    });
  };

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      localStorage.setItem('bn_expense_theme', next);
      document.documentElement.setAttribute('data-theme', next);
      return next;
    });
  };

  const visibleNav = NAV_ITEMS.filter((item) =>
    item.roles.includes(currentUser.role)
  );
  const mobileBottomNav = visibleNav.filter((item) => item.mobilePrimary);

  const groups: { name: string; items: NavItem[] }[] = [];
  for (const item of visibleNav) {
    const existing = groups.find((g) => g.name === item.group);
    if (existing) existing.items.push(item);
    else groups.push({ name: item.group, items: [item] });
  }

  async function handleRoleChange(role: UserRole) {
    setSwitchingRole(true);
    try {
      await fetch('/api/auth/role', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      });
      router.refresh();
    } finally {
      setSwitchingRole(false);
    }
  }

  async function handleSignOut() {
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({ type: 'SIGN_OUT' });
    }
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    router.push('/login');
    router.refresh();
  }

  const todayLabel = new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  });

  return (
    <div
      className="h-screen overflow-hidden flex"
      style={{ backgroundColor: 'var(--bg-app)', color: 'var(--text-main)' }}
    >
      {/* Mobile drawer backdrop */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-black/40 backdrop-blur-[1px]"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar (Desktop sticky + Mobile drawer) */}
      <aside
        className={`print:hidden fixed lg:static inset-y-0 left-0 z-50 flex flex-col justify-between transition-all duration-200 shrink-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } ${collapsed ? 'lg:w-[68px]' : 'lg:w-[232px]'} w-[248px]`}
        style={{
          backgroundColor: 'var(--bg-sidebar)',
          borderRight: '1px solid var(--border-subtle)',
        }}
      >
        <div className="flex flex-col min-h-0 flex-1">
          {/* Sidebar Brand Header */}
          <div
            className={`flex items-center ${
              collapsed ? 'lg:justify-center lg:px-2' : 'justify-between px-4'
            } h-[54px] shrink-0`}
            style={{ borderBottom: '1px solid var(--border-subtle)' }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/logo.png"
                alt="BlueNova Logo"
                className="h-7 w-7 rounded-md object-contain shrink-0"
              />
              {!collapsed && (
                <span
                  className="text-sm font-bold tracking-tight truncate"
                  style={{ color: 'var(--text-heading)' }}
                >
                  BlueNova Expense
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={toggleCollapsed}
              className="hidden lg:inline-flex items-center justify-center p-1.5 rounded-md hover:opacity-80"
              style={{ color: 'var(--text-muted)' }}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="lg:hidden inline-flex items-center justify-center p-1.5 rounded-md"
              style={{ color: 'var(--text-muted)' }}
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Scrollable Nav */}
          <nav
            className="flex-1 min-h-0 overflow-y-auto px-2.5 py-3 space-y-3"
            style={{ scrollbarWidth: 'thin' }}
            aria-label="Main navigation"
          >
            {groups.map((g) => (
              <div key={g.name || 'main'} className="space-y-0.5">
                {g.name && !collapsed && (
                  <div className="eyebrow px-2.5 pb-1 pt-1">{g.name}</div>
                )}
                {g.name && collapsed && (
                  <div
                    className="hidden lg:block my-2 mx-2"
                    style={{ borderTop: '1px solid var(--border-light)' }}
                  />
                )}
                {g.items.map((item) => {
                  const active = pathname === item.href;
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      title={collapsed ? item.label : undefined}
                      className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13.5px] font-medium transition-colors ${
                        collapsed ? 'lg:justify-center lg:px-2' : ''
                      }`}
                      style={
                        active
                          ? {
                              backgroundColor: 'var(--primary)',
                              color: '#ffffff',
                              fontWeight: 600,
                            }
                          : {
                              color: 'var(--text-secondary)',
                            }
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>

        {/* Sidebar Footer: Mode + Role Switcher / Sign Out */}
        {!collapsed && (
          <div
            className="p-3.5 space-y-2.5 shrink-0"
            style={{
              borderTop: '1px solid var(--border-subtle)',
              backgroundColor: 'var(--bg-subtle)',
            }}
          >
            <div className="flex items-center gap-2 text-xs">
              <Database className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--primary)' }} />
              <span className="font-medium truncate" style={{ color: 'var(--text-main)' }}>
                {mode === 'supabase' ? 'Supabase Connected' : 'Local Workspace'}
              </span>
            </div>

            {mode === 'local' ? (
              <div className="space-y-1">
                <label
                  htmlFor="role-switcher"
                  className="flex items-center gap-1.5 text-[11px] font-medium"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {currentUser.full_name}
                </label>
                <select
                  id="role-switcher"
                  value={currentUser.role}
                  disabled={switchingRole}
                  onChange={(e) => handleRoleChange(e.target.value as UserRole)}
                  className="w-full rounded-lg px-2.5 py-1.5 text-xs font-medium"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--text-heading)',
                  }}
                >
                  <option value="ADMIN">ADMIN (Full Access)</option>
                  <option value="MANAGER">MANAGER (Approve &amp; P&amp;L)</option>
                  <option value="STAFF">STAFF (Own Claims Only)</option>
                </select>
              </div>
            ) : (
              <div className="space-y-2">
                <div
                  className="flex items-center gap-2 text-xs font-medium truncate"
                  style={{ color: 'var(--text-main)' }}
                >
                  <LogIn className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--primary)' }} />
                  <span className="truncate">
                    {currentUser.role} • {currentUser.full_name}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--text-heading)',
                  }}
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </div>
            )}
          </div>
        )}
      </aside>

      {/* Main Column: Sticky Top Header + Scrollable Content */}
      <div className="flex-1 min-w-0 flex flex-col h-screen overflow-hidden">
        {/* Top Header matching Invoice Exporter */}
        <header
          className="print:hidden h-[54px] shrink-0 px-3 sm:px-5 flex items-center justify-between gap-2"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderBottom: '1px solid var(--border-subtle)',
          }}
        >
          <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-1.5 rounded-lg shrink-0"
              style={{ color: 'var(--text-heading)' }}
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full min-w-0 max-w-full"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <Building2 className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--primary)' }} />
              <span
                className="text-xs sm:text-sm font-semibold truncate"
                style={{ color: 'var(--text-heading)' }}
              >
                {storeProfile.business_name}
              </span>
              <span
                className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0"
                style={{
                  backgroundColor: 'var(--primary-light)',
                  color: 'var(--primary)',
                }}
              >
                {storeProfile.currency}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className="hidden md:inline text-xs num"
              style={{ color: 'var(--text-muted)' }}
            >
              {todayLabel}
            </span>

            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg transition-colors"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-heading)',
              }}
              title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <div
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-heading)',
              }}
            >
              <span className="max-w-[90px] sm:max-w-[140px] truncate">
                {currentUser.full_name}
              </span>
              <span
                className="hidden sm:inline text-[10px] font-mono uppercase px-1.5 py-0.5 rounded"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-muted)',
                }}
              >
                {currentUser.role}
              </span>
            </div>
          </div>
        </header>

        {/* Main Scrollable Content */}
        <main className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-5 lg:p-6 pb-24 lg:pb-8">
          <div className="max-w-7xl w-full mx-auto">{children}</div>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="lg:hidden print:hidden fixed bottom-0 inset-x-0 z-30 px-2 py-1.5 flex items-center justify-around"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderTop: '1px solid var(--border-subtle)',
        }}
      >
        {mobileBottomNav.map((item) => {
          const active = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg text-[11px] font-medium"
              style={{
                color: active ? 'var(--primary)' : 'var(--text-muted)',
                fontWeight: active ? 700 : 500,
              }}
            >
              <Icon className="h-5 w-5" />
              <span>{item.shortLabel}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg text-[11px] font-medium"
          style={{ color: 'var(--text-muted)' }}
        >
          <Menu className="h-5 w-5" />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
