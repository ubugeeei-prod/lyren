import { LineIndex, createTokenizer } from './highlight.js'

// The main thread sends only changed rows. A single response transfers
// compact class bytes for UTF-16 ranges without cloning the source again.
if (typeof document === 'undefined') {
  const lexer = fetch('/playground/wasm/tokens.wasm', { redirect: 'error' })
    .then(r => r.arrayBuffer()).then(b => WebAssembly.compile(b))
    .then(createTokenizer).catch(() => null)
  self.onmessage = async ({ data }) => {
    try {
      const lex = await lexer
      const classes = lex(data)
      postMessage(classes, [classes.buffer])
    } catch {
      postMessage(null)
    }
  }
}

const words = [
  'let', 'match', 'with', 'when', 'new', 'true', 'false', 'u32', 'bool', 'bytes',
  'read', 'write', 'alloc', 'get', 'put', 'get4', 'put4', 'size', 'slack',
]

export function connect({ onEdit, onRun, onUses, notify }) {
  const $ = id => document.getElementById(id)
  const source = $('source'), marks = $('marks'), back = $('undoJump')
  const gutter = document.querySelector('.gutter')
  const tip = document.querySelector('.tips')
  const menu = document.querySelector('.suggest')
  const ja = document.documentElement.lang === 'ja'
  const history = []
  const index = new LineIndex()
  const lines = index.starts
  let code = '', rows = [], fallback = null, nodes = 0
  let worker, pending, releaseTab = false, menuIndex = 0, menuAt = -1
  let awaitingSymbols = -1
  const lineHeight = 24, pad = 16
  const highlights = globalThis.CSS?.highlights

  // Look up the last item beginning at or before the given offset.
  function floor(entries, offset, start) {
    let lo = 0, hi = entries.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (start(entries[mid]) <= offset) lo = mid + 1
      else hi = mid
    }
    return lo - 1
  }

  const line = offset => floor(lines, offset, n => n)
  function part(offset) {
    if (fallback) return { node: fallback, start: 0 }
    const i = line(offset), pieces = index.rows[i].parts
    const item = pieces[floor(pieces, offset - lines[i], p => p.start)]
    return { node: item.node, start: lines[i] + item.start }
  }

  function range(start, end = start) {
    const a = part(start), b = end > start ? part(end - 1) : a
    const span = new Range()
    span.setStart(a.node, start - a.start)
    span.setEnd(b.node, end - b.start)
    return span
  }

  function paint(row) {
    const fragment = document.createDocumentFragment()
    const parts = []
    const text = row.text + (row.last ? (row.text ? '' : '\u200b') : '\n')
    const classes = row.classes
    nodes -= row.parts?.length ?? 0
    let start = 0
    while (start < text.length) {
      let end = start + 1
      const kind = classes?.[start] ?? 0
      if (!classes || nodes >= 16384) end = text.length
      else while (end < text.length && (classes[end] ?? 0) === kind) end++
      const node = document.createTextNode(text.slice(start, end))
      parts.push({ start, node })
      if (kind && nodes < 16384) {
        const token = document.createElement('span')
        token.className = 't' + kind
        token.append(node)
        fragment.append(token)
      } else fragment.append(node)
      nodes++
      start = end
    }
    row.parts = parts
    row.node.replaceChildren(fragment)
  }

  function patch() {
    const { removed, added, anchor } = index.update(code)
    if (code.length > 81919 || lines.length > 8192) {
      fallback = document.createTextNode(code)
      marks.replaceChildren(fallback)
      nodes = 0
      return
    }
    let fresh = added
    if (fallback) {
      fallback = null
      marks.replaceChildren()
      fresh = index.rows
      for (const row of fresh) row.parts = null
    } else {
      for (const row of removed) {
        nodes -= row.parts.length
        row.node.remove()
      }
    }
    const fragment = document.createDocumentFragment()
    for (const row of fresh) {
      row.node = document.createElement('span')
      paint(row)
      fragment.append(row.node)
    }
    marks.insertBefore(fragment, fresh === added ? anchor?.node ?? null : null)
  }

  function color() {
    if (pending || fallback || !code) return
    if (!worker) {
      try {
        worker = new Worker(import.meta.url, { type: 'module' })
      } catch { return }
      worker.onmessage = ({ data }) => {
        const job = pending
        pending = null
        const changed = index.apply(job, data ?? new Uint8Array(job.source.length))
        if (!fallback) {
          for (const row of changed) paint(row)
          sync()
          select()
          color()
        }
      }
      worker.onerror = () => {
        worker.terminate()
        worker = pending = null
      }
    }
    pending = index.pending()
    if (pending) worker.postMessage(pending.source)
  }

  function sync() {
    marks.scrollTop = gutter.scrollTop = source.scrollTop
    marks.scrollLeft = source.scrollLeft
  }

  function size() {
    marks.style.width = source.clientWidth + 'px'
    marks.style.height = source.clientHeight + 'px'
    sync()
    dismiss()
  }

  function refresh() {
    history.length = 0
    back.disabled = true
    rows = []
    code = source.value
    const oldCount = lines.length
    patch()
    if (oldCount !== lines.length) gutter.textContent = lines.map((_, i) => i + 1).join('\n')
    dismiss()
    sync()
    select()
    color()
  }

  function current() {
    const pos = source.selectionDirection === 'backward'
      ? source.selectionStart : source.selectionEnd
    const row = rows[floor(rows, pos, r => r.start)]
    return row && row.end >= pos ? row : null
  }

  function uses(row) {
    return row.definition < 0
      ? rows.filter(r => r.kind === 'builtin' && r.name === row.name)
      : rows.filter(r => r.definition === row.definition)
  }

  function select() {
    const pos = source.selectionDirection === 'backward'
      ? source.selectionStart : source.selectionEnd
    const n = line(pos), col = pos - lines[n] + 1
    $('caret').textContent = ja ? (n + 1) + ' 行 ' + col + ' 列' : 'Ln ' + (n + 1) + ', Col ' + col
    const row = current()
    $('definition').disabled = !row || row.definition < 0
    $('uses').disabled = !row || row.kind === 'unknown'
    if (menuAt !== pos) menu.hidden = true
    if (highlights) {
      highlights.delete('uses')
      if (row && row.kind !== 'unknown') {
        highlights.set('uses', new Highlight(...uses(row).map(r => range(r.start, r.end))))
      }
    }
  }

  function setSymbols(result) {
    rows = result
    select()
    if (rows.length && awaitingSymbols === source.selectionStart) complete()
  }

  function jump(start, end = start) {
    start = Math.max(0, Math.min(start, code.length))
    end = Math.max(start, Math.min(end, code.length))
    if (source.selectionStart !== start || source.selectionEnd !== end) {
      history.push([source.selectionStart, source.selectionEnd, source.scrollTop, source.scrollLeft])
      if (history.length > 64) history.shift()
      back.disabled = false
    }
    dismiss()
    source.focus({ preventScroll: true })
    source.setSelectionRange(start, end)
    source.scrollTop = pad + (line(start) + 0.5) * lineHeight - source.clientHeight / 2
    const x = range(start, end).getBoundingClientRect().left - marks.getBoundingClientRect().left
    if (x < 0 || x > source.clientWidth - 30) source.scrollLeft += x - 24
    sync()
    select()
  }

  back.onclick = () => {
    if (!history.length) return
    const [a, b, y, x] = history.pop()
    back.disabled = !history.length
    source.focus({ preventScroll: true })
    source.setSelectionRange(a, b)
    source.scrollTop = y
    source.scrollLeft = x
    sync()
    select()
  }

  function navigate(row, references) {
    dismiss()
    if (references && row && row.kind !== 'unknown') onUses(uses(row))
    else if (row && row.definition >= 0) jump(row.definition, row.definition + row.name.length)
    else notify(ja ? 'このファイルに定義がありません。' : 'No definition in this file.')
  }

  $('definition').onclick = () => navigate(current(), false)
  $('uses').onclick = () => navigate(current(), true)

  function dismiss() {
    awaitingSymbols = -1
    tip.hidden = menu.hidden = true
  }

  function anchor(box, rect) {
    const bounds = marks.getBoundingClientRect()
    box.hidden = false
    const x = Math.min(rect.left - bounds.left, source.clientWidth - box.offsetWidth - 4)
    let y = rect.bottom - bounds.top + 5
    if (y + box.offsetHeight > source.clientHeight) {
      y = rect.top - bounds.top - box.offsetHeight - 5
    }
    box.style.left = Math.max(4, x) + 'px'
    box.style.top = Math.max(4, y) + 'px'
  }

  // Measure the real glyphs, including tabs and multibyte text before a name.
  function hit({ clientX: x, clientY: y }) {
    let lo = 0, hi = rows.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      const row = rows[mid]
      const rect = range(row.start, row.end).getBoundingClientRect()
      if (y < rect.top || (y < rect.bottom && x < rect.left)) hi = mid
      else if (y >= rect.bottom || x >= rect.right) lo = mid + 1
      else return { row, rect }
    }
  }

  source.onmousemove = event => {
    if (!menu.hidden || event.buttons) return
    const match = hit(event)
    tip.hidden = true
    if (!match) return
    const { row, rect } = match
    tip.textContent = row.name + ' : ' + row.type
    if (row.definition >= 0) tip.append(' · L' + (line(row.definition) + 1))
    anchor(tip, rect)
  }

  source.onmouseleave = () => { tip.hidden = true }
  source.onmousedown = event => {
    dismiss()
    if (event.ctrlKey || event.metaKey) {
      const match = hit(event)
      if (match) {
        event.preventDefault()
        navigate(match.row, false)
      }
    }
  }

  // Keep edits in the textarea's native undo history where supported.
  function replace(start, end, value) {
    dismiss()
    source.focus({ preventScroll: true })
    source.setSelectionRange(start, end)
    if (document.execCommand?.('insertText', false, value)) return
    source.setRangeText(value, start, end, 'end')
    source.dispatchEvent(new Event('input', { bubbles: true }))
  }

  function indent(less) {
    const a = source.selectionStart, b = source.selectionEnd
    if (!less && a === b) return replace(a, b, '  ')
    const start = lines[line(a)], end = b > a && code[b - 1] === '\n' ? b - 1 : b
    const block = code.slice(start, end)
    const result = less ? block.replace(/^( {1,2}|\t)/gm, '') : block.replace(/^/gm, '  ')
    if (result === block) return
    replace(start, end, result)
    if (a !== b) source.setSelectionRange(start, start + result.length)
  }

  function choice(i) {
    const items = menu.children
    if (!items.length) return
    items[menuIndex]?.classList.remove('active')
    menuIndex = (i + items.length) % items.length
    const item = items[menuIndex]
    item.classList.add('active')
    if (item.offsetTop < menu.scrollTop) menu.scrollTop = item.offsetTop
    const bottom = item.offsetTop + item.offsetHeight
    if (bottom > menu.scrollTop + menu.clientHeight) menu.scrollTop = bottom - menu.clientHeight
  }

  function complete() {
    dismiss()
    const pos = source.selectionStart
    let start = pos, end = pos
    while (start > 0 && /[a-z_0-9]/.test(code[start - 1])) start--
    while (end < code.length && /[a-z_0-9]/.test(code[end])) end++
    const prefix = code.slice(start, pos)
    const found = new Map()
    // Prefer locals in this function, then file declarations and primitives.
    let scope = 0
    for (const r of rows) {
      if (r.start > pos) break
      if (r.kind === 'function' && r.definition === r.start) scope = r.start
    }
    for (const r of rows) {
      if (r.start !== r.definition || !r.name.startsWith(prefix)) continue
      if (['local', 'parameter'].includes(r.kind) && (r.start < scope || r.start >= start)) continue
      found.set(r.name, r.type)
    }
    for (const word of words) if (word.startsWith(prefix) && !found.has(word)) found.set(word, '')
    if (!rows.length) awaitingSymbols = pos
    if (!found.size) return notify(ja ? '補完候補がありません。' : 'No completions.')
    menuAt = pos
    menu.replaceChildren()
    for (const [name, type] of found) {
      const button = document.createElement('button')
      button.tabIndex = -1
      button.textContent = name
      if (type) {
        const hint = document.createElement('small')
        hint.textContent = type
        button.append(hint)
      }
      button.onmousedown = event => event.preventDefault()
      button.onclick = () => replace(start, end, name)
      menu.append(button)
      if (menu.children.length === 64) break
    }
    anchor(menu, range(pos).getBoundingClientRect())
    choice(0)
  }

  source.onkeydown = event => {
    if (event.isComposing || event.keyCode === 229) return
    const { key, ctrlKey, metaKey, altKey, shiftKey } = event
    const passTab = releaseTab
    releaseTab = false
    const mod = ctrlKey || metaKey
    let action
    if (mod && key === 'Enter') action = () => { dismiss(); onRun() }
    else if (mod && key === ' ') action = complete
    else if (key === 'F12') action = () => navigate(current(), shiftKey)
    else if (altKey && key === 'ArrowLeft' && history.length) action = () => back.click()
    else if (key === 'Escape') action = () => { releaseTab = menu.hidden; dismiss() }
    else if (!menu.hidden && key === 'ArrowDown') action = () => choice(menuIndex + 1)
    else if (!menu.hidden && key === 'ArrowUp') action = () => choice(menuIndex - 1)
    else if (!menu.hidden && (key === 'Enter' || key === 'Tab')) {
      action = () => menu.children[menuIndex].click()
    } else if (!mod && !altKey && key === 'Tab' && !passTab) action = () => indent(shiftKey)
    else if (!mod && !altKey && key === 'Enter') {
      const a = source.selectionStart, b = source.selectionEnd
      const prefix = code.slice(lines[line(a)], a)
      const pad = prefix.match(/^[ \t]*/)[0] + (/(?:\(|:=)\s*$/.test(prefix) ? '  ' : '')
      if (pad) action = () => replace(a, b, '\n' + pad)
    }
    if (action) {
      event.preventDefault()
      action()
    }
  }

  source.oninput = () => {
    refresh()
    onEdit()
  }
  source.onblur = dismiss
  source.onscroll = () => { dismiss(); sync() }
  source.onselect = source.onkeyup = source.onclick = select
  source.addEventListener('selectionchange', select)
  window.addEventListener('resize', size)
  if (globalThis.ResizeObserver) new ResizeObserver(size).observe(source)
  refresh()
  size()
  return { refresh, setSymbols, jump }
}
