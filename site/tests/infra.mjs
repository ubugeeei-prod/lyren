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

test('the declared stack reproduces this checkout byte for byte', () => {
  const expected = readFileSync(path('wrangler.jsonc'), 'utf8')
  assert.equal(invoke(), expected)
  assert.equal(invoke(0), expected)
  const previous = JSON.parse(invoke(5))
  assert.equal(previous.compatibility_date, '2024-02-29')
  assert.equal(previous.routes[0].pattern, 'preview.example')
  assert.deepEqual(previous.assets.run_worker_first, ['/learn/*'])
})

test('dependencies precede consumers on creation and follow them on removal', () => {
  const order = ['version_metadata VERSION', 'assets ASSETS', 'worker lyren-cc',
    'custom_domain lyren.cc']
  assert.equal(invoke(1), order.map(s => '+ ' + s + '\n').join(''))
  assert.equal(invoke(4), order.reverse().map(s => '- ' + s + '\n').join(''))
})

test('plan suppresses unchanged resources and reports only local changes', () => {
  assert.equal(invoke(2), '')
  assert.equal(invoke(3),
    '~ assets ASSETS\n~ worker lyren-cc\n+ custom_domain lyren.cc\n- custom_domain preview.example\n')
})

test('a missing provider fails before any output on both targets', () => {
  assert.equal(invoke(6, true), '')
})

test('duplicate keys, dangling references and malformed values are rejected', () => {
  const issues = ['duplicate resource', 'unknown worker', 'duplicate binding',
    'unknown binding', 'invalid asset path', 'invalid compatibility date',
    'invalid domain', 'duplicate resource', 'missing custom domain']
  issues.forEach((issue, i) => assert.equal(invoke(i + 7), issue))
})
