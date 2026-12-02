/**
 * File uploads for resources and assignment submissions (Design Spec 3.2.4, REQ-38, 42, 71).
 *
 * Files are written to a temporary folder first and only moved into place once they pass
 * every check: an allowed extension, contents that match it (the first bytes, so a renamed
 * program is refused), and the academy's size limit. Stored names are random; the original
 * name is kept in the database and only used when the file is downloaded.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import { config } from '../config/env.js';
import { getSetting } from '../modules/admin/settings.service.js';
import { AppError, BadRequestError } from './errors.js';

/** The hard ceiling multer enforces; the academy setting (at most 100 MB) is checked after. */
const HARD_LIMIT_BYTES = 100 * 1024 * 1024;

const ZIP = [0x50, 0x4b, 0x03, 0x04];
/** Extension -> MIME type and the bytes every such file starts with. */
const TYPES = {
  '.pdf': { mime: 'application/pdf', magic: [0x25, 0x50, 0x44, 0x46] },
  '.docx': { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', magic: ZIP },
  '.pptx': { mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', magic: ZIP },
  '.jpg': { mime: 'image/jpeg', magic: [0xff, 0xd8, 0xff] },
  '.jpeg': { mime: 'image/jpeg', magic: [0xff, 0xd8, 0xff] },
  '.png': { mime: 'image/png', magic: [0x89, 0x50, 0x4e, 0x47] },
};
export const ACCEPTED_TYPES_LABEL = 'PDF, DOCX, PPTX, JPG and PNG';

const tmpDir = () => path.join(config.uploadDir, 'tmp');

const storage = multer.diskStorage({
  destination(_req, _file, done) {
    fs.mkdir(tmpDir(), { recursive: true }, (error) => done(error, tmpDir()));
  },
  filename(_req, _file, done) {
    done(null, crypto.randomUUID());
  },
});

/**
 * Accepts one optional file in `field` plus text fields (in req.body). A file left in the
 * temporary folder (because a later check failed) is removed when the response ends.
 */
export function singleFile(field) {
  const parse = multer({ storage, limits: { fileSize: HARD_LIMIT_BYTES, files: 1, fields: 20 } }).single(field);
  return function upload(req, res, next) {
    parse(req, res, (error) => {
      if (req.file) {
        res.on('close', () => {
          fsp.rm(req.file.path, { force: true }).catch(() => {});
        });
      }
      if (!error) return next();
      if (error.code === 'LIMIT_FILE_SIZE') return next(tooLarge(HARD_LIMIT_BYTES / 1024 / 1024));
      if (error instanceof multer.MulterError) return next(new BadRequestError('INVALID_UPLOAD', 'The upload could not be read. Send one file.'));
      return next(error);
    });
  };
}

/**
 * Checks an uploaded file and moves it into `folder`. Returns what to store in the database.
 * @param file req.file from singleFile()
 */
export async function acceptFile(file, folder) {
  if (!file) throw new BadRequestError('FILE_REQUIRED', 'Choose a file to upload.', [{ path: 'file', message: 'Choose a file to upload.' }]);
  const extension = path.extname(file.originalname).toLowerCase();
  const type = TYPES[extension];
  if (!type) throw unsupported();
  if (file.size === 0) {
    throw new BadRequestError('EMPTY_FILE', 'This file is empty. Choose a file that has content.', [{ path: 'file', message: 'The file is empty.' }]);
  }
  const maxMb = await getSetting('uploadMaxSizeMb');
  if (file.size > maxMb * 1024 * 1024) throw tooLarge(maxMb);
  if (!(await startsWith(file.path, type.magic))) throw unsupported();

  const storedName = `${crypto.randomUUID()}${extension}`;
  const target = path.join(config.uploadDir, folder);
  await fsp.mkdir(target, { recursive: true });
  await fsp.rename(file.path, path.join(target, storedName));
  return {
    storedPath: path.posix.join(folder, storedName),
    originalName: safeName(file.originalname),
    size: file.size,
    mimeType: type.mime,
  };
}

/** Removes a stored file; a file that is already gone is not an error. */
export async function removeStored(storedPath) {
  if (storedPath) await fsp.rm(resolveStored(storedPath), { force: true });
}

/** Sends a stored file as a download under its original name. */
export function sendStored(res, { storedPath, originalName, mimeType }) {
  res.setHeader('Content-Type', mimeType);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.attachment(originalName);
  return new Promise((resolve, reject) => {
    res.sendFile(resolveStored(storedPath), (error) => (error ? reject(error) : resolve()));
  });
}

/** Stored paths are always inside the upload folder, whatever the database holds. */
function resolveStored(storedPath) {
  const full = path.resolve(config.uploadDir, storedPath);
  if (!full.startsWith(path.resolve(config.uploadDir) + path.sep)) throw new Error('Stored path escapes the upload folder.');
  return full;
}

async function startsWith(filePath, bytes) {
  const handle = await fsp.open(filePath, 'r');
  try {
    const buffer = Buffer.alloc(bytes.length);
    await handle.read(buffer, 0, bytes.length, 0);
    return bytes.every((byte, index) => buffer[index] === byte);
  } finally {
    await handle.close();
  }
}

/** Keeps the name readable in a download header: no folders, no control characters. */
function safeName(name) {
  const base = [...path.basename(name)]
    .map((char) => (char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127 || '"\\/'.includes(char) ? '_' : char))
    .join('')
    .trim();
  return (base || 'file').slice(0, 255);
}

function unsupported() {
  const message = `Only ${ACCEPTED_TYPES_LABEL} files are accepted.`;
  return new BadRequestError('UNSUPPORTED_FILE', message, [{ path: 'file', message }]);
}

function tooLarge(maxMb) {
  const message = `The file is larger than ${maxMb} MB. Choose a smaller file.`;
  return new AppError(413, 'FILE_TOO_LARGE', message, [{ path: 'file', message }]);
}
