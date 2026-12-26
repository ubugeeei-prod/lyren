// x86 and B0 use the same page numbers, so switching tabs preserves the block.
const $ = id => document.getElementById(id)
const bar = document.querySelector('.binbar')
const out = $('out')
const page = $('page')
const prev = $('prev')
const next = $('next')
const save = $('save')
const ja = document.documentElement.lang === 'ja'
const addresses = new WeakMap()
let session

function close() {
  if (!session) return
  clearTimeout(session.timer)
  session.worker.terminate()
  session = null
}

export function hideBinary() {
  close()
  bar.hidden = true
}

function busy(message) {
  page.disabled = prev.disabled = next.disabled = save.disabled = true
  out.textContent = message
}

function fail(job, message) {
  if (session !== job) return
  hideBinary()
  out.textContent = message
}

function request(job, index, open) {
  if (!job || session !== job || job.timer) return
  busy(ja ? 'コードを読み込み中…' : 'Loading code…')
  job.timer = setTimeout(() => fail(job, ja ? '表示がタイムアウトしました。'
    : 'Listing timed out.'), 10000)
  job.worker.postMessage({ page: index, ...open })
}

function showPage(job, reply) {
  if (session !== job) return
  clearTimeout(job.timer)
  job.timer = null
  if (reply.error) return fail(job, reply.error)
  const { view } = job
  const { page: index, pages, bytes, count, text } = reply
  if (bytes) {
    job.bytes = bytes
    const options = document.createDocumentFragment()
    for (let i = 0; i < pages; i++) {
      const from = i * 64
      const range = view === 'wasm' ? '0x' + (i * 1024).toString(16)
        : 'B0 ' + from + '–' + (Math.min(count, from + 64) - 1)
      options.append(new Option(range, String(i)))
    }
    page.replaceChildren(options)
  }
  if (view !== 'wasm') addresses.set(job.b0, index)
  page.selectedIndex = index
  prev.disabled = index === 0
  next.disabled = index + 1 === pages
  page.disabled = pages < 2
  save.disabled = false
  let title = view === 'asm' ? 'Linux x86-64 · ELF' : view === 'b0' ? 'B0' : 'Wasm'
  title += ' · ' + job.bytes.length.toLocaleString() + ' B'
  if (view === 'asm') title += ja ? ' · NOP 省略' : ' · NOP padding omitted'
  const pre = document.createElement('pre')
  pre.className = 'listing'
  pre.append(title + '\n\n')
  for (const line of text.trimEnd().split('\n')) {
    const parts = line.match(/^([\da-f]+)( +)(\S+)(.*)$/)
    if (!parts) {
      pre.append(line + '\n')
      continue
    }
    const address = document.createElement('span')
    address.className = 'addr'
    address.textContent = parts[1]
    const op = document.createElement('span')
    op.className = view === 'wasm' ? 'hex' : 'op'
    op.textContent = parts[3]
    pre.append(address, parts[2], op, parts[4] + '\n')
  }
  out.replaceChildren(pre)
  out.scrollTop = out.scrollLeft = 0
}

export function showBinary(view, artifact) {
  hideBinary()
  if (!artifact?.b0) {
    out.textContent = ja ? 'Run でプログラムをビルドしてください。'
      : 'Run a complete program to inspect its generated code.'
    return
  }
  const { b0, wasm } = artifact
  const index = view === 'wasm' ? 0 : addresses.get(b0) ?? 0
  try {
    const worker = new Worker('/playground/binary_worker.js')
    const job = { worker, view, b0 }
    session = job
    worker.onmessage = event => showPage(job, event.data)
    worker.onerror = () => fail(job, ja ? '表示に失敗しました。' : 'Listing failed.')
    page.replaceChildren()
    bar.hidden = false
    request(job, index, { view, b0, wasm: view === 'wasm' ? wasm : undefined })
  } catch (error) {
    hideBinary()
    out.textContent = String(error)
  }
}

prev.onclick = () => request(session, page.selectedIndex - 1)
next.onclick = () => request(session, page.selectedIndex + 1)
page.onchange = () => request(session, page.selectedIndex)
save.onclick = () => {
  if (!session?.bytes) return
  const link = document.createElement('a')
  const ext = session.view === 'asm' ? 'elf' : session.view
  const type = ext === 'wasm' ? 'application/wasm' : 'application/octet-stream'
  link.href = URL.createObjectURL(new Blob([session.bytes], { type }))
  link.download = 'main.' + ext
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
