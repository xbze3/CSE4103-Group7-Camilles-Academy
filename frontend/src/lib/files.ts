/** Upload rules from Design Specifications 3.2.4: type and size are checked before anything is sent. */
export const MAX_UPLOAD_MB = 50;
export const ACCEPTED_EXTENSIONS = ['.pdf', '.docx', '.pptx', '.jpg', '.jpeg', '.png'];
export const ACCEPT_ATTRIBUTE = ACCEPTED_EXTENSIONS.join(',');
export const ACCEPTED_TYPES_LABEL = 'PDF, DOCX, PPTX, JPG and PNG';

/** Returns a message a person can act on, or null when the file may be uploaded. */
export function validateUpload(file: { name: string; size: number }, maxMb: number = MAX_UPLOAD_MB): string | null {
  const dot = file.name.lastIndexOf('.');
  const extension = dot >= 0 ? file.name.slice(dot).toLowerCase() : '';
  if (!ACCEPTED_EXTENSIONS.includes(extension)) return `Only ${ACCEPTED_TYPES_LABEL} files are accepted.`;
  if (file.size === 0) return 'This file is empty. Choose a file that has content.';
  if (file.size > maxMb * 1024 * 1024) return `The file is larger than ${maxMb} MB. Choose a smaller file.`;
  return null;
}
