'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Archive, Pencil, Plus } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import { useMessages } from '@/components/Messages';
import { QueryBoundary } from '@/components/QueryBoundary';
import { Button } from '@/components/ui/Button';
import { Confirm } from '@/components/ui/Confirm';
import { Alert, Badge, EmptyState } from '@/components/ui/Feedback';
import { FilterInput, FilterSelect, SelectField, TextField } from '@/components/ui/Form';
import { PageHeader } from '@/components/ui/Layout';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { Table, TBody, Td, Th, THead } from '@/components/ui/Table';
import { errorDetails, errorMessage } from '@/lib/api/client';
import type { ClassSummary } from '@/lib/api/types';
import { ADMIN_KEY, archiveClass, createClass, updateClass, useAdminClasses, useCampuses, useUsers, type ClassBody } from './api';

function ClassForm({ editing, onClose }: { editing: ClassSummary | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const messages = useMessages();
  const campuses = useCampuses();
  const [campusId, setCampusId] = useState(editing ? String(editing.campus.id) : '');
  const [teacherId, setTeacherId] = useState(editing ? String(editing.teacher.id) : '');
  const [code, setCode] = useState(editing?.code ?? '');
  const [name, setName] = useState(editing?.name ?? '');
  const [subject, setSubject] = useState(editing?.subject ?? '');
  const [period, setPeriod] = useState(editing?.academicPeriod ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<{ message: string; details: { path: string; message: string }[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const teachers = useUsers({ role: 'teacher', status: 'active', campusId: campusId || undefined, page: 1, pageSize: 100 }, Boolean(campusId));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const found: Record<string, string> = {};
    if (!campusId) found.campusId = 'Choose a campus.';
    if (!teacherId) found.teacherId = 'Choose a teacher.';
    if (!code.trim()) found.code = 'Enter a class code.';
    else if (!/^[A-Za-z0-9][A-Za-z0-9-]*$/.test(code.trim())) found.code = 'Use letters, digits and dashes only.';
    if (!name.trim()) found.name = 'Enter a class name.';
    if (!subject.trim()) found.subject = 'Enter a subject.';
    if (!period.trim()) found.period = 'Enter the academic period, for example 2026-2027 Term 1.';
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setBusy(true);
    setFailure(null);
    try {
      if (editing) {
        const patch: ClassBody = {};
        if (Number(teacherId) !== editing.teacher.id) patch.teacherId = Number(teacherId);
        if (code.trim().toUpperCase() !== editing.code) patch.code = code.trim();
        if (name.trim() !== editing.name) patch.name = name.trim();
        if (subject.trim() !== editing.subject) patch.subject = subject.trim();
        if (period.trim() !== editing.academicPeriod) patch.academicPeriod = period.trim();
        if (Object.keys(patch).length > 0) await updateClass(editing.id, patch);
        messages.success('Class updated.');
      } else {
        await createClass({ campusId: Number(campusId), teacherId: Number(teacherId), code: code.trim(), name: name.trim(), subject: subject.trim(), academicPeriod: period.trim() });
        messages.success('Class created.');
      }
      await queryClient.invalidateQueries({ queryKey: ADMIN_KEY });
      onClose();
    } catch (error) {
      setFailure({ message: errorMessage(error), details: errorDetails(error) });
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      wide
      title={editing ? `Edit ${editing.name}` : 'Create subject class'}
      onClose={busy ? () => undefined : onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" form="class-form" loading={busy}>
            {editing ? 'Save changes' : 'Create class'}
          </Button>
        </>
      }
    >
      <form id="class-form" onSubmit={submit} className="space-y-4" noValidate>
        {failure && (
          <Alert tone="error" title={failure.message}>
            {failure.details.length > 0 && (
              <ul className="list-disc pl-5">
                {failure.details.map((detail, index) => (
                  <li key={index}>{detail.message}</li>
                ))}
              </ul>
            )}
          </Alert>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label="Campus" required value={campusId} disabled={Boolean(editing)} onChange={(e) => { setCampusId(e.target.value); setTeacherId(''); }} error={errors.campusId} hint={editing ? 'The campus of a class cannot change.' : undefined}>
            <option value="">Choose a campus</option>
            {(campuses.data ?? []).map((campus) => (
              <option key={campus.id} value={campus.id}>
                {campus.name}
              </option>
            ))}
          </SelectField>
          <SelectField label="Teacher" required value={teacherId} onChange={(e) => setTeacherId(e.target.value)} error={errors.teacherId} disabled={!campusId}>
            <option value="">{campusId ? 'Choose a teacher' : 'Choose a campus first'}</option>
            {editing && !(teachers.data?.items ?? []).some((t) => t.id === editing.teacher.id) && <option value={editing.teacher.id}>{editing.teacher.name}</option>}
            {(teachers.data?.items ?? []).map((teacher) => (
              <option key={teacher.id} value={teacher.id}>
                {teacher.name}
              </option>
            ))}
          </SelectField>
          <TextField label="Class code" required value={code} onChange={(e) => setCode(e.target.value)} error={errors.code} hint="For example DIA-F4-MATH. Unique within the academic period." />
          <TextField label="Class name" required value={name} onChange={(e) => setName(e.target.value)} error={errors.name} />
          <TextField label="Subject" required value={subject} onChange={(e) => setSubject(e.target.value)} error={errors.subject} />
          <TextField label="Academic period" required value={period} onChange={(e) => setPeriod(e.target.value)} error={errors.period} />
        </div>
      </form>
    </Modal>
  );
}

export function ClassesPage() {
  const queryClient = useQueryClient();
  const messages = useMessages();
  const campuses = useCampuses();
  const [filters, setFilters] = useState({ campusId: '', status: 'active', q: '', page: 1 });
  const q = useDeferredValue(filters.q);
  const query = useAdminClasses({ campusId: filters.campusId || undefined, status: filters.status || undefined, q: q || undefined, page: filters.page });
  const [form, setForm] = useState<{ item: ClassSummary | null } | null>(null);
  const [archiving, setArchiving] = useState<ClassSummary | null>(null);
  const [busy, setBusy] = useState(false);
  const setFilter = (patch: Partial<typeof filters>) => setFilters((current) => ({ ...current, page: 1, ...patch }));

  async function archive() {
    if (!archiving) return;
    setBusy(true);
    try {
      await archiveClass(archiving.id);
      await queryClient.invalidateQueries({ queryKey: ADMIN_KEY });
      messages.success('Class archived. Enrolments and grades are kept.');
    } catch (error) {
      messages.error(errorMessage(error));
    } finally {
      setBusy(false);
      setArchiving(null);
    }
  }

  return (
    <>
      <PageHeader
        title="Subject classes"
        crumbs={[{ label: 'Dashboard', href: '/admin' }, { label: 'Subject Classes' }]}
        actions={
          <Button onClick={() => setForm({ item: null })}>
            <Plus className="size-4" aria-hidden /> Create class
          </Button>
        }
      />
      <div className="mb-4 flex flex-wrap gap-2">
        <FilterInput label="Search classes" type="search" placeholder="Search name, code or subject" value={filters.q} onChange={(e) => setFilter({ q: e.target.value })} />
        <FilterSelect label="Campus" value={filters.campusId} onChange={(e) => setFilter({ campusId: e.target.value })}>
          <option value="">All campuses</option>
          {(campuses.data ?? []).map((campus) => (
            <option key={campus.id} value={campus.id}>
              {campus.name}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect label="Status" value={filters.status} onChange={(e) => setFilter({ status: e.target.value })}>
          <option value="active">Active</option>
          <option value="archived">Archived</option>
          <option value="">All</option>
        </FilterSelect>
      </div>
      <QueryBoundary query={query}>
        {({ items, meta }) =>
          items.length === 0 ? (
            <EmptyState title="No classes match">Try different filters, or create a class.</EmptyState>
          ) : (
            <>
              <Table>
                <THead>
                  <tr>
                    <Th>Class</Th>
                    <Th>Campus</Th>
                    <Th>Teacher</Th>
                    <Th>Period</Th>
                    <Th className="text-right">Students</Th>
                    <Th>Status</Th>
                    <Th className="text-right">Actions</Th>
                  </tr>
                </THead>
                <TBody>
                  {items.map((item) => (
                    <tr key={item.id}>
                      <Td>
                        <p className="font-medium">{item.name}</p>
                        <p className="text-xs text-slate-500">
                          {item.code} · {item.subject}
                        </p>
                      </Td>
                      <Td>{item.campus.name}</Td>
                      <Td>{item.teacher.name}</Td>
                      <Td>{item.academicPeriod}</Td>
                      <Td className="text-right">{item.activeEnrollments ?? 0}</Td>
                      <Td>
                        <Badge tone={item.status === 'active' ? 'green' : 'gray'}>{item.status === 'active' ? 'Active' : 'Archived'}</Badge>
                      </Td>
                      <Td className="text-right">
                        {item.status === 'active' && (
                          <div className="flex justify-end gap-1">
                            <Button variant="ghost" size="sm" onClick={() => setForm({ item })} aria-label={`Edit ${item.name}`}>
                              <Pencil className="size-4" />
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => setArchiving(item)} aria-label={`Archive ${item.name}`}>
                              <Archive className="size-4 text-red-600" />
                            </Button>
                          </div>
                        )}
                      </Td>
                    </tr>
                  ))}
                </TBody>
              </Table>
              <Pagination meta={meta} onPage={(page) => setFilters((current) => ({ ...current, page }))} />
            </>
          )
        }
      </QueryBoundary>
      {form && <ClassForm editing={form.item} onClose={() => setForm(null)} />}
      <Confirm open={archiving !== null} title="Archive this class?" confirmLabel="Archive" danger busy={busy} onConfirm={archive} onCancel={() => setArchiving(null)}>
        “{archiving?.name}” becomes read-only. Its enrolments, grades and history are kept for reports.
      </Confirm>
    </>
  );
}
