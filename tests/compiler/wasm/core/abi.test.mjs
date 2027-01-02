import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { after, test } from 'node:test'
import { resolve } from 'node:path'

const dir = mkdtempSync('.work/core-abi-')
after(() => rmSync(dir, { recursive: true, force: true }))
const lyr = resolve(process.env.LYREN || readFileSync('.work/boot-path', 'utf8').trim())
const fields = 'tests/compiler/wasm/core/fields.lyr'
const build = (stem, src, ...flags) => spawnSync(lyr,
  ['build', '--dialect', 'full', '--wasm-core', ...flags, src, '--out', stem + '.wasm'],
  { encoding: 'utf8' })

function library(name, src, ...flags) {
  const stem = dir + '/' + name
  const result = build(stem, src, ...flags)
  assert.equal(result.status, 0, result.stderr)
  const module = new WebAssembly.Module(readFileSync(stem + '.wasm'))
  const abi = JSON.parse(readFileSync(stem + '.abi.json', 'utf8'))
  assert.equal(abi.version, 1)
  assert.equal(abi.scope, 'same-build')
  return { exports: new WebAssembly.Instance(module).exports, map: abi.exports }
}

// Read the active payload in source order, without sorting by the Wasm types.
function unpack(fn, words) {
  let payload = fn.ok
  if (fn.tagColumn !== undefined) {
    const tag = words[fn.tagColumn]
    if (tag !== fn.okTag) payload = fn.errors.find(e => e.tag === tag).value
  }
  const columns = payload.fields?.flatMap(field => field.columns) ?? payload.columns
  return [payload.type, ...columns.map(i => words[i])]
}

test('the map reconstructs pure and fallible tuples and both failure rows', () => {
  const { exports: e, map } = library('fields', fields, '--abi')
  assert.equal(existsSync(dir + '/fields.d.ts'), false)
  assert.deepEqual(Object.keys(map), ['pure', 'sample', 'read', 'choice'])
  const [base] = e.host_buffer()
  new Float64Array(e.memory.buffer, base, 1)[0] = 1.25
  assert.deepEqual(map.sample.params, ['i32', 'i32'])
  assert.deepEqual(map.sample.results, ['i32', 'i32', 'f64'])
  assert.deepEqual(map.sample.inputs[0], {
    type: 'slice', columns: [0, 1], units: ['bytes', 'elements'],
    stride: 8, alignment: 8, element: { type: 'f64' },
  })
  assert.equal(map.pure.tagColumn, undefined)
  assert.equal(map.pure.okTag, undefined)
  assert.equal(map.sample.tagColumn, 0)
  const sample = e.sample(base, 1)
  assert.equal(map.sample.okTag, sample[map.sample.tagColumn])
  assert.deepEqual(e.pure(1.25), [1.25, 7])
  assert.deepEqual(sample, [0, 7, 1.25])
  assert.deepEqual(unpack(map.pure, e.pure(1.25)), ['tuple', 1.25, 7])
  assert.deepEqual(unpack(map.sample, sample), ['tuple', 1.25, 7])
  assert.deepEqual(unpack(map.sample, e.sample(base, 0)), ['bounds'])
  assert.deepEqual(unpack(map.choice, e.choice(base, 1, 0)), ['tuple', 1.25, 11, 3.5])
  assert.deepEqual(unpack(map.choice, e.choice(base, 1, 2)), ['bounds'])
  assert.deepEqual(unpack(map.choice, e.choice(base, 1, 9)), ['u32', 42])
})

test('the map keeps original names and columns when calls reclaim storage', () => {
  const src = 'tests/compiler/wasm/core/calls.lyr'
  const { exports: e, map } = library('calls', src, '--abi')
  assert.deepEqual(Object.keys(map), Object.keys(e).filter(
    name => name !== 'memory' && name !== 'host_buffer'))
  assert.deepEqual(unpack(map.fn_0, e.fn_0(123)), ['tuple', 1.25, 9])
  assert.deepEqual(unpack(map.stop, e.stop(123)), ['oom'])
})

test('rebuilding the same export can change field order under one map version', () => {
  const src = dir + '/order.lyr'
  for (const [types, values, expected] of [
    ['f64, u32', 'xs[0], 7', [1.25, 7]],
    ['u32, f64', '7, xs[0]', [7, 1.25]],
  ]) {
    writeFileSync(src, `let env.core.(num.(f64, u32), array.(slice), effect.(fail), failure.(bounds))

let {pub} sample : slice f64 -> (${types}) / fail bounds :=
  | xs -> (${values})
`)
    const { exports: e, map } = library('order', src, '--abi')
    const [base] = e.host_buffer()
    new Float64Array(e.memory.buffer, base, 1)[0] = 1.25
    assert.deepEqual(unpack(map.sample, e.sample(base, 1)), ['tuple', ...expected])
  }
})

test('the map locates the second padded record and its result columns', () => {
  const flags = ['--host-buffer', '48', '--types']
  const { exports: e, map } = library('cells', fields, ...flags, '--abi')
  const plain = build(dir + '/plain', fields, ...flags)
  assert.equal(plain.status, 0, plain.stderr)
  assert.equal(existsSync(dir + '/plain.abi.json'), false)
  for (const ext of ['.wasm', '.d.ts']) {
    assert.deepEqual(readFileSync(dir + '/cells' + ext), readFileSync(dir + '/plain' + ext))
  }
  const [base, size] = e.host_buffer()
  const [slice, index] = map.read.inputs
  assert.equal(slice.stride, 24)
  assert.equal(slice.alignment, 8)
  assert.equal(slice.element.declaration, 'cell')
  assert.deepEqual(index.columns, [2])
  const cell = new DataView(e.memory.buffer, base + slice.stride, slice.stride)
  const [mark, price, id] = slice.element.fields
  assert.deepEqual(slice.element.fields.map(x => [x.name, x.type, x.offset]),
    [['mark', 'u8', 0], ['price', 'f64', 8], ['id', 'u32', 16]])
  cell.setUint8(mark.offset, 4)
  cell.setFloat64(price.offset, 55.5, true)
  cell.setUint32(id.offset, 24, true)
  assert.deepEqual(map.read.ok.fields.map(x => x.name), ['mark', 'price', 'id'])
  assert.deepEqual(unpack(map.read, e.read(base, size / slice.stride, 1)),
    ['record', 4, 55.5, 24])
})

test('imported memory changes the build ID but preserves layouts after growth', () => {
  const stem = dir + '/host'
  const flags = ['--types', '--host-buffer', '8']
  library('fixed', fields, ...flags, '--abi')
  const result = build(stem, fields, '--abi', '--import-memory', ...flags)
  assert.equal(result.status, 0, result.stderr)
  const { buildId, ...host } = JSON.parse(readFileSync(stem + '.abi.json'))
  const { buildId: fixedId, ...fixed } = JSON.parse(readFileSync(dir + '/fixed.abi.json'))
  assert.notEqual(buildId, fixedId)
  assert.deepEqual(host, fixed)
  const types = readFileSync(stem + '.d.ts', 'utf8')
  assert.ok(types.includes(buildId))
  assert.equal(types.replace(buildId, fixedId), readFileSync(dir + '/fixed.d.ts', 'utf8'))
  const module = new WebAssembly.Module(readFileSync(stem + '.wasm'))
  const { exports: map } = host
  const [id] = WebAssembly.Module.customSections(module, 'lyren.build')
  assert.equal(Buffer.from(id).toString(), buildId)
  const [layout] = WebAssembly.Module.customSections(module, 'lyren.memory')
  const initial = new DataView(layout).getUint32(0, true)
  const memory = new WebAssembly.Memory({ initial })
  const { exports: e } = new WebAssembly.Instance(module, { env: { memory } })
  const [base] = e.host_buffer()
  for (const value of [1.25, 2.5]) {
    new DataView(memory.buffer).setFloat64(base, value, true)
    assert.deepEqual(unpack(map.sample, e.sample(base, 1)), ['tuple', value, 7])
    if (value === 1.25) memory.grow(1)
  }
})

test('invalid requests and source collisions leave all outputs intact', () => {
  const stem = dir + '/old'
  writeFileSync(stem + '.wasm', 'old')
  writeFileSync(stem + '.d.ts', 'old')
  writeFileSync(stem + '.abi.json', readFileSync(fields))
  const twice = build(stem, fields, '--abi', '--types', '--abi')
  assert.equal(twice.status, 1)
  assert.match(twice.stderr, /--abi only once/)
  const refused = build(stem, fields, '--abi', '--types')
  assert.equal(refused.status, 1)
  assert.match(refused.stderr, /source file/)
  assert.equal(readFileSync(stem + '.wasm', 'utf8'), 'old')
  assert.equal(readFileSync(stem + '.d.ts', 'utf8'), 'old')
  assert.deepEqual(readFileSync(stem + '.abi.json'), readFileSync(fields))
})

test('packed slices use bit positions and keep their loan kind', () => {
  const src = dir + '/packed.lyr'
  writeFileSync(src, `let env.core.(array.(slice), mem.(ref, mut), effect.(fail), failure.(bounds))

let {pub} color := (red : u5, green : u6, blue : u5)

let {pub} wire := layout packed color

let {pub} pixel : ref (slice wire) -> wire / fail bounds :=
  | xs -> xs[0]

let {pub} peek : mut (slice wire) -> wire / fail bounds :=
  | xs -> xs[0]
`)
  const { exports: e, map } = library('packed', src, '--abi', '--host-buffer', '2')
  const [base] = e.host_buffer()
  const [slice] = map.pixel.inputs
  assert.equal(slice.loan, 'ref')
  assert.equal(map.peek.inputs[0].loan, 'mut')
  assert.equal(slice.stride, 2)
  assert.equal(slice.alignment, 1)
  const colors = [3, 40, 5]
  let bits = 0
  for (const [i, field] of slice.element.fields.entries()) {
    const mask = (1 << field.bitWidth) - 1
    bits |= (colors[i] & mask) << (8 * field.offset + field.bitOffset)
  }
  new DataView(e.memory.buffer).setUint16(base, bits, true)
  assert.deepEqual(unpack(map.pixel, e.pixel(base, 1)), ['record', ...colors])
  assert.deepEqual(unpack(map.peek, e.peek(base, 1)), ['record', ...colors])
})

test('nested offsets are relative and caller storage has its own input', () => {
  const src = dir + '/nested.lyr'
  writeFileSync(src, `let env.core.(array.(slice, array), num.(u32, u8, f64), effect.(fail), failure.(bounds))

let {pub} nested : slice (u32, (u8, f64)) -> (u32, (u8, f64)) / fail bounds :=
  | xs -> xs[0]

let {pub} pair : u32 -> array u32 2 :=
  | x -> [x, x + 1]

let {pub} empty : () -> () :=
  | () -> ()
`)
  const { exports: e, map } = library('nested', src, '--abi')
  const [base] = e.host_buffer()
  const view = new DataView(e.memory.buffer, base)
  const [n, tuple] = map.nested.inputs[0].element.fields
  const [x, y] = tuple.fields
  view.setUint32(n.offset, 123, true)
  view.setUint8(tuple.offset + x.offset, 7)
  view.setFloat64(tuple.offset + y.offset, 55.5, true)
  const result = e.nested(base, 1)
  const [first, second] = map.nested.ok.fields
  assert.equal(result[first.columns[0]], 123)
  assert.deepEqual(second.fields.map(f => result[f.columns[0]]), [7, 55.5])
  assert.deepEqual(map.pair.returnArea, { column: 1, bytes: 8, alignment: 4 })
  assert.deepEqual(map.pair.ok, { type: 'array', columns: [0], count: 2, stride: 4,
    alignment: 4, element: { type: 'u32' } })
  const args = [41]
  args[map.pair.returnArea.column] = base
  assert.equal(e.pair(...args), base)
  assert.equal(view.getUint32(4, true), 42)
  assert.deepEqual(map.empty.params, [])
  assert.deepEqual(map.empty.ok, { type: 'unit', columns: [] })
  assert.equal(e.empty(), undefined)
})

test('a text without room fails with oom and a small one still fits', () => {
  const src = dir + '/texts.lyr'
  writeFileSync(src, `let env.core.(effect.(attempt, fail), failure.(oom), mem.(alloc))
let env.core.(bool.(bool, false, true), num.(i64, u32), result.(err, ok, result))
let env.core.text.(str, string)

let size : string -> u32 :=
  | s -> str.len (string.view s)

let {pub} grow : u32 -> u32 / alloc, fail oom :=
  | n -> frames n 0

let frames : u32 -> u32 -> u32 / alloc, fail oom :=
  | 0 acc -> acc
  | n acc -> frames (n - 1) (acc + size "frame \${n}")

let {pub} flags : u32 -> u32 -> u32 / alloc, fail oom :=
  | 0 acc -> acc
  | n acc -> (
    let b : bool := match n with | 1 -> true | _ -> false;
    flags (n - 1) (acc + size "\${b}")
  )

let {pub} wide : u32 -> u32 -> u32 / alloc, fail oom :=
  | 0 acc -> acc
  | n acc -> (
    let w : i64 := 0 - 12345678901;
    wide (n - 1) (acc + size "\${w}")
  )

let {pub} huge : u32 -> u32 -> u32 / alloc, fail oom :=
  | 0 acc -> acc
  | n acc -> huge (n - 1) (acc + size "\${18446744073709551616}")

let {pub} joined : u32 -> u32 -> u32 / alloc, fail oom :=
  | 0 acc -> acc
  | n acc -> (
    let w := "word";
    joined (n - 1) (acc + size "<\${w}>")
  )

let {pub} caught : u32 -> u32 / alloc :=
  | n -> match with (attempt oom) (frames n 0) with
    | ok v  -> v
    | err _ -> 7
`)
  const { exports: e, map } = library('texts', src, '--abi')
  assert.deepEqual(unpack(map.grow, e.grow(10)), ['u32', 71])
  assert.deepEqual(unpack(map.grow, e.grow(1000)), ['u32', 8893])
  assert.deepEqual(unpack(map.grow, e.grow(1000000)), ['oom'])
  assert.deepEqual(unpack(map.grow, e.grow(10)), ['u32', 71])
  for (const [name, small] of [['flags', 14], ['wide', 36], ['huge', 60], ['joined', 18]]) {
    assert.deepEqual(unpack(map[name], e[name](3, 0)), ['u32', small])
    assert.deepEqual(unpack(map[name], e[name](1000000, 0)), ['oom'])
  }
  assert.equal(e.caught(10), 71)
  assert.equal(e.caught(1000000), 7)
})
