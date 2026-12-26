// Dedicated worker per open pane. Use the same bounded byte-stream host as Run.
'use strict'
importScripts('./worker.js')

let state

function translate(module, input, limit) {
  const result = invoke(module, input, limit)
  if (result.error) throw new Error(result.error)
  return result.bytes
}

async function openBinary({ view, b0, wasm }) {
  if (view === 'wasm') {
    if (!wasm) wasm = translate(await tool('backend'), b0, 2097152)
    const module = await WebAssembly.compile(wasm)
    const imports = WebAssembly.Module.imports(module)
      .map(item => item.module + '.' + item.name)
    const exports = WebAssembly.Module.exports(module).map(item => item.name)
    const info = ['WebAssembly 1.0', 'import  ' + imports.join(', '),
      'export  ' + exports.join(', ')].join('\n')
    return { view, data: wasm, info, pages: Math.ceil(wasm.length / 1024) }
  }

  const count = (b0.length - 4) / 5
  if (!Number.isInteger(count) || count < 1 || count > 65536) {
    throw new Error('Invalid B0 size')
  }
  const listing = await tool('listing')
  let data = b0
  if (view === 'asm') {
    data = translate(await tool('native'), b0, 323 + count * 64)
    if (data.length !== 323 + count * 64 || data[0] !== 127 ||
        decoder.decode(data.subarray(1, 4)) !== 'ELF') {
      throw new Error('Unexpected Linux backend output')
    }
  }
  return { view, data, count, listing, pages: Math.ceil(count / 64) }
}

function hex(n, width = 8) {
  return n.toString(16).padStart(width, '0')
}

function hexPage({ data, info }, page) {
  const start = page * 1024
  const end = Math.min(start + 1024, data.length)
  const lines = [info, '']
  for (let i = start; i < end; i += 16) {
    const bytes = data.subarray(i, Math.min(i + 16, end))
    lines.push(hex(i) + '  ' + Array.from(bytes, byte => hex(byte, 2)).join(' '))
  }
  return lines.join('\n')
}

function listingPage({ view, data, count, listing }, page) {
  const first = page * 64
  const last = Math.min(first + 64, count)
  const native = view === 'asm'
  // linux_x64.lyr: 256 bytes of ELF headers, 64 bytes of prologue,
  // one 64-byte block per B0 instruction, then the trailing jmp r10.
  // Include the prologue on page 1 and the jump on the final page.
  const start = native ? (first ? 320 + 64 * first : 256) : 4 + 5 * first
  const end = native ? (last === count ? data.length : 320 + 64 * last) : 4 + 5 * last
  const input = new Uint8Array(5 + end - start)
  input[0] = Number(native)
  new DataView(input.buffer).setUint32(1, native ? 0x400000 + start : first, true)
  input.set(data.subarray(start, end), 5)
  return decoder.decode(translate(listing, input, 262144))
}

self.onmessage = async ({ data }) => {
  try {
    if (data.view) state = await openBinary(data)
    const { page } = data
    const { view, pages, count } = state
    if (!Number.isInteger(page) || page < 0 || page >= pages) {
      throw new Error('Invalid listing page')
    }
    const text = view === 'wasm' ? hexPage(state, page) : listingPage(state, page)
    // Copy once on open, retaining the original for subsequent page requests.
    const bytes = data.view && state.data.slice()
    self.postMessage({ page, pages, count, text, bytes }, bytes ? [bytes.buffer] : [])
  } catch (error) {
    self.postMessage({ error: String(error) })
  }
}
