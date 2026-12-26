// Compare two tightly packed RGBA8 images, such as ImageData or decoded PNGs.
// A tile is a consecutive range of pixels. It can end in the middle of a row.
const tileCapacity = 65536

function validImage({ width, height, data }) {
  return Number.isSafeInteger(width) && width > 0 &&
    Number.isSafeInteger(height) && height > 0 &&
    (data instanceof Uint8Array || data instanceof Uint8ClampedArray) &&
    width * height * 4 === data.byteLength
}

function same(a, b, start, end) {
  for (let i = start; i < end; i++) if (a[i] !== b[i]) return false
  return true
}

function compareTile(module, a, b, mask, start, count, tolerance) {
  const first = 4 * start
  const end = first + 4 * count
  // Identical tiles never need compositing. The output mask starts at zero.
  if (same(a, b, first, end)) return 0

  const input = new Uint8Array(5 + 8 * count)
  new DataView(input.buffer).setUint32(0, count, true)
  input[4] = tolerance
  input.set(a.subarray(first, end), 5)
  input.set(b.subarray(first, end), 5 + 4 * count)
  const header = new Uint8Array(4)
  let cursor = 0, size = 0, changed = 0
  const read = () => input[cursor++] ?? -1
  const write = byte => {
    if (size < 4) header[size] = byte
    else {
      if (size >= count + 4 || (byte !== 0 && byte !== 255)) throw Error('Invalid probe mask')
      mask[start + size - 4] = byte
      if (byte) changed++
    }
    size++
  }
  new WebAssembly.Instance(module, { env: { read, write } }).exports.run()
  if (size !== count + 4 || new DataView(header.buffer).getUint32(0, true) !== changed) {
    throw Error('Invalid probe reply')
  }
  return changed
}

export function comparePixels(source, expected, actual, { tolerance = 0 } = {}) {
  if (!validImage(expected) || !validImage(actual)) throw TypeError('Expected RGBA8 images')
  const { width, height } = expected
  if (width !== actual.width || height !== actual.height) {
    throw RangeError('Image dimensions differ: ' + width + '×' + height +
      ' vs ' + actual.width + '×' + actual.height)
  }
  if (!Number.isInteger(tolerance) || tolerance < 0 || tolerance > 255) {
    throw RangeError('Tolerance must be an integer from 0 to 255')
  }
  const module = source instanceof WebAssembly.Module ? source : new WebAssembly.Module(source)
  const mask = new Uint8Array(width * height)
  let changed = 0
  for (let start = 0; start < mask.length; start += tileCapacity) {
    const count = Math.min(tileCapacity, mask.length - start)
    changed += compareTile(module, expected.data, actual.data, mask, start, count, tolerance)
  }
  return { width, height, changed, mask }
}
