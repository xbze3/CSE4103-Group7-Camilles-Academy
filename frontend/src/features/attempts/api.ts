import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import type { AnswerValue, Attempt } from '@/lib/api/types';

export const attemptKeys = {
  one: (id: number) => ['attempts', id] as const,
};

/** Received-at is kept with the attempt so the timer can correct for the device clock. */
export interface LoadedAttempt {
  attempt: Attempt;
  receivedAt: number;
}

async function load(id: number): Promise<LoadedAttempt> {
  const { data } = await api<Attempt>(`/attempts/${id}`);
  return { attempt: data, receivedAt: Date.now() };
}

export function useAttempt(id: number) {
  return useQuery({
    queryKey: attemptKeys.one(id),
    queryFn: () => load(id),
    staleTime: Infinity,
  });
}

/** Starts a new attempt, or returns the one already in progress. */
export async function startAttempt(assessmentId: number): Promise<Attempt> {
  return (await api<Attempt>(`/assessments/${assessmentId}/attempts`, { method: 'POST' })).data;
}

export async function saveAnswers(attemptId: number, responses: { questionId: number; answer: AnswerValue }[]): Promise<LoadedAttempt> {
  const { data } = await api<Attempt>(`/attempts/${attemptId}/responses`, { method: 'PATCH', body: { responses } });
  return { attempt: data, receivedAt: Date.now() };
}

export async function submitAttempt(attemptId: number): Promise<LoadedAttempt> {
  const { data } = await api<Attempt>(`/attempts/${attemptId}/submit`, { method: 'POST', body: { confirm: true } });
  return { attempt: data, receivedAt: Date.now() };
}
