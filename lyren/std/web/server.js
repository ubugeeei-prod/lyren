// Host ABI for stream components. Module objects are compiled once by the
// platform. A fresh instance gives each invocation isolated linear memory.
const encode = new TextEncoder()
const decode = new TextDecoder('utf-8', { fatal: true })

export function component(module, limit = 262144) {
  return (...parts) => {
    const chunks = parts.map(p => typeof p === 'string' ? encode.encode(p) : p)
    const output = new Uint8Array(limit)
    let index = 0, offset = 0, length = 0
    function read() {
      while (index < chunks.length && offset === chunks[index].length) {
        index++
        offset = 0
      }
      return chunks[index]?.[offset++] ?? -1
    }
    function write(byte) {
      if (byte < 0 || byte > 255 || length === limit) throw Error('Invalid component output')
      output[length++] = byte
    }
    new WebAssembly.Instance(module, { env: { read, write } }).exports.run()
    return output.subarray(0, length)
  }
}

export function documentPage({ markdown, contents, shell }) {
  const article = component(markdown, 196608)
  const reader = component(contents)
  const frame = component(shell)
  return (input, { index, locale, slug }) => {
    if (!Number.isInteger(index) || index < 0 || index >= 12 ||
        !['ja','en'].includes(locale) || typeof slug !== 'string' || !/^[a-z0-9-]{1,64}$/.test(slug)) {
      throw Error('Invalid chapter')
    }
    const japanese = locale === 'ja'
    const body = article(input)
    const title = /^<h1>([^<\n]+)<\/h1>\n/.exec(decode.decode(body))?.[1]
    if (!title) throw Error('Missing plain title')
    const other = (japanese ? '' : '/ja') + '/learn/' + slug + '/'
    const child = reader([index + (japanese ? 32 : 0)], body)
    return decode.decode(frame([1, Number(japanese)], title, '\n', other, '\n', child))
  }
}

// The Cache API may return a streamed body without a Content-Length.
async function cachedPage(response) {
  const reader = response.body?.getReader()
  if (!reader) return null
  const bytes = new Uint8Array(262144)
  let size = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) return decode.decode(bytes.subarray(0, size))
      if (value.length > bytes.length - size) {
        reader.cancel().catch(() => {})
        return null
      }
      bytes.set(value, size)
      size += value.length
    }
  } catch {
    return null
  } finally {
    reader.releaseLock()
  }
}

// Only cache public GET pages. The caller supplies a canonical URL which
// includes the deployment identity and excludes user input, cookies and query.
export function createISR({ decision, fresh = 60, until = 86400, now = Date.now }) {
  if (![fresh, until].every(n => Number.isInteger(n) && n >= 0 && n <= 0xffffffff)
      || fresh > until || !until) throw RangeError('Invalid cache window')
  const action = component(decision, 1)
  const pending = new Map()
  function status(age) {
    const bytes = new Uint8Array(12)
    const words = new DataView(bytes.buffer)
    for (const [i, n] of [age, fresh, until].entries()) words.setUint32(4*i, n, true)
    const [mode] = action(bytes)
    return mode === 0 || mode === 1 ? mode : 2
  }

  function regenerate(key, cache, render) {
    if (!pending.has(key)) {
      const job = Promise.resolve().then(render).then(async html => {
        if (typeof html !== 'string' || !html || encode.encode(html).length > 262144) {
          throw Error('Invalid page')
        }
        const headers = {
          'content-type': 'text/html; charset=utf-8',
          'cache-control': 'public, max-age=' + until,
          'x-lyren-time': String(now())
        }
        try { await cache.put(key, new Response(html, { headers })) }
        catch { /* A cache miss on the next request is safe. */ }
        return html
      }).finally(() => pending.delete(key))
      pending.set(key, job)
    }
    return pending.get(key)
  }

  return async ({ key, cache, waitUntil, render }) => {
    let hit
    try { hit = await cache.match(key) } catch { /* Regenerate below. */ }
    const stamp = hit?.headers.get('x-lyren-time')
    if (hit?.status === 200 && /^(0|[1-9][0-9]{0,15})$/.test(stamp) &&
        Number.isSafeInteger(Number(stamp)) &&
        hit.headers.get('content-type') === 'text/html; charset=utf-8') {
      const age = Math.floor((now() - Number(stamp)) / 1000)
      const mode = age >= 0 && age <= 0xffffffff ? status(age) : 2
      if (mode < 2) {
        const html = await cachedPage(hit)
        if (!html) return { html: await regenerate(key, cache, render), state: 'miss' }
        if (mode === 1) {
          waitUntil(regenerate(key, cache, render).catch(() => {
            console.warn('Page revalidation failed')
          }))
        }
        return { html, state: mode === 0 ? 'hit' : 'stale' }
      }
    }
    return { html: await regenerate(key, cache, render), state: 'miss' }
  }
}
