// The plans of a component. Each version stands at one interface of a world, in the
// order of the plan, and lyr build --world has to take that world.
import { Refusal, Unsupported } from './adapter.mjs'

// The first interface states the version that the world requires.
const interfaces = {
  clocks: 'wasi:clocks/monotonic-clock',
  files: 'wasi:filesystem/types',
  required: 'wasi:clocks/monotonic-clock',
  supplied: 'wasi:filesystem/types',
}

const refused =
  /:(\d+):\d+ +error\[N40\] (A world needs another version or interface here)/

export function worldProfile(family, build) {
  return async (fields, place) => {
    const text = ['package example:plan@0.1.0;', '', 'world plan {']
    const places = new Map()
    for (const [name, { value, at }] of fields) {
      if (name === 'profile') continue
      place.at = at
      if (!Object.hasOwn(interfaces, name)) throw new Unsupported(name)
      if (!places.size && !value.startsWith(family + '.')) throw new Unsupported(value)
      text.push(`  import ${interfaces[name]}@${value};`)
      places.set(text.length, at)
    }
    text.push('  export answer: func() -> u32;', '}', '')
    const { status, stderr } = build(text.join('\n'))
    if (status === 0) return ['the component was built']
    const found = refused.exec(stderr)
    if (!found || !places.has(Number(found[1]))) throw new Error(stderr)
    place.at = places.get(Number(found[1]))
    throw new Refusal(found[2])
  }
}
