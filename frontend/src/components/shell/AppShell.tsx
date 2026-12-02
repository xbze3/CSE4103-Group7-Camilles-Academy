'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { GraduationCap, LogOut, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '@/features/auth/AuthProvider';
import { navFor } from '@/features/auth/nav';
import { cn } from '@/lib/cn';
import type { Role } from '@/lib/api/types';

const ROLE_LABEL: Record<Role, string> = {
  admin: 'Administrator',
  teacher: 'Teacher',
  student: 'Student',
  parent: 'Parent / Guardian',
};

function isActive(pathname: string, href: string, siblings: string[]): boolean {
  if (pathname === href) return true;
  if (!pathname.startsWith(`${href}/`)) return false;
  // Dashboards such as /admin must not stay highlighted on /admin/users.
  return !siblings.some((other) => other !== href && other.startsWith(`${href}/`) && pathname.startsWith(other));
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  if (!user) return null;
  const items = navFor(user.role);
  const hrefs = items.map((item) => item.href);

  const nav = (
    <nav aria-label="Main" className="space-y-1 p-3">
      {items.map((item) => {
        const Icon = item.icon;
        const active = isActive(pathname, item.href, hrefs);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            onClick={() => setMenuOpen(false)}
            className={cn(
              'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium',
              active ? 'bg-brand-50 text-brand-800' : 'text-slate-700 hover:bg-slate-100',
            )}
          >
            <Icon className="size-4 shrink-0" aria-hidden />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-slate-200 bg-white px-4">
        <button
          type="button"
          className="rounded-md p-2 text-slate-700 hover:bg-slate-100 md:hidden"
          onClick={() => setMenuOpen((open) => !open)}
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
        >
          {menuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
        <Link href={`/${user.role}`} className="flex items-center gap-2 font-semibold text-brand-800">
          <GraduationCap className="size-6" aria-hidden />
          <span className="hidden sm:inline">Camille&apos;s Academy</span>
        </Link>
        <div className="ml-auto flex items-center gap-3">
          <div className="text-right leading-tight">
            <p className="text-sm font-medium text-slate-900">{user.name}</p>
            <p className="text-xs text-slate-500">
              {ROLE_LABEL[user.role]} · {user.userCode}
            </p>
          </div>
          <button
            type="button"
            onClick={async () => {
              setSigningOut(true);
              await logout();
            }}
            disabled={signingOut}
            className="flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <LogOut className="size-4" aria-hidden />
            <span className="hidden sm:inline">Log out</span>
          </button>
        </div>
      </header>

      <div className="flex">
        <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-60 shrink-0 overflow-y-auto border-r border-slate-200 bg-white md:block">{nav}</aside>
        {menuOpen && (
          <div className="fixed inset-x-0 bottom-0 top-14 z-20 md:hidden">
            <button type="button" className="absolute inset-0 bg-slate-900/40" aria-label="Close menu" onClick={() => setMenuOpen(false)} />
            <aside className="relative h-full w-64 max-w-[80%] overflow-y-auto bg-white shadow-lg">{nav}</aside>
          </div>
        )}
        <main id="main" className="min-w-0 flex-1 px-4 py-6 md:px-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
