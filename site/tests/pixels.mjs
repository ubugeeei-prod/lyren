import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {fileURLToPath} from 'node:url'

const binary = fileURLToPath(new URL('../.work/pixel_probe', import.meta.url))
const wasm = new WebAssembly.Module(readFileSync(
  new URL('../.generated/pixel_probe.wasm', import.meta.url)))

function frame(a, b, tolerance = 0) {
  const header = Buffer.alloc(5)
  header.writeUInt32LE(a.length / 4)
  header[4] = tolerance
  return Buffer.concat([header, Buffer.from(a), Buffer.from(b)])
}

function run(input) {
  let at = 0
  const bytes = []
  const read = () => input[at++] ?? -1
  const write = value => bytes.push(value)
  new WebAssembly.Instance(wasm, {env: {read, write}}).exports.run()
  return Buffer.from(bytes)
}

function compare(a, b, tolerance, mask) {
  const input = frame(a, b, tolerance)
  const want = Buffer.alloc(mask.length + 4)
  want.writeUInt32LE(mask.reduce((n, x) => n + Number(x !== 0), 0))
  want.set(mask, 4)
  assert.deepEqual(run(input), want)
  const result = spawnSync(binary, {input})
  assert.equal(result.status, 0, String(result.error || result.stderr))
  assert.deepEqual(result.stdout, want)
}

test('identical pixels and the strict tolerance edge', () => {
  compare([], [], 0, [])
  const a = [0, 0, 0, 255,  70, 70, 70, 255,  0, 0, 0, 255]
  const b = [8, 8, 8, 255,  70, 70, 70, 255,  9, 9, 9, 255]
  compare(a, b, 8, [0, 0, 255])
  compare(b, a, 0, [255, 0, 255])
  compare(a, b, 255, [0, 0, 0])
})

test('alpha, hidden RGB, and differences that need both mattes', () => {
  const a = [0, 0, 0, 0,  255, 255, 255, 0,  1, 2, 3, 0,  128, 0, 0, 128]
  const b = [0, 0, 0, 70,  255, 255, 255, 70,  4, 5, 6, 0,  100, 0, 0, 128]
  compare(a, b, 0, [255, 255, 0, 255])
  compare(b, a, 10, [255, 255, 0, 0])
})

test('green and blue changes with the same amplitude have different weights', () => {
  const a = [0, 0, 0, 255,  0, 0, 0, 255]
  const b = [0, 100, 0, 255,  0, 0, 100, 255]
  compare(a, b, 50, [255, 0])
})

test('deterministic mixed frames agree with a floating-point reference', () => {
  let seed = 831
  const sample = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 24
  const a = Uint8Array.from({length: 4096}, sample)
  const b = Uint8Array.from({length: 4096}, sample)
  const tolerance = 48
  function visible(i, bg) {
    function over(frame, k) {
      return Math.round(bg + (frame[i + k] - bg) * frame[i + 3] / 255)
    }
    return [54, 183, 19].reduce((s, w, k) =>
      s + w * (over(a, k) - over(b, k)) ** 2, 0) / 256 > tolerance ** 2
  }
  const mask = Array.from({length: a.length / 4}, (_, i) =>
    visible(4 * i, 0) || visible(4 * i, 255) ? 255 : 0)
  compare(a, b, tolerance, mask)
})

test('the largest tile returns a four-byte count', () => {
  const n = 65536
  compare(Buffer.alloc(n * 4), Buffer.alloc(n * 4, 255), 0, Buffer.alloc(n, 255))
})

test('malformed frames fail without publishing a partial mask', () => {
  for (const input of [[], [1, 0, 1, 0, 0], [1, 0, 0, 0, 2, 1], [0, 0, 0, 0, 0, 1]]) {
    const data = Buffer.from(input)
    const native = spawnSync(binary, {input: data})
    assert.notEqual(native.status, 0)
    assert.equal(native.stdout.length, 0)
    assert.throws(() => run(data), WebAssembly.RuntimeError)
  }
})
