import { MtcError } from '../common/errors.js';
import { isSafeIdentifier } from '../common/sql.util.js';
import type { ColumnMapping, MappingConfig, TableMapping } from '../config/mapping.types.js';
import type { CatalogColumn, SchemaCatalog } from '../database/database.types.js';
import { mapPgType } from './type-mapper.js';

export interface BuildResult {
  config: MappingConfig;
  warnings: string[];
}

type ColumnTypes = Map<string, string>;

function groupByTable(columns: CatalogColumn[]): Map<string, ColumnTypes> {
  const tables = new Map<string, ColumnTypes>();
  for (const { table, column, pgType } of columns) {
    const existing = tables.get(table) ?? new Map<string, string>();
    existing.set(column, pgType);
    tables.set(table, existing);
  }
  return tables;
}

/**
 * Matches tables by name across the two schemas and proposes a mapping for each one that can be
 * verified. Anything that has to be left out is explained in the warnings.
 */
export function buildConfig(source: SchemaCatalog, target: SchemaCatalog): BuildResult {
  const warnings: string[] = [];
  const sourceTables = groupByTable(source.columns);
  const targetTables = groupByTable(target.columns);
  const tables: TableMapping[] = [];

  for (const table of [...sourceTables.keys()].sort()) {
    const mapping = buildTable(
      table,
      sourceTables.get(table) ?? new Map(),
      targetTables.get(table),
      source,
      target,
      warnings,
    );
    if (mapping) {
      tables.push(mapping);
    }
  }

  if (tables.length === 0) {
    throw new MtcError(
      `No tables could be matched between "${source.schema}" and "${target.schema}". ` +
        'Tables are matched by name and need a single-column primary key.\n' +
        warnings.map((warning) => `  - ${warning}`).join('\n'),
    );
  }

  return { config: { tables }, warnings };
}

function buildTable(
  table: string,
  sourceColumns: ColumnTypes,
  targetColumns: ColumnTypes | undefined,
  source: SchemaCatalog,
  target: SchemaCatalog,
  warnings: string[],
): TableMapping | null {
  const label = `${source.schema}.${table}`;

  if (!isSafeIdentifier(table)) {
    warnings.push(`Skipped ${label}: the name has characters this tool cannot use`);
    return null;
  }
  if (!targetColumns) {
    warnings.push(`Skipped ${label}: there is no table named "${table}" in schema "${target.schema}"`);
    return null;
  }

  const keyColumns = source.primaryKeys.get(table) ?? [];
  if (keyColumns.length === 0) {
    warnings.push(`Skipped ${label}: it has no primary key`);
    return null;
  }
  if (keyColumns.length > 1) {
    warnings.push(`Skipped ${label}: composite primary keys are not supported yet`);
    return null;
  }

  const key = keyColumns[0];
  if (!isSafeIdentifier(key) || !targetColumns.has(key)) {
    warnings.push(`Skipped ${label}: its key column "${key}" is not usable or missing in the target`);
    return null;
  }

  const columns: ColumnMapping[] = [];
  for (const [column, pgType] of sourceColumns) {
    if (column === key) {
      continue;
    }
    if (!isSafeIdentifier(column)) {
      warnings.push(`${label}.${column}: left out because the name has characters this tool cannot use`);
      continue;
    }

    const targetType = targetColumns.get(column);
    if (targetType === undefined) {
      warnings.push(`${label}.${column}: left out, the target has no column with this name (renamed or dropped?)`);
      continue;
    }

    const mapped = mapPgType(pgType);
    if (mapped.fallback) {
      warnings.push(`${label}.${column}: unknown type "${pgType}", compared as text`);
    } else if (mapPgType(targetType).type !== mapped.type) {
      warnings.push(`${label}.${column}: type is "${pgType}" in the source but "${targetType}" in the target`);
    }
    columns.push({ source: column, target: column, type: mapped.type });
  }

  return {
    source: { table: label, key },
    target: { table: `${target.schema}.${table}`, key },
    columns,
  };
}
