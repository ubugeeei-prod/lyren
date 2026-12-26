import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join, resolve } from 'node:path'

const site = resolve(process.env.LYREN_SITE || 'site')
const binary = join(site, '.work/sql_demo')
const module = new WebAssembly.Module(readFileSync(join(site, '.generated/sql_demo.wasm')))
const adapter = resolve('lyren/std/sql')

function request(op, ...args) {
  const bytes = Buffer.concat([Buffer.of(op), ...args])
  const result = spawnSync(binary, { input: bytes, timeout: 5000 })
  if (result.error) throw result.error
  let i = 0
  const output = []
  const read = () => bytes[i++] ?? -1
  const write = b => output.push(b)
  const instance = new WebAssembly.Instance(module, { env: { read, write } })
  if (result.status === 1) {
    assert.throws(() => instance.exports.run(), WebAssembly.RuntimeError)
    throw new RangeError('Rejected by both runtimes')
  }
  assert.equal(result.status, 0)
  instance.exports.run()
  assert.deepEqual(result.stdout, Buffer.from(output))
  return result.stdout
}

function word(n) {
  const result = Buffer.alloc(4)
  result.writeUInt32LE(n)
  return result
}

function text(value) {
  const raw = Buffer.from(value)
  return Buffer.concat([word(raw.length), raw])
}

function sqlite(plans, script) {
  const source = `
import json, sqlite3, sys
from functools import partial
from sqlite_host import execute, project_frame
execute = partial(execute, binary=sys.argv[1])
db = sqlite3.connect(":memory:")
plans = [bytes.fromhex(value) for value in json.load(sys.stdin)]
def run(i):
    return execute(db, plans[i])
`
  const result = spawnSync('python3', ['-B', '-c', source + script, binary], {
    input: JSON.stringify(plans.map(p => p.toString('hex'))),
    cwd: adapter, encoding: 'utf8', timeout: 10000
  })
  assert.equal(result.status, 0, result.stderr)
  return result.stdout.trim()
}

test('Lyren checks the complete plan before exposing spans to SQLite', () => {
  const title = '光\0?'
  const insert = request(1, word(4294967295), text(title), Buffer.of(1))
  function inspect(plan) {
    return request(8, word(plan.length), plan)
  }
  const records = inspect(insert)
  assert.equal(records.length, 36)
  const span = i => {
    const start = records.readUInt32LE(i + 1)
    return insert.subarray(start, start + records.readUInt32LE(i + 5)).toString()
  }
  assert.equal(span(0), insert.subarray(1, insert.indexOf(0)).toString())
  assert.equal(records.readUInt32LE(10), 4294967295)
  assert.equal(span(18), title)
  assert.equal(records.readUInt32LE(28), 1)
  const plan = request(0)
  assert.equal(inspect(plan).length, 18)
  const first = plan.subarray(0, plan.indexOf(0, 5) + 1)
  for (const bad of [
    Buffer.alloc(0), Buffer.from('SUPDATE t\0\0'), Buffer.from('DSELECT 1\0\0'),
    Buffer.from('SSELECT 1\0\x02\xff\xff\xff\xff\0','latin1'),
    Buffer.from('SSELECT \xff\0\0','latin1'), Buffer.from('SSELECT 1\0\x03\x02\0'),
    Buffer.from('SSELECT 1\0\x01\x00'), Buffer.from('SSELECT 1\0\0x'),
    Buffer.concat([first, first]), Buffer.concat([first, insert]),
    plan.subarray(first.length), plan.subarray(0, -1), insert.subarray(0, -1),
  ]) assert.throws(() => inspect(bad), RangeError)
  assert.throws(() => request(8, word(1048577)), RangeError)
  assert.throws(() => request(8, word(insert.length + 1), insert), RangeError)
})

test('real SQLite CRUD, placeholder separation and row decoding', () => {
  const title = "Vega's 光\0?\n"
  const id = word(4294967295)
  const insert = request(1, id, text(title), Buffer.of(1))
  const sql = insert.subarray(1, insert.indexOf(0)).toString()
  assert.equal(sql, 'INSERT INTO "projects" ("id", "name", "active") VALUES (?, ?, ?)')
  const plans = [
    request(0), insert, request(2, id), request(4, id, text('Orbit')),
    request(3, word(1)), request(5, id), request(6, id),
    request(1, word(1), text('First'), Buffer.of(1)),
  ]
  const result = sqlite(plans, `
assert run(0) == 2
assert run(0) == 0
with db:
    assert run(1) == 1
    print(project_frame(*run(2)[0]).hex())
    assert run(3) == 1
    assert run(4) == [(4294967295, 'Orbit', 1)]
    assert run(7) == 1
    assert run(4) == [(1, 'First', 1)]
    assert run(5) == 1 and run(5) == 0
    assert run(2) == [(4294967295, 'Orbit', 0)]
    assert run(6) == 1 and run(2) == []
`)
  assert.equal(request(7, Buffer.from(result, 'hex')).toString(), '+' + title)
})

test('migration history is ordered, append-only, transactional and drift-checked', () => {
  sqlite([request(0)], `
def rejected(plan, expected=ValueError):
    try:
        execute(db, plan)
    except expected:
        return
    raise AssertionError("unexpected migration success")
plan = plans[0]
cut = plan.index(b'\\0', 5) + 1
first, second = plan[:cut], plan[cut:]
rejected(second)
rejected(first + first)
rejected(first + second.replace(b'"projects"', b'"missing"'), sqlite3.OperationalError)
assert not db.in_transaction
assert db.execute("SELECT name FROM sqlite_schema").fetchall() == []
assert execute(db, first) == 1
assert run(0) == 1
rejected(first)
rejected(plan.replace(b'projects_active_id', b'other'))
db.execute('DROP INDEX projects_active_id')
rejected(plan)
db.execute('BEGIN')
rejected(plan)
assert db.in_transaction
db.rollback()
`)
})

test('strict bindings, invalid lengths, malformed frames and unique keys', () => {
  const id = word(1)
  const insert = request(1, id, text('Test'), Buffer.of(1))
  for (const input of [[3, word(0)], [3, word(257)], [4, id, word(65537)],
    [1, id, text('Test'), Buffer.of(2)], [2, Buffer.of(1)], [0, id]]) {
    assert.throws(() => request(...input), RangeError)
  }
  sqlite([request(0), insert], `
run(0)
for plan in [plans[1][:-1], plans[1] + b'x', plans[1][:-2] + b'\\x03\\x00']:
    try:
        execute(db, plan)
    except ValueError:
        continue
    raise AssertionError("malformed binding was accepted")
assert run(1) == 1
try:
    run(1)
except sqlite3.IntegrityError:
    pass
else:
    raise AssertionError("primary key was not enforced")
assert db.execute("SELECT COUNT(*) FROM projects").fetchone()[0] == 1
`)
})

test('C0 rejects a numeric value for a logical column', () => {
  const c0 = join(site, '.work/host/c0')
  const query = readFileSync(join(adapter, 'query.lyr'), 'utf8')
  for (const name of ['numeric', 'logical']) {
    const bind = 'number (' + name + ' "active", 7)'
    const input = 'let main := | () -> (let _ := ' + bind + '; 0)\n\n' + query
    const result = spawnSync(c0, { input, timeout: 5000 })
    assert.equal(result.status, Number(name === 'logical'))
    if (result.status) assert.match(result.stdout.toString(), /^E11@/)
  }
})
