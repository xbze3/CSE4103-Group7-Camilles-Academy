'use client';

import { FileBarChart } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Alert, EmptyState } from '@/components/ui/Feedback';
import { SelectField, TextField } from '@/components/ui/Form';
import { Card } from '@/components/ui/Layout';
import { useAuth } from '@/features/auth/AuthProvider';
import { useAdminClasses, useCampuses } from '@/features/admin/api';
import { useMyClasses } from '@/features/classes/api';
import { errorMessage } from '@/lib/api/client';
import type { Report, ReportFilters } from '@/lib/api/types';
import { previewReport } from './api';
import { ReportView } from './ReportView';

/**
 * Teachers and administrators choose whose report to generate (REQ-100 to 102), preview it
 * (REQ-104) and download the PDF (REQ-105).
 */
export function ReportsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const myClasses = useMyClasses('active', !isAdmin);
  const campuses = useCampuses(isAdmin);
  const adminClasses = useAdminClasses({ page: 1, pageSize: 100, status: 'active' }, isAdmin);
  const classes = isAdmin ? (adminClasses.data?.items ?? []) : (myClasses.data ?? []);

  const [campusId, setCampusId] = useState('');
  const [classId, setClassId] = useState('');
  const [period, setPeriod] = useState('');
  const [report, setReport] = useState<{ report: Report; filters: ReportFilters } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const generate = async () => {
    const filters: ReportFilters = {
      ...(classId ? { classId: Number(classId) } : {}),
      ...(campusId ? { campusId: Number(campusId) } : {}),
      ...(period.trim() ? { academicPeriod: period.trim() } : {}),
    };
    setBusy(true);
    setError(null);
    try {
      setReport({ report: await previewReport(filters), filters });
    } catch (failure) {
      setError(errorMessage(failure));
      setReport(null);
    } finally {
      setBusy(false);
    }
  };

  const visibleClasses = campusId ? classes.filter((item) => String(item.campus.id) === campusId) : classes;

  return (
    <div className="space-y-6">
      <Card className="p-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {isAdmin && (
            <SelectField label="Campus" value={campusId} onChange={(event) => { setCampusId(event.target.value); setClassId(''); }}>
              <option value="">All my campuses</option>
              {(campuses.data ?? []).map((campus) => (
                <option key={campus.id} value={campus.id}>
                  {campus.name}
                </option>
              ))}
            </SelectField>
          )}
          <SelectField label="Class" value={classId} onChange={(event) => setClassId(event.target.value)}>
            <option value="">{isAdmin ? 'Every class' : 'All my classes'}</option>
            {visibleClasses.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} ({item.code})
              </option>
            ))}
          </SelectField>
          <TextField label="Term" placeholder="For example 2026-2027 Term 1" value={period} onChange={(event) => setPeriod(event.target.value)} />
          <div className="flex items-end">
            <Button className="w-full" onClick={() => void generate()} loading={busy} disabled={isAdmin ? !campusId && !classId : false}>
              Generate report
            </Button>
          </div>
        </div>
        <p className="mt-3 text-sm text-slate-600">
          {isAdmin ? 'Choose a campus or a class.' : 'Leave the class empty for every class you teach.'} Each student starts on a new page in the PDF.
        </p>
      </Card>

      {error && <Alert tone="error">{error}</Alert>}
      {report ? (
        <ReportView report={report.report} filters={report.filters} />
      ) : (
        !error && (
          <EmptyState icon={FileBarChart} title="No report yet">
            Choose what to include, then generate the report to preview it before downloading.
          </EmptyState>
        )
      )}
    </div>
  );
}

/** A student's own report, or a parent's for one child (REQ-107): released results only. */
export function OwnReport({ studentId }: { studentId?: number }) {
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const filters: ReportFilters = studentId ? { studentId } : {};

  const generate = async () => {
    setBusy(true);
    setError(null);
    try {
      setReport(await previewReport(filters));
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-ink">Academic report</h2>
          <p className="text-sm text-slate-600">Released results by class, with a score for each class. Preview it, then download a PDF.</p>
        </div>
        {!report && (
          <Button variant="secondary" onClick={() => void generate()} loading={busy}>
            Preview report
          </Button>
        )}
      </div>
      {error && <Alert tone="error">{error}</Alert>}
      {report && <ReportView report={report} filters={filters} />}
    </section>
  );
}
