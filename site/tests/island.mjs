import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createClient } from '../../lyren/std/web/client.js'

test('server-emitted signal instructions bind and release the same DOM nodes', async () => {
  const file = name => readFileSync(new URL('../public/' + name,import.meta.url))
  const app = await createClient(new WebAssembly.Module(file('client.wasm')))
  const html = file('ui/index.html').toString()
  const [,lyrenSignal,ops] = html.match(/<template data-lyren-signal="(\d+)">(.*?)<\/template>/)
  const fields = /data-node="([^"]+)" data-op="([^"]+)" data-value="(\d+)"/g
  const children = [...ops.matchAll(fields)].map(([,node,op,value]) => ({dataset:{node,op,value}}))
  const tick = new EventTarget(), ticks = {textContent:null}
  const doc = {querySelectorAll:() => [{dataset:{lyrenSignal},content:{children}}],
    getElementById:id => ({tick,ticks})[id]}
  const release = app.bind(doc)
  assert.equal(ticks.textContent,'0')
  tick.dispatchEvent(new Event('click'))
  assert.equal(ticks.textContent,'1')
  release()
  tick.dispatchEvent(new Event('click'))
  assert.equal(ticks.textContent,'1')
  children.push({dataset:{op:'wrong', node:'tick'}})
  assert.throws(() => app.bind(doc), /Unknown binding/)
  app.dispose()
})
