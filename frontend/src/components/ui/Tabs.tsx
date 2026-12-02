import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface TabItem<T extends string> {
  id: T;
  label: string;
  icon?: LucideIcon;
}

/** Secondary navigation, as on a Moodle course page. The active tab usually lives in the URL. */
export function Tabs<T extends string>({ items, active, onChange }: { items: TabItem<T>[]; active: T; onChange: (id: T) => void }) {
  return (
    <div role="tablist" className="mb-6 flex gap-1 overflow-x-auto border-b border-slate-200">
      {items.map((item) => {
        const selected = item.id === active;
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(item.id)}
            className={cn(
              '-mb-px inline-flex items-center gap-2 whitespace-nowrap rounded-t-lg border-b-2 px-4 py-2.5 text-sm font-medium transition-colors',
              selected ? 'border-brand-600 bg-brand-50/70 text-brand-700' : 'border-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900',
            )}
          >
            {Icon && <Icon className="size-4" aria-hidden />}
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
