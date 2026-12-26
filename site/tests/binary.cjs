// Exercise the two worker entry points using the same local WebAssembly modules
// and file boundaries as the site. No user program is executed.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { test } = require('node:test')
const vm = require('node:vm')

const root = path.resolve(__dirname, '../public/playground')
const load = file => fs.readFileSync(path.join(root, file))

function worker(name) {
  const self = {}
  const sandbox = vm.createContext({
    self, WebAssembly, TextEncoder, TextDecoder,
    fetch: url => new Response(load(url)),
    importScripts: file => vm.runInContext(load(file).toString(), sandbox)
  })
  sandbox.importScripts(name)
  return data => new Promise(resolve => {
    self.postMessage = result => resolve(structuredClone(result))
    self.onmessage({ data })
  })
}

test('paired B0 and Linux x86 pages cover the generated code', async () => {
  const compile = worker('worker.js')
  const source = load('examples/frames.lyr').toString()
  const { b0, wasm } = await compile({ action: 'compile', source })
  const b = worker('binary_worker.js')
  const x = worker('binary_worker.js')
  const code = await b({ view: 'b0', b0, page: 0 })
  const elf = await x({ view: 'asm', b0, page: 0 })
  assert.deepEqual(code.bytes, b0)
  assert.equal(elf.pages, code.pages)
  assert.ok(elf.pages > 1)
  assert.equal(elf.bytes.length, 323 + 64 * code.count)
  assert.equal(Buffer.from(elf.bytes.subarray(0, 4)).toString(), '\x7fELF')
  for (let page = 0; page < code.pages; page++) {
    const a = page ? await b({ page }) : code
    const n = page ? await x({ page }) : elf
    const first = page * 64
    const last = Math.min(code.count, first + 64)
    const ids = a.text.trim().split('\n').map(line => parseInt(line, 10))
    assert.equal(ids[0], first)
    assert.equal(ids.at(-1), last - 1)
    const top = page ? 320 + first * 64 : 256
    const end = last === code.count ? elf.bytes.length : 320 + last * 64
    const offsets = n.text.trim().split('\n').map(line => parseInt(line, 16) - 0x400000)
    assert.equal(offsets[0], top)
    assert.ok(offsets.every(i => top <= i && i < end))
    assert.doesNotMatch(n.text, /\.byte/)
  }
  assert.match((await b({ page: -1 })).error, /Invalid listing page/)
  assert.match((await x({ page: elf.pages })).error, /Invalid listing page/)
  for (const body of [{ b0, wasm }, { b0 }]) {
    const w = worker('binary_worker.js')
    const data = await w({ view: 'wasm', page: 0, ...body })
    assert.match(data.text, /export  run/)
    assert.match(data.text, /00000000  00 61 73 6d 01 00 00 00/)
    assert.deepEqual(data.bytes, wasm)
    const finalPage = await w({ page: data.pages - 1 })
    const words = finalPage.text.trim().split('\n').at(-1).split(/\s+/)
    assert.equal(parseInt(words[0], 16) + words.length - 1, wasm.length)
  }
})
