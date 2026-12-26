// Exercise the actual binaries produced by the same build used for deployment.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const root = new URL('../', import.meta.url)
const native = name => new URL('.work/' + name, root)
const wasm = name => new URL('.generated/' + name + '.wasm', root)

function program(name) {
  const module = new WebAssembly.Module(readFileSync(wasm(name)))

  function execute(input) {
    const out = []
    let i = 0
    const read = () => input[i++] ?? -1
    const write = b => out.push(b)
    new WebAssembly.Instance(module, { env: { read, write } }).exports.run()
    return Buffer.from(out)
  }

  return (input, expected) => {
    const result = spawnSync(native(name).pathname, { input, timeout: 10000 })
    if (result.error) throw result.error
    if (expected === null) {
      assert.equal(result.status, 1)
      assert.equal(result.stdout.length, 0)
      assert.throws(() => execute(input), WebAssembly.RuntimeError)
    } else {
      assert.equal(result.status, 0)
      assert.deepEqual(result.stdout, expected)
      assert.deepEqual(execute(input), expected)
    }
  }
}

const spec = program('ml_spec')

test('learn a line and predict at a held-out point', () => {
  program('demo')(Buffer.alloc(0), Buffer.from([
    'initial mse  5.000',
    'step 4 mse   0.019',
    'slope        1.998',
    'intercept    0.999',
    'predict(2)   4.995',
    ''
  ].join('\n')))
})

test('signed math, shapes, layers, multi-output SGD and workspace reuse', () => {
  spec(Buffer.alloc(0), Buffer.from('ok\n'))
})

test('reject invalid dimensions, offsets, learning rates and arithmetic', () => {
  for (let probe = 1; probe <= 19; probe++) spec(Buffer.of(probe), null)
})

test('non-square signed products match a separate integer implementation', () => {
  for (let n = 1; n <= 30; n++) {
    const rows = 1 + n % 5, inner = 1 + n % 7, cols = 1 + n % 4
    const input = Buffer.alloc(4 + rows * inner + inner * cols)
    input.set([20, rows, inner, cols])
    for (let i = 4; i < input.length; i++) input[i] = (i * 71 + n * 13) % 256
    const expected = Buffer.alloc(rows * cols * 4)
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        let sum = 0
        for (let k = 0; k < inner; k++) {
          const left = input[4 + row * inner + k] - 128
          const right = input[4 + rows * inner + k * cols + col] - 128
          sum += Math.trunc(left * right / 10)
        }
        expected.writeInt32LE(sum, (row * cols + col) * 4)
      }
    }
    spec(input, expected)
  }
})
