import { describe, expect, it } from 'vitest';
import { ACCEPTED_TYPES_LABEL, MAX_UPLOAD_MB, validateUpload } from './files';

describe('validateUpload', () => {
  const mb = 1024 * 1024;

  it('rejects an unsupported extension, whatever the size', () => {
    expect(validateUpload({ name: 'virus.exe', size: 1000 })).toMatch(/PDF, DOCX, PPTX, JPG and PNG/);
    expect(validateUpload({ name: 'notes.pdf.exe', size: 1000 })).not.toBeNull();
    expect(validateUpload({ name: 'noextension', size: 1000 })).not.toBeNull();
  });

  it('rejects a file over the limit and an empty file', () => {
    expect(validateUpload({ name: 'big.pdf', size: 51 * mb })).toMatch(/50 MB/);
    expect(validateUpload({ name: 'empty.pdf', size: 0 })).toMatch(/empty/i);
  });

  it('accepts the allowed types in any letter case, up to the limit', () => {
    for (const name of ['a.PDF', 'b.docx', 'c.PPTX', 'd.jpg', 'e.JPEG', 'f.png']) {
      expect(validateUpload({ name, size: mb })).toBeNull();
    }
    expect(validateUpload({ name: 'edge.pdf', size: MAX_UPLOAD_MB * mb })).toBeNull();
  });

  it('honours a different limit', () => {
    expect(validateUpload({ name: 'a.pdf', size: 3 * mb }, 2)).toMatch(/2 MB/);
  });

  it('describes the accepted types for the form hint', () => {
    expect(ACCEPTED_TYPES_LABEL).toContain('PDF');
  });
});
