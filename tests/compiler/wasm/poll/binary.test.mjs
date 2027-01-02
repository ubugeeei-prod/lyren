import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { after, test } from 'node:test'
import { pathToFileURL } from 'node:url'

const dir = mkdtempSync('.work/test-binary-')
after(() => rmSync(dir, { recursive: true, force: true }))
const lyr = process.env.LYREN || readFileSync('.work/boot-path', 'utf8').trim()
const source = readFileSync('tests/compiler/wasm/poll/binary.lyr', 'utf8')
writeFileSync(dir + '/package.json', '{"type":"module"}\n')

function build(name, program = source, flags = ['--js'], refused) {
  const file = dir + '/' + name
  writeFileSync(file + '.lyr', program)
  const { status, stderr } = spawnSync(lyr, [
    'build', '--dialect', 'full', '--wasm-poll', ...flags,
    file + '.lyr', '--out', file + '.wasm',
  ], { encoding: 'utf8' })
  assert.equal(status, refused ? 1 : 0, stderr)
  if (refused) {
    assert.match(stderr, refused)
    assert.equal(existsSync(file + '.wasm'), false)
    return
  }
  return readFileSync(file + '.wasm')
}

const wasm = build('binary')
const { run } = await import(pathToFileURL(dir + '/binary.js'))

test('byte replies append to the destination only on success', async () => {
  const invoke = reply => run({ wasm, imports: {
    async exchange(data, n, { signal }) {
      assert.deepEqual(data, Uint8Array.of(0, 255))
      assert.ok(data.buffer instanceof ArrayBuffer)
      assert.equal(n, 7)
      assert.equal(signal.aborted, false)
      return reply
    },
  } })
  assert.equal(await invoke(Uint8Array.of(128, 0)), 'value (ok 2, some 0, some 128)\n')
  class Packet extends Uint8Array {
    get length() { return 20000 }
  }
  assert.equal(await invoke(new Packet([128, 0])), 'value (ok 2, some 0, some 128)\n')
  const shared = new Uint8Array(new SharedArrayBuffer(2))
  shared.set([128, 0])
  assert.equal(await invoke(shared), 'value (ok 2, some 0, some 128)\n')
  assert.equal(await invoke(new Uint8Array()), 'value (ok 0, some 1, none)\n')
  assert.equal(await invoke({ errno: 5 }), 'value (err 5, some 1, none)\n')
  assert.equal(await invoke(new Uint8Array(8)), 'value (err 12, some 1, none)\n')
  assert.equal(await invoke(new Uint8Array(16385)), 'value (err 27, some 1, none)\n')
  const signed = new Int8Array(2)
  Object.defineProperty(signed, Symbol.toStringTag, { value: 'Uint8Array' })
  for (const invalid of [
    'text', signed, new Uint8ClampedArray(2), new Uint16Array(1),
    new DataView(new ArrayBuffer(2)),
  ]) {
    await assert.rejects(invoke(invalid), /Invalid result for Lyren import exchange/)
  }
})

test('a destination alone accepts a reply without a JS input', async () => {
  const wasm = build('receive', source.replace(/exchange .* data;/, 'receive data;')
    .replace(/let exchange :\s+bytes -> u32 -> /, 'let receive : '))
  const { run } = await import(pathToFileURL(dir + '/receive.js'))
  const imports = {
    receive({ signal }) {
      assert.equal(signal.aborted, false)
      return Uint8Array.of(55)
    },
  }
  assert.equal(await run({ wasm, imports }), 'value (ok 1, some 55, some 1)\n')
})

test('a byte view is copied independently of adjacent arguments', async () => {
  const wasm = build('views', `let env.core.(
  array.(vec), mem.(arena, mut), num.(u8, u32), task.(async), text.(bytes, string),
)

let desk := arena 8

let main :=
  | () -> (
    let xs : vec u8 := mut (vec.empty_in desk ());
    let _ := vec.push 254 xs;
    let part : bytes := vec.view xs;
    let n := inspect (bytes "") "a longer label with multibyte text あ𠮷" part;
    (n, vec.pop xs)
  )

let inspect : bytes -> string -> bytes -> u32 / async, io
`)
  const { run } = await import(pathToFileURL(dir + '/views.js'))
  const text = await run({ wasm, imports: {
    inspect(empty, label, part) {
      assert.deepEqual(empty, new Uint8Array())
      assert.equal(empty.buffer.byteLength, 0)
      assert.equal(label, 'a longer label with multibyte text あ𠮷')
      assert.deepEqual(part, Uint8Array.of(254))
      assert.equal(part.buffer.byteLength, 1)
      part[0] = 8
      return part[0]
    },
  } })
  assert.equal(text, 'value (8, some 254)\n')
})

test('a lost race cancels the request and leaves the destination intact', async () => {
  const program = source.replace('task.(async)', 'task.(async, future, race)')
    .replace('result.(result)', 'result.(result, err)')
    .replace(/let count := (.*);/, `let get := future ($1);
    let count := (race (get, future (pass_time 1 0; timeout ()))).await;`)
  const wasm = build('cancel', program + `
let pass_time : u32 -> u32 -> () / async

let timeout : () -> result u32 u32 :=
  | () -> err 125
`)
  let signal
  const late = Promise.withResolvers()
  const output = await run({ wasm, wait: async () => {}, imports: {
    exchange(_, n, options) { signal = options.signal; return late.promise },
  } })
  assert.equal(output, 'value (err 125, some 1, none)\n')
  assert.equal(signal.aborted, true)
  late.resolve(Uint8Array.of(99))
  await new Promise(resolve => setImmediate(resolve))
})

test('worker builds submit bytes on the parent', async () => {
  const wasm = build('workers', source, ['--js', '--workers'])
  const { run } = await import(pathToFileURL(dir + '/workers.js'))
  const imports = { exchange: data => data.subarray(1) }
  for (const maxWorkers of [0, 1]) {
    const output = await run({ wasm, imports, maxWorkers })
    assert.equal(output, 'value (ok 1, some 255, some 1)\n')
  }
})

test('a manual host sees raw bytes and no guest destination pointer', async () => {
  const bare = build('bare', source, [])
  assert.deepEqual(bare, wasm)
  assert.deepEqual(build('typed', source, ['--types']), bare)
  const output = [], bytes = [], args = []
  // Append a full word at an unaligned address, then a trailing byte.
  const reply = Uint8Array.of(0, 1, 2, 128, 254)
  let id, released, offset = 0
  const { instance } = await WebAssembly.instantiate(bare, { env: {
    write(byte) { output.push(byte) },
    control(op, a, b) {
      switch (op) {
        case 14: id = a; assert.equal(b, 2); break
        case 15: assert.equal(b, 0); bytes.push(a); break
        case 21:
          assert.equal(Buffer.from(bytes.splice(0)).toString(), 'exchange')
          break
        case 25: args.push(bytes.splice(0)); break
        case 23: assert.equal(b, 1); args.push(a); break
        case 16: assert.equal(a, id); break
        case 1: assert.deepEqual([a, b], [0, 1_000_000_000]); break
        case 17: return id
        case 18: return reply.length
        case 19:
          assert.deepEqual([a, b], [id, offset++])
          return reply[b]
        case 20: released = a; break
        default: assert.fail('unexpected operation ' + op)
      }
      return 0
    },
  } })
  const ticket = instance.exports.poll(0)
  assert.ok(ticket > 0)
  assert.deepEqual(args, [[0, 255], 7])
  assert.equal(instance.exports.poll(ticket), 0)
  assert.equal(released, id)
  assert.equal(offset, reply.length)
  assert.equal(Buffer.from(output).toString(), 'value (ok 5, some 254, some 128)\n')
})

test('only a final mutable byte vector can receive a byte reply', () => {
  const effects = /Rejected by the effect check/
  build('alloc', source.replace('alloc, async', 'async'), [], effects)
  build('state', source.replace('net, state', 'net'), [], effects)
  build('two', source.replace('async, net', 'async, io, net'), [], effects)
  build('element', source.replace('vec u8', 'vec u32'), [], /Expected mut \(vec u8\)/)
  build('result', source.replace('result u32 u32', 'u32'), [], /found result u32 u32/)
  const misplaced = source.replace(' 7 data', ' data 7')
    .replace('u32 -> mut (vec u8)', 'mut (vec u8) -> u32')
  build('order', misplaced, [], /Rejected by the type check/)
})
