import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'

const published = process.env.LYREN_PUBLIC || 'site/public'
const file = path => readFileSync(resolve(published, path), 'utf8')
const names = ['accordion', 'badge', 'button', 'dialog', 'input', 'switch', 'tabs']

test('each download is exactly the source that generated the preview', () => {
  const css = file('ui.css')
  for (const name of names) {
    const path = 'lyren/std/web/ui/' + name + '.lyr'
    const source = readFileSync(path, 'utf8')
    assert.equal(file('ui/' + name + '.lyr'), source)
    assert.ok(source.includes('template!'))
    assert.ok(css.includes(source.split('style!(`')[1].split('`)')[0]))
  }
})

for (const lang of ['en', 'ja']) {
  test(lang + ' components, keyboard controls and labels', () => {
    const html = file((lang === 'en' ? '' : 'ja/') + 'ui/index.html')
    assert.ok(html.includes(lang === 'ja' ? 'コンポーネント' : 'Components'))
    assert.ok(html.includes('href="/ui.css"'))
    assert.ok(html.includes('src="/ui.js"'))
    assert.ok(html.includes('role="switch"'))
    assert.ok(html.includes('method="dialog"'))
    assert.ok(html.includes('&lt;span class=&quot;ly-badge&quot;&gt;'))
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(m => m[1])
    assert.equal(ids.length, new Set(ids).size)
    for (const [, id] of html.matchAll(/aria-(?:controls|labelledby|describedby)="([^"]+)"/g)) {
      assert.ok(ids.includes(id), id)
    }
    for (const name of names) {
      assert.ok(html.includes('href="/ui/' + name + '.lyr" download'))
      assert.ok(html.includes('data-copy="' + name + '"'))
    }
  })
}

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
