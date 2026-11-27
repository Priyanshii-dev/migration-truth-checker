# migration-truth-checker

[![npm version](https://img.shields.io/npm/v/migration-truth-checker.svg)](https://www.npmjs.com/package/migration-truth-checker)
[![license](https://img.shields.io/npm/l/migration-truth-checker.svg)](LICENSE)
[![node](https://img.shields.io/node/v/migration-truth-checker.svg)](https://nodejs.org)

**A command line tool that independently checks that a PostgreSQL data migration kept your data intact.**

Your migration script says "done". This tool answers a different question:
*is the data in the new place actually the same as the data in the old place?*

It connects to a **source** and a **target** database, compares them table by table using each
table's key column, and exits with a non-zero code when it finds a difference, so it can fail a CI
pipeline.

## Table of contents

- [What it checks](#what-it-checks)
- [How it works](#how-it-works)
- [Requirements](#requirements)
- [Installation](#installation)
- [Quick start](#quick-start)
- [Usage](#usage)
  - [`mtc init`: generate a config](#mtc-init-generate-a-config)
  - [`mtc verify`: check the migration](#mtc-verify-check-the-migration)
- [Configuration](#configuration)
- [Try it with the sample data](#try-it-with-the-sample-data)
- [Testing](#testing)
- [Project structure](#project-structure)
- [Known limitations](#known-limitations)
- [Development](#development)
- [License](#license)

## What it checks

| Check | What it finds |
| --- | --- |
| Missing rows | Rows in the source that never reached the target |
| Extra rows | Rows in the target that do not exist in the source |
| Duplicate keys | The same key appearing more than once, in either table |
| Column mismatches | Values that changed on the way: lost values, wrong types, shifted dates, altered JSON |

**Good for**

- Moving data from an old PostgreSQL server or database to a new one.
- Copying data into a restructured table (renamed table, renamed columns) in the same database.
- Re-running an ETL job and checking that its output still matches the original.

**Read-only.** Neither database is modified; only `SELECT` queries are used. This is a
verification tool: it reports differences but does not fix or synchronise anything.

## How it works

1. You describe, in a small JSON file, which source table maps to which target table and how
   columns are renamed.
2. The tool reads the source table in key order, one batch at a time, and fetches the matching
   target rows by key.
3. Each mapped column is normalised (dates to milliseconds, numbers to canonical text, JSON with
   sorted keys, and so on) and compared.
4. It then walks the target table to find rows with no matching source row, and checks both key
   columns for duplicates.

The key column's type (`text`, `uuid`, `integer`, `bigint`) is detected automatically, so queries
can use the key's index.

## Requirements

- Node.js **20.12** or newer
- Read access to both databases
- A key column on every table that uniquely identifies a row (normally the primary key)

## Installation

```bash
npm install -g migration-truth-checker
```

With pnpm: `pnpm add -g migration-truth-checker`. To run it without installing:
`npx migration-truth-checker verify`.

The command is `mtc`.

## Quick start

1. Create a `.env` file in the folder you will run the tool from:

   ```
   MTC_SOURCE_URI=postgres://user:password@old-host:5432/olddb
   MTC_TARGET_URI=postgres://user:password@new-host:5432/newdb
   ```

2. Generate a config from both databases, then read it and fix anything it could not guess:

   ```bash
   mtc init
   ```

3. Check the migration:

   ```bash
   mtc verify
   ```

## Usage

### `mtc init`: generate a config

Writing the mapping by hand is slow when you have many tables. `mtc init` reads both databases and
writes a starting `mtc.config.json` for you.

What it does:

- Matches tables by **name** between the source and target schema.
- Takes each table's **primary key** as the key column.
- Maps every column that exists in both tables, choosing the comparison type from the PostgreSQL
  type (`integer` and `numeric` become `number`, `timestamp` and `date` become `date`, `jsonb` and
  arrays become `json`, `bigint` is compared as exact text, everything else as `string`).
- Prints a warning for anything it left out or guessed: tables with no match, no primary key or a
  composite key, columns that exist on only one side, unknown types.

> **Always read the result before trusting it.** Renamed tables and renamed columns cannot be
> guessed; add them by hand (see [Configuration](#configuration)).

| Flag | Default | Description |
| --- | --- | --- |
| `--source-schema <name>` | `public` | Schema to read in the source database |
| `--target-schema <name>` | same as source | Schema to read in the target database |
| `-o, --output <path>` | `MTC_CONFIG`, else `mtc.config.json` | Where to write the config |
| `--force` | off | Overwrite the output file if it exists (otherwise it stops) |
| `--source-uri`, `--target-uri` | `MTC_SOURCE_URI`, `MTC_TARGET_URI` | Connection strings |

Example for two schemas in one database:

```bash
mtc init --source-schema old_shop --target-schema new_shop
```

### `mtc verify`: check the migration

Pass connection strings with environment variables so passwords stay out of your shell history.

**Windows (Command Prompt)**

```bat
set MTC_SOURCE_URI=postgres://user:password@old-host:5432/olddb
set MTC_TARGET_URI=postgres://user:password@new-host:5432/newdb
mtc verify --config mtc.config.json
```

**Windows (PowerShell)**

```powershell
$env:MTC_SOURCE_URI = "postgres://user:password@old-host:5432/olddb"
$env:MTC_TARGET_URI = "postgres://user:password@new-host:5432/newdb"
mtc verify --config mtc.config.json
```

**macOS / Linux**

```bash
export MTC_SOURCE_URI="postgres://user:password@old-host:5432/olddb"
export MTC_TARGET_URI="postgres://user:password@new-host:5432/newdb"
mtc verify --config mtc.config.json
```

Comparing two tables inside **one** database? Use the same connection string for both variables
and point `source.table` and `target.table` at the two tables.

You can also pass `--source-uri` and `--target-uri` directly. Flags take priority over
environment variables.

#### Using a `.env` file

To avoid setting variables every time, create a file named `.env` in the folder you run the tool
from (`.env.example` shows the format):

```
MTC_SOURCE_URI=postgres://user:password@old-host:5432/olddb
MTC_TARGET_URI=postgres://user:password@new-host:5432/newdb
MTC_CONFIG=mtc.config.json
```

Then just run `mtc verify`. A few rules:

- The file is read from the current folder. Variables already set in your shell win over the file.
- `--config` defaults to `mtc.config.json`, so `MTC_CONFIG` is optional.
- Special characters in a password must be URL-encoded (`@` becomes `%40`).
- `.env` contains passwords. It is listed in `.gitignore`; never commit it.

#### Options

| Flag | Default | Description |
| --- | --- | --- |
| `-c, --config <path>` | `MTC_CONFIG`, else `mtc.config.json` | Mapping file |
| `--source-uri <uri>` | `MTC_SOURCE_URI` | Connection string of the original database |
| `--target-uri <uri>` | `MTC_TARGET_URI` | Connection string of the migrated database |
| `--json` | off | Print the report as JSON on stdout |
| `--batch-size <n>` | 1000 | Rows compared per round trip (max 50000) |
| `--sample-limit <n>` | 10 | Example findings kept per category, max 1000 (counts are always exact) |
| `--skip-extra` | off | Skip the scan for rows that only exist in the target |
| `--skip-duplicates` | off | Skip the duplicate key check |

#### Example output

```
public.users -> public.users  [FAIL]
  rows in source            1200
  rows in target            1199
  rows checked              1200
  missing in target         1
      - 4821
  extra in target           0
  duplicate keys (source)   0
  duplicate keys (target)   0
  column mismatches         2
      - 977  address: source=Surat  target=null
      - 978  created_at: source=1714557600000  target=1714557601000

Result: FAILED (842 ms)
```

Progress messages go to stderr, so `--json > report.json` produces a clean file.

#### Exit codes

| Code | Meaning |
| --- | --- |
| `0` | Everything matched |
| `1` | Verification ran and found differences |
| `2` | The tool could not run (bad config, connection failure, query error) |

## Configuration

`mtc init` writes the config file for you. To write it by hand, create `mtc.config.json`:

```json
{
  "tables": [
    {
      "source": { "table": "public.users", "key": "id" },
      "target": { "table": "public.users", "key": "id" },
      "columns": [
        { "source": "name", "type": "string" },
        { "source": "created_at", "type": "date" },
        { "source": "full_address", "target": "address", "type": "string" }
      ]
    }
  ]
}
```

### Config reference

| Key | Required | Description |
| --- | --- | --- |
| `tables[].source.table` | yes | Source table, `table` or `schema.table` |
| `tables[].source.key` | yes | Column that uniquely identifies a source row |
| `tables[].target.table` | no | Target table. Defaults to the source table name |
| `tables[].target.key` | no | Target key column. Defaults to the source key |
| `tables[].columns[].source` | yes | Column name in the source table |
| `tables[].columns[].target` | no | Column name in the target table. Defaults to the source name |
| `tables[].columns[].type` | yes | How to compare the values, see below |

Only the columns you list are compared. Table and column names may contain only letters, numbers
and underscores, and are case sensitive, so write them exactly as they appear in PostgreSQL.

### Column types

| Type | Comparison |
| --- | --- |
| `string` | Exact text match |
| `number` | Compared numerically, so `10.50` equals `10.5` |
| `boolean` | `true`/`false`, plus `t`/`f` and `1`/`0` |
| `date` | Compared by instant in milliseconds, for `date`, `timestamp` and `timestamptz` columns |
| `json` | Deep comparison ignoring key order. Works with `json`, `jsonb` and JSON stored as text |

`NULL` on both sides counts as equal.

## Try it with the sample data

The `sample-data/` folder lets you see the tool find real problems without touching your own data.
The "new" side contains deliberately damaged rows (missing, extra, duplicated and changed values),
and the `reviews` table is left untouched, so it should pass.

| File | What it is |
| --- | --- |
| `old_data.sql`, `new_data.sql` | Seven tables in the `public` schema, for **two separate databases** (old and new) |
| `mtc.config.sample.json` | Ready-made mapping for the two files above |
| `old_shop.sql`, `new_shop.sql` | The same data as two schemas (`old_shop`, `new_shop`) inside **one database** |

Two databases:

1. Load `old_data.sql` into one database and `new_data.sql` into the other.
2. Point `MTC_SOURCE_URI` and `MTC_TARGET_URI` at them.
3. Run `mtc verify --config sample-data/mtc.config.sample.json`.

One database with two schemas: load `old_shop.sql` and `new_shop.sql`, then run
`mtc init --source-schema old_shop --target-schema new_shop`. Renamed tables (`customers` to
`clients`, `products` to `items`) cannot be guessed, so add them to the generated config by hand.

## Testing

The project is tested with [Vitest](https://vitest.dev). Run the whole suite with:

```bash
pnpm test
```

and the results appear as a **Test Coverage Report** table: one row per test file, grouped by
module, with a subtotal for each module and a grand total.

<p align="center">
  <img src="docs/test-report.png" alt="Test report table printed by pnpm test, all tests passing" width="720">
</p>

> **Note:** despite its title, the table shows test *results* (how many tests ran and passed), not
> code coverage. For code coverage, run `pnpm test:cov`; the coverage table is printed right
> underneath. You can change the title, see [Customise the report](#customise-the-report).

### Test commands

| Command | What it does |
| --- | --- |
| `pnpm test` | Run all tests once and print the report table |
| `pnpm test:watch` | Re-run the tests whenever a file changes |
| `pnpm test:verbose` | Run all tests and list every single test case by name |
| `pnpm test:cov` | Run all tests and also print code coverage |

The command exits with a non-zero code when any test fails, so it works in CI as well.

### How to read the report

| Column | Meaning |
| --- | --- |
| **Module** | The folder the test file lives in, under `src/` or `test/`. For example `src/config/...` is shown as `Config`. |
| **Component** | The test file's name without `.spec.ts`. For example `mapping.parser.spec.ts` is shown as `mapping.parser`. |
| **Test Cases** | How many tests ran in that file (passed plus failed). Skipped tests are not counted here; they are listed in the line under the table. |
| **Failures** | How many of those tests failed. Shown in red when above zero. |
| **Durations** | Time spent running the file's tests, such as `12ms`, `1.5s` or `3m 7s`. Subtotals and the TOTAL add the files together, so they can be longer than the real run time, which is shown under the table as "finished in". |
| **Success Rate** | Share of test cases that passed. It is cut (not rounded) to one decimal, so a run with even one failure can never show `100.0%`. |

The **Subtotal** row adds up one module, and **TOTAL** adds up everything. The success rate is
coloured so problems stand out:

| Success rate | Look |
| --- | --- |
| 90% and above | Green badge |
| 50% to 89.9% | Orange text |
| Below 50% | Red badge |
| No test cases (`n/a`) | Grey |

The line under the table says **PASSED** or **FAILED** and gives the number of test files, tests,
skipped tests and the real time the run took.

### When a test fails

The details of each failure (the test's name, what was expected, what was received, and the line
of code) are printed **above** the table, so the table is always the last thing on screen. The
failing file is also highlighted in the table:

<p align="center">
  <img src="docs/test-report-failing.png" alt="Test report table with failures: red failure counts, an orange and a red success rate, and a FAILED badge" width="720">
</p>

A test file that crashes before any test can run (a wrong import, for example) is counted as one
failed test case, so it can never hide behind a green table.

### Customise the report

The table is produced by a small Vitest reporter in `test/reporter/`. It is switched on in
`vitest.config.ts`:

```ts
test: {
  reporters: ['./test/reporter/table-reporter.ts'],
}
```

To change its settings, pass options as a second item:

```ts
test: {
  reporters: [
    [
      './test/reporter/table-reporter.ts',
      { title: 'My Test Report', thresholds: { good: 95, warn: 70 } },
    ],
  ],
}
```

| Option | Default | Description |
| --- | --- | --- |
| `title` | `Test Coverage Report` | Text shown at the top of the table |
| `thresholds.good` | `90` | Success rate at or above this is green |
| `thresholds.warn` | `50` | Success rate at or above this (but below `good`) is orange; anything lower is red |
| `colors` | automatic | `true` or `false` to force colours on or off |

Colours are used only in an interactive terminal. They switch off by themselves when the output is
piped or saved to a file (as in most CI logs). Set `NO_COLOR=1` to turn them off yourself, or
`FORCE_COLOR=1` to keep them in a log that supports them. To go back to Vitest's standard output
for one run: `pnpm exec vitest run --reporter=default`.

### Writing a new test

Create a file named `<something>.spec.ts` next to the code it tests, for example
`src/common/sql.util.ts` and `src/common/sql.util.spec.ts`. Vitest finds it automatically (`describe`,
`it` and `expect` are available without imports), and it appears in the report under its folder's
module. The existing tests cover pure logic (normalising, parsing, comparing), which is kept apart
from the SQL code so it can be tested quickly without a database.

## Project structure

```
src/
  main.ts                      CLI entry point
  app.module.ts                Nest module wiring
  cli/                         Commands (verify, init) and option resolution
  config/                      Mapping types, validation, file loading and saving
  init/                        Config generation for `mtc init`
  database/                    PostgreSQL access (the only code that runs SQL)
  verification/                Orchestration and column comparison
  reporting/                   Text report formatting for `mtc verify`
  common/                      Shared helpers: normalisation, SQL quoting, errors
test/
  reporter/                    The "Test Coverage Report" table printed by `pnpm test`
docs/                          Images used in this README
sample-data/                   SQL files and a config to try the tool on
```

Pure logic (normalisation, config parsing, comparison, SQL quoting) lives apart from the database
code, so it is covered by fast unit tests.

## Known limitations

- **The key must be unique in the source.** Rows are read in key order, so duplicate source keys
  can be skipped silently. The duplicate check reports them; fix them first.
- **Key types:** `text`, `varchar`, `char`, `uuid`, `smallint`, `integer` and `bigint` are
  supported. Composite keys are not.
- **Date precision.** Values are compared in milliseconds, so differences below that are not seen.
  `timestamp` columns without a time zone are read in the local zone of the machine running the
  tool; both sides use the same rule, so they still compare equal with each other.
- **Very large numbers.** Numbers are compared as JavaScript numbers, so values beyond 2^53 lose
  precision. Map such columns as `string` instead.
- **Live data.** If the source is still being written to, differences can be real changes rather
  than migration errors. Verify against a snapshot or a frozen source.

## Development

Run from source:

```bash
git clone https://github.com/Priyanshii-dev/migration-truth-checker.git
cd migration-truth-checker
pnpm install
pnpm build
node dist/main.js verify
```

| Script | What it does |
| --- | --- |
| `pnpm build` | Compile to `dist/` |
| `pnpm test` | Run the tests and print the report table |
| `pnpm lint` | Check the code with oxlint |
| `pnpm format` | Format the code with Prettier |

Before opening a pull request, make sure `pnpm test` shows **PASSED** and `pnpm lint` reports no
new problems.

### Try it on a deliberately broken copy

The quickest way to trust the tool is to break a copy of your data and confirm it notices:

1. Copy a small table into the target database.
2. In the target, delete one row, change a name, move a date forward by a second, and insert a row
   with a made-up key.
3. Run `verify`. You should see one missing row, one extra row and two column mismatches.

## License

[MIT](LICENSE)
