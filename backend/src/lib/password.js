import crypto from 'node:crypto';
import argon2 from 'argon2';

/**
 * Passwords are hashed with Argon2id using the OWASP Password Storage Cheat Sheet baseline
 * (19 MiB memory, 2 iterations, 1 lane). The parameters are encoded in each hash, so they
 * can be raised later and old hashes are upgraded on the next successful login.
 */
export const HASH_OPTIONS = Object.freeze({
  type: argon2.argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
});

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export function hashPassword(plain) {
  return argon2.hash(plain, HASH_OPTIONS);
}

export async function verifyPassword(hash, plain) {
  try {
    return await argon2.verify(hash, plain);
  } catch {
    return false;
  }
}

export function needsRehash(hash) {
  return argon2.needsRehash(hash, HASH_OPTIONS);
}

let dummyHashPromise;
/**
 * Verifies against a throwaway hash so a login for an unknown account takes as long as one
 * for a real account. This keeps response timing from revealing which accounts exist.
 */
export async function burnVerifyTime(plain) {
  dummyHashPromise ??= hashPassword(crypto.randomBytes(16).toString('hex'));
  await verifyPassword(await dummyHashPromise, plain);
}

const TEMP_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

/** A 14-character temporary password without look-alike characters (0/O, 1/l/I). */
export function generateTemporaryPassword(length = 14) {
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += TEMP_ALPHABET[crypto.randomInt(TEMP_ALPHABET.length)];
  }
  return out;
}
