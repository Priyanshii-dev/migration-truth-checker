import type { ColumnType } from '../config/mapping.types.js';

export interface MappedType {
  type: ColumnType;
  /** True when the PostgreSQL type is unknown to us and is simply compared as text. */
  fallback: boolean;
}

const NUMBER_TYPES = new Set(['smallint', 'integer', 'real', 'double precision', 'numeric']);
const DATE_TYPES = new Set(['date', 'timestamp without time zone', 'timestamp with time zone']);
const JSON_TYPES = new Set(['json', 'jsonb']);
const TEXT_TYPES = new Set([
  'text',
  'character varying',
  'character',
  'name',
  'uuid',
  'citext',
  'bigint', // compared as exact text, so values above 2^53 are not rounded
  'bytea',
  'time without time zone',
  'time with time zone',
  'interval',
]);

/** Picks the comparison type that best fits a PostgreSQL column type. */
export function mapPgType(pgType: string): MappedType {
  if (pgType.endsWith('[]') || JSON_TYPES.has(pgType)) {
    return { type: 'json', fallback: false };
  }
  if (NUMBER_TYPES.has(pgType)) {
    return { type: 'number', fallback: false };
  }
  if (pgType === 'boolean') {
    return { type: 'boolean', fallback: false };
  }
  if (DATE_TYPES.has(pgType)) {
    return { type: 'date', fallback: false };
  }
  if (TEXT_TYPES.has(pgType)) {
    return { type: 'string', fallback: false };
  }
  return { type: 'string', fallback: true };
}
