export interface Findings<T> {
  total: number;
  samples: T[];
}

export interface ColumnMismatch {
  key: string;
  column: string;
  sourceValue: string | null;
  targetValue: string | null;
}

export interface DuplicateKey {
  key: string;
  copies: number;
}

export type SkippedCheck = 'extraRows' | 'duplicateKeys';

export interface TableReport {
  source: string;
  target: string;
  passed: boolean;
  sourceCount: number;
  targetCount: number;
  checkedRows: number;
  missingInTarget: Findings<string>;
  extraInTarget: Findings<string>;
  duplicateKeysInSource: Findings<DuplicateKey>;
  duplicateKeysInTarget: Findings<DuplicateKey>;
  columnMismatches: Findings<ColumnMismatch>;
  skippedChecks: SkippedCheck[];
}

export interface VerificationReport {
  startedAt: string;
  durationMs: number;
  passed: boolean;
  tables: TableReport[];
}

export interface VerifierOptions {
  batchSize: number;
  sampleLimit: number;
  checkExtra: boolean;
  checkDuplicates: boolean;
}
