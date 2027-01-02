// The steps of the jspi profile, on the host that lyr build --wasm-jspi --js writes,
// and on the one of --wasm-poll for the same source.
import assert from 'node:assert/strict'
import { actionOf, readTrace, refusing, settle } from './adapter.mjs'

export function jspiProfile({ run, wasm, pollRun }) {
  return async (fields, place) => {
    const lines = []
    const controller = new AbortController()
    const { promising, Suspending } = WebAssembly
    let calls = 0, resumed = 0, pending, ended
    const imports = { next_frame() {
      calls++
      pending = Promise.withResolvers()
      return pending.promise
    } }

    // The engine resumes the stack once the host fulfills its call.
    WebAssembly.Suspending = function (call) {
      return new Suspending(async (...args) => {
        const reply = await call(...args)
        resumed++
        return reply
      })
    }

    function start() {
      ended = run({ wasm, imports, signal: controller.signal }).then(
        value => { lines.push('the run gave ' + value) },
        () => { lines.push('the run was rejected') },
      )
    }

    const actions = {
      async suspend() {
        start()
        await settle()
        assert.equal(calls, 1)
      },
      async abort() {
        controller.abort(new Error('abort'))
        await settle()
      },
      // A zero ends the loop of the guest and anything else makes it call again.
      async resolve() {
        pending.resolve(1)
        lines.push('the reply came')
        await settle()
        if (resumed === 0) lines.push('the stack stayed suspended')
        else {
          lines.push('the stack resumed')
          pending.resolve(0)
          await ended
        }
      },
      async unsupported() {
        WebAssembly.promising = undefined
        start()
        await ended
        assert.equal(calls, 0)
        assert.deepEqual(lines, ['the run was rejected'])
      },
      async retry_poll() {
        try {
          await pollRun({ wasm, imports })
        } catch (error) {
          assert.equal(calls, 0)
          refusing(/^Incompatible Lyren async host\./, error)
        }
        lines.push('the poll host took the module')
      },
    }

    try {
      for (const { word, at } of readTrace(fields.get('trace'))) {
        place.at = at
        const [action] = actionOf(actions, word)
        await action()
      }
    } finally {
      Object.assign(WebAssembly, { promising, Suspending })
    }
    return lines
  }
}
