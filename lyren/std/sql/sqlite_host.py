"""SQLite adapter for plans produced by trusted, successfully run Lyren code."""
import json
import sqlite3
import struct
import subprocess
import sys


def execute(db, plan):
    """Execute one bound statement or an ordered migration plan."""
    if not plan or len(plan) > 1048576:
        raise ValueError("empty or oversized plan")
    if plan[0:1] == b"M":
        return migrate(db, migration_steps(plan))
    mode = plan[0:1]
    sql, cursor = statement(plan, 1)
    verbs = {b"S": ("SELECT ",), b"D": ("INSERT INTO ", "UPDATE ", "DELETE FROM ")}
    if mode not in verbs or not sql.startswith(verbs[mode]):
        raise ValueError("unexpected statement")
    args = []
    while cursor < len(plan):
        tag = plan[cursor]
        cursor += 1
        if tag == 0 and cursor == len(plan):
            result = db.execute(sql, args)
            return result.fetchall() if mode == b"S" else result.rowcount
        if tag == 1:
            value, cursor = word(plan, cursor)
        elif tag == 2:
            width, cursor = word(plan, cursor)
            end = cursor + width
            if end >= len(plan):
                raise ValueError("truncated text")
            value, cursor = plan[cursor:end].decode("utf-8"), end
        elif tag == 3 and cursor < len(plan) and plan[cursor] < 2:
            value, cursor = plan[cursor], cursor + 1
        else:
            raise ValueError("invalid parameter")
        args.append(value)
    raise ValueError("missing parameter terminator")


def migration_steps(plan):
    cursor = 0
    steps = []
    while cursor < len(plan):
        if plan[cursor:cursor + 1] != b"M":
            raise ValueError("cannot mix statements and migrations")
        version, cursor = word(plan, cursor + 1)
        sql, cursor = statement(plan, cursor)
        if version != len(steps) + 1:
            raise ValueError("migration sequence must start at one without gaps")
        if not sql.startswith(("CREATE TABLE ", "CREATE INDEX ")):
            raise ValueError("unsupported migration")
        steps.append((version, sql))
    return steps


def statement(plan, cursor):
    end = plan.index(0, cursor)
    return plan[cursor:end].decode("ascii"), end + 1


def word(data, pos):
    if pos + 4 > len(data):
        raise ValueError("truncated integer")
    return int.from_bytes(data[pos:pos + 4], "little"), pos + 4


def migrate(db, steps):
    """Apply a complete append-only history to a dedicated SQLite database."""
    if db.in_transaction:
        raise ValueError("finish the caller's transaction before migrating")
    db.execute("BEGIN IMMEDIATE")
    try:
        db.execute("CREATE TABLE IF NOT EXISTS lyren_history ("
                   "version INTEGER PRIMARY KEY, ddl TEXT NOT NULL, "
                   "snapshot TEXT NOT NULL) STRICT")
        applied = db.execute("SELECT version, ddl FROM lyren_history "
                             "ORDER BY version").fetchall()
        if applied != steps[:len(applied)]:
            raise ValueError("history diverged or downgrade requested")
        if applied:
            expected = db.execute("SELECT snapshot FROM lyren_history "
                                  "ORDER BY version DESC LIMIT 1").fetchone()[0]
            if expected != snapshot(db):
                raise ValueError("database schema changed outside migrations")
        for version, sql in steps[len(applied):]:
            db.execute(sql)
            db.execute("INSERT INTO lyren_history VALUES (?, ?, ?)",
                       (version, sql, snapshot(db)))
        db.commit()
        return len(steps) - len(applied)
    except BaseException:
        db.rollback()
        raise


def snapshot(db):
    rows = db.execute("SELECT type, name, tbl_name, sql FROM sqlite_schema "
                      "WHERE sql IS NOT NULL AND name NOT GLOB 'sqlite_*' "
                      "ORDER BY type, name")
    return json.dumps(rows.fetchall(), ensure_ascii=True)


def project_frame(key, title, active):
    data = title.encode("utf-8")
    if len(data) > 65536 or active not in (0, 1):
        raise ValueError("invalid project")
    return struct.pack("<II", key, len(data)) + data + bytes([active])


def demo(binary):
    def compile_request(request):
        return subprocess.run([binary], check=True, timeout=5, input=request,
                              stdout=subprocess.PIPE).stdout

    db = sqlite3.connect(":memory:")
    try:
        execute(db, compile_request(bytes([0])))
        with db:
            record = project_frame(7, "Lyren's orbit", True)
            execute(db, compile_request(bytes([1]) + record))
        query = compile_request(struct.pack("<BI", 2, 7))
        for row in execute(db, query):
            rendered = compile_request(bytes([7]) + project_frame(*row))
            print(rendered.decode("utf-8"))
    finally:
        db.close()


if __name__ == "__main__":
    demo(sys.argv[1])
