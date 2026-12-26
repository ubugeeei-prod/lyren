# Typed SQLite queries

Define a model in Lyren, compile a prepared statement and its separate
arguments, then run it against a connection owned by the host. The
[example model](project.lyr) maps a project to an unsigned ID, a text
name and an active flag. The [plan decoder](plan.lyr) validates and indexes
each plan before execution. The [SQLite adapter](sqlite_host.py) calls
the native decoder and Python's standard `sqlite3` driver. Its example
creates an in-memory database.
SQLite 3.37 or later is required for STRICT tables.

## Try it

Run from the repository root on the Linux x86-64 bootstrap host.

~~~sh
bash site/build.sh
python3 -B lyren/std/sql/sqlite_host.py site/.work/sql_demo
node --test site/tests/sql.mjs
~~~

The demonstration prints `+Lyren's orbit`. It applies two migrations,
inserts the project, looks it up by ID and passes the row back to Lyren
for decoding and display. The plus sign indicates an active project.
Closing the connection discards the example data.

The [tests](../../../site/tests/sql.mjs) compare native and Wasm plans,
run real SQLite statements and check both sides of a type mismatch.
They also cover repeated migrations, partial installation, schema drift,
downgrades, rollback, invalid frames and duplicate primary keys.

## A model as ordinary Lyren functions

~~~lyren
let env.std.sql.project.(project_id, project, add)

let main :=
  | () -> add (project (project_id 7, "Lyren's orbit", true))
~~~

The call writes one plan for this statement.

~~~sql
INSERT INTO "projects" ("id", "name", "active") VALUES (?, ?, ?)
~~~

The parameters are the integer 7, a text value and a Boolean. Apostrophes,
line breaks, question marks and embedded zero bytes remain data.
`lookup`, `rename`, `archive` and `remove` take a `project_id`. The
`archive` operation requires both the ID and an active row, so running it
a second time affects zero rows. `list_active` orders by the ID and takes
a limit of 1 through 256.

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
joined by AND. UPDATE and DELETE require conditions. C0 rejects a
`logical` column passed to `number`. It does not know whether a column
belongs to a given table. Keep these details private to the model.
SQLite checks actual schema constraints and primary key uniqueness.

## Transactions and migrations

Use `execute(connection, plan)` with a complete plan from a successful,
trusted Lyren program. Each call runs the decoder in a fresh process.
It defaults to `site/.work/sql_demo` in this checkout. For another build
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

[demo.lyr](demo.lyr) reads one command. Integers are four bytes, unsigned
and little-endian. Text has a four-byte byte count and up to 65,536 UTF-8
bytes. A flag is a single byte, zero or one. A project frame holds the ID,
text and flag in that order.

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

Opcode 8 checks statement verbs, ASCII framing, the entire migration
sequence and the type and width of each argument. It reads one pass
over the plan and keeps only the statement prefix. The result is a
sequence of nine-byte descriptors. Each starts with a tag and ends
with two little-endian words. Tags S, D, M and 2 identify the offset
and byte length of SQL or text in the original plan. Tag 1 holds an
integer or a checked flag followed by a zero word. Offsets start at
the plan's first byte. The driver decodes the selected spans, binds
values separately from SQL, and owns the SQLite transaction. It uses
the descriptors only when the entire check succeeds.

See [SQLite parameter binding](https://www.sqlite.org/c3ref/bind_blob.html),
[STRICT tables](https://www.sqlite.org/stricttables.html) and
[SQLite transactions](https://www.sqlite.org/lang_transaction.html).
