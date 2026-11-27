import { MtcError } from '../common/errors.js';
import { isSafeIdentifier } from '../common/sql.util.js';
import {
  COLUMN_TYPES,
  type ColumnMapping,
  type MappingConfig,
  type TableMapping,
  type TableRef,
} from './mapping.types.js';

type JsonObject = Record<string, unknown>;

function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requireObject(value: unknown, where: string): JsonObject {
  if (!isJsonObject(value)) {
    throw new MtcError(`${where} must be an object`);
  }
  return value;
}

function requireString(source: JsonObject, key: string, where: string): string {
  const value = source[key];
  if (typeof value !== 'string' || value.trim() === '') {
    throw new MtcError(`${where}.${key} must be a non-empty string`);
  }
  return value.trim();
}

function readString(source: JsonObject, key: string, where: string, fallback: string): string {
  return source[key] === undefined ? fallback : requireString(source, key, where);
}

function readColumnType(source: JsonObject, where: string): ColumnMapping['type'] {
  const value = source.type;
  if (typeof value === 'string' && (COLUMN_TYPES as readonly string[]).includes(value)) {
    return value as ColumnMapping['type'];
  }
  throw new MtcError(`${where}.type must be one of: ${COLUMN_TYPES.join(', ')}`);
}

function assertColumnName(name: string, where: string): void {
  if (!isSafeIdentifier(name)) {
    throw new MtcError(
      `${where} must contain only letters, numbers and underscores (and not start with a number): "${name}"`,
    );
  }
}

function assertTableName(name: string, where: string): void {
  const parts = name.split('.');
  if (parts.length > 2 || !parts.every(isSafeIdentifier)) {
    throw new MtcError(
      `${where} must be "table" or "schema.table" using plain identifiers: "${name}"`,
    );
  }
}

function parseSource(raw: unknown, where: string): TableRef {
  const source = requireObject(raw, where);
  const ref: TableRef = {
    table: requireString(source, 'table', where),
    key: requireString(source, 'key', where),
  };

  assertTableName(ref.table, `${where}.table`);
  assertColumnName(ref.key, `${where}.key`);
  return ref;
}

/** The target may omit anything that is unchanged from the source. */
function parseTarget(raw: unknown, sourceRef: TableRef, where: string): TableRef {
  if (raw === undefined) {
    return { ...sourceRef };
  }

  const target = requireObject(raw, where);
  const ref: TableRef = {
    table: readString(target, 'table', where, sourceRef.table),
    key: readString(target, 'key', where, sourceRef.key),
  };

  assertTableName(ref.table, `${where}.table`);
  assertColumnName(ref.key, `${where}.key`);
  return ref;
}

function parseColumn(raw: unknown, where: string): ColumnMapping {
  const column = requireObject(raw, where);
  const source = requireString(column, 'source', where);
  const mapping: ColumnMapping = {
    source,
    target: readString(column, 'target', where, source),
    type: readColumnType(column, where),
  };

  assertColumnName(mapping.source, `${where}.source`);
  assertColumnName(mapping.target, `${where}.target`);
  return mapping;
}

function parseTable(raw: unknown, where: string): TableMapping {
  const table = requireObject(raw, where);
  const rawColumns = table.columns;

  if (!Array.isArray(rawColumns)) {
    throw new MtcError(`${where}.columns must be an array`);
  }

  const source = parseSource(table.source, `${where}.source`);
  return {
    source,
    target: parseTarget(table.target, source, `${where}.target`),
    columns: rawColumns.map((column, index) => parseColumn(column, `${where}.columns[${index}]`)),
  };
}

/** Validates the parsed JSON mapping file and fills in defaults. Throws an MtcError describing the first problem. */
export function parseMappingConfig(raw: unknown): MappingConfig {
  const config = requireObject(raw, 'config');
  const rawTables = config.tables;

  if (!Array.isArray(rawTables) || rawTables.length === 0) {
    throw new MtcError('config.tables must be a non-empty array');
  }

  return {
    tables: rawTables.map((table, index) => parseTable(table, `tables[${index}]`)),
  };
}
