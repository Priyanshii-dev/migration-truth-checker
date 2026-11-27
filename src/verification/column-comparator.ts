import { normalizeValue } from '../common/normalize.util.js';
import type { ColumnMapping } from '../config/mapping.types.js';

export interface ColumnDifference {
  column: string;
  sourceValue: string | null;
  targetValue: string | null;
}

/** Compares one source row with the target row it should have become. */
export function compareColumns(
  sourceRow: Record<string, unknown>,
  targetRow: Record<string, unknown>,
  columns: readonly ColumnMapping[],
): ColumnDifference[] {
  const differences: ColumnDifference[] = [];

  for (const column of columns) {
    const sourceValue = normalizeValue(sourceRow[column.source], column.type);
    const targetValue = normalizeValue(targetRow[column.target], column.type);

    if (sourceValue !== targetValue) {
      differences.push({ column: column.source, sourceValue, targetValue });
    }
  }

  return differences;
}
