import { Command, CommandRunner, Option } from 'nest-commander';
import { EXIT_CODES, toErrorMessage } from '../common/errors.js';
import { writeResult } from '../common/output.util.js';
import { MappingConfigService } from '../config/mapping-config.service.js';
import { DatabaseService } from '../database/database.service.js';
import { formatReport } from '../reporting/text-report.js';
import { VerifierService } from '../verification/verifier.service.js';
import { type RawVerifyOptions, resolveRunOptions } from './verify.options.js';

@Command({
  name: 'verify',
  description: 'Check that a PostgreSQL migration preserved the original data',
})
export class VerifyCommand extends CommandRunner {
  constructor(
    private readonly configService: MappingConfigService,
    private readonly databases: DatabaseService,
    private readonly verifier: VerifierService,
  ) {
    super();
  }

  async run(_passedParams: string[], rawOptions: RawVerifyOptions = {}): Promise<void> {
    try {
      const options = resolveRunOptions(rawOptions, process.env);
      const config = await this.configService.load(options.configPath);

      await this.databases.connect(options.sourceUri, options.targetUri);

      const report = await this.verifier.verifyAll(config, {
        batchSize: options.batchSize,
        sampleLimit: options.sampleLimit,
        checkExtra: options.checkExtra,
        checkDuplicates: options.checkDuplicates,
      });

      writeResult(options.json ? `${JSON.stringify(report, null, 2)}\n` : formatReport(report));
      process.exitCode = report.passed ? EXIT_CODES.OK : EXIT_CODES.MISMATCH;
    } catch (error) {
      process.stderr.write(`Error: ${toErrorMessage(error)}\n`);
      process.exitCode = EXIT_CODES.ERROR;
    } finally {
      await this.databases.disconnect();
    }
  }

  @Option({ flags: '-c, --config <path>', description: 'Path to the mapping config (JSON)' })
  parseConfig(value: string): string {
    return value;
  }

  @Option({
    flags: '--source-uri <uri>',
    description: 'Connection string of the original database (or set MTC_SOURCE_URI)',
  })
  parseSourceUri(value: string): string {
    return value;
  }

  @Option({
    flags: '--target-uri <uri>',
    description: 'Connection string of the migrated database (or set MTC_TARGET_URI)',
  })
  parseTargetUri(value: string): string {
    return value;
  }

  @Option({ flags: '--json', description: 'Print the report as JSON on stdout' })
  parseJson(): boolean {
    return true;
  }

  @Option({ flags: '--batch-size <n>', description: 'Rows compared per round trip (default 1000)' })
  parseBatchSize(value: string): number {
    return Number.parseInt(value, 10);
  }

  @Option({ flags: '--sample-limit <n>', description: 'Findings kept per category (default 10)' })
  parseSampleLimit(value: string): number {
    return Number.parseInt(value, 10);
  }

  @Option({ flags: '--skip-extra', description: 'Skip the scan for rows that only exist in the target' })
  parseSkipExtra(): boolean {
    return true;
  }

  @Option({ flags: '--skip-duplicates', description: 'Skip the duplicate key check' })
  parseSkipDuplicates(): boolean {
    return true;
  }
}
