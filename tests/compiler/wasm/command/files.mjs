import assert from 'node:assert/strict'
import { runComponent } from './sockets.mjs'

// get_directories returns a single (handle, name, length) row.
function preopen(mem, at) {
  mem.writeUInt32LE(2048, at)
  mem.writeUInt32LE(1, at + 4)
  mem.writeUInt32LE(42, 2048)
  mem.writeUInt32LE(2080, 2052)
  mem.writeUInt32LE(1, 2056)
  mem.write('.', 2080)
}

// Metadata and DNS each need their own import. The two paths have the
// same identity so the only open must be the read after the lookup.
export function copyLookupRun(module) {
  const m = new WebAssembly.Memory({ initial: 1023, maximum: 1023 })
  const mem = Buffer.from(m.buffer)
  const calls = []
  let name = ''
  const out = runComponent(module, {
    m,
    P(at) { preopen(mem, at) },
    H(folder, flags, from, size, at) {
      mem[at] = 0
      mem[at + 8] = 5
    },
    Q(folder, flags, from, size, at) {
      calls.push(mem.toString('utf8', from, from + size))
      mem[at] = 0
      mem.writeBigUInt64LE(1n, at + 8)
      mem.writeBigUInt64LE(2n, at + 16)
    },
    '<'(id, op) {
      if (!id) return 1
      if (op < 256) name += String.fromCharCode(op)
      if (op === 256) calls.push(name)
      if (op === 257) return -13
      if (op === 259) calls.push('released')
      return 0
    },
    '9'() { assert.fail('lookup completed immediately') },
    A(folder, flags, from, size, create, access, at) {
      calls.push('open ' + mem.toString('utf8', from, from + size))
      mem[at] = 0
      mem.writeUInt32LE(11, at + 4)
    },
    K(file, offset, at) {
      mem[1024] = 0
      return offset === 0n ? mem.write('kept', at) : 0
    },
    L() { assert.fail('copy would overwrite its source') },
    O(file) { assert.equal(file, 11) },
  })
  assert.deepEqual(calls, ['source', 'alias', 'one.example', 'released', 'open source'])
  assert.equal(out, 'value (err 22, err 13, ok "kept")\n')
}

// Fetch the preopens once, read a file, format the answers and read
// again. The directory list and the first result must both survive.
export function hostsRun(module) {
  const address = Array(8).fill('ffff').join(':')
  for (const count of [1, 24, 25, 26, 31, 32, 33]) {
    const m = new WebAssembly.Memory({ initial: 1023, maximum: 1023 })
    const mem = Buffer.from(m.buffer)
    let folders = 0, opened = 0, closed = 0
    const out = runComponent(module, {
      m,
      P(at) {
        folders++
        preopen(mem, at)
      },
      A(folder, flags, from, size, create, access, result) {
        assert.equal(folder, 42)
        assert.equal(mem.toString('utf8', from, from + size), 'hosts')
        mem[result] = 0
        mem.writeUInt32LE(11 + opened++, result + 4)
      },
      K(file, offset, at, size) {
        mem[1024] = 0
        if (offset !== 0n) return 0
        assert.ok(size >= 5)
        return mem.write(file === 11 ? 'alpha' : 'bravo', at)
      },
      O(file) { assert.equal(file, 11 + closed++) },
      '9'() { assert.fail('lookup completed immediately') },
      '<'(id, op) {
        if (!id) return 1
        if (op === 257) return count
        if (op < 260) return 0
        // One IPv6 tag, a padding byte and sixteen bytes of address.
        return [1, 0][(op - 260) % 18] ?? 255
      },
    })
    assert.deepEqual([folders, opened, closed], [1, 2, 2])
    const names = Array(Math.min(count, 32)).fill(address).join(' ')
    assert.equal(out, `value (ok "alpha", ok "${names}", ok "bravo")\n`)
  }
}
