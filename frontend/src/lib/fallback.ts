import { useSyncExternalStore } from 'react';
import { ApiError } from './api/client';

/**
 * Resources and assignments are still `501` placeholders in the backend. Until they are built,
 * the screens call the real endpoint first and fall back to an in-memory demo with the same
 * contract. Once the backend answers, nothing here triggers and the real data is used.
 *
 * Everything the backend answers is kept as a "report" and shown in the Demo data notice, so a
 * developer can see exactly what each endpoint returned.
 */
export type DemoArea = 'resources' | 'assignments';

/** One answer from the real backend. `ok: true` means the endpoint now works. */
export interface DemoReport {
  endpoint: string;
  status: number;
  code: string;
  message: string;
  requestId?: string;
  details?: unknown;
  ok: boolean;
  at: string;
}

const flags: Record<DemoArea, boolean> = { resources: false, assignments: false };
let reports: Record<DemoArea, DemoReport[]> = { resources: [], assignments: [] };
const probed = new Set<string>();
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

export function isDemo(area: DemoArea): boolean {
  return flags[area];
}

export function getReports(area: DemoArea): DemoReport[] {
  return reports[area];
}

export function resetDemoFlags() {
  flags.resources = false;
  flags.assignments = false;
  reports = { resources: [], assignments: [] };
  probed.clear();
  emit();
}

/** Only "this endpoint does not exist yet" switches to demo data; real answers are never hidden. */
export function shouldFallback(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 501 || error.code === 'NOT_IMPLEMENTED' || error.code === 'ROUTE_NOT_FOUND');
}

function record(area: DemoArea, report: DemoReport) {
  const others = reports[area].filter((item) => item.endpoint !== report.endpoint);
  reports = { ...reports, [area]: [...others, report] };
  emit();
}

function reportFromError(error: unknown, fallbackEndpoint: string): DemoReport {
  if (error instanceof ApiError) {
    return {
      endpoint: error.endpoint ?? fallbackEndpoint,
      status: error.status,
      code: error.code,
      message: error.message,
      requestId: error.requestId,
      details: error.details,
      ok: false,
      at: new Date().toISOString(),
    };
  }
  return { endpoint: fallbackEndpoint, status: 0, code: 'UNKNOWN', message: String(error), ok: false, at: new Date().toISOString() };
}

interface FallbackOptions {
  /**
   * A label for a read-only endpoint (for example `GET /classes/:id/resources`). While the area is
   * in demo mode, each labelled endpoint is asked once in the background so its real answer shows
   * up in the notice. Never set this on a call that changes data.
   */
  probe?: string;
}

export async function withFallback<T>(area: DemoArea, real: () => Promise<T>, demo: () => Promise<T> | T, options: FallbackOptions = {}): Promise<T> {
  if (flags[area]) {
    const key = options.probe ? `${area}:${options.probe}` : null;
    if (key && !probed.has(key)) {
      probed.add(key);
      real().then(
        () => record(area, { endpoint: options.probe as string, status: 200, code: 'OK', message: 'The backend answered this endpoint successfully.', ok: true, at: new Date().toISOString() }),
        (error) => record(area, reportFromError(error, options.probe as string)),
      );
    }
    return demo();
  }
  try {
    return await real();
  } catch (error) {
    if (!shouldFallback(error)) throw error;
    flags[area] = true;
    const report = reportFromError(error, area);
    if (options.probe) probed.add(`${area}:${options.probe}`);
    record(area, report);
    console.warn(`[demo data] ${report.endpoint} answered ${report.status} ${report.code}: ${report.message}`, report);
    return demo();
  }
}

export function useIsDemo(area: DemoArea): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => flags[area],
    () => false,
  );
}

export function useDemoReports(area: DemoArea): DemoReport[] {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => reports[area],
    () => reports[area],
  );
}
