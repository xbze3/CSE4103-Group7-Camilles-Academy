'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Check, Pencil, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { useMessages } from '@/components/Messages';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Feedback';
import { controlClass } from '@/components/ui/Form';
import { Modal } from '@/components/ui/Modal';
import { errorMessage } from '@/lib/api/client';
import type { ResourceCategory } from '@/lib/contracts/resources';
import { createCategory, deleteCategory, renameCategory, resourceKeys } from './api';

/** Create, rename and delete categories. Deleting one keeps its resources, as Uncategorised. */
export function CategoryManager({ classId, categories, onClose }: { classId: number; categories: ResourceCategory[]; onClose: () => void }) {
  const queryClient = useQueryClient();
  const messages = useMessages();
  const [name, setName] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<unknown>, success: string) {
    setBusy(true);
    setError(null);
    try {
      await action();
      await queryClient.invalidateQueries({ queryKey: resourceKeys.all(classId) });
      messages.success(success);
      return true;
    } catch (failure) {
      setError(errorMessage(failure));
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open title="Manage categories" onClose={onClose} footer={<Button onClick={onClose}>Done</Button>}>
      <div className="space-y-4">
        {error && <Alert tone="error">{error}</Alert>}
        <form
          className="flex gap-2"
          onSubmit={async (event) => {
            event.preventDefault();
            if (await run(() => createCategory(classId, name), 'Category added.')) setName('');
          }}
        >
          <input className={controlClass} aria-label="New category name" placeholder="New category, for example Week 3 notes" value={name} onChange={(e) => setName(e.target.value)} />
          <Button type="submit" disabled={!name.trim() || busy}>
            Add
          </Button>
        </form>

        {categories.length === 0 ? (
          <p className="text-sm text-slate-500">No categories yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-md border border-slate-200">
            {categories.map((category) => (
              <li key={category.id} className="flex items-center gap-2 px-3 py-2">
                {editingId === category.id ? (
                  <>
                    <input className={controlClass} aria-label={`Rename ${category.name}`} value={editName} onChange={(e) => setEditName(e.target.value)} autoFocus />
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label="Save name"
                      disabled={!editName.trim() || busy}
                      onClick={async () => {
                        if (await run(() => renameCategory(classId, category.id, editName), 'Category renamed.')) setEditingId(null);
                      }}
                    >
                      <Check className="size-4" />
                    </Button>
                    <Button variant="ghost" size="sm" aria-label="Cancel rename" onClick={() => setEditingId(null)}>
                      <X className="size-4" />
                    </Button>
                  </>
                ) : (
                  <>
                    <span className="flex-1 text-sm text-slate-800">{category.name}</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Rename ${category.name}`}
                      onClick={() => {
                        setEditingId(category.id);
                        setEditName(category.name);
                      }}
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Delete ${category.name}`}
                      disabled={busy}
                      onClick={() => {
                        if (window.confirm(`Delete "${category.name}"? Its resources are kept and move to Uncategorised.`)) {
                          void run(() => deleteCategory(classId, category.id), 'Category deleted. Its resources are now uncategorised.');
                        }
                      }}
                    >
                      <Trash2 className="size-4 text-red-600" />
                    </Button>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}
