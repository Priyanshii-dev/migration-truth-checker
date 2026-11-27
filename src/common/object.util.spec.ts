import { sortKeysDeep } from './object.util.js';

describe('sortKeysDeep', () => {
  it('sorts keys at every level and leaves arrays in order', () => {
    const result = JSON.stringify(sortKeysDeep({ b: [{ z: 1, y: 2 }], a: 1 }));
    expect(result).toBe('{"a":1,"b":[{"y":2,"z":1}]}');
  });

  it('serialises dates through toJSON', () => {
    expect(sortKeysDeep(new Date('2024-01-01T00:00:00.000Z'))).toBe('2024-01-01T00:00:00.000Z');
  });

  it('passes primitives and null through untouched', () => {
    expect(sortKeysDeep(5)).toBe(5);
    expect(sortKeysDeep(null)).toBeNull();
  });
});
