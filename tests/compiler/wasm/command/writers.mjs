import assert from 'node:assert/strict'
import { withImport } from './modules.mjs'
import { answers, runComponent, socketModule } from './sockets.mjs'

// Drive the Preview 2 adapter itself. The peer must be able to read
// before the sender closes, even when the last write took every byte.
function adapter(component, overrides = {}) {
  const module = withImport(component, i => i.module === 'x' && i.name === 'N')
  const host = Object.fromEntries(WebAssembly.Module.imports(module)
    .map(({ name }) => [name, () => assert.fail('unexpected socket call ' + name)]))
  const m = new WebAssembly.Memory({ initial: 1 })
  const mem = new DataView(m.buffer)
  const writes = []
  let room = 3, pending = true
  Object.assign(host, {
    m,
    a: () => 256,
    H(_, at) { // accept yields a socket with two streams
      mem.setUint8(at, 0)
      mem.setUint32(at + 4, 42, true)
      mem.setUint32(at + 8, 43, true)
      mem.setUint32(at + 12, 44, true)
    },
    M(out, at) {
      assert.equal(out, 44)
      if (room === -1) {
        mem.setUint8(at, 1)
        mem.setUint8(at + 8, 1) // closed
        return
      }
      mem.setUint8(at, 0)
      mem.setBigUint64(at + 8, BigInt(room), true)
    },
    v(out, from, n) {
      writes.push([out, from, n])
      return n
    },
    N(_, at) {
      mem.setUint8(at, 0)
      if (pending) room = 0
    },
    L: out => out + 1,
    ...overrides,
  })
  // In rounds the first registration after a wake must see the event.
  // Use the component's own poll list to deliver the writable handle.
  const list = withImport(component, i => i.module === 'x' && i.name === 'p')
  const { exports: poll } = new WebAssembly.Instance(list, { x: {
    m, a: () => 512, f() {}, t: () => 46, d() {},
    p(from, count, at) {
      assert.ok(count > 0)
      assert.equal(mem.getUint32(from, true), 45)
      mem.setUint32(at, 516, true)
      mem.setUint32(at + 4, 1, true)
      mem.setUint32(516, 0, true)
    },
  } })
  Object.assign(host, { w: poll.w, c: poll.c })
  const { exports: tcp } = new WebAssembly.Instance(module, { x: host })
  const imports = WebAssembly.Module.imports(socketModule(component))
  const events = imports.some(i => i.name === '<') ? lookupPoll(component, m, poll) : poll
  return {
    tcp, next: events['9'], writes,
    setRoom(n) { room = n }, setPending(value) { pending = value },
  }
}

// A command that imports DNS delivers every wake through sync_lookup.
// A pending flush must not cause a read on a resolver stream.
function lookupPoll(component, m, poll) {
  const module = withImport(component, i => i.module === 'x' && i.name === '9')
  const host = Object.fromEntries(WebAssembly.Module.imports(module)
    .map(({ name }) => [name, () => assert.fail('unexpected lookup call ' + name)]))
  return new WebAssembly.Instance(module, { x: { ...host, m, '9': poll['9'] } }).exports
}

function flushRun(component, first) {
  const { tcp, next, writes, setRoom, setPending } = adapter(component)
  const peer = tcp['3'](128)
  const send = (from, size) => tcp['5'](peer, from, size)
  setRoom(first)
  assert.equal(send(100, 3), -11)
  const event = tcp['7'](peer, 1)
  assert.ok(event > 0)
  assert.equal(send(100, 3), -11)
  tcp['8'](peer, 0) // cancelling a read must preserve the write
  setRoom(1)
  assert.equal(next(0n), event)
  assert.equal(tcp['7'](peer, 1), 0)
  assert.equal(send(100, 3), first)
  assert.equal(send(103, 4), -11)
  tcp['8'](peer, 1) // cancelling this wait discards its result
  setPending(false)
  setRoom(2)
  assert.equal(send(200, 4), 2)
  setPending(true)
  assert.equal(send(202, 2), -11)
  setRoom(-1)
  assert.equal(send(202, 2), -32)
  setRoom(1)
  assert.equal(send(204, 2), -11)
  assert.equal(tcp['7'](peer, 3), 1)
  assert.equal(tcp['7'](peer, 3), 0)
  assert.equal(tcp['7'](peer, 4), -11)
  setRoom(-1)
  assert.equal(tcp['7'](peer, 4), -32)
  assert.deepEqual(writes, [
    [44, 100, first], [44, 103, 1], [44, 200, 2], [44, 202, 2], [44, 204, 1],
  ])
}

export function writersRun(component, rounds) {
  flushRun(component, 3)
  flushRun(rounds, 1) // One pending byte has the same value as a lookup tag.
  writePair(component, false)
  assert.ok(rounds.length < 15360, 'round_writers ' + rounds.length)
  writePair(rounds, true)
}

// Complete the first flush between the two children's calls. A count
// saved on the stream would let the second writer claim the first one's
// four bytes and send "long" twice, even though both calls report success.
function writePair(component, retry) {
  const module = socketModule(component)
  const imports = WebAssembly.Module.imports(module)
  for (const name of [';', '<'])
    assert.equal(imports.some(i => i.module === 'e' && i.name === name), retry)
  const m = new WebAssembly.Memory({ initial: 1023, maximum: 1023 })
  const bytes = Buffer.from(m.buffer)
  for (const [limit, delayed] of [[8, false], [2, false], [1, false], [2, true]]) {
    const sent = []
    let busy = false, polls = 0
    const { tcp, next, setRoom } = adapter(component, {
      v(_, at, count) {
        sent.push(bytes.toString('utf8', at, at + count))
        return count
      },
      N() {
        busy = true
        setRoom(0)
      },
      P() {}, Q() {}, O() {}, f() {},
    })
    setRoom(limit)
    const addresses = answers()
    const attempts = []
    const out = runComponent(module, {
      m,
      t() { return 0n },
      '<'(id, op) {
        if (!id) return 1
        if (op === 257) return 2
        if (op >= 260) return addresses.readUInt8(op - 260)
        return 0
      },
      '1'(port, ip) {
        assert.equal(port, 80)
        assert.equal(ip, retry ? 0x110200c0 : 0x0100007f)
        attempts.push(4)
        if (retry) return -111
        return tcp['3'](128)
      },
      ';'(kind, port, ...words) {
        assert.deepEqual([kind, port, ...words.map(x => x >>> 0)],
          [1, 80, 0x0db82001, 0, 0, 0xabcd0000])
        attempts.push(6)
        return tcp['3'](128)
      },
      '2'(peer) { return peer },
      '5'(peer, at, count) {
        const n = tcp['5'](peer, at, count)
        if (busy && !delayed) setRoom(limit)
        busy = false
        return n
      },
      '7': tcp['7'],
      '8': tcp['8'],
      '9'(until) {
        assert.ok(++polls <= 10)
        if (delayed && polls % 2 === 0) setRoom(limit)
        return next(until)
      },
      ':': tcp[':'],
    })
    assert.equal(out, 'value ok (ok (), ok ())\n')
    assert.deepEqual(attempts, retry ? [4, 6] : [4])
    assert.ok(polls > 0)
    const text = sent.join('')
    assert.equal(text.replace('x', ''), 'long')
    assert.equal(text.length, 5)
  }
}
