import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { component } from '../../lyren/std/web/server.js'

const native = fileURLToPath(new URL('../.work/data_probe',import.meta.url))
const wasm = component(new WebAssembly.Module(readFileSync(
  new URL('../.generated/data_probe.wasm',import.meta.url))))

test('training ranges, constant columns and reproducible mini-batches', () => {
  const expected = [0,0,50,0,100,0]
  assert.deepEqual([...wasm([0])],expected)
  const shuffled = [...wasm([1])]
  assert.deepEqual(shuffled.filter((x,i) => i % 2 === 0).sort((a,b)=>a-b),[0,50,100])
  for (const op of [0,1]) {
    const output = execFileSync(native, {input:Buffer.of(op)})
    assert.deepEqual([...output],[...wasm([op])])
  }
  assert.throws(() => wasm([2]))
  assert.throws(() => wasm([3]))
})
