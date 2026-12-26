// Exercises the real desktop executable. No graphics stack or display required.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { test } from 'node:test'
import { relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const app = fileURLToPath(new URL('../.work/desktop', import.meta.url))
function invoke(mode, path = '') {
  const input = Buffer.concat([Buffer.from([mode]), Buffer.from(path)])
  const process = spawnSync(app, {input})
  assert.equal(process.status, 0, String(process.error || process.stderr))
  return process.stdout
}

for (const locale of ['en', 'ja']) {
  test('native window and actions in ' + locale, () => {
    const ja = locale === 'ja'
    const home = ja ? '/ja/' : '/'
    const tree = invoke(Number(ja))
    let at = 0
    const tag = () => String.fromCharCode(tree[at++])
    const word = () => { at += 4; return tree.readUInt32LE(at - 4) }
    function text() {
      const length = word()
      at += length
      return tree.toString('utf8', at - length, at)
    }
    assert.equal(tag(), 'W')
    assert.equal(text(), 'Lyren')
    assert.deepEqual([word(), word()], [1280, 840])
    const actions = [], views = []
    function visit(node) {
      switch (node) {
        case 'C': case 'R':
          word()
          for (let child = tag(); child !== '.'; child = tag()) visit(child)
          return
        case 'I': word(); return visit(tag())
        case '+': return visit(tag())
        case 'L': assert.equal(text(), 'Lyren'); return
        case 'V': views.push(text()); return
        case 'B': actions.push([text(), word(), text()]); return
        default: assert.fail('unknown node ' + node)
      }
    }
    visit(tag())
    assert.equal(at, tree.length)
    assert.deepEqual(views, [home])
    assert.deepEqual(actions.map(x => x[1]), [1, 2, 3, 0, 0, 0, 0, 0])
    assert.equal(actions[0][0], ja ? '戻る' : 'Back')
    assert.deepEqual(actions.slice(3).map(x => x[2]),
      [home, home + 'learn/hello/', home + 'playground/', home + 'ui/', ja ? '/' : '/ja/'])
  })
}

test('native asset mapping covers the build and preserves the playground query', () => {
  const files = readdirSync(new URL('../public/', import.meta.url), {
    withFileTypes: true, recursive: true
  })
  const base = fileURLToPath(new URL('../public/', import.meta.url))
  for (const file of files) {
    if (!file.isFile() || file.name.startsWith('_') || file.name.startsWith('.')) continue
    const name = relative(base, file.parentPath + '/' + file.name)
    assert.equal(invoke(2, '/' + name).toString().split('\n')[1], name)
  }
  assert.equal(invoke(2, '/ja/playground/?example=hello').toString(),
    'text/html\nja/playground/index.html')
  assert.equal(invoke(2, '/a.wasm').toString(), 'application/wasm\na.wasm')
  for (const path of ['', 'x.js', '//x.js', '/../', '/.hidden.html', '/%2e/a.js',
    '/a\\b.js', '/_headers', '/a\0b.txt', '/code.sh', '/' + 'a'.repeat(513) + '.js']) {
    assert.equal(invoke(2, path).length, 0, path)
  }
})
