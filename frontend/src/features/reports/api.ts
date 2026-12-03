import { ApiError, api } from '@/lib/api/client';
import type { Report, ReportFilters } from '@/lib/api/types';

export async function previewReport(filters: ReportFilters): Promise<Report> {
  return (await api<Report>('/reports/preview', { method: 'POST', body: filters })).data;
}

/** Downloads the PDF through the same authorised endpoint, then saves it under the server's file name. */
export async function downloadReportPdf(filters: ReportFilters): Promise<void> {
  const response = await fetch('/api/reports/pdf', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', Accept: 'application/pdf' },
    body: JSON.stringify(filters),
  });
  if (!response.ok) {
    const failure = await response.json().catch(() => null);
    throw new ApiError(response.status, failure?.error?.code ?? 'UNEXPECTED_RESPONSE', failure?.error?.message ?? 'The report could not be created. Please try again.');
  }
  const name = /filename="?([^";]+)"?/.exec(response.headers.get('Content-Disposition') ?? '')?.[1] ?? 'report.pdf';
  const url = URL.createObjectURL(await response.blob());
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
