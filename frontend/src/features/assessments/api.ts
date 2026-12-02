import { useQueries, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import type { Assessment, AssessmentStatus, AssessmentSummary, Availability } from '@/lib/api/types';
import type { AssessmentPayload } from './payload';

export const assessmentKeys = {
  forClass: (classId: number, status?: AssessmentStatus) => ['assessments', 'class', classId, status ?? 'all'] as const,
  one: (id: number) => ['assessments', id] as const,
  mine: (availability: Availability | 'all') => ['assessments', 'mine', availability] as const,
};

export function useClassAssessments(classId: number, status?: AssessmentStatus) {
  return useQuery({
    queryKey: assessmentKeys.forClass(classId, status),
    queryFn: async () => (await api<AssessmentSummary[]>(`/classes/${classId}/assessments`, { query: { status } })).data,
  });
}

/** Tests of several classes at once (teacher dashboard and the Assessments screen). */
export function useAssessmentsForClasses(classIds: number[]) {
  const results = useQueries({
    queries: classIds.map((classId) => ({
      queryKey: assessmentKeys.forClass(classId),
      queryFn: async () => (await api<AssessmentSummary[]>(`/classes/${classId}/assessments`)).data,
    })),
  });
  return {
    isPending: results.some((result) => result.isPending),
    error: results.find((result) => result.isError)?.error ?? null,
    items: results.flatMap((result) => result.data ?? []),
  };
}

export function useAssessment(id: number) {
  return useQuery({
    queryKey: assessmentKeys.one(id),
    queryFn: async () => (await api<Assessment>(`/assessments/${id}`)).data,
  });
}

export function useMyAssessments(availability: Availability | 'all' = 'all') {
  return useQuery({
    queryKey: assessmentKeys.mine(availability),
    queryFn: async () => (await api<AssessmentSummary[]>('/me/assessments', { query: { availability } })).data,
  });
}

export async function createAssessment(classId: number, payload: AssessmentPayload): Promise<Assessment> {
  return (await api<Assessment>('/assessments', { method: 'POST', body: { classId, ...payload } })).data;
}

export async function updateAssessment(id: number, payload: Partial<AssessmentPayload>): Promise<Assessment> {
  return (await api<Assessment>(`/assessments/${id}`, { method: 'PATCH', body: payload })).data;
}

export async function publishAssessment(id: number): Promise<Assessment> {
  return (await api<Assessment>(`/assessments/${id}/publish`, { method: 'POST', body: {} })).data;
}

export async function closeAssessment(id: number): Promise<Assessment> {
  return (await api<Assessment>(`/assessments/${id}/close`, { method: 'POST', body: {} })).data;
}
