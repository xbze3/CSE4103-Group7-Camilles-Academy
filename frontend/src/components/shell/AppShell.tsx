'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronDown, GraduationCap, KeyRound, LogOut, Menu, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useAuth } from '@/features/auth/AuthProvider';
import { navFor } from '@/features/auth/nav';
import { cn } from '@/lib/cn';
import type { Role, User } from '@/lib/api/types';

const ROLE_LABEL: Record<Role, string> = {
  admin: 'Administrator',
  teacher: 'Teacher',
  student: 'Student',
  parent: 'Parent / Guardian',
};

const STORAGE_KEY = 'dia.sidebar.collapsed';

function subscribe(callback: () => void) {
  window.addEventListener('storage', callback);
  window.addEventListener('dia:sidebar', callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener('dia:sidebar', callback);
  };
}

/** The drawer stays collapsed or expanded between visits. */
function useSidebarCollapsed(): [boolean, (value: boolean) => void] {
  const collapsed = useSyncExternalStore(
    subscribe,
    () => window.localStorage.getItem(STORAGE_KEY) === '1',
    () => false,
  );
  const set = (value: boolean) => {
    window.localStorage.setItem(STORAGE_KEY, value ? '1' : '0');
    window.dispatchEvent(new Event('dia:sidebar'));
  };
  return [collapsed, set];
}

function isActive(pathname: string, href: string, siblings: string[]): boolean {
  if (pathname === href) return true;
  if (!pathname.startsWith(`${href}/`)) return false;
  // Dashboards such as /admin must not stay highlighted on /admin/users.
  return !siblings.some((other) => other !== href && other.startsWith(`${href}/`) && pathname.startsWith(other));
}

function initials(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

function UserMenu({ user, onLogout, signingOut }: { user: User; onLogout: () => void; signingOut: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className={cn('flex items-center gap-2 rounded-full py-1 pl-1 pr-2 transition-colors hover:bg-slate-100 sm:pr-3', open && 'bg-slate-100')}
      >
        <span className="flex size-8 items-center justify-center rounded-full bg-brand-600 text-xs font-semibold text-white shadow-sm">{initials(user.name)}</span>
        <span className="hidden text-left leading-tight sm:block">
          <span className="block text-sm font-medium text-slate-900">{user.name}</span>
          <span className="block text-xs text-slate-500">
            {ROLE_LABEL[user.role]} · {user.userCode}
          </span>
        </span>
        <ChevronDown className={cn('size-4 text-slate-500 transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      {open && (
        <div role="menu" className="pop-in absolute right-0 z-40 mt-2 w-64 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lift">
          <div className="border-b border-slate-100 bg-slate-50 px-4 py-3">
            <p className="font-medium text-slate-900">{user.name}</p>
            <p className="truncate text-xs text-slate-500">{user.email}</p>
            <p className="mt-1 text-xs text-slate-500">
              {ROLE_LABEL[user.role]} · {user.userCode}
            </p>
          </div>
          <div className="p-1.5">
            <Link
              role="menuitem"
              href="/change-password"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-700 transition-colors hover:bg-slate-100"
            >
              <KeyRound className="size-4 text-slate-500" aria-hidden /> Change password
            </Link>
            <button
              type="button"
              role="menuitem"
              disabled={signingOut}
              onClick={onLogout}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
            >
              <LogOut className="size-4" aria-hidden /> Log out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [collapsed, setCollapsed] = useSidebarCollapsed();

  if (!user) return null;
  const items = navFor(user.role);
  const hrefs = items.map((item) => item.href);

  const nav = (compact: boolean) => (
    <nav aria-label="Main" className="space-y-1 p-3">
      {!compact && <p className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Navigation</p>}
      {items.map((item) => {
        const Icon = item.icon;
        const active = isActive(pathname, item.href, hrefs);
        return (
          <Link
            key={item.href}
            href={item.href}
            title={compact ? item.label : undefined}
            aria-current={active ? 'page' : undefined}
            onClick={() => setMenuOpen(false)}
            className={cn(
              'relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
              compact && 'justify-center px-0',
              active ? 'bg-brand-50 text-brand-800' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
              active && 'before:absolute before:inset-y-1.5 before:-left-3 before:w-1 before:rounded-r before:bg-brand-600',
            )}
          >
            <Icon className={cn('size-[18px] shrink-0', active ? 'text-brand-700' : 'text-slate-500')} aria-hidden />
            <span className={cn('truncate', compact && 'sr-only')}>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 flex h-14 items-center gap-1.5 border-b border-slate-200 bg-white/95 px-3 shadow-sm backdrop-blur sm:px-4">
        <button
          type="button"
          className="rounded-lg p-2 text-slate-600 transition-colors hover:bg-slate-100 md:hidden"
          onClick={() => setMenuOpen((open) => !open)}
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
        >
          {menuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
        <button
          type="button"
          className="hidden rounded-lg p-2 text-slate-600 transition-colors hover:bg-slate-100 md:inline-flex"
          onClick={() => setCollapsed(!collapsed)}
          aria-label={collapsed ? 'Expand menu' : 'Collapse menu'}
          aria-expanded={!collapsed}
        >
          {collapsed ? <PanelLeftOpen className="size-5" /> : <PanelLeftClose className="size-5" />}
        </button>
        <Link href={`/${user.role}`} className="flex items-center gap-2 rounded-lg px-1.5 py-1 font-semibold text-brand-800 transition-colors hover:bg-brand-50">
          <span className="flex size-8 items-center justify-center rounded-lg bg-brand-600 text-white shadow-sm">
            <GraduationCap className="size-5" aria-hidden />
          </span>
          <span className="hidden sm:inline">Camille&apos;s Academy</span>
        </Link>
        <div className="ml-auto">
          <UserMenu
            user={user}
            signingOut={signingOut}
            onLogout={async () => {
              setSigningOut(true);
              await logout();
            }}
          />
        </div>
      </header>

      <div className="flex">
        <aside
          className={cn(
            'sticky top-14 hidden h-[calc(100vh-3.5rem)] shrink-0 overflow-y-auto overflow-x-hidden border-r border-slate-200 bg-white transition-[width] duration-200 md:block',
            collapsed ? 'w-[4.5rem]' : 'w-64',
          )}
        >
          {nav(collapsed)}
        </aside>
        {menuOpen && (
          <div className="fixed inset-x-0 bottom-0 top-14 z-20 md:hidden">
            <button type="button" className="fade-in absolute inset-0 bg-slate-900/40" aria-label="Close menu" onClick={() => setMenuOpen(false)} />
            <aside className="slide-in-right relative h-full w-72 max-w-[85%] overflow-y-auto bg-white shadow-lift">{nav(false)}</aside>
          </div>
        )}
        <main id="main" className="min-w-0 flex-1 px-4 py-6 md:px-8">
          <div key={pathname} className="fade-in mx-auto max-w-6xl">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
