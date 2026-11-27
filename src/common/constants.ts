export const ENV_VARS = {
  SOURCE_URI: 'MTC_SOURCE_URI',
  TARGET_URI: 'MTC_TARGET_URI',
  CONFIG: 'MTC_CONFIG',
} as const;

export const DEFAULT_CONFIG_PATH = 'mtc.config.json';

export const DEFAULT_BATCH_SIZE = 1000;
export const MAX_BATCH_SIZE = 50000;
export const DEFAULT_SAMPLE_LIMIT = 10;
export const MAX_SAMPLE_LIMIT = 1000;
export const CONNECTION_TIMEOUT_MS = 10000;
