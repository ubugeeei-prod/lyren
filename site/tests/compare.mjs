import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { test } from 'node:test'
import { comparePixels } from '../../lyren/std/web/probe/compare.js'

const bytes = readFileSync(resolve(process.env.LYREN_GENERATED || 'site/.generated',
  'pixel_probe.wasm'))
const probe = new WebAssembly.Module(bytes)

test('wire frames split a row and retain both sides of the boundary and last pixel', () => {
  const width = 257, height = 256
  const pixels = width * height
  const a = { width, height, data: Buffer.alloc(pixels * 4) }
  const storage = new Uint8ClampedArray(pixels * 4 + 13)
  const b = { width, height, data: storage.subarray(7, 7 + pixels * 4) }
  const expected = new Uint8Array(pixels)
  for (const i of [0, 65535, 65536, pixels - 1]) {
    b.data[i * 4 + 3] = 255
    expected[i] = 255
  }
  const result = comparePixels(probe, a, b)
  assert.equal(result.changed, 4)
  assert.deepEqual(result.mask, expected)
  assert.equal(b.data.at(-1), 255)
})

test('two identical complete tiles are skipped before a translucent final pixel', () => {
  const width = 131073
  const a = { width, height: 1, data: Buffer.alloc(width * 4) }
  const b = { ...a, data: Buffer.from(a.data) }
  assert.equal(comparePixels(bytes, a, b).changed, 0)
  b.data[b.data.length - 1] = 8
  assert.equal(comparePixels(probe, a, b, { tolerance: 8 }).changed, 0)
  const result = comparePixels(probe, a, b, { tolerance: 7 })
  assert.equal(result.changed, 1)
  assert.equal(result.mask.indexOf(255), width - 1)
})

test('invalid frames, equal-area dimension changes and bad options reject', () => {
  const a = { width: 2, height: 3, data: Buffer.alloc(24) }
  assert.throws(() => comparePixels(probe, a, { ...a, width: 3, height: 2 }), /dimensions/)
  assert.throws(() => comparePixels(probe, a, { ...a, data: Buffer.alloc(23) }), /RGBA8/)
  assert.throws(() => comparePixels(probe, a, { ...a, data: new Float32Array(6) }), /RGBA8/)
  for (const tolerance of [-1, 1.5, 256, NaN]) {
    assert.throws(() => comparePixels(probe, a, a, { tolerance }), /Tolerance/)
  }
})
