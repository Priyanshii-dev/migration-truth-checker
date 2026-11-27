import { quoteIdentifier, quoteTableName } from './sql.util.js';

describe('sql helpers', () => {
  it('quotes plain identifiers', () => {
    expect(quoteIdentifier('user_id')).toBe('"user_id"');
  });

  it('quotes schema qualified table names', () => {
    expect(quoteTableName('public.users')).toBe('"public"."users"');
  });

  it('rejects anything that could change the query', () => {
    expect(() => quoteIdentifier('users; DROP TABLE users')).toThrow();
    expect(() => quoteIdentifier('"users"')).toThrow();
    expect(() => quoteTableName('a.b.c d')).toThrow();
  });
});
