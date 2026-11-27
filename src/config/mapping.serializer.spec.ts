import { parseMappingConfig } from './mapping.parser.js';
import type { MappingConfig } from './mapping.types.js';
import { toConfigFile } from './mapping.serializer.js';

describe('toConfigFile', () => {
  const config: MappingConfig = {
    tables: [
      {
        source: { table: 'public.users', key: 'id' },
        target: { table: 'public.users', key: 'id' },
        columns: [
          { source: 'name', target: 'name', type: 'string' },
          { source: 'full_address', target: 'address', type: 'string' },
        ],
      },
      {
        source: { table: 'old_shop.orders', key: 'id' },
        target: { table: 'new_shop.orders', key: 'order_id' },
        columns: [],
      },
    ],
  };

  it('leaves out anything that matches the source', () => {
    const file = toConfigFile(config) as { tables: Array<Record<string, unknown>> };
    expect(file.tables[0].target).toBeUndefined();
    expect(file.tables[0].columns).toEqual([
      { source: 'name', type: 'string' },
      { source: 'full_address', target: 'address', type: 'string' },
    ]);
    expect(file.tables[1].target).toEqual({ table: 'new_shop.orders', key: 'order_id' });
  });

  it('parses back to exactly the same config', () => {
    expect(parseMappingConfig(toConfigFile(config))).toEqual(config);
  });
});
