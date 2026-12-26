// Host for std.web.runtime. Values, closures and native handles stay in their
// JavaScript realm. The wasm1 program receives only indices, paths and tickets.
const encoder = new TextEncoder()
const decoder = new TextDecoder()
const phases = ['idle', 'pending', 'ready', 'error']

export async function createClient(source = '/client.wasm') {
  if (!(source instanceof WebAssembly.Module)) {
    const response = await fetch(source)
    if (!response.ok) throw Error('Unable to load Lyren client')
    source = await WebAssembly.compile(await response.arrayBuffer())
  }

  // wasm1 deliberately traps on reentry. Share the compiled module and
  // memoize small, pure schedule and route replies by their exact inputs.
  // No signal values, request payloads or form values enter this cache.
  const memo = new Map()
  function call(bytes) {
    const key = bytes[0] <= 2 && bytes.length <= 2048
      ? String.fromCharCode(...bytes) : null
    if (key && memo.has(key)) return memo.get(key)
    let i = 0
    const out = []
    const read = () => bytes[i++] ?? -1
    const write = x => out.push(x)
    new WebAssembly.Instance(source, { env: { read, write } }).exports.run()
    if (key) {
      if (memo.size === 32) memo.delete(memo.keys().next().value)
      memo.set(key, out)
    }
    return out
  }

  const root = new Set()
  const effects = new Set()
  const changed = new Set()
  const slots = Array.from({ length: 255 }, (_, i) => 254 - i)
  let owner = root
  let reading = null
  let depth = 0
  let flushing = false
  let closed = false

  function check() {
    if (closed) throw Error('Client disposed')
  }

  function own(clean) {
    check()
    const group = owner
    const stop = () => {
      if (group.delete(stop)) clean()
    }
    group.add(stop)
    return stop
  }

  function clear(group) {
    const errors = []
    for (const stop of [...group].reverse()) {
      try { stop() } catch (error) { errors.push(error) }
    }
    if (errors.length) throw new AggregateError(errors, 'Cleanup failed')
  }

  function scope(mount) {
    const previous = owner
    const group = new Set()
    const stop = own(() => clear(group))
    owner = group
    try {
      const cleanup = mount()
      if (typeof cleanup === 'function' && !group.has(cleanup)) own(cleanup)
      return stop
    } catch (error) {
      stop()
      throw error
    } finally {
      owner = previous
    }
  }

  function signal(initial) {
    check()
    const id = slots.pop()
    if (id === undefined) throw RangeError('255 live signals per client')
    let value = initial
    let active = true
    const dispose = own(() => {
      active = false
      changed.delete(id)
      for (const effect of effects) effect.reads.delete(id)
      slots.push(id)
    })
    return {
      get() {
        if (active) reading?.add(id)
        return value
      },
      set(next) {
        if (!active) throw Error('Signal disposed')
        if (Object.is(value, next)) return
        value = next
        changed.add(id)
        flush()
      },
      dispose
    }
  }

  function batch(fn) {
    check()
    depth++
    try { return fn() } finally { depth--; flush() }
  }

  function flush() {
    if (depth || flushing || closed) return
    flushing = true
    try {
      let rounds = 0
      while (changed.size) {
        if (++rounds > 100) throw Error('Reactive update cycle')
        const rows = [...effects]
        const bytes = [1, rows.length]
        for (const row of rows) bytes.push(row.reads.size, ...row.reads)
        bytes.push(changed.size, ...changed)
        changed.clear()
        const [tag, ...queue] = call(bytes)
        if (tag !== 255) throw Error('Invalid scheduler reply')
        for (const i of queue) {
          if (effects.has(rows[i])) rows[i].run()
        }
      }
    } finally {
      changed.clear()
      flushing = false
    }
  }

  function effect(fn) {
    check()
    if (effects.size === 255) throw RangeError('255 live effects per client')
    const group = owner
    let unmount
    const row = {
      reads: new Set(),
      run() {
        const outer = reading
        const previous = owner
        try {
          reading = null
          unmount?.()
          owner = group
          row.reads.clear()
          reading = row.reads
          unmount = scope(fn)
        } finally {
          reading = outer
          owner = previous
        }
      }
    }
    effects.add(row)
    const stop = own(() => {
      effects.delete(row)
      unmount?.()
    })
    try { batch(row.run) } catch (error) { stop(); throw error }
    return stop
  }

  function on(node, event, handler, options) {
    check()
    node.addEventListener(event, handler, options)
    return own(() => node.removeEventListener(event, handler, options))
  }

  function prop(node, key, read) {
    return effect(() => {
      const next = read()
      if (!Object.is(node[key], next)) node[key] = next
    })
  }

  function attr(node, name, read) {
    return effect(() => {
      const value = read()
      if (value == null) node.removeAttribute(name)
      else node.setAttribute(name, String(value))
    })
  }

  function text(node, read) {
    return prop(node, 'textContent', () => String(read() ?? ''))
  }

  function match(pattern, path) {
    check()
    const input = [2]
    for (const field of [pattern, path]) {
      if (typeof field !== 'string' || field.includes('\0')) return null
      const bytes = encoder.encode(field)
      if (bytes.length > 4096) return null
      input.push(bytes.length & 255, bytes.length >>> 8, ...bytes)
    }
    const [matched, ...payload] = call(input)
    if (!matched) return null
    const parts = decoder.decode(Uint8Array.from(payload)).split('\0')
    const params = {}
    for (let i = 0; i < parts.length - 1; i += 2) {
      const name = parts[i]
      if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(name) || Object.hasOwn(params, name)) return null
      let value
      try { value = decodeURIComponent(parts[i + 1]) } catch { return null }
      if (/[\0/\\]/.test(value) || value === '.' || value === '..') return null
      params[name] = value
    }
    return params
  }

  function resource(loader) {
    const state = signal({ status: 'idle' })
    let phase = 0
    let generation = [0, 0, 0, 0]
    let current
    let active = true
    function reset(command) {
      const [next, ...ticket] = call([command, ...generation])
      phase = next
      generation = ticket
      current?.abort()
      current = null
      return ticket
    }
    const dispose = own(() => {
      active = false
      reset(4)
      state.dispose()
    })
    function cancel() {
      if (!active) return
      reset(4)
      state.set({ status: 'idle' })
    }
    async function load(key) {
      if (!active) throw Error('Resource disposed')
      const ticket = reset(3)
      const controller = new AbortController()
      current = controller
      state.set({ status: phases[phase], key })
      let value, error, command = 5
      try {
        value = await loader(key, controller.signal)
      } catch (failure) {
        error = failure
        command = 6
      }
      const [next] = call([command, phase, ...generation, ...ticket])
      if (next === 255 || !active) return null
      phase = next
      current = null
      const result = { status: phases[phase], key, value, error }
      state.set(result)
      return result
    }
    return { get: state.get, load, cancel, dispose }
  }

  function navigate({ pattern, load, render, allow = () => true }) {
    return scope(() => {
      const page = resource(load)
      let release
      let displayed = location.pathname + location.search
      async function visit(url, pop) {
        const result = await page.load(url)
        if (!result) return
        try {
          if (result.status !== 'ready') throw result.error
          if (!pop) history.pushState(null, '', url.href)
          displayed = url.pathname + url.search
          release?.()
          release = render(result.value, url)
        } catch {
          if (pop || location.href === url.href) location.replace(url.href)
          else location.assign(url.href)
        }
      }
      on(document, 'click', e => {
        if (e.defaultPrevented || e.button || e.altKey || e.ctrlKey ||
            e.metaKey || e.shiftKey) return
        const a = e.target.closest?.('a[href]')
        if (!a || a.hasAttribute('download') || (a.target && a.target !== '_self')) return
        const url = new URL(a.href, location.href)
        if (url.origin !== location.origin || !match(pattern, url.pathname)) return
        if (url.pathname === location.pathname && url.search === location.search) {
          page.cancel()
          return
        }
        if (!allow(url)) return
        e.preventDefault()
        void visit(url, false)
      })
      on(window, 'popstate', () => {
        const url = new URL(location.href)
        if (url.pathname + url.search === displayed) {
          page.cancel()
          return
        }
        if (match(pattern, url.pathname) && allow(url)) void visit(url, true)
        else location.reload()
      })
      return () => release?.()
    })
  }

  function validate(value, rules) {
    check()
    if (rules.length > 255) throw RangeError('Too many rules')
    const keys = [null, 'required', 'min', 'max', 'slug', 'email']
    const data = encoder.encode(value)
    if (data.length > 4096) return 'max'
    const bytes = [7, data.length & 255, data.length >>> 8, ...data, rules.length]
    for (const rule of rules) {
      const entries = Object.entries(rule)
      const [key, arg] = entries[0] ?? []
      const code = keys.indexOf(key)
      const limit = code === 2 || code === 3
      if (entries.length !== 1 || code < 1 || (limit ?
        !Number.isInteger(arg) || arg < 0 || arg > 65535 : arg !== true)) {
        throw TypeError('Invalid validation rule')
      }
      bytes.push(code, arg & 255, arg >>> 8)
    }
    return keys[call(bytes)[0]]
  }

  function field(input, rules) {
    let value, touched, error
    function update(touch) {
      batch(() => {
        value.set(input.value)
        if (touch) touched.set(true)
        error.set(touched.get() ? validate(input.value, rules) : null)
      })
      return error.get() == null
    }
    const dispose = scope(() => {
      value = signal(input.value)
      touched = signal(false)
      error = signal(null)
      on(input, 'input', () => update(false))
      on(input, 'blur', () => update(true))
    })
    return { value, touched, error, check: () => update(true), dispose }
  }

  // Consume only the closed set of instructions emitted by island.lyr.
  function bind(root) {
    return scope(() => {
      for (const block of root.querySelectorAll('template[data-lyren-signal]')) {
        const state = signal(Number(block.dataset.lyrenSignal) >>> 0)
        for (const {dataset: row} of block.content.children) {
          const target = root.getElementById(row.node)
          if (!target) throw Error('Missing binding target ' + row.node)
          const n = Number(row.value) >>> 0
          switch (row.op) {
            case 'add': on(target, 'click', () => state.set((state.get() + n) >>> 0)); break
            case 'set': on(target, 'click', () => state.set(n)); break
            case 'toggle': on(target, 'click', () => state.set(+!state.get())); break
            case 'text': text(target, state.get); break
            case 'visible': prop(target, 'hidden', () => !state.get()); break
            case 'disabled': prop(target, 'disabled', () => !!state.get()); break
            default: throw Error('Unknown binding ' + row.op)
          }
        }
      }
    })
  }

  function dispose() {
    if (closed) return
    closed = true
    memo.clear()
    clear(root)
  }

  return { signal, effect, batch, scope, bind, text, attr, prop, on, resource,
    match, navigate, validate, field, dispose }
}
