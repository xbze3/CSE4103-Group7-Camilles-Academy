import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import argon2 from 'argon2';
import {
  generateTemporaryPassword,
  hashPassword,
  needsRehash,
  verifyPassword,
} from '../../src/lib/password.js';
import { USER_CODE_PATTERN, formatUserCode } from '../../src/modules/users/userCode.js';

describe('password hashing', () => {
  test('hashes with Argon2id and verifies only the right password', async () => {
    const hash = await hashPassword('Sufficiently-long-1');
    assert.match(hash, /^\$argon2id\$/);
    assert.notEqual(hash, await hashPassword('Sufficiently-long-1'), 'salted');
    assert.equal(await verifyPassword(hash, 'Sufficiently-long-1'), true);
    assert.equal(await verifyPassword(hash, 'sufficiently-long-1'), false);
  });

  test('treats a malformed stored hash as a failed verification, not a crash', async () => {
    assert.equal(await verifyPassword('not-a-hash', 'anything'), false);
  });

  test('flags weaker legacy parameters for rehashing on next login', async () => {
    const weak = await argon2.hash('pw', { type: argon2.argon2id, memoryCost: 4096, timeCost: 1, parallelism: 1 });
    assert.equal(needsRehash(weak), true);
    assert.equal(needsRehash(await hashPassword('pw')), false);
  });

  test('temporary passwords are long, random and avoid look-alike characters', () => {
    const samples = Array.from({ length: 200 }, () => generateTemporaryPassword());
    assert.equal(new Set(samples).size, samples.length);
    for (const sample of samples) {
      assert.equal(sample.length, 14);
      assert.doesNotMatch(sample, /[0O1lI]/);
    }
  });
});

describe('user codes', () => {
  test('formats campus, role, two-digit year and a zero-padded sequence', () => {
    assert.equal(formatUserCode({ campusCode: 'DIA', role: 'student', year: 2026, sequence: 42 }), 'DIA-STU-26-0042');
    assert.equal(formatUserCode({ campusCode: 'LUS', role: 'parent', year: 2030, sequence: 1 }), 'LUS-PAR-30-0001');
    assert.equal(formatUserCode({ campusCode: 'SOE', role: 'admin', year: 2026, sequence: 12345 }), 'SOE-ADM-26-12345');
  });

  test('every generated code matches the published pattern', () => {
    for (const role of ['admin', 'teacher', 'student', 'parent']) {
      assert.match(formatUserCode({ campusCode: 'CRA', role, year: 2026, sequence: 7 }), USER_CODE_PATTERN);
    }
  });

  test('rejects an unknown role', () => {
    assert.throws(() => formatUserCode({ campusCode: 'DIA', role: 'principal', year: 2026, sequence: 1 }));
  });
});
