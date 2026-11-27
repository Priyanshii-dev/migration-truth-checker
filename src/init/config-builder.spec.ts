import type { SchemaCatalog } from '../database/database.types.js';
import { buildConfig } from './config-builder.js';

function catalog(
  schema: string,
  tables: Record<string, Record<string, string>>,
  keys: Record<string, string[]>,
): SchemaCatalog {
  return {
    schema,
    columns: Object.entries(tables).flatMap(([table, columns]) =>
      Object.entries(columns).map(([column, pgType]) => ({ table, column, pgType })),
    ),
    primaryKeys: new Map(Object.entries(keys)),
  };
}

describe('buildConfig', () => {
  const users = { id: 'integer', name: 'text', age: 'integer', created_at: 'timestamp with time zone' };

  it('matches same-named tables and maps column types', () => {
    const source = catalog('public', { users }, { users: ['id'] });
    const target = catalog('public', { users }, { users: ['id'] });

    const { config, warnings } = buildConfig(source, target);

    expect(warnings).toEqual([]);
    expect(config.tables).toHaveLength(1);
    expect(config.tables[0].source).toEqual({ table: 'public.users', key: 'id' });
    expect(config.tables[0].columns.map((c) => `${c.source}:${c.type}`)).toEqual([
      'name:string',
      'age:number',
      'created_at:date',
    ]);
  });

  it('uses the target schema name when the schemas differ', () => {
    const source = catalog('old_shop', { users }, { users: ['id'] });
    const target = catalog('new_shop', { users }, { users: ['id'] });
    const [table] = buildConfig(source, target).config.tables;
    expect(table.target.table).toBe('new_shop.users');
  });

  it('skips tables that are missing, keyless or composite, and says why', () => {
    const source = catalog(
      'public',
      { users, only_old: { id: 'integer' }, no_key: { a: 'text' }, pairs: { a: 'integer', b: 'integer' } },
      { users: ['id'], only_old: ['id'], pairs: ['a', 'b'] },
    );
    const target = catalog('public', { users, no_key: { a: 'text' }, pairs: { a: 'integer', b: 'integer' } }, {});

    const { config, warnings } = buildConfig(source, target);

    expect(config.tables.map((t) => t.source.table)).toEqual(['public.users']);
    expect(warnings.join('\n')).toMatch(/only_old.*no table named/);
    expect(warnings.join('\n')).toMatch(/no_key.*no primary key/);
    expect(warnings.join('\n')).toMatch(/pairs.*composite/);
  });

  it('leaves out columns the target does not have and warns about them', () => {
    const source = catalog('public', { users }, { users: ['id'] });
    const target = catalog('public', { users: { id: 'integer', name: 'text' } }, { users: ['id'] });

    const { config, warnings } = buildConfig(source, target);

    expect(config.tables[0].columns.map((c) => c.source)).toEqual(['name']);
    expect(warnings.join('\n')).toMatch(/users\.age.*no column with this name/);
  });

  it('warns about unknown and mismatched types', () => {
    const source = catalog('public', { t: { id: 'integer', status: 'order_status', n: 'integer' } }, { t: ['id'] });
    const target = catalog('public', { t: { id: 'integer', status: 'order_status', n: 'text' } }, { t: ['id'] });

    const { warnings } = buildConfig(source, target);

    expect(warnings.join('\n')).toMatch(/status.*unknown type/);
    expect(warnings.join('\n')).toMatch(/t\.n.*"integer" in the source but "text" in the target/);
  });

  it('fails with the reasons when nothing can be matched', () => {
    const source = catalog('public', { a: { id: 'integer' } }, { a: ['id'] });
    const target = catalog('public', { b: { id: 'integer' } }, { b: ['id'] });
    expect(() => buildConfig(source, target)).toThrow(/No tables could be matched/);
  });
});
