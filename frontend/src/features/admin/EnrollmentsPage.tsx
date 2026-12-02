'use client';

import { useQueryClient } from '@tanstack/react-query';
import { UserPlus } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import { useMessages } from '@/components/Messages';
import { QueryBoundary } from '@/components/QueryBoundary';
import { Button } from '@/components/ui/Button';
import { Alert, Badge, EmptyState } from '@/components/ui/Feedback';
import { FilterInput, FilterSelect } from '@/components/ui/Form';
import { PageHeader } from '@/components/ui/Layout';
import { Modal } from '@/components/ui/Modal';
import { Table, TBody, Td, Th, THead } from '@/components/ui/Table';
import { errorMessage } from '@/lib/api/client';
import type { ClassSummary } from '@/lib/api/types';
import { formatDate } from '@/lib/format';
import { ADMIN_KEY, enrolStudents, setEnrollmentStatus, useAdminClasses, useRoster, useUsers } from './api';

function EnrolDialog({ item, enrolledIds, onClose }: { item: ClassSummary; enrolledIds: Set<number>; onClose: () => void }) {
  const queryClient = useQueryClient();
  const messages = useMessages();
  const [search, setSearch] = useState('');
  const q = useDeferredValue(search);
  const students = useUsers({ role: 'student', status: 'active', campusId: String(item.campus.id), q: q || undefined, page: 1, pageSize: 50 });
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function toggle(id: number) {
    setPicked((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function enrol() {
    setBusy(true);
    setFailure(null);
    try {
      const result = await enrolStudents(item.id, [...picked]);
      await queryClient.invalidateQueries({ queryKey: ADMIN_KEY });
      const skipped = result.skipped.length;
      messages.success(`${result.enrolled.length} student${result.enrolled.length === 1 ? '' : 's'} enrolled${skipped ? `, ${skipped} already enrolled` : ''}.`);
      onClose();
    } catch (error) {
      setFailure(errorMessage(error));
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      wide
      title={`Enrol students in ${item.name}`}
      onClose={busy ? () => undefined : onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={enrol} loading={busy} disabled={picked.size === 0}>
            Enrol {picked.size > 0 ? `${picked.size} student${picked.size === 1 ? '' : 's'}` : ''}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {failure && <Alert tone="error">{failure}</Alert>}
        <FilterInput label="Search students" type="search" className="w-full" placeholder={`Search students on the ${item.campus.name} campus`} value={search} onChange={(e) => setSearch(e.target.value)} />
        <QueryBoundary query={students}>
          {({ items }) =>
            items.length === 0 ? (
              <p className="text-sm text-slate-500">No active students found on this campus.</p>
            ) : (
              <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-md border border-slate-200">
                {items.map((student) => {
                  const already = enrolledIds.has(student.id);
                  return (
                    <li key={student.id}>
                      <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-slate-50">
                        <input type="checkbox" className="size-4" disabled={already} checked={already || picked.has(student.id)} onChange={() => toggle(student.id)} />
                        <span className="flex-1">
                          {student.name} <span className="text-slate-500">({student.userCode})</span>
                        </span>
                        {already && <Badge tone="gray">Already enrolled</Badge>}
                      </label>
                    </li>
                  );
                })}
              </ul>
            )
          }
        </QueryBoundary>
      </div>
    </Modal>
  );
}

export function EnrollmentsPage() {
  const queryClient = useQueryClient();
  const messages = useMessages();
  const classes = useAdminClasses({ status: 'active', page: 1, pageSize: 100 });
  const [classId, setClassId] = useState<number | null>(null);
  const roster = useRoster(classId);
  const [enrolling, setEnrolling] = useState(false);
  const selected = classes.data?.items.find((item) => item.id === classId) ?? null;

  async function change(id: number, status: 'active' | 'withdrawn') {
    try {
      await setEnrollmentStatus(id, status);
      await queryClient.invalidateQueries({ queryKey: ADMIN_KEY });
      messages.success(status === 'withdrawn' ? 'Student withdrawn. Their records are kept.' : 'Enrolment restored.');
    } catch (error) {
      messages.error(errorMessage(error));
    }
  }

  return (
    <>
      <PageHeader title="Enrollments" description="Choose a class to see and change who is enrolled." crumbs={[{ label: 'Dashboard', href: '/admin' }, { label: 'Enrollments' }]} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <FilterSelect label="Class" value={classId ?? ''} onChange={(e) => setClassId(e.target.value ? Number(e.target.value) : null)}>
          <option value="">Choose a class…</option>
          {(classes.data?.items ?? []).map((item) => (
            <option key={item.id} value={item.id}>
              {item.campus.name} · {item.name} ({item.code})
            </option>
          ))}
        </FilterSelect>
        {selected && (
          <Button className="ml-auto" onClick={() => setEnrolling(true)}>
            <UserPlus className="size-4" aria-hidden /> Enrol students
          </Button>
        )}
      </div>

      {classId === null ? (
        <EmptyState title="No class selected">Choose a class above to manage its enrolments.</EmptyState>
      ) : (
        <QueryBoundary query={roster}>
          {(entries) =>
            entries.length === 0 ? (
              <EmptyState title="Nobody is enrolled yet">Use “Enrol students” to add students to this class.</EmptyState>
            ) : (
              <Table>
                <THead>
                  <tr>
                    <Th>Student</Th>
                    <Th>Enrolled</Th>
                    <Th>Status</Th>
                    <Th className="text-right">Actions</Th>
                  </tr>
                </THead>
                <TBody>
                  {entries.map((entry) => (
                    <tr key={entry.id}>
                      <Td>
                        <p className="font-medium">{entry.student.name}</p>
                        <p className="text-xs text-slate-500">{entry.student.userCode}</p>
                      </Td>
                      <Td>{formatDate(entry.enrolledAt)}</Td>
                      <Td>
                        <Badge tone={entry.status === 'active' ? 'green' : 'gray'}>{entry.status === 'active' ? 'Active' : 'Withdrawn'}</Badge>
                      </Td>
                      <Td className="text-right">
                        {entry.status === 'active' ? (
                          <Button variant="secondary" size="sm" onClick={() => change(entry.id, 'withdrawn')} aria-label={`Withdraw ${entry.student.name}`}>
                            Withdraw
                          </Button>
                        ) : (
                          <Button variant="secondary" size="sm" onClick={() => change(entry.id, 'active')} aria-label={`Restore ${entry.student.name}`}>
                            Restore
                          </Button>
                        )}
                      </Td>
                    </tr>
                  ))}
                </TBody>
              </Table>
            )
          }
        </QueryBoundary>
      )}
      {enrolling && selected && (
        <EnrolDialog item={selected} enrolledIds={new Set((roster.data ?? []).filter((e) => e.status === 'active').map((e) => e.studentId))} onClose={() => setEnrolling(false)} />
      )}
    </>
  );
}
