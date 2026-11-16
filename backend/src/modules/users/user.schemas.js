import { z } from 'zod';
import { paginationQuery } from '../../lib/pagination.js';
import { ALL_ROLES } from '../access/roles.js';
import { newPassword } from '../auth/auth.schemas.js';

const name = z.string().trim().min(1, 'Name is required.').max(150);
const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address.')).pipe(z.string().max(254));
const role = z.enum(ALL_ROLES);
const campusId = z.coerce.number().int().positive();

export const createUserBody = z.strictObject({
  name,
  email,
  role,
  campusId,
  academyWide: z.boolean().optional(),
  temporaryPassword: newPassword.optional(),
});

export const updateUserBody = z
  .strictObject({
    name: name.optional(),
    email: email.optional(),
    role: role.optional(),
    campusId: campusId.optional(),
    status: z.enum(['active', 'inactive']).optional(),
    academyWide: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: 'Provide at least one field to change.' });

export const listUsersQuery = z.object({
  ...paginationQuery,
  role: role.optional(),
  campusId: campusId.optional(),
  status: z.enum(['active', 'inactive']).optional(),
  q: z.string().trim().min(1).max(100).optional(),
});

export const resetPasswordBody = z.strictObject({
  temporaryPassword: newPassword.optional(),
});

export const grantCampusAccessBody = z.strictObject({
  campusId,
  accessRole: z.enum(['admin', 'teacher', 'student']),
});

export const campusAccessParams = z.object({
  id: z.coerce.number().int().positive(),
  accessId: z.coerce.number().int().positive(),
});
