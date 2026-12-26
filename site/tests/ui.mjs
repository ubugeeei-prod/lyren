import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'

const published = process.env.LYREN_PUBLIC || 'site/public'
const file = path => readFileSync(resolve(published, path), 'utf8')

test('keyboard selection keeps tabs, visible panels and focus synchronized', async () => {
  const document = { documentElement: { lang: 'en' }, querySelector: () => null }
  const context = { document, TextEncoder, TextDecoder, WebAssembly }
  const script = file('ui.js').replace(/^import .*$/m, '')
  const client = file('client.js')
  runInNewContext((client + '\n' + script).replaceAll('export ', ''), context)
  const wasm = new WebAssembly.Module(readFileSync(resolve(published, 'client.wasm')))
  const app = await context.createClient(wasm)
  class Element extends EventTarget {
    setAttribute(key, value) { this[key] = String(value) }
    focus() { document.activeElement = this }
  }
  const [list, a, b, one, two] = Array.from({ length: 5 }, () => new Element())
  list.children = [a, b]
  context.attachTabs(app, { children: [list, one, two] })
  assert.equal(a.tabIndex, 0)
  assert.equal(two.hidden, true)
  a.dispatchEvent(Object.assign(new Event('keydown'), { key: 'ArrowLeft' }))
  assert.equal(document.activeElement, b)
  assert.equal(a['aria-selected'], 'false')
  assert.equal(b['aria-selected'], 'true')
  assert.deepEqual([one.hidden, two.hidden], [true, false])
  b.dispatchEvent(Object.assign(new Event('keydown'), { key: 'Home' }))
  assert.equal(document.activeElement, a)
  assert.deepEqual([a.tabIndex, b.tabIndex], [0, -1])
  app.dispose()
})
