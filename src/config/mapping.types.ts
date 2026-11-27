export const COLUMN_TYPES = ['string', 'number', 'boolean', 'date', 'json'] as const;
export type ColumnType = (typeof COLUMN_TYPES)[number];

/** A table on one side of the migration and the column that uniquely identifies its rows. */
export interface TableRef {
  table: string;
  key: string;
}

export interface ColumnMapping {
  source: string;
  target: string;
  type: ColumnType;
}

export interface TableMapping {
  source: TableRef;
  target: TableRef;
  columns: ColumnMapping[];
}

export interface MappingConfig {
  tables: TableMapping[];
}
