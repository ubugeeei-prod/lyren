// The S0 scanner resets at each LF, including inside unfinished literals.
// offsets and classes here are in JavaScript string and DOM units.
const encode = new TextEncoder()

export function tokenize(module, source) {
  const input = encode.encode(source)
  if (input.length > 81919) throw RangeError('S0 source exceeds 81,919 bytes')
  const classes = new Uint8Array(source.length)
  let cursor = 0, byte = 0, unit = 0
  const read = () => input[cursor++] ?? -1
  const write = kind => {
    const lead = input[byte++]
    if ((lead & 192) === 128) return
    classes[unit++] = kind
    if (lead >= 240) classes[unit++] = kind
  }
  new WebAssembly.Instance(module, { env: { read, write } }).exports.run()
  if (byte !== input.length || unit !== source.length) throw Error('Invalid token stream')
  return classes
}

// Undo and redo often revisit exactly the same row. Bound both entry count
// and retained text. Transfer a copy so the cached buffer stays attached.
export function createTokenizer(module) {
  const recent = new Map()
  return source => {
    if (source.length > 512) return tokenize(module, source)
    if (recent.has(source)) return recent.get(source).slice()
    const result = tokenize(module, source)
    if (recent.size === 32) recent.delete(recent.keys().next().value)
    recent.set(source, result.slice())
    return result
  }
}

// Preserve line identities around one contiguous edit. If a line becomes
// the last line, or ceases to be, its displayed line break also changes.
export class LineIndex {
  rows = []
  starts = []

  update(source) {
    const text = source.split('\n')
    const old = this.rows
    const limit = Math.min(text.length, old.length)
    let from = 0
    while (from < limit && text[from] === old[from].text) from++
    if (from && from === limit && text.length !== old.length) from--
    let end = text.length, stop = old.length
    while (end > from && stop > from && text[end - 1] === old[stop - 1].text) {
      end--
      stop--
    }
    const removed = old.slice(from, stop)
    for (const row of removed) row.active = false
    const added = text.slice(from, end).map((value, i) => ({
      text: value, active: true, last: from + i === text.length - 1, classes: null
    }))
    const anchor = old[stop]
    this.rows = old.slice(0, from).concat(added, old.slice(stop))
    let offset = from ? this.starts[from - 1] + text[from - 1].length + 1 : 0
    this.starts.length = text.length
    for (let i = from; i < text.length; i++) {
      this.starts[i] = offset
      offset += text[i].length + 1
    }
    return { removed, added, anchor }
  }

  // Combine outstanding edits into one worker transfer. Separate the pieces
  // with LF, so even nonadjacent dirty lines have the same lexical context.
  pending() {
    const rows = this.rows.filter(row => !row.classes)
    if (!rows.length) return null
    return { rows, source: rows.map(row => row.text).join('\n') }
  }

  // A late worker response is useful for lines still present, even when
  // surrounding text was edited while the worker was running.
  apply(job, classes) {
    if (classes.length !== job.source.length) throw Error('Invalid highlight reply')
    let start = 0
    const updated = []
    for (const row of job.rows) {
      const end = start + row.text.length
      if (row.active) {
        row.classes = classes.slice(start, end)
        updated.push(row)
      }
      start = end + 1
    }
    return updated
  }
}
