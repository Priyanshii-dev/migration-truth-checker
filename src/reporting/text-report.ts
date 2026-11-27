import type {
  ColumnMismatch,
  DuplicateKey,
  Findings,
  TableReport,
  VerificationReport,
} from '../verification/verification.types.js';

const LABEL_WIDTH = 26;

const SKIPPED_LABELS = {
  extraRows: 'extra rows',
  duplicateKeys: 'duplicate keys',
} as const;

function row(label: string, value: string | number): string {
  return `  ${label.padEnd(LABEL_WIDTH)}${value}`;
}

function sampleLines<T>(findings: Findings<T>, describe: (item: T) => string): string[] {
  const lines = findings.samples.map((item) => `      - ${describe(item)}`);
  const hidden = findings.total - findings.samples.length;
  if (hidden > 0) {
    lines.push(`      ... and ${hidden} more`);
  }
  return lines;
}

const describeKey = (key: string): string => key;

const describeMismatch = (item: ColumnMismatch): string =>
  `${item.key}  ${item.column}: source=${item.sourceValue ?? 'null'}  target=${item.targetValue ?? 'null'}`;

const describeDuplicate = (item: DuplicateKey): string => `${item.key} (${item.copies} rows)`;

function formatTable(report: TableReport): string[] {
  const lines = [
    '',
    `${report.source} -> ${report.target}  [${report.passed ? 'PASS' : 'FAIL'}]`,
    row('rows in source', report.sourceCount),
    row('rows in target', report.targetCount),
    row('rows checked', report.checkedRows),
    row('missing in target', report.missingInTarget.total),
    ...sampleLines(report.missingInTarget, describeKey),
    row('extra in target', report.extraInTarget.total),
    ...sampleLines(report.extraInTarget, describeKey),
    row('duplicate keys (source)', report.duplicateKeysInSource.total),
    ...sampleLines(report.duplicateKeysInSource, describeDuplicate),
    row('duplicate keys (target)', report.duplicateKeysInTarget.total),
    ...sampleLines(report.duplicateKeysInTarget, describeDuplicate),
    row('column mismatches', report.columnMismatches.total),
    ...sampleLines(report.columnMismatches, describeMismatch),
  ];

  if (report.skippedChecks.length > 0) {
    const skipped = report.skippedChecks.map((check) => SKIPPED_LABELS[check]).join(', ');
    lines.push(row('skipped checks', skipped));
  }

  return lines;
}

export function formatReport(report: VerificationReport): string {
  const lines = report.tables.flatMap(formatTable);
  lines.push('', `Result: ${report.passed ? 'PASSED' : 'FAILED'} (${report.durationMs} ms)`);
  return `${lines.join('\n')}\n`;
}
