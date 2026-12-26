import { moduleFor, run } from './abi.js'
import { createClient } from './client.js'

const encoder = new TextEncoder()
const decoder = new TextDecoder()
const [policy, app, catalog] = await Promise.all([
  moduleFor('reader').catch(() => null),
  createClient().catch(() => null),
  fetch('/contents.wasm').then(r => r.arrayBuffer())
    .then(b => WebAssembly.compile(b)).catch(() => null)
])

// The private reader frames and editor effects live in site/tools/reader*.lyr.
function request(tag, fields) {
  const input = new Uint8Array(fields.length + 1)
  input[0] = tag.charCodeAt(0)
  input.set(fields, 1)
  return decoder.decode(run(policy, input, tag === 'I' ? input.length + 32 : 128))
}

function words(values) {
  const view = new DataView(new ArrayBuffer(values.length * 4))
  values.forEach((n, i) => view.setUint32(i * 4, Math.max(0, Math.ceil(n)), true))
  return new Uint8Array(view.buffer)
}

function searchBox(reader, signal, command) {
  const search = reader.querySelector('.learn-search')
  const chapters = reader.querySelector('.learn-chapters')
  if (!catalog || !search || !chapters) return
  const query = app?.signal(search.value)
  function filter() {
    const value = query ? query.get() : search.value
    const bytes = encoder.encode(value.normalize('NFKC').trim())
    const rows = chapters.children
    const visible = run(catalog, [command, ...bytes], rows.length)
    visible.forEach((show, i) => { rows[i].hidden = !show })
    const current = chapters.querySelector('[aria-current]')
    const left = request('S', [!bytes.length, ...words([
      chapters.scrollWidth, chapters.clientWidth, current?.offsetLeft ?? 0
    ])])
    if (left) chapters.scrollLeft = Number(left)
  }
  const update = () => query ? query.set(search.value) : filter()
  if (app) app.effect(filter)
  else filter()
  search.hidden = false
  search.addEventListener('input', update, {signal})
  search.addEventListener('keydown', event => {
    const keys = [event.isComposing, event.key === 'Escape', event.key === 'Enter']
    switch (request('K', keys)) {
      case 'clear':
        search.value = ''
        update()
        break
      case 'first':
        event.preventDefault()
        chapters.querySelector('a:not([hidden])')?.click()
    }
  }, {signal})
}

function outline(reader, article, signal) {
  const sections = article.querySelectorAll('h2[id]')
  const anchors = reader.querySelectorAll('.toc a')
  if (!sections.length || sections.length !== anchors.length) return
  let last = 0, frame
  function refresh() {
    frame = undefined
    const selected = request('H', words([
      anchors.length, last, scrollY, Math.floor(scrollY + innerHeight),
      document.documentElement.scrollHeight,
      ...Array.from(sections, section => section.getBoundingClientRect().top)
    ]))
    if (!selected) return
    anchors[last - 1]?.removeAttribute('aria-current')
    last = Number(selected)
    anchors[last - 1].setAttribute('aria-current', 'location')
  }
  const queue = () => { frame ??= requestAnimationFrame(refresh) }
  window.addEventListener('scroll', queue, {passive:true, signal})
  window.addEventListener('resize', queue, {signal})
  const size = window.ResizeObserver && new ResizeObserver(queue)
  size?.observe(article)
  signal.addEventListener('abort', () => {
    size?.disconnect()
    cancelAnimationFrame(frame)
  })
  refresh()
}

function example(article, signal) {
  const play = article.querySelector('[data-play]')
  const sample = article.querySelector('pre > code.language-lyren')
  const controls = article.querySelector('.learn-actions')
  if (!play || !sample || !controls) return () => false
  const source = sample.textContent
  const code = article.querySelector('.learn-code')
  const inputLabel = article.querySelector('.learn-input')
  const stdin = inputLabel.querySelector('textarea')
  const edit = controls.querySelector('.learn-edit')
  const editLabel = edit.textContent
  const button = controls.querySelector('.learn-run')
  const result = article.querySelector('.learn-result')
  const caption = result.querySelector('span')
  const output = result.querySelector('pre')
  const labels = {
    ...result.dataset, initial:button.textContent, edit:edit.dataset.error
  }
  const slug = encodeURIComponent(play.dataset.play)
  const playground = controls.dataset.playground
  let phase = 'V', original, job
  const changes = () => [code.value !== source, stdin.value !== original]
  const dirty = () => !!request('D', [phase.charCodeAt(0), ...changes()])

  // Only callbacks belonging to the current set of native handles may dispatch.
  function deliver(owner, event, value) {
    if (job === owner) dispatch(event, value)
  }
  async function load(owner) {
    try {
      const response = await fetch('/playground/examples/' + slug + '.in',
        {signal:owner.controller.signal})
      if (!response.ok) throw Error(controls.dataset.loadError)
      deliver(owner, 'l', {input:await response.text()})
    } catch (error) { deliver(owner, 'f', error) }
  }
  function execute(owner, input) {
    try {
      const worker = owner.worker = new Worker('/playground/worker.js')
      worker.onerror = worker.onmessageerror = () => deliver(owner, 'w')
      worker.onmessage = ({data}) => deliver(owner, 'worker', data)
      worker.postMessage({action:'run', source:code.value, input})
    } catch (error) { deliver(owner, 'f', error) }
  }
  function dispatch(event, data = {}) {
    const state = phase.charCodeAt(0)
    const issue = data.diagnostics?.[0]
    const reply = event === 'worker'
      ? request('W', [state, data.ok, !!data.output, !!issue])
      : request('E', [state, event.charCodeAt(0), ...changes()])
    const [next, ...effects] = reply.split(' ')
    phase = next
    for (const effect of effects) {
      const [op, key, detail] = effect.split(':')
      switch (op) {
        case 'lock':
          job ??= {controller:new AbortController()}
          edit.disabled = true
          button.disabled = code.readOnly = stdin.readOnly = key !== 'edit'
          break
        case 'unlock':
          job.controller.abort()
          clearTimeout(job.timer)
          job.worker?.terminate()
          job = null
          button.disabled = edit.disabled = code.readOnly = stdin.readOnly = false
          break
        case 'timer': job.timer = setTimeout(deliver, Number(key), job, 't'); break
        case 'fetch': void load(job); break
        case 'run': execute(job, data.input ?? stdin.value); break
        case 'button': button.textContent = labels[key]; break
        case 'confirm': if (confirm(edit.dataset.discard)) dispatch('d'); break
        case 'open':
          original = stdin.value = data.input
          inputLabel.hidden = code.hidden = false
          edit.textContent = edit.dataset[key]
          sample.parentElement.hidden = true
          code.focus({preventScroll:true})
          break
        case 'restore':
          code.value = source
          sample.parentElement.hidden = false
          inputLabel.hidden = code.hidden = true
          edit.textContent = editLabel
          break
        case 'example': location.assign(playground + '?example=' + slug); break
        case 'share':
          location.assign(playground + '#' + new URLSearchParams({
            code:code.value, input:stdin.value
          }))
          break
        case 'hide': result.hidden = true; break
        case 'info':
        case 'error': {
          const values = {
            message:data.message ?? data.error, stdout:data.output,
            diagnostic:issue && request('I', [
              ...words([issue.line, issue.column]),
              ...encoder.encode([issue.code, issue.message].join('\0'))
            ])
          }
          result.hidden = false
          result.classList.toggle('is-error', op === 'error')
          caption.textContent = labels[key]
          output.textContent = values[detail] ?? labels[detail] ?? ''
          output.hidden = !output.textContent
          break
        }
      }
    }
  }
  code.value = source
  code.rows = Number(request('R', encoder.encode(source.trimEnd())))
  controls.hidden = false
  edit.addEventListener('click', () => dispatch('e'), {signal})
  button.addEventListener('click', () => dispatch('r'), {signal})
  play.addEventListener('click', () => dispatch('p'), {signal})
  for (const field of [code, stdin]) {
    field.addEventListener('input', () => dispatch('i'), {signal})
  }
  window.addEventListener('beforeunload', event => {
    if (dirty()) {
      event.preventDefault()
      event.returnValue = true
    }
  }, {signal})
  window.addEventListener('pagehide', () => dispatch('c'), {signal})
  signal.addEventListener('abort', () => dispatch('c'))
  return dirty
}

// A missing policy leaves the server links and examples intact.
function hydrate() {
  const lang = document.documentElement.lang
  const [command, pattern] = request('L', [lang === 'ja']).split(' ')
  let reader = document.querySelector('.reader')
  function attach() {
    const lifetime = new AbortController()
    const {signal} = lifetime
    const article = reader.querySelector('article')
    const mount = () => { searchBox(reader, signal, Number(command)) }
    const release = app ? app.scope(mount) : mount()
    outline(reader, article, signal)
    return {
      dirty: example(article, signal),
      stop() { lifetime.abort(); release?.() }
    }
  }
  let session = attach()
  app?.navigate({
    pattern,
    allow: url => !!request('A', [session.dirty(), url.pathname.endsWith('/')]),
    async load(url, signal) {
      const response = await fetch(url, {signal, redirect:'error'})
      const html = response.headers.get('content-type')?.startsWith('text/html')
      if (!request('P', [response.ok, html])) throw Error('Missing chapter')
      const page = new DOMParser().parseFromString(await response.text(), 'text/html')
      const next = page.querySelector('main.reader')
      const mast = page.querySelector('header.mast')
      if (!request('V', [!!next?.querySelector('article h1'),
        !!mast?.querySelector('a[hreflang]'), page.documentElement.lang === lang])) {
        throw Error('Expected a chapter')
      }
      return {next, title:page.title, mast, page}
    },
    render({next,title,mast,page}, url) {
      const fragment = page.getElementById(url.hash.slice(1))
      const plan = request('F', [session.dirty(), !!url.hash, !!fragment])
      if (!plan) throw Error('Editor changed during navigation')
      session.stop()
      reader.replaceWith(next)
      reader = next
      document.title = title
      document.querySelector('header.mast').replaceWith(mast)
      session = attach()
      const [focus, scroll] = plan.split(' ')
      const target = focus === 'target' ? fragment : reader.querySelector('h1')
      target.tabIndex = -1
      target.focus({preventScroll:true})
      if (scroll === 'scroll') target.scrollIntoView()
      else scrollTo(0,0)
    }
  })
}

if (policy) hydrate()
