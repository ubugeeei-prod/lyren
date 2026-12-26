import { createClient } from './client.js'

const encoder = new TextEncoder()
function mount(reader, app, lifetime) {
  const { signal } = lifetime
  const article = reader.querySelector('article')
  const search = reader.querySelector('.learn-search')
  const chapters = reader.querySelector('.learn-chapters')
  const ja = document.documentElement.lang === 'ja'

  // The same Lyren component emits the markup and its row visibility bytes.
  if (catalog && search && chapters) {
    const rows = chapters.children
    const query = app?.signal('')
    function filter() {
      const value = query ? query.get() : search.value
      const bytes = encoder.encode(value.normalize('NFKC').trim())
      let at = -1, row = 0
      const read = () => at < 0 ? (++at, ja ? 65 : 64) : bytes[at++] ?? -1
      const write = visible => { rows[row++].hidden = !visible }
      new WebAssembly.Instance(catalog, { env: { read, write } }).exports.run()
      if (chapters.scrollWidth > chapters.clientWidth) {
        const current = bytes.length ? null : chapters.querySelector('[aria-current]')
        chapters.scrollLeft = current ? current.offsetLeft - 12 : 0
      }
    }
    const update = () => query ? query.set(search.value) : filter()
    if (app) app.effect(filter)
    else filter()
    search.hidden = false
    search.addEventListener('input', update)
    search.addEventListener('keydown', event => {
      if (event.isComposing) return
      if (event.key === 'Escape') {
        search.value = ''
        update()
      } else if (event.key === 'Enter') {
        event.preventDefault()
        chapters.querySelector('a:not([hidden])')?.click()
      }
    })
  }

  const sections = article.querySelectorAll('h2[id]')
  const anchors = reader.querySelectorAll('.toc a')
  if (sections.length && sections.length === anchors.length) {
    let last = -1
    let queued = false
    function activeHeading() {
      queued = false
      let current = 0
      sections.forEach((section, i) => {
        if (section.getBoundingClientRect().top <= 145) current = i
      })
      if (scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 2) {
        current = sections.length - 1
      }
      if (current === last) return
      if (last >= 0) anchors[last].removeAttribute('aria-current')
      anchors[current].setAttribute('aria-current', 'location')
      last = current
    }
    function refresh() {
      if (!queued) {
        queued = true
        requestAnimationFrame(() => { if (!signal.aborted) activeHeading() })
      }
    }
    window.addEventListener('scroll', refresh, { passive: true, signal })
    window.addEventListener('resize', refresh, {signal})
    if ('ResizeObserver' in window) {
      const size = new ResizeObserver(refresh)
      size.observe(article)
      signal.addEventListener('abort', () => size.disconnect())
    }
    activeHeading()
  }

  const play = article.querySelector('[data-play]')
  const sample = article.querySelector('pre > code.language-lyren')
  const controls = article.querySelector('.learn-actions')
  if (!play || !sample || !controls) return
  const slug = play.dataset.play
  const pre = sample.parentElement
  const source = sample.textContent
  const edit = controls.querySelector('.learn-edit')
  const editLabel = edit.textContent
  const code = article.querySelector('.learn-code')
  const inputLabel = article.querySelector('.learn-input')
  const stdin = inputLabel.querySelector('textarea')
  const run = controls.querySelector('.learn-run')
  const runLabel = run.textContent
  const result = article.querySelector('.learn-result')
  const caption = result.querySelector('span')
  const output = result.querySelector('pre')
  const labels = result.dataset
  controls.hidden = false
  code.value = source
  code.rows = Math.min(21,source.trimEnd().split('\n').length + 1)
  const loadInput = async () => {
    const file = '/playground/examples/' + encodeURIComponent(slug) + '.in'
    const response = await fetch(file, { signal })
    if (!response.ok) throw Error(controls.dataset.loadError)
    return response.text()
  }
  let original
  lifetime.dirty = () => !code.hidden && (code.value !== source || stdin.value !== original)
  window.addEventListener('beforeunload', event => {
    if (lifetime.dirty()) {
      event.preventDefault()
      event.returnValue = true
    }
  }, {signal})
  edit.addEventListener('click', async () => {
    if (code.hidden) {
      edit.disabled = true
      try {
        original = stdin.value = await loadInput()
      } catch (e) {
        report(edit.dataset.error,e.message,true)
        return
      } finally { edit.disabled = false }
      inputLabel.hidden = code.hidden = false
      edit.textContent = edit.dataset.reset
      pre.hidden = true
      code.focus({preventScroll:true})
    } else {
      if ((code.value !== source || stdin.value !== original) &&
          !confirm(edit.dataset.discard)) return
      code.value = source
      pre.hidden = false
      inputLabel.hidden = code.hidden = true
      edit.textContent = editLabel
      result.hidden = true
    }
  })
  play.addEventListener('click', () => {
    const target = controls.dataset.playground
    location.assign(target + (code.hidden ? '?example=' + encodeURIComponent(slug) :
      '#' + new URLSearchParams({code:code.value,input:stdin.value})))
  })

  code.oninput = stdin.oninput = () => { result.hidden = true }
  let stop
  function report(title, text, failed = false) {
    result.hidden = false
    result.classList.toggle('is-error', failed)
    caption.textContent = title
    output.textContent = text
    output.hidden = !text
  }
  run.addEventListener('click', async () => {
    if (stop) return
    let worker
    let closed = false
    const limit = setTimeout(() => fail(labels.timeout), 10000)
    function close() {
      closed = true
      clearTimeout(limit)
      worker?.terminate()
      run.disabled = edit.disabled = code.readOnly = stdin.readOnly = false
      run.textContent = runLabel
      stop = null
    }
    function fail(message) {
      if (closed) return
      close()
      run.textContent = labels.retry
      report(labels.failed, message, true)
    }
    stop = close
    run.disabled = edit.disabled = code.readOnly = stdin.readOnly = true
    run.textContent = labels.running
    report(labels.compiling, '')
    try {
      const input = code.hidden ? await loadInput() : stdin.value
      if (closed) return
      worker = new Worker('/playground/worker.js')
      worker.onerror = worker.onmessageerror = () => fail(labels.stopped)
      worker.onmessage = ({ data }) => {
        if (closed) return
        if (!data.ok) {
          const issue = data.diagnostics?.[0]
          return fail(issue ? [issue.code, issue.line + ':' + issue.column, issue.message].filter(Boolean).join('  ') : data.error)
        }
        close()
        report(labels.output, data.output || labels.empty)
      }
      worker.postMessage({ action: 'run', source:code.value, input })
    } catch (error) {
      fail(error.message)
    }
  })
  window.addEventListener('pagehide', () => stop?.(), {signal})
  signal.addEventListener('abort', () => stop?.())
}

const [app, catalog] = await Promise.all([
  createClient().catch(() => null),
  fetch('/contents.wasm').then(r => r.arrayBuffer()).then(b => WebAssembly.compile(b)).catch(() => null)
])
let reader = document.querySelector('.reader')
let session
function attach() {
  const lifetime = new AbortController()
  const release = app ? app.scope(() => mount(reader, app, lifetime)) : mount(reader, null, lifetime)
  session = {
    dirty: () => lifetime.dirty?.() ?? false,
    stop() { lifetime.abort(); release?.() }
  }
}
attach()
if (app) {
  const lang = document.documentElement.lang
  const prefix = lang === 'ja' ? '/ja' : ''
  app.navigate({
    pattern: prefix + '/learn/:slug/',
    allow: url => !session.dirty() && url.pathname.endsWith('/'),
    async load(url, signal) {
      const response = await fetch(url, {signal, redirect:'error'})
      if (!response.ok || !response.headers.get('content-type')?.startsWith('text/html')) {
        throw Error('Missing chapter')
      }
      const page = new DOMParser().parseFromString(await response.text(), 'text/html')
      const next = page.querySelector('main.reader')
      const mast = page.querySelector('header.mast')
      if (!next || !next.querySelector('article h1') || !mast?.querySelector('a[hreflang]') ||
          page.documentElement.lang !== lang) throw Error('Expected a chapter')
      return {next, title:page.title, mast}
    },
    render({next,title,mast}, url) {
      // Edits made during a slow fetch must go through the native leave prompt.
      if (session.dirty()) throw Error('Editor changed during navigation')
      session.stop()
      reader.replaceWith(next)
      reader = next
      document.title = title
      document.querySelector('header.mast').replaceWith(mast)
      attach()
      const target = document.getElementById(url.hash.slice(1)) || reader.querySelector('h1')
      target.tabIndex = -1
      target.focus({preventScroll:true})
      if (url.hash) target.scrollIntoView()
      else scrollTo(0,0)
    }
  })
}
