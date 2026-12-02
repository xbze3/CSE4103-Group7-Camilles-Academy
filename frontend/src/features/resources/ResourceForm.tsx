'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useMessages } from '@/components/Messages';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Feedback';
import { CheckboxField, Field, SelectField, TextAreaField, TextField, controlClass } from '@/components/ui/Form';
import { Modal } from '@/components/ui/Modal';
import { errorMessage } from '@/lib/api/client';
import type { Resource, ResourceCategory } from '@/lib/contracts/resources';
import { ACCEPT_ATTRIBUTE, ACCEPTED_TYPES_LABEL, MAX_UPLOAD_MB, validateUpload } from '@/lib/files';
import { fileSize } from '@/lib/format';
import { createResource, resourceKeys, updateResource } from './api';

export type ResourceFormMode = { type: 'file' } | { type: 'link' } | { type: 'edit'; resource: Resource };

interface Props {
  classId: number;
  categories: ResourceCategory[];
  mode: ResourceFormMode;
  onClose: () => void;
}

function validUrl(value: string): boolean {
  try {
    const url = new URL(value.trim());
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

/** Upload a file, add a link, or edit a resource (Design Spec screen 7). Mount it only while open. */
export function ResourceForm({ classId, categories, mode, onClose }: Props) {
  const queryClient = useQueryClient();
  const messages = useMessages();
  const editing = mode.type === 'edit' ? mode.resource : null;
  const kind = editing ? editing.kind : mode.type === 'link' ? 'link' : 'file';

  const [title, setTitle] = useState(editing?.title ?? '');
  const [description, setDescription] = useState(editing?.description ?? '');
  const [categoryId, setCategoryId] = useState(editing?.categoryId ? String(editing.categoryId) : '');
  const [week, setWeek] = useState(editing?.week ? String(editing.week) : '');
  const [url, setUrl] = useState(editing?.url ?? '');
  const [file, setFile] = useState<File | null>(null);
  const [published, setPublished] = useState(editing?.published ?? true);
  const [errors, setErrors] = useState<{ title?: string; url?: string; file?: string }>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function chooseFile(next: File | null) {
    setFile(next);
    setErrors((current) => ({ ...current, file: next ? (validateUpload(next) ?? undefined) : undefined }));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const found: typeof errors = {};
    if (!title.trim()) found.title = 'Enter a title.';
    if (kind === 'link' && !validUrl(url)) found.url = 'Enter a link that starts with http:// or https://.';
    if (kind === 'file' && !editing) {
      if (!file) found.file = 'Choose a file to upload.';
      else found.file = validateUpload(file) ?? undefined;
    }
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;

    setBusy(true);
    setFailure(null);
    try {
      const common = {
        description: description.trim() || null,
        categoryId: categoryId ? Number(categoryId) : null,
        week: week ? Number(week) : null,
        published,
      };
      if (editing) {
        await updateResource(editing.id, { title: title.trim(), ...common, ...(kind === 'link' ? { url: url.trim() } : {}) });
        messages.success('Resource updated.');
      } else {
        await createResource(classId, {
          title,
          description,
          kind,
          url: kind === 'link' ? url : undefined,
          file: kind === 'file' ? (file ?? undefined) : undefined,
          categoryId: common.categoryId,
          week: common.week,
          published,
        });
        messages.success(published ? 'Resource added and shared with the class.' : 'Resource saved as unpublished.');
      }
      await queryClient.invalidateQueries({ queryKey: resourceKeys.all(classId) });
      onClose();
    } catch (error) {
      setFailure(errorMessage(error));
      setBusy(false);
    }
  }

  const heading = editing ? 'Edit resource' : kind === 'link' ? 'Add a link' : 'Upload a resource';

  return (
    <Modal
      open
      wide
      title={heading}
      onClose={busy ? () => undefined : onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" form="resource-form" loading={busy}>
            {editing ? 'Save changes' : kind === 'link' ? 'Add link' : 'Upload'}
          </Button>
        </>
      }
    >
      <form id="resource-form" onSubmit={submit} className="space-y-4" noValidate>
        {failure && <Alert tone="error">{failure}</Alert>}
        <TextField label="Title" required value={title} onChange={(e) => setTitle(e.target.value)} error={errors.title} maxLength={200} />
        <TextAreaField label="Description" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />

        {kind === 'link' ? (
          <TextField label="Link" required type="url" placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} error={errors.url} hint="For example a YouTube video or a website." />
        ) : (
          !editing && (
            <Field label="File" required error={errors.file} hint={`${ACCEPTED_TYPES_LABEL}, up to ${MAX_UPLOAD_MB} MB.`}>
              {({ id, describedBy, invalid }) => (
                <input
                  id={id}
                  type="file"
                  accept={ACCEPT_ATTRIBUTE}
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                  className={controlClass}
                  onChange={(event) => chooseFile(event.target.files?.[0] ?? null)}
                />
              )}
            </Field>
          )
        )}
        {file && !errors.file && (
          <p className="-mt-2 text-xs text-slate-500">
            {file.name} · {fileSize(file.size)}
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label="Category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="">Uncategorised</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </SelectField>
          <TextField label="Week" type="number" min={1} max={52} value={week} onChange={(e) => setWeek(e.target.value)} hint="Optional." />
        </div>

        <CheckboxField
          label="Share with the class now"
          hint="Untick to save it as unpublished. Students cannot see unpublished resources."
          checked={published}
          onChange={(e) => setPublished(e.target.checked)}
        />

        {busy && (
          <div role="progressbar" aria-label="Uploading" className="space-y-1">
            <div className="h-1.5 overflow-hidden rounded bg-slate-200">
              <div className="h-full w-full animate-pulse bg-brand-600" />
            </div>
            <p className="text-xs text-slate-500">{kind === 'file' ? 'Uploading…' : 'Saving…'}</p>
          </div>
        )}
      </form>
    </Modal>
  );
}
