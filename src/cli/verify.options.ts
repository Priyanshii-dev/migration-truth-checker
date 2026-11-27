import {
  DEFAULT_BATCH_SIZE,
  DEFAULT_CONFIG_PATH,
  DEFAULT_SAMPLE_LIMIT,
  ENV_VARS,
  MAX_BATCH_SIZE,
  MAX_SAMPLE_LIMIT,
} from '../common/constants.js';
import { MtcError } from '../common/errors.js';
import { requireValue } from '../common/option.util.js';

export interface RawVerifyOptions {
  config?: string;
  sourceUri?: string;
  targetUri?: string;
  json?: boolean;
  batchSize?: number;
  sampleLimit?: number;
  skipExtra?: boolean;
  skipDuplicates?: boolean;
}

export interface VerifyRunOptions {
  configPath: string;
  sourceUri: string;
  targetUri: string;
  json: boolean;
  batchSize: number;
  sampleLimit: number;
  checkExtra: boolean;
  checkDuplicates: boolean;
}

function readPositiveInt(
  value: number | undefined,
  fallback: number,
  name: string,
  max: number,
): number {
  if (value === undefined) {
    return fallback;
  }
  if (!Number.isInteger(value) || value < 1 || value > max) {
    throw new MtcError(`${name} must be a whole number between 1 and ${max}`);
  }
  return value;
}

/** Combines CLI flags with environment variables (flags win) and validates the result. */
export function resolveRunOptions(raw: RawVerifyOptions, env: NodeJS.ProcessEnv): VerifyRunOptions {
  return {
    configPath: requireValue(
      raw.config ?? env[ENV_VARS.CONFIG] ?? DEFAULT_CONFIG_PATH,
      'config file. Pass --config <path>',
    ),
    sourceUri: requireValue(
      raw.sourceUri ?? env[ENV_VARS.SOURCE_URI],
      `source database connection string. Pass --source-uri or set ${ENV_VARS.SOURCE_URI}`,
    ),
    targetUri: requireValue(
      raw.targetUri ?? env[ENV_VARS.TARGET_URI],
      `target database connection string. Pass --target-uri or set ${ENV_VARS.TARGET_URI}`,
    ),
    json: raw.json === true,
    batchSize: readPositiveInt(raw.batchSize, DEFAULT_BATCH_SIZE, '--batch-size', MAX_BATCH_SIZE),
    sampleLimit: readPositiveInt(
      raw.sampleLimit,
      DEFAULT_SAMPLE_LIMIT,
      '--sample-limit',
      MAX_SAMPLE_LIMIT,
    ),
    checkExtra: raw.skipExtra !== true,
    checkDuplicates: raw.skipDuplicates !== true,
  };
}
