// The steps of the core profile, on the module that lyr build --wasm-core --js writes.
// A slice lives as long as a callback, so later steps run inside an earlier one.
import assert from 'node:assert/strict'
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
    let next = 0, inGuest, tag, sampled, raw, view, lent, loan, result

    // Give the host an answer of the guest with another tag in it. Keep the exports
    // that the host hides, for an application that has a view of its own.
    const { instantiate: original } = WebAssembly
    WebAssembly.instantiate = async (...args) => {
      const { exports } = await original(...args)
      raw = exports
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
      // Lend three words in place to the steps behind this one, up to a return.
      lend() {
        withSlice(app, 'u32', numbers.length, xs => {
          xs.copyFrom(numbers)
          lent = xs
          follow('return')
        })
      },
      return() {
        lines.push('the guest read ' + app.total(lent).value)
      },
      // The guest has the words while the host calls it again.
      reenter() {
        inGuest = () => {
          try {
            app.total([1, 2, 3])
          } catch (error) {
            refusing(/^Cannot reenter this Wasm instance$/, error)
          }
          lines.push('the guest was entered again')
        }
        app.total(lent)
      },

      return_borrow() {
        loan = app.borrowed(lent)
      },
      last_use() {
        lines.push('the loan ends with ' + loan.get(loan.length - 1))
        loan.release()
      },
      overwrite() {
        try {
          lent.set(0, 1)
        } catch (error) {
          refusing(/^Slice is still on loan$/, error)
        }
        lines.push('the host wrote ' + lent.get(0))
      },

      // The step call writes the words there in reverse. Where the host refuses the
      // place, it refuses this step.
      place_result_over_input() {
        result = { slice: lent, at: place.at }
      },
      place_result_beside_input() {
        const { at } = place
        withSlice(app, 'u32', numbers.length, slice => {
          result = { slice, at }
          follow()
        })
      },
      call() {
        const { slice, at } = result
        try {
          app.turned(lent, slice)
        } catch (error) {
          place.at = at
          refusing(/^Result storage overlaps an input$/, error)
        }
        lines.push('the guest wrote ' + numbers.map((_, i) => slice.get(i)).join(' '))
      },

      // The application looks at the words itself and gives its view to a call.
      view() {
        const [base] = raw.host_buffer()
        view = new Uint32Array(raw.memory.buffer, base >>> 0, numbers.length)
        view.set(numbers)
      },
      grow() {
        const { byteLength } = raw.memory.buffer
        app.grow(byteLength / Uint32Array.BYTES_PER_ELEMENT)
        assert.ok(raw.memory.buffer.byteLength > byteLength)
      },
      reuse_view() {
        try {
          lines.push('the guest read ' + app.total(view).value)
        } catch (error) {
          refusing(/^The view has lost its bytes$/, error)
        }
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

const numbers = [20, 30, 40]
