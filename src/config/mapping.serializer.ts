import type { MappingConfig, TableMapping } from './mapping.types.js';

type JsonObject = Record<string, unknown>;

function compactTarget(mapping: TableMapping): JsonObject | undefined {
  const target: JsonObject = {};
  if (mapping.target.table !== mapping.source.table) {
    target.table = mapping.target.table;
  }
  if (mapping.target.key !== mapping.source.key) {
    target.key = mapping.target.key;
  }
  return Object.keys(target).length > 0 ? target : undefined;
}

/**
 * Turns a config into the shortest JSON that parses back to the same thing: a target or column
 * name that matches the source is left out, because the parser fills it in again.
 */
export function toConfigFile(config: MappingConfig): JsonObject {
  return {
    tables: config.tables.map((mapping) => {
      const target = compactTarget(mapping);
      return {
        source: { ...mapping.source },
        ...(target ? { target } : {}),
        columns: mapping.columns.map((column) =>
          column.source === column.target
            ? { source: column.source, type: column.type }
            : { source: column.source, target: column.target, type: column.type },
        ),
      };
    }),
  };
}
