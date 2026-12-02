'use client';

import { ChevronDown, ChevronRight } from 'lucide-react';
import { Fragment, useState } from 'react';
import { QueryBoundary } from '@/components/QueryBoundary';
import { Alert, EmptyState } from '@/components/ui/Feedback';
import { FilterInput, FilterSelect } from '@/components/ui/Form';
import { PageHeader } from '@/components/ui/Layout';
import { Pagination } from '@/components/ui/Pagination';
import { Table, TBody, Td, Th, THead } from '@/components/ui/Table';
import { formatDateTime } from '@/lib/format';
import { AUDIT_EVENT_TYPES, useAuditLogs } from './api';

function Json({ label, value }: { label: string; value: unknown }) {
  if (value === null || value === undefined) return null;
  return (
    <div>
      <p className="text-sm font-bold text-slate-700">{label}</p>
      <pre className="mt-1 overflow-x-auto rounded bg-slate-100 p-2 text-xs">{JSON.stringify(value, null, 2)}</pre>
    </div>
  );
}

export function AuditPage() {
  const [filters, setFilters] = useState({ from: '', to: '', eventType: '', page: 1 });
  const [open, setOpen] = useState<number | null>(null);
  const invalidRange = Boolean(filters.from && filters.to && filters.from > filters.to);
  const query = useAuditLogs({
    from: filters.from ? new Date(`${filters.from}T00:00:00`).toISOString() : undefined,
    to: filters.to ? new Date(`${filters.to}T23:59:59`).toISOString() : undefined,
    eventType: filters.eventType || undefined,
    page: filters.page,
  });
  const setFilter = (patch: Partial<typeof filters>) => setFilters((current) => ({ ...current, page: 1, ...patch }));

  return (
    <>
      <PageHeader
        title="Audit logs"
        description="A permanent record of sign-ins, account changes, denied requests, tests and grade changes. Entries can never be edited or deleted."
        crumbs={[{ label: 'Dashboard', href: '/admin' }, { label: 'Audit Logs' }]}
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1.5 text-sm text-slate-600">
          From <FilterInput label="From date" type="date" value={filters.from} onChange={(e) => setFilter({ from: e.target.value })} />
        </label>
        <label className="flex items-center gap-1.5 text-sm text-slate-600">
          To <FilterInput label="To date" type="date" value={filters.to} onChange={(e) => setFilter({ to: e.target.value })} />
        </label>
        <FilterSelect label="Event type" value={filters.eventType} onChange={(e) => setFilter({ eventType: e.target.value })}>
          <option value="">All events</option>
          {AUDIT_EVENT_TYPES.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </FilterSelect>
      </div>
      {invalidRange && (
        <Alert tone="warning" className="mb-4">
          The start date is after the end date, so nothing can match.
        </Alert>
      )}
      <QueryBoundary query={query}>
        {({ items, meta }) =>
          items.length === 0 ? (
            <EmptyState title="No entries match">Try a wider date range or a different event type.</EmptyState>
          ) : (
            <>
              <Table>
                <THead>
                  <tr>
                    <Th className="w-8" />
                    <Th>When</Th>
                    <Th>Event</Th>
                    <Th>Who</Th>
                    <Th>Record</Th>
                  </tr>
                </THead>
                <TBody>
                  {items.map((entry) => (
                    <Fragment key={entry.id}>
                      <tr>
                        <Td>
                          <button type="button" aria-label={open === entry.id ? 'Hide details' : 'Show details'} aria-expanded={open === entry.id} onClick={() => setOpen(open === entry.id ? null : entry.id)} className="text-slate-500">
                            {open === entry.id ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                          </button>
                        </Td>
                        <Td className="whitespace-nowrap">{formatDateTime(entry.createdAt)}</Td>
                        <Td className="font-mono text-xs">{entry.eventType}</Td>
                        <Td>{entry.actor ? `${entry.actor.name} (${entry.actor.userCode})` : 'Not signed in'}</Td>
                        <Td>
                          {entry.recordType ? `${entry.recordType} ${entry.recordId ?? ''}` : 'None'}
                        </Td>
                      </tr>
                      {open === entry.id && (
                        <tr className="bg-slate-50">
                          <td colSpan={5} className="space-y-3 px-4 py-3">
                            <div className="grid gap-3 sm:grid-cols-2">
                              <Json label="Before" value={entry.oldValue} />
                              <Json label="After" value={entry.newValue} />
                            </div>
                            <p className="text-xs text-slate-500">
                              Campus {entry.campusId ?? 'none'}, IP {entry.ip ?? 'not recorded'}
                            </p>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                </TBody>
              </Table>
              <Pagination meta={meta} onPage={(page) => setFilters((current) => ({ ...current, page }))} />
            </>
          )
        }
      </QueryBoundary>
    </>
  );
}
