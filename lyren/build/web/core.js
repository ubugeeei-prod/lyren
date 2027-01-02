// The compiler embeds the field map from this build in layout. Compile the
// conversion for each input once, including the writer for each slice element.
function scalar(type) {
  if (type === 'bool') return value => {
    if (typeof value !== 'boolean') throw new TypeError('Expected a boolean')
    return Number(value)
  }
  if (type === 'f32' || type === 'f64') return value => {
    if (typeof value !== 'number') throw new TypeError('Expected a number')
    return value
  }
  const width = Number(type.slice(1))
  const signed = type[0] === 'i'
  if (width > 32) {
    const narrow = signed ? BigInt.asIntN : BigInt.asUintN
    return value => {
      if (typeof value !== 'bigint') throw new TypeError('Expected a bigint')
      if (narrow(width, value) !== value) throw new RangeError('Outside ' + type)
      return value
    }
  }
  const limit = 2 ** (signed ? width - 1 : width)
  const min = signed ? -limit : 0
  return value => {
    if (!Number.isInteger(value)) throw new TypeError('Expected an integer')
    if (value < min || value >= limit) throw new RangeError('Outside ' + type)
    return value
  }
}

const setters = {
  bool: 'setUint8', u8: 'setUint8', u16: 'setUint16', u32: 'setUint32',
  i8: 'setInt8', i16: 'setInt16', i32: 'setInt32',
  u64: 'setBigUint64', i64: 'setBigInt64', f32: 'setFloat32', f64: 'setFloat64',
}

const arrays = {
  u8: Uint8Array, u16: Uint16Array, u32: Uint32Array, u64: BigUint64Array,
  i8: Int8Array, i16: Int16Array, i32: Int32Array, i64: BigInt64Array,
  f32: Float32Array, f64: Float64Array,
}
const littleEndian = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1
const hosts = new WeakMap()
const slices = new WeakMap()

function checkCount(count) {
  if (!Number.isSafeInteger(count) || count < 0 || count > 0xffffffff) {
    throw new RangeError('Invalid slice length')
  }
}

// Check the absolute byte interval before multiplying. The exclusive
// end of a Wasm32 region can be 2**32 even though a pointer cannot.
function sliceEnd(base, limit, start, count, stride, alignment) {
  if (!Number.isInteger(start) || start < base || start > limit ||
      start > 0xffffffff || start % alignment) {
    throw new RangeError('Invalid slice start')
  }
  checkCount(count)
  if (count > Math.floor((limit - start) / stride)) {
    throw new RangeError('Insufficient --host-buffer for slice')
  }
  return start + count * stride
}

// Scoped storage occupies the prefix. Each call uses the remaining bytes
// for its temporary copies, regardless of the order of the arguments.
function reserve(arena, count, stride, alignment) {
  if (!count || !stride) {
    checkCount(count)
    return 0
  }
  const base = arena.buffer.byteOffset
  const limit = base + arena.buffer.byteLength
  const start = Math.ceil((base + arena.cursor) / alignment) * alignment
  const end = sliceEnd(base, limit, start, count, stride, alignment)
  arena.cursor = end - base
  return start - base
}

function copy(arena, start, stride, type, store, values, count) {
  const ArrayType = arrays[type]
  if (littleEndian && ArrayType && ArrayBuffer.isView(values) &&
      Object.getPrototypeOf(values) === ArrayType.prototype &&
      !Object.hasOwn(values, 'length')) {
    const { buffer, byteOffset } = arena.buffer
    new ArrayType(buffer, byteOffset + start, count).set(values)
    return
  }
  for (let i = 0; i < count; i++) store(arena, values[i], start + i * stride)
}

// An actual typed array would expose the guest heap through its buffer.
// Keep the view private and revoke the handle on every exit, including throws.
export function withSlice(app, kind, length, use) {
  const host = hosts.get(app)
  if (!host) throw new TypeError('Expected an instance from this module')
  if (host.busy) throw new Error('Cannot reserve a slice during an active call')
  if (typeof kind !== 'string' || !Object.hasOwn(arrays, kind)) {
    throw new TypeError('Unknown numeric slice type')
  }
  const stride = arrays[kind].BYTES_PER_ELEMENT
  const previous = host.cursor
  const start = reserve(host, length, stride, stride)
  const store = input({ type: kind })
  const slice = handle(new Slice(), { host, kind, length, start, stride, store })
  try {
    const { buffer, byteOffset } = host.buffer
    new Uint8Array(buffer, byteOffset + start, length * stride).fill(0)
    return use(slice)
  } finally {
    expire(slice)
    host.cursor = previous
  }
}

// A slice knows the loans of its bytes. A loan knows the slices that it can be from.
function handle(view, data) {
  slices.set(view, { origins: [], loans: new Set(), ...data })
  return Object.freeze(view)
}

function expire(view) {
  const { origins, loans } = slices.get(view)
  slices.set(view, null)
  for (const origin of origins) origin.loans.delete(view)
  for (const loan of loans) expire(loan)
}

function live(slice) {
  const data = slices.get(slice)
  if (!data) throw new TypeError('Slice has expired')
  if (data.host.busy) throw new Error('Slice belongs to an active call')
  return data
}

function writable(data) {
  if (data.loans.size) throw new Error('Slice is still on loan')
  return data
}

function elementAt(data, index) {
  if (!Number.isInteger(index) || index < 0 || index >= data.length) {
    throw new RangeError('Slice index out of range')
  }
  return data
}

class SliceView {
  get length() { return live(this).length }

  get(index) {
    const { host, kind, start, stride } = elementAt(live(this), index)
    const read = 'get' + setters[kind].slice(3)
    return host.buffer[read](start + index * stride, true)
  }
}

// A range that a call gave back. Its slices take no write until the release.
class Loan extends SliceView {
  release() {
    live(this)
    expire(this)
  }
}

class Slice extends SliceView {
  set(index, value) {
    const { host, start, stride, store } = elementAt(writable(live(this)), index)
    store(host, value, start + index * stride)
  }

  copyFrom(values, offset = 0) {
    const { host, kind, length, start, stride, store } = writable(live(this))
    host.busy = true
    try {
      const n = elementCount(values)
      if (!Number.isInteger(offset) || offset < 0 ||
          !Number.isInteger(n) || n < 0 || offset + n > length) {
        throw new RangeError('Copy outside slice')
      }
      copy(host, start + offset * stride, stride, kind, store, values, n)
    } finally {
      host.busy = false
    }
  }
}

// A view has the length 0 once its bytes are gone, as by a growth of the memory
// that it looks at. So has an empty one, and only the methods of both differ.
const { keys } = Object.getPrototypeOf(Uint8Array.prototype)

function elementCount(values) {
  const n = values.length
  if (!n && ArrayBuffer.isView(values)) {
    try {
      keys.call(values)
    } catch {
      throw new TypeError('The view has lost its bytes')
    }
  }
  return n
}

// A handle of this instance has its bytes in the host buffer. Other values have none.
function storage(host, value, kind) {
  const data = slices.get(value)
  if (data === undefined) return
  if (!data) throw new TypeError('Slice has expired')
  if (data.host !== host) throw new TypeError('Slice belongs to another instance')
  if (data.kind !== kind) throw new TypeError('Wrong slice element type')
  return data
}

// A copy of an argument ends with the call, so what stays behind needs a handle.
function lasting(host, value, kind) {
  const data = storage(host, value, kind)
  if (!data) throw new TypeError('Expected a slice of withSlice')
  return data
}

const endOf = ({ start, length, stride }) => start + length * stride

// The guest writes the array of its result to the slice that the caller names.
function place(call, slice, { returnArea, ok }) {
  const data = lasting(call.host, slice, ok.element.type)
  if (!data.store) throw new TypeError('A loan takes no result')
  if (writable(data).length !== ok.count) {
    throw new RangeError('The result needs a slice of length ' + ok.count)
  }
  const end = endOf(data)
  if (call.read.some(other => other.start < end && data.start < endOf(other))) {
    throw new RangeError('Result storage overlaps an input')
  }
  call.words[returnArea.column] = call.buffer.byteOffset + data.start
  call.placed = slice
}

// The range has to lie in one slice that the call borrowed. The map does not tell
// in which, so each of them waits for the end of the loan.
function borrow({ host, buffer, lent }, { columns, element, stride }, words) {
  const start = (words[columns[0]] >>> 0) - buffer.byteOffset
  const length = words[columns[1]] >>> 0
  const range = { host, kind: element.type, length, start, stride }
  if (!lent.some(data => data.start <= start && endOf(range) <= endOf(data) &&
      (start - data.start) % stride === 0)) {
    throw new Error('The result lies outside the slices of the call')
  }
  const origins = lent.flatMap(data => data.store ? data : data.origins)
  const loan = handle(new Loan(), { ...range, origins: [...new Set(origins)] })
  for (const origin of origins) origin.loans.add(loan)
  return loan
}

function input({ type, fields, columns, element, stride, alignment }, lends) {
  if (type === 'unit') return (_, value) => {
    if (value !== undefined) throw new TypeError('Expected undefined')
  }
  if (fields) {
    const tuple = type === 'tuple'
    const parts = fields.map(field => input(field))
    return (call, value, address) => {
      if (tuple) {
        if (!Array.isArray(value) || value.length !== parts.length) {
          throw new TypeError('Expected a tuple of length ' + parts.length)
        }
      } else if (!value || typeof value !== 'object') {
        throw new TypeError('Expected a record')
      }
      for (let i = 0; i < parts.length; i++) {
        const field = fields[i]
        const key = tuple ? i : field.name
        if (!Object.hasOwn(value, key)) throw new TypeError('Missing field ' + key)
        parts[i](call, value[key], address + (field.offset ?? 0))
      }
    }
  }
  if (type === 'slice') {
    const store = input(element)
    const find = lends ? lasting : storage
    return (call, value) => {
      if (!value || typeof value !== 'object') throw new TypeError('Expected a slice')
      const data = find(call.host, value, element.type)
      if (data) {
        call.words[columns[0]] = call.buffer.byteOffset + data.start
        call.words[columns[1]] = data.length
        call.read?.push(data)
        if (lends) call.lent.push(data)
        return
      }
      const n = elementCount(value)
      const start = reserve(call, n, stride, alignment)
      call.words[columns[0]] = call.buffer.byteOffset + start
      call.words[columns[1]] = n
      if (stride) copy(call, start, stride, element.type, store, value, n)
    }
  }
  const check = scalar(type)
  if (columns) return (call, value) => { call.words[columns[0]] = check(value) }
  const set = setters[type]
  return (call, value, address) => call.buffer[set](address, check(value), true)
}

function lift({ type, fields, columns }, words) {
  if (type === 'unit') return undefined
  if (type === 'tuple') return fields.map(field => lift(field, words))
  if (type === 'record') {
    return Object.fromEntries(fields.map(field => [field.name, lift(field, words)]))
  }
  const value = words[columns[0]]
  if (type === 'bool') return value !== 0
  if (type === 'f32' || type === 'f64') return value
  const width = Number(type.slice(1))
  if (width > 32) {
    return type[0] === 'i' ? BigInt.asIntN(width, value) : BigInt.asUintN(width, value)
  }
  const shift = 32 - width
  return type[0] === 'i' ? value << shift >> shift : value << shift >>> shift
}

function success({ ok, returnArea }, call, words) {
  if (ok.type === 'slice') return borrow(call, ok, words)
  return returnArea ? call.placed : lift(ok, words)
}

function result(fn, call, raw) {
  const words = fn.results.length === 1 ? [raw] : raw
  if (!fn.errors) return success(fn, call, words)
  const tag = words[fn.tagColumn]
  if (tag === fn.okTag) return { ok: true, value: success(fn, call, words) }
  const failure = fn.errors.find(row => row.tag === tag)
  if (!failure) throw new Error('Unknown Wasm failure tag ' + tag)
  const field = failure.value
  const error = { type: field.declaration ?? field.type }
  // Prelude failures carry no words. Read only the selected payload.
  if (field.fields || field.columns.length || field.type === 'unit') {
    error.value = lift(field, words)
  }
  return { ok: false, error }
}

export async function instantiate({ wasm, write } = {}) {
  const bytes = wasm ?? await load()
  const module = await WebAssembly.compile(bytes)
  if (!matchesSection(module, 'lyren.build', layout.buildId)) {
    throw new Error('Load the JS and Wasm files from the same Lyren build')
  }
  const needsWrite = WebAssembly.Module.imports(module).some(imp =>
    imp.module === 'env' && imp.name === 'write' && imp.kind === 'function')
  if (needsWrite && typeof write !== 'function') {
    throw new TypeError('Missing write option: expected a function')
  }
  const instance = await WebAssembly.instantiate(module, { env: { write } })
  const guest = instance.exports
  const [base, size] = guest.host_buffer().map(n => n >>> 0)
  // A call can make the memory larger, which takes the old view from its bytes.
  let view = new DataView(guest.memory.buffer, base, size)
  const host = {
    cursor: 0,
    busy: false,
    get buffer() {
      const { buffer } = guest.memory
      if (view.buffer !== buffer) view = new DataView(buffer, base, size)
      return view
    },
  }
  const app = Object.fromEntries(Object.entries(layout.exports).map(([name, fn]) => {
    const unit = fn.inputs.length === 1 && fn.inputs[0].type === 'unit' &&
      !fn.inputs[0].loan
    const { ok, returnArea } = fn
    const lends = row => ok.type === 'slice' && row.type === 'slice' &&
      row.loan === 'ref' && row.element.type === ok.element.type
    const inputs = unit ? [] : fn.inputs.map(row => input(row, lends(row)))
    const arity = inputs.length + (returnArea ? 1 : 0)
    return [name, (...args) => {
      if (args.length !== arity) throw new TypeError('Wrong arity for ' + name)
      // Getters and log callbacks must not overwrite a live call's input.
      if (host.busy) throw new Error('Cannot reenter this Wasm instance')
      host.busy = true
      try {
        const call = { host, buffer: host.buffer, cursor: host.cursor, words: [] }
        // Most calls keep nothing in the host buffer and need no list of slices.
        if (returnArea) call.read = []
        if (ok.type === 'slice') call.lent = []
        for (let i = 0; i < inputs.length; i++) inputs[i](call, args[i], 0)
        if (returnArea) place(call, args[inputs.length], fn)
        return result(fn, call, guest[name](...call.words))
      } finally {
        host.busy = false
      }
    }]
  }))
  hosts.set(app, host)
  return app
}
