// Test-only host. Neither the DSL nor its adapter is served to site visitors.
const utf8 = new TextDecoder('utf-8', { fatal: true })
const operations = [
  'end', 'visit', 'fill', 'press', 'click', 'shows', 'hidden', 'arrived',
  'snapshot', 'on_get', 'on_post'
]

export function decodeJourney(bytes) {
  let offset = 0
  const byte = () => {
    if (offset >= bytes.length) throw Error('Truncated journey')
    return bytes[offset++]
  }
  const half = () => byte() + 256 * byte()
  const field = () => {
    const length = half()
    if (offset + length > bytes.length) throw Error('Truncated field')
    const text = utf8.decode(bytes.subarray(offset, offset + length))
    offset += length
    return text
  }
  if (byte() !== 76 || byte() !== 74 || byte() !== 49) throw Error('Unknown journey format')
  const steps = []
  while (true) {
    const op = operations[byte()]
    if (!op) throw Error('Unknown journey operation')
    if (op === 'end') break
    const target = field()
    if (!target.length || steps.length === 4096) throw Error('Invalid journey step')
    if (op === 'on_get' || op === 'on_post') {
      const reply = { status: half(), delay: half(), body: field() }
      checkReply(reply)
      steps.push({ op, target, reply })
    } else if (op === 'fill' || op === 'press' || op === 'shows') {
      steps.push({ op, target, value: field() })
    } else {
      if (op === 'snapshot' && !/^[a-zA-Z0-9_-]+$/.test(target)) {
        throw Error('Invalid snapshot name')
      }
      steps.push({ op, target })
    }
  }
  if (offset !== bytes.length) throw Error('Trailing journey bytes')
  return steps
}

export function readJourney(source) {
  const module = source instanceof WebAssembly.Module ? source : new WebAssembly.Module(source)
  const bytes = []
  const write = x => {
    if (bytes.length >= 1048576) throw RangeError('Journey exceeds 1 MiB')
    bytes.push(x)
  }
  new WebAssembly.Instance(module, { env: { read: () => -1, write } }).exports.run()
  return decodeJourney(Uint8Array.from(bytes))
}

function baseURL(origin) {
  const url = new URL(origin)
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    throw TypeError('Expected an HTTP origin')
  }
  return url.origin
}

function address(origin, path) {
  const url = new URL(path, origin)
  if (!path.startsWith('/') || url.origin !== origin || url.username || url.password) {
    throw TypeError('Expected a same-origin path')
  }
  return url
}

function checkReply({ status, delay, body }) {
  if (!Number.isInteger(status) || status < 200 || status > 599) {
    throw RangeError('Invalid response status')
  }
  if (!Number.isInteger(delay) || delay < 0 || delay > 60000) {
    throw RangeError('Invalid response delay')
  }
  if (typeof body !== 'string' || (body && [204, 205, 304].includes(status))) {
    throw TypeError('Invalid response body')
  }
}

function wait(ms, signal) {
  return new Promise((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer)
      reject(signal.reason)
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', abort)
      resolve()
    }, ms)
    signal?.addEventListener('abort', abort, { once: true })
  })
}

// Match one request to one reply, in declaration order within each endpoint.
// Browser route interception and the standalone Fetch adapter share this queue.
export function createMocks({ origin, sleep = wait, fallback }) {
  const base = baseURL(origin)
  const queue = []
  const requests = []

  function on(method, path, { status = 200, delay = 0, body = '' }) {
    if (!['GET', 'POST'].includes(method)) throw TypeError('Invalid mock method')
    const url = address(base, path)
    if (url.hash) throw TypeError('HTTP requests have no fragment')
    checkReply({ status, delay, body })
    queue.push({ method, url: url.href, status, delay, body })
  }

  async function take(method, href, signal) {
    signal?.throwIfAborted()
    const url = new URL(href, base)
    url.hash = ''
    const i = queue.findIndex(item => item.method === method && item.url === url.href)
    if (i < 0) return null
    const [{ status, delay, body }] = queue.splice(i, 1)
    requests.push({ method, path: url.pathname + url.search, status, delay })
    if (delay) await sleep(delay, signal)
    signal?.throwIfAborted()
    return { status, body }
  }

  async function fetch(input, init) {
    const request = new Request(input instanceof Request ? input : new URL(input, base), init)
    const reply = await take(request.method, request.url, request.signal)
    if (!reply) {
      if (fallback) return fallback(request)
      throw Error('Unexpected request ' + request.method + ' ' + request.url)
    }
    return new Response(reply.body || null, {
      status: reply.status, headers: { 'content-type': 'text/plain; charset=utf-8' }
    })
  }

  function assertDone() {
    if (queue.length) throw Error('Unused mock ' + queue[0].method + ' ' + queue[0].url)
  }

  return { on, take, fetch, requests, assertDone }
}

// Accept a Playwright Page supplied by the caller. Browser and context ownership
// stay with the test runner. Use a fresh context with service workers blocked.
export async function runJourney(page, source, { origin, snapshot, timeout = 12000 }) {
  const base = baseURL(origin)
  const plan = readJourney(source)
  const screenshots = []
  const mocks = createMocks({ origin: base })
  async function intercept(route) {
    const request = route.request()
    const reply = await mocks.take(request.method(), request.url())
    if (!reply) return route.fallback()
    return route.fulfill({ ...reply, contentType: 'text/plain; charset=utf-8' })
  }

  async function perform({ op, target, value, reply }) {
    switch (op) {
      case 'visit': {
        const response = await page.goto(address(base, target).href, { timeout })
        if (!response?.ok()) throw Error('Document failed to load')
        if (new URL(page.url()).origin !== base) throw Error('Unexpected redirect')
        return
      }
      case 'fill': return page.locator(target).fill(value, { timeout })
      case 'press': return page.locator(target).press(value, { timeout })
      case 'click': return page.locator(target).click({ timeout })
      case 'shows':
        return page.locator(target).filter({ hasText: value }).waitFor({ state: 'visible', timeout })
      case 'hidden': return page.locator(target).waitFor({ state: 'hidden', timeout })
      case 'arrived': return page.waitForURL(address(base, target).href, { timeout })
      case 'on_get': return mocks.on('GET', target, reply)
      case 'on_post': return mocks.on('POST', target, reply)
      case 'snapshot': {
        if (!snapshot) throw Error('Provide a snapshot handler')
        await page.evaluate(async () => { await document.fonts.ready })
        const png = await page.screenshot({
          animations: 'disabled', caret: 'hide', scale: 'css', type: 'png', timeout
        })
        await snapshot(target, png)
        screenshots.push(target)
        return
      }
    }
  }

  await page.route('**/*', intercept)
  try {
    for (const [i, step] of plan.entries()) {
      try {
        await perform(step)
      } catch (cause) {
        const context = 'Step ' + (i + 1) + ' ' + step.op + ' ' + step.target
        throw Error(context + ' (' + cause.message + ')', { cause })
      }
    }
    mocks.assertDone()
    return { screenshots, requests: mocks.requests, steps: plan.length }
  } finally {
    await page.unroute('**/*', intercept)
  }
}
