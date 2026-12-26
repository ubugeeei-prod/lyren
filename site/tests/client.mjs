// Run after building the site. The DOM adapters use native EventTargets.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createClient } from '../../lyren/std/web/client.js'

const wasm = new WebAssembly.Module(readFileSync(
  process.env.LYREN_CLIENT_WASM ?? new URL('../public/client.wasm', import.meta.url)
))

test('dynamic read sets, batched deduplication and disposal', async () => {
  const app = await createClient(wasm)
  const left = app.signal(0), right = app.signal(10), first = app.signal(true)
  const values = []
  let cleaned = 0
  const stop = app.effect(() => {
    values.push(first.get() ? left.get() : right.get())
    return () => { cleaned++ }
  })
  right.set(11)
  app.batch(() => {
    first.set(false)
    app.batch(() => left.set(1))
    right.set(12)
  })
  left.set(2)
  right.set(12)
  right.set(13)
  stop()
  right.set(14)
  assert.deepEqual(values, [0, 12, 13])
  assert.equal(cleaned, 3)
  const release = app.scope(() => {
    const button = new EventTarget()
    app.on(button, 'click', () => left.set(3))
    app.text(button, () => left.get())
    button.dispatchEvent(new Event('click'))
    assert.equal(button.textContent, '3')
    return () => { cleaned++ }
  })
  release()
  release()
  app.dispose()
  assert.equal(cleaned, 4)
  assert.throws(() => left.set(9), /disposed/)
})

test('routes match full segments, preserve UTF-8 and reject malformed paths', async () => {
  const app = await createClient(wasm)
  assert.deepEqual(app.match('/:lang/learn/:slug/', '/ja/learn/%E7%90%B4?q=1#hi'),
    { lang: 'ja', slug: '琴' })
  assert.deepEqual(app.match('/', '/'), {})
  for (const path of ['/learn/', '/learn//a', '/read/a', '/learn/a/b',
    '/learn/%', '/learn/%2f', '/learn/%2E%2e', '/learn/foo//', '/learn/a\0b']) {
    assert.equal(app.match('/learn/:slug/', path), null, path)
  }
  assert.equal(app.match('/:x/:x/', '/foo/bar/'), null)
  app.dispose()
})

test('late, failed and cancelled requests cannot replace newer data', async () => {
  const app = await createClient(wasm)
  const pending = []
  const page = app.resource((key, signal) => new Promise((resolve, reject) =>
    pending.push({ key, signal, resolve, reject })))
  const old = page.load('a')
  const now = page.load('b')
  assert.ok(pending[0].signal.aborted)
  assert.equal(page.get().status, 'pending')
  pending[1].resolve('B')
  await now
  pending[0].resolve('A')
  assert.equal(await old, null)
  assert.equal(page.get().value, 'B')
  const bad = page.load('c')
  pending[2].reject(new Error('offline'))
  assert.equal((await bad).status, 'error')
  const cancelled = page.load('d')
  page.cancel()
  pending[3].reject(new Error('aborted'))
  assert.equal(await cancelled, null)
  assert.equal(page.get().status, 'idle')
  app.dispose()
  await assert.rejects(page.load('e'), /disposed/)
})

test('form validation, reactive errors and teardown', async () => {
  const app = await createClient(wasm)
  const input = new EventTarget()
  input.value = ''
  const field = app.field(input, [{ required: true }, { min: 3 }, { max: 8 }, { slug: true }])
  assert.equal(field.error.get(), null)
  input.dispatchEvent(new Event('blur'))
  assert.equal(field.error.get(), 'required')
  for (const [value, error] of [['a', 'min'], ['a--b', 'slug'],
    ['A-a', 'slug'], ['琴琴琴', 'max'], ['m-42', null]]) {
    input.value = value
    input.dispatchEvent(new Event('input'))
    assert.equal(field.error.get(), error)
  }
  assert.equal(field.check(), true)
  field.dispose()
  input.value = 'new'
  input.dispatchEvent(new Event('input'))
  assert.equal(field.value.get(), 'm-42')
  assert.equal(app.validate('a@b.c', [{ email: true }]), null)
  assert.equal(app.validate('a@@b.c', [{ email: true }]), 'email')
  assert.throws(() => app.validate('x', [{ min: -1 }]), TypeError)
  app.dispose()
})

test('navigation waits for the latest result and passes failed requests back to the browser', async t => {
  const win = new EventTarget(), doc = new EventTarget()
  const location = new URL('https://example.test/learn/start/')
  const fallback = [], renders = [], jobs = []
  location.assign = url => fallback.push(url)
  const history = { pushState: (_, __, url) => { location.href = url } }
  Object.assign(globalThis, { window: win, document: doc, location, history })
  t.after(() => {
    for (const name of ['window', 'document', 'location', 'history']) delete globalThis[name]
  })
  const app = await createClient(wasm)
  const stop = app.navigate({
    pattern: '/learn/:slug/',
    load: url => new Promise((resolve, reject) => jobs.push({ url, resolve, reject })),
    render: value => { renders.push(value) }
  })
  const click = (href, metaKey = false) => {
    doc.closest = () => ({ href, hasAttribute: () => false })
    const click = Object.assign(new Event('click', { cancelable: true }), { metaKey })
    doc.dispatchEvent(click)
    return click.defaultPrevented
  }
  const tick = () => new Promise(resolve => setImmediate(resolve))
  assert.equal(click('/learn/a/', true), false)
  assert.equal(click('https://other.test/learn/a/'), false)
  assert.equal(click('/other/path/'), false)
  assert.equal(click('/learn/a/'), true)
  assert.equal(click('/learn/b/'), true)
  jobs[1].resolve('b')
  jobs[0].resolve('a')
  await tick()
  assert.equal(location.pathname, '/learn/b/')
  assert.deepEqual(renders, ['b'])
  location.pathname = '/learn/start/'
  win.dispatchEvent(new Event('popstate'))
  jobs[2].resolve('start')
  await tick()
  assert.deepEqual(renders, ['b', 'start'])
  assert.equal(click('/learn/unavailable/'), true)
  jobs[3].reject(new Error('offline'))
  await tick()
  assert.deepEqual(fallback, ['https://example.test/learn/unavailable/'])
  stop()
  assert.equal(click('/learn/a/'), false)
  app.dispose()
})
