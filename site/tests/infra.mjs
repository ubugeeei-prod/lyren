import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const path = name => new URL('../' + name, import.meta.url)
const binary = fileURLToPath(path('.work/infra_demo'))
const module = new WebAssembly.Module(readFileSync(path('.generated/infra_demo.wasm')))

function invoke(mode, reject = false) {
  const input = Buffer.from(mode === undefined ? [] : [mode])
  const native = spawnSync(binary, { input })
  assert.equal(native.status, reject ? 1 : 0, String(native.error || native.stderr))
  const output = []
  let cursor = 0
  const read = () => input[cursor++] ?? -1
  const write = byte => output.push(byte)
  const { run } = new WebAssembly.Instance(module, { env: { read, write } }).exports
  if (reject) assert.throws(() => run(), WebAssembly.RuntimeError)
  else run()
  assert.deepEqual(Buffer.from(output), native.stdout)
  return native.stdout.toString()
}

// The native asset suite checks each plan and diagnostic byte for byte.
test('Wasm and native plans agree, including failures and the default stack', () => {
  invoke()
  for (let mode = 0; mode <= 15; mode++) {
    if (mode === 6) assert.equal(invoke(mode, true), '')
    else if (mode !== 5) invoke(mode)
  }
  const previous = JSON.parse(invoke(5))
  assert.equal(previous.compatibility_date, '2024-02-29')
  assert.equal(previous.routes[0].pattern, 'preview.example')
  assert.deepEqual(previous.assets.run_worker_first, ['/learn/*'])
})
