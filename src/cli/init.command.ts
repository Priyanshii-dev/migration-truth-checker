import { Command, CommandRunner, Option } from 'nest-commander';
import { EXIT_CODES, toErrorMessage } from '../common/errors.js';
import { writeProgress, writeResult } from '../common/output.util.js';
import { MappingConfigService } from '../config/mapping-config.service.js';
import { DatabaseService } from '../database/database.service.js';
import { InitService } from '../init/init.service.js';
import { type RawInitOptions, resolveInitOptions } from './init.options.js';

@Command({
  name: 'init',
  description: 'Read both databases and generate a mapping config to start from',
})
export class InitCommand extends CommandRunner {
  constructor(
    private readonly configService: MappingConfigService,
    private readonly databases: DatabaseService,
    private readonly initService: InitService,
  ) {
    super();
  }

  async run(_passedParams: string[], rawOptions: RawInitOptions = {}): Promise<void> {
    try {
      const options = resolveInitOptions(rawOptions, process.env);
      await this.databases.connect(options.sourceUri, options.targetUri);

      const { config, warnings } = await this.initService.generate(
        options.sourceSchema,
        options.targetSchema,
      );
      for (const warning of warnings) {
        writeProgress(`Warning: ${warning}\n`);
      }

      await this.configService.save(options.outputPath, config, options.force);

      const columnCount = config.tables.reduce((total, table) => total + table.columns.length, 0);
      writeResult(
        `Wrote ${options.outputPath}: ${config.tables.length} tables, ${columnCount} columns.\n` +
          'Review it, then run: mtc verify\n',
      );
      process.exitCode = EXIT_CODES.OK;
    } catch (error) {
      process.stderr.write(`Error: ${toErrorMessage(error)}\n`);
      process.exitCode = EXIT_CODES.ERROR;
    } finally {
      await this.databases.disconnect();
    }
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

  @Option({ flags: '--source-schema <name>', description: 'Schema to read in the source (default public)' })
  parseSourceSchema(value: string): string {
    return value;
  }

  @Option({
    flags: '--target-schema <name>',
    description: 'Schema to read in the target (default: same as the source schema)',
  })
  parseTargetSchema(value: string): string {
    return value;
  }

  @Option({ flags: '-o, --output <path>', description: 'Where to write the config (default mtc.config.json)' })
  parseOutput(value: string): string {
    return value;
  }

  @Option({ flags: '--force', description: 'Overwrite the output file if it already exists' })
  parseForce(): boolean {
    return true;
  }
}
