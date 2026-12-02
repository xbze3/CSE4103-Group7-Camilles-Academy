import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import type { LoadedAttempt } from '@/features/attempts/api';
import type { AssessmentResults, Attempt, Gradebook, MarkingQueueItem, Result } from '@/lib/api/types';

export const gradingKeys = {
  queue: ['grading', 'queue'] as const,
  results: (assessmentId: number) => ['grading', 'results', assessmentId] as const,
  gradebook: (classId: number) => ['grading', 'gradebook', classId] as const,
  mine: ['grading', 'mine'] as const,
  student: (studentId: number) => ['grading', 'student', studentId] as const,
};

export function useMarkingQueue() {
  return useQuery({ queryKey: gradingKeys.queue, queryFn: async () => (await api<MarkingQueueItem[]>('/grading/queue')).data });
}

export function useAssessmentResults(assessmentId: number) {
  return useQuery({
    queryKey: gradingKeys.results(assessmentId),
    queryFn: async () => (await api<AssessmentResults>(`/assessments/${assessmentId}/results`)).data,
  });
}

export function useGradebook(classId: number) {
  return useQuery({ queryKey: gradingKeys.gradebook(classId), queryFn: async () => (await api<Gradebook>(`/classes/${classId}/gradebook`)).data });
}

export function useMyResults() {
  return useQuery({ queryKey: gradingKeys.mine, queryFn: async () => (await api<Result[]>('/me/grades')).data });
}

export function useStudentResults(studentId: number) {
  return useQuery({ queryKey: gradingKeys.student(studentId), queryFn: async () => (await api<Result[]>(`/students/${studentId}/results`)).data });
}

export interface MarkInput {
  responses: { questionId: number; marks: number; feedback?: string | null }[];
  feedback?: string | null;
}

export async function markAttempt(attemptId: number, input: MarkInput): Promise<LoadedAttempt> {
  const { data } = await api<Attempt>(`/attempts/${attemptId}/marks`, { method: 'PUT', body: input });
  return { attempt: data, receivedAt: Date.now() };
}

export async function releaseTestResults(assessmentId: number) {
  return (await api<{ published: number; stillNeedMarking: number }>('/grades/publish', { method: 'POST', body: { assessmentId } })).data;
}

export async function releaseManualColumn(classId: number, title: string) {
  return (await api<{ published: number }>('/grades/publish', { method: 'POST', body: { classId, title } })).data;
}

export async function addManualGrade(classId: number, input: { studentId: number; title: string; maxMarks: number; marks: number; feedback?: string | null }) {
  return (await api(`/classes/${classId}/grades/manual`, { method: 'POST', body: input })).data;
}

export async function grantException(
  assessmentId: number,
  input: { studentId: number; opensAt?: string | null; closesAt?: string | null; extraAttempts?: number; reason: string },
) {
  return (await api(`/assessments/${assessmentId}/exceptions`, { method: 'POST', body: input })).data;
}
