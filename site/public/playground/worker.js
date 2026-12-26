// One action per worker. The page owns the 10 s deadline and the Stop button.
// Only the tool named by the UI receives the editor buffer. Only Run calls it.
'use strict'

const encoder = new TextEncoder()
const decoder = new TextDecoder()
const outputLimit = new Error('Output limit reached')
const success = { ok: true, diagnostics: [], output: '' }

async function asset(name) {
  const response = await fetch('./wasm/' + name, { redirect: 'error' })
  if (!response.ok) throw new Error('Cannot load ' + name)
  return response
}

async function tool(name) {
  const response = await asset(name + '.wasm')
  return WebAssembly.compile(await response.arrayBuffer())
}

// The S0 wasm1 ABI has two byte streams and no access to the browser.
function invoke(module, bytes, limit) {
  const result = new Uint8Array(limit)
  let cursor = 0
  let used = 0
  const read = () => cursor < bytes.length ? bytes[cursor++] : -1
  const write = byte => {
    if (used === limit) throw outputLimit
    result[used++] = byte
  }
  let error
  try {
    new WebAssembly.Instance(module, { env: { read, write } }).exports.run()
  } catch (caught) {
    error = caught.message || String(caught)
  }
  return { bytes: result.slice(0, used), error }
}

async function diagnostics(replies, program) {
  const [locator, table] = await Promise.all([tool('locate'), asset('codes.txt')])
  const rows = (await table.text()).split('\n').map(row => row.split('\t'))
  return replies.map(reply => {
    const input = new Uint8Array(reply.length + program.length)
    input.set(reply)
    input.set(program, reply.length)
    const location = invoke(locator, input, 256)
    if (location.error) throw new Error('Unrecognized compiler diagnostic')
    const where = JSON.parse(decoder.decode(location.bytes))
    const [, title, hint] = rows.find(row => row[0] === where.code) || []
    return { ...where, message: title ? title + '. ' + hint : where.code }
  })
}

async function perform({ action, source, input = '' }) {
  const program = encoder.encode(source)
  const stdin = encoder.encode(input)
  if (program.length > 81919) throw new Error('Source limit is 81,919 bytes')
  if (stdin.length > 65536) throw new Error('Input limit is 65,536 bytes')

  if (['format', 'symbols', 'lint'].includes(action)) {
    const limit = action === 'lint' ? 65536 : 262144
    const result = invoke(await tool(action), program, limit)
    if (result.error) throw new Error(action + ' failed: ' + result.error)
    const output = decoder.decode(result.bytes)
    if (action !== 'lint') return { ...success, output }
    const lines = output.split('\n').filter(Boolean)
    const replies = lines.slice(0, 100).map(line => encoder.encode(line + '\n'))
    const warnings = replies.length ? await diagnostics(replies, program) : []
    return { ...success, total: lines.length, diagnostics: warnings }
  }

  if (!['check', 'compile', 'run'].includes(action)) throw new Error('Unknown action')
  const image = invoke(await tool('compiler'), program, 327684)
  if (image.error) {
    const [issue] = await diagnostics([image.bytes], program)
    // C0 looks for main only after checking the entire compilation unit.
    if (issue.code === 'E22' && action !== 'run') return { ...success, fragment: true }
    return { ok: false, diagnostics: [issue], error: issue.message, output: '' }
  }
  const b0 = image.bytes
  if (action === 'check') return { ...success, b0 }

  const lowered = invoke(await tool('backend'), b0, 2097152)
  if (lowered.error) throw new Error('WebAssembly backend: ' + lowered.error)
  const wasm = lowered.bytes
  const module = await WebAssembly.compile(wasm)
  if (action === 'compile') return { ...success, b0, wasm }
  const { bytes, error } = invoke(module, stdin, 65536)
  return {
    ok: !error, error, diagnostics: [], b0, wasm,
    output: decoder.decode(bytes), written: bytes.length
  }
}

self.onmessage = async event => {
  try {
    const reply = await perform(event.data)
    const transfers = [reply.b0, reply.wasm].filter(Boolean).map(bytes => bytes.buffer)
    self.postMessage(reply, transfers)
  } catch (error) {
    self.postMessage({ ok: false, error: String(error), diagnostics: [], output: '' })
  }
}
