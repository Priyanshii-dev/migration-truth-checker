import { resolveRunOptions } from './verify.options.js';

describe('resolveRunOptions', () => {
  const env = { MTC_SOURCE_URI: 'postgres://old/db', MTC_TARGET_URI: 'postgres://new/db' };

  it('falls back to environment variables for connection strings', () => {
    const options = resolveRunOptions({ config: 'mtc.config.json' }, env);
    expect(options.sourceUri).toBe('postgres://old/db');
    expect(options.targetUri).toBe('postgres://new/db');
  });

  it('lets flags override the environment', () => {
    const options = resolveRunOptions({ config: 'c.json', sourceUri: 'postgres://flag/db' }, env);
    expect(options.sourceUri).toBe('postgres://flag/db');
  });

  it('applies defaults and honours skip flags', () => {
    const options = resolveRunOptions({ config: 'c.json', skipExtra: true }, env);
    expect(options.batchSize).toBe(1000);
    expect(options.checkExtra).toBe(false);
    expect(options.checkDuplicates).toBe(true);
  });

  it('uses mtc.config.json unless another config is given', () => {
    expect(resolveRunOptions({}, env).configPath).toBe('mtc.config.json');
    expect(resolveRunOptions({}, { ...env, MTC_CONFIG: 'other.json' }).configPath).toBe('other.json');
    expect(resolveRunOptions({ config: 'flag.json' }, { ...env, MTC_CONFIG: 'other.json' }).configPath).toBe(
      'flag.json',
    );
  });

  it('fails clearly when a connection string is missing', () => {
    expect(() => resolveRunOptions({ config: 'c.json' }, {})).toThrow(/MTC_SOURCE_URI/);
    expect(() => resolveRunOptions({ config: 'c.json' }, { MTC_SOURCE_URI: 'x' })).toThrow(
      /MTC_TARGET_URI/,
    );
  });

  it('rejects bad numbers', () => {
    expect(() => resolveRunOptions({ config: 'c.json', batchSize: Number.NaN }, env)).toThrow(
      /--batch-size/,
    );
    expect(() => resolveRunOptions({ config: 'c.json', batchSize: 0 }, env)).toThrow();
  });
});
