import Link from 'next/link';
import { ArrowRight, BookOpen, CalendarDays, UserRound, Users } from 'lucide-react';
import { Badge } from '@/components/ui/Feedback';
import type { ClassSummary } from '@/lib/api/types';
import { courseGradient, subjectLabel } from './courseStyle';

/** A course card in the style of Moodle's "Course overview": coloured banner, then the details. */
export function ClassCard({ item, role }: { item: ClassSummary; role: 'teacher' | 'student' }) {
  return (
    <Link
      href={`/classes/${item.id}`}
      className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card transition-all duration-200 hover:-translate-y-1 hover:border-brand-200 hover:shadow-lift focus-visible:-translate-y-1"
    >
      <div className={`banner-pattern relative flex h-24 items-end justify-between bg-linear-to-br p-3 ${courseGradient(item.id)}`}>
        <BookOpen className="absolute right-3 top-3 size-12 text-white/20 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6" aria-hidden />
        <span className="rounded-md bg-white/20 px-2 py-0.5 text-xs font-semibold tracking-wide text-white ring-1 ring-white/30 backdrop-blur-sm">{item.code}</span>
        <span className="text-[11px] font-semibold tracking-widest text-white/70">{subjectLabel(item.subject)}</span>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold leading-snug text-slate-900 transition-colors group-hover:text-brand-700">{item.name}</h3>
          {item.status === 'archived' && <Badge tone="gray">Archived</Badge>}
        </div>
        <p className="mt-0.5 text-sm text-slate-500">{item.campus.name} campus</p>
        <ul className="mt-3 space-y-1.5 text-sm text-slate-600">
          <li className="flex items-center gap-2">
            <CalendarDays className="size-4 text-slate-400" aria-hidden /> {item.academicPeriod}
          </li>
          <li className="flex items-center gap-2">
            {role === 'teacher' ? (
              <>
                <Users className="size-4 text-slate-400" aria-hidden /> {item.activeEnrollments ?? 0} students
              </>
            ) : (
              <>
                <UserRound className="size-4 text-slate-400" aria-hidden /> {item.teacher.name}
              </>
            )}
          </li>
        </ul>
        <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-brand-700">
          Open course <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-1" aria-hidden />
        </span>
      </div>
    </Link>
  );
}
