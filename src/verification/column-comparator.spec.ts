import type { ColumnMapping } from '../config/mapping.types.js';
import { compareColumns } from './column-comparator.js';

const columns: ColumnMapping[] = [
  { source: 'name', target: 'name', type: 'string' },
  { source: 'full_address', target: 'address', type: 'string' },
  { source: 'created_at', target: 'created_at', type: 'date' },
];

describe('compareColumns', () => {
  const sourceRow = {
    name: 'Asha',
    full_address: 'Surat',
    created_at: new Date('2024-05-01T10:00:00.000Z'),
  };

  it('returns nothing when the target row matches, including renamed columns', () => {
    const targetRow = {
      name: 'Asha',
      address: 'Surat',
      created_at: new Date('2024-05-01T10:00:00.000Z'),
    };
    expect(compareColumns(sourceRow, targetRow, columns)).toEqual([]);
  });

  it('reports lost and shifted values by source column name', () => {
    const targetRow = {
      name: 'Asha',
      address: null,
      created_at: new Date('2024-05-01T10:00:01.000Z'),
    };
    const differing = compareColumns(sourceRow, targetRow, columns).map((d) => d.column);
    expect(differing).toEqual(['full_address', 'created_at']);
  });
});
