import Link from 'next/link';
import { ChevronRight, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cn('rounded-lg border border-rule bg-white', className)}>{children}</section>;
}

/** `icon` is accepted for older call sites but not drawn: headings carry the meaning on their own. */
export function CardHeader({ title, action, description }: { title: string; action?: ReactNode; description?: string; icon?: LucideIcon }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-rule px-5 py-3.5">
      <div>
        <h2 className="font-bold text-ink">{title}</h2>
        {description && <p className="text-sm text-slate-600">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export interface Crumb {
  label: string;
  href?: string;
}

export function Breadcrumbs({ items, className }: { items: Crumb[]; className?: string }) {
  if (items.length === 0) return null;
  return (
    <nav aria-label="Breadcrumb" className={cn('mb-2', className)}>
      <ol className="flex flex-wrap items-center gap-1 text-sm text-slate-500">
        {items.map((item, index) => (
          <li key={`${item.label}-${index}`} className="flex items-center gap-1">
            {index > 0 && <ChevronRight className="size-3.5 text-slate-400" aria-hidden />}
            {item.href && index < items.length - 1 ? (
              <Link href={item.href} className="rounded px-1 py-0.5 transition-colors hover:bg-brand-50 hover:text-brand-700">
                {item.label}
              </Link>
            ) : (
              <span aria-current={index === items.length - 1 ? 'page' : undefined} className={cn('px-1', index === items.length - 1 && 'font-medium text-slate-700')}>
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function PageHeader({ title, description, crumbs = [], actions }: { title: string; description?: ReactNode; crumbs?: Crumb[]; actions?: ReactNode }) {
  return (
    <header className="mb-6">
      <Breadcrumbs items={crumbs} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">{title}</h1>
          {description && <p className="mt-1 text-slate-600">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}

/** A number with its label. Linked tiles underline their label on hover, like any other link. */
export function StatCard({ label, value, href, hint }: { label: string; value: ReactNode; href?: string; hint?: string; icon?: LucideIcon }) {
  const body = (
    <div className={cn('group h-full rounded-lg border border-rule bg-white px-4 py-3 transition-colors', href && 'hover:border-slate-400')}>
      <p className="text-3xl font-bold tabular-nums tracking-tight text-ink">{value}</p>
      <p className={cn('mt-0.5 text-sm text-slate-700', href && 'decoration-2 underline-offset-2 group-hover:underline')}>{label}</p>
      {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
    </div>
  );
  return href ? (
    <Link href={href} className="block rounded-xl">
      {body}
    </Link>
  ) : (
    body
  );
}
