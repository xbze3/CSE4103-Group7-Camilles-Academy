'use client';

import { useState } from 'react';
import { QueryBoundary } from '@/components/QueryBoundary';
import { Button } from '@/components/ui/Button';
import { Badge, LoadingBlock } from '@/components/ui/Feedback';
import { Card, PageHeader } from '@/components/ui/Layout';
import { Modal } from '@/components/ui/Modal';
import { errorMessage } from '@/lib/api/client';
import { Alert } from '@/components/ui/Feedback';
import { useCampusOverview, useCampuses } from './api';

function CampusDetail({ id, onClose }: { id: number; onClose: () => void }) {
  const query = useCampusOverview(id);
  return (
    <Modal open wide title={query.data ? `${query.data.campus.name} campus` : 'Campus'} onClose={onClose} footer={<Button onClick={onClose}>Close</Button>}>
      {query.isPending ? (
        <LoadingBlock />
      ) : query.isError ? (
        <Alert tone="error">{errorMessage(query.error)}</Alert>
      ) : (
        <div className="space-y-5 text-sm">
          <section>
            <h3 className="mb-1 font-semibold text-slate-900">Teachers ({query.data.teachers.length})</h3>
            {query.data.teachers.length === 0 ? (
              <p className="text-slate-500">No teachers on this campus yet.</p>
            ) : (
              <ul className="space-y-0.5">
                {query.data.teachers.map((teacher) => (
                  <li key={teacher.id}>
                    {teacher.name} <span className="text-slate-500">({teacher.userCode})</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section>
            <h3 className="mb-1 font-semibold text-slate-900">Subject classes ({query.data.classes.length})</h3>
            {query.data.classes.length === 0 ? (
              <p className="text-slate-500">No classes yet.</p>
            ) : (
              <ul className="space-y-0.5">
                {query.data.classes.map((item) => (
                  <li key={item.id}>
                    {item.name} <span className="text-slate-500">· {item.code} · {item.academicPeriod} · {item.teacher.name}</span>{' '}
                    {item.status === 'archived' && <Badge tone="gray">Archived</Badge>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </Modal>
  );
}

export function CampusesPage() {
  const query = useCampuses();
  const [selected, setSelected] = useState<number | null>(null);
  return (
    <>
      <PageHeader title="Campuses" description="The academy's four campuses and what is on each." crumbs={[{ label: 'Dashboard', href: '/admin' }, { label: 'Campuses' }]} />
      <QueryBoundary query={query}>
        {(campuses) => (
          <div className="grid gap-4 sm:grid-cols-2">
            {campuses.map((campus) => (
              <Card key={campus.id} className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">{campus.name}</h2>
                    <p className="text-xs text-slate-500">{campus.code}</p>
                  </div>
                  <Button variant="secondary" size="sm" onClick={() => setSelected(campus.id)}>
                    View details
                  </Button>
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
                  {[
                    ['Students', campus.counts.students],
                    ['Teachers', campus.counts.teachers],
                    ['Parents / guardians', campus.counts.parents],
                    ['Administrators', campus.counts.admins],
                    ['Active classes', campus.counts.activeClasses],
                    ['Archived classes', campus.counts.archivedClasses],
                    ['Active enrolments', campus.counts.activeEnrollments],
                  ].map(([label, value]) => (
                    <div key={label} className="flex justify-between border-b border-slate-100 py-1">
                      <dt className="text-slate-500">{label}</dt>
                      <dd className="font-medium text-slate-900">{value}</dd>
                    </div>
                  ))}
                </dl>
              </Card>
            ))}
          </div>
        )}
      </QueryBoundary>
      {selected !== null && <CampusDetail id={selected} onClose={() => setSelected(null)} />}
    </>
  );
}
