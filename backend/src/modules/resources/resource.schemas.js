import { z } from 'zod';

const id = z.coerce.number().int().positive();
const title = z.string().trim().min(1, 'Enter a title.').max(200);
const description = z.string().trim().max(5000).nullable();
const week = z.coerce.number().int().min(1).max(52).nullable();
/** Links must be web addresses, so stored data can never open a script or another scheme. */
const url = z
  .string()
  .trim()
  .max(2000)
  .refine((value) => /^https?:\/\/\S+$/i.test(value), 'Enter a link that starts with http:// or https://.');
const boolString = z.enum(['true', 'false']).transform((value) => value === 'true');

/** Multipart form fields arrive as strings (see resourceFormData in the frontend). */
export const createResourceBody = z.object({
  title,
  kind: z.enum(['file', 'link']),
  description: z.string().trim().max(5000).optional(),
  url: url.optional(),
  categoryId: id.optional(),
  week: z.coerce.number().int().min(1).max(52).optional(),
  published: boolString.default(false),
});

export const updateResourceBody = z
  .strictObject({
    title: title.optional(),
    description: description.optional(),
    categoryId: id.nullable().optional(),
    week: week.optional(),
    published: z.boolean().optional(),
    url: url.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: 'Provide at least one field to change.' });

export const listQuery = z.object({
  q: z.string().trim().max(100).optional(),
  categoryId: id.optional(),
});

export const categoryBody = z.strictObject({ name: z.string().trim().min(1, 'Enter a category name.').max(100) });
export const classIdParam = z.object({ classId: id });
export const classCategoryParams = z.object({ classId: id, id });
