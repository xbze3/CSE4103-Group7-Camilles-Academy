'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Download, ExternalLink, FileImage, FileText, FolderCog, FolderOpen, Link2, Pencil, Plus, Replace, Search, Trash2, Upload } from 'lucide-react';
import { useDeferredValue, useRef, useState } from 'react';
import { DemoNotice } from '@/components/DemoNotice';
import { useMessages } from '@/components/Messages';
import { QueryBoundary } from '@/components/QueryBoundary';
import { Button } from '@/components/ui/Button';
import { Badge, EmptyState } from '@/components/ui/Feedback';
import { FilterInput, FilterSelect } from '@/components/ui/Form';
import { Modal } from '@/components/ui/Modal';
import { errorMessage } from '@/lib/api/client';
import type { Resource, ResourceCategory } from '@/lib/contracts/resources';
import { ACCEPT_ATTRIBUTE, validateUpload } from '@/lib/files';
import { fileSize, formatDate } from '@/lib/format';
import { openResource, removeResource, replaceResourceFile, resourceKeys, useCategories, useResources } from './api';
import { CategoryManager } from './CategoryManager';
import { ResourceForm, type ResourceFormMode } from './ResourceForm';

type GroupBy = 'category' | 'week';

/** Each kind of resource gets its own tint, as Moodle does, so a long list is easy to scan. */
function ResourceIcon({ resource }: { resource: Resource }) {
  const name = (resource.fileName ?? '').toLowerCase();
  let tint = 'bg-brand-50 text-brand-700';
  let icon = <FileText className="size-5" aria-hidden />;
  if (resource.kind === 'link') {
    tint = 'bg-indigo-50 text-indigo-700';
    icon = <Link2 className="size-5" aria-hidden />;
  } else if (/\.(jpe?g|png)$/.test(name)) {
    tint = 'bg-emerald-50 text-emerald-700';
    icon = <FileImage className="size-5" aria-hidden />;
  } else if (name.endsWith('.pdf')) {
    tint = 'bg-red-50 text-red-700';
  } else if (name.endsWith('.pptx')) {
    tint = 'bg-orange-50 text-orange-700';
  }
  return <span className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${tint}`}>{icon}</span>;
}

function ResourceRow({
  resource,
  teacher,
  archived,
  onEdit,
  onRemove,
  onReplace,
}: {
  resource: Resource;
  teacher: boolean;
  archived: boolean;
  onEdit: () => void;
  onRemove: () => void;
  onReplace: (file: File) => void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50/80">
      <ResourceIcon resource={resource} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-medium text-slate-900">{resource.title}</p>
          {!resource.published && <Badge tone="amber">Unpublished</Badge>}
          {resource.week && <Badge tone="blue">Week {resource.week}</Badge>}
        </div>
        {resource.description && <p className="text-sm text-slate-600">{resource.description}</p>}
        <p className="text-xs text-slate-500">
          {resource.kind === 'file' ? `${resource.fileName ?? 'File'}${resource.fileSize ? ` · ${fileSize(resource.fileSize)}` : ''}` : 'Link'}
          {resource.version > 1 && ` · version ${resource.version}`} · updated {formatDate(resource.updatedAt)}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-1">
        <Button variant="secondary" size="sm" onClick={() => openResource(resource)}>
          {resource.kind === 'link' ? <ExternalLink className="size-4" aria-hidden /> : <Download className="size-4" aria-hidden />}
          {resource.kind === 'link' ? 'Open' : 'Download'}
        </Button>
        {teacher && !archived && (
          <>
            <Button variant="ghost" size="sm" onClick={onEdit} aria-label={`Edit ${resource.title}`}>
              <Pencil className="size-4" />
            </Button>
            {resource.kind === 'file' && (
              <>
                <input
                  ref={picker}
                  type="file"
                  accept={ACCEPT_ATTRIBUTE}
                  className="hidden"
                  aria-label={`Replacement file for ${resource.title}`}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = '';
                    if (file) onReplace(file);
                  }}
                />
                <Button variant="ghost" size="sm" onClick={() => picker.current?.click()} aria-label={`Replace file of ${resource.title}`}>
                  <Replace className="size-4" />
                </Button>
              </>
            )}
            <Button variant="ghost" size="sm" onClick={onRemove} aria-label={`Remove ${resource.title}`}>
              <Trash2 className="size-4 text-red-600" />
            </Button>
          </>
        )}
      </div>
    </li>
  );
}

function groupResources(resources: Resource[], categories: ResourceCategory[], by: GroupBy): { key: string; title: string; items: Resource[] }[] {
  const groups = new Map<string, { key: string; title: string; order: number; items: Resource[] }>();
  for (const resource of resources) {
    let key: string;
    let title: string;
    let order: number;
    if (by === 'week') {
      key = resource.week ? `w${resource.week}` : 'none';
      title = resource.week ? `Week ${resource.week}` : 'No week';
      order = resource.week ?? 9999;
    } else {
      const index = categories.findIndex((category) => category.id === resource.categoryId);
      key = index >= 0 ? `c${categories[index].id}` : 'none';
      title = index >= 0 ? categories[index].name : 'Uncategorised';
      order = index >= 0 ? index : 9999;
    }
    const group = groups.get(key) ?? { key, title, order, items: [] };
    group.items.push(resource);
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => a.order - b.order);
}

/** Class resources (Design Spec screen 6): browse, search and download; teachers also manage them. */
export function ResourcesTab({ classId, role, archived = false }: { classId: number; role: 'teacher' | 'student'; archived?: boolean }) {
  const teacher = role === 'teacher';
  const queryClient = useQueryClient();
  const messages = useMessages();
  const [search, setSearch] = useState('');
  const q = useDeferredValue(search);
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [groupBy, setGroupBy] = useState<GroupBy>('category');
  const [form, setForm] = useState<ResourceFormMode | null>(null);
  const [managing, setManaging] = useState(false);
  const [removing, setRemoving] = useState<Resource | null>(null);

  const categories = useCategories(classId);
  const resources = useResources(classId, { q, categoryId }, teacher);

  async function act(action: () => Promise<unknown>, success: string) {
    try {
      await action();
      await queryClient.invalidateQueries({ queryKey: resourceKeys.all(classId) });
      messages.success(success);
    } catch (error) {
      messages.error(errorMessage(error));
    }
  }

  return (
    <div className="space-y-4">
      <DemoNotice area="resources" />

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <FilterInput label="Search resources" className="pl-8" type="search" placeholder="Search resources" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <FilterSelect label="Filter by category" value={categoryId ?? ''} onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : null)}>
          <option value="">All categories</option>
          {(categories.data ?? []).map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect label="Group by" value={groupBy} onChange={(e) => setGroupBy(e.target.value as GroupBy)}>
          <option value="category">Group by category</option>
          <option value="week">Group by week</option>
        </FilterSelect>
        {teacher && !archived && (
          <div className="ml-auto flex flex-wrap gap-2">
            <Button size="sm" onClick={() => setForm({ type: 'file' })}>
              <Upload className="size-4" aria-hidden /> Upload resource
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setForm({ type: 'link' })}>
              <Plus className="size-4" aria-hidden /> Add link
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setManaging(true)}>
              <FolderCog className="size-4" aria-hidden /> Manage categories
            </Button>
          </div>
        )}
      </div>

      <QueryBoundary query={resources}>
        {(items) => {
          if (items.length === 0) {
            return (
              <EmptyState icon={FolderOpen} title={q || categoryId ? 'No resources match' : 'No resources yet'}>
                {q || categoryId ? 'Try a different search or category.' : teacher ? 'Upload notes, worksheets or past papers, or add a link.' : 'Resources your teacher shares will appear here.'}
              </EmptyState>
            );
          }
          return (
            <div className="space-y-4">
              {groupResources(items, categories.data ?? [], groupBy).map((group) => (
                <section key={group.key} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card">
                  <h3 className="border-b border-slate-200 bg-slate-50/80 px-4 py-2.5 text-sm font-semibold text-slate-700">
                    {group.title} <span className="font-normal text-slate-500">({group.items.length})</span>
                  </h3>
                  <ul className="divide-y divide-slate-100">
                    {group.items.map((resource) => (
                      <ResourceRow
                        key={resource.id}
                        resource={resource}
                        teacher={teacher}
                        archived={archived}
                        onEdit={() => setForm({ type: 'edit', resource })}
                        onRemove={() => setRemoving(resource)}
                        onReplace={(file) => {
                          const problem = validateUpload(file);
                          if (problem) messages.error(problem);
                          else void act(() => replaceResourceFile(resource.id, file), 'File replaced. Students now get the new version.');
                        }}
                      />
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          );
        }}
      </QueryBoundary>

      {form && <ResourceForm classId={classId} categories={categories.data ?? []} mode={form} onClose={() => setForm(null)} />}
      {managing && <CategoryManager classId={classId} categories={categories.data ?? []} onClose={() => setManaging(false)} />}

      <Modal
        open={removing !== null}
        title="Remove this resource?"
        onClose={() => setRemoving(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRemoving(null)}>
              Keep it
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                const target = removing;
                setRemoving(null);
                if (target) void act(() => removeResource(target.id), 'Resource removed.');
              }}
            >
              Remove
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-700">
          “{removing?.title}” will no longer be shown to the class. The file is kept on record, not deleted.
        </p>
      </Modal>
    </div>
  );
}
