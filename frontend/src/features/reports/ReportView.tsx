'use client';

import { Download } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Alert, Badge } from '@/components/ui/Feedback';
import { useMessages } from '@/components/Messages';
import { errorMessage } from '@/lib/api/client';
import type { Report, ReportFilters, ReportItem, ReportSummary } from '@/lib/api/types';
import { formatDateTime } from '@/lib/format';
import { downloadReportPdf } from './api';

const KIND: Record<ReportItem['kind'], string> = { test: 'Test', assignment: 'Assignment', manual: 'Class work' };

function StatusBadge({ item }: { item: ReportItem }) {
  if (item.status === 'final') return <Badge tone="green">Final</Badge>;
  if (item.status === 'missing') return <Badge tone="red">Missing</Badge>;
  return <Badge tone="amber">Not final</Badge>;
}

function score(summary: ReportSummary): string {
  return summary.percent == null ? 'None yet' : `${summary.percent}%`;
}

/** A report as it will print: one block per student, a ruled table per class (REQ-103, 104). */
export function ReportView({ report, filters }: { report: Report; filters: ReportFilters }) {
  const messages = useMessages();
  const [downloading, setDownloading] = useState(false);

  const download = async () => {
    setDownloading(true);
    try {
      await downloadReportPdf(filters);
    } catch (failure) {
      messages.error(errorMessage(failure));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-4">
        <p className="text-sm text-slate-600">
          {report.students.length === 1 ? '1 student' : `${report.students.length} students`}, generated {formatDateTime(report.generatedAt)}
        </p>
        <Button onClick={() => void download()} loading={downloading}>
          <Download className="size-4" aria-hidden /> Download PDF
        </Button>
      </div>

      {report.incomplete && report.includesUnreleased && (
        <Alert tone="warning" title="Some work is not final">
          This report includes work that is still being marked, marked but not released, or missing. Only released marks count towards the scores,
          so it may not represent final performance.
        </Alert>
      )}

      {report.students.map((entry) => (
        <section key={entry.student.id} className="rounded-lg border border-rule bg-white">
          <header className="flex flex-wrap items-end justify-between gap-4 border-b border-rule px-5 py-4">
            <div>
              <h2 className="text-xl font-bold text-ink">{entry.student.name}</h2>
              <p className="text-sm text-slate-600">
                {entry.student.userCode}, {entry.student.campus} campus
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm text-slate-600">Overall</p>
              <p className="text-3xl font-bold tabular-nums text-ink">{score(entry.overall)}</p>
            </div>
          </header>
          {entry.classes.map((item) => (
            <div key={item.class.id} className="border-b border-rule px-5 py-4 last:border-b-0">
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-bold text-ink">
                  {item.class.name} <span className="font-normal text-slate-600">({item.class.code}), {item.class.teacher}</span>
                </h3>
                <p className="text-sm text-slate-700">
                  Class score <span className="font-bold tabular-nums text-ink">{score(item.summary)}</span>
                </p>
              </div>
              {item.items.length === 0 ? (
                <p className="text-sm text-slate-600">No released results yet.</p>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-rule text-left text-slate-600">
                      <th scope="col" className="py-1.5 pr-3 font-bold">Work</th>
                      <th scope="col" className="py-1.5 pr-3 font-bold">Type</th>
                      <th scope="col" className="py-1.5 pr-3 text-right font-bold">Marks</th>
                      <th scope="col" className="py-1.5 pr-3 text-right font-bold">Score</th>
                      <th scope="col" className="py-1.5 font-bold">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {item.items.map((line) => (
                      <tr key={`${line.kind}-${line.title}`} className="border-b border-rule last:border-b-0">
                        <td className="py-1.5 pr-3 text-ink">{line.title}</td>
                        <td className="py-1.5 pr-3 text-slate-600">{KIND[line.kind]}</td>
                        <td className="py-1.5 pr-3 text-right tabular-nums">{line.marks == null ? '' : `${line.marks} / ${line.maxMarks}`}</td>
                        <td className="py-1.5 pr-3 text-right font-bold tabular-nums">{line.percent == null ? '' : `${line.percent}%`}</td>
                        <td className="py-1.5" title={line.note}>
                          <StatusBadge item={line} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          ))}
        </section>
      ))}
      <p className="max-w-prose text-sm text-slate-600">
        Scores reflect assessment information entered and released by authorised staff. A report does not by itself determine promotion or certification.
      </p>
    </div>
  );
}
