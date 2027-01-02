// Exercise the unit builder with the same library framing as the Playground.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { test } = require('node:test')

const base = process.env.LYREN_PLAYGROUND ??
  path.resolve(__dirname, '../public/playground')

function join(library, source) {
  const input = Buffer.from(library + '\0' + source)
  const output = []
  let i = 0
  const code = fs.readFileSync(path.join(base, 'wasm/unit.wasm'))
  const unit = new WebAssembly.Instance(new WebAssembly.Module(code), {
    env: {
      read: () => i < input.length ? input[i++] : -1,
      write: byte => output.push(byte)
    }
  })
  unit.exports.main()
  return Buffer.from(output).toString()
}

test('package imports keep the last library module in the joined unit', () => {
  const file = (name, text) => 'lyren/std/' + name + '.lyr\n' + text + '\0'
  // Rebuilding each prefix of the list used to fill the record area before
  // the final module was looked up. All the modules fit in one unit.
  const names = Array.from({ length: 112 }, (_, i) => 'item_' + 'a'.repeat(192) + i)
  const parts = names.map((name, i) =>
    file(name, 'let {pub} n' + i + ' := ' + i + '\n'))
  const lines = names.map(name => 'let env.package.' + name + '\n')
  const total = lines.join('') +
    'let env.package.last\n\nlet {pub} value := last.answer\n'
  const source = 'let env.std.total\n\nlet main := | () -> total.value\n'
  const last = 'let {pub} answer := 42\n'
  const library = file('total', total) + parts.join('') + file('last', last)
  const unit = join(library, source)
  for (const name of names) {
    assert.ok(unit.includes('let env.module := env.std.' + name + '\n'))
  }
  assert.ok(unit.includes(last + '\nlet env.module := env.std.last'))
  assert.ok(unit.endsWith(source))
})

test('qualified words retain only the typed declarations used in each module', () => {
  const file = (name, value) => 'lyren/std/' + name + '.lyr\n' +
    'let {pub} left : u32 := ' + value + '\n' +
    'let {pub} right : u32 := ' + (value + 1) + '\n\0'
  const source = 'let env.std.a\nlet env.std.b\n\n' +
    'let main := | () -> a.left + b.right\n'
  const unit = join(file('a', 10) + file('b', 20), source)
  assert.match(unit, /left : u32 := 10\n/)
  assert.match(unit, /right : u32 := 21\n/)
  assert.doesNotMatch(unit, /right : u32 := 11|left : u32 := 20/)
  assert.ok(unit.endsWith(source))
})

test('a marked source keeps byte offsets behind the modules it imports', () => {
  const mark = '\uFEFF'
  const library = 'lyren/std/words.lyr\nlet {pub} used : u32 := 4\n\0'
  for (const eol of ['\n', '\r', '\r\n']) {
    const source = 'let env.std.words' + eol + 'let main := | () -> words.used' + eol
    const unit = join(library, mark + source)
    assert.ok(unit.includes('let env.module := env.std.words\n'))
    const plain = join(library, source)
    assert.equal(unit, plain.slice(0, -source.length) + '   ' + source)
    assert.ok(unit.endsWith('   ' + source))
    assert.equal(join('', mark + source), mark + source)
  }
})

test('only a triple quote outside a whole-line comment protects library text', () => {
  const source = 'let env.std.words\nlet main := | () -> words.used\n'
  const used = 'let {pub} used : u32 := 1\n'
  const unused = 'let {pub} spare : u32 := 2\n'
  const file = line => 'lyren/std/words.lyr\n' + line + used + unused + '\0'
  for (let i = 0; i < 12; i++) {
    const indent = ' '.repeat(i)
    const comment = join(file(indent + '\t// """\r\n'), source)
    assert.ok(comment.includes(used) && !comment.includes(unused))
    const literal = indent + 'let label := """\n  // text\n  """\n'
    const whole = join(file(literal), source)
    assert.ok(whole.includes(literal + used + unused))
    assert.ok(whole.endsWith(source))
  }
})

test('joining a library blanks only its leading byte order mark', () => {
  const mark = '\uFEFF'
  for (const eol of ['\n', '\r', '\r\n']) {
    const source = '// comment' + eol + 'let env.std.words' + eol +
      'let main := | () -> words.used' + eol
    const line = 'let {pub} used : u32 := 4'
    const file = prefix => 'lyren/std/words.lyr\n' + prefix + line + eol + '\0'
    assert.ok(join(file(''), source).startsWith(line))
    assert.ok(join(file(mark), source).startsWith('   ' + line))
    const twice = join(file(mark + mark), source)
    assert.ok(twice.startsWith('   ' + mark + line))
    assert.ok(twice.endsWith(source))
  }
})

test('library lookup keeps the first match with or without space for an index', () => {
  const file = (name, body) => 'lyren/std/' + name + '.lyr\n' + body + '\0'
  const source = 'let env.std.a\nlet main := | () -> a.left\n'
  const first = 'let {pub} left : u32 := 11\n'
  const last = 'let {pub} left : u32 := 12\n'
  const library = file('ab', last) + file('a', first) + file('a', last)
  const expected = join(library, source)
  assert.ok(expected.includes(first) && !expected.includes(last))
  assert.ok(expected.endsWith(source))

  // The records at the end of a full input have to be scanned.
  const room = 3 * 1024 * 1024
  const size = Buffer.byteLength(file('pad', '') + library + '\0' + source)
  for (const free of [0, 3, 4, 11, 12]) {
    const pad = file('pad', 'x'.repeat(room - size - free))
    assert.equal(join(pad + library, source), expected)
  }
  const tooLong = file('pad', 'x'.repeat(room - size + 1))
  assert.throws(() => join(tooLong + library, source), WebAssembly.RuntimeError)
})

test('library word hashes resume after a scalar and stop before an operator', () => {
  const declaration = name => 'let {pub} ' + name + ' : u32 := 4\n'
  for (const name of ['Mix_9', 'a·b', 'abc猫a', 'e\u0301x', 'πX1', 'x١']) {
    const used = declaration(name)
    const spare = declaration(name + 'x')
    const library = 'lyren/std/names.lyr\n' + used + spare + '\0'
    const source = 'let env.std.names\nlet main := | () -> names.' + name + '≤7\n'
    const unit = join(library, source)
    assert.ok(unit.includes(used))
    assert.ok(!unit.includes(spare))
    assert.ok(unit.endsWith(source))
  }
})

test('pruned lines count CRLF once across a word scan boundary', () => {
  const source = 'let env.std.a\nlet main := | () -> a.y\n'
  const kept = 'let {pub} y : u32 := 1\n'
  for (const end of ['\r\n', '\r', '\n']) {
    // Cross the first scan boundary, then put the break in every byte
    // position after a full window of tabs that resemble line endings.
    const tabs = '// head\t' + '\t'.repeat(8)
    const notes = Array.from({ length: 8 }, (_, lane) => tabs + 'a'.repeat(lane))
    for (const note of ['// head', ...notes]) {
      const spare = 'let {pub} x : u32 :=\t0' + end
      const library = 'lyren/std/a.lyr\n' + note + end + spare + kept + '\0'
      assert.equal(join(library, source),
        '\n\n' + kept + '\nlet env.module := env.std.a\n' + source)
    }
  }
})
