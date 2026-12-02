// Contract for the resource endpoints (Design Specifications 3.2.4), for whoever builds the backend module.
//
//   GET    /api/classes/:classId/resources?q=&categoryId=   -> { data: Resource[] }   teacher: all, student: published only
//   POST   /api/classes/:classId/resources                  -> 201 { data: Resource } multipart/form-data, see resourceFormData
//   PATCH  /api/resources/:id                               -> { data: Resource }     JSON: any of title, description, categoryId, week, published, url
//   DELETE /api/resources/:id                               -> 204                    hides the resource, does not delete the file
//   PUT    /api/resources/:id/file                          -> { data: Resource }     multipart field "file"; version increases
//   GET    /api/resources/:id/download                      -> the file (or a redirect to a short-lived link), enrolled students and the teacher
//   GET    /api/classes/:classId/categories                 -> { data: ResourceCategory[] }
//   POST   /api/classes/:classId/categories                 -> 201 { data: ResourceCategory }   JSON { name }
//   PATCH  /api/classes/:classId/categories/:id             -> { data: ResourceCategory }       JSON { name }
//   DELETE /api/classes/:classId/categories/:id             -> 204   its resources move to "Uncategorised" (categoryId null)

export interface ResourceCategory {
  id: number;
  classId: number;
  name: string;
}

export interface Resource {
  id: number;
  classId: number;
  title: string;
  description: string | null;
  kind: 'file' | 'link';
  /** Set for links only. Files are fetched through the download endpoint. */
  url: string | null;
  fileName: string | null;
  fileSize: number | null;
  categoryId: number | null;
  week: number | null;
  published: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface ResourceInput {
  title: string;
  description?: string;
  kind: 'file' | 'link';
  url?: string;
  file?: File;
  categoryId?: number | null;
  week?: number | null;
  published: boolean;
}

/** Multipart body for POST /classes/:classId/resources. Only the fields that apply are sent. */
export function resourceFormData(input: ResourceInput): FormData {
  const form = new FormData();
  form.append('title', input.title.trim());
  form.append('kind', input.kind);
  form.append('published', String(input.published));
  if (input.description?.trim()) form.append('description', input.description.trim());
  if (input.categoryId) form.append('categoryId', String(input.categoryId));
  if (input.week) form.append('week', String(input.week));
  if (input.kind === 'link' && input.url) form.append('url', input.url.trim());
  if (input.kind === 'file' && input.file) form.append('file', input.file);
  return form;
}
