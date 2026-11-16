import { ROLE_CODES } from '../access/roles.js';

/**
 * Builds a user code such as DIA-STU-26-0042: campus code, role code, two-digit year of
 * account creation and a per campus/role/year sequence number (Design Spec 3.2.2.3).
 */
export function formatUserCode({ campusCode, role, year, sequence }) {
  const roleCode = ROLE_CODES[role];
  if (!roleCode) throw new Error(`Unknown role "${role}"`);
  const yy = String(year % 100).padStart(2, '0');
  return `${campusCode}-${roleCode}-${yy}-${String(sequence).padStart(4, '0')}`;
}

export const USER_CODE_PATTERN = /^[A-Z]{3}-(ADM|TEA|STU|PAR)-\d{2}-\d{4,}$/;
