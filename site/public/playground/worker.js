// One action per worker. The page owns the 10 s deadline and the Stop button.
// actions.lyr owns the job. The binary worker shares tool, invoke and decoder.
'use strict'

const encoder = new TextEncoder()
const decoder = new TextDecoder()
const outputLimit = new Error('Output limit reached')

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
function invoke(module, bytes, limit, tail = []) {
  const result = new Uint8Array(limit)
  let cursor = 0
  let used = 0
  let next = 0
  const read = () => {
    while (cursor === bytes.length) {
      if (next === tail.length) return -1
      bytes = tail[next++]
      cursor = 0
    }
    return bytes[cursor++]
  }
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

// Only actions.wasm supplies commands. Tool output, including program output,
// is data and can never supply a command or select an asset.
function dispatch(module, step, failed, n, m, parts) {
  const header = new Uint8Array(10)
  const fields = new DataView(header.buffer)
  header[0] = step
  header[1] = failed
  fields.setUint32(2, n, true)
  fields.setUint32(6, m, true)
  // Room for an escaped locator input of up to 82,000 bytes and its envelope.
  const result = invoke(module, header, 524288, parts)
  if (result.error) throw new Error(result.error)
  return JSON.parse(decoder.decode(result.bytes))
}

async function batch(actions, command, input) {
  const { tool: name, asset: file, prefixes, limit, next, total } = command
  const [module, response] = await Promise.all([tool(name), asset(file)])
  const table = new Uint8Array(await response.arrayBuffer())
  const parts = [table]
  for (const prefix of prefixes) {
    const result = invoke(module, encoder.encode(prefix), limit, [input])
    if (result.error) return dispatch(actions, next, 1, total, 0, [])
    parts.push(result.bytes)
  }
  return dispatch(actions, next, 0, total, table.length, parts)
}

async function perform({ action, source, input = '' }) {
  const program = encoder.encode(source)
  const stdin = encoder.encode(input)
  const buffers = { source: program, stdin }
  const name = encoder.encode(typeof action === 'string' ? action : '')
  const actions = await tool('actions')
  let command = dispatch(actions, 0, 0, program.length, stdin.length, [name])
  let result
  for (;;) {
    const { fail, detail, reply, attach, compile, save, limit } = command
    if (fail) throw new Error(fail + (detail ? result.error : ''))
    if (command.prefixes) {
      command = await batch(actions, command, buffers[command.input])
      continue
    }
    const module = compile && await WebAssembly.compile(buffers[compile])
    if (reply) {
      for (const key of attach || []) {
        if (key === 'output') reply.output = decoder.decode(result.bytes)
        else if (key === 'error') reply.error = result.error
        else reply[key] = buffers[key]
      }
      return reply
    }
    const target = module || await tool(command.tool)
    result = invoke(target, buffers[command.input], limit)
    if (save) buffers[save] = result.bytes
    const failed = Number(Boolean(result.error))
    const parts = command.capture === failed ? [result.bytes] : []
    command = dispatch(actions, command.next, failed, result.bytes.length, 0, parts)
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
