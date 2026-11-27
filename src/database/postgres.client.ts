import pg from 'pg';
import type { Pool, QueryResultRow } from 'pg';
import { CONNECTION_TIMEOUT_MS } from '../common/constants.js';
import { MtcError, toErrorMessage } from '../common/errors.js';
import { writeProgress } from '../common/output.util.js';
import { quoteIdentifier, quoteTableName } from '../common/sql.util.js';
import type { TableRef } from '../config/mapping.types.js';
import type { DuplicateKey, Findings } from '../verification/verification.types.js';
import type { KeyedRow, KeyType, SchemaCatalog, TableSide } from './database.types.js';

/** Alias for the key column in every query, chosen so it cannot collide with a mapped column. */
const KEY_ALIAS = '__mtc_key';

/** Maps what PostgreSQL reports for a column to the type used when casting query parameters. */
const KEY_TYPE_BY_PG_TYPE: Record<string, KeyType> = {
  uuid: 'uuid',
  integer: 'integer',
  smallint: 'integer',
  bigint: 'bigint',
  text: 'text',
  'character varying': 'text',
  character: 'text',
};

/** A thin, read-only wrapper around one PostgreSQL connection pool. */
export class PostgresClient {
  private pool: Pool | null = null;

  constructor(private readonly label: string) {}

  async connect(uri: string): Promise<void> {
    const pool = new pg.Pool({
      connectionString: uri,
      max: 4,
      connectionTimeoutMillis: CONNECTION_TIMEOUT_MS,
    });
    pool.on('error', (error: Error) =>
      writeProgress(`${this.label} PostgreSQL connection error: ${error.message}\n`),
    );

    try {
      await pool.query('SELECT 1');
    } catch (error) {
      await pool.end().catch(() => undefined);
      throw new MtcError(`Could not connect to the ${this.label} database: ${toErrorMessage(error)}`);
    }

    this.pool = pool;
  }

  async disconnect(): Promise<void> {
    if (!this.pool) {
      return;
    }
    const pool = this.pool;
    this.pool = null;
    await pool.end();
  }

  /** Looks up the real type of the key column so queries can use its index. Also proves the table exists. */
  async describeSide(ref: TableRef, columns: string[]): Promise<TableSide> {
    const rows = await this.query(
      `SELECT format_type(a.atttypid, NULL) AS type FROM pg_attribute a ` +
        `WHERE a.attrelid = $1::regclass AND a.attname = $2 AND a.attnum > 0 AND NOT a.attisdropped`,
      [quoteTableName(ref.table), ref.key],
    );

    if (rows.length === 0) {
      throw new MtcError(`Column "${ref.key}" does not exist in ${ref.table} (${this.label})`);
    }

    const pgType = String(rows[0].type);
    const keyType = KEY_TYPE_BY_PG_TYPE[pgType];
    if (!keyType) {
      throw new MtcError(
        `Key column ${ref.table}.${ref.key} has type "${pgType}", which is not supported. ` +
          'Use a text, uuid, integer or bigint key.',
      );
    }

    return { table: ref.table, keyColumn: ref.key, keyType, columns };
  }

  /** Lists the tables, columns and primary keys of one schema, for generating a config. */
  async readCatalog(schema: string): Promise<SchemaCatalog> {
    const [columnRows, keyRows] = await Promise.all([
      this.query(
        `SELECT c.relname::text AS table_name, a.attname::text AS column_name, ` +
          `format_type(a.atttypid, NULL) AS data_type ` +
          `FROM pg_attribute a ` +
          `JOIN pg_class c ON c.oid = a.attrelid ` +
          `JOIN pg_namespace n ON n.oid = c.relnamespace ` +
          `WHERE n.nspname = $1 AND c.relkind IN ('r', 'p') AND a.attnum > 0 AND NOT a.attisdropped ` +
          `ORDER BY c.relname, a.attnum`,
        [schema],
      ),
      this.query(
        `SELECT c.relname::text AS table_name, array_agg(a.attname::text ORDER BY k.ord) AS key_columns ` +
          `FROM pg_index i ` +
          `JOIN pg_class c ON c.oid = i.indrelid ` +
          `JOIN pg_namespace n ON n.oid = c.relnamespace ` +
          `CROSS JOIN LATERAL unnest(i.indkey::int2[]) WITH ORDINALITY AS k(attnum, ord) ` +
          `JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum = k.attnum ` +
          `WHERE i.indisprimary AND n.nspname = $1 ` +
          `GROUP BY c.relname`,
        [schema],
      ),
    ]);

    if (columnRows.length === 0) {
      throw new MtcError(`The ${this.label} database has no tables in schema "${schema}"`);
    }

    return {
      schema,
      columns: columnRows.map((row) => ({
        table: String(row.table_name),
        column: String(row.column_name),
        pgType: String(row.data_type),
      })),
      primaryKeys: new Map(
        keyRows.map((row) => [String(row.table_name), (row.key_columns as string[]).map(String)]),
      ),
    };
  }

  async countRows(table: string): Promise<number> {
    const rows = await this.query(`SELECT COUNT(*)::bigint AS total FROM ${quoteTableName(table)}`);
    return Number(rows[0].total);
  }

  /** Walks the table in key order, one page at a time, without using OFFSET. */
  async *readPages(side: TableSide, pageSize: number): AsyncGenerator<KeyedRow[]> {
    const keyColumn = quoteIdentifier(side.keyColumn);
    const sql =
      `SELECT ${this.selectList(side)} FROM ${quoteTableName(side.table)} ` +
      `WHERE ${keyColumn} IS NOT NULL AND ($1::${side.keyType} IS NULL OR ${keyColumn} > $1::${side.keyType}) ` +
      `ORDER BY ${keyColumn} LIMIT $2`;

    let lastKey: string | null = null;

    while (true) {
      const rows: QueryResultRow[] = await this.query(sql, [lastKey, pageSize]);
      if (rows.length === 0) {
        return;
      }

      const page = rows.map((row) => {
        const { [KEY_ALIAS]: key, ...values } = row;
        return { key: String(key), values };
      });
      yield page;

      if (rows.length < pageSize) {
        return;
      }
      lastKey = page[page.length - 1].key;
    }
  }

  /** Loads the mapped columns for the given keys, keyed by the key as text. */
  async fetchByKeys(
    side: TableSide,
    keys: string[],
  ): Promise<Map<string, Record<string, unknown>>> {
    const rows = await this.query(
      `SELECT ${this.selectList(side)} FROM ${quoteTableName(side.table)} ` +
        `WHERE ${quoteIdentifier(side.keyColumn)} = ANY($1::${side.keyType}[])`,
      [keys],
    );

    const rowsByKey = new Map<string, Record<string, unknown>>();
    for (const row of rows) {
      const { [KEY_ALIAS]: key, ...values } = row;
      // If a key is duplicated, compare against the first copy; duplicates are reported separately.
      if (!rowsByKey.has(String(key))) {
        rowsByKey.set(String(key), values);
      }
    }
    return rowsByKey;
  }

  async findExistingKeys(side: TableSide, keys: string[]): Promise<Set<string>> {
    const keyColumn = quoteIdentifier(side.keyColumn);
    const rows = await this.query(
      `SELECT DISTINCT ${keyColumn}::text AS ${quoteIdentifier(KEY_ALIAS)} ` +
        `FROM ${quoteTableName(side.table)} WHERE ${keyColumn} = ANY($1::${side.keyType}[])`,
      [keys],
    );
    return new Set(rows.map((row) => String(row[KEY_ALIAS])));
  }

  async findDuplicateKeys(side: TableSide, sampleLimit: number): Promise<Findings<DuplicateKey>> {
    const keyColumn = quoteIdentifier(side.keyColumn);
    const grouped =
      `FROM ${quoteTableName(side.table)} WHERE ${keyColumn} IS NOT NULL ` +
      `GROUP BY ${keyColumn} HAVING COUNT(*) > 1`;

    const [totals, samples] = await Promise.all([
      this.query(`SELECT COUNT(*)::bigint AS total FROM (SELECT 1 ${grouped}) AS duplicated`),
      this.query(
        `SELECT ${keyColumn}::text AS ${quoteIdentifier(KEY_ALIAS)}, COUNT(*)::int AS copies ` +
          `${grouped} ORDER BY ${keyColumn} LIMIT $1`,
        [sampleLimit],
      ),
    ]);

    return {
      total: Number(totals[0].total),
      samples: samples.map((row) => ({ key: String(row[KEY_ALIAS]), copies: Number(row.copies) })),
    };
  }

  private selectList(side: TableSide): string {
    const columns = [...new Set(side.columns)].map(quoteIdentifier);
    const key = `${quoteIdentifier(side.keyColumn)}::text AS ${quoteIdentifier(KEY_ALIAS)}`;
    return [key, ...columns].join(', ');
  }

  private async query(text: string, values: unknown[] = []): Promise<QueryResultRow[]> {
    if (!this.pool) {
      throw new MtcError(`The ${this.label} database is not connected`);
    }

    try {
      const result = await this.pool.query(text, values);
      return result.rows;
    } catch (error) {
      throw new MtcError(`${this.label} database query failed: ${toErrorMessage(error)}`);
    }
  }
}
