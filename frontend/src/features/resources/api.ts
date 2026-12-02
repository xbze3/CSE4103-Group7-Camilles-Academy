import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { resourceFormData, type Resource, type ResourceCategory, type ResourceInput } from '@/lib/contracts/resources';
import { demoResources } from '@/lib/demo/resources';
import { isDemo, withFallback } from '@/lib/fallback';

export const resourceKeys = {
  list: (classId: number, q: string, categoryId: number | null, teacher: boolean) => ['resources', classId, 'list', q, categoryId, teacher] as const,
  categories: (classId: number) => ['resources', classId, 'categories'] as const,
  all: (classId: number) => ['resources', classId] as const,
};

export function useResources(classId: number, filters: { q: string; categoryId: number | null }, teacher: boolean) {
  return useQuery({
    queryKey: resourceKeys.list(classId, filters.q, filters.categoryId, teacher),
    queryFn: () =>
      withFallback(
        'resources',
        async () => (await api<Resource[]>(`/classes/${classId}/resources`, { query: { q: filters.q, categoryId: filters.categoryId ?? undefined } })).data,
        () => demoResources.list(classId, { q: filters.q, categoryId: filters.categoryId ?? undefined, includeUnpublished: teacher }),
        { probe: 'GET /classes/:classId/resources' },
      ),
  });
}

export function useCategories(classId: number) {
  return useQuery({
    queryKey: resourceKeys.categories(classId),
    queryFn: () =>
      withFallback(
        'resources',
        async () => (await api<ResourceCategory[]>(`/classes/${classId}/categories`)).data,
        () => demoResources.listCategories(classId),
        { probe: 'GET /classes/:classId/categories' },
      ),
  });
}

export const createResource = (classId: number, input: ResourceInput) =>
  withFallback(
    'resources',
    async () => (await api<Resource>(`/classes/${classId}/resources`, { method: 'POST', form: resourceFormData(input) })).data,
    () => demoResources.create(classId, input),
  );

export const updateResource = (id: number, patch: Partial<Pick<Resource, 'title' | 'description' | 'categoryId' | 'week' | 'published' | 'url'>>) =>
  withFallback(
    'resources',
    async () => (await api<Resource>(`/resources/${id}`, { method: 'PATCH', body: patch })).data,
    () => demoResources.update(id, patch),
  );

export const removeResource = (id: number) =>
  withFallback(
    'resources',
    async () => {
      await api(`/resources/${id}`, { method: 'DELETE' });
    },
    () => demoResources.remove(id),
  );

export const replaceResourceFile = (id: number, file: File) => {
  const form = new FormData();
  form.append('file', file);
  return withFallback(
    'resources',
    async () => (await api<Resource>(`/resources/${id}/file`, { method: 'PUT', form })).data,
    () => demoResources.replaceFile(id, file),
  );
};

export const createCategory = (classId: number, name: string) =>
  withFallback(
    'resources',
    async () => (await api<ResourceCategory>(`/classes/${classId}/categories`, { method: 'POST', body: { name } })).data,
    () => demoResources.createCategory(classId, name),
  );

export const renameCategory = (classId: number, id: number, name: string) =>
  withFallback(
    'resources',
    async () => (await api<ResourceCategory>(`/classes/${classId}/categories/${id}`, { method: 'PATCH', body: { name } })).data,
    () => demoResources.renameCategory(classId, id, name),
  );

export const deleteCategory = (classId: number, id: number) =>
  withFallback(
    'resources',
    async () => {
      await api(`/classes/${classId}/categories/${id}`, { method: 'DELETE' });
    },
    () => demoResources.deleteCategory(classId, id),
  );

/** Opens a link, or downloads a file through the authorised endpoint (a saved blob in demo mode). */
export function openResource(resource: Resource) {
  if (resource.kind === 'link') {
    // Only web links are opened, so stored data can never launch a script or another scheme.
    if (resource.url && /^https?:\/\//i.test(resource.url)) window.open(resource.url, '_blank', 'noopener,noreferrer');
    return;
  }
  if (isDemo('resources')) {
    const file = demoResources.file(resource.id);
    if (!file) return;
    const url = URL.createObjectURL(file);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = resource.fileName ?? file.name;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return;
  }
  window.open(`/api/resources/${resource.id}/download`, '_blank', 'noopener');
}
