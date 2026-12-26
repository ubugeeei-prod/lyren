// Run after building the site. Node provides the WebAssembly engine and a
// local stand-in for the browser's asset fetch and postMessage APIs.
const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { test } = require('node:test')

const base = path.resolve(__dirname, '../public/playground')
const load = file => fs.readFileSync(path.join(base, file))
const example = name => load('examples/' + name + '.lyr').toString()
global.self = {}
global.fetch = async url => new Response(load(url))
require(path.join(base, 'worker.js'))

function ask(action, source, input = '') {
  return new Promise(resolve => {
    self.postMessage = resolve
    self.onmessage({ data: { action, source, input } })
  })
}

// Examples and expected output follow lyren/playground/README.md.
const examples = [
  ['uppercase', 'hello, playground\n', 'HELLO, PLAYGROUND\n'],
  ['count', 'one two\nthree\n', '2 3 14\n'],
  ['frames', '5:hello,5:lyren,\n12:cut short,',
    'hello\nlyren\nerror at byte 20: frame past the input\n'],
  ['identifiers', '', 'post 42 by user 7\n'],
  ['postfix', '3 4 + 2 *\n10 2 - 4 /\n7 0 /\n1 +\n2 3\n',
    '14\n2\nerror: division by zero\n' +
    'error: missing operand\nerror: missing operator\n'],
  ['tree', '', 'A'],
  ['example', '', 'A\n'],
  ['clauses', '', 'zero\nsome bytes\n']
]

test('S0 source to B0 to wasm1 and standard output', async () => {
  for (const [name, input, expected] of examples) {
    const reply = await ask('run', example(name), input)
    assert.ok(reply.ok, name + ': ' + reply.error)
    assert.ok(WebAssembly.validate(reply.wasm))
    assert.equal(Buffer.from(reply.b0).toString('ascii', 0, 3), 'LB0')
    assert.equal(reply.output, expected)
    assert.equal(reply.written, Buffer.byteLength(expected))
  }
  assert.equal((await ask('run', example('uppercase'), 'Ωβabc')).output, 'ΩβABC')
})

test('each runnable lesson passes lint and produces the documented output', async () => {
  for (const name of ['hello', 'functions', 'guards', 'wrappers', 'streams', 'packets']) {
    const source = example(name)
    const input = load('examples/' + name + '.in').toString()
    const expected = fs.readFileSync(path.join(__dirname, '../guide/examples', name + '.out'), 'utf8')
    const lint = await ask('lint', source)
    assert.ok(lint.ok, name + ': ' + lint.error)
    assert.equal(lint.total, 0, name)
    const reply = await ask('run', source, input)
    assert.ok(reply.ok, name + ': ' + reply.error)
    assert.equal(reply.output, expected, name)
  }
})

test('fragments and compilation do not execute the program', async () => {
  const fragment = 'let next :=\n  | (x : u32) -> x + 1\n'
  for (const action of ['check', 'compile']) {
    const reply = await ask(action, fragment)
    assert.ok(reply.ok && reply.fragment)
    assert.equal(reply.wasm, undefined)
  }
  const reject = await ask('run', fragment)
  assert.equal(reject.ok, false)
  assert.equal(reject.diagnostics[0].code, 'E22')
  const result = await ask('compile', example('example'))
  assert.equal(result.output, '')
  assert.ok(result.wasm)
})

test('unknown name and invalid source point at the original UTF-16 text', async () => {
  const source = example('unknown')
  const reply = await ask('run', source)
  assert.equal(reply.ok, false)
  const { code, line, column, start, end } = reply.diagnostics[0]
  assert.deepEqual([code, line, column], ['E19', 7, 25])
  assert.equal(source.slice(start, end), 'total')
  const bad = 'let n := 10\r\n// 🐝\n'
  const result = await ask('check', bad)
  const where = result.diagnostics[0]
  assert.equal(where.code, 'E2')
  assert.equal(bad.slice(where.start, where.end), '🐝')
})

test('the formatter stabilizes and the linter reports a missing blank', async () => {
  const once = await ask('format', example('uppercase'))
  assert.ok(once.ok && once.output.length > 0)
  assert.equal(once.output, (await ask('format', once.output)).output)
  const lint = await ask('lint', 'let x := 2\nlet y := 3\n')
  assert.ok(lint.ok)
  assert.equal(lint.diagnostics[0].code, 'L4')
})

test('worker bounds source, input and output', async () => {
  assert.equal((await ask('run', 'a'.repeat(81920))).ok, false)
  assert.equal((await ask('run', example('count'), 'é'.repeat(32769))).ok, false)
  const endless = [
    'let main :=', '  | (_ : u32) : u32 -> (',
    '    let _ := write 65;', '    main 0', '  )', ''
  ].join('\n')
  const stopped = await ask('run', endless)
  assert.equal(stopped.ok, false)
  assert.equal(stopped.written, 65536)
  assert.match(stopped.error, /limit/)
})

function invoke(name, input) {
  const module = new WebAssembly.Module(load('wasm/' + name + '.wasm'))
  const bytes = []
  let at = 0
  const read = () => at < input.length ? input[at++] : -1
  const write = byte => bytes.push(byte)
  new WebAssembly.Instance(module, { env: { read, write } }).exports.run()
  return Buffer.from(bytes)
}

function listing(mode, address, bytes) {
  const header = Buffer.alloc(5)
  header[0] = mode
  header.writeUInt32LE(address, 1)
  return invoke('listing', Buffer.concat([header, bytes])).toString()
}

// GNU Intel syntax spells out memory widths, zero displacements and
// implicit movsb operands. Keep all explicit addresses and registers.
function operands(text) {
  return text.toLowerCase()
    .replace(/(?:byte|dword|word) ptr /g, '')
    .replace(/ds:(0x[\da-f]+)/g, '[$1]')
    .replace(/0x[\da-f]+/g, value => String(Number(value)))
    .replace(/\+0\]/g, ']')
    .replace(/\s/g, '')
}

test('B0 and x86-64 listings use the generated instruction boundaries', async t => {
  const compare = process.platform === 'linux' && fs.existsSync('/usr/bin/objdump')
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lyren-listing-'))
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }))
  if (!compare) t.diagnostic('GNU objdump unavailable. Skipping address comparison.')
  for (const [name] of examples) {
    const { b0 } = await ask('compile', example(name))
    const count = (b0.length - 4) / 5
    const lines = listing(0, 0, b0.slice(4, 8004)).trim().split('\n')
    assert.equal(lines.length, Math.min(count, 1600))
    lines.forEach((line, i) => assert.ok(line.startsWith(i + '    ')))
    const elf = invoke('native', b0)
    assert.equal(elf.toString('ascii', 0, 4), '\x7fELF')
    assert.equal(elf.length, 323 + count * 64)
    const code = elf.subarray(256)
    const baseAddress = 0x400100
    let native = ''
    for (let at = 0; at < code.length; at += 8192) {
      native += listing(1, baseAddress + at, code.subarray(at, at + 8192))
    }
    assert.doesNotMatch(native, /\.byte/)
    assert.match(native, /^00400100  mov/)
    if (!compare) continue
    const file = path.join(tmp, 'text.bin')
    fs.writeFileSync(file, code)
    const reference = execFileSync('/usr/bin/objdump', [
      '-D', '-z', '-b', 'binary', '-m', 'i386:x86-64', '-M', 'intel',
      '--adjust-vma=0x400100', '--no-show-raw-insn', file
    ], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 })
    // The site hides the backend's single-byte NOP padding.
    const pattern = /^\s*([0-9a-f]+):\s+(\w+)(.*)$/gm
    const instructions = Array.from(reference.matchAll(pattern))
      .filter(([, , op]) => op !== 'nop')
    const actual = native.trim().split('\n')
    assert.equal(actual.length, instructions.length, name)
    instructions.forEach(([, address, op, args], i) => {
      const [pc, mnemonic, ...rest] = actual[i].split(/\s+/)
      assert.equal(parseInt(pc, 16), parseInt(address, 16), name + ': ' + actual[i])
      const expected = ({ movabs: 'mov', movs: 'movsb' })[op] || op
      assert.equal(mnemonic, expected, name + ': ' + actual[i])
      if (mnemonic !== 'movsb') {
        assert.equal(operands(rest.join(' ')), operands(args), name + ': ' + actual[i])
      }
    })
  }
})
