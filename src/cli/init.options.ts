import { DEFAULT_CONFIG_PATH, ENV_VARS } from '../common/constants.js';
import { requireValue } from '../common/option.util.js';

const DEFAULT_SCHEMA = 'public';

export interface RawInitOptions {
  sourceUri?: string;
  targetUri?: string;
  sourceSchema?: string;
  targetSchema?: string;
  output?: string;
  force?: boolean;
}

export interface InitRunOptions {
  sourceUri: string;
  targetUri: string;
  sourceSchema: string;
  targetSchema: string;
  outputPath: string;
  force: boolean;
}

/** Combines CLI flags with environment variables (flags win) and fills in defaults. */
export function resolveInitOptions(raw: RawInitOptions, env: NodeJS.ProcessEnv): InitRunOptions {
  const sourceSchema = requireValue(raw.sourceSchema ?? DEFAULT_SCHEMA, 'source schema');

  return {
    sourceUri: requireValue(
      raw.sourceUri ?? env[ENV_VARS.SOURCE_URI],
      `source database connection string. Pass --source-uri or set ${ENV_VARS.SOURCE_URI}`,
    ),
    targetUri: requireValue(
      raw.targetUri ?? env[ENV_VARS.TARGET_URI],
      `target database connection string. Pass --target-uri or set ${ENV_VARS.TARGET_URI}`,
    ),
    sourceSchema,
    targetSchema: requireValue(raw.targetSchema ?? sourceSchema, 'target schema'),
    outputPath: requireValue(
      raw.output ?? env[ENV_VARS.CONFIG] ?? DEFAULT_CONFIG_PATH,
      'output path. Pass --output <path>',
    ),
    force: raw.force === true,
  };
}
