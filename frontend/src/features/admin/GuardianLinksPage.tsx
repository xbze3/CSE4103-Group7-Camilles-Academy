'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Link2 } from 'lucide-react';
import { useState } from 'react';
import { useMessages } from '@/components/Messages';
import { QueryBoundary } from '@/components/QueryBoundary';
import { Button } from '@/components/ui/Button';
import { Confirm } from '@/components/ui/Confirm';
import { Alert, Badge, EmptyState } from '@/components/ui/Feedback';
import { FilterSelect, SelectField } from '@/components/ui/Form';
import { PageHeader } from '@/components/ui/Layout';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { Table, TBody, Td, Th, THead } from '@/components/ui/Table';
import { errorMessage } from '@/lib/api/client';
import type { GuardianLink } from '@/lib/api/types';
import { formatDate } from '@/lib/format';
import { ADMIN_KEY, createGuardianLink, setGuardianLinkStatus, useGuardianLinks, useUsers } from './api';

function LinkForm({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const messages = useMessages();
  const parents = useUsers({ role: 'parent', status: 'active', page: 1, pageSize: 100 });
  const students = useUsers({ role: 'student', status: 'active', page: 1, pageSize: 100 });
  const [guardianId, setGuardianId] = useState('');
  const [studentId, setStudentId] = useState('');
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!guardianId || !studentId) {
      setFailure('Choose both a parent or guardian and a student.');
      return;
    }
    setBusy(true);
    setFailure(null);
    try {
      await createGuardianLink(Number(guardianId), Number(studentId));
      await queryClient.invalidateQueries({ queryKey: ADMIN_KEY });
      messages.success('Link verified. The parent can now see this student’s released results.');
      onClose();
    } catch (error) {
      setFailure(errorMessage(error));
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      title="Verify a guardian link"
      onClose={busy ? () => undefined : onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" form="link-form" loading={busy}>
            Verify link
          </Button>
        </>
      }
    >
      <form id="link-form" onSubmit={submit} className="space-y-4" noValidate>
        {failure && <Alert tone="error">{failure}</Alert>}
        <p className="text-sm text-slate-600">Only link a parent or guardian after you have confirmed their relationship to the student.</p>
        <SelectField label="Parent or guardian" required value={guardianId} onChange={(e) => setGuardianId(e.target.value)}>
          <option value="">Choose…</option>
          {(parents.data?.items ?? []).map((parent) => (
            <option key={parent.id} value={parent.id}>
              {parent.name} ({parent.userCode})
            </option>
          ))}
        </SelectField>
        <SelectField label="Student" required value={studentId} onChange={(e) => setStudentId(e.target.value)}>
          <option value="">Choose…</option>
          {(students.data?.items ?? []).map((student) => (
            <option key={student.id} value={student.id}>
              {student.name} ({student.userCode})
            </option>
          ))}
        </SelectField>
      </form>
    </Modal>
  );
}

export function GuardianLinksPage() {
  const queryClient = useQueryClient();
  const messages = useMessages();
  const [filters, setFilters] = useState({ status: '', page: 1 });
  const query = useGuardianLinks({ status: filters.status || undefined, page: filters.page });
  const [creating, setCreating] = useState(false);
  const [changing, setChanging] = useState<GuardianLink | null>(null);
  const [busy, setBusy] = useState(false);

  async function change() {
    if (!changing) return;
    setBusy(true);
    try {
      await setGuardianLinkStatus(changing.id, changing.status === 'verified' ? 'removed' : 'verified');
      await queryClient.invalidateQueries({ queryKey: ADMIN_KEY });
      messages.success(changing.status === 'verified' ? 'Link removed. Access ended immediately.' : 'Link restored.');
    } catch (error) {
      messages.error(errorMessage(error));
    } finally {
      setBusy(false);
      setChanging(null);
    }
  }

  return (
    <>
      <PageHeader
        title="Guardian links"
        description="A parent or guardian only sees a student after an administrator has verified the link."
        crumbs={[{ label: 'Dashboard', href: '/admin' }, { label: 'Guardian Links' }]}
        actions={
          <Button onClick={() => setCreating(true)}>
            <Link2 className="size-4" aria-hidden /> Verify a link
          </Button>
        }
      />
      <div className="mb-4">
        <FilterSelect label="Status" value={filters.status} onChange={(e) => setFilters({ status: e.target.value, page: 1 })}>
          <option value="">All links</option>
          <option value="verified">Verified</option>
          <option value="removed">Removed</option>
        </FilterSelect>
      </div>
      <QueryBoundary query={query}>
        {({ items, meta }) =>
          items.length === 0 ? (
            <EmptyState title="No links yet">Verify a link to give a parent or guardian access to a student’s released results.</EmptyState>
          ) : (
            <>
              <Table>
                <THead>
                  <tr>
                    <Th>Parent / guardian</Th>
                    <Th>Student</Th>
                    <Th>Status</Th>
                    <Th>Verified</Th>
                    <Th className="text-right">Actions</Th>
                  </tr>
                </THead>
                <TBody>
                  {items.map((link) => (
                    <tr key={link.id}>
                      <Td>
                        <p className="font-medium">{link.guardian.name}</p>
                        <p className="text-xs text-slate-500">{link.guardian.userCode}</p>
                      </Td>
                      <Td>
                        <p className="font-medium">{link.student.name}</p>
                        <p className="text-xs text-slate-500">{link.student.userCode}</p>
                      </Td>
                      <Td>
                        <Badge tone={link.status === 'verified' ? 'green' : 'gray'}>{link.status === 'verified' ? 'Verified' : 'Removed'}</Badge>
                      </Td>
                      <Td>{formatDate(link.verifiedAt)}</Td>
                      <Td className="text-right">
                        <Button variant="secondary" size="sm" onClick={() => setChanging(link)} aria-label={`${link.status === 'verified' ? 'Remove' : 'Restore'} link between ${link.guardian.name} and ${link.student.name}`}>
                          {link.status === 'verified' ? 'Remove' : 'Restore'}
                        </Button>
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
      {creating && <LinkForm onClose={() => setCreating(false)} />}
      <Confirm
        open={changing !== null}
        title={changing?.status === 'verified' ? 'Remove this link?' : 'Restore this link?'}
        confirmLabel={changing?.status === 'verified' ? 'Remove link' : 'Restore link'}
        danger={changing?.status === 'verified'}
        busy={busy}
        onConfirm={change}
        onCancel={() => setChanging(null)}
      >
        {changing?.status === 'verified'
          ? `${changing?.guardian.name} will immediately lose access to ${changing?.student.name}’s results.`
          : `${changing?.guardian.name} will be able to see ${changing?.student.name}’s released results again.`}
      </Confirm>
    </>
  );
}
