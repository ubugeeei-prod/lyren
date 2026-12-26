"""SQLite adapter for plans produced by trusted, successfully run Lyren code."""
import json
from pathlib import Path
import sqlite3
import struct
import subprocess
import sys


_DEFAULT = Path(__file__).resolve().parents[3] / "site/.work/sql_demo"


def execute(db, plan, *, binary=_DEFAULT):
    """Use the Lyren decoder before touching a caller-owned connection."""
    if len(plan) > 1048576:
        raise ValueError("oversized plan")
    # Apply the returned offsets to the same bytes even for a mutable caller.
    plan = bytes(plan)
    payload = struct.pack("<BI", 8, len(plan)) + plan
    result = subprocess.run([binary], input=payload, timeout=5, stdout=subprocess.PIPE)
    if result.returncode:
        raise ValueError("invalid SQLite plan")

    def bindings():
        for tag, pos, width in struct.iter_unpack("<BII", result.stdout):
            yield tag, pos if tag == 1 else plan[pos:pos + width].decode("utf-8")

    records = bindings()
    mode, sql = next(records)
    if mode == ord("M"):
        statements = [sql, *(ddl for _, ddl in records)]
        return migrate(db, list(enumerate(statements, 1)))
    cursor = db.execute(sql, tuple(value for _, value in records))
    return cursor.fetchall() if mode == ord("S") else cursor.rowcount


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
        execute(db, compile_request(bytes([0])), binary=binary)
        with db:
            record = project_frame(7, "Lyren's orbit", True)
            execute(db, compile_request(bytes([1]) + record), binary=binary)
        query = compile_request(struct.pack("<BI", 2, 7))
        for row in execute(db, query, binary=binary):
            rendered = compile_request(bytes([7]) + project_frame(*row))
            print(rendered.decode("utf-8"))
    finally:
        db.close()


if __name__ == "__main__":
    demo(sys.argv[1])
