import type { ColumnType } from '../config/mapping.types.js';
import { sortKeysDeep } from './object.util.js';

/**
 * Turns a column value into a canonical string so a value read from the source and one
 * read from the target can be compared directly. null and undefined both become null.
 */
export function normalizeValue(value: unknown, type: ColumnType): string | null {
  if (value === null || value === undefined) {
    return null;
  }

  switch (type) {
    case 'date':
      return toTimestampText(value);
    case 'number':
      return toNumberText(value);
    case 'boolean':
      return toBooleanText(value);
    case 'json':
      return toJsonText(value);
    case 'string':
      return String(value);
  }
}

function toTimestampText(value: unknown): string {
  const date = value instanceof Date ? value : new Date(value as string | number);
  const time = date.getTime();
  return Number.isNaN(time) ? String(value) : String(time);
}

function toNumberText(value: unknown): string {
  const text = String(value).trim();
  const parsed = Number(text);
  return text !== '' && Number.isFinite(parsed) ? String(parsed) : text;
}

function toBooleanText(value: unknown): string {
  if (typeof value === 'boolean') {
    return String(value);
  }

  const text = String(value).trim().toLowerCase();
  if (text === 'true' || text === 't' || text === '1') {
    return 'true';
  }
  if (text === 'false' || text === 'f' || text === '0') {
    return 'false';
  }
  return text;
}

function toJsonText(value: unknown): string {
  const parsed = typeof value === 'string' ? tryParseJson(value) : value;
  return JSON.stringify(sortKeysDeep(parsed));
}

function tryParseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}
