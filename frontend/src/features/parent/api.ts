import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import type { GuardianLink } from '@/lib/api/types';
import type { StudentGrade } from '@/lib/contracts/assignments';
import { demoAssignments } from '@/lib/demo/assignments';
import { withFallback } from '@/lib/fallback';

/** The children an administrator has verified for this parent or guardian. Nobody else is ever listed. */
export function useChildren() {
  return useQuery({
    queryKey: ['parent', 'children'],
    queryFn: async () => {
      const { data } = await api<GuardianLink[]>('/parent-links', { query: { pageSize: 100 } });
      return data.filter((link) => link.status === 'verified');
    },
  });
}

/** Released marks only. The key starts with "assignments" so re-checking the backend refreshes it. */
export function useChildResults(studentId: number) {
  return useQuery({
    queryKey: ['assignments', 'results', studentId],
    queryFn: () =>
      withFallback(
        'assignments',
        async () => (await api<StudentGrade[]>(`/students/${studentId}/results`)).data,
        () => demoAssignments.myGrades(studentId),
        { probe: 'GET /students/:studentId/results' },
      ),
  });
}
