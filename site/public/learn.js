import { currentPage } from './site.js'
import { createClient } from './client.js'

function mount(reader, app, lifetime) {
  const { signal } = lifetime
  const article = reader.querySelector('article')
  const nav = reader.querySelector('.contents')
  const ja = document.documentElement.lang.startsWith('ja') || location.pathname.startsWith('/ja/')
  const local = (en, jp) => ja ? jp : en
  function node(tag, className, text) {
    const element = document.createElement(tag)
    if (className) element.className = className
    if (text) element.textContent = text
    return element
  }

  // Filter the server-rendered titles, preserving each section's original order.
  if (nav) {
    const search = node('input', 'learn-search')
    search.type = 'search'
    search.placeholder = local('Search chapters', '章のタイトルを検索')
    search.setAttribute('aria-label', search.placeholder)
    const empty = node('span', 'learn-empty', local('No matching chapters', '一致する章はありません'))
    empty.setAttribute('role', 'status')
    empty.hidden = true
    const rows = Array.from(nav.querySelectorAll('b, a'))
    nav.prepend(search)
    nav.append(empty)
    const normalize = text => text.normalize('NFKC').toLocaleLowerCase().trim()
    const query = app?.signal('')
    function filter() {
      const needle = query ? query.get() : normalize(search.value)
      let group
      let matches = 0
      for (const row of rows) {
        if (row.tagName === 'B') {
          group = row
          row.hidden = true
        } else {
          const title = row.textContent + ' ' + row.pathname.split('/').at(-2)
          row.hidden = !normalize(title).includes(needle)
          if (!row.hidden) {
            matches += 1
            if (group) group.hidden = false
          }
        }
      }
      empty.hidden = matches > 0
    }
    const update = () => query ? query.set(normalize(search.value)) : filter()
    app?.effect(filter)
    search.addEventListener('input', update)
    search.addEventListener('keydown', event => {
      if (event.isComposing) return
      if (event.key === 'Escape') {
        search.value = ''
        update()
      } else if (event.key === 'Enter') {
        event.preventDefault()
        nav.querySelector('a:not([hidden])')?.click()
      }
    })
  }

  const sections = Array.from(article.querySelectorAll('h2[id]'))
  if (sections.length) {
    const label = local('On this page', 'このページの内容')
    const toc = node('aside', 'toc')
    toc.setAttribute('aria-label', label)
    toc.append(node('b', '', label))
    const anchors = sections.map(heading => {
      const link = node('a', '', heading.textContent)
      link.href = '#' + heading.id
      toc.append(link)
      return link
    })
    reader.append(toc)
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
  if (!play) return
  const slug = play.dataset.play
  const pre = article.querySelector('pre')
  const source = pre.querySelector('code.language-lyren').textContent
  const edit = node('button','learn-edit',local('Edit', '編集'))
  const code = node('textarea','learn-code')
  const inputLabel = node('label','learn-input',local('Standard input','標準入力'))
  const stdin = node('textarea','')
  inputLabel.append(stdin)
  code.value = source
  code.setAttribute('aria-label', local('Lyren S0 program','Lyren S0 プログラム'))
  code.rows = Math.min(21,source.trimEnd().split('\n').length + 1)
  stdin.rows = 2
  stdin.maxLength = 65536
  for (const field of [stdin,code]) {
    field.spellcheck = false
    field.autocapitalize = 'off'
    field.setAttribute('autocorrect','off')
    field.wrap = 'off'
  }
  inputLabel.hidden = code.hidden = true
  pre.after(code,inputLabel)
  const loadInput = async () => {
    const file = '/playground/examples/' + encodeURIComponent(slug) + '.in'
    const response = await fetch(file, { signal })
    if (!response.ok) throw Error(local('Cannot load example input.', '入力例を読み込めません。'))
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
        report(local('Cannot edit','編集できません'),e.message,true)
        return
      } finally { edit.disabled = false }
      inputLabel.hidden = code.hidden = false
      edit.textContent = local('Reset','元に戻す')
      pre.hidden = true
      code.focus({preventScroll:true})
    } else {
      if ((code.value !== source || stdin.value !== original) &&
          !confirm(local('Discard your edits?', '編集を破棄しますか？'))) return
      code.value = source
      pre.hidden = false
      inputLabel.hidden = code.hidden = true
      edit.textContent = local('Edit','編集')
      result.hidden = true
    }
  })
  play.addEventListener('click', () => {
    const target = (ja ? '/ja' : '') + '/playground/'
    location.assign(target + (code.hidden ? '?example=' + encodeURIComponent(slug) :
      '#' + new URLSearchParams({code:code.value,input:stdin.value})))
  })

  const controls = node('div', 'learn-actions')
  const runLabel = local('Run', '実行')
  const run = node('button', 'learn-run', runLabel)
  run.type = 'button'
  const result = node('div', 'learn-result')
  result.setAttribute('role', 'status')
  result.setAttribute('aria-live', 'polite')
  result.hidden = true
  const caption = node('span')
  const output = node('pre')
  result.append(caption, output)
  play.before(controls)
  controls.append(run, edit, play)
  controls.after(result)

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
    const limit = setTimeout(() => fail(local('Execution exceeded 10 seconds.', '実行時間が 10 秒を超えました。')), 10000)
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
      run.textContent = local('Retry', '再試行')
      report(local('Execution failed', '実行できませんでした'), message, true)
    }
    stop = close
    run.disabled = edit.disabled = code.readOnly = stdin.readOnly = true
    run.textContent = local('Running…', '実行中…')
    report(local('Compiling S0…', 'S0 をコンパイル中…'), '')
    try {
      const input = code.hidden ? await loadInput() : stdin.value
      if (closed) return
      worker = new Worker('/playground/worker.js')
      worker.onerror = worker.onmessageerror = () => fail(local('The worker stopped.', 'ワーカーが停止しました。'))
      worker.onmessage = ({ data }) => {
        if (closed) return
        if (!data.ok) {
          const issue = data.diagnostics?.[0]
          return fail(issue ? [issue.code, issue.line + ':' + issue.column, issue.message].filter(Boolean).join('  ') : data.error)
        }
        close()
        report(local('Standard output', '標準出力'), data.output || local('(empty)', '（空）'))
      }
      worker.postMessage({ action: 'run', source:code.value, input })
    } catch (error) {
      fail(error.message)
    }
  })
  window.addEventListener('pagehide', () => stop?.(), {signal})
  signal.addEventListener('abort', () => stop?.())
}

const app = await createClient().catch(() => null)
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
      const other = page.querySelector('a.lang')?.getAttribute('href')
      if (!next || !next.querySelector('article h1') || !other ||
          page.documentElement.lang !== lang) throw Error('Expected a chapter')
      return {next, title:page.title, other}
    },
    render({next,title,other}, url) {
      // Edits made during a slow fetch must go through the native leave prompt.
      if (session.dirty()) throw Error('Editor changed during navigation')
      session.stop()
      reader.replaceWith(next)
      reader = next
      document.title = title
      document.querySelector('a.lang').href = other
      currentPage()
      attach()
      const target = document.getElementById(url.hash.slice(1)) || reader.querySelector('h1')
      target.tabIndex = -1
      target.focus({preventScroll:true})
      if (url.hash) target.scrollIntoView()
      else scrollTo(0,0)
    }
  })
}
