/**
 * SettingService (Design Spec 3.2.2.3): institution-configurable values with allowed ranges.
 * Only overrides are stored in the `settings` table; anything unset uses its default.
 */
import { db } from '../../db/knex.js';
import { ValidationError } from '../../lib/errors.js';
import { AUDIT_EVENTS, record as recordAudit } from '../audit/audit.service.js';

export const SETTING_DEFINITIONS = Object.freeze({
  sessionTimeoutMinutes: {
    default: 30,
    min: 5,
    max: 240,
    description: 'Minutes of inactivity before a session expires (REQ-13).',
  },
  uploadMaxSizeMb: {
    default: 50,
    min: 1,
    max: 100,
    description: 'Largest file, in MB, accepted for resources and assignment submissions.',
  },
  defaultAttemptLimit: {
    default: 1,
    min: 1,
    max: 10,
    description: 'Attempts allowed on a new test unless the teacher changes it.',
  },
});

const CACHE_TTL_MS = 10_000;
let cache = null;

export function clearSettingsCache() {
  cache = null;
}

async function loadStored(conn = db) {
  const rows = await conn('settings').select('setting_key', 'value');
  return Object.fromEntries(rows.map((row) => [row.setting_key, row.value]));
}

function resolve(stored) {
  const values = {};
  for (const [key, definition] of Object.entries(SETTING_DEFINITIONS)) {
    const raw = stored[key];
    const parsed = raw === undefined ? NaN : Number(raw);
    values[key] = Number.isInteger(parsed) ? parsed : definition.default;
  }
  return values;
}

/** Current values for every setting. Cached briefly because sessions read it per request. */
export async function getSettings() {
  if (cache && cache.expiresAt > Date.now()) return cache.values;
  const values = resolve(await loadStored());
  cache = { values, expiresAt: Date.now() + CACHE_TTL_MS };
  return values;
}

export async function getSetting(key) {
  return (await getSettings())[key];
}

export function describeSettings(values) {
  return Object.entries(SETTING_DEFINITIONS).map(([key, definition]) => ({
    key,
    value: values[key],
    default: definition.default,
    min: definition.min,
    max: definition.max,
    description: definition.description,
  }));
}

export async function updateSettings(changes, { actor, ip }) {
  const problems = [];
  for (const [key, value] of Object.entries(changes)) {
    const definition = SETTING_DEFINITIONS[key];
    if (!definition) {
      problems.push({ path: key, message: 'Unknown setting.' });
    } else if (!Number.isInteger(value) || value < definition.min || value > definition.max) {
      problems.push({
        path: key,
        message: `Must be a whole number between ${definition.min} and ${definition.max}.`,
      });
    }
  }
  if (problems.length > 0) throw new ValidationError(problems);

  await db.transaction(async (trx) => {
    const before = resolve(await loadStored(trx));
    const oldValue = {};
    const newValue = {};
    for (const [key, value] of Object.entries(changes)) {
      if (before[key] === value) continue;
      oldValue[key] = before[key];
      newValue[key] = value;
      await trx('settings')
        .insert({ setting_key: key, value: String(value), updated_by: actor.id })
        .onConflict('setting_key')
        .merge({ value: String(value), updated_by: actor.id, updated_at: trx.fn.now(3) });
    }
    if (Object.keys(newValue).length > 0) {
      await recordAudit(trx, {
        actorId: actor.id,
        eventType: AUDIT_EVENTS.SETTINGS_UPDATED,
        recordType: 'settings',
        oldValue,
        newValue,
        ip,
      });
    }
  });
  clearSettingsCache();
  return getSettings();
}
