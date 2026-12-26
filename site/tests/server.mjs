import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { createISR, documentPage, component } from '../../lyren/std/web/server.js'
import { guideWorker } from '../edge.js'

const file = name => readFileSync(new URL('../' + name, import.meta.url))
const chapters = JSON.parse(file('guide/index.json'))
const modules = Object.fromEntries(['decision','markdown','contents','shell'].map(k =>
  [k, new WebAssembly.Module(file('.generated/' + k + '.wasm'))]))
const render = documentPage(modules)

test('native SSG and worker components agree byte for byte across both locales', () => {
  for (const locale of ['en','ja']) chapters.forEach(({slug}, index) => {
    const input = file('guide/' + slug + '.' + locale + '.md')
    const prefix = locale === 'ja' ? 'ja/' : ''
    const built = file('public/' + prefix + 'learn/' + slug + '/index.html')
    assert.equal(render(input, {index, slug, locale}), built.toString())
  })
})

test('Markdown escapes text and rejects malformed or oversized inputs', () => {
  const run = component(modules.markdown)
  const read = x => new TextDecoder().decode(run(x))
  assert.equal(read('# Hi\n\n<script>'), '<h1>Hi</h1>\n<p class="lede">&lt;script&gt;</p>\n')
  for (const bad of ['[bad](javascript:alert)', '[bad](//evil)', '```\nunterminated',
                     Uint8Array.of(0xff), 'a'.repeat(32769)]) {
    assert.throws(() => read(bad))
  }
  assert.throws(() => render('# Hello', {locale:'en', index:20, slug:'bad'}))
})

function memory() {
  const entries = new Map()
  return {
    async match(key) { return entries.get(key)?.clone() },
    async put(key, response) { entries.set(key, response) }
  }
}

test('ISR coalesces misses, refreshes stale pages and handles failed refresh', async () => {
  let clock = 0, calls = 0, reject = false
  const serve = createISR({ ...modules, now: () => clock, fresh: 2, until: 6 })
  const jobs = []
  const options = { key: 'abc', cache: memory(), waitUntil: job => jobs.push(job),
    async render() {
      calls++
      if (reject) throw Error('test failure')
      return 'page ' + calls
    } }
  const [a,b] = await Promise.all([serve(options),serve(options)])
  assert.deepEqual(a,b)
  assert.equal(calls,1)
  clock = 1999
  assert.deepEqual(await serve(options),{html:'page 1',state:'hit'})
  clock = 2000
  assert.deepEqual(await serve(options),{html:'page 1',state:'stale'})
  await Promise.all(jobs)
  assert.equal((await serve(options)).html,'page 2')
  clock = 4000
  reject = true
  assert.equal((await serve(options)).html,'page 2')
  await Promise.all(jobs)
  clock = 8000
  await assert.rejects(serve(options),/test failure/)
  reject = false
  assert.equal((await serve(options)).html,'page 5')
  assert.throws(() => createISR({ ...modules, fresh: 7, until: 5 }))
})

test('Worker routes only known pages, honors version boundaries and falls back to SSG', async t => {
  globalThis.caches = {default:memory()}
  t.after(() => { delete globalThis.caches })
  const worker = guideWorker(modules,chapters)
  const env = {VERSION:{id:'v1'}, ASSETS:{async fetch(r) {
    const path = new URL(r.url).pathname
    return path.startsWith('/content/') ? new Response(file('public' + path)) : new Response('static')
  }}}
  const visit = (path, method) => worker.fetch(new Request('https://lyren.cc'+path,{method}),
    env,{ waitUntil: () => assert.fail() })
  const path = '/ja/learn/hello/'
  const response = await visit(path+'?one')
  assert.equal(response.headers.get('x-lyren-cache'),'miss')
  assert.equal(await response.text(),file('public/ja/learn/hello/index.html').toString())
  assert.equal((await visit(path+'?two')).headers.get('x-lyren-cache'),'hit')
  assert.equal(await (await visit(path,'HEAD')).text(),'')
  assert.equal(await (await visit(path,'POST')).text(),'static')
  assert.equal(await (await visit('/learn/unknown/')).text(),'static')
  env.VERSION.id='v2'
  env.CONTENT = {get: async () => new TextEncoder().encode('# Replacement\n\nUpdated').buffer}
  assert.match(await (await visit(path)).text(),/<h1>Replacement<\/h1>/)
  env.VERSION.id='v3'
  env.CONTENT.get = async () => new ArrayBuffer(32769)
  assert.equal(await (await visit(path)).text(),'static')
})
