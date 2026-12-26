// Run after building the site. LYREN_BENCH=1 also prints medians.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { LineIndex, tokenize, createTokenizer } from '../../lyren/std/web/highlight.js'

const wasm = new WebAssembly.Module(readFileSync(
  process.env.LYREN_TOKENS_WASM ?? new URL('../public/playground/wasm/tokens.wasm', import.meta.url)
))

function apply(index, source) {
  const patch = index.update(source)
  const job = index.pending()
  if (job) index.apply(job, tokenize(wasm, job.source))
  return { patch, job }
}

function combined(index) {
  const out = []
  index.rows.forEach((row, i) => {
    assert.equal(row.active, true)
    assert.equal(row.last, i === index.rows.length - 1)
    assert.equal(index.starts[i], out.length)
    assert.equal(row.text.length, row.classes.length)
    out.push(...row.classes)
    if (!row.last) out.push(0)
  })
  return Uint8Array.from(out)
}

test('only changed lines are scanned and old worker replies cannot paint replaced rows', () => {
  const index = new LineIndex()
  index.update('let x\nlet y\nlet z')
  const first = index.pending()
  const [left, , right] = first.rows
  index.update('let x\n// 新しい\nlet z')
  assert.deepEqual(index.apply(first, tokenize(wasm, first.source)), [left, right])
  const edit = index.pending()
  assert.equal(edit.source, '// 新しい')
  index.apply(edit, tokenize(wasm, edit.source))
  assert.equal(index.pending(), null)
  const source = 'let x\nlet z'
  const result = apply(index, source)
  assert.equal(result.job, null)
  assert.deepEqual(index.rows, [left, right])
  assert.deepEqual(combined(index), tokenize(wasm, source))
})

test('UTF-16 ranges include both surrogate units and preserve keyword boundaries', () => {
  const text = 'let a := "琴𠮷" // hi\r\nu32 let_more'
  const kinds = tokenize(wasm, text)
  assert.equal(kinds.length, text.length)
  assert.deepEqual([...kinds.slice(0, 4)], [1, 1, 1, 0])
  const pos = text.indexOf('琴')
  assert.deepEqual([...kinds.slice(pos, pos + 4)], [4, 4, 4, 4])
  assert.equal(kinds[text.indexOf('hi')], 5)
  assert.equal(kinds[text.indexOf('u32')], 2)
  assert.equal(kinds[text.lastIndexOf('let')], 0)
  assert.throws(() => tokenize(wasm, '琴'.repeat(27307)), RangeError)
})

test('incremental matches whole-file after 512 seeded Unicode insertions and deletions', () => {
  let seed = 812831
  const random = n => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed % n
  }
  let text = 'let r := "quote\\\n// test\n'
  const index = new LineIndex()
  const inserts = ['𠮷', '\r\n', '\n', '\n\n', '"', 'let', ' // ', 'λ', '漢',
    '\\', 'true', ' ', 'b', '\udc00', '\ud800', '1', '', '->', 'u32', '\0']
  for (let i = 0; i < 512; i++) {
    const from = random(text.length + 1)
    const insert = inserts[random(inserts.length)]
    text = text.slice(0, from) + insert + text.slice(from + random(4))
    apply(index, text)
    assert.equal(index.rows.map(r => r.text).join('\n'), text)
    assert.deepEqual(combined(index), tokenize(wasm, text), 'edit ' + i)
  }
})

if (process.env.LYREN_BENCH === '1') {
  test('warm single-line edit, including line diff, encoding, Wasm and class update', t => {
    const row = 'let observe := | (n : u32) -> n + 42  // プレイグラウンド'
    const source = (row + '\n').repeat(Math.floor(60000 / Buffer.byteLength(row + '\n')))
    const mid = source.indexOf('42', source.length >> 1)
    const other = source.slice(0, mid) + '43' + source.slice(mid + 2)
    const index = new LineIndex()
    apply(index, source)
    const full = [], edits = []
    const median = values => values.sort((a,b) => a-b)[values.length >> 1]
    for (let i = 0; i < 36; i++) {
      const text = i % 2 ? source : other
      const start = performance.now()
      const all = tokenize(wasm, text)
      const middle = performance.now()
      const { job } = apply(index, text)
      const stop = performance.now()
      assert.equal(job.rows.length, 1)
      assert.equal(Buffer.byteLength(job.source), Buffer.byteLength(row))
      assert.deepEqual(combined(index), all)
      if (i >= 5) {
        full.push(middle - start)
        edits.push(stop - middle)
      }
    }
    t.diagnostic(JSON.stringify({
      node: process.version, samples: full.length, lines: index.rows.length,
      fullBytes: Buffer.byteLength(source), editBytes: Buffer.byteLength(row),
      wholeMs: median(full), editMs: median(edits)
    }))
  })
}

test('undo cache survives transfer and distinguishes equal-width edits', () => {
  const scan = createTokenizer(wasm)
  const first = scan('let x')
  structuredClone(first, { transfer: [first.buffer] })
  assert.equal(first.byteLength, 0)
  assert.deepEqual(scan('let x'), tokenize(wasm, 'let x'))
  assert.notDeepEqual(scan('get x'), scan('let x'))
})

test('Playground edits retain untouched DOM and recover from the plain-text fallback', () => {
  class Node {
    constructor(value = '') { this.value = value; this.children = []; this.style = {} }
    get textContent() { return this.value + this.children.map(c => c.textContent).join('') }
    set textContent(value) { this.value = value }
    append(child) { this.insertBefore(child, null) }
    insertBefore(child, anchor) {
      const pos = anchor ? this.children.indexOf(anchor) : this.children.length
      const entries = child.fragment ? child.children : [child]
      this.children.splice(pos, 0, ...entries)
      for (const el of entries) el.parent = this
    }
    replaceChildren(child) { this.children = []; if (child) this.append(child) }
    remove() { this.parent.children.splice(this.parent.children.indexOf(this), 1) }
    addEventListener() {}
  }
  const nodes = {}
  const get = id => nodes[id] ??= new Node()
  const document = {
    getElementById: get, querySelector: get, documentElement: { lang: 'ja' },
    createTextNode: value => new Node(value), createElement: () => new Node(),
    createDocumentFragment: () => Object.assign(new Node(), { fragment: true })
  }
  const requests = []
  class Worker {
    postMessage(source) {
      requests.push(() => this.onmessage({ data: tokenize(wasm, source) }))
    }
  }
  const source = get('source'), marks = get('marks')
  source.value = 'let a := 1\nlet b := 2\nlet c := 3\n'
  source.selectionStart = source.selectionEnd = 0
  const path = new URL('../public/playground/insight.js', import.meta.url)
  const script = readFileSync(path, 'utf8').replace(/^import .*$/m, '')
    .replace('export function connect', 'function connect').replace('import.meta.url', '""')
  const context = { document, window: new Node(), Worker, LineIndex, createTokenizer }
  runInNewContext(script, context)
  const controls = context.connect({})
  const edit = text => { source.value = text; controls.refresh() }
  requests.shift()()
  const first = marks.children[0], third = marks.children[2]
  edit('let a := 1\n// 琴\nlet c := 3\n')
  edit('let a := 1\n// 𠮷\nlet c := 3\n')
  while (requests.length) requests.shift()()
  assert.equal(marks.textContent, source.value + '\u200b')
  assert.equal(first, marks.children[0])
  assert.equal(third, marks.children[2])
  assert.equal(marks.children[1].children[0].className, 't5')
  edit('a\n'.repeat(9000))
  assert.equal(marks.textContent, source.value)
  edit('let x := 2')
  requests.shift()()
  assert.equal(marks.textContent, source.value)
})
