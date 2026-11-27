import { normalizeValue } from './normalize.util.js';

describe('normalizeValue', () => {
  it('treats null and undefined as the same thing', () => {
    expect(normalizeValue(null, 'string')).toBeNull();
    expect(normalizeValue(undefined, 'number')).toBeNull();
  });

  it('compares dates by instant, whatever the input shape', () => {
    const asDate = normalizeValue(new Date('2024-05-01T10:00:00.000Z'), 'date');
    const asIso = normalizeValue('2024-05-01T10:00:00.000Z', 'date');
    expect(asDate).toBe(asIso);
  });

  it('ignores trailing zeros on numbers that PostgreSQL returns as strings', () => {
    expect(normalizeValue('10.50', 'number')).toBe(normalizeValue(10.5, 'number'));
  });

  it('reads common boolean spellings', () => {
    expect(normalizeValue('t', 'boolean')).toBe('true');
    expect(normalizeValue(0, 'boolean')).toBe('false');
  });

  it('ignores key order inside json values', () => {
    expect(normalizeValue({ b: 1, a: { d: 2, c: 3 } }, 'json')).toBe(
      normalizeValue({ a: { c: 3, d: 2 }, b: 1 }, 'json'),
    );
  });

  it('reads json stored as text', () => {
    expect(normalizeValue('{"a":1}', 'json')).toBe(normalizeValue({ a: 1 }, 'json'));
  });

  it('keeps strings exactly as they are', () => {
    expect(normalizeValue(' Asha ', 'string')).toBe(' Asha ');
  });
});
