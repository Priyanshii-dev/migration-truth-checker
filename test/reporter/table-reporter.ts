import type { Reporter, TestModule, Vitest } from 'vitest/node';
import { collectComponent } from './collect.js';
import { DEFAULT_THRESHOLDS, formatDuration, type RateThresholds } from './format.js';
import { createPalette, supportsColor } from './palette.js';
import { renderTable } from './render-table.js';
import { buildSummary } from './summary.js';

export interface TableReporterOptions {
  /** Force colours on or off. By default they are used only in an interactive terminal. */
  colors?: boolean;
  /** Text shown at the top of the table. */
  title?: string;
  /** Success rate limits for the green / orange / red colouring. */
  thresholds?: Partial<RateThresholds>;
}

const plural = (count: number, word: string): string => `${count} ${word}${count === 1 ? '' : 's'}`;

/**
 * A Vitest reporter that prints the results as a "Test Coverage Report" table:
 * one row per spec file, grouped by module, with subtotals and a grand total.
 *
 * Enable it in `vitest.config.ts`:
 *
 *   test: { reporters: ['./test/reporter/table-reporter.ts'] }
 *
 * or with options:
 *
 *   test: { reporters: [['./test/reporter/table-reporter.ts', { colors: false }]] }
 */
export default class TableReporter implements Reporter {
  private vitest!: Vitest;
  private startedAt = 0;

  constructor(private readonly options: TableReporterOptions = {}) {}

  onInit(vitest: Vitest): void {
    this.vitest = vitest;
  }

  onTestRunStart(): void {
    this.startedAt = performance.now();
  }

  onTestRunEnd(
    testModules: ReadonlyArray<TestModule>,
    unhandledErrors: ReadonlyArray<unknown>,
    reason: 'passed' | 'failed' | 'interrupted',
  ): void {
    if (testModules.length === 0) {
      return;
    }

    const colors = this.options.colors ?? supportsColor();
    const palette = createPalette(colors);
    const summary = buildSummary(testModules.map(collectComponent));
    const { total } = summary;

    // Failure details first, so the table is the last thing on screen.
    this.printFailures(testModules, colors);
    if (unhandledErrors.length > 0) {
      this.vitest.logger.printUnhandledErrors(unhandledErrors);
    }

    const thresholds = { ...DEFAULT_THRESHOLDS, ...this.options.thresholds };
    const table = renderTable(summary, {
      colors,
      title: this.options.title,
      thresholds,
    });

    const ok = reason === 'passed' && total.failures === 0 && unhandledErrors.length === 0;
    const badge = ok
      ? palette.passed(' PASSED ')
      : palette.failed(` ${reason === 'interrupted' ? 'INTERRUPTED' : 'FAILED'} `);
    const facts = [
      plural(testModules.length, 'test file'),
      plural(total.tests, 'test'),
      ...(total.skipped > 0 ? [`${total.skipped} skipped`] : []),
      `finished in ${formatDuration(performance.now() - this.startedAt)}`,
    ];

    this.vitest.logger.log(`\n${table}\n\n ${badge} ${palette.dim(facts.join(' · '))}\n`);
  }

  private printFailures(testModules: ReadonlyArray<TestModule>, colors: boolean): void {
    const { logger } = this.vitest;
    const palette = createPalette(colors);

    for (const module of testModules) {
      const failedTests = [...module.children.allTests()].filter(
        (test) => test.result().state === 'failed',
      );

      for (const test of failedTests) {
        logger.error(`\n${palette.failed(' FAIL ')} ${module.relativeModuleId} > ${test.fullName}`);
        for (const error of test.result().errors ?? []) {
          logger.printError(error, { project: test.project });
        }
      }

      // The file itself failed to load, so there are no failed tests to show.
      if (module.state() === 'failed' && failedTests.length === 0) {
        logger.error(`\n${palette.failed(' FAIL ')} ${module.relativeModuleId}`);
        for (const error of module.errors()) {
          logger.printError(error, { project: module.project });
        }
      }
    }
  }
}
