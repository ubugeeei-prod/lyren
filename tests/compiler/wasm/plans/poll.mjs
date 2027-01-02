// The steps of the poll profile, on the host that lyr build --wasm-poll --js writes.
// The guest in poll.lyr asks for each step, so its calls have the order of the trace.
import assert from 'node:assert/strict'
import { actionOf, readTrace, settle } from './adapter.mjs'

const requests = { end: 0, ask: 1, put: 2, finish: 3, lend: 4 }
const original = [241, 242, 243], changed = [4, 5, 6]

export function pollProfile({ run, byteSink, wasm }) {
  return async (fields, place) => {
    const words = readTrace(fields.get('trace'))
    const lines = []
    const replies = new Map(), sinks = new Map(), openers = new Map()
    let guest, lent, next = 0

    // A run begins with its first step unless the trace names it.
    function begin(name) {
      const controller = new AbortController()
      const waiting = Promise.withResolvers()
      guest = { name, controller, polls: 0, waiting }
      const self = guest
      const imports = {
        next_step() {
          const step = Promise.withResolvers()
          self.step = step
          self.waiting.resolve()
          return step.promise
        },
        ask(options) { return asked(self, options) },
        stop() {
          self.stop = Promise.withResolvers()
          return self.stop.promise
        },
        commit(value) { lines.push('commit ' + named(value)) },
        put(chunk, options) { return sinks.get(self.letter).write(chunk, options) },
        finish(options) { return sinks.get(self.letter).close(options) },
        lend(bytes) {
          lent = { bytes, ...Promise.withResolvers() }
          self.called.resolve()
          return lent.promise
        },
      }
      self.done = watched(self, () => run({ wasm: withMemory(wasm), imports,
        signal: controller.signal }))
      self.done.catch(() => {})
    }

    // Wait until the guest asks for a step and give it this one.
    async function request(kind, letter) {
      if (!guest) begin('')
      await guest.waiting.promise
      guest.waiting = Promise.withResolvers()
      guest.called = Promise.withResolvers()
      guest.letter = letter
      guest.step.resolve(requests[kind])
    }

    function asked(self, { signal }) {
      const letter = self.letter
      const reply = { ...Promise.withResolvers(), self }
      replies.set(letter, reply)
      signal.addEventListener('abort', () => {
        lines.push('abort ' + letter)
        reply.listener?.()
      })
      self.called.resolve()
      return reply.promise
    }

    // Count how often the guest runs because of a reply.
    function arrived(letter, { self }, before) {
      const resumed = self.polls > before
      lines.push(`reply ${letter} ` + (resumed ? 'resumed' : 'ignored'))
    }

    async function reply(letter, send) {
      const target = replies.get(letter)
      const before = target.self.polls
      const from = lines.length
      send(target)
      await settle()
      const later = lines.splice(from)
      arrived(letter, target, before)
      lines.push(...later)
    }

    const actions = {
      run_(letter) { begin(letter) },
      async teardown_(letter) {
        assert.equal(guest.name, letter)
        const reason = new Error('teardown')
        guest.controller.abort(reason)
        await assert.rejects(guest.done, error => error === reason)
        await settle()
        lines.push(`run ${letter} ended`)
      },
      async issue_(letter) {
        await request('ask', letter)
        await guest.called.promise
      },
      async cancel_(letter) {
        assert.equal(guest.letter, letter)
        const target = replies.get(letter)
        if (words[next]?.word === `resolve_${letter}_in_abort_listener`) {
          target.listener = () => {
            target.before = target.self.polls
            target.resolve(codeOf(letter))
          }
        }
        guest.stop.resolve()
        await settle()
      },
      resolve_: letter => reply(letter, target => target.resolve(codeOf(letter))),
      reject_: letter => reply(letter, target => target.reject(new Error('late'))),
      resolve__in_abort_listener(letter) {
        const target = replies.get(letter)
        assert.notEqual(target.before, undefined)
        arrived(letter, target, target.before)
      },

      async open_(letter) {
        const called = Promise.withResolvers()
        sinks.set(letter, byteSink(() => new Promise(resolve => {
          openers.set(letter, resolve)
          called.resolve()
        })))
        await request('put', letter)
        await called.promise
      },
      async opened_(letter) {
        openers.get(letter)(new WritableStream({
          write() { lines.push('publish ' + letter) },
          close() { lines.push('close ' + letter) },
          abort() { lines.push('dispose ' + letter) },
        }))
        await settle()
      },
      async close_(letter) {
        await request('finish', letter)
        await settle()
      },

      async copy_bytes() {
        await request('lend')
        await guest.called.promise
      },
      async suspend() {
        const before = guest.polls
        await settle()
        assert.equal(guest.polls, before)
      },
      // The guest keeps its bytes while the call waits. Change them where they are.
      mutate_source() {
        const memory = Buffer.from(guest.memory.buffer)
        let found = 0
        for (let at; (at = memory.indexOf(Buffer.from(original))) >= 0; found++) {
          memory.set(changed, at)
        }
        assert.ok(found > 0)
      },
      async resolve() {
        lent.resolve(0)
        await settle()
        // The guest went on, so the host has had other arguments in its buffer.
        lines.push('the callback has ' + lent.bytes.join(' '))
      },
    }

    while (next < words.length) {
      const { word, at } = words[next++]
      place.at = at
      const [action, letter] = actionOf(actions, word)
      await action(letter)
    }
    await request('end')
    await guest.done
    lines.push(guest.name ? `run ${guest.name} succeeded` : 'the run succeeded')
    return lines
  }
}

const codeOf = letter => letter.charCodeAt(0)

const named = value => value < 97 ? 'byte ' + value : String.fromCharCode(value)

// Count the turns of the guest and keep its memory. The host stays as it is.
async function watched(guest, start) {
  const { instantiate } = WebAssembly
  WebAssembly.instantiate = async (...args) => {
    WebAssembly.instantiate = instantiate
    const { exports } = await instantiate(...args)
    guest.memory = exports.memory
    return { exports: { poll(ticket) {
      guest.polls++
      return exports.poll(ticket)
    } } }
  }
  return start()
}

// A poll module keeps its memory to itself. Give this copy of it one more export.
function withMemory(wasm) {
  const parts = [wasm.subarray(0, 8)]
  for (let at = 8; at < wasm.length;) {
    const id = wasm[at]
    const [size, body] = unsigned(wasm, at + 1)
    if (id === 7) {
      const [count, rest] = unsigned(wasm, body)
      const exports = Buffer.concat([leb(count + 1), wasm.subarray(rest, body + size),
        Buffer.from('\x06memory\x02\x00')])
      parts.push(Buffer.of(7), leb(exports.length), exports)
    } else parts.push(wasm.subarray(at, body + size))
    at = body + size
  }
  return Buffer.concat(parts)
}

function unsigned(bytes, at) {
  let value = 0
  for (let shift = 0; ; shift += 7) {
    const byte = bytes[at++]
    value += (byte & 127) * 2 ** shift
    if (byte < 128) return [value, at]
  }
}

function leb(value) {
  const bytes = []
  for (; value > 127; value = Math.floor(value / 128)) bytes.push(value % 128 + 128)
  return Buffer.from([...bytes, value])
}
