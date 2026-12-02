import Link from 'next/link';
import { Badge } from '@/components/ui/Feedback';
import type { ClassSummary } from '@/lib/api/types';
import { subjectColour } from './courseStyle';

/**
 * A class as an exercise book: the subject colour runs down the spine, and the details sit
 * on ruled lines like the label on the cover.
 */
export function ClassCard({ item, role }: { item: ClassSummary; role: 'teacher' | 'student' }) {
  const colour = subjectColour(item.subject);
  const rows: [string, string][] = [
    role === 'teacher' ? ['Students', String(item.activeEnrollments ?? 0)] : ['Teacher', item.teacher.name],
    ['Campus', item.campus.name],
    ['Term', item.academicPeriod],
  ];
  return (
    <Link
      href={`/classes/${item.id}`}
      className="group flex overflow-hidden rounded-lg border border-rule bg-white transition-colors hover:border-slate-400"
    >
      <span aria-hidden className="w-3 shrink-0" style={{ backgroundColor: colour }} />
      <div className="min-w-0 flex-1 px-4 pb-3 pt-4">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-bold" style={{ color: colour }}>
            {item.code}
          </p>
          {item.status === 'archived' && <Badge tone="gray">Archived</Badge>}
        </div>
        <h3 className="mt-0.5 text-lg font-bold leading-snug text-ink decoration-2 underline-offset-4 group-hover:underline">{item.name}</h3>
        <dl className="mt-3 text-sm">
          {rows.map(([label, value]) => (
            <div key={label} className="flex gap-3 border-t border-rule py-1.5">
              <dt className="w-20 shrink-0 text-slate-500">{label}</dt>
              <dd className="min-w-0 truncate text-ink">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Link>
  );
}
