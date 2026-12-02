import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import type { GuardianLink } from '@/lib/api/types';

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

