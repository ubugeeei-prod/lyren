// The core modules inside a component, which a test drives without the component around them.
import assert from 'node:assert/strict'

export function withImport(component, matches) {
  for (const module of modulesOf(component)) {
    if (WebAssembly.Module.imports(module).some(matches)) return module
  }
  assert.fail('missing socket imports')
}

// Each core module in the order of the sections.
export function* modulesOf(component) {
  let at = 8
  while (at < component.length) {
    const kind = component[at++]
    let size = 0, shift = 0
    do {
      size |= (component[at] & 127) << shift
      shift += 7
    } while (component[at++] & 128)
    if (kind === 1) yield new WebAssembly.Module(component.subarray(at, at + size))
    at += size
  }
}
