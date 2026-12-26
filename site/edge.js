import { documentPage, createISR } from '../lyren/std/web/server.js'

export function guideWorker(modules, chapters, options) {
  const page = documentPage(modules)
  const serve = createISR({ decision: modules.decision, ...options })
  return {
    async fetch(request, env, ctx) {
      const url = new URL(request.url)
      const path = /^(\/ja)?\/learn\/([a-z0-9-]+)\/$/.exec(url.pathname)
      const index = path ? chapters.findIndex(c => c.slug === path[2]) : -1
      if (index < 0 || !['GET','HEAD'].includes(request.method)) {
        return env.ASSETS.fetch(request)
      }
      const locale = path[1] ? 'ja' : 'en'
      const slug = path[2]
      const file = slug + '.' + locale + '.md'
      const version = env.VERSION?.id
      if (url.origin !== 'https://lyren.cc' || typeof version !== 'string' ||
          !/^[A-Za-z0-9_-]{1,80}$/.test(version)) return env.ASSETS.fetch(request)
      const key = url.origin + '/.isr/' + version + '/' + file
      async function render() {
        // Optional, operator-controlled KV. Never use a request-supplied URL.
        let source = await env.CONTENT?.get(file, 'arrayBuffer')
        if (source == null) {
          const asset = await env.ASSETS.fetch(new Request(url.origin + '/content/' + file))
          if (!asset.ok) throw Error('Missing chapter')
          source = await asset.arrayBuffer()
        }
        if (source.byteLength > 32768) throw Error('Chapter too large')
        return page(new Uint8Array(source), { index, locale, slug })
      }
      try {
        const { html, state } = await serve({
          render, key, cache: caches.default, waitUntil: p => ctx.waitUntil(p)
        })
        return new Response(request.method === 'HEAD' ? null : html, { headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-cache',
          'Content-Security-Policy': "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; " +
            "worker-src 'self'; style-src 'self'; img-src 'self'; object-src 'none'; " +
            "base-uri 'none'; connect-src 'self'; form-action 'none'; " +
            "frame-src 'none'; frame-ancestors 'none'",
          'Cross-Origin-Resource-Policy': 'same-origin',
          'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
          'Referrer-Policy': 'no-referrer',
          'X-Content-Type-Options': 'nosniff',
          'X-Lyren-Cache': state
        } })
      } catch {
        console.warn('Serving static chapter')
        return env.ASSETS.fetch(request)
      }
    }
  }
}
