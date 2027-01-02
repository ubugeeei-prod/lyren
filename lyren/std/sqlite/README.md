# SQLite

`//std/sqlite` is a package of the full dialect. [sqlite.lyr](sqlite.lyr) builds
statements with separate bindings. The [in-memory engine](#in-memory-engine) runs a
SQLite subset entirely in Lyren. It can [export a SQLite file](#sqlite-files).

For host SQLite, the [typed queries](#a-model-as-ordinary-lyren-functions) define a model in
Lyren, write a prepared statement and its separate arguments into a plan, and run it
against a connection owned by the host. The [example model](project.lyr) maps a project
to an unsigned ID, a text name and an active flag. The [plan decoder](plan.lyr)
validates and indexes each plan before execution. The [SQLite adapter](sqlite_host.py)
calls the native decoder and Python's standard `sqlite3` driver. Its example creates an
in-memory database. SQLite 3.37 or later is required for STRICT tables.

## In-memory engine

Save this as `example.lyr` and run `lyr exec --dialect full example.lyr`. The
answer is `value ok 1`.

~~~lyren
let env.core.(
  array.(vec),
  effect.(attempt),
  mem.(mut),
  num.(i64),
)
let env.std.(sqlite, sqlite.engine.(execute, open, problem))

let main :=
  | () -> with attempt problem
    let db     := mut (open ())
    let _      := execute (sqlite.of "CREATE TABLE t(id INTEGER PRIMARY KEY,s TEXT)") db
    let _      := execute (sqlite.of "INSERT INTO t(s) VALUES(${"hello"})") db
    let result := execute (sqlite.of "SELECT s FROM t WHERE id=${i64 1}")   db
    vec.len result.rows
~~~

Each `open ()` owns a separate database. [execute](engine.lyr) takes one statement
and returns an `answer` with `changes`, `width` and `rows` in projection order.
Rows hold [values](#statements). Flags bind as integers 0 and 1. A query with no
matches retains its width. Use `message` to display a `problem`. A syntax error
carries a zero-based byte offset.

For repeated SQL, `let q := mut (prepare "SELECT s FROM t WHERE id=?")` tokenizes
the text once. Pass the bindings of a statement with `run s.values q db`.
Use trusted SQL for `prepare`. It ignores question marks in quotes and comments,
numbers anonymous parameters after the highest slot so far and accepts numbered
parameters from `?1` to `?32766`. Each run checks the binding count and uses
the current values. Create statements with `prepare` and connections with
`open`. Leave their internal fields, including `source` and `cached`, intact.

To consume rows without keeping an answer, call
`fold begin row step s.values q db` from [sqlite.engine](engine.lyr).
It initializes the accumulator with `begin width` even for an empty result,
calls `row acc` at each row boundary, then calls `step acc cell` with each
borrowed cell in projection order. It returns the final accumulator and change
count. For a [column read](cursor.lyr) with a supported access path, the
first call validates the statement, resolves the columns and visits the rows
directly. Later calls can reuse that plan with new bindings. Other queries
and writes reduce a materialized answer. A write finishes before callbacks
run, so callback failure cannot undo that write.
See [cursor_spec.lyr](cursor_spec.lyr) for an example with numbered parameters.

Each connection can retain one of the following between reads.

- A column list and access path for a table scan, rowid lookup or ascending
  indexed interval, or a [scalar program](projection.lyr) without a table.
  These plans require identical SQL text of at most 4,096 bytes. They retain
  parameter positions and read the new bindings on every call.
- An [integer summary](summary.lyr) for an unfiltered aggregate on one column.
  It records counts, sums and rowid endpoints, optionally grouped by integers
  from 0 to 255. Other projections of the same statistics can reuse them.
  The first read scans the table. Unsupported values or overflow send the
  query through the general aggregation path. An unfiltered, ungrouped
  projection of just `count(*)` and rowid extrema can use the row count
  and endpoints directly, even on the first read.

Before dispatching a non-SELECT statement the engine discards this entry.
This includes DDL, failed writes and transaction control. The cache stays
outside transaction snapshots.

This port adapts [SQLike][sqlike] under its [MIT license](LICENSE.sqlike.txt).
The source modules are in `packages/sqlike/src/full`.

| SQLike source | Lyren implementation |
| --- | --- |
| `parser.mbt`, `sql_prepared.mbt` | [Tokens and parameter slots](parser.lyr) |
| `model.mbt`, `transaction.mbt` | [Tables and snapshots](store.lyr), [catalog](engine.lyr), [savepoints](transactions.lyr) |
| `execute.mbt`, `migration.mbt` | [Table and column changes](engine.lyr) |
| `primary_index.mbt`, `index_plan.mbt` | [Integer keys](write.lyr), [secondary indexes](indexes.lyr) |
| `execute.mbt`, `generated_columns.mbt` | [Insert conflicts and column defaults](write.lyr) |
| `prepare.mbt`, `value.mbt` | [Scalar arithmetic and projections shared by SELECT and RETURNING](projection.lyr) |
| `in_list_lookup.mbt`, `aggregate_sum.mbt`, `aggregate_representative.mbt` | [Predicates](predicate.lyr), [selection and aggregation](select.lyr) |
| `sqlite_writer.mbt` | [Records and varints](record.lyr), [pages and schema](image.lyr) |

The supported subset covers the following operations.

- `CREATE TABLE` and `DROP TABLE` with optional existence checks, a declared type
  per column, a single-column primary key, `NOT NULL`, `UNIQUE` and
  `CHECK(column >= 0)`. An omitted or null integer primary key takes the next
  integer after the largest current key, starting at 1 for an empty table.
  Each table has a rowid. An INTEGER PRIMARY KEY aliases it. Otherwise it is
  hidden from `*` and the default INSERT column list. Use `rowid`, `_rowid_` or
  `oid` to access it unless a declared column shadows that name.
- `ALTER TABLE` supports `RENAME TO`, `RENAME COLUMN`, `ADD COLUMN` and
  `DROP COLUMN`. The word `COLUMN` is optional. An added column takes its
  literal default or NULL in every existing row. On a populated table this
  value must satisfy NOT NULL and CHECK. Adding a primary or unique key is
  unsupported. A primary, unique, indexed or sole remaining column cannot
  be dropped. Failed changes leave the schema, keys and rows intact.
- Multi-row `INSERT ... VALUES`, `INSERT ... DEFAULT VALUES`, `UPDATE` and
  `DELETE`. An omitted column takes its literal `DEFAULT` or NULL. Defaults can
  be numbers, quoted text, NULL or Boolean literals, optionally in parentheses.
  Bindings and computed defaults are rejected. UPDATE assignments all read the
  row before any assignments. With an equality on the rowid or its integer
  primary key alias, an UPDATE that leaves the key out of SET uses binary
  search and checks the full predicate on at most one row. It stages only
  that row and its RETURNING output. Each affected secondary index moves
  one entry, shifting the intervening positions. Updates that assign the rowid or may
  affect multiple rows stage the whole table and sort its indexes again. They compare
  each new UNIQUE value with all rows, in the order of the rowids. SQLite can follow
  an index instead, so a value that is taken only for a moment may fail here alone. A DELETE with a rowid equality
  also checks at most one row. It computes RETURNING before removing the
  row and its index entries. Positions after the deleted slot shift down,
  so fixing a secondary index can still take linear time.
- `INSERT OR ABORT` is the default. A batch of
  increasing rowids above the current maximum can append its rows without
  copying the table. This includes automatically assigned rowids. The engine
  validates the batch and builds RETURNING first. If any vector fails to
  grow, it truncates the rows and index entries to their previous lengths.
  A small batch inserts each index entry in order. Larger batches use the
  stable sort. A single row goes to its place without a copy in any key order. Other
  batches, and those with a value that is taken, keep the general statement path.
- `INSERT OR IGNORE` skips rows that violate
  a uniqueness, NOT NULL or CHECK constraint. A key type error still aborts.
  `REPLACE INTO` and `INSERT OR REPLACE INTO` replace an explicit NULL in a
  required column with its default. If the row is valid, all rows conflicting
  on the rowid or a unique column give way to it. Only the inserted row counts
  toward changes and RETURNING. A failed NOT NULL or CHECK constraint aborts
  the whole statement, including earlier replacements. A single replacement
  of an existing integer rowid can reuse its slot and move just the affected
  index entries if no other row conflicts. Otherwise a single row erases those in its way.
- `INSERT ... ON CONFLICT(column) DO NOTHING` and `DO UPDATE SET ... WHERE ...` act on the
  row that has the key already. The target is the rowid or a unique column or index, and a
  clause without one takes any key. `excluded.name` is the value of the new row. In this
  WHERE a column can also stand on the right. NOT NULL, CHECK and any other unique key
  fail the statement. One clause is supported, and not beside `OR IGNORE` or `OR REPLACE`.
  For a single row that keeps its rowid the engine copies no table.
- Add or subtract a numeric literal, a binding or a column from a number or column.
  Scalar integer overflow promotes the result to a real. Integer `sum` fails on
  overflow. Real literals allow a leading or trailing decimal point. The parser
  passes the significant digits and decimal position to `num.exact_f64`.
- Append `RETURNING *` or a list of scalar expressions to a write. For example,
  `UPDATE t SET n=n+1 WHERE id=? RETURNING id,n` returns the incremented value.
  Inserts and updates return new values. Deletes return old values. The answer
  counts only successful changes and keeps its width even with zero matches.
  A statement publishes rows, index changes and its answer together after validation.
- `BEGIN` starts a transaction. `COMMIT` or `END` commits it and `ROLLBACK`
  restores the original catalog, indexes and rows. A second `BEGIN` fails.
  DEFERRED, IMMEDIATE and EXCLUSIVE all have the same effect on this private store.
- `SAVEPOINT name` saves a snapshot and starts a transaction if needed.
  `ROLLBACK TO name` restores the newest matching snapshot and keeps it for
  repeated use. `RELEASE name` discards it and commits if it was outermost.
  Both remove any younger snapshots. Names ignore ASCII case. The limit is
  1,000 snapshots per connection, including an explicit BEGIN.
- `last_insert_rowid()`, `changes()` and `total_changes()` are scalar expressions
  in projections and UPDATE assignments. Rollback preserves the connection's
  counters. INSERT RETURNING sees each accepted rowid and the previous change
  counts. A late constraint failure resets `changes()` to zero but preserves
  the most recent successful rowid.
- Single-table `SELECT`, `*`, column lists, scalar constants, numeric arithmetic,
  ASCII `upper` on constants, comparisons joined by `AND`,
  `IS [NOT] NULL`, scalar or two-column `IN`, one `ORDER BY` key and `LIMIT`.
  Integer primary keys support binary search. A single-column `CREATE INDEX` can
  supply ascending order and both bounds for a range query. Ordered scans
  can stop once enough rows pass all filters to satisfy LIMIT.
- `CREATE UNIQUE INDEX`, `IF NOT EXISTS` and `DROP INDEX`. Rows that already share a value
  refuse a unique index. NULL is like no other value. Every `UNIQUE` column has an index from the start,
  as in SQLite, and a write finds a taken value with a binary search. Names that begin with
  `sqlite_` are reserved, and the index of a column cannot be dropped.
- `:name`, `@name` and `$name` as parameters. The same name has one place, and a new one the
  next after the highest so far. `slot ":name" statement` gives its place among the values.
- `count(*)`, `count(column)`, integer `sum`, `min` and `max` over one column.
  A single `GROUP BY` column groups NULLs together. A grouped query can order
  by that column in either direction. `LIMIT` counts output groups. With empty
  input an ungrouped aggregate returns one row and a grouped query returns none.
  To project another column, use one distinct `min` or `max` to select its row.
  As in SQLike, tied rows must agree on the projected columns, including their
  storage classes. Otherwise the query fails with `unsupported SQL`.

Create connections with `open ()`. The `database` record now stores a stack of
`frames` and connection-local `counts` in place of the previous `saved` and
`active` fields. Each snapshot copies the entire database.
The `column` record carries the initial value in `initial` and its non-text
token in `spelling`. File export uses the original real literal so a default
like `2.0` retains its storage class.

This subset preserves bound storage classes without SQLite's general affinity
conversions. It has no foreign keys, triggers, BLOB values, file-backed
connections or synchronization. SQL input is limited to one MiB. Use the host
adapter for the typed plans described below.

## A wider SELECT

`env.std.sqlite.queries` runs statements on the same `database`. Its `execute` and `run`
take what those of the engine take. Only SELECT differs. It reads expressions
everywhere and adds:

- `OR`, `NOT`, `BETWEEN`, `IN` with a list of expressions, `LIKE` with `ESCAPE`, `GLOB`,
  `IS [NOT] [DISTINCT FROM]`, `ISNULL`, `NOTNULL`, `CASE`, and `CAST` to `INTEGER`, `REAL`,
  `TEXT` or `NUMERIC`. Logic has the three values of SQLite.
- `* / %`, `||`, `& | << >> ~` and unary signs. A text counts as the number at its start.
  An integer result that is too large becomes a real, and a division by zero gives NULL.
- `abs`, `coalesce`, `glob`, `ifnull`, `iif`, `instr`, `length`, `like`, `lower`, `ltrim`,
  `max`, `min`, `nullif`, `replace`, `rtrim`, `sign`, `substr`, `trim`, `typeof` and `upper`.
- `count`, `sum`, `total`, `avg`, `min`, `max` and `group_concat` over any expression, with
  `DISTINCT` and `FILTER`. Sums of reals use the compensated sum of SQLite.
- `GROUP BY` with several expressions, `HAVING`, `SELECT DISTINCT`, several `ORDER BY` keys
  with `NULLS FIRST` or `NULLS LAST`, and `OFFSET`. A key can be an expression, the name of
  a result or its number.
- Inner, cross and left joins with `ON`, names of tables with or without `AS`, and columns
  such as `t.id` and `t.*`. A join tries each pair of rows.

- A SELECT in parentheses as a value, `EXISTS (SELECT ...)` and `IN (SELECT ...)`, up to
  100 inside each other. Each runs once, before the SELECT around it, and sees only the
  tables of its own `FROM`. A value is the first row, or NULL without one.

It has no derived tables, `UNION`, `USING`, windows or collations, and no numbers such as
`0x1F` or `1_000`. A real cannot become a text, since that takes the 15 digits of SQLite.
Such statements fail with `unsupported SQL`, and so does a column outside of the groups,
unless one `min` or `max` selects its row. A subquery that names a column of the SELECT
around it fails with `no such column`.

Each statement reads the rows of its tables from the first one. The engine has indexes and
prepared listings, so it is faster at what it supports. Both modules give `open`, `prepare`
and the types, and share [all other statements](statements.lyr). A program should name one
of the two, since both SELECTs together do not fit in one
[syntax tree](../../syntax/README.md#limits-and-cost).

## What is left of SQLike

Each row is a step of its own, in the order that gives programs the most. A step comes
with a case that works, a case that fails and leaves the tables alone, and a line in the
lists above. The SQLike revision is the one of the [cases](#sqlike-cases-and-benchmarks).

| Step | Forms |
| --- | --- |
| Queries in queries | Subqueries that read the row around them, derived tables, `UNION` and its kin, `WITH`, also recursive |
| Values | BLOB literals, bindings and files, the affinity and collation of a column in comparisons, groups, keys and indexes, a real as a text |
| Writes from queries | `INSERT ... SELECT`, `UPDATE ... FROM`, `CREATE TABLE ... AS SELECT` |
| Schema | Columns without a type, `STRICT`, keys of several columns, `WITHOUT ROWID`, any `CHECK`, computed defaults, generated columns, views |
| Rules between tables | Foreign keys with their actions, then triggers before and after a write |
| Indexes | Several columns, a `WHERE`, expressions, and the `PRAGMA` that lists tables and indexes |
| Files | Trees of several pages, overflow pages and quoted names in an export, and the import of a file, which leaves the database alone if it refuses one |
| Functions | Windows with their frames, dates, `json_extract`, the JSON operators, `json_each` and `json_tree` |
| Evidence | The rest of the compatibility corpus, the differential families and the failures of preparation, and the benchmarks with 1,000 and 5,000 rows |

Connections to files, storage in a browser and synchronization are no part of this
package. They need an interface to the host first.

## SQLite files

`env.std.sqlite.image.export db` returns a `vec u8` in SQLite format 3. The writer
uses one 4096-byte leaf per schema, table and explicit index. Each record must fit
without overflow pages. Table and index entries preserve the original rowids,
including gaps and negative keys. Larger trees, automatic indexes for other unique keys and
identifiers containing double quotes fail with `unsupported`. Export leaves the
connection intact. The writer has no file import path.

~~~sh
lyr build lyren/std/sqlite/export_demo.lyr --out .work/sqlite_export
python3 -B lyren/std/sqlite/test_image.py -v
~~~

The [test](test_image.py) opens the [example](export_demo.lyr) in Python's SQLite
driver, runs `PRAGMA integrity_check`, reads through the index and checks a constraint.

## Statements

`env.std.sqlite` keeps the values of a statement beside its text. The statement is written as
one text with [holes](../../.x/spec/14-data.md#templates), and a `?` stands in the text
for each of them:

```text
$ cat find.lyr
let env.core.(effect.(fail), failure.(oom), mem.(alloc), num.(i64), text.(str))
let env.std.(io.(println), sqlite)

let find : i64 -> str -> sqlite.statement / alloc, fail oom :=
  | age name -> sqlite.of """
    select id from people
    where age = ${age} and name = ${name}
    """

let main :=
  | () -> with attempt
    let found := find 36 "' or 'a' = 'a"
    println found.text
    vec.len found.values
$ lyr exec find.lyr
select id from people
where age = ? and name = ?
value ok 2
```

| Function | Answer |
| --- | --- |
| `of "…"` | A statement |
| `then "…" s` | `s` with more behind it |

| In a hole | Becomes |
| --- | --- |
| A `bool` | `flag b` |
| An `i64` | `integer n` |
| An `f64` | `real x` |
| A `string` | `words t`. The statement takes the text |
| A `str` | `words t`, with a copy of the text |
| `null` or another `value` | Itself |

- Both functions take a template and no `str`. So a text that the program has read cannot
  become a part of the syntax: `sqlite.of input` is an error of the type check. A statement
  that depends on an input chooses between literals.
- `then` puts a statement together where the number of its values is not known before, as
  for `in (?, ?, ?)`:

```text
$ cat among.lyr
let env.core.(
  array.(array),
  effect.(diverge, fail),
  failure.(oom),
  mem.(alloc),
  num.(i64, nat, u32),
)
let env.std.(sized.(len), sqlite, sqlite.(statement))

let among :
  {n : nat} -> u32 -> array i64 n -> statement -> statement / alloc, fail oom, diverge :=
  | i ages s when i < len ages -> among (i + 1) ages (sqlite.then ", ${ages[i]}" s)
  | _ _ s                      -> sqlite.then ")" s

let main :=
  | () -> with attempt
    let found := sqlite.of "select id from people where age in (0" |> among 0 [7, 11, 36]
    found.text
$ lyr exec among.lyr
value ok "select id from people where age in (0, ?, ?, ?)"
```

- A `string` that is needed after the statement goes in as `${string.view name}`, which is a
  `str`. Without that the next use is an error of the type check.
- A numeral in a hole needs a type, as in `${i64 7}`, since both an `i64` and an `f64`
  could stand there.
- Place holes where SQL accepts parameters. Quoted or commented question marks
  remain part of the text. A bare `?` written by hand consumes a binding too.

## Try it

Run from the repository root after `./x boot`, with `lyr` from `.work/boot-path`.

~~~sh
lyr build lyren/std/sqlite/demo.lyr --out .work/sql_demo
python3 -B lyren/std/sqlite/sqlite_host.py .work/sql_demo
lyr test //std/sqlite:spec
~~~

The demonstration prints `+Lyren's orbit`. It applies two migrations,
inserts the project, looks it up by ID and passes the row back to Lyren
for decoding and display. The plus sign indicates an active project.
Closing the connection discards the example data.

The [spec](spec.lyr) compares the plans of the example model byte for byte and checks
the limits, the names and the refusals of the decoder. Its plans of hexadecimal digits
have the answers of a reader in Python, which agrees with the three answers that the
spec had before. `lyr test --mutate //std/sqlite:spec` leaves 46 changes. Two of them move
the limit of one MiB, and the evaluator of that run has no room for such a plan. One
changes a byte in front of a refused limit, which is no part of a plan. The others give
the same bytes wherever the arena has room for them. The site keeps the S0 version of
the demo as [a fixture](../../../site/tests/sql_demo.lyr), since only S0 builds to Wasm
there. Its [tests](../../../site/tests/sql.mjs) compare native and Wasm plans, run real
SQLite statements and check both sides of a type mismatch. They also cover repeated
migrations, partial installation, schema drift, downgrades, rollback, invalid frames and
duplicate primary keys.

## SQLike cases and benchmarks

These workloads come from [mizchi/sqlike at c786b12][sqlike] under its
[MIT license](LICENSE.sqlike.txt). They run without a SQLike checkout. From the
repository root after `./x boot`, run the checks before taking times.

~~~sh
lyr=$(cat .work/boot-path)
"$lyr" test //std/sqlite:sqlike_spec
"$lyr" test //std/sqlite:engine_spec
"$lyr" test //std/sqlite:cursor_spec
"$lyr" test //std/sqlite:access_spec
"$lyr" test //std/sqlite:changes_spec
"$lyr" test //std/sqlite:update_spec
"$lyr" test //std/sqlite:rows_spec
"$lyr" test //std/sqlite:transaction_spec
"$lyr" test //std/sqlite:conflict_spec
"$lyr" test //std/sqlite:alter_spec
"$lyr" test //std/sqlite:aggregate_spec
"$lyr" test //std/sqlite:upsert_spec
"$lyr" test //std/sqlite:queries_spec
"$lyr" test //std/sqlite:prepared_spec
"$lyr" test //std/sqlite:image_spec
"$lyr" build lyren/std/sqlite/demo.lyr --out .work/sql_demo
python3 -B lyren/std/sqlite/test_sqlike.py -v

"$lyr" build lyren/std/sqlite/sqlike_bench.lyr --out .work/sqlike_bench
.work/sqlike_bench
"$lyr" build lyren/std/sqlite/engine_bench.lyr --out .work/sqlite_bench
.work/sqlite_bench
SQLIKE_BENCH=1 python3 -B lyren/std/sqlite/test_sqlike.py SQLiteWorkload
~~~

The [statement suite](sqlike_spec.lyr) runs in `./x std_tests`. It compares the SQL
and the type, position and value of each argument in small examples. It also checks
the count and last argument of the larger [batches](sqlike.lyr). The examples adapt
`typed-values`, `unicode-sort` and `affinity-and-null` from
`tests/compatibility/corpus.ts`, repeated bindings from `output-generated-corpus.ts`
and quoted question marks from `tests/do-types.test.ts`. Each hole has its own
position, even for a repeated input. The typed insert omits the BLOB column since
`sqlite.value` has no such case.

The [adapter tests](test_sqlike.py) run separately with Python and in-memory SQLite.
They send fixture plans through the native decoder and `sqlite_host.execute`. They
check binary ordering, embedded zero bytes, rollback of a caller's transaction and
all 11 errors of `tests/compatibility/preparation-cases.ts`. A read after each error
checks that even a statement that had already changed a row left both rows intact.
SQLite checks the SQL. The wire format takes unsigned words, so the update binds
7 in `n=-?` where the statement suite binds −7 in `n=?`.

The [engine](engine_spec.lyr), [cursor](cursor_spec.lyr), [changes](changes_spec.lyr),
[update](update_spec.lyr), [access](access_spec.lyr), [rows](rows_spec.lyr),
[transaction](transaction_spec.lyr), [conflict](conflict_spec.lyr),
[alter](alter_spec.lyr), [aggregate](aggregate_spec.lyr), [upsert](upsert_spec.lyr),
[queries](queries_spec.lyr), [prepared](prepared_spec.lyr) and [image](image_spec.lyr)
suites run in `./x std_tests`.
They exercise the Lyren engine with `constraints-and-rollback` in
`tests/compatibility/corpus.ts` and the `rowid`, `transaction-metadata`,
`replace-not-null` and `statement-atomicity` cases in `differential-corpus.ts`.
The maximum-key cases come from `insert_allocation_wbtest.mbt`.
The rows suite also checks that a late failure discards all row changes.
The access suite checks duplicate bounds, positions after deletion, summary
invalidation and the fallback when integer sums overflow.
The alter suite adapts the column changes from `ddl-and-json` in `corpus.ts`
and the prepared query across rollback from `sql_prepared_wbtest.mbt`.
The aggregate suite adapts `aggregate-representative` in `differential-corpus.ts`
to column arguments and a comparison that filters out every row.
The [file test](test_image.py) uses SQLite to check a renamed indexed column,
hidden rowids, defaults and CHECK constraints after schema changes.

The three measurements cover different work. Each line gives the lowest time per
operation, the median in parentheses and the number of rounds and runs per round.

- [Statement construction](sqlike_bench.lyr) uses [testing.bench](../bench.md) to build a
  statement and consume its text and values. It varies a binding on every run.
  The point, range and update come from `scripts/bench-sqlite.ts`. The IN lists
  of 16 or 256 integers and 16 or 64 pairs come from `scripts/bench-in-list.ts`.
  The 100-row inserts with explicit or automatic keys come from
  `scripts/bench-bulk-write.ts`.
- [Engine execution](engine_bench.lyr) seeds 100 rows and creates an index once.
  Each run builds a statement and consumes the returned rows or change count.
  It covers the eight queries in `scripts/bench-sqlite.ts`, repeats the point
  lookup with the SQL already tokenized and measures an increment with `RETURNING`.
  The bulk bounds query from `scripts/bench-bulk-write.ts` checks the count,
  sum and both ends of the key range over the same 100 rows.
  The replacement case cycles through the same 100 keys with `REPLACE INTO`
  and consumes the returned id, number and title. The last case adds a column
  with a default to all 100 rows and drops it again in each run.
- `SQLIKE_BENCH=1` times the adapter's eight queries from `scripts/bench-sqlite.ts`
  on 100, 1,000 and 5,000 rows, then point and update on 100 rows with another
  5,000 in the unused table `cold`. The normal test checks the 100-row run.
  Each timed call includes starting the decoder, binding, executing and fetching
  results. Setup and result checks are outside the timer. The first check warms
  each query. Seven rounds of five calls follow on the same connection, then
  another check and a read of the updated row. These times include process startup
  and cannot be compared directly with SQLike's in-browser engine times.

### Writes and rowid bounds on a populated table

[The growth benchmark](growth_bench.lyr) starts with 5,000 rows. It measures
a single automatic key, a batch of 100 automatic keys, a missing DELETE, a
point DELETE with RETURNING and a projection of the row count and both rowid
endpoints. It runs the cases first without and then with an index on `n`.

~~~sh
sql=lyren/std/sqlite
"$(cat .work/boot-path)" build --dialect full "$sql/growth_bench.lyr" --out .work/growth
.work/growth
~~~

Each line gives the table layout, operation, statement count, result digest,
ordered table digest and elapsed nanoseconds. Divide by the statement count
for time per operation. The batch counts as one statement. Each of ten trials
restores the same savepoint before starting the clock. Timing includes reading
results and making the changing key binding for deletes. It excludes restoring
the table, preparing the SQL and checking every `(id,n)` pair in index order.
For revision comparisons, build this same driver against both engines and
compare the first five fields before comparing times. Run four pairs in
alternating order and discard the first trial of each case in each run.

### Compare with native SQLite

The [Lyren benchmark](compare_bench.lyr) and [SQLite C program](native_bench.c)
run the same in-memory queries. To build the reference with the system SQLite,
install the SQLite development headers and library with support for RETURNING
and DROP COLUMN (SQLite 3.35 or newer). Run the comparison from the repository
root after `./x boot`.

~~~sh
sql=lyren/std/sqlite
"$(cat .work/boot-path)" build "$sql/compare_bench.lyr" --out .work/lyren_compare
cc -std=c11 -O3 "$sql/native_bench.c" -lsqlite3 -o .work/native_bench
python3 -B "$sql/test_bench.py" > .work/sqlite.csv
~~~

To use the [upstream amalgamation](https://sqlite.org/download.html), set
`src` to the directory containing `sqlite3.c` and `sqlite3.h`. Replace the C
build above with the following command.

~~~sh
cc -std=c11 -O3 -DNDEBUG -I"$src" "$sql/native_bench.c" "$src/sqlite3.c" \
  -lpthread -ldl -lm -o .work/native_bench
~~~

Each mode starts with a new connection, 100, 1,000 or 5,000 rows and an index
on `n`. The last dataset has 100 rows and an untouched table of 5,000 rows.
`cold` counts those extra rows. All queries run on warm data. Point reads and
updates target the middle key. The range returns ten rows. Each update increments
`n`. The replacement writes the same values on every call. One `alter` operation
adds and drops a column.

- `fresh` includes Lyren's `execute` and SQLite's prepare, bind, step and finalize.
- `reuse` reuses Lyren's tokens and SQLite's compiled statement. SQLite binds
  each argument again and resets the statement. Only fresh runs schema changes.
- In both modes Lyren may reuse a read plan or an integer summary on the same
  connection. Fresh tokenizes each time. Repeated aggregates measure the warm
  path and exclude the initial scan after a write.
- Both construct the SQL text and argument values before timing. Both read
  every result cell. Lyren builds a vector of rows and SQLite streams rows to
  the checksum through its C API. The measurements include these API costs.
- Add `--fold` to measure a second Lyren path with the same SQL, operations,
  row boundaries, cells and digest. It uses `engine.fold` and can stream
  column reads from the first execution. The original `lyren` columns still
  measure answers.

To measure resolution on every scan, prepare two statements outside the
timer, `SELECT id,n,title FROM t ORDER BY id` and the same text with a
trailing semicolon. Alternate the two on one connection. Each displaces
the previous plan. Use the same per-cell digest as the repeated scan.
Preparing identical text twice would still let the connection reuse its
plan.

The [comparison test](test_bench.py) runs four pairs in alternating order,
discarding one warm-up batch per case in each pair. It checks batch sizes,
checksums of results and change counts, the updated row and the final table
before publishing timings. The CSV reports medians and the 25th and 75th
percentiles in microseconds per operation over 36 batches. A ratio above
one means Lyren took longer. The SQLite version goes to standard error.
Record the machine, compiler, SQLite build and Lyren revision with the CSV.

### Include the Blood implementations

Both comparisons are optional. Use the same Lyren and upstream SQLite binaries
as above. Build either or both of the following programs with Blood 0.0.25.

#### blood_libs

[Blood's sqlite package](https://github.com/mizchi/blood_libs/tree/1f1ccffc1f07a13d156dfeff0a69b5a48ec14d3d/pkgs/sqlite)
has a native Blood API. Set `libs` to a checkout of `mizchi/blood_libs`. Stage
just that package and [the benchmark](blood_bench.blood) in a temporary workspace
under `.work`, leaving the source checkout untouched.

~~~sh
stage=$(mktemp -d "$PWD/.work/blood.XXXXXXXX")
git -C "$libs" archive 1f1ccffc1f07a13d156dfeff0a69b5a48ec14d3d pkgs/sqlite | \
  tar -x -C "$stage"
cp lyren/std/sqlite/blood_bench.blood "$stage/main.blood"
echo 'Workspace { members: [".", "pkgs/sqlite"] }' > "$stage/workspace.blood"
cat > "$stage/package.blood" <<'EOF'
Package {
    name: "comparison"
    version: "0.1.0"
    entry: "comparison.main"
    deps: [Dep { name: "sqlite", caps: [.Fs] }]
}
EOF
(cd "$stage" && blood build --release -o ../blood_bench)
~~~

`blood` uses `Db.new` in memory. Fresh calls use `Db.execute`. Reuse tokenizes
once, then clones the initial parser and calls `Db.step` for each execution.
The timer includes that copy, parsing, execution and reading every cell of the
materialized answer. The engine still builds a query plan for each call.

#### bsqlite

[bsqlite](https://github.com/anomalyco/blood/tree/v0.0.25/pkg/bsqlite/compat)
is a separate engine in the Blood repository. Set `blood_src` to a checkout of
`anomalyco/blood` at `v0.0.25`. Link the same C driver against its compatibility
library. Use a private prefix so the original SQLite remains the reference.

~~~sh
prefix="$PWD/.work/bsqlite"
BLOOD="$(command -v blood)" "$blood_src/pkg/bsqlite/compat/build.sh" --prefix "$prefix"
cc -std=c11 -O3 -DNDEBUG -I"$prefix/include" lyren/std/sqlite/native_bench.c \
  -L"$prefix/lib" -Wl,-rpath,"$prefix/lib" -lsqlite3 -o .work/bsqlite_bench
~~~

Both libraries can report the same SQLite version. The runner passes
`--bsqlite` to the second C binary. The driver checks `sqlite3_sourceid()`
for the `bsqlite-compat` prefix and rejects a swapped library before timing.
The measured time includes the C compatibility layer.

#### Run the comparison

~~~sh
python3 -B lyren/std/sqlite/test_bench.py --blood --bsqlite --fold > .work/all.csv
~~~

Omit a flag to omit that engine. The runner rotates the starting engine across
four rounds. With four programs each runs once in each position. All
engines must agree with SQLite on every batch and state check. The original
CSV columns stay first. Each extra engine adds its median, ratio to SQLite,
quartiles and Lyren time divided by that engine's time.

[sqlike]: https://github.com/mizchi/sqlike/tree/c786b1221b98d4227e2d273be47d1c52edf97af8

## A model as ordinary Lyren functions

~~~lyren
let env.std.(sqlite.project.(add, project, project_id), vec)

let desk := arena 4096

let main :=
  | () -> (
    let plan := mut (vec.empty_in desk ());
    add (project (project_id 7, str.bytes "Lyren's orbit", true)) plan
  )
~~~

The call appends one plan for this statement to `plan`.

~~~sql
INSERT INTO "projects" ("id", "name", "active") VALUES (?, ?, ?)
~~~

The parameters are the integer 7, a text value and a Boolean. Apostrophes,
line breaks, question marks and embedded zero bytes remain data.
`lookup`, `rename`, `archive` and `remove` take a `project_id`. The
`archive` operation requires both the ID and an active row, so running it
a second time affects zero rows. `list_active` orders by the ID and takes
a limit of 1 through 256.

Each operation writes into a `mut (vec u8)` of the caller and has the row
`alloc, fail oom, fail problem, state`. A `problem` is `bad_name` for a name outside
`[a-z_][a-z0-9_]{0,62}` or `bad_limit n` for a limit outside 1 through 256. The bytes
that an operation wrote before it failed are not a plan, so discard the vec.

To add another model, copy the shape of [project.lyr](project.lyr).
Define its nominal ID and row type, then name its columns and relation.
Use [query.lyr](query.lyr) to implement the operations.

| Column wrapper | Schema constructor | Parameter constructor |
| --- | --- | --- |
| `numeric` | `primary` or `quantity` | `number (column, u32)` |
| `textual` | `label` | `text (column, bytes)` |
| `logical` | `flag` | `boolean (column, bool)` |

A `relation` pairs a table name with an ordered, nonempty sequence of
columns. Use `last_column` and `then_column` to build it. The same
projection generates both the schema and SELECT field order. SQL
identifiers come from the model and must match `[a-z_][a-z0-9_]{0,62}`.
The emitter quotes every identifier.

Use `one` for one binding and `more` to prepend another. The same nonempty
type expresses INSERT values, UPDATE assignments and equality conditions
joined by AND. UPDATE and DELETE require conditions. The checker rejects a
`logical` column passed to `number`. It does not know whether a column
belongs to a given table. Keep these details private to the model.
SQLite checks actual schema constraints and primary key uniqueness.

## Transactions and migrations

Use `execute(connection, plan)` with a complete plan from a successful,
trusted Lyren program. Each call runs the decoder in a fresh process.
It defaults to `.work/sql_demo` in this checkout. For another build
location, pass `binary=path` as a keyword argument. The adapter accepts
SQL from that program and is
**not a parser for requests from network clients**. Only the application
supplies models and identifiers. Bind request values through the typed
parameters. Discard all output when the compiler, native program or Wasm
instance fails, even if it wrote bytes before failing.

The host returns rows for a read or an affected-row count for a write.
The caller owns ordinary transaction boundaries. Use a dedicated
database for the migration history. Pass the entire ordered list of
versions, starting at one, outside any existing transaction.

1. `create_table` and `create_index` are the two supported schema steps.
   Keep applied declarations unchanged and append new versions.
2. The adapter obtains a write transaction with BEGIN IMMEDIATE. It
   compares recorded DDL with the proposed prefix and checks the latest
   snapshot against the database's schema.
3. A gap, downgrade, changed statement or schema drift fails. A failure
   while installing a later step rolls back earlier steps in the same run.
   The return value counts newly applied versions.

Adding columns, destructive changes, joins and automatic relationship
loading are outside this first interface. Applications must plan those
schema changes separately.

## Wire format

[demo.lyr](demo.lyr) reads one command from its input. Integers are four bytes,
unsigned and little-endian. Text has a four-byte byte count and up to 65,536 UTF-8
bytes. A flag is a single byte, zero or one. A project frame holds the ID, text and
flag in that order. Nothing may follow the command. The demo writes its output only
when the whole command succeeds. Otherwise it writes nothing and leaves with 1.

| Opcode | Payload | Operation |
| --- | --- | --- |
| 0 | empty | migration list |
| 1 | project | insert |
| 2 | ID | lookup |
| 3 | limit | list active |
| 4 | ID and text | rename |
| 5 | ID | archive |
| 6 | ID | delete |
| 7 | project | render a returned row as text |
| 8 | byte count and plan | validate a plan and index its bindings |

A statement plan starts with S or D and a zero-terminated ASCII statement,
then tagged parameters and a final zero. Tags 1, 2 and 3 denote integers,
text and flags. A migration emits one or more M records with a version
and zero-terminated DDL each. The adapter caps plans at one MiB.

`inspect` in [plan.lyr](plan.lyr), which opcode 8 calls, checks statement verbs, ASCII
framing, the entire migration sequence and the type and width of each argument. It
reads one pass over the plan and keeps only the statement prefix. The result is a
sequence of nine-byte descriptors, appended to a vec of the caller. Each starts with a
tag and ends with two little-endian words. Tags S, D, M and 2 identify the offset and
byte length of SQL or text in the original plan. Tag 1 holds an integer or a checked
flag followed by a zero word. Offsets start at the plan's first byte. A refused plan
fails with a `flaw`: `oversized` for an empty plan or one longer than one MiB, or
`malformed at` with the offset of the first byte that cannot stand there. The driver
decodes the selected spans, binds values separately from SQL, and owns the SQLite
transaction. It uses the descriptors only when the entire check succeeds.

See [SQLite parameter binding](https://www.sqlite.org/c3ref/bind_blob.html),
[STRICT tables](https://www.sqlite.org/stricttables.html) and
[SQLite transactions](https://www.sqlite.org/lang_transaction.html).
