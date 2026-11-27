import { parseMappingConfig } from './mapping.parser.js';

const validConfig = () => ({
  tables: [
    {
      source: { table: 'public.users', key: 'id' },
      columns: [
        { source: 'name', type: 'string' },
        { source: 'full_address', target: 'address', type: 'string' },
      ],
    },
  ],
});

describe('parseMappingConfig', () => {
  it('defaults the target to the source and column names to the source name', () => {
    const [table] = parseMappingConfig(validConfig()).tables;
    expect(table.target).toEqual({ table: 'public.users', key: 'id' });
    expect(table.columns).toEqual([
      { source: 'name', target: 'name', type: 'string' },
      { source: 'full_address', target: 'address', type: 'string' },
    ]);
  });

  it('lets the target override only what changed', () => {
    const config = validConfig() as { tables: Array<Record<string, unknown>> };
    config.tables[0].target = { table: 'app.users_v2' };
    const [table] = parseMappingConfig(config).tables;
    expect(table.target).toEqual({ table: 'app.users_v2', key: 'id' });
  });

  it('rejects a config without tables', () => {
    expect(() => parseMappingConfig({ tables: [] })).toThrow(/tables/);
  });

  it('rejects unknown column types and says where', () => {
    const config = validConfig();
    (config.tables[0].columns[0] as { type: string }).type = 'varchar';
    expect(() => parseMappingConfig(config)).toThrow(/tables\[0\]\.columns\[0\]\.type/);
  });

  it('rejects unsafe table and column names', () => {
    const badTable = validConfig();
    badTable.tables[0].source.table = 'users; DROP TABLE users';
    expect(() => parseMappingConfig(badTable)).toThrow(/source\.table/);

    const badColumn = validConfig();
    badColumn.tables[0].columns[0].source = 'name"';
    expect(() => parseMappingConfig(badColumn)).toThrow(/columns\[0\]\.source/);
  });

  it('requires a key column', () => {
    const config = validConfig();
    delete (config.tables[0].source as { key?: string }).key;
    expect(() => parseMappingConfig(config)).toThrow(/source\.key/);
  });
});
