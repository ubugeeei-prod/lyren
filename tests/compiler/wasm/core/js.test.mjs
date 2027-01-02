import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { after, test } from 'node:test'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const dir = mkdtempSync('.work/core-js-')
after(() => rmSync(dir, { recursive: true, force: true }))
writeFileSync(dir + '/package.json', '{"type":"module"}\n')
const lyr = resolve(process.env.LYREN || readFileSync('.work/boot-path', 'utf8').trim())
const fixtures = 'tests/compiler/wasm/core/'
const build = (name, src, ...flags) => spawnSync(lyr,
  ['build', '--dialect', 'full', '--wasm-core', ...flags, src,
    '--out', dir + '/' + name + '.wasm'], { encoding: 'utf8' })

async function library(name, src, ...flags) {
  const result = build(name, src, '--js', ...flags)
  assert.equal(result.status, 0, result.stderr)
  const stem = dir + '/' + name
  const { instantiate } = await import(pathToFileURL(stem + '.js'))
  const wasm = readFileSync(stem + '.wasm')
  return instantiate({ wasm })
}

test('the module hides raw exports and copies slices into the buffer', async () => {
  const src = fixtures + 'step.lyr'
  const api = await library('step', src, '--host-buffer', '12')
  const raw = build('bare', src, '--host-buffer', '12')
  assert.equal(raw.status, 0, raw.stderr)
  assert.deepEqual(readFileSync(dir + '/step.wasm'), readFileSync(dir + '/bare.wasm'))
  assert.equal(existsSync(dir + '/step.abi.json'), false)
  assert.deepEqual(Object.keys(api).sort(), ['advance', 'count', 'first'])
  assert.deepEqual(api.advance(0.125, 0.5), [1, 0.625])
  assert.equal(api.first(new Uint32Array([12, 0xffffffff]).subarray(1)), 0xffffffff)
  assert.equal(api.first([]), 0)
  assert.equal(api.count([1, 2, 3]), 3)
  assert.throws(() => api.first([1, 2, 3, 4]), RangeError)
  assert.throws(() => api.first([-1]), RangeError)
  assert.throws(() => api.first({ length: -1 }), RangeError)
  assert.throws(() => api.first({ length: 1, get 0() { return api.count([]) } }),
    /reenter/)
  assert.throws(() => api.advance(1), TypeError)
  assert.equal(api.first([23]), 23)
})

test('a scoped numeric slice reuses the entire buffer across calls', async () => {
  const api = await library('reuse', fixtures + 'step.lyr', '--host-buffer', '12')
  const { instantiate, withSlice } = await import(pathToFileURL(dir + '/reuse.js'))
  const other = await instantiate({ wasm: readFileSync(dir + '/reuse.wasm') })
  let expired
  const first = withSlice(api, 'u32', 3, xs => {
    expired = xs
    assert.equal(xs.length, 3)
    assert.equal(xs.buffer, undefined)
    xs.copyFrom(new Uint32Array([1, 0xffffffff, 3, 4]).subarray(1))
    // No room for a second copy, even of one word.
    assert.throws(() => api.first([0]), RangeError)
    assert.throws(() => other.first(xs), /instance/)
    assert.equal(api.count(xs), 3)
    assert.equal(api.first(xs), 0xffffffff)
    xs.set(0, 17)
    assert.equal(xs.get(0), 17)
    assert.throws(() => xs.set(3, 1), RangeError)
    assert.throws(() => xs.set(0, -1), RangeError)
    assert.throws(() => xs.copyFrom([1, 2], 2), RangeError)
    return api.first(xs)
  })
  assert.equal(first, 17)
  assert.throws(() => api.first(expired), /expired/)
  assert.throws(() => expired.set(0, 1), /expired/)
  assert.throws(() => withSlice(api, 'u32', 4, () => {}), RangeError)
  assert.throws(() => withSlice(api, 'u32', 3, xs => {
    assert.equal(api.first(xs), 0)
    throw new Error('exit')
  }), /exit/)
  assert.equal(api.first([3, 2, 1]), 3)
  withSlice(api, 'i32', 3, xs => assert.throws(() => api.first(xs), TypeError))
  const late = withSlice(api, 'u32', 3, async xs => {
    await Promise.resolve()
    return api.first(xs)
  })
  await assert.rejects(late, /expired/)
})

test('all numeric element types agree on typed arrays and scoped storage', async () => {
  const cases = [
    ['i8', Int8Array, -128], ['u8', Uint8Array, 255],
    ['i16', Int16Array, -32768], ['u16', Uint16Array, 65535],
    ['i32', Int32Array, -2147483648], ['u32', Uint32Array, 0xffffffff],
    ['i64', BigInt64Array, -(1n << 63n)], ['u64', BigUint64Array, (1n << 64n) - 1n],
    ['f32', Float32Array, 0.125], ['f64', Float64Array, -0.5],
  ]
  const src = dir + '/numeric.lyr'
  const types = cases.map(([kind]) => kind)
  writeFileSync(src, `let env.core.num.(${types.join(', ')})
let env.core.(array.(slice), effect.(fail), failure.(bounds))
` + types.map(t => `
let {pub} read_${t} : slice ${t} -> ${t} / fail bounds := | xs -> xs[0]
`).join(''))
  const app = await library('numeric', src, '--host-buffer', '8')
  const { withSlice } = await import(pathToFileURL(dir + '/numeric.js'))
  for (const [kind, Type, value] of cases) {
    const read = app['read_' + kind]
    const input = new Type([value])
    const expected = { ok: true, value }
    assert.deepEqual(read(input), expected)
    withSlice(app, kind, 1, xs => {
      xs.copyFrom(input)
      assert.equal(xs.get(0), value)
      assert.deepEqual(read(xs), expected)
      xs.set(0, value)
      assert.deepEqual(read(xs), expected)
    })
    withSlice(app, kind, 0, xs => {
      assert.deepEqual(read(xs), { ok: false, error: { type: 'bounds' } })
    })
  }
})

test('success and each active failure recover source fields', async () => {
  const api = await library('fields', fixtures + 'fields.lyr', '--abi')
  assert.equal(existsSync(dir + '/fields.abi.json'), true)
  assert.deepEqual(api.pure(1.25), [1.25, 7])
  assert.deepEqual(api.sample(new Float64Array([1.25])), { ok: true, value: [1.25, 7] })
  assert.deepEqual(api.sample([]), { ok: false, error: { type: 'bounds' } })
  assert.deepEqual(api.choice([1.25], 0), { ok: true, value: [1.25, 11, 3.5] })
  assert.deepEqual(api.choice([], 9), { ok: false, error: { type: 'u32', value: 42 } })
  const cell = { mark: 4, price: 55.5, id: 0xffffffff }
  assert.deepEqual(api.read([cell, cell], 1), { ok: true, value: cell })
  assert.throws(() => api.read([{ ...cell, mark: 256 }], 0), RangeError)
})

test('the loader checks both code and source layout before instantiation', async () => {
  const src = dir + '/order.lyr'
  const variants = [
    ['left', 'f64, u32', 'xs[0], 7', [1.25, 7]],
    ['right', 'u32, f64', '7, xs[0]', [7, 1.25]],
    ['other', 'f64, u32', 'xs[0], 8', [1.25, 8]],
  ]
  for (const [name, pair, body, value] of variants) {
    writeFileSync(src, `let env.core.(num.(f64, u32), array.(slice))
let env.core.(effect.(fail), failure.(bounds))

let {pub} sample : slice f64 -> (${pair}) / fail bounds :=
  | xs -> (${body})
`)
    const app = await library(name, src, '--abi')
    assert.deepEqual(app.sample([1.25]), { ok: true, value })
  }
  const stem = dir + '/left'
  const { instantiate } = await import(pathToFileURL(stem + '.js'))
  for (const name of ['right', 'other']) {
    const wasm = readFileSync(dir + '/' + name + '.wasm')
    await assert.rejects(instantiate({ wasm }), /build/i)
  }
  const bytes = readFileSync(stem + '.wasm')
  const sections = WebAssembly.Module.customSections(new WebAssembly.Module(bytes),
    'lyren.build')
  assert.equal(sections.length, 1)
  const { buildId } = JSON.parse(readFileSync(stem + '.abi.json'))
  assert.match(buildId, /^[a-f0-9]{16}$/)
  assert.equal(Buffer.from(sections[0]).toString(), buildId)
  assert.ok(readFileSync(stem + '.d.ts', 'utf8').includes(buildId))
  const empty = Uint8Array.of(0, 97, 115, 109, 1, 0, 0, 0)
  await assert.rejects(instantiate({ wasm: empty }), /build/i)
  const section = Buffer.from('\x00\x1c\x0blyren.build' + buildId)
  const duplicate = Buffer.concat([bytes, section])
  await assert.rejects(instantiate({ wasm: duplicate }), /build/i)
})

test('a large field map does not crowd out code or declarations', async () => {
  const src = dir + '/many.lyr'
  const labels = Array.from({ length: 16 },
    (_, i) => 'field_' + String(i).padStart(60, '0'))
  const record = labels.map(name => name + ' : u32').join(', ')
  const functions = Array.from({ length: 80 }, (_, i) =>
    'let {pub} thing_' + i + ' : point -> point := | x -> x')
  writeFileSync(src, 'let env.core.num.(u32)\n\nlet {pub} point := (' + record +
    ')\n\n' + functions.join('\n\n') + '\n')
  const plain = build('many_plain', src)
  assert.equal(plain.status, 0, plain.stderr)
  const app = await library('many', src, '--abi')
  const raw = readFileSync(dir + '/many_plain.wasm')
  assert.deepEqual(raw, readFileSync(dir + '/many.wasm'))
  assert.match(readFileSync(dir + '/many.d.ts', 'utf8'), /thing_79/)
  const value = Object.fromEntries(labels.map((key, i) => [key, i]))
  assert.deepEqual(app.thing_79(value), value)
})

test('aligned slices, named failures and a log callback', async () => {
  const src = dir + '/extra.lyr'
  writeFileSync(src, `let env.core.(num.(u8, f64), array.(slice))
let env.core.(effect.(fail, log), failure.(bounds))

let {pub} sample : slice u8 -> slice f64 -> (u8, f64) / fail bounds :=
  | xs ys -> (xs[0], ys[0])

let {pub} problem := (code : u8, n : f64)

let {pub} reject : problem -> u8 / fail problem :=
  | p -> fail p

let {pub} record := | () -> log "start"
`)
  const built = build('extra', src, '--host-buffer', '17', '--js')
  assert.equal(built.status, 0, built.stderr)
  const { instantiate, withSlice } = await import(pathToFileURL(dir + '/extra.js'))
  const wasm = readFileSync(dir + '/extra.wasm')
  await assert.rejects(instantiate({ wasm }), error =>
    error instanceof TypeError && /write option/.test(error.message))
  const bytes = []
  function write(byte) {
    assert.equal(this, undefined)
    bytes.push(byte)
  }
  const api = await instantiate({ wasm, write })
  api.record()
  assert.equal(Buffer.from(bytes).toString(), 'start\n')
  assert.deepEqual(api.sample([7], [0.25]), { ok: true, value: [7, 0.25] })
  assert.throws(() => api.sample(new Uint8Array(9), [0.25]), RangeError)
  assert.deepEqual(api.sample(new Uint8Array(17), []),
    { ok: false, error: { type: 'bounds' } })
  withSlice(api, 'u8', 1, function (xs) {
    assert.equal(this, undefined)
    xs.set(0, 9)
    withSlice(api, 'f64', 1, ys => {
      ys.set(0, 0.5)
      assert.deepEqual(api.sample(xs, ys), { ok: true, value: [9, 0.5] })
      assert.deepEqual(api.sample([6], ys), { ok: true, value: [6, 0.5] })
      assert.throws(() => api.sample({ length: 1, get 0() { return xs.get(0) } }, ys),
        /active/)
      assert.throws(() => api.sample([1, 2], ys), RangeError)
      assert.equal(xs.get(0), 9)
    })
    assert.deepEqual(api.sample(xs, [1.5]), { ok: true, value: [9, 1.5] })
  })
  const value = { code: 255, n: 1.25 }
  assert.deepEqual(api.reject(value), { ok: false, error: { type: 'problem', value } })
})

test('JS and TypeScript agree on records, bigint, unit and failures', async () => {
  const src = dir + '/echo.lyr'
  writeFileSync(src, `let env.core.(num.(u64, i8), bool.(bool))

let {pub} point := (visible : bool, xy : (u64, i8))

let {pub} echo : point -> point :=
  | p -> p

let {pub} empty : () -> () :=
  | () -> ()
`)
  const api = await library('echo', src)
  const p = { visible: true, xy: [0xffffffffffffffffn, -12] }
  assert.deepEqual(api.echo(p), p)
  assert.equal(api.empty(), undefined)
  assert.throws(() => api.echo({ ...p, visible: 1 }), TypeError)
  assert.throws(() => api.echo({ ...p, xy: [1, -12] }), TypeError)
  assert.throws(() => api.echo({ ...p, xy: [1n, -129] }), RangeError)
  await library('typed', fixtures + 'fields.lyr')
  await library('loans', fixtures + 'lent.lyr')
  const host = dir + '/host.mts'
  writeFileSync(host, `import { instantiate } from './echo.js'
import { instantiate as fields, withSlice, type Slice } from './typed.js'
import { instantiate as loans, withSlice as reserve, type Loan } from './loans.js'

const api = await instantiate()
const p = api.echo({ visible: true, xy: [5n, -1] })
const x: bigint = p.xy[0]
api.empty()
// @ts-expect-error A u64 input requires bigint.
api.echo({ visible: false, xy: [5, 1] })
// @ts-expect-error Applications do not see the guest heap.
api.memory
const core = await fields({ wasm: new Uint8Array() })
class Recorder {
  bytes: number[] = []
  write(this: Recorder, byte: number) { this.bytes.push(byte) }
  read(this: Recorder, xs: Slice<'f64'>) { return this.bytes.length + xs.length }
}
const recorder = new Recorder()
// @ts-expect-error Wasm calls write without a receiver.
fields({ write: recorder.write })
// @ts-expect-error withSlice calls the callback without a receiver.
withSlice(core, 'f64', 1, recorder.read)
fields({ write: recorder.write.bind(recorder) })
const count: number = withSlice(core, 'f64', 1, recorder.read.bind(recorder))
// @ts-expect-error The callback must finish before suspension.
withSlice(core, 'f64', 1, async xs => xs.get(0))
const price: number = withSlice(core, 'f64', 1, xs => {
  xs.set(0, 5.5)
  xs.copyFrom(new Float64Array([7]))
  core.sample(xs)
  // @ts-expect-error No view of the whole memory.
  xs.buffer
  return xs.get(0)
})
withSlice(core, 'u64', 1, xs => {
  xs.set(0, 1n)
  // @ts-expect-error Different element type.
  core.sample(xs)
  // @ts-expect-error This slice takes bigint values.
  xs.set(0, 1)
})
withSlice(core, 'u32', 1, xs => {
  // @ts-expect-error Both use numbers, but their element layouts differ.
  core.sample(xs)
})
const result = core.choice(new Float64Array([2]), 0)
if (result.ok) {
  const tuple: [number, number, number] = result.value
} else if (result.error.type === 'u32') {
  const code: number = result.error.value
} else {
  const bounds: 'bounds' = result.error.type
}
// @ts-expect-error No result payload before narrowing.
result.value
// @ts-expect-error A slice is one argument.
core.sample(0, 1)
const lent = await loans()
reserve(lent, 'u32', 2, xs => {
  const loan: Loan<'u32'> = lent.same(xs)
  const words: number = lent.count(loan) + lent.same(loan).get(0)
  // @ts-expect-error A loan is read-only.
  loan.set(0, 1)
  // @ts-expect-error The copy of an array cannot hold the result.
  lent.same([1])
  loan.release()
  const answer = lent.swapped([1, 2], xs)
  if (answer.ok) answer.value.set(0, 1)
  // @ts-expect-error The result needs a place.
  lent.swapped([1, 2])
  // @ts-expect-error A loan takes no result.
  lent.swapped([1, 2], loan)
  // @ts-expect-error Different element type.
  lent.halves(xs)
})
`)
  const types = readFileSync(dir + '/typed.d.ts', 'utf8')
  assert.doesNotMatch(types, /CoreExports|tagColumn|host_buffer/)
  execFileSync('tsc', ['--strict', '--noEmit', '--module', 'nodenext',
    '--target', 'es2022', host], { stdio: 'inherit' })
})

test('a vec in an arena grows past the old 256 KiB request heap', async () => {
  const api = await library('arena', fixtures + 'arena.lyr')
  const oom = { ok: false, error: { type: 'oom' } }
  for (const n of [65536, 200000, 4000000]) {
    assert.deepEqual(api.grow_large(n), { ok: true, value: n })
  }
  assert.deepEqual(api.grow_large(20000000), oom)
  assert.deepEqual(api.grow_small(32), { ok: true, value: 32 })
  assert.deepEqual(api.grow_small(33), oom)
  const module = new WebAssembly.Module(readFileSync(dir + '/arena.wasm'))
  const { exports } = new WebAssembly.Instance(module, {})
  assert.ok(exports.memory.buffer.byteLength < 2.5 * 1024 * 1024)
})

test('a slice stays in place while a call makes the memory larger', async () => {
  const src = fixtures + 'growing.lyr'
  const app = await library('growing', src)
  const { withSlice } = await import(pathToFileURL(dir + '/growing.js'))
  const before = app.sum_of(10).value
  withSlice(app, 'u32', 3, xs => {
    xs.copyFrom([40, 50, 60])
    const [small, large] = [app.sum_of(0).value, app.sum_of(3_000_000).value]
    assert.equal(app.first(xs, 0).value, small + 40)
    assert.equal(app.first(xs, 3_000_000).value, (large + 40) % 2 ** 32)
    xs.set(0, xs.get(1) + xs.get(2))
    assert.equal(app.first(xs, 6_000_000).ok, true)
    assert.equal(xs.get(0), 110)
  })
  assert.equal(app.first(new Uint32Array([7]), 0).value, app.sum_of(0).value + 7)
  assert.equal(app.sum_of(10).value, before)
})

// The heap grows by an import that the module holds for itself.
test('a function named grow stands apart from the import for more pages', async () => {
  const src = dir + '/named_grow.lyr'
  writeFileSync(src, `let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc, box),
  num.(u32),
)

let {pub} grow : u32 -> u32 / alloc, fail oom :=
  | n -> opened (box n)

let opened : box u32 -> u32 :=
  | (box n) -> n
`)
  const app = await library('named_grow', src)
  assert.deepEqual(app.grow(42), { ok: true, value: 42 })
})

const expired = /^TypeError: Slice has expired$/
const lentOut = /^Error: Slice is still on loan$/

test('a loan holds the storage of its slices until the release', async () => {
  const app = await library('lent', fixtures + 'lent.lyr')
  const { instantiate, withSlice } = await import(pathToFileURL(dir + '/lent.js'))
  const other = await instantiate({ wasm: readFileSync(dir + '/lent.wasm') })
  let outer, inner
  withSlice(app, 'u32', 3, xs => {
    xs.copyFrom([10, 20, 30])
    const first = app.same(xs)
    assert.deepEqual([first.length, first.get(2), app.count(first)], [3, 30, 3])
    assert.equal(first.set, undefined)
    assert.throws(() => xs.set(0, 1), lentOut)
    assert.throws(() => xs.copyFrom([1]), lentOut)
    // A loan of a loan is one of the slice, and the order of their ends is free.
    const second = app.same(first)
    first.release()
    assert.throws(() => first.get(0), expired)
    assert.throws(() => first.release(), expired)
    assert.throws(() => xs.set(0, 1), lentOut)
    assert.equal(second.get(0), 10)
    second.release()
    xs.set(0, 1)
    assert.equal(app.checked(xs).value.get(0), 1)
    assert.throws(() => xs.set(0, 2), lentOut)
    // The copy of an array ends with the call.
    assert.throws(() => app.same([1]), /^TypeError: Expected a slice of withSlice$/)
    assert.throws(() => other.same(xs), /another instance/)
    outer = app.same(xs)
  })
  assert.throws(() => outer.get(0), expired)

  withSlice(app, 'u32', 1, xs => {
    withSlice(app, 'u32', 2, ys => {
      inner = app.pick(xs, ys, 0)
      assert.equal(inner.length, 1)
      // The declaration does not say which one the call chose.
      assert.throws(() => xs.set(0, 1), lentOut)
      assert.throws(() => ys.set(0, 1), lentOut)
    })
    assert.throws(() => inner.length, expired)
    xs.set(0, 1)
    withSlice(app, 'u32', 0, none => {
      assert.deepEqual(app.checked(none), { ok: false, error: { type: 'bounds' } })
      none.copyFrom([])
      assert.equal(app.same(none).length, 0)
    })
  })

  withSlice(app, 'u8', 2, read => withSlice(app, 'u8', 2, xs => {
    assert.equal(app.beside([1.5], read, xs).length, 2)
    read.set(0, 1)
    assert.throws(() => xs.set(0, 1), lentOut)
  }))
})

test('a loan lies within one slice of its call', async () => {
  await library('ranges', fixtures + 'lent.lyr')
  const { instantiate, withSlice } = await import(pathToFileURL(dir + '/ranges.js'))
  const { instantiate: original } = WebAssembly
  let answer
  WebAssembly.instantiate = async (...args) => {
    const { exports } = await original(...args)
    return { exports: { ...exports, pick: (...words) => answer(words) } }
  }
  let app
  try {
    app = await instantiate({ wasm: readFileSync(dir + '/ranges.wasm') })
  } finally {
    WebAssembly.instantiate = original
  }
  withSlice(app, 'u32', 3, xs => withSlice(app, 'u32', 2, ys => {
    xs.copyFrom([10, 20, 30])
    ys.copyFrom([40, 50])
    const pick = give => {
      answer = give
      return app.pick(xs, ys, 0)
    }
    const range = loan => Array.from({ length: loan.length }, (_, i) => loan.get(i))
    assert.deepEqual(range(pick(([a]) => [a + 4, 2])), [20, 30])
    assert.deepEqual(range(pick(([, , b]) => [b, 1])), [40])
    assert.equal(pick(([, , b]) => [b + 8, 0]).length, 0)
    for (const give of [
      ([a]) => [a - 4, 1],
      ([a]) => [a + 1, 1],
      // The two slices are neighbors, but no range is part of both.
      ([a]) => [a + 8, 2],
      ([, , b]) => [b, 3],
      ([, , b]) => [b + 12, 0],
      ([a]) => [a, -1],
    ]) {
      assert.throws(() => pick(give), /^Error: The result lies outside the slices/)
    }
  }))
})

test('the caller places an array result apart from the inputs', async () => {
  const app = await library('placed', fixtures + 'lent.lyr', '--host-buffer', '24')
  const { withSlice } = await import(pathToFileURL(dir + '/placed.js'))
  withSlice(app, 'u32', 2, xs => withSlice(app, 'u32', 2, to => {
    xs.copyFrom([1, 2])
    const answer = app.swapped(xs, to)
    assert.deepEqual([answer.value === to, to.get(0), to.get(1)], [true, 2, 1])
    app.swapped(new Uint32Array([7, 8]), to)
    assert.deepEqual([to.get(0), to.get(1)], [8, 7])
    assert.deepEqual(app.swapped([7], to), { ok: false, error: { type: 'bounds' } })
    assert.throws(() => app.swapped(xs, xs),
      /^RangeError: Result storage overlaps an input$/)
    assert.deepEqual([xs.get(0), xs.get(1)], [1, 2])
    assert.throws(() => app.swapped(xs), /arity/)
    assert.throws(() => app.swapped(xs, [0, 0]), /^TypeError: Expected a slice/)
    withSlice(app, 'u32', 1, short =>
      assert.throws(() => app.swapped(xs, short), /^RangeError: .* length 2$/))
    const loan = app.same(to)
    assert.throws(() => app.swapped(xs, to), lentOut)
    assert.throws(() => app.swapped(xs, loan), /^TypeError: A loan takes no result$/)
  }))
  withSlice(app, 'f64', 3, to => {
    assert.equal(app.halves(to), to)
    assert.deepEqual([to.get(0), to.get(1), to.get(2)], [0.5, 1.5, 2.5])
  })
})

test('a view that lost its bytes is not an empty slice', async () => {
  const app = await library('views', fixtures + 'step.lyr')
  const { withSlice } = await import(pathToFileURL(dir + '/views.js'))
  const lost = /^TypeError: The view has lost its bytes$/
  const memory = new WebAssembly.Memory({ initial: 1 })
  const grown = new Uint32Array(memory.buffer, 0, 3)
  const bytes = new Uint8Array(memory.buffer, 0, 3)
  const moved = new Uint32Array([1, 2, 3])
  const room = new ArrayBuffer(12, { maxByteLength: 12 })
  const shrunk = new Uint32Array(room, 4, 2)
  const views = [grown, bytes, moved, shrunk]
  for (const view of views) assert.ok(app.count(view) > 0)
  memory.grow(1)
  structuredClone(moved, { transfer: [moved.buffer] })
  room.resize(4)
  withSlice(app, 'u32', 3, xs => {
    for (const view of views) {
      assert.throws(() => app.count(view), lost)
      assert.throws(() => xs.copyFrom(view), lost)
    }
    assert.equal(app.count(new Uint32Array()), 0)
    xs.copyFrom(new Uint32Array())
  })
})

test('unsupported shapes and collisions preserve previous outputs', () => {
  const src = fixtures + 'step.lyr'
  const stem = dir + '/old'
  for (const ext of ['.wasm', '.js', '.d.ts']) writeFileSync(stem + ext, 'old')
  for (const flags of [['--types', '--js'], ['--js', '--types'], ['--js', '--js']]) {
    assert.equal(build('old', src, ...flags).status, 1)
  }
  const unsupported = build('old', fixtures + 'calls.lyr', '--js')
  assert.equal(unsupported.status, 2, unsupported.stderr)
  assert.match(unsupported.stderr, /N38/)
  const raw = dir + '/raw.lyr'
  const declarations = [
    'then : u32 -> u32 := | _ -> 42',
    'nested : ref (ref u32) -> u32 := | _ -> 42',
    'edit : mut (slice u32) -> u32 := | _ -> 42',
    'same : slice u32 -> slice u32 := | values -> values',
    'greet : u32 -> str := | _ -> "hi"',
    'pair : array u32 2 -> u32 := | _ -> 42',
    'chars : slice char -> u32 := | _ -> 42',
    'index : fin 4 -> u32 := | _ -> 42',
    'made : u32 -> array (fin 4) 1 := | _ -> [3]',
    'both : u32 -> (array u32 1, u32) := | n -> ([n], n)',
    'flags : ref {r} (slice bool) -> ref {r} (slice bool) := | xs -> xs',
  ]
  for (const declaration of declarations) {
    writeFileSync(raw, `let env.core.num.(fin, u32)
let env.core.(mem.(mut, ref), array.(slice, array), bool.(bool))
let env.core.text.(char, str)

let {pub} ${declaration}
`)
    const plain = build('raw', raw)
    assert.equal(plain.status, 0, plain.stderr)
    const js = build('old', raw, '--js')
    assert.equal(js.status, 2, declaration)
    assert.match(js.stderr, /N38/)
  }
  for (const ext of ['.wasm', '.js', '.d.ts']) {
    assert.equal(readFileSync(stem + ext, 'utf8'), 'old')
  }
  writeFileSync(stem + '.js', readFileSync(src))
  assert.equal(build('old', src, '--js').status, 1)
  assert.deepEqual(readFileSync(stem + '.js'), readFileSync(src))
  assert.equal(readFileSync(stem + '.wasm', 'utf8'), 'old')
})
