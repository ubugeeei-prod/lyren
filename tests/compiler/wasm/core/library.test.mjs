import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { after, test } from 'node:test'
import { resolve } from 'node:path'

const dir = mkdtempSync('.work/core-wasm-')
after(() => rmSync(dir, { recursive: true, force: true }))
const lyr = resolve(process.env.LYREN || readFileSync('.work/boot-path', 'utf8').trim())
const step = 'tests/compiler/wasm/core/step.lyr'
const build = (...args) => spawnSync(lyr, ['build', '--dialect', 'full', ...args],
  { encoding: 'utf8' })

test('a core library needs no main or host imports and reuses a slice', () => {
  const path = dir + '/step.wasm'
  const result = build('--wasm-core', step, '--out', path)
  assert.equal(result.status, 0, result.stderr)
  assert.equal(existsSync(dir + '/step.d.ts'), false)
  const typed = build('--wasm-core', '--types', step, '--out', dir + '/typed.wasm')
  assert.equal(typed.status, 0, typed.stderr)
  assert.deepEqual(readFileSync(dir + '/typed.wasm'), readFileSync(path))
  const declarations = readFileSync(dir + '/typed.d.ts', 'utf8')
  assert.match(declarations, /Experimental .*same build/)
  assert.match(declarations, /\[number, number\]/)
  const module = new WebAssembly.Module(readFileSync(path))
  assert.deepEqual(WebAssembly.Module.imports(module), [])
  assert.deepEqual(WebAssembly.Module.customSections(module, 'lyren.memory'), [])
  const { exports } = new WebAssembly.Instance(module)
  assert.deepEqual(Object.keys(exports).sort(),
    ['advance', 'count', 'first', 'host_buffer', 'memory'])
  const { advance, count, first, memory } = exports
  const base = memory.buffer.byteLength - 1024 * 1024
  assert.deepEqual(exports.host_buffer(), [base, 1024 * 1024])
  const xs = new Uint32Array(memory.buffer, base, 3)
  xs.set([15, 25, 35])
  let x = 0.125
  for (let i = 0; i < 1000; i++) {
    const [ticks, next] = advance(x, 0.5)
    assert.equal(ticks, 1)
    x = next
  }
  assert.equal(x, 500.125)
  assert.equal(count(xs.byteOffset, xs.length), 3)
  assert.equal(first(xs.byteOffset + 4, 2), 25)
  xs[1] = 73
  assert.equal(first(xs.byteOffset + 4, 2), 73)
  assert.equal(first(xs.byteOffset, 0), 0)
  const end = new Uint32Array(memory.buffer, memory.buffer.byteLength - 4)
  end[0] = 0xffffffff
  assert.equal(first(end.byteOffset, 1) >>> 0, end[0])
})

test('a host can fill a 256 by 256 grid and pass its last word to Wasm', () => {
  const bytes = 256 * 256 * 40
  const path = dir + '/grid.wasm'
  const typed = build('--wasm-core', '--types', '--host-buffer', String(bytes),
    step, '--out', path)
  assert.equal(typed.status, 0, typed.stderr)
  const plain = build('--wasm-core', '--host-buffer', String(bytes),
    step, '--out', dir + '/grid-plain.wasm')
  assert.equal(plain.status, 0, plain.stderr)
  assert.deepEqual(readFileSync(path), readFileSync(dir + '/grid-plain.wasm'))
  const module = new WebAssembly.Module(readFileSync(path))
  assert.deepEqual(WebAssembly.Module.imports(module), [])
  const { host_buffer, memory, first } = new WebAssembly.Instance(module).exports
  const [base, length] = host_buffer()
  assert.equal(length, bytes)
  assert.equal(base + length, memory.buffer.byteLength)
  const cells = new Uint32Array(memory.buffer, base, length / 4)
  cells[cells.length - 1] = 42
  assert.equal(first(base + bytes - 4, 1), 42)
})

test('a core library can borrow a larger memory at instantiation', async () => {
  const path = dir + '/host.wasm'
  const result = build('--wasm-core', '--import-memory', '--types', step, '--out', path)
  assert.equal(result.status, 0, result.stderr)
  assert.match(readFileSync(dir + '/host.d.ts', 'utf8'), /memory: WebAssembly.Memory/)
  const module = new WebAssembly.Module(readFileSync(path))
  assert.deepEqual(WebAssembly.Module.imports(module), [
    { module: 'env', name: 'memory', kind: 'memory' },
  ])
  const layout = WebAssembly.Module.customSections(module, 'lyren.memory')
  assert.equal(layout.length, 1)
  assert.equal(layout[0].byteLength, 4)
  const pages = new DataView(layout[0]).getUint32(0, true)
  assert.ok(pages >= 16)
  const instantiate = memory => new WebAssembly.Instance(module, { env: { memory } })
  assert.throws(() => instantiate(undefined), WebAssembly.LinkError)
  assert.throws(() => instantiate(new WebAssembly.Memory({ initial: pages - 1 })),
    WebAssembly.LinkError)
  assert.throws(() => instantiate(new WebAssembly.Memory({
    initial: pages, maximum: pages, shared: true,
  })), WebAssembly.LinkError)
  const exact = new WebAssembly.Memory({ initial: pages, maximum: pages })
  assert.equal(instantiate(exact).exports.memory, exact)

  const memory = new WebAssembly.Memory({ initial: pages + 48 })
  const base = (pages - 16) * 65536
  const xs = new Uint32Array(memory.buffer, base)
  xs[0] = 42
  xs[xs.length - 1] = 123
  const { exports } = await WebAssembly.instantiate(module, { env: { memory } })
  assert.equal(exports.memory, memory)
  assert.deepEqual(exports.host_buffer(), [base, 1024 * 1024])
  assert.equal(exports.count(base, xs.length), 1024 * 1024)
  assert.equal(exports.first(base, xs.length), 42)
  assert.equal(exports.first(memory.buffer.byteLength - 4, 1), 123)
  memory.grow(1)
  assert.deepEqual(exports.host_buffer(), [base, 1024 * 1024])
  const end = new Uint32Array(memory.buffer, memory.buffer.byteLength - 4)
  end[0] = 456
  assert.equal(exports.first(end.byteOffset, 1), 456)
  assert.throws(() => exports.first(memory.buffer.byteLength, 1),
    WebAssembly.RuntimeError)
})

test('a helper reads just the fields it uses from a captured record', () => {
  const source = 'tests/compiler/wasm/core/field_inputs.lyr'
  const code = readFileSync(source, 'utf8')
  const inline = code.replace('    total p\n', '    p.x + p.y\n')
  assert.notEqual(inline, code)
  const projected = inline.replace('    apart a b\n', '    a.spin - b.radius\n')
  assert.notEqual(projected, inline)
  const direct = dir + '/direct.lyr'
  writeFileSync(direct, projected)

  // Mixed fields fall outside the direct-call optimization in next_coda.
  const mixed = dir + '/mixed.lyr'
  const mixedDirect = dir + '/mixed-direct.lyr'
  const withTag = text => text.replace('fields := (', 'fields := (\n  tag    : u32,')
  assert.notEqual(withTag(code), code)
  writeFileSync(mixed, withTag(code))
  writeFileSync(mixedDirect, withTag(projected))

  for (const imported of [false, true]) {
    const compile = file => {
      const path = dir + '/fields.wasm'
      const flags = imported ? ['--import-memory'] : []
      const result = build('--wasm-core', ...flags, '--host-buffer', '65536',
        file, '--out', path)
      assert.equal(result.status, 0, result.stderr)
      return readFileSync(path)
    }
    // Inlining alone used to leave six extra i64.load and drop pairs.
    const bytes = compile(source)
    assert.deepEqual(bytes, compile(direct))
    assert.deepEqual(compile(mixed), compile(mixedDirect))
    const module = new WebAssembly.Module(bytes)
    const imports = {}
    if (imported) {
      const [layout] = WebAssembly.Module.customSections(module, 'lyren.memory')
      const initial = new DataView(layout).getUint32(0, true)
      imports.env = { memory: new WebAssembly.Memory({ initial }) }
    }
    const { exports: e } = new WebAssembly.Instance(module, imports)
    const [base] = e.host_buffer()
    const ps = new Float64Array(e.memory.buffer, base, 16)
    ps.set([3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59])
    for (const read of [e.via_record, e.via_field]) {
      assert.deepEqual(read(base, 2, 1), [0, 60])
      assert.deepEqual(read(base, 1, 1), [1, 0])
      assert.deepEqual(read(base, 2, -1), [1, 0])
    }
    // A selected field alongside the whole value needs every original word.
    assert.deepEqual(e.whole(base, 2, 0), [0, 17, ...ps.slice(0, 8)])
    assert.deepEqual(e.forwarded(base, 2, 1), [0, 29 + 59])
    assert.deepEqual(e.borrowed(base, 2, 0, 1), [0, 19 - 43])
    assert.deepEqual(e.borrowed(base, 2, 1, 0), [0, 53 - 13])
    assert.deepEqual(e.borrowed(base, 1, 1, 0), [1, 0])
    assert.deepEqual(e.borrowed(base, 1, 0, 1), [1, 0])
    assert.deepEqual(e.pair(base, 2, 0, 1), [0, (7 - 41) + (17 - 53)])
    assert.deepEqual(e.pair(base, 1, 0, 1), [1, 0])
    assert.deepEqual(e.saved(base, 2, 0, 101), [0, 3 + 5 + 23])
    assert.equal(ps[0], 101)
    assert.deepEqual(e.saved(base, 0, 0, 103), [1, 0])
    assert.equal(ps[0], 101)
    if (imported) {
      e.memory.grow(1)
      assert.deepEqual(e.via_record(base, 2, 0), [0, 106])
      assert.deepEqual(e.borrowed(base, 2, 0, 1), [0, 19 - 43])
      assert.throws(() => e.via_record(e.memory.buffer.byteLength, 1, 0),
        WebAssembly.RuntimeError)
    }
  }
})

function calls(importMemory = false) {
  const path = dir + (importMemory ? '/imported-calls.wasm' : '/calls.wasm')
  const src = 'tests/compiler/wasm/core/calls.lyr'
  const flags = importMemory ? ['--import-memory'] : []
  const result = build('--wasm-core', ...flags, src, '--out', path)
  assert.equal(result.status, 0, result.stderr)
  const module = new WebAssembly.Module(readFileSync(path))
  if (importMemory) {
    const [layout] = WebAssembly.Module.customSections(module, 'lyren.memory')
    const initial = new DataView(layout).getUint32(0, true)
    const memory = new WebAssembly.Memory({ initial })
    return new WebAssembly.Instance(module, { env: { memory } }).exports
  }
  assert.deepEqual(WebAssembly.Module.imports(module), [])
  return new WebAssembly.Instance(module).exports
}

test('one instance reuses temporary text, list and closure storage', () => {
  const { label, linked, apply, memory, host_buffer, fn_0 } = calls()
  const [base, length] = host_buffer()
  const host = new Uint8Array(memory.buffer, base, length)
  host.fill(0xab)
  for (let i = 0; i < 300_000; i++) {
    const [failed, size] = label(i)
    assert.equal(failed, 0)
    assert.equal(size, ('frame ' + i).length)
    const [error, value] = linked(i)
    assert.equal(error, 0)
    assert.equal(value, i)
    assert.equal(apply(i), i + 3)
  }
  assert.ok(host.every(byte => byte === 0xab))
  // The public spelling also looks like a generated private name.
  assert.deepEqual(fn_0(123), [0, 9, 1.25])
})

test('tables of numbers are data beside texts and arrays that a run fills', () => {
  const plain = dir + '/tables.wasm'
  const host = dir + '/tables-host.wasm'
  const source = 'tests/compiler/wasm/core/tables.lyr'
  for (const args of [[source, '--out', plain], ['--import-memory', source, '--out', host]]) {
    const result = build('--wasm-core', ...args)
    assert.equal(result.status, 0, result.stderr)
  }
  const instance = (path, env = {}) =>
    new WebAssembly.Instance(new WebAssembly.Module(readFileSync(path)), { env }).exports
  const memory = new WebAssembly.Memory({ initial: 80 })
  for (const x of [instance(plain), instance(host, { memory })]) {
    const all = name => [0, 1, 2, 3, 4, 5].map(i => x[name](i))
    const text = (at, length) => Buffer.from(x.memory.buffer, at, length).toString()
    for (let i = 0; i < 2; i++) {
      assert.deepEqual(all('small'), [1, 3, 5, 7, 255, 0])
      assert.deepEqual(all('wide'), [-1n, 1n, 0x0123456789abcdefn, 0n, 0n, 0n])
      assert.deepEqual(all('real'), [0.5, -1.5, 1e300, 0, 0, 0])
      assert.deepEqual(all('signed'), [-1, 7, -2147483648, 0, 0, 0])
      assert.deepEqual(all('empty'), [0, 0, 0, 0, 0, 1])
      assert.deepEqual(all('filled'), [8, 10, 12, 0, 0, 0])
      assert.equal(text(...x.name(0)), 'zero')
      const [failed, at] = x.joined(1234567)
      assert.equal(failed, 0)
      const length = new DataView(x.memory.buffer).getUint32(at, true)
      assert.equal(text(at + 4, length), 'more: 1234567')
    }
  }
})

test('aligned allocation alone triggers reuse for 64-bit atomics', () => {
  const src = dir + '/atomic.lyr'
  const path = dir + '/atomic.wasm'
  writeFileSync(src, `let env.core.(num.(u64), sync.(acquire, atomic))

let {pub} peek : u64 -> u64 / sync :=
  | n -> (
    let c := atomic.new n;
    atomic.load c acquire
  )
`)
  const result = build('--wasm-core', src, '--out', path)
  assert.equal(result.status, 0, result.stderr)
  const module = new WebAssembly.Module(readFileSync(path))
  const { peek } = new WebAssembly.Instance(module).exports
  for (let i = 0; i < 150_000; i++) {
    const n = BigInt(i)
    assert.equal(peek(n), n)
  }
})

test('success and failure preserve earlier text and errors in imported memory', () => {
  const { keep, rejected, mixed, stop, length } = calls(true)
  const [ok, text] = keep(123)
  const [error, reason] = rejected(4567)
  assert.equal(ok, 0)
  assert.equal(error, 2)
  assert.deepEqual(stop(123), [1, 0])
  for (let i = 0; i < 100_000; i++) {
    assert.equal(stop(i)[0], 1)
    const [status, a, b] = mixed(i)
    assert.equal(status, 0)
    assert.equal(a, ('frame ' + i).length)
    assert.equal(b, ('kept ' + i).length)
  }
  assert.equal(length(text), 'kept 123'.length)
  assert.equal(length(reason), 'kept 4567'.length)
})

// What growing.lyr sums up, as its two functions do.
function summed(n, factor, item) {
  let sum = 0
  for (let i = 0; i < n; i++) sum = (Math.imul(sum, factor) + item(i)) >>> 0
  return sum
}

test('the heap of a library takes pages from the engine when it needs them', () => {
  const src = 'tests/compiler/wasm/core/growing.lyr'
  const path = dir + '/growing.wasm'
  const spread = n => summed(n, 31, i => i ^ 0x5a5a5a5a)
  const check = ({ sum_of, chained }, count) => {
    for (const n of [0, 1, 1000, count]) {
      assert.deepEqual(sum_of(n).map(x => x >>> 0), [0, spread(n)])
      assert.deepEqual(chained(n).map(x => x >>> 0), [0, summed(n, 7, i => i)])
    }
  }
  const own = build('--wasm-core', src, '--out', path)
  assert.equal(own.status, 0, own.stderr)
  const module = new WebAssembly.Module(readFileSync(path))
  assert.deepEqual(WebAssembly.Module.imports(module), [])
  const { exports } = new WebAssembly.Instance(module)
  // One MiB for temporary values, one for the host, and the pages between them.
  assert.ok(exports.memory.buffer.byteLength < 2.5 * 1024 * 1024)
  check(exports, 1_000_000)
  // 80 MB of items in a buffer of 128 MiB, behind the one that it replaces.
  assert.deepEqual(exports.sum_of(20_000_000).map(x => x >>> 0), [0, spread(20_000_000)])

  const shared = build('--wasm-core', '--import-memory', src, '--out', path)
  assert.equal(shared.status, 0, shared.stderr)
  const host = new WebAssembly.Module(readFileSync(path))
  const [layout] = WebAssembly.Module.customSections(host, 'lyren.memory')
  const initial = new DataView(layout).getUint32(0, true)
  const supplied = maximum => {
    const memory = new WebAssembly.Memory({ initial, maximum })
    return new WebAssembly.Instance(host, { env: { memory } }).exports
  }
  // Pages that the host adds between two calls stay its own.
  const beside = supplied()
  check(beside, 1000)
  const mine = beside.memory.grow(3) * 65536
  new Uint8Array(beside.memory.buffer, mine, 3 * 65536).fill(0xab)
  check(beside, 300_000)
  assert.ok(new Uint8Array(beside.memory.buffer, mine, 3 * 65536).every(x => x === 0xab))
  // A limit of the host ends in oom, and what fits still works.
  const narrow = supplied(initial + 64)
  check(narrow, 100_000)
  assert.deepEqual(narrow.sum_of(4_000_000), [1, 0])
  check(narrow, 100_000)
  const none = supplied(initial)
  assert.deepEqual(none.sum_of(1), [1, 0])
  assert.deepEqual(none.sum_of(0), [0, 0])
})

test('a library copies a borrowed text into one of its own', () => {
  const { copied, copied_twice, memory, host_buffer } = calls()
  const [base] = host_buffer()
  const write = text => {
    const bytes = Buffer.from(text)
    new Uint8Array(memory.buffer, base, bytes.length).set(bytes)
    return [base, bytes.length]
  }
  const read = at => {
    const length = new DataView(memory.buffer).getUint32(at, true)
    return Buffer.from(memory.buffer, at + 4, length).toString()
  }
  const kept = []
  for (const text of ['', 'h\u00e9\0llo', 'x'.repeat(5000)]) {
    const [failed, at] = copied(...write(text))
    assert.equal(failed, 0)
    kept.push([at, text])
  }
  // The input is gone by now, and the copies are not.
  write('#'.repeat(5000))
  for (const [at, text] of kept) assert.equal(read(at), text)
  for (let i = 0; i < 100_000; i++) assert.deepEqual(copied_twice(base, 100), [0, 100])
  assert.deepEqual(copied(0, memory.buffer.byteLength), [1, 0])
})

test('an imported memory still lets the compiler inline a private helper', () => {
  const src = dir + '/inline.lyr'
  const path = dir + '/inline.wasm'
  function compile(body) {
    writeFileSync(src, 'let env.core.num.(u32)\n\n' + body)
    const result = build('--wasm-core', '--import-memory', src, '--out', path)
    assert.equal(result.status, 0, result.stderr)
    return readFileSync(path)
  }
  const direct = compile('let {pub} step : u32 -> u32 := | x -> x + 1\n')
  const helper = compile(`let next : u32 -> u32 := | x -> x + 1

let {pub} step : u32 -> u32 := | x -> next x
`)
  assert.deepEqual(helper, direct)
})

test('a core library sends log bytes to env.write', () => {
  const src = dir + '/logger.lyr'
  const path = dir + '/logger.wasm'
  writeFileSync(src, `let env.core.effect.(log)

let {pub} record := | () -> log "start"
`)
  const result = build('--wasm-core', src, '--out', path)
  assert.equal(result.status, 0, result.stderr)
  const module = new WebAssembly.Module(readFileSync(path))
  const bytes = []
  const { exports } = new WebAssembly.Instance(module, {
    env: { write: byte => bytes.push(byte) },
  })
  exports.record()
  assert.equal(Buffer.from(bytes).toString(), 'start\n')

  const hostBuild = build('--wasm-core', '--types', '--import-memory', src,
    '--out', path)
  assert.equal(hostBuild.status, 0, hostBuild.stderr)
  const memory = new WebAssembly.Memory({ initial: 64 })
  const host = new WebAssembly.Instance(new WebAssembly.Module(readFileSync(path)), {
    env: { memory, write: byte => bytes.push(byte) },
  })
  host.exports.record()
  assert.equal(Buffer.from(bytes).toString(), 'start\nstart\n')
})

test('a full project can build a library at its default output path', () => {
  const project = mkdtempSync(dir + '/full-')
  writeFileSync(project + '/.config.lyr', readFileSync('tests/cli/.config.lyr'))
  writeFileSync(project + '/step.lyr', readFileSync(step))
  const result = spawnSync(lyr, ['build', '--wasm-core', '--types', 'step.lyr'],
    { cwd: project, encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr)
  const path = project + '/.work/next/step'
  assert.ok(WebAssembly.validate(readFileSync(path + '.wasm')))
  assert.match(readFileSync(path + '.d.ts', 'utf8'), /export type CoreExports/)
})

test('guest storage stays clear of the entire host buffer across calls', () => {
  const src = dir + '/work.lyr'
  const path = dir + '/work.wasm'
  writeFileSync(src, `let env.core.(array.(array, slice), num.(u32))

let first : slice u32 -> u32 :=
  | xs when 0 < slice.len xs -> xs[0]
  | _                        -> 0

let {pub} local : u32 -> u32 :=
  | n -> (
    let a : array u32 2 := [n, 9];
    first a[0..2]
  )
`)
  let guestBytes
  for (const bytes of [1, 65535, 65536, 65537, 1048576]) {
    const result = build('--wasm-core', '--host-buffer', String(bytes), '--types',
      src, '--out', path)
    assert.equal(result.status, 0, result.stderr)
    const module = new WebAssembly.Module(readFileSync(path))
    const fixed = new WebAssembly.Instance(module).exports
    const [base, length] = fixed.host_buffer()
    guestBytes ??= base
    assert.ok(base > 0)
    assert.equal(base, guestBytes)
    assert.equal(base % 65536, 0)
    assert.equal(length, bytes)
    const rounded = Math.ceil(bytes / 65536) * 65536
    assert.equal(fixed.memory.buffer.byteLength, base + rounded)
    const borrowed = build('--wasm-core', '--host-buffer', String(bytes),
      '--import-memory', '--types', src, '--out', path)
    assert.equal(borrowed.status, 0, borrowed.stderr)
    const host = new WebAssembly.Module(readFileSync(path))
    const [layout] = WebAssembly.Module.customSections(host, 'lyren.memory')
    const pages = new DataView(layout).getUint32(0, true)
    assert.equal(pages * 65536, fixed.memory.buffer.byteLength)
    const extra = new WebAssembly.Memory({ initial: pages + 1 })
    const { exports } = new WebAssembly.Instance(host, { env: { memory: extra } })
    assert.deepEqual(exports.host_buffer(), [base, length])
    for (const core of [fixed, exports]) {
      const data = new Uint8Array(core.memory.buffer, base)
      data.fill(0xab)
      for (let i = 0; i < 100; i++) assert.equal(core.local(i), i)
      assert.ok(data.every(byte => byte === 0xab))
    }
  }
  const previous = readFileSync(path)
  const tooLarge = build('--wasm-core', '--host-buffer', '4294967295', src, '--out', path)
  assert.equal(tooLarge.status, 2, tooLarge.stderr)
  assert.match(tooLarge.stderr, /host buffer/i)
  assert.deepEqual(readFileSync(path), previous)
})

test('the generated declarations describe multi-value, i64 and unit results', () => {
  const src = dir + '/numbers.lyr'
  const path = dir + '/numbers.wasm'
  writeFileSync(src, `let env.core.num.(f32, u64)

let {pub} mix : u64 -> f32 -> (f32, u64) :=
  | x y -> (y, x + 1)

let {pub} empty : () -> () :=
  | () -> ()
`)
  const result = build('--wasm-core', '--types', src, '--out', path)
  assert.equal(result.status, 0, result.stderr)
  const { exports } = new WebAssembly.Instance(new WebAssembly.Module(readFileSync(path)))
  assert.deepEqual(exports.mix(1n << 54n, 0.1), [Math.fround(0.1), (1n << 54n) + 1n])
  assert.equal(exports.empty(), undefined)
  const host = dir + '/numbers.mts'
  writeFileSync(host, `import type { CoreExports } from './numbers.d.ts'
declare const instance: WebAssembly.Instance
const core = instance.exports as CoreExports
const memory: WebAssembly.Memory = core.memory
const buffer: [number, number] = core.host_buffer()
const result: [number, bigint] = core.mix(4n, 0.5)
const unit: void = core.empty()
// @ts-expect-error An i64 takes a bigint.
core.mix(4, 0.5)
// @ts-expect-error The return value is synchronous.
const asyncResult: Promise<void> = core.empty()
`)
  execFileSync('tsc', [
    '--strict', '--noEmit', '--module', 'nodenext', '--target', 'es2022', host,
  ], { stdio: 'inherit' })
})

test('core libraries expose only public functions and reserve memory for the host', () => {
  const src = dir + '/tiny.lyr'
  const path = dir + '/tiny.wasm'
  writeFileSync(src, `let env.core.num.(u32)

let host_buffer : u32 -> u32 :=
  | n -> n + 1

let {pub} increment : u32 -> u32 :=
  | n -> host_buffer n

let main := | () -> ()
`)
  const result = build('--wasm-core', src, '--out', path)
  assert.equal(result.status, 0, result.stderr)
  const { exports } = new WebAssembly.Instance(new WebAssembly.Module(readFileSync(path)))
  assert.deepEqual(Object.keys(exports).sort(), ['host_buffer', 'increment', 'memory'])
  assert.equal(exports.increment(41), 42)
  assert.deepEqual(exports.host_buffer(), [0, 1024 * 1024])
  // Validate the largest u32 request without allocating 4 GiB in the test host.
  const max = dir + '/max.wasm'
  const large = build('--wasm-core', '--host-buffer', '4294967295', src, '--out', max)
  assert.equal(large.status, 0, large.stderr)
  assert.ok(WebAssembly.validate(readFileSync(max)))
  const previous = readFileSync(path)
  for (const [source, reason] of [
    ['let main := | () -> ()', /export/],
    ['let {pub} memory := | () -> ()', /memory/],
    ['let {pub} host_buffer := | () -> ()', /host_buffer/],
  ]) {
    writeFileSync(src, source + '\n')
    const failure = build('--wasm-core', src, '--out', path)
    assert.equal(failure.status, 2, failure.stderr)
    assert.match(failure.stderr, /N38/)
    assert.match(failure.stderr, reason)
    assert.deepEqual(readFileSync(path), previous)
  }
})

test('invalid host sizes leave both outputs alone', () => {
  const path = dir + '/keep.wasm'
  const types = dir + '/keep.d.ts'
  writeFileSync(path, 'old module')
  writeFileSync(types, 'old types')
  for (const size of ['0', '-1', '64KiB', '1.5', '4294967296', '4294967297']) {
    const result = build('--wasm-core', '--types', '--host-buffer', size, step,
      '--out', path)
    assert.equal(result.status, 1, result.stderr)
    assert.match(result.stderr, /--host-buffer/)
  }
  const missing = build('--wasm-core', '--host-buffer')
  assert.equal(missing.status, 1)
  assert.match(missing.stderr, /--host-buffer/)
  const duplicate = build('--wasm-core', '--host-buffer', '1', '--host-buffer', '2',
    step, '--out', path)
  assert.equal(duplicate.status, 1)
  assert.match(duplicate.stderr, /--host-buffer/)
  assert.equal(readFileSync(path, 'utf8'), 'old module')
  assert.equal(readFileSync(types, 'utf8'), 'old types')
})

// Decode only the section boundaries and the function name subsection.
// The build ID also changes because it covers the requested module.
function profileSections(bytes) {
  let at = 8
  function number() {
    let n = 0
    for (let scale = 1; scale <= 2 ** 28; scale *= 128) {
      const byte = bytes[at++]
      n += (byte & 127) * scale
      if (byte < 128) return n
    }
    assert.fail('invalid section length')
  }
  function text() {
    const size = number()
    const start = at
    at += size
    return bytes.toString('utf8', start, at)
  }
  const code = [bytes.subarray(0, at)]
  const functions = new Map()
  const exports = new Map()
  while (at < bytes.length) {
    const start = at
    const tag = bytes[at++]
    const size = number()
    const end = at + size
    const custom = tag === 0 && text()
    if (custom === 'name') {
      assert.equal(bytes[at++], 1)
      const length = number()
      assert.equal(at + length, end)
      for (let n = number(); n > 0; --n) {
        const index = number()
        assert.equal(index, functions.size)
        functions.set(index, text())
      }
      assert.equal(at, end)
    } else if (custom !== 'lyren.build') {
      code.push(bytes.subarray(start, end))
      if (tag === 7) {
        for (let n = number(); n > 0; --n) {
          const name = text()
          const kind = bytes[at++]
          const index = number()
          if (kind === 0) exports.set(index, name)
        }
      }
    }
    at = end
  }
  return { code: Buffer.concat(code), functions, exports }
}

test('opt-in profiling names identify a private loop without changing code', () => {
  const src = dir + '/profile.lyr'
  writeFileSync(src, `
let env.core.(effect.(diverge), num.(u32))

let mix : u32 -> u32 -> u32 / diverge :=
  | 0 x -> x
  | n x -> mix (n - 1) ((x ^ n) * 1664525 + 1013904223)

let {pub} run : u32 -> u32 / diverge :=
  | n -> mix n 42 + mix n 43
`)
  function compile(...flags) {
    const path = dir + '/profile.wasm'
    const result = build('--wasm-core', ...flags, src, '--out', path)
    assert.equal(result.status, 0, result.stderr)
    const bytes = readFileSync(path)
    const module = new WebAssembly.Module(bytes)
    const [layout] = WebAssembly.Module.customSections(module, 'lyren.memory')
    const initial = layout && new DataView(layout).getUint32(0, true)
    const env = layout ? { memory: new WebAssembly.Memory({ initial }) } : {}
    const instance = new WebAssembly.Instance(module, { env })
    const names = WebAssembly.Module.customSections(module, 'name')
    assert.equal(names.length, Number(flags.includes('--names')))
    return { ...profileSections(bytes), value: instance.exports.run(1024) }
  }
  for (const mode of [[], ['--import-memory']]) {
    const plain = compile(...mode)
    const named = compile('--names', ...mode, '--abi')
    assert.deepEqual(named.code, plain.code)
    assert.equal(named.value, plain.value)
    assert.equal(plain.functions.size, 0)
    assert.deepEqual([...named.functions.values()].sort(), ['host_buffer', 'mix', 'run'])
    for (const [index, name] of plain.exports) {
      assert.equal(named.functions.get(index), name)
    }
    assert.equal(plain.exports.size, 2)
  }
})

test('a core build rejects incompatible options and protects its outputs', () => {
  const path = dir + '/invalid.wasm'
  for (const flags of [['--wasm-core', '--workers'],
    ['--wasm-core', '--names', '--names'],
    ['--wasm-core', '--import-memory', '--import-memory'],
    ['--wasm-core', '--import-memory', '--js'],
    ['--memory', '16', '--wasm-core'], ['--stack', '64', '--wasm-core']]) {
    const result = build(...flags, step, '--out', path)
    assert.equal(result.status, 1, result.stderr)
    assert.equal(existsSync(path), false)
  }
  const invalid = build('--wasm-core', '--types', step, '--out', dir + '/invalid.js')
  assert.equal(invalid.status, 1)
  assert.match(invalid.stderr, /NAME\.wasm/)
  const types = dir + '/invalid.d.ts'
  writeFileSync(types, readFileSync(step))
  const result = build('--wasm-core', '--types', step, '--out', path)
  assert.equal(result.status, 1)
  assert.match(result.stderr, /source file/)
  assert.deepEqual(readFileSync(types), readFileSync(step))
  assert.equal(existsSync(path), false)
})

test('equal offsets in two instances refer to independent host buffers', () => {
  const path = dir + '/instances.wasm'
  const result = build('--wasm-core', '--import-memory', '--host-buffer', '5',
    step, '--out', path)
  assert.equal(result.status, 0, result.stderr)
  const module = new WebAssembly.Module(readFileSync(path))
  const [layout] = WebAssembly.Module.customSections(module, 'lyren.memory')
  const initial = new DataView(layout).getUint32(0, true)
  function make(value) {
    const memory = new WebAssembly.Memory({ initial })
    const { exports: e } = new WebAssembly.Instance(module, { env: { memory } })
    const [base, size] = e.host_buffer()
    assert.equal(size, 5)
    new DataView(memory.buffer).setUint32(base, value, true)
    return e
  }
  const a = make(17)
  const b = make(29)
  const [base] = a.host_buffer()
  assert.deepEqual(a.host_buffer(), b.host_buffer())
  const other = b.memory.buffer
  a.memory.grow(1)
  assert.equal(b.memory.buffer, other)
  assert.equal(a.first(base, 1), 17)
  assert.equal(b.first(base, 1), 29)
  new DataView(a.memory.buffer).setUint32(base, 41, true)
  assert.equal(a.first(base, 1), 41)
  assert.equal(b.first(base, 1), 29)
})
