import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { runInNewContext } from 'node:vm'
import {
  readJourney, decodeJourney, createMocks, runJourney
} from '../../lyren/std/web/probe/adapter.js'

const origin = 'https://lyren.test'
const wasm = readFileSync(resolve(process.env.LYREN_GENERATED || 'site/.generated', 'scenario.wasm'))
const binary = resolve(process.env.LYREN_WORK || 'site/.work', 'scenario')
const site = resolve(process.env.LYREN_PUBLIC || 'site/public', 'playground')
const steps = readJourney(wasm)

test('S0 emits the same journey on Wasm and the native host', () => {
  const bytes = execFileSync(binary)
  assert.deepEqual(steps, decodeJourney(bytes))
  assert.equal(steps[0].target, '/learn/hello/')
  assert.deepEqual(steps.filter(step => step.op === 'snapshot').map(step => step.target),
    ['search', 'offline', 'recovered'])
  assert.equal(steps.find(step => step.op === 'arrived').target, '/learn/streams/')
  assert.throws(() => decodeJourney(bytes.subarray(0, 1)), /Truncated/)
  assert.throws(() => decodeJourney(Buffer.concat([bytes, Buffer.of(0)])), /Trailing/)
  assert.throws(() => decodeJourney(Buffer.of(76,74,49,255)), /Unknown journey operation/)
  assert.throws(() => decodeJourney(Buffer.of(76,74,49,8,2,0,46,46,0)), /snapshot/)
})

test('scenario stubs retry input and the actual Playground compiler runs the reply', async () => {
  const delays = []
  const mocks = createMocks({ origin, sleep: async ms => delays.push(ms) })
  const path = '/playground/examples/streams.in'
  for (const step of steps.filter(s => s.op === 'on_get')) {
    mocks.on('GET', step.target, step.reply)
  }
  const offline = await mocks.fetch(path)
  assert.equal(offline.status, 503)
  assert.equal(offline.ok, false)
  assert.equal(await offline.text(), 'unavailable')
  assert.throws(mocks.assertDone, /Unused/)
  const response = await mocks.fetch(new Request(origin + path))
  assert.ok(response.ok)
  const input = await response.text()
  assert.deepEqual(delays, [90])
  assert.deepEqual(mocks.requests.map(r => r.status), [503, 200])
  mocks.assertDone()

  const self = {}
  const load = name => readFileSync(resolve(site, name))
  runInNewContext(load('worker.js').toString(), {
    self, TextEncoder, TextDecoder, WebAssembly,
    fetch: async name => new Response(load(name))
  })
  const source = load('examples/streams.lyr').toString()
  const { ok, output, error } = await new Promise(resolve => {
    self.postMessage = resolve
    self.onmessage({ data: { action: 'run', input, source } })
  })
  assert.ok(ok, error)
  assert.equal(output, 'Vega##Lyra#\n')
  assert.ok(steps.some(s => s.op === 'shows' && s.value === output.trim()))
})

test('network matches method, origin and query, cancels waits and isolates clients', async () => {
  const mocks = createMocks({ origin })
  const another = createMocks({ origin, fallback: async req => new Response(req.url) })
  mocks.on('POST', '/form?x=1', { body: '受理', status: 201 })
  await assert.rejects(mocks.fetch('/form?x=1'), /Unexpected request/)
  await assert.rejects(mocks.fetch('/form', { method: 'POST' }), /Unexpected request/)
  await assert.rejects(mocks.fetch('https://other.test/form?x=1', { method: 'POST' }))
  assert.equal(await (await another.fetch('/form?x=1')).text(), origin + '/form?x=1')
  const post = await mocks.fetch('/form?x=1', { method: 'POST' })
  assert.equal(post.status, 201)
  assert.equal(await post.text(), '受理')
  assert.throws(() => mocks.on('GET', '//other.test/path', {}), /same-origin/)
  assert.throws(() => mocks.on('GET', '/', { status: 999 }), /status/)
  assert.throws(() => mocks.on('GET', '/', { delay: -1 }), /delay/)
  assert.throws(() => mocks.on('GET', '/', { body: 'x', status: 204 }), /body/)
  mocks.on('GET', '/sleep', { delay: 3000 })
  const abort = new AbortController()
  const inFlight = mocks.fetch('/sleep', { signal: abort.signal })
  abort.abort()
  await assert.rejects(inFlight, { name: 'AbortError' })
  mocks.assertDone()
})

test('browser adapter removes only its own interceptor on a failed step', async () => {
  let mounted
  const page = {
    route: async (pattern, fn) => { mounted = fn },
    goto: async () => ({ ok: () => false }),
    unroute: async (pattern, fn) => {
      assert.equal(mounted, fn)
      mounted = null
    }
  }
  await assert.rejects(runJourney(page, wasm, { origin }), /Step 1 visit.*Document failed/)
  assert.equal(mounted, null)
})

test('the Page adapter dispatches steps in order and consumes both stubs', async () => {
  // Contract test for the browser bridge. Real rendering and screenshots
  // belong to the optional browser suite.
  const calls = [], snapshots = [], fulfilled = []
  let url, route, retries = 0
  const page = {
    route: async (_, handler) => { route = handler },
    unroute: async (_, handler) => {
      assert.equal(route, handler)
      route = null
    },
    goto: async href => {
      url = href
      await route({
        request: () => ({ method: () => 'GET', url: () => href }),
        fallback: () => calls.push('fallback')
      })
      return { ok: () => true }
    },
    url: () => url,
    locator(target) {
      return {
        fill: async value => calls.push(['fill', target, value]),
        press: async key => {
          assert.equal(key, 'Enter')
          url = origin + '/learn/streams/'
        },
        click: async () => {
          assert.equal(target, '.learn-run')
          retries++
          await route({
            request: () => ({
              method: () => 'GET', url: () => origin + '/playground/examples/streams.in'
            }),
            fulfill: async response => fulfilled.push(response)
          })
        },
        filter({ hasText }) {
          calls.push(['text', target, hasText])
          return this
        },
        waitFor: async ({ state }) => calls.push([target, state])
      }
    },
    waitForURL: async expected => assert.equal(url, expected),
    evaluate: async () => {},
    screenshot: async opts => {
      assert.equal(opts.type, 'png')
      return Buffer.of(retries)
    }
  }
  const report = await runJourney(page, wasm, {
    origin, snapshot: (name, bytes) => snapshots.push([name, bytes[0]])
  })
  assert.equal(report.steps, 18)
  assert.equal(calls[0], 'fallback')
  assert.deepEqual(calls[1], ['fill', '.learn-search', 'streams'])
  assert.deepEqual(fulfilled.map(r => r.status), [503, 200])
  assert.deepEqual(snapshots, [['search', 0], ['offline', 1], ['recovered', 2]])
  assert.deepEqual(report.requests.map(r => r.delay), [0, 90])
  assert.equal(route, null)
})
