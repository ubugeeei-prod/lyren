import {connect} from './insight.js'
import {showBinary, hideBinary} from './binary.js'

const $ = id => document.getElementById(id)
const lang = document.documentElement.lang
const t = (en, ja) => lang === 'ja' ? ja : en
const source = $('source')
const example = $('example')
const stdin = $('stdin')
const out = $('out')
const status = $('message')
const tabs = [...$('tabs').children]
const run = $('run')
const runLabel = run.textContent
const counters = tabs[2]
const link = document.querySelector('.lang')
const state = {
  view: 'types', output: null, problems: [], artifact: null, symbols: [],
  references: null, running: false, failure: '', symbolError: '', version: 0
}
const editor = connect({
  onEdit: () => changed(),
  onRun: () => run.click(),
  onUses(rows) { state.references = rows; panel('types') },
  notify
})

function notify(message, failed = false) {
  status.textContent = message
  status.classList.toggle('warn', failed)
}
function element(tag, cls, label) {
  const node = document.createElement(tag)
  node.className = cls
  node.textContent = label
  return node
}
function caption(text) {
  out.append(element('p', 'cap', text))
}
function row(data, heading, body, loc) {
  const button = element('button', 'row', '')
  button.append(element('span', 'location', loc), element('span','name',heading),
    element('span','annotation', body))
  button.onclick = () => editor.jump(data.start, data.end)
  out.append(button)
}
function renderTypes() {
  const refs = state.references
  if (refs) {
    const back = element('button', 'back', t('← All definitions', '← 定義の一覧'))
    back.onclick = () => { state.references = null; panel('types') }
    out.append(back)
    caption(t('Occurrences', '出現箇所') + ' · ' + refs.length)
  } else {
    caption(t('Inferred types · select a name to jump', '推論された型 · 名前を選ぶと定義に移動します'))
  }
  const rows = refs || state.symbols.filter(r => r.start === r.definition)
  const code = source.value
  const starts = [0]
  for (let i = 0; i < code.length; i++) if (code[i] === '\n') starts.push(i+1)
  let line = 0
  for (const r of rows) {
    while (starts[line + 1] <= r.start) line++
    const text = refs ? code.slice(starts[line], starts[line + 1]).trim() : r.type
    row(r, r.name, text, String(line + 1).padStart(2, '0'))
  }
  if (!rows.length) caption(state.symbolError || t('No definitions indexed.', '定義が見つかりません。'))
}
function panel(view = state.view) {
  state.view = view
  for (const tab of tabs) tab.setAttribute('aria-pressed', tab.dataset.view === view)
  hideBinary()
  out.replaceChildren()
  out.scrollTop = out.scrollLeft = 0
  if (view === 'types') return renderTypes()
  if (view === 'output') {
    if (state.output === null) {
      caption(state.running ? t('Running…', '実行中…') :
        t('Run to see standard output.   ⌘ / Ctrl + Enter', 'Run で実行すると、ここに標準出力が表示されます。'))
    } else {
      caption(t('Standard output','標準出力') + ' · ' + state.written + ' B')
      out.append(element('pre','stdout',state.output))
    }
    if (state.failure) out.append(element('p','warn',state.failure))
  } else if (view === 'errors') {
    if (!state.problems.length) caption(state.failure || t('No problems reported.', '検出された問題はありません。'))
    for (const p of state.problems) row(p, p.code, p.message, p.line + ':' + p.column)
  } else {
    showBinary(view, state.artifact)
  }
}
for (const tab of tabs) tab.onclick = () => {
  state.references = null
  panel(tab.dataset.view)
}
function problems(rows) {
  state.problems = rows
  counters.textContent = 'Problems' + (rows.length ? ' ' + rows.length : '')
  counters.classList.toggle('warn', !!rows.length)
}

// Every request gets a fresh worker. A pending request has no right to publish
// after editing, loading another example or explicitly stopping the program.
const jobs = new Map()
function stop(slot) {
  jobs.get(slot)?.()
  if (slot === 'main') {
    state.running = false
    run.textContent = runLabel
  }
}
function request(action, slot = 'main') {
  stop(slot)
  return new Promise(resolve => {
    let worker, timer
    function finish(data) {
      jobs.delete(slot)
      clearTimeout(timer)
      worker?.terminate()
      resolve(data)
    }
    function fail(error) { finish({ok:false, error, diagnostics:[]}) }
    try {
      jobs.set(slot, () => finish(null))
      worker = new Worker('/playground/worker.js')
      timer = setTimeout(() => fail(t('Timed out after 10 seconds.', '10 秒で処理を停止しました。')), 10000)
      worker.onmessage = e => finish(e.data)
      worker.onerror = worker.onmessageerror = () => fail(t('Worker failed.', 'ワーカーを起動できませんでした。'))
      worker.postMessage({action, source:source.value, input:action === 'run' ? stdin.value : ''})
    } catch (error) { fail(String(error)) }
  })
}
async function index(version) {
  const result = await request('symbols','symbols')
  if (!result || version !== state.version) return
  state.symbolError = result.error || ''
  state.symbols = (result.output || '').split('\n').filter(Boolean).map(text => {
    const [a,b,d,kind,type] = text.split('\t')
    return {start:+a,end:+b,definition:+d,kind,type,name:source.value.slice(+a,+b)}
  })
  editor.setSymbols(state.symbols)
  if (state.view === 'types') panel()
}
let compileTimer, indexTimer
function changed(reset = false) {
  const version = ++state.version
  clearTimeout(compileTimer)
  clearTimeout(indexTimer)
  stop('main')
  stop('symbols')
  state.symbols = []
  state.symbolError = t('Indexing…', '解析中…')
  state.references = state.artifact = state.output = null
  state.failure = ''
  problems([])
  if (reset) editor.refresh()
  editor.setSymbols([])
  panel()
  notify(t('Checking…','検査中…'))
  indexTimer = setTimeout(() => index(version), reset ? 0 : 130)
  compileTimer = setTimeout(() => act('compile'), reset ? 0 : 330)
}
async function act(action) {
  clearTimeout(compileTimer)
  const version = state.version
  const start = performance.now()
  const response = request(action)
  state.failure = ''
  if (action === 'run') {
    state.running = true
    run.textContent = t('■ Stop', '■ 停止')
    state.output = null
    panel('output')
  }
  notify(action === 'run' ? t('Running…','実行中…') : t('Working…','処理中…'))
  const result = await response
  if (!result || version !== state.version) return
  stop('main')
  const duration = ' · ' + Math.round(performance.now() - start) + ' ms'
  if (result.b0 && (result.wasm || !state.artifact)) state.artifact = result
  if (action === 'run' && result.written != null) {
    state.output = result.output
    state.written = result.written
  }
  if (action === 'format' && result.ok) {
    if (result.output === source.value) return notify(t('Already formatted.', '整形済みです。'))
    const position = source.selectionStart
    source.setRangeText(result.output, 0, source.value.length, 'start')
    source.setSelectionRange(position,position)
    changed(true)
    return
  }
  problems(result.diagnostics)
  if (!result.ok) {
    state.failure = result.error
    notify(result.diagnostics[0]?.code || t('Stopped', '停止しました'),true)
    if (action === 'compile' && state.view === 'types') return
    panel(action === 'run' && !result.diagnostics.length ? 'output' : 'errors')
    return
  }
  if (action === 'lint') {
    notify('Lint · ' + result.total + duration)
    return panel('errors')
  }
  if (action === 'check') panel('errors')
  else if (state.view !== 'types' || action === 'run') panel()
  const label = result.fragment ? t('Checked · no main','検査済み · main なし') :
    action === 'run' ? t('Finished','実行完了') : t('Checked', '検査済み')
  notify(label + duration)
}
run.onclick = () => {
  if (!state.running) return act('run')
  stop('main')
  notify(t('Stopped','停止しました'))
  panel()
}
for (const action of ['check','format','lint']) $(action).onclick = () => act(action)
stdin.oninput = () => {
  if (state.running) run.click()
  state.output = null
  if (state.view === 'output') panel()
}
$('shortcuts').onclick = () => $('help').showModal()

// Keep source and input in a fragment. The origin receives neither in the URL.
function fragment() {
  return '#' + new URLSearchParams({code:source.value,input:stdin.value})
}
$('share').onclick = () => {
  $('url').value = location.origin + location.pathname + fragment()
  $('copy').textContent = t('Copy','コピー')
  $('sharebox').showModal()
  $('url').select()
}
$('copy').onclick = async () => {
  $('url').select()
  try {
    await navigator.clipboard.writeText($('url').value)
    $('copy').textContent = t('Copied','コピーしました')
  } catch {
    $('copy').textContent = t('Press Ctrl / ⌘ + C','Ctrl / ⌘ + C でコピー')
  }
}
link.addEventListener('click', () => { link.hash = fragment() })

const inputs = {
  uppercase:'hello, playground\n', count:'one two\nthree\n',
  frames:'5:hello,5:lyren,\n12:cut short,', postfix:'3 4 + 2 *\n10 2 - 4 /\n7 0 /\n1 +\n2 3\n'
}
const examples = {
  uppercase:t('Uppercase','大文字に変換'), count:t('Word count','単語を数える'),
  frames:t('Framed input','フレームの読み取り'), clauses:t('Clauses','パターンと節'),
  identifiers:t('Identifiers','識別子'), postfix:t('Postfix calculator','逆ポーランド記法の電卓'),
  tree:t('Tree','木構造'), example:t('Byte output','バイト出力'), unknown:t('Unknown name · error','未定義の名前 · エラー')
}
function group(title, items) {
  const group = document.createElement('optgroup')
  group.label = title
  for (const [key,name] of items) group.append(new Option(name,key))
  example.append(group)
}
async function file(name) {
  const response = await fetch('/playground/examples/' + name)
  if (!response.ok) throw Error(t('Could not load example.', 'サンプルを読み込めません。'))
  return response.text()
}
const params = new URLSearchParams(location.hash.slice(1))
let original
let active
let ticket = 0
function load([code,input]) {
  source.value = code
  stdin.value = input
  source.setSelectionRange(0,0)
  source.scrollTop = source.scrollLeft = 0
  changed(true)
}
function unsaved() {
  return original && (source.value !== original[0] || stdin.value !== original[1])
}
function discard() {
  return !unsaved() || confirm(t('Discard your edits?', '編集を破棄しますか？'))
}
async function choose(name) {
  if (!discard()) { example.value = active; return }
  const id = ++ticket
  source.readOnly = stdin.readOnly = true
  try {
    const values = name === 'shared' ? [params.get('code'),params.get('input') || ''] :
      await Promise.all([file(name+'.lyr'), Object.hasOwn(examples,name) ? inputs[name] || '' : file(name+'.in')])
    if (id !== ticket) return
    original = values
    active = example.value = name
    history.replaceState(null,'',location.pathname + (name === 'shared' ? location.hash : '?example=' + name))
    load(values)
  } catch (error) {
    if (id === ticket) {
      example.value = active || name
      notify(error.message,true)
    }
  } finally {
    if (id === ticket) source.readOnly = stdin.readOnly = false
  }
}
$('reset').onclick = () => {
  if (original && discard()) load(original)
  else if (!original) choose(example.value)
}
example.onchange = () => choose(example.value)
group(t('Examples','サンプル'),Object.entries(examples))
try {
  const items = await (await fetch('/playground/examples/index.json')).json()
  group(t('Tutorial','チュートリアル'),items.filter(i => i.section === 'tutorial').map(i => [i.slug,i[lang]]))
} catch { notify(t('Tutorial unavailable.','チュートリアルを読み込めません。'),true) }
if (params.has('code')) {
  example.append(new Option(t('Shared program','共有されたプログラム'),'shared'))
  choose('shared')
} else {
  const name = new URLSearchParams(location.search).get('example')
  choose([...example.options].some(o => o.value === name) ? name : 'uppercase')
}
