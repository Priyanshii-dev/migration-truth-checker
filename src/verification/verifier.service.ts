import { Injectable } from '@nestjs/common';
import { FindingCollector } from '../common/finding-collector.js';
import { writeProgress } from '../common/output.util.js';
import type { MappingConfig, TableMapping } from '../config/mapping.types.js';
import { DatabaseService } from '../database/database.service.js';
import type { TableSide } from '../database/database.types.js';
import { compareColumns } from './column-comparator.js';
import type {
  ColumnMismatch,
  DuplicateKey,
  Findings,
  SkippedCheck,
  TableReport,
  VerificationReport,
  VerifierOptions,
} from './verification.types.js';

const NO_DUPLICATES: Findings<DuplicateKey> = { total: 0, samples: [] };

@Injectable()
export class VerifierService {
  constructor(private readonly databases: DatabaseService) {}

  async verifyAll(config: MappingConfig, options: VerifierOptions): Promise<VerificationReport> {
    const startedAt = new Date();
    const tables: TableReport[] = [];

    for (const mapping of config.tables) {
      writeProgress(`Verifying ${mapping.source.table} -> ${mapping.target.table}\n`);
      tables.push(await this.verifyTable(mapping, options));
    }

    return {
      startedAt: startedAt.toISOString(),
      durationMs: Date.now() - startedAt.getTime(),
      passed: tables.every((table) => table.passed),
      tables,
    };
  }

  private async verifyTable(mapping: TableMapping, options: VerifierOptions): Promise<TableReport> {
    const { source, target } = this.databases;

    const sourceSide = await source.describeSide(
      mapping.source,
      mapping.columns.map((column) => column.source),
    );
    const targetSide = await target.describeSide(
      mapping.target,
      mapping.columns.map((column) => column.target),
    );

    const [sourceCount, targetCount] = await Promise.all([
      source.countRows(sourceSide.table),
      target.countRows(targetSide.table),
    ]);

    const missing = new FindingCollector<string>(options.sampleLimit);
    const extra = new FindingCollector<string>(options.sampleLimit);
    const mismatches = new FindingCollector<ColumnMismatch>(options.sampleLimit);
    const skippedChecks: SkippedCheck[] = [];

    const checkedRows = await this.compareRows(
      mapping,
      sourceSide,
      targetSide,
      options,
      missing,
      mismatches,
    );

    if (options.checkExtra) {
      await this.collectExtraRows(sourceSide, targetSide, options, extra);
    } else {
      skippedChecks.push('extraRows');
    }

    let duplicatesInSource = NO_DUPLICATES;
    let duplicatesInTarget = NO_DUPLICATES;
    if (options.checkDuplicates) {
      duplicatesInSource = await source.findDuplicateKeys(sourceSide, options.sampleLimit);
      duplicatesInTarget = await target.findDuplicateKeys(targetSide, options.sampleLimit);
    } else {
      skippedChecks.push('duplicateKeys');
    }

    const report: TableReport = {
      source: mapping.source.table,
      target: mapping.target.table,
      passed: false,
      sourceCount,
      targetCount,
      checkedRows,
      missingInTarget: missing.snapshot(),
      extraInTarget: extra.snapshot(),
      duplicateKeysInSource: duplicatesInSource,
      duplicateKeysInTarget: duplicatesInTarget,
      columnMismatches: mismatches.snapshot(),
      skippedChecks,
    };
    report.passed = this.hasNoFindings(report);

    return report;
  }

  /** Source -> target: every source row must exist in the target with matching values. */
  private async compareRows(
    mapping: TableMapping,
    sourceSide: TableSide,
    targetSide: TableSide,
    options: VerifierOptions,
    missing: FindingCollector<string>,
    mismatches: FindingCollector<ColumnMismatch>,
  ): Promise<number> {
    const { source, target } = this.databases;
    let checked = 0;

    for await (const page of source.readPages(sourceSide, options.batchSize)) {
      checked += page.length;
      const targetRows = await target.fetchByKeys(
        targetSide,
        page.map((row) => row.key),
      );

      for (const row of page) {
        const targetRow = targetRows.get(row.key);
        if (!targetRow) {
          missing.add(row.key);
          continue;
        }
        for (const difference of compareColumns(row.values, targetRow, mapping.columns)) {
          mismatches.add({ key: row.key, ...difference });
        }
      }
    }

    return checked;
  }

  /** Target -> source: every target row must still correspond to a source row. */
  private async collectExtraRows(
    sourceSide: TableSide,
    targetSide: TableSide,
    options: VerifierOptions,
    extra: FindingCollector<string>,
  ): Promise<void> {
    const { source, target } = this.databases;
    const keysOnly: TableSide = { ...targetSide, columns: [] };

    for await (const page of target.readPages(keysOnly, options.batchSize)) {
      const keys = page.map((row) => row.key);
      const existing = await source.findExistingKeys(sourceSide, keys);

      for (const key of keys) {
        if (!existing.has(key)) {
          extra.add(key);
        }
      }
    }
  }

  private hasNoFindings(report: TableReport): boolean {
    return (
      report.missingInTarget.total === 0 &&
      report.extraInTarget.total === 0 &&
      report.duplicateKeysInSource.total === 0 &&
      report.duplicateKeysInTarget.total === 0 &&
      report.columnMismatches.total === 0
    );
  }
}
