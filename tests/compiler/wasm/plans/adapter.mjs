// The adapter of the web_host environment. It reads the plan of a case, gives each
// step to a host of lyren/build/web or to the builder of components, and writes what
// happened. A step is one action there. No step knows the case or what comes of it.

// A host refused a step. Any other error is a fault of the adapter or of a host.
export class Refusal extends Error {}

// No host has an action for a step.
export class Unsupported extends Error {}

// Only the refusal that the host words this way counts for a step.
export function refusing(pattern, error) {
  if (error instanceof Error && pattern.test(error.message)) {
    throw new Refusal(error.message.split('\n')[0])
  }
  throw error
}

const opening = 'let plan := (\n'
const field = /^ {2}(\w+) *:= (?:"([\w. ]*)"|(\d+)),$/

// The fields of a plan by name, each with its value and the offset of that.
export function readPlan(source) {
  const body = source.trimEnd()
  if (!body.startsWith(opening) || !body.endsWith('\n)')) throw new Error('No plan')
  const fields = new Map()
  let at = opening.length
  for (const line of body.slice(opening.length, -2).split('\n')) {
    const found = field.exec(line)
    if (!found || fields.has(found[1])) throw new Error('No field of a plan: ' + line)
    const value = found[2] ?? found[3]
    const nameAt = at + line.indexOf(found[1])
    fields.set(found[1], { value, nameAt, at: at + line.lastIndexOf(value) })
    at += line.length + 1
  }
  return fields
}

export function readTrace({ value, at }) {
  return [...value.matchAll(/\w+/g)].map(found =>
    ({ word: found[0], at: at + found.index }))
}

// profiles maps a name to a function of the fields. It gives the lines of what
// happened, or throws after it has set the place of the step that it was at.
export async function answer(source, profiles) {
  const fields = readPlan(source)
  const profile = fields.get('profile')
  const follow = profile && profiles[profile.value]
  if (!follow) return 'unsupported@' + (profile?.at ?? 0) + ': no host for this plan\n'
  const place = { at: profile.at }
  try {
    const lines = await follow(fields, place)
    return ['accepted', ...lines, ''].join('\n')
  } catch (error) {
    if (error instanceof Unsupported) {
      return `unsupported@${place.at}: ${error.message}\n`
    }
    if (!(error instanceof Refusal)) throw error
    return `rejected abi_signature@${place.at}: ${error.message}\n`
  }
}

// The action of a word, and the letter in it that names an issuance or an object, or a
// number.
export function actionOf(actions, word) {
  if (Object.hasOwn(actions, word)) return [actions[word]]
  const found = /^(\w+?)_([a-z]|\d+)(_\w+)?$/.exec(word)
  const name = found && found[1] + '_' + (found[3] ?? '')
  if (!name || !Object.hasOwn(actions, name)) throw new Unsupported(word)
  return [actions[name], found[2]]
}

// Allow queued replies and timers to reach the guest across event loop turns.
const settleTurns = 20

export async function settle() {
  for (let i = 0; i < settleTurns; i++) await new Promise(done => setImmediate(done))
}
