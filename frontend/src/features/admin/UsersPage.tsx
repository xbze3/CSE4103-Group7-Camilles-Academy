'use client';

import { useQueryClient } from '@tanstack/react-query';
import { KeyRound, Pencil, Plus, UserCheck, UserX } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import { useMessages } from '@/components/Messages';
import { QueryBoundary } from '@/components/QueryBoundary';
import { Button } from '@/components/ui/Button';
import { Confirm } from '@/components/ui/Confirm';
import { Alert, Badge, EmptyState } from '@/components/ui/Feedback';
import { CheckboxField, FilterInput, FilterSelect, SelectField, TextField } from '@/components/ui/Form';
import { PageHeader } from '@/components/ui/Layout';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { Table, TBody, Td, Th, THead } from '@/components/ui/Table';
import { useAuth } from '@/features/auth/AuthProvider';
import { errorDetails, errorMessage } from '@/lib/api/client';
import type { Role, User } from '@/lib/api/types';
import { formatDateTime } from '@/lib/format';
import { ADMIN_KEY, createUser, resetPassword, updateUser, useCampuses, useUsers, type UserBody } from './api';

const ROLE_LABEL: Record<Role, string> = { admin: 'Administrator', teacher: 'Teacher', student: 'Student', parent: 'Parent / guardian' };

function Secret({ title, name, password, onClose }: { title: string; name: string; password: string; onClose: () => void }) {
  return (
    <Modal open title={title} onClose={onClose} footer={<Button onClick={onClose}>Done</Button>}>
      <div className="space-y-3 text-sm">
        <p>
          Give this temporary password to <strong>{name}</strong>. It is shown only now. They must choose a new password when they first sign in.
        </p>
        <p className="select-all rounded-md bg-slate-100 px-3 py-2 font-mono text-base">{password}</p>
      </div>
    </Modal>
  );
}

function UserForm({ editing, onClose, onSecret }: { editing: User | null; onClose: () => void; onSecret: (name: string, password: string) => void }) {
  const { user: me } = useAuth();
  const queryClient = useQueryClient();
  const messages = useMessages();
  const campuses = useCampuses();
  const [name, setName] = useState(editing?.name ?? '');
  const [email, setEmail] = useState(editing?.email ?? '');
  const [role, setRole] = useState<Role>(editing?.role ?? 'student');
  const [campusId, setCampusId] = useState(editing ? String(editing.campusId) : '');
  const [academyWide, setAcademyWide] = useState(editing?.academyWide ?? false);
  const [status, setStatus] = useState<'active' | 'inactive'>(editing?.status ?? 'active');
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [errors, setErrors] = useState<{ name?: string; email?: string; campusId?: string; temporaryPassword?: string }>({});
  const [failure, setFailure] = useState<{ message: string; details: { path: string; message: string }[] } | null>(null);
  const [busy, setBusy] = useState(false);

  const canAdminRole = Boolean(me?.academyWide);
  const roles = (Object.keys(ROLE_LABEL) as Role[]).filter((r) => r !== 'admin' || canAdminRole || editing?.role === 'admin');

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const found: typeof errors = {};
    if (!name.trim()) found.name = 'Enter a name.';
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) found.email = 'Enter a valid email address.';
    if (!campusId) found.campusId = 'Choose a campus.';
    if (temporaryPassword && temporaryPassword.length < 8) found.temporaryPassword = 'Use at least 8 characters, or leave it empty to generate one.';
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setBusy(true);
    setFailure(null);
    try {
      if (editing) {
        const patch: UserBody = {};
        if (name.trim() !== editing.name) patch.name = name.trim();
        if (email.trim().toLowerCase() !== editing.email) patch.email = email.trim();
        if (role !== editing.role) patch.role = role;
        if (Number(campusId) !== editing.campusId) patch.campusId = Number(campusId);
        if (status !== editing.status) patch.status = status;
        if (role === 'admin' && academyWide !== editing.academyWide) patch.academyWide = academyWide;
        if (Object.keys(patch).length === 0) {
          onClose();
          return;
        }
        await updateUser(editing.id, patch);
        messages.success('Account updated.');
      } else {
        const result = await createUser({
          name: name.trim(),
          email: email.trim(),
          role,
          campusId: Number(campusId),
          ...(role === 'admin' ? { academyWide } : {}),
          ...(temporaryPassword ? { temporaryPassword } : {}),
        });
        onSecret(result.user.name, result.temporaryPassword);
        messages.success('Account created.');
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
      title={editing ? `Edit ${editing.name}` : 'Create account'}
      onClose={busy ? () => undefined : onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" form="user-form" loading={busy}>
            {editing ? 'Save changes' : 'Create account'}
          </Button>
        </>
      }
    >
      <form id="user-form" onSubmit={submit} className="space-y-4" noValidate>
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
          <TextField label="Full name" required value={name} onChange={(e) => setName(e.target.value)} error={errors.name} />
          <TextField label="Email" required type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} />
          <SelectField label="Role" value={role} onChange={(e) => setRole(e.target.value as Role)}>
            {roles.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABEL[r]}
              </option>
            ))}
          </SelectField>
          <SelectField label="Campus" required value={campusId} onChange={(e) => setCampusId(e.target.value)} error={errors.campusId}>
            <option value="">Choose a campus</option>
            {(campuses.data ?? []).map((campus) => (
              <option key={campus.id} value={campus.id}>
                {campus.name}
              </option>
            ))}
          </SelectField>
          {editing && (
            <SelectField label="Status" value={status} onChange={(e) => setStatus(e.target.value as 'active' | 'inactive')} hint="Deactivating ends their sessions. Their academic records are kept.">
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </SelectField>
          )}
          {!editing && (
            <TextField label="Temporary password" value={temporaryPassword} onChange={(e) => setTemporaryPassword(e.target.value)} error={errors.temporaryPassword} hint="Optional. Leave empty to generate one." />
          )}
        </div>
        {role === 'admin' && canAdminRole && (
          <CheckboxField label="Academy-wide administrator" hint="Can work across all four campuses." checked={academyWide} onChange={(e) => setAcademyWide(e.target.checked)} />
        )}
      </form>
    </Modal>
  );
}

export function UsersPage() {
  const { user: me } = useAuth();
  const queryClient = useQueryClient();
  const messages = useMessages();
  const campuses = useCampuses();
  const [filters, setFilters] = useState({ role: '', campusId: '', status: '', q: '', page: 1 });
  const q = useDeferredValue(filters.q);
  const query = useUsers({ role: filters.role || undefined, campusId: filters.campusId || undefined, status: filters.status || undefined, q: q || undefined, page: filters.page });
  const [form, setForm] = useState<{ user: User | null } | null>(null);
  const [secret, setSecret] = useState<{ name: string; password: string } | null>(null);
  const [toggling, setToggling] = useState<User | null>(null);
  const [resetting, setResetting] = useState<User | null>(null);
  const [busy, setBusy] = useState(false);

  const campusName = (id: number) => campuses.data?.find((campus) => campus.id === id)?.name ?? `Campus ${id}`;
  const setFilter = (patch: Partial<typeof filters>) => setFilters((current) => ({ ...current, page: 1, ...patch }));

  async function toggleStatus() {
    if (!toggling) return;
    setBusy(true);
    try {
      await updateUser(toggling.id, { status: toggling.status === 'active' ? 'inactive' : 'active' });
      await queryClient.invalidateQueries({ queryKey: ADMIN_KEY });
      messages.success(toggling.status === 'active' ? 'Account deactivated. Their records are kept.' : 'Account reactivated.');
    } catch (error) {
      messages.error(errorMessage(error));
    } finally {
      setBusy(false);
      setToggling(null);
    }
  }

  async function reset() {
    if (!resetting) return;
    setBusy(true);
    try {
      const result = await resetPassword(resetting.id);
      setSecret({ name: resetting.name, password: result.temporaryPassword });
      await queryClient.invalidateQueries({ queryKey: ADMIN_KEY });
    } catch (error) {
      messages.error(errorMessage(error));
    } finally {
      setBusy(false);
      setResetting(null);
    }
  }

  return (
    <>
      <PageHeader
        title="Users"
        description="Accounts for students, teachers, parents and administrators."
        crumbs={[{ label: 'Dashboard', href: '/admin' }, { label: 'Users' }]}
        actions={
          <Button onClick={() => setForm({ user: null })}>
            <Plus className="size-4" aria-hidden /> Create account
          </Button>
        }
      />
      <div className="mb-4 flex flex-wrap gap-2">
        <FilterInput label="Search users" type="search" placeholder="Search name, email or ID" value={filters.q} onChange={(e) => setFilter({ q: e.target.value })} />
        <FilterSelect label="Role" value={filters.role} onChange={(e) => setFilter({ role: e.target.value })}>
          <option value="">All roles</option>
          {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
            <option key={r} value={r}>
              {ROLE_LABEL[r]}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect label="Campus" value={filters.campusId} onChange={(e) => setFilter({ campusId: e.target.value })}>
          <option value="">All campuses</option>
          {(campuses.data ?? []).map((campus) => (
            <option key={campus.id} value={campus.id}>
              {campus.name}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect label="Status" value={filters.status} onChange={(e) => setFilter({ status: e.target.value })}>
          <option value="">Any status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </FilterSelect>
      </div>

      <QueryBoundary query={query}>
        {({ items, meta }) =>
          items.length === 0 ? (
            <EmptyState title="No accounts match">Try different filters.</EmptyState>
          ) : (
            <>
              <Table>
                <THead>
                  <tr>
                    <Th>Name</Th>
                    <Th>Role</Th>
                    <Th>Campus</Th>
                    <Th>Status</Th>
                    <Th>Last sign-in</Th>
                    <Th className="text-right">Actions</Th>
                  </tr>
                </THead>
                <TBody>
                  {items.map((account) => {
                    const self = account.id === me?.id;
                    return (
                      <tr key={account.id}>
                        <Td>
                          <p className="font-medium">{account.name}</p>
                          <p className="text-xs text-slate-500">
                            {account.userCode} · {account.email}
                          </p>
                        </Td>
                        <Td>
                          {ROLE_LABEL[account.role]}
                          {account.academyWide && <Badge tone="blue" className="ml-1">Academy-wide</Badge>}
                        </Td>
                        <Td>{campusName(account.campusId)}</Td>
                        <Td>
                          <Badge tone={account.status === 'active' ? 'green' : 'gray'}>{account.status === 'active' ? 'Active' : 'Inactive'}</Badge>
                        </Td>
                        <Td>{formatDateTime(account.lastLoginAt)}</Td>
                        <Td className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button variant="ghost" size="sm" onClick={() => setForm({ user: account })} aria-label={`Edit ${account.name}`}>
                              <Pencil className="size-4" />
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => setResetting(account)} aria-label={`Reset password for ${account.name}`}>
                              <KeyRound className="size-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={self}
                              title={self ? 'You cannot change your own account status.' : undefined}
                              onClick={() => setToggling(account)}
                              aria-label={account.status === 'active' ? `Deactivate ${account.name}` : `Reactivate ${account.name}`}
                            >
                              {account.status === 'active' ? <UserX className="size-4 text-red-600" /> : <UserCheck className="size-4 text-green-700" />}
                            </Button>
                          </div>
                        </Td>
                      </tr>
                    );
                  })}
                </TBody>
              </Table>
              <Pagination meta={meta} onPage={(page) => setFilters((current) => ({ ...current, page }))} />
            </>
          )
        }
      </QueryBoundary>

      {form && <UserForm editing={form.user} onClose={() => setForm(null)} onSecret={(name, password) => setSecret({ name, password })} />}
      {secret && <Secret title="Temporary password" name={secret.name} password={secret.password} onClose={() => setSecret(null)} />}
      <Confirm
        open={toggling !== null}
        title={toggling?.status === 'active' ? 'Deactivate this account?' : 'Reactivate this account?'}
        confirmLabel={toggling?.status === 'active' ? 'Deactivate' : 'Reactivate'}
        danger={toggling?.status === 'active'}
        busy={busy}
        onConfirm={toggleStatus}
        onCancel={() => setToggling(null)}
      >
        {toggling?.status === 'active'
          ? `${toggling.name} will be signed out and will not be able to sign in. Their academic records are preserved.`
          : `${toggling?.name} will be able to sign in again.`}
      </Confirm>
      <Confirm open={resetting !== null} title="Reset password?" confirmLabel="Reset password" busy={busy} onConfirm={reset} onCancel={() => setResetting(null)}>
        {resetting?.name} will be signed out everywhere and given a temporary password that they must change at their next sign-in.
      </Confirm>
    </>
  );
}
