import Link from 'next/link';
import { BookOpen, Users } from 'lucide-react';
import { Badge } from '@/components/ui/Feedback';
import type { ClassSummary } from '@/lib/api/types';

export function ClassCard({ item, role }: { item: ClassSummary; role: 'teacher' | 'student' }) {
  return (
    <Link
      href={`/classes/${item.id}`}
      className="block rounded-lg border border-slate-200 bg-white p-4 shadow-sm transition-colors hover:border-brand-200 hover:bg-brand-50/40"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="flex size-9 items-center justify-center rounded-md bg-brand-100 text-brand-700">
          <BookOpen className="size-5" aria-hidden />
        </span>
        {item.status === 'archived' && <Badge tone="gray">Archived</Badge>}
      </div>
      <h3 className="mt-3 font-semibold text-slate-900">{item.name}</h3>
      <p className="text-sm text-slate-500">
        {item.code} · {item.campus.name}
      </p>
      <p className="mt-2 text-sm text-slate-600">{item.academicPeriod}</p>
      <p className="mt-1 flex items-center gap-1 text-sm text-slate-600">
        {role === 'teacher' ? (
          <>
            <Users className="size-4" aria-hidden />
            {item.activeEnrollments ?? 0} students
          </>
        ) : (
          <>Teacher: {item.teacher.name}</>
        )}
      </p>
    </Link>
  );
}
