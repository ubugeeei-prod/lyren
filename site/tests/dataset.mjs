import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { component } from '../../lyren/std/web/server.js'

const native = fileURLToPath(new URL('../.work/data_probe',import.meta.url))
const wasm = component(new WebAssembly.Module(readFileSync(
  new URL('../.generated/data_probe.wasm',import.meta.url))))

test('Wasm and native data probes agree on both batches', () => {
  for (const op of [0,1]) {
    const output = execFileSync(native, {input:Buffer.of(op)})
    assert.deepEqual([...output],[...wasm([op])])
  }
  assert.throws(() => wasm([2]))
  assert.throws(() => wasm([3]))
})
