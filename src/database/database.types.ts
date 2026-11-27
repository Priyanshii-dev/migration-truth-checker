export const KEY_TYPES = ['text', 'uuid', 'integer', 'bigint'] as const;
export type KeyType = (typeof KEY_TYPES)[number];

/** One table as seen by the verifier: where it is, how its rows are identified and what to read. */
export interface TableSide {
  table: string;
  keyColumn: string;
  keyType: KeyType;
  columns: string[];
}

export interface KeyedRow {
  /** The key column cast to text, used to join rows from the two databases. */
  key: string;
  values: Record<string, unknown>;
}

export interface CatalogColumn {
  table: string;
  column: string;
  /** The type as PostgreSQL names it, e.g. "integer", "timestamp with time zone", "text[]". */
  pgType: string;
}

/** What a schema contains: its columns and the primary key of each table. */
export interface SchemaCatalog {
  schema: string;
  columns: CatalogColumn[];
  primaryKeys: Map<string, string[]>;
}
