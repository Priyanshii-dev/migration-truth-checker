import { MtcError } from './errors.js';

const IDENTIFIER_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

export function isSafeIdentifier(value: string): boolean {
  return IDENTIFIER_PATTERN.test(value);
}

/** Quotes a single table or column name. Identifiers cannot be sent as query parameters, so we validate them. */
export function quoteIdentifier(name: string): string {
  if (!isSafeIdentifier(name)) {
    throw new MtcError(`"${name}" is not a valid PostgreSQL identifier`);
  }
  return `"${name}"`;
}

/** Quotes "table" or "schema.table". */
export function quoteTableName(name: string): string {
  return name.split('.').map(quoteIdentifier).join('.');
}
