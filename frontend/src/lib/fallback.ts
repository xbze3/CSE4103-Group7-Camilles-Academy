import { useSyncExternalStore } from 'react';
import { ApiError } from './api/client';

/**
 * Resources and assignments are still `501` placeholders in the backend. Until they are built,
 * the screens call the real endpoint first and fall back to an in-memory demo with the same
 * contract. Once the backend answers, nothing here triggers and the real data is used.
 */
export type DemoArea = 'resources' | 'assignments';

const flags: Record<DemoArea, boolean> = { resources: false, assignments: false };
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

export function isDemo(area: DemoArea): boolean {
  return flags[area];
}

export function resetDemoFlags() {
  flags.resources = false;
  flags.assignments = false;
  emit();
}

/** Only "this endpoint does not exist yet" switches to demo data; real answers are never hidden. */
export function shouldFallback(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 501 || error.code === 'NOT_IMPLEMENTED' || error.code === 'ROUTE_NOT_FOUND');
}

export async function withFallback<T>(area: DemoArea, real: () => Promise<T>, demo: () => Promise<T> | T): Promise<T> {
  if (flags[area]) return demo();
  try {
    return await real();
  } catch (error) {
    if (!shouldFallback(error)) throw error;
    flags[area] = true;
    emit();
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
