import { mapPgType } from './type-mapper.js';

describe('mapPgType', () => {
  it('maps common types to a comparison type', () => {
    expect(mapPgType('integer').type).toBe('number');
    expect(mapPgType('numeric').type).toBe('number');
    expect(mapPgType('boolean').type).toBe('boolean');
    expect(mapPgType('timestamp with time zone').type).toBe('date');
    expect(mapPgType('date').type).toBe('date');
    expect(mapPgType('jsonb').type).toBe('json');
    expect(mapPgType('text').type).toBe('string');
    expect(mapPgType('uuid').type).toBe('string');
  });

  it('compares arrays as json', () => {
    expect(mapPgType('integer[]').type).toBe('json');
  });

  it('keeps bigint exact by comparing it as text', () => {
    expect(mapPgType('bigint')).toEqual({ type: 'string', fallback: false });
  });

  it('flags types it does not know', () => {
    expect(mapPgType('order_status')).toEqual({ type: 'string', fallback: true });
  });
});
