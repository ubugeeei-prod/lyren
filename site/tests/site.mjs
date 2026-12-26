import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const base = new URL('../public/',import.meta.url)

test('all five S0 motion tracks open monotonically and finish at one', () => {
  const mod = new WebAssembly.Module(readFileSync(new URL('playground/wasm/motion.wasm',base)))
  const bytes = []
  new WebAssembly.Instance(mod,{env:{read:()=>-1,write:b=>bytes.push(b)}}).exports.run()
  const table = Buffer.from(bytes)
  assert.equal(table.length,1010)
  for (let i=0;i<5;i++) {
    let last = 0
    for (let n=0;n<=100;n++) {
      const value = table.readUInt16LE(10*n + 2*i)
      if (!n) assert.equal(value,0)
      assert.ok(value >= last && value <= 1000)
      last = value
    }
    assert.equal(last,1000)
  }
})
