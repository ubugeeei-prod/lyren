// Run after building the site with node site/tests/symbols.mjs.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const path = new URL('../public/playground/wasm/symbols.wasm', import.meta.url)
const bytes = readFileSync(path)
const symbols = new WebAssembly.Module(bytes)

function index(source) {
  const input = new TextEncoder().encode(source)
  const rows = []
  let cursor = 0
  const read = () => cursor < input.length ? input[cursor++] : -1
  const write = byte => {
    assert.ok(rows.length < 262144, 'Index exceeds the worker output budget')
    rows.push(byte)
  }
  new WebAssembly.Instance(symbols, { env: { read, write } }).exports.run()
  const lines = Buffer.from(rows).toString().split('\n').filter(Boolean)
  return lines.map(line => {
    const fields = line.split('\t')
    assert.equal(fields.length, 5)
    const [start, end, definition, kind, type] = fields
    const name = source.slice(+start, +end)
    assert.match(name, /^[a-z_][a-z_0-9]*$/)
    if (+definition >= 0) {
      assert.equal(source.slice(+definition, +definition + name.length), name)
    }
    return { start: +start, definition: +definition, name, kind, type }
  })
}

// UTF-16 editor positions must survive a supplementary character and CRLF.
// Initializers are outside the new binding, even in incomplete source.
const sample = [
  '// 𠮷 let y := 21',
  'let first :=',
  '  | (x : u32) -> (',
  '    let y := second x;',
  '    let s := "y is not in scope in a string";',
  '    y',
  '  )',
  '',
  'let second :=',
  '  | (x : u32) -> x < 20',
].join('\r\n')

const results = index(sample)
const names = name => results.filter(r => r.name === name)
assert.equal(names('first')[0].start, sample.indexOf('first'))
assert.equal(names('first')[0].type, 'u32 -> bool')
assert.equal(names('s')[0].type, 'bytes')
assert.equal(names('second')[0].definition, sample.lastIndexOf('second'))
assert.deepEqual(names('y').map(r => r.type), ['bool', 'bool'])
assert.equal(names('y')[1].definition, names('y')[0].start)
const xs = names('x')
assert.deepEqual(xs.map(t => t.definition), [xs[0].start, xs[0].start,
  xs[2].start, xs[2].start])

const tuples = index(`
let pair : u32 -> (u32, bool) := | x -> (x, true)
let duplicate := | (n : u32) : (u32, bool) -> pair n
let main := | () -> (let (number, valid) := duplicate 3; write number)
`)
assert.equal(tuples.find(t => t.name === 'duplicate').type, 'u32 -> (u32, bool)')
assert.equal(tuples.find(t => t.name === 'number').type, 'u32')
assert.equal(tuples.find(t => t.name === 'valid').type, 'bool')

const failure = index('let f := | () -> (let a := a; a)')
assert.equal(failure.find(r => r.kind === 'unknown').name, 'a')
assert.equal(failure.at(-1).definition, failure[1].start)
assert.deepEqual(index('// no names'), [])
assert.equal(index('let f := | (x : u32) -> (x').at(-1).type, 'u32')
assert.equal(index('x '.repeat(4096)).length, 4096)
assert.throws(() => index('x '.repeat(4097)), WebAssembly.RuntimeError)

const examples = [
  'uppercase', 'count', 'frames', 'clauses', 'identifiers', 'postfix',
  'tree', 'example', 'unknown',
]
for (const id of examples) {
  const url = new URL('../public/playground/examples/' + id + '.lyr', import.meta.url)
  const rows = index(readFileSync(url, 'utf8'))
  assert.ok(rows.some(r => r.name === 'main' && r.kind === 'function'), id)
  const missing = rows.filter(r => r.kind === 'unknown').map(r => r.name)
  assert.deepEqual(missing, id === 'unknown' ? ['total'] : [], id)
  function type(name) {
    return rows.find(r => r.name === name && r.start === r.definition)?.type
  }
  if (id === 'frames') {
    assert.equal(type('length_at'), 'bytes -> u32 -> u32 -> u32 -> u32 -> frame')
    assert.equal(type('offset'), 'u32')
    assert.equal(type('reason'), 'bytes')
    assert.equal(type('emit'), 'bytes -> u32 | u32 -> u32')
  }
  if (id === 'identifiers') {
    assert.equal(type('author'), 'user_id')
    assert.equal(type('n'), 'u32')
  }
  if (id === 'tree') assert.equal(type('root'), 'tree')
}

console.log('S0 symbols: scopes, inference, UTF-16, recovery, limits, examples passed')
