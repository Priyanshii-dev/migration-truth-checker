import { resolveInitOptions } from './init.options.js';

describe('resolveInitOptions', () => {
  const env = { MTC_SOURCE_URI: 'postgres://old/db', MTC_TARGET_URI: 'postgres://new/db' };

  it('applies defaults', () => {
    const options = resolveInitOptions({}, env);
    expect(options.sourceSchema).toBe('public');
    expect(options.targetSchema).toBe('public');
    expect(options.outputPath).toBe('mtc.config.json');
    expect(options.force).toBe(false);
  });

  it('uses the source schema for the target unless told otherwise', () => {
    expect(resolveInitOptions({ sourceSchema: 'old_shop' }, env).targetSchema).toBe('old_shop');
    expect(
      resolveInitOptions({ sourceSchema: 'old_shop', targetSchema: 'new_shop' }, env).targetSchema,
    ).toBe('new_shop');
  });

  it('fails clearly when a connection string is missing', () => {
    expect(() => resolveInitOptions({}, {})).toThrow(/MTC_SOURCE_URI/);
  });
});
