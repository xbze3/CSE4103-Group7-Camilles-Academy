import { ApiError } from '@/lib/api/client';
import type { Resource, ResourceCategory, ResourceInput } from '@/lib/contracts/resources';
import { validateUpload } from '@/lib/files';

// In-memory stand-in for the resources endpoints. It follows src/lib/contracts/resources.ts and resets on refresh.

let nextId = 1000;
const categories = new Map<number, ResourceCategory[]>();
const resources = new Map<number, Resource[]>();
const files = new Map<number, File>();

const nowIso = () => new Date().toISOString();
const pause = () => new Promise((resolve) => setTimeout(resolve, 120));
const notFound = () => new ApiError(404, 'NOT_FOUND', 'That resource could not be found.');
const invalid = (message: string) => new ApiError(400, 'VALIDATION_ERROR', message);

function seed(classId: number) {
  if (categories.has(classId)) return;
  const make = (name: string): ResourceCategory => ({ id: nextId++, classId, name });
  const [notes, worksheets, papers] = [make('Notes'), make('Worksheets'), make('Past papers')];
  categories.set(classId, [notes, worksheets, papers]);
  const link = (title: string, url: string, categoryId: number, week: number, description: string): Resource => ({
    id: nextId++,
    classId,
    title,
    description,
    kind: 'link',
    url,
    fileName: null,
    fileSize: null,
    categoryId,
    week,
    published: true,
    version: 1,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  });
  resources.set(classId, [
    link('Introduction to the topic (video)', 'https://www.youtube.com/', notes.id, 1, 'A short revision video to watch before the first lesson.'),
    link('Practice questions', 'https://www.khanacademy.org/', worksheets.id, 2, 'Extra practice, with worked answers.'),
    link('CSEC past papers', 'https://www.cxc.org/', papers.id, 3, 'Official past papers for exam practice.'),
  ]);
}

function categoriesOf(classId: number): ResourceCategory[] {
  seed(classId);
  return categories.get(classId)!;
}

function resourcesOf(classId: number): Resource[] {
  seed(classId);
  return resources.get(classId)!;
}

function find(id: number): { list: Resource[]; resource: Resource } {
  for (const list of resources.values()) {
    const resource = list.find((item) => item.id === id);
    if (resource) return { list, resource };
  }
  throw notFound();
}

export const demoResources = {
  async listCategories(classId: number): Promise<ResourceCategory[]> {
    await pause();
    return [...categoriesOf(classId)];
  },

  async createCategory(classId: number, name: string): Promise<ResourceCategory> {
    await pause();
    const clean = name.trim();
    if (!clean) throw invalid('Enter a category name.');
    if (categoriesOf(classId).some((item) => item.name.toLowerCase() === clean.toLowerCase())) throw invalid('A category with that name already exists.');
    const category = { id: nextId++, classId, name: clean };
    categoriesOf(classId).push(category);
    return category;
  },

  async renameCategory(classId: number, id: number, name: string): Promise<ResourceCategory> {
    await pause();
    const clean = name.trim();
    if (!clean) throw invalid('Enter a category name.');
    const category = categoriesOf(classId).find((item) => item.id === id);
    if (!category) throw notFound();
    if (categoriesOf(classId).some((item) => item.id !== id && item.name.toLowerCase() === clean.toLowerCase())) throw invalid('A category with that name already exists.');
    category.name = clean;
    return category;
  },

  /** Deleting a category keeps its resources: they become uncategorised. */
  async deleteCategory(classId: number, id: number): Promise<void> {
    await pause();
    const list = categoriesOf(classId);
    const index = list.findIndex((item) => item.id === id);
    if (index < 0) throw notFound();
    list.splice(index, 1);
    for (const resource of resourcesOf(classId)) if (resource.categoryId === id) resource.categoryId = null;
  },

  async list(classId: number, options: { q?: string; categoryId?: number; includeUnpublished: boolean }): Promise<Resource[]> {
    await pause();
    const q = options.q?.trim().toLowerCase();
    return resourcesOf(classId)
      .filter((item) => options.includeUnpublished || item.published)
      .filter((item) => !options.categoryId || item.categoryId === options.categoryId)
      .filter((item) => !q || `${item.title} ${item.description ?? ''} ${item.fileName ?? ''}`.toLowerCase().includes(q))
      .map((item) => ({ ...item }));
  },

  async create(classId: number, input: ResourceInput): Promise<Resource> {
    await pause();
    if (!input.title.trim()) throw invalid('Enter a title.');
    if (input.kind === 'file') {
      if (!input.file) throw invalid('Choose a file to upload.');
      const problem = validateUpload(input.file);
      if (problem) throw invalid(problem);
    } else if (!input.url || !/^https?:\/\//i.test(input.url)) {
      throw invalid('Enter a link that starts with http:// or https://.');
    }
    const resource: Resource = {
      id: nextId++,
      classId,
      title: input.title.trim(),
      description: input.description?.trim() || null,
      kind: input.kind,
      url: input.kind === 'link' ? (input.url ?? null) : null,
      fileName: input.file?.name ?? null,
      fileSize: input.file?.size ?? null,
      categoryId: input.categoryId ?? null,
      week: input.week ?? null,
      published: input.published,
      version: 1,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    resourcesOf(classId).unshift(resource);
    if (input.kind === 'file' && input.file) files.set(resource.id, input.file);
    return { ...resource };
  },

  async update(id: number, patch: Partial<Pick<Resource, 'title' | 'description' | 'categoryId' | 'week' | 'published' | 'url'>>): Promise<Resource> {
    await pause();
    const { resource } = find(id);
    if (patch.title !== undefined && !patch.title.trim()) throw invalid('Enter a title.');
    Object.assign(resource, patch, { updatedAt: nowIso() });
    return { ...resource };
  },

  /** Removed resources are hidden, not deleted. */
  async remove(id: number): Promise<void> {
    await pause();
    const { list, resource } = find(id);
    list.splice(list.indexOf(resource), 1);
    files.delete(id);
  },

  async replaceFile(id: number, file: File): Promise<Resource> {
    await pause();
    const { resource } = find(id);
    if (resource.kind !== 'file') throw invalid('Only uploaded files can be replaced.');
    const problem = validateUpload(file);
    if (problem) throw invalid(problem);
    files.set(id, file);
    Object.assign(resource, { fileName: file.name, fileSize: file.size, version: resource.version + 1, updatedAt: nowIso() });
    return { ...resource };
  },

  file(id: number): File | null {
    return files.get(id) ?? null;
  },
};
