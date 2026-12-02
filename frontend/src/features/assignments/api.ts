import { useQueries, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import type { Assignment, AssignmentInput, StudentGrade, Submission } from '@/lib/contracts/assignments';
import { demoAssignments } from '@/lib/demo/assignments';
import { isDemo, withFallback } from '@/lib/fallback';

export interface Viewer {
  role: 'teacher' | 'student';
  id: number;
}

export const assignmentKeys = {
  all: ['assignments'] as const,
  list: (classId: number, teacher: boolean) => ['assignments', 'list', classId, teacher] as const,
  submissions: (assignmentId: number, viewer: Viewer) => ['assignments', 'submissions', assignmentId, viewer.role, viewer.id] as const,
  grades: (studentId: number) => ['assignments', 'grades', studentId] as const,
};

export function useAssignments(classId: number, className: string, teacher: boolean) {
  return useQuery({
    queryKey: assignmentKeys.list(classId, teacher),
    queryFn: () =>
      withFallback(
        'assignments',
        async () => (await api<Assignment[]>(`/classes/${classId}/assignments`)).data,
        () => demoAssignments.list(classId, className, { includeDrafts: teacher }),
        { probe: 'GET /classes/:classId/assignments' },
      ),
  });
}

/** Assignments of several classes at once (dashboard timelines). Shares the cache with useAssignments. */
export function useAssignmentsForClasses(classes: { id: number; name: string }[], teacher: boolean) {
  const results = useQueries({
    queries: classes.map((item) => ({
      queryKey: assignmentKeys.list(item.id, teacher),
      queryFn: () =>
        withFallback(
          'assignments',
          async () => (await api<Assignment[]>(`/classes/${item.id}/assignments`)).data,
          () => demoAssignments.list(item.id, item.name, { includeDrafts: teacher }),
          { probe: 'GET /classes/:classId/assignments' },
        ),
    })),
  });
  return {
    isPending: results.some((result) => result.isPending),
    items: results.flatMap((result, index) => (result.data ?? []).map((assignment) => ({ assignment, className: classes[index].name }))),
  };
}

export function useSubmissions(assignmentId: number, viewer: Viewer) {
  return useQuery({
    queryKey: assignmentKeys.submissions(assignmentId, viewer),
    queryFn: () =>
      withFallback(
        'assignments',
        async () => (await api<Submission[]>(`/assignments/${assignmentId}/submissions`)).data,
        () => demoAssignments.listSubmissions(assignmentId, viewer),
        { probe: 'GET /assignments/:id/submissions' },
      ),
  });
}

export const createAssignment = (classId: number, className: string, input: AssignmentInput) =>
  withFallback(
    'assignments',
    async () => (await api<Assignment>(`/classes/${classId}/assignments`, { method: 'POST', body: input })).data,
    () => demoAssignments.create(classId, className, input),
  );

/** The reserved route is PATCH /classes/:classId/assignments, so the assignment id travels in the body. */
export const updateAssignment = (classId: number, id: number, patch: Partial<AssignmentInput>) =>
  withFallback(
    'assignments',
    async () => (await api<Assignment>(`/classes/${classId}/assignments`, { method: 'PATCH', body: { id, ...patch } })).data,
    () => demoAssignments.update(id, patch),
  );

export const submitWork = (assignmentId: number, file: File, actor: { id: number; name: string }) => {
  const form = new FormData();
  form.append('file', file);
  return withFallback(
    'assignments',
    async () => (await api<Submission>(`/assignments/${assignmentId}/submissions`, { method: 'POST', form })).data,
    () => demoAssignments.submit(assignmentId, file, actor),
  );
};

export const gradeSubmission = (submissionId: number, input: { marks: number; feedback: string }) =>
  withFallback(
    'assignments',
    async () => (await api<Submission>(`/submissions/${submissionId}/grade`, { method: 'PUT', body: input })).data,
    () => demoAssignments.grade(submissionId, input),
  );

export const releaseMarks = (assignmentId: number) =>
  withFallback(
    'assignments',
    async () => (await api<{ released: number }>(`/assignments/${assignmentId}/grades/release`, { method: 'POST', body: {} })).data,
    () => demoAssignments.release(assignmentId),
  );

export function useMyGrades(studentId: number) {
  return useQuery({
    queryKey: assignmentKeys.grades(studentId),
    queryFn: () =>
      withFallback(
        'assignments',
        async () => (await api<StudentGrade[]>('/me/grades')).data,
        () => demoAssignments.myGrades(studentId),
        { probe: 'GET /me/grades' },
      ),
  });
}

/** Downloads a submission through the authorised endpoint (a saved blob in demo mode). */
export function downloadSubmission(submission: Pick<Submission, 'id' | 'fileName'>) {
  if (isDemo('assignments')) {
    const file = demoAssignments.file(submission.id);
    if (!file) return;
    const url = URL.createObjectURL(file);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = submission.fileName;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return;
  }
  window.open(`/api/submissions/${submission.id}/download`, '_blank', 'noopener');
}
