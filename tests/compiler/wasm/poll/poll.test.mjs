import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync,
} from 'node:fs'
import { after, test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { Worker } from 'node:worker_threads'
import { testBudget } from './budget.mjs'
import { testClock } from './clock.mjs'
import { testDrafts } from './drafts.mjs'
import { testImports } from './imports.mjs'
import { testRest } from './rest.mjs'

const dir = mkdtempSync('.work/test-poll-')
after(() => rmSync(dir, { recursive: true, force: true }))
const lyr = process.env.LYREN || readFileSync('.work/boot-path', 'utf8').trim()
const timer = 'tests/compiler/wasm/poll/timer.lyr'
const values = 'tests/compiler/placement/values'
const file = name => `${dir}/${name}`
const bytes = name => readFileSync(file(name + '.wasm'))

function build(source, name, option, refused, workers = false) {
  const args = ['build', '--dialect', 'full', '--wasm-poll']
  if (workers) args.push('--workers')
  if (option) args.push(option)
  args.push(source, '--out', file(name + '.wasm'))
  const { status, stderr } = spawnSync(lyr, args, { encoding: 'utf8' })
  assert.equal(status, refused ? 1 : 0, stderr)
  if (refused) assert.match(stderr, refused)
  assert.equal(existsSync(file(name + '.wasm')), !refused)
  assert.equal(existsSync(file(name + '.js')), !refused && option === '--js')
  assert.equal(existsSync(file(name + '.worker.js')), !refused && workers && option === '--js')
  assert.equal(existsSync(file(name + '.d.ts')), !refused && !!option)
}

writeFileSync(file('package.json'), '{"type":"module"}\n')
build(timer, 'app', '--js')
const { run } = await import(pathToFileURL(file('app.js')))

test('all hosts get the same bytes and only the requested bindings', () => {
  build(timer, 'bare')
  build(timer, 'raw', '--types')
  assert.deepEqual(bytes('bare'), bytes('app'))
  assert.deepEqual(bytes('raw'), bytes('bare'))
  const mod = new WebAssembly.Module(bytes('raw'))
  assert.deepEqual(WebAssembly.Module.imports(mod), [
    { module: 'env', name: 'wait', kind: 'function' },
    { module: 'env', name: 'write', kind: 'function' },
  ])
  assert.deepEqual(WebAssembly.Module.exports(mod), [{ name: 'poll', kind: 'function' }])
})

test('JS waits for the Promise, propagates rejection and starts fresh', async () => {
  const wasm = bytes('app')
  const gate = Promise.withResolvers()
  const started = Promise.withResolvers()
  let done = false
  const pending = run({ wasm, wait(s, ns) {
    started.resolve([s, ns])
    return gate.promise
  } }).finally(() => { done = true })
  assert.deepEqual(await started.promise, [0, 1_000_000])
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(done, false)
  gate.resolve()
  assert.equal(await pending, 'value 42\n')
  const reason = new Error('cancelled')
  await assert.rejects(run({ wasm, wait: () => Promise.reject(reason) }), e => e === reason)
  assert.equal(await run({ wasm }), 'value 42\n')
})

test('manual host resumes once per deadline, with no wait for the race loser', () => {
  build(values + '/turn_times.lyr', 'tasks')
  const output = [], delays = []
  const mod = new WebAssembly.Module(bytes('tasks'))
  let ticket = 0
  const { poll } = new WebAssembly.Instance(mod, { env: {
    wait(s, ns) {
      delays.push([s, ns])
      assert.throws(() => poll(ticket), WebAssembly.RuntimeError)
    },
    write(byte) { output.push(byte) },
  } }).exports
  assert.throws(() => poll(1), WebAssembly.RuntimeError)
  for (const ns of [50_000, 50_000, 100_000, 20_000, 80_000]) {
    const old = ticket
    ticket = poll(ticket)
    assert.ok(ticket > 0)
    assert.deepEqual(delays.splice(0), [[0, ns]])
    assert.throws(() => poll(old), WebAssembly.RuntimeError)
  }
  assert.equal(poll(ticket), 0)
  assert.throws(() => poll(ticket), WebAssembly.RuntimeError)
  assert.deepEqual(delays, [])
  assert.equal(Buffer.from(output).toString(),
    'log d\nlog b\nlog c\nlog fast\nlog body\nlog a\nvalue 670\n')
})

test('relative intervals cross seconds, ready futures need no host turn', async () => {
  const source = readFileSync(timer, 'utf8')
  writeFileSync(file('two.lyr'),
    source.replace('pass_time 0 1000000', 'pass_time 0 900000000; pass_time 1 200000000'))
  build(file('two.lyr'), 'two')
  const delays = []
  const wait = (s, ns) => { delays.push([s, ns]) }
  assert.equal(await run({ wasm: bytes('two'), wait }), 'value 42\n')
  assert.deepEqual(delays, [[0, 900_000_000], [1, 200_000_000]])
  build(values + '/future_join.lyr', 'ready')
  assert.equal(await run({ wasm: bytes('ready'), wait: assert.fail }), 'value 7\n')
})

test('guest failure is terminal and rejects the JS promise', async () => {
  build(values + '/turn_refused.lyr', 'failure')
  const wasm = bytes('failure')
  const env = { wait: assert.fail, write() {} }
  const { instance } = await WebAssembly.instantiate(wasm, { env })
  assert.equal(instance.exports.poll(0), -1)
  assert.throws(() => instance.exports.poll(0), WebAssembly.RuntimeError)
  await assert.rejects(run({ wasm }), { message: 'log a\nfail oom' })
})

test('a typed failure reaches the host with its payload', async () => {
  build(values + '/stored_failure.lyr', 'typed-failure')
  await assert.rejects(run({ wasm: bytes('typed-failure') }), { message: 'fail 8' })
})

test('a module holds only what its program needs', () => {
  writeFileSync(file('nothing.lyr'), 'let main := | () -> ()\n')
  build(file('nothing.lyr'), 'nothing')
  const mod = new WebAssembly.Module(bytes('nothing'))
  assert.deepEqual(WebAssembly.Module.imports(mod), [
    { module: 'env', name: 'write', kind: 'function' },
  ])
  // They take 311 and 2,577 bytes on 2026-12-28, so a part that comes back shows.
  assert.ok(bytes('nothing').length < 400, `${bytes('nothing').length} bytes`)
  assert.ok(bytes('app').length < 3000, `${bytes('app').length} bytes`)
})

test('no number but the last answer gives a turn', () => {
  const mod = new WebAssembly.Module(bytes('app'))
  const env = { wait() {}, write() {} }
  for (const wrong of [1, 2, -1, -2147483648]) {
    const { poll } = new WebAssembly.Instance(mod, { env }).exports
    assert.throws(() => poll(wrong), WebAssembly.RuntimeError)
    const ticket = poll(0)
    assert.equal(ticket, 1)
    for (const other of [0, 2, -1]) assert.throws(() => poll(other), WebAssembly.RuntimeError)
    assert.equal(poll(ticket), 0)
    for (const late of [0, 1, 2, -1]) assert.throws(() => poll(late), WebAssembly.RuntimeError)
  }
})

test('a trap is the end of an instance', async () => {
  writeFileSync(file('deep.lyr'), `let env.core.num.(u32)

let down : u32 -> u32 :=
  | n -> match n with
    | 0 -> 0
    | _ -> 1 + down (n - 1)

let main :=
  | () -> down 100000000
`)
  build(file('deep.lyr'), 'deep')
  const env = { wait: assert.fail, write() {} }
  const { instance } = await WebAssembly.instantiate(bytes('deep'), { env })
  assert.throws(() => instance.exports.poll(0), RangeError)
  assert.throws(() => instance.exports.poll(0), WebAssembly.RuntimeError)
})

// The replay of tests/compiler/placement runs the same programs natively. Its answers also
// tell what happened to each slot, which only a test shows.
test('tasks take the turns that they take in a test', async () => {
  const names = readdirSync(values).filter(name => /^turn_.*\.out$/.test(name))
  assert.ok(names.includes('turn_loop.out'))
  for (const name of names) {
    const base = name.slice(0, -4)
    const seen = readFileSync(`${values}/${name}`, 'utf8').split('\n')
      .filter(line => /^(log|value|fail) /.test(line)).join('\n')
    build(`${values}/${base}.lyr`, base)
    const ran = run({ wasm: bytes(base), wait() {} })
    if (/^fail /m.test(seen)) await assert.rejects(ran, { message: seen }, base)
    else assert.equal(await ran, seen + '\n', base)
  }
})

testRest({ build, bytes, file, lyr, run, timer })
testBudget({ build, bytes, file, run })
testClock({ build, bytes, file, lyr, readTasks })
testDrafts({ build, bytes, lyr, run })
testImports({ build, bytes, file, lyr })

const read = 'tests/compiler/wasm/poll/read.lyr'

test('the raw file ABI uses the same bytes and accepts one completion', async () => {
  build(read, 'auto', '--js')
  build(read, 'manual')
  build(read, 'declared', '--types')
  assert.deepEqual(bytes('auto'), bytes('manual'))
  assert.deepEqual(bytes('auto'), bytes('declared'))
  assert.match(readFileSync(file('declared.d.ts'), 'utf8'), /control\(op:/)
  const module = new WebAssembly.Module(bytes('manual'))
  assert.deepEqual(WebAssembly.Module.exports(module), [{ name: 'poll', kind: 'function' }])
  const output = [], path = []
  let id, released, reply
  const { poll } = (await WebAssembly.instantiate(module, { env: {
    control(op, a, b) {
      switch (op) {
        case 14: id = a; assert.equal(b, 2); break
        case 15: path.push(a); break
        case 21: assert.equal(Buffer.from(path.splice(0)).toString(), 'readFile'); break
        case 22: break
        case 16: assert.equal(a, id); break
        case 1: assert.deepEqual([a, b], [0, 1_000_000_000]); break
        case 17: return id
        case 18: assert.equal(a, id); return reply.length
        case 19: assert.equal(a, id); return reply[b]
        case 20: released = a; break
        default: assert.fail('unknown operation ' + op)
      }
      return 0
    },
    write(byte) { output.push(byte) },
  } })).exports
  const ticket = poll(0)
  assert.ok(ticket > 0)
  assert.equal(Buffer.from(path).toString(), 'hello.txt')
  reply = Buffer.from('hello')
  assert.equal(poll(ticket), 0)
  assert.equal(released, id)
  assert.equal(Buffer.from(output).toString(), 'value ok "hello"\n')
  assert.throws(() => poll(ticket), WebAssembly.RuntimeError)
})

test('pour_file appends raw bytes only after a successful read', async () => {
  build('tests/compiler/wasm/poll/read_bytes.lyr', 'octets', '--js')
  const { run } = await import(pathToFileURL(file('octets.js')))
  const invoke = reply => run({ wasm: bytes('octets'), readFile: () => reply })
  assert.equal(await invoke(Uint8Array.of(128, 255)), 'value (ok 2, some 255, some 128)\n')
  assert.equal(await invoke({ errno: 2 }), 'value (err 2, none, none)\n')
  assert.equal(await invoke(new Uint8Array(9)), 'value (err 12, none, none)\n')
  assert.equal(await invoke(new Uint8Array(16385)), 'value (err 27, none, none)\n')
  await assert.rejects(invoke({ errno: 0 }), TypeError)
})

function readTasks(name, expression, workers = false) {
  writeFileSync(file(name + '.lyr'), `let env.core.(
  mem.(ref), num.(u32), result.(err, ok, result),
  task.(async, future, join, race, scope, spawn), text.(string),
)

let take_text : ref string -> result string u32 / async, fs.read

let pass_time : u32 -> u32 -> () / async

let read : ref string -> u32 / async, fs.read :=
  | path -> match take_text path with
    | ok _  -> 7
    | err e -> e

let main :=
  | () -> ${expression}
`)
  build(file(name + '.lyr'), name, '--js', null, workers)
  return import(pathToFileURL(file(name + '.js')))
}

test('join keeps results in input order when the second read resolves first',
  { timeout: 5000 }, async () => {
    const { run } = await readTasks('join', '(join (future (read "α"), future (read "b"))).await')
    const first = Promise.withResolvers()
    const requests = []
    const output = await run({ wasm: bytes('join'), wait: assert.fail, readFile(path) {
      requests.push(path)
      if (path === 'α') return first.promise
      setImmediate(() => first.resolve(new Uint8Array()))
      return { errno: 3 }
    } })
    assert.deepEqual(requests, ['α', 'b'])
    assert.equal(output, 'value (7, 3)\n')
  })

test('race cancels the losing read and ignores a late rejection', async () => {
  const { run } = await readTasks('race',
    '(race (future (read "a"), future (pass_time 1 0; u32 42))).await')
  let signal
  const late = Promise.withResolvers()
  const answer = await run({ wasm: bytes('race'), wait: async () => {},
    readFile(_, options) { signal = options.signal; return late.promise },
  })
  assert.equal(answer, 'value 42\n')
  assert.equal(signal.aborted, true)
  late.reject(new Error('cancelled'))
  await new Promise(resolve => setImmediate(resolve))
  const response = await run({ wasm: bytes('race'), wait: () => new Promise(() => {}),
    async readFile(_, { signal }) {
      const fetched = await fetch('data:text/plain,ok', { signal })
      return new Uint8Array(await fetched.arrayBuffer())
    },
  })
  assert.equal(response, 'value 7\n')
})

test('a completed read leaves the pending deadline in place', async () => {
  const { run } = await readTasks('deadline',
    '(join (future (read "a"), future (pass_time 1 0; u32 42))).await')
  let waits = 0
  const output = await run({ wasm: bytes('deadline'), readFile: () => new Uint8Array(),
    wait(s, ns) {
      assert.deepEqual([s, ns], [1, 0])
      waits++
      return new Promise(resolve => setImmediate(resolve))
    },
  })
  assert.equal(output, 'value (7, 42)\n')
  assert.equal(waits, 1)
})

test('a read and a named call stay on the parent beside a real worker', async t => {
  const { run } = await readTasks('parent', `with (scope 3) (
    let a := spawn (future (read "test"));
    let b := spawn (future (u32 10));
    a.await + b.await
  )`, true)
  let count = 0
  function spawn() { count++ }
  process.on('worker', spawn)
  t.after(() => process.off('worker', spawn))
  for (const maxWorkers of [0, 2]) {
    assert.equal(await run({ wasm: bytes('parent'), maxWorkers,
      readFile: async () => ({ errno: 2 }) }), 'value 12\n')
    assert.equal(count, maxWorkers ? 1 : 0)
  }
  const source = readFileSync(file('parent.lyr'), 'utf8')
    .replace('let main :=', 'let increment : u32 -> u32 / async, io\n\nlet main :=')
    .replace('read "test"', 'increment (read "test")')
  writeFileSync(file('mixed.lyr'), source)
  build(file('mixed.lyr'), 'mixed', '--js', null, true)
  const mixed = await import(pathToFileURL(file('mixed.js')))
  const imports = { readFile: () => new Uint8Array(), increment: async n => n + 1 }
  assert.equal(await mixed.run({ wasm: bytes('mixed'), imports }), 'value 18\n')
  assert.equal(count, 2)
})

test('a direct read waits for its own reply and preserves empty text', async () => {
  const source = readFileSync(read, 'utf8').replace('/ async, fs.read', '/ fs.read')
  writeFileSync(file('direct.lyr'), source)
  build(file('direct.lyr'), 'direct', '--js')
  const { run } = await import(pathToFileURL(file('direct.js')))
  const wasm = bytes('direct')
  const readFile = async () => new Uint8Array()
  assert.equal(await run({ wasm, readFile, wait: assert.fail }), 'value ok ""\n')
})

test('a file Promise resumes the guest with text or an I/O error', async () => {
  build(read, 'read', '--js')
  const { run } = await import(pathToFileURL(file('read.js')))
  const wasm = bytes('read')
  const gate = Promise.withResolvers()
  const started = Promise.withResolvers()
  const output = run({ wasm, wait: assert.fail, readFile(path) {
    started.resolve(path)
    return gate.promise
  } })
  assert.equal(await started.promise, 'hello.txt')
  gate.resolve(new TextEncoder().encode('hello'))
  assert.equal(await output, 'value ok "hello"\n')
  assert.equal(await run({ wasm, readFile: async () => Uint8Array.of(255) }),
    'value err 84\n')
  assert.equal(await run({ wasm, readFile: () => ({ errno: 2 }) }), 'value err 2\n')
  await assert.rejects(run({ wasm }), /readFile/)
  const reason = new Error('unavailable')
  await assert.rejects(run({ wasm, readFile: async () => { throw reason } }),
    error => error === reason)
})

test('invalid input and unsupported host I/O produce no artifacts', () => {
  writeFileSync(file('bad.lyr'), 'let main := | () -> unknown_name\n')
  build(file('bad.lyr'), 'bad', '--js', /unknown_name/)
  build('tests/stdlib/host/spoiled.lyr', 'host', '--js', /external I\/O/)
})

test('a file read cannot enable a write in either order', () => {
  const calls = ['take_text "a"', 'put_text "b" "value"']
  for (const name of ['read_first', 'write_first']) {
    writeFileSync(file(name + '.lyr'), `let env.core.(
  mem.(ref), num.(u32), result.(result), text.(string),
)

let take_text : ref string -> result string u32 / fs.read

let put_text : ref string -> ref string -> result () u32 / fs.write

let main :=
  | () -> (${calls.join(', ')})
`)
    build(file(name + '.lyr'), name, '--js', /external I\/O without a poll binding/)
    calls.reverse()
  }
})

test('installed driver resolves imports and reuses Wasm across binding modes', async () => {
  const invoke = (...args) => spawnSync(lyr, ['build', '--wasm-poll', ...args], {
    cwd: dir, encoding: 'utf8',
  })
  writeFileSync(file('.config.lyr'), `let env.std.build.(full, package)

let {pub} project := package (dialect := full,)
`)
  writeFileSync(file('main.lyr'), `let env.core.(num.(u32), task.(async, future))
let env.step.(step)

let main :=
  | () -> (future (pass_time 0 1000000; step (u32 41))).await

let pass_time : u32 -> u32 -> () / async
`)
  const step = n => writeFileSync(file('step.lyr'), `let env.core.num.(u32)

let {pub} step : u32 -> u32 :=
  | n -> n + ${n}
`)
  const base = '.work/next/main'
  step(1)
  const cold = invoke('main.lyr')
  assert.equal(cold.status, 0, cold.stderr)
  assert.match(cold.stderr, /Built/)
  assert.equal(existsSync(file(base + '.js')), false)
  const first = bytes(base)
  assert.equal(await run({ wasm: first }), 'value 42\n')
  const warm = invoke('--js', 'step.lyr', 'main.lyr')
  assert.equal(warm.status, 0, warm.stderr)
  assert.match(warm.stderr, /Reused/)
  assert.deepEqual(bytes(base), first)
  assert.deepEqual(readFileSync(file(base + '.js')), readFileSync(file('app.js')))
  assert.deepEqual(readFileSync(file(base + '.d.ts')), readFileSync(file('app.d.ts')))

  const limited = spawnSync(lyr, ['--cache', '0KiB', 'build', '--wasm-poll', 'main.lyr'], {
    cwd: dir, encoding: 'utf8',
  })
  assert.equal(limited.status, 0, limited.stderr)
  assert.match(limited.stderr, /Reused/)
  assert.deepEqual(bytes(base), first)
  const cached = readdirSync(file('.work/next/.cache'))
  assert.equal(cached.some(name => name.endsWith('.key')), false)
  const rebuilt = invoke('main.lyr')
  assert.equal(rebuilt.status, 0, rebuilt.stderr)
  assert.match(rebuilt.stderr, /Built/)
  assert.deepEqual(bytes(base), first)

  step(2)
  const changed = invoke('--js', 'main.lyr')
  assert.equal(changed.status, 0, changed.stderr)
  assert.match(changed.stderr, /Built/)
  const lastGood = bytes(base)
  assert.equal(await run({ wasm: lastGood }), 'value 43\n')
  writeFileSync(file('step.lyr'), 'let broken := unknown_name\n')
  assert.equal(invoke('--js', 'main.lyr').status, 1)
  assert.deepEqual(bytes(base), lastGood)
})

const workers = 'tests/compiler/wasm/poll/workers.lyr'
const expected = 'value ((31, 2, 3), (31, 5, 6))\n'

test('worker ABI supports a manual host with no spare threads', async () => {
  build(workers, 'parallel', '--js', null, true)
  build(workers, 'manual', null, null, true)
  build(workers, 'typed', '--types', null, true)
  build(workers, 'local')
  assert.deepEqual(bytes('parallel'), bytes('manual'))
  assert.deepEqual(bytes('typed'), bytes('manual'))
  assert.equal(await run({ wasm: bytes('local') }), expected)
  const output = []
  const { instance } = await WebAssembly.instantiate(bytes('manual'), { env: {
    control(op) { assert.equal(op, 12); return 0 },
    write(byte) { output.push(byte) },
  } })
  assert.equal(instance.exports.poll(0), 0)
  assert.equal(Buffer.from(output).toString(), expected)
})

test('scope and host bound real workers, with independent runs and shared writes', async t => {
  build(workers, 'pool', '--js', null, true)
  const { run } = await import(pathToFileURL(file('pool.js')))
  const wasm = bytes('pool')
  let count = 0
  function spawn() { count++ }
  process.on('worker', spawn)
  t.after(() => process.off('worker', spawn))
  for (const maxWorkers of [0, 1, 2, 16]) {
    count = 0
    assert.equal(await run({ wasm, maxWorkers }), expected)
    assert.equal(count, Math.min(3, maxWorkers))
  }
  const both = await Promise.all([run({ wasm }), run({ wasm, fuel: 'per-poll' })])
  assert.deepEqual(both, [expected, expected])
  await assert.rejects(run({ wasm, maxWorkers: 17 }), RangeError)
})

function workerScopes(name, expression, extra = '') {
  const source = readFileSync(workers, 'utf8').replace('(run 1, run 4)', expression)
  writeFileSync(file(name + '.lyr'), source + extra)
  build(file(name + '.lyr'), name, '--js', null, true)
  return import(pathToFileURL(file(name + '.js')))
}

test('successive scopes reuse workers within one run', async t => {
  const { run } = await workerScopes('reuse', '(run 4, run 3, run 4)')
  const wasm = bytes('reuse')
  const sends = new Map()
  let greetings = 0
  const send = Worker.prototype.postMessage
  t.mock.method(Worker.prototype, 'postMessage', function (message, ...rest) {
    if (message.snapshot) {
      const first = !sends.has(this)
      assert.equal('module' in message, first)
      assert.equal('words' in message, first)
      assert.equal('renew' in message, first)
      sends.set(this, (sends.get(this) ?? 0) + 1)
    } else greetings++
    return send.call(this, message, ...rest)
  })
  const value = 'value ((31, 5, 6), (31, 4, 5), (31, 5, 6))\n'
  const start = () => run({ wasm, maxWorkers: 2 })
  const allocate = t.mock.method(globalThis, 'SharedArrayBuffer')
  assert.deepEqual(await Promise.all([start(), start()]), [value, value])
  assert.equal(allocate.mock.callCount(), 2)
  assert.deepEqual([...sends.values()], [3, 3, 3, 3])
  assert.equal(greetings, 4)
})

test('an exit on reuse rejects the join', { timeout: 10000 }, async t => {
  const { run } = await workerScopes('lost', '(run 2, run 2)')
  const send = Worker.prototype.postMessage
  const sent = []
  t.mock.method(Worker.prototype, 'postMessage', function (message, ...rest) {
    if (message.snapshot) {
      sent.push(this)
      if (sent.length === 2) {
        this.terminate()
        return
      }
    }
    return send.call(this, message, ...rest)
  })
  await assert.rejects(run({ wasm: bytes('lost') }), /Worker exited early/)
  assert.equal(sent.length, 2)
  assert.equal(sent[1], sent[0])
})

test('aborting a parent wait stops idle workers', { timeout: 10000 }, async t => {
  const { run } = await workerScopes('idle', '(run 3, pass_time 1 0)',
    '\nlet pass_time : u32 -> u32 -> () / async\n')
  const exits = []
  function track(worker) {
    exits.push(new Promise(resolve => worker.once('exit', resolve)))
  }
  process.on('worker', track)
  t.after(() => process.off('worker', track))
  const stop = new AbortController()
  const wait = () => stop.abort(new Error('cancelled during wait'))
  await assert.rejects(run({ wasm: bytes('idle'), wait, signal: stop.signal }),
    error => error === stop.signal.reason)
  assert.equal(exits.length, 2)
  await Promise.all(exits)
})

for (const event of ['early release', 'release', 'abort', 'exit']) {
  test('a contended parent leaves no waiter after ' + event, { timeout: 10000 }, async t => {
    build(workers, 'busy', '--js', null, true)
    const { run } = await import(pathToFileURL(file('busy.js')))
    const stop = new AbortController()
    const send = Worker.prototype.postMessage
    const { waitAsync, load } = Atomics
    const listen = t.mock.method(AbortSignal.prototype, 'addEventListener')
    const early = event === 'early release'
    let worker, exited, parked, locked = false
    // Force contention on the parent's first attempt after the spawn.
    t.mock.method(Worker.prototype, 'postMessage', function (...args) {
      if (!worker) {
        worker = this
        exited = new Promise(resolve => worker.once('exit', resolve))
      }
      return send.apply(this, args)
    })
    t.mock.method(Atomics, 'load', (words, index) => {
      if (worker && !locked && index === 1) {
        assert.equal(Atomics.compareExchange(words, index, 0, 1), 0)
        locked = true
      }
      return load(words, index)
    })
    t.mock.method(Atomics, 'waitAsync', (words, index, value) => {
      // Release between the busy check and the real atomic comparison.
      if (!parked && early) Atomics.store(words, index, 0)
      const pending = waitAsync(words, index, value)
      if (!parked) {
        assert.equal(pending.async, !early)
        parked = { words, index, resumed: pending.value }
        // Count only registrations for this wait, before the guest can retry.
        const start = listen.mock.callCount()
        queueMicrotask(() => {
          parked.listeners = listen.mock.calls.slice(start)
            .filter(call => call.arguments[0] === 'abort').length
        })
        if (early) return pending
        setImmediate(() => {
          if (event === 'abort') return stop.abort(new Error('cancelled'))
          if (event === 'exit') return worker.terminate()
          Atomics.store(words, index, 0)
          Atomics.notify(words, index)
        })
      }
      return pending
    })
    const signal = event === 'abort' ? stop.signal : undefined
    const result = run({ wasm: bytes('busy'), maxWorkers: 1, signal })
    if (early || event === 'release') assert.equal(await result, expected)
    if (event === 'abort') await assert.rejects(result, e => e === stop.signal.reason)
    if (event === 'exit') await assert.rejects(result, /Worker exited early/)
    await exited
    assert.ok(parked)
    if (event === 'abort' || event === 'exit') {
      assert.equal(load(parked.words, parked.index), 1)
    }
    assert.equal(Atomics.notify(parked.words, parked.index), 0)
    assert.equal(await parked.resumed, early ? 'not-equal' : 'ok')
    assert.equal(parked.listeners, early ? 0 : 1)
  })
}

test('a failed worker rejects the run and timers still use Promise waits', async () => {
  build(workers, 'exit', '--js', null, true)
  const { run } = await import(pathToFileURL(file('exit.js')))
  writeFileSync(file('exit.worker.js'), 'throw new Error("worker stopped")\n')
  await assert.rejects(run({ wasm: bytes('exit') }), /worker stopped/)
  build(timer, 'delay', null, null, true)
  const delays = []
  const wait = (s, ns) => { delays.push([s, ns]) }
  assert.equal(await run({ wasm: bytes('delay'), wait }), 'value 42\n')
  assert.deepEqual(delays, [[0, 1_000_000]])
  build('tests/stdlib/host/spoiled.lyr', 'external', '--js', /external I\/O/, true)
})

test('a timed future stays on the parent beside a worker', async () => {
  writeFileSync(file('withTimer.lyr'), `let env.core.(num.(u32), task.(async, future, scope, spawn))

let main :=
  | () -> with (scope 3) (
    let a := spawn (future (u32 20));
    let b := spawn (future (pass_time 0 500; u32 22));
    a.await + b.await
  )

let pass_time : u32 -> u32 -> () / async
`)
  build(file('withTimer.lyr'), 'withTimer', '--js', null, true)
  const { run } = await import(pathToFileURL(file('withTimer.js')))
  const waits = []
  const wait = async (s, ns) => { waits.push([s, ns]) }
  assert.equal(await run({ wasm: bytes('withTimer'), wait }), 'value 42\n')
  assert.deepEqual(waits, [[0, 500]])
})
