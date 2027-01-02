// The steps of the core profile, on the module that lyr build --wasm-core --js writes.
// The host and the guest take turns in one call, so a step may run inside another one.
import { actionOf, readTrace, refusing } from './adapter.mjs'

// Only the arithmetic of the host needs to see the interval. A plan
// near 2**32 neither allocates that memory nor supplies a guest pointer.
export function sliceProfile({ sliceEnd }) {
  return (fields, place) => {
    const number = name => Number(fields.get(name).value)
    const base = number('base')
    const limit = number('end')
    const start = number('start')
    const count = number('count')
    const width = Uint32Array.BYTES_PER_ELEMENT
    try {
      const end = sliceEnd(base, limit, start, count, width, width)
      return ['offset ' + start + ' bytes ' + (end - start)]
    } catch (error) {
      if (!(error instanceof RangeError)) throw error
      if (error.message === 'Invalid slice start') {
        place.at = fields.get('start').nameAt
        refusing(/^Invalid slice start$/, error)
      }
      place.at = fields.get('count').nameAt
      refusing(/^(Invalid slice length|Insufficient --host-buffer for slice)$/, error)
    }
  }
}

export function coreProfile({ instantiate, withSlice, wasm, tagColumn }) {
  return async (fields, place) => {
    const words = readTrace(fields.get('trace'))
    const lines = []
    let next = 0, inGuest, tag, sampled

    // Give the host an answer of the guest with another tag in it.
    const { instantiate: original } = WebAssembly
    WebAssembly.instantiate = async (...args) => {
      const { exports } = await original(...args)
      const sample = (...given) => {
        const columns = exports.sample(...given)
        if (tag !== undefined) columns[tagColumn] = tag
        return columns
      }
      return { exports: { ...exports, sample } }
    }
    let app
    try {
      app = await instantiate({ wasm, write: () => {
        const turn = inGuest
        inGuest = undefined
        turn?.()
      } })
    } finally {
      WebAssembly.instantiate = original
    }

    const actions = {
      // Lend three words in place. The guest keeps them until the step return.
      lend() {
        withSlice(app, 'u32', 3, xs => {
          xs.copyFrom([20, 30, 40])
          inGuest = () => follow('return')
          const { value } = app.total(xs)
          lines.push('the guest read ' + value)
        })
      },
      return() {},
      reenter() {
        try {
          app.total([1, 2, 3])
        } catch (error) {
          refusing(/^Cannot reenter this Wasm instance$/, error)
        }
        lines.push('the guest was entered again')
      },
      sample() {},
      tag_(number) {
        tag = Number(number)
        try {
          sampled = app.sample([1.25])
        } catch (error) {
          refusing(/^Unknown Wasm failure tag \d+$/, error)
        }
      },
      decode_ok() {
        lines.push(sampled.ok ? 'decoded ' + sampled.value.join(' ') : 'no success')
      },
    }

    function follow(last) {
      while (next < words.length) {
        const { word, at } = words[next++]
        place.at = at
        const [action, letter] = actionOf(actions, word)
        action(letter)
        if (word === last) return
      }
    }
    follow()
    return lines
  }
}
