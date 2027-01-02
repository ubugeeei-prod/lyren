// The steps of the poll profile on the owner of a stream. Such an owner is a value of
// the guest. Its moves and loans are gone from the module, so lyr build --wasm-poll
// judges them. Each step is one line of a guest, and one that builds runs on the host.
import { readFileSync } from 'node:fs'
import { actionOf, readTrace, refusing } from './adapter.mjs'

const guest = readFileSync('tests/compiler/wasm/plans/owners.lyr', 'utf8')
const mark = /^ *\/\/ The steps of a plan stand here\.\n/m
const firstLine = guest.slice(0, mark.exec(guest).index).split('\n').length

// The line of each step, and what lyr says where it refuses the step.
const lines = {
  own_: letter => [`let ${letter} := own "${letter}";`],
  move__to_b: letter => [`let b := ${letter};`, /^An earlier use moved /],
  drop_: letter => [`release ${letter};`, /^An earlier use moved /],
  borrow_: letter => [`let loan := ref ${letter};`, /^An earlier use moved /],
  copy_loan: () => ['let copy := string.copy (string.view loan.name);'],
  retain_loan_for_wait: () =>
    ['future (with_loan loan)', /^This loan would outlive its owner/],
  retain_copy_for_wait: () => ['future (with_copy copy)'],
  lend_to_other_instance: (_, i) => [`host_step ${i};`],
  own_in_other_instance: (_, i) => [`host_step ${i};`],
}

const idle = 'future (tick ())'
const refused = /:(\d+):\d+ +error\[N30\] (.*)/

export const isOwnerPlan = fields => /^own_/.test(fields.get('trace').value)

// build takes the source of a guest. It gives the host and the module of this guest, or
// the text of the refusal.
export function ownerProfile(build) {
  return async (fields, place) => {
    const words = readTrace(fields.get('trace'))
    const steps = words.map(({ word, at }, i) => {
      place.at = at
      const [line, letter] = actionOf(lines, word)
      return line(letter, i)
    })
    const host = await build(program(steps))
    if (host.stderr) {
      const [, line, text] = refused.exec(host.stderr) ?? []
      const step = Number(line) - firstLine
      const expected = steps[step]?.[1]
      if (!expected) throw new Error(host.stderr)
      place.at = words[step].at
      refusing(expected, new Error(text))
    }
    return running(host, build, words, place)
  }
}

async function running(host, build, words, place) {
  const seen = []
  let opened = 0, owned
  const fresh = () => {
    const name = `stream ${++opened}`
    return new WritableStream({
      write(chunk) { seen.push(`${name} got ${new TextDecoder().decode(chunk)}`) },
    })
  }
  // Each run of an adapter opens a stream of its own. Here the application decides
  // which one the other run gets.
  let open = () => (owned = fresh())
  const { write } = host.byteSink(() => open())
  const tick = () => new Promise(done => setImmediate(done))
  const actions = {
    lend_to_other_instance: () => owned,
    own_in_other_instance: fresh,
  }
  const imports = {
    put: write,
    tick,
    async host_step(i) {
      place.at = words[i].at
      open = actions[words[i].word]
      const other = await build(program([lines.own_('b')]))
      await other.run({ wasm: other.wasm, imports: { put: write, tick } })
    },
  }
  try {
    const text = await host.run({ wasm: host.wasm, imports })
    return [...seen, ...text.trim().split('\n')]
  } catch (error) {
    refusing(/\bWritableStream is locked$/, error)
  }
}

function program(steps) {
  const body = steps.map(([line]) => line)
  if (!body.at(-1).startsWith('future ')) body.push(idle)
  return guest.replace(mark, () => body.map(line => '      ' + line + '\n').join(''))
}
