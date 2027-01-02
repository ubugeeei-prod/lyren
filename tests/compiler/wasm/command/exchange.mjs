import assert from 'node:assert/strict'
import { answers, driveDials, runComponent, sprintRun } from './sockets.mjs'

const forever = (1n << 63n) - 1n

function retriedPair(module, last, prefix = []) {
  const result = driveDials(module, [...prefix, 12, 11, 81, 80, 181, 180], last)
  const calls = ['release 2', 'release 1', 'close 181']
  if (last > 0) calls.push('close 180')
  assert.deepEqual(result.calls, calls)
  return result.out
}

export function quadDialsRun(module) {
  for (const [last, value] of [[180, '0x1.ap+1'], [-111, '0x1p-2']]) {
    assert.equal(retriedPair(module, last), `value (${value}, ok 0x1p-1)\n`)
  }
}

function reportDialsRun(module) {
  for (const [last, left] of [[180, 'ok 7'], [-111, 'err refused']]) {
    const out = retriedPair(module, last, [[forever, 0n, 0, 79]])
    const expected = `report (first err refused, peers [pair (${left}, ok 7)])`
    assert.equal(out, `value ${expected}\n`)
  }
}

export const priorDials = [
  ['before_join', beforeJoinRun],
  ['tuple_dials', beforeJoinRun],
  ['argument_dials', beforeJoinRun],
  ['option_dials', m => beforeJoinRun(m, 'some ')],
  ['report_dials', reportDialsRun, 12160, 10080],
]

export function beforeJoinRun(module, prefix = '') {
  const events = [80, 80, 81, 82, 82, 11, 83, 81, 183].map((peer, i) =>
    [forever, BigInt(i), i < 5 ? 0 : 1, peer])
  const result = driveDials(module, events, 0, { lookups: 1, first: -22 })
  assert.deepEqual(result.calls, ['release 1', 'close 183'])
  assert.equal(result.out, `value ${prefix}(err failed, (err failed, ok 7))\n`)
}

// Each call starts one handle. Failure after a wait retries on the
// same port. A different tenth address must survive the site limit.
export function repeatedPeersRun(module, mixed) {
  const calls = [], closed = []
  let pending = 0
  function start(port) {
    calls.push(port)
    assert.ok(calls.length <= 20)
    return calls.length % 2 ? port : port === 89 ? -22 : port + 100
  }
  const out = runComponent(module, {
    '1'(port, ip) {
      assert.ok(!mixed || port < 89)
      assert.equal(ip >>> 0, 0x110200c0)
      return start(port)
    },
    ';'(kind, port, ...words) {
      assert.ok(mixed)
      assert.deepEqual([kind, port, ...words], [1, 89, 0, 0, 0, 65536])
      return start(port)
    },
    '2'(peer) {
      if (peer >= 100) return peer
      if (pending !== peer) return -11
      pending = 0
      return -22
    },
    '7'(peer, kind) {
      assert.equal(kind, 2)
      assert.equal(pending, 0)
      pending = peer
      return peer
    },
    '9'() { return pending },
    ':'(peer) { closed.push(peer) },
  })
  const ports = Array.from({ length: 10 }, (_, i) => i + 80)
  assert.deepEqual(calls, ports.flatMap(p => [p, p]))
  assert.deepEqual(closed, ports.slice(0, 9).map(p => p + 100))
  assert.equal(out, 'ready\n'.repeat(9) + 'value err failed\n')
}

export function literalRun(module) {
  const calls = []
  const out = runComponent(module, {
    '1'(port, ip) {
      calls.push([port, ip >>> 0])
      return port
    },
    ';'(kind, port, ...words) {
      calls.push([kind, port, ...words.map(word => word >>> 0)])
      return -13
    },
    '2'(peer) { return peer },
    '7'() { assert.fail('unexpected wait') },
    '9'() { assert.fail('unexpected sleep') },
    ':'(peer) { calls.push(['close', peer]) },
  })
  assert.deepEqual(calls, [
    [65535, 0x110200c0], ['close', 65535],
    [1, 80, 0x0db82001, 0x1234abcd, 0, 0x0211c000],
    [81, 0x0100007f], ['close', 81],
  ])
  assert.equal(out, 'port 65535\nport 80\nport 65536\nport 81\n' +
    'value (ok 7, err denied, err failed, ok 7)\n')
}

// A local address can fail on submission or after a wake. The timer
// must cancel the live retry, never the already failed handle.
export function literalRetryRun(module) {
  for (const [last, value] of [
    [0, 'ok 9'], [182, 'ok 7'], [-22, 'err failed'], [-13, 'err denied'],
  ]) {
    const attempts = [0, 0, 0], closed = [], forgotten = []
    const events = [81, 181, 82, last ? 182 : 0]
    let now = 0n, ready = 0
    const open = port => {
      const n = ++attempts[port - 80]
      assert.ok(n <= 2)
      if (n === 1 && port === 80) return -22
      return n === 1 ? port : port + 100
    }
    const out = runComponent(module, {
      '1'(port, ip) {
        assert.equal(ip, 0x0100007f)
        return open(port)
      },
      ';'(kind, port, ...words) {
        assert.deepEqual([kind, port, ...words], [1, 81, 0, 0, 0, 65536])
        return open(port)
      },
      '2'(peer) {
        if (peer === 180) return peer
        if (peer !== ready) return -11
        ready = 0
        return peer < 100 ? -22 : peer === 182 ? last : peer
      },
      '7'(peer) { return peer },
      '8'(peer, kind) { forgotten.push([peer, kind]) },
      t() { return now },
      '9'(until) {
        assert.ok(events.length)
        ready = events.shift()
        if (!ready) now = until
        return ready
      },
      ':'(peer) { closed.push(peer) },
    })
    assert.deepEqual(attempts, [2, 2, 2])
    assert.deepEqual(events, [])
    assert.deepEqual(closed, last === 182 ? [180, 181, 182] : [180, 181])
    assert.deepEqual(forgotten, last ? [] : [[182, 2]])
    assert.equal(out, 'value ((ok 7, ok 7), ' + value + ')\n')
  }
}

// One first attempt fails on submission, the other after a wake. Each
// err 22 retries the same address once. Both retries suspend together.
export function localDialsRun(module) {
  const four = [80, 0x0100007f]
  const six = [1, 81, 0x0db82001, 0, 0, 0x00010000]
  const log = 'port 80\nport 81\nport 82\nport 65536\n'
  const denied = []
  const unexpected = () => assert.fail('unexpected operation after denial')
  assert.equal(runComponent(module, {
    '1'(...args) { denied.push(args); return -13 },
    ';'(...args) { denied.push(args); return -13 },
    '2': unexpected, '7': unexpected, '9': unexpected, ':': unexpected, '<': unexpected,
  }), log + 'value (err denied, err denied, err unknown, err failed)\n')
  assert.deepEqual(denied, [four, six])
  for (const [last, first] of [[180, 'ok 7'], [-22, 'err failed'], [-13, 'err denied']]) {
    // The host reuses event 7 for the IPv6 retry. Neither wake belongs
    // to the IPv4 retry, even when both connections are waiting.
    const events = [7, ...Array(100).fill(0), 7, 41], calls = [], closed = []
    const pending = new Map()
    let ready = 0
    const out = runComponent(module, {
      '1'(port, ip) {
        calls.push([port, ip])
        return calls.length === 1 ? -22 : 180
      },
      ';'(kind, port, ...words) {
        calls.push([kind, port, ...words])
        return calls.length === 3 ? 81 : 181
      },
      '2'(peer) {
        assert.ok(![...pending.values()].includes(peer))
        if (peer !== ready) return -11
        ready = 0
        return peer === 81 ? -22 : peer === 180 ? last : peer
      },
      '7'(peer, which) {
        assert.equal(which, 2)
        const event = peer === 180 ? 41 : 7
        assert.ok(!pending.has(event))
        pending.set(event, peer)
        return event
      },
      '9'() {
        assert.ok(events.length)
        const event = events.shift()
        ready = pending.get(event) ?? 0
        if (event) assert.ok(pending.delete(event))
        return event
      },
      ':'(peer) { closed.push(peer) },
      '<'() { assert.fail('unexpected lookup') },
    })
    assert.deepEqual(calls, [four, four, six, six])
    assert.equal(pending.size, 0)
    assert.deepEqual(closed, last > 0 ? [181, 180] : [181])
    assert.deepEqual(events, [])
    assert.equal(out, log + `value (${first}, ok 7, err unknown, err failed)\n`)
  }
  const imports = WebAssembly.Module.imports(module)
  assert.ok(!imports.some(i => i.module === 'e' && i.name === '<'))
}

// DNS chooses another address on the left. The right retries the
// same IPv6 address once. Even a ready event can tie the deadline.
export function retryTimerRun(module) {
  const wake = (time, peer = 0) => [30n, time, 1, peer]
  const run = (events, calls, value = '(ok 9, ok 9)', overrides = {}) => {
    const options = { lookups: 1, localRetry: true, ...overrides }
    const result = driveDials(module, events, 180, options)
    assert.deepEqual(result.calls, calls)
    assert.equal(result.out, 'value ' + value + '\n')
  }
  const pending = [wake(1n, 11), wake(2n, 80), wake(3n, 81)]
  run([...pending, wake(4n, 181), wake(5n, 180)],
    ['release 1', 'close 181', 'close 180'], '(ok 7, ok 8)')
  run([...pending, wake(4n, 180), wake(30n, 181)],
    ['release 1', 'close 180', 'forget 181'])
  run([...pending, wake(30n)], ['release 1', 'forget 180', 'forget 181'])
  run([wake(1n, 81), wake(30n)], ['cancel 1', 'forget 181'])
  run([wake(30n, 81)], ['cancel 1', 'forget 81'])
  // A single DNS answer is never a local probe, even when its event
  // is zero. Only the local dial can retry the same address on 22.
  for (const immediate of [false, true]) {
    const events = immediate ? [] : [wake(1n, 11)]
    const options = { immediate, count: 1, first: -22 }
    run([...events, wake(2n, 80), wake(3n, 81), wake(4n, 181)],
      ['release 1', 'close 181'], '(err failed, ok 8)', options)
  }
}

// Each dial waits for DNS, an IPv4 refusal and an IPv6 success. The
// first wait must not read a stale slot and the second must clear it.
export function betweenDialsRun(module) {
  const first = [[10n, 1n, 1], [10n, 2n, 1, 11], [10n, 4n, 1, 80]]
  const second = [[forever, 17n, 2], [forever, 18n, 2, 12],
    [forever, 20n, 2, 81], [forever, 22n, 2, 181]]
  for (const middle of [
    [[10n, 6n, 1, 180], [10n, 10n, 1], [11n, 11n, 1]],
    [[10n, 10n, 1], [forever, 12n, 1, 180], [17n, 17n, 1]],
  ]) {
    const result = driveDials(module, [...first, ...middle, ...second], 180)
    assert.deepEqual(result.calls, ['release 1', 'close 180', 'release 2', 'close 181'])
    assert.equal(result.out, 'value ((ok 7, ok 7), 10)\n')
  }
}

export function timedDialRun(module) {
  const wake = (time, peer = 0, stop = 10n) => [stop, time, 2, peer]
  const sibling = [wake(1n, 12), wake(2n, 81), wake(3n, 181)]
  const done = ['release 2', 'close 181']
  const run = (events, out, calls) => {
    const result = driveDials(module, events, 180)
    assert.equal(result.out, 'value ' + out + '\n')
    assert.deepEqual(result.calls, calls)
  }
  run([...sibling, wake(10n)], '(ok 9, ok 8)', [...done, 'cancel 1'])
  run([...sibling, wake(10n, 11)], '(ok 9, ok 8)', [...done, 'discard 1'])
  const retry = [...sibling, wake(4n, 11), wake(5n, 80)]
  const closed = [...done, 'release 1', 'close 180']
  const early = Array(100).fill(wake(5n))
  const pause = [...retry, ...early, wake(6n, 180), wake(7n, 0, 9n)]
  run([...pause, wake(9n, 0, 9n)], '(ok 7, ok 8)', closed)
  run([...pause, wake(10n, 0, 9n)], '(ok 9, ok 8)', closed)
  run([...retry, wake(8n, 180), wake(10n)], '(ok 9, ok 8)', closed)
  for (const peer of [0, 180]) {
    run([...retry, ...early, wake(10n, peer)], '(ok 9, ok 8)',
      [...done, 'release 1', 'forget 180'])
  }
  const first = [wake(1n, 11), wake(2n, 80), wake(3n, 180)]
  run([...first, wake(4n, 12, 6n), wake(5n, 81, 6n), wake(6n, 181, 6n)],
    '(ok 7, ok 8)', ['release 1', 'release 2', 'close 180', 'close 181'])
  run([...first, wake(20n, 0, 6n)],
    '(ok 0, ok 0)', ['release 1', 'close 180', 'cancel 2'])
  run([wake(1n), wake(10n), wake(20n, 12, 20n)], '(ok 0, ok 0)',
    ['cancel 1', 'discard 2'])
}

export function afterLookupRun(module) {
  const dial = [[10n, 10n, 2], [forever, 12n, 2, 12], 81, 181]
  for (const [wake, first, release] of [
    [[5n, 5n, 1], 9, 'cancel 1'],
    [[5n, 5n, 1, 11], 9, 'discard 1'],
    [[5n, 3n, 1, 11], 1, 'release 1'],
  ]) {
    const result = driveDials(module, [wake, ...dial], 180)
    assert.deepEqual(result.calls, [release, 'release 2', 'close 181'])
    assert.equal(result.out, 'value ((' + first + ', ok 7), 10)\n')
  }
}

// Hold both outer siblings on the first address until the inner join
// finishes. Each list encodes its owner and index in every IPv4 address.
export function reuseDialsRun(module) {
  // Leave each outer sibling pending on its own, including the odd last key.
  finishDials(module, 85, 80)
  finishDials(module, 80, 85)
  // Keep both outer lookups pending while three successive lookups
  // reuse event 22 before, inside and after the inner join.
  finishDials(module, 85, 80, true)
}

function finishDials(module, first, last, pending = false) {
  const labels = ['left', 'before', 'one', 'two', 'after', 'right']
  const events = pending
    ? [22, 81, 23, 83, 22, 82, 22, 84, 21, 24, first, last]
    : [81, 83, 82, 84, first, last]
  const names = [], released = [], closed = []
  const attempts = labels.map(() => 0)
  const memory = new WebAssembly.Memory({ initial: 1023, maximum: 1023 })
  let ready = 0
  const out = runComponent(module, {
    m: memory,
    '<'(id, op) {
      if (!id) return names.push('')
      if (op < 256) {
        names[id - 1] += String.fromCharCode(op)
        return 0
      }
      const port = 80 + labels.findIndex(label => names[id - 1] === label + '.test')
      assert.ok(port >= 80)
      const event = pending ? [21, 22, 22, 23, 22, 24][port - 80] : 0
      if (op === 256) return event
      if (op === 257) {
        if (pending) {
          assert.equal(ready, event)
          ready = 0
        }
        return 32
      }
      if (op === 259) {
        released.push(port)
        return 0
      }
      const i = op - 260
      assert.ok(i >= 0 && i < 32 * 18 && i % 18 !== 1 && i % 18 < 6)
      return [0, 0, 192, port, 2, Math.floor(i / 18)][i % 18]
    },
    '1'(port, ip) {
      assert.ok(released.includes(port))
      const n = attempts[port - 80]++
      assert.ok(n < 32)
      assert.equal(ip, 192 | port << 8 | 2 << 16 | n << 24)
      if (n === 1) return -11 // A failed start has no handle to poll.
      return n === 0 ? port : n === 31 ? port + 100 : -111
    },
    ';'() { assert.fail('unexpected IPv6 dial') },
    '2'(peer) {
      assert.ok(peer >= 0)
      return peer > 100 ? peer : peer === ready ? -111 : -11
    },
    '7'(peer) { return peer },
    '9'(until) {
      assert.equal(until, forever)
      assert.ok(events.length)
      ready = events.shift()
      return ready
    },
    ':'(peer) { closed.push(peer) },
  })
  assert.equal(out, 'value (ok 7, (ok 7, (ok 7, ok 7), ok 7), ok 7)\n')
  assert.deepEqual(attempts, [32, 32, 32, 32, 32, 32])
  assert.deepEqual(events, [])
  const order = pending ? [81, 83, 82, 84, 80, 85] : [80, 81, 85, 82, 83, 84]
  assert.deepEqual(released, order)
  assert.deepEqual(closed, [181, 183, 182, 184, first + 100, last + 100])
  // Static data and the active frame fit together in the first 8 KiB.
  const end = Buffer.from(memory.buffer, 0, 65536).findLastIndex(byte => byte !== 0)
  assert.ok(end < 8192, 'last byte in use ' + end)
}

export function portsRun(module) {
  const events = [], rows = answers()
  let name = ''
  const out = runComponent(module, {
    t: () => 0n,
    '<'(id, op) {
      if (!id) return 1
      if (op < 256) name += String.fromCharCode(op)
      if (op === 256) events.push(name)
      if (op === 257) return 2
      if (op === 259) events.push('released')
      if (op >= 260) return rows.readUInt8(op - 260)
      return 0
    },
    '1'(port, ip) {
      events.push([port, ip >>> 0])
      return -111
    },
    ';'(kind, port, ...words) {
      assert.equal(kind, 1)
      events.push([port, ...words.map(word => word >>> 0)])
      return 41
    },
    '2'(peer) { return peer },
    '7'() { assert.fail('unexpected wait') },
    '8'() { assert.fail('unexpected cancellation') },
    '9'() { assert.fail('unexpected sleep') },
    ':'(peer) { events.push(['closed', peer]) },
  })
  assert.deepEqual(events, ['Last.Example.', 'released', [65535, 0x110200c0],
    [65535, 0x0db82001, 0, 0, 0xabcd0000], ['closed', 41],
  ])
  assert.equal(out, 'port 65536\nport 65535\nvalue (err failed, ok 7)\n')
}

// Format one list while a dial is suspended on the other. Try the
// opposite order too, keeping the text across both connection attempts.
export function resolvedRun(module) {
  const names = 'ok "192.0.2.17 2001:db8:0:0:0:0:0:abcd"'
  const result = peer => `((${names}, ${peer}), ok "127.0.0.1")`
  sprintRun(module, [12, 11, 80, 180], 180, result('ok 7'),
    ['release 2', 'release 1', 'close 180'])
  sprintRun(module, [11, 12, 80, 180], -13, result('err denied'),
    ['release 1', 'release 2'])
  reusedEventRun(module)
}

// TCP reuses the second lookup's event. The first wake still blocks,
// registration returns zero once, then a different event for the same peer.
function reusedEventRun(module) {
  const names = [], calls = []
  const events = [12, 12, 11, 29]
  const registrations = [12, 0, 29]
  const out = runComponent(module, {
    '<'(id, op) {
      if (!id) return names.push('')
      if (op < 256) {
        names[id - 1] += String.fromCharCode(op)
        return 0
      }
      if (op === 256) return 10 + id
      assert.equal(events.length, id === 1 ? 1 : 3)
      if (op === 257) return id === 1 ? 33 : 1
      if (op === 259) {
        calls.push('release ' + id)
        return 0
      }
      assert.ok(op >= 260 && op < 260 + 32 * 18)
      const offset = (op - 260) % 18
      assert.notEqual(offset, 1)
      if (id === 1) {
        if (offset === 0) return 1
        // Only one digit of the last four-byte store belongs to the text.
        return op >= 260 + 32 * 18 - 2 ? 0 : 255
      }
      assert.ok(op < 266)
      return [0, 0, 192, 0, 2, 255][offset]
    },
    '1'(port, ip) {
      assert.deepEqual(calls, ['release 2'])
      assert.deepEqual([port, ip >>> 0], [80, 0xff0200c0])
      return 80
    },
    ';'() { assert.fail('unexpected IPv6 dial') },
    '2'(peer) {
      assert.equal(peer, 80)
      assert.notEqual(events.length, 1, 'DNS woke the pending connection')
      return events.length ? -11 : peer
    },
    '7'(peer, kind) {
      assert.deepEqual([peer, kind], [80, 2])
      assert.ok(registrations.length)
      const event = registrations.shift()
      calls.push('wait ' + event)
      return event
    },
    '8'() { assert.fail('unexpected cancellation') },
    '9'(until) {
      assert.equal(until, forever)
      assert.ok(events.length)
      return events.shift()
    },
    ':'(peer) { calls.push('close ' + peer) },
  })
  const full = 'ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff '
  const text = full.repeat(31) + 'ffff:ffff:ffff:ffff:ffff:ffff:ffff:0'
  assert.equal(out, `value ((ok "${text}", ok 7), ok "127.0.0.1")\n`)
  assert.deepEqual(names, ['first.invalid', 'second.invalid'])
  assert.deepEqual(calls, [
    'release 2', 'wait 12', 'wait 0', 'wait 29', 'release 1', 'close 80',
  ])
}

// The textual lookup and the dial receive different lists. A tied
// response must be released without polling it or touching its bytes.
export function computedLookupRun(module) {
  const value = (text, dial) => `(${text}, ${dial}, ok "127.0.0.1", ok 7)`
  const late = '(err 200, ok 9, err 200, ok 9)'
  const run = (events, expected, calls, options = {}) => {
    const result = driveDials(module, events, 180, { localRetry: true, ...options })
    assert.equal(result.out, 'value ' + expected + '\n')
    assert.deepEqual(result.calls, calls)
  }
  run([12, 80, 11, 81, 181, 180], value('ok "192.0.2.17"', 'ok 7'),
    ['release 2', 'release 1', 'close 181', 'close 180'], { count: [1, 2] })
  run([11, 12, 80, 81, 181], value('ok "192.0.2.17 2001:db8:0:0:0:0:0:abcd"', 'err failed'),
    ['release 1', 'release 2', 'close 181'], { count: [2, 1], first: -22 })
  run([81, 181], value('err 200', 'err denied'),
    ['release 1', 'release 2', 'close 181'], { count: [0, -13], immediate: true })
  run([[30n, 30n]], late, ['cancel 1', 'cancel 2', 'forget 81'])
  run([11, [30n, 30n, 2, 12]], late, ['release 1', 'discard 2', 'forget 81'])
  run([12, 80, 180, 81, [30n, 30n, 2, 11]], late,
    ['release 2', 'close 180', 'discard 1', 'forget 181'])
}

export function exchangeRun(module, rounds = false) {
  for (const mixed of [false, true]) driveClients(module, '', 0, { mixed, rounds })
}

// Let the second callback fail while the first waits for more room,
// checks an unfinished flush after an early wake, or waits for input.
export function interruptedRun(module) {
  driveClients(module, 'write', 1)
  driveClients(module, 'flush', 2)
  driveClients(module, 'read', 5)
}

// Interleave both clients through DNS, the last address, short writes
// and a read. The two DNS replies have different address ranges.
function driveClients(module, stop, writeWakes, { mixed = false, rounds = false } = {}) {
  const m = new WebAssembly.Memory({ initial: 1023, maximum: 1023 })
  const mem = Buffer.from(m.buffer)
  const names = [], released = [], closed = []
  const pending = new Set(), ready = new Set()
  const tried = [0, 0], sent = ['', '']
  let polls = 0, accepted = 0, checked = false
  // Mix both families at different offsets. Both lists end with an IPv6
  // address, whose last word identifies the attempt.
  const ipv6 = (id, index) => mixed && (index + id) % 3 !== 1
  function attempt(port, six) {
    const slot = port - 80
    assert.ok(released.includes(slot + 1))
    assert.equal(six, ipv6(slot + 1, tried[slot]))
    return [slot + 1, ++tried[slot]]
  }
  const out = runComponent(module, {
    m,
    t() { return 0n },
    '<'(id, op) {
      if (!id) return names.push('')
      if (op < 256) names[id - 1] += String.fromCharCode(op)
      if (op === 256) {
        pending.add(id)
        return id
      }
      if (op === 257) {
        assert.ok(ready.delete(id))
        return 33 // only the first 32 may be read
      }
      if (op === 259) released.push(id)
      if (op >= 260) {
        assert.ok(!released.includes(id))
        const index = Math.floor((op - 260) / 18)
        assert.ok(index < 32)
        const offset = (op - 260) % 18
        if (ipv6(id, index)) {
          return [
            1, 0, 1, 32, 184, 13, id, 0, 0, 0, 254, 202, 173, 222, index + 1, 0, 52, 18,
          ][offset]
        }
        return [0, 0, 192, 0, id, index + 1][offset] ?? 0
      }
      return 0
    },
    '1'(port, ip) {
      const [id, number] = attempt(port, false)
      assert.equal(ip & 0xffffff, 192 + (id << 16))
      assert.equal(ip >>> 24, number)
      return port
    },
    ';'(kind, port, a, b, c, d) {
      assert.equal(kind, 1)
      const [id, number] = attempt(port, true)
      assert.deepEqual([a, b, c >>> 0, d],
        [0x0db82001, id, 0xdeadcafe, 0x12340000 + number])
      return port
    },
    '2'(peer) {
      if (!ready.delete(10 * peer + 2)) return -11
      return tried[peer - 80] === 32 ? peer : -111
    },
    '5'(peer, from, size) {
      const slot = peer - 80
      const bytes = mem.toString('utf8', from, from + size)
      assert.equal(bytes, 'hello'.slice(sent[slot].length))
      if (!ready.delete(10 * peer + 1)) return -11
      sent[slot] += bytes[0]
      if (stop === 'flush') {
        accepted = 1
        return -11
      }
      return 1
    },
    '4'(peer, at, size) {
      assert.equal(sent[peer - 80], 'hello')
      assert.equal(size, 3)
      if (!ready.delete(10 * peer)) return -11
      return mem.write(peer === 80 ? 'xx' : 'yyy', at)
    },
    '7'(peer, kind) {
      if (kind === 3) {
        const count = accepted
        accepted = 0
        return count
      }
      if (kind === 4) {
        assert.equal(stop, 'flush')
        if (ready.delete(801)) checked = true
        return -11
      }
      const key = 10 * peer + kind
      if (rounds && ready.has(key)) return 0
      pending.add(key)
      return key
    },
    '8'(peer, kind) {
      assert.ok(stop)
      assert.equal(peer, 80)
      assert.equal(kind, stop === 'read' ? 0 : 1)
      assert.deepEqual(closed, [81])
      assert.ok(pending.delete(10 * peer + kind))
    },
    '9'(until) {
      const deadline = polls === 0 ? 0n : closed.length ? 1n : forever
      assert.equal(until, rounds ? deadline : forever)
      assert.ok(++polls <= 78)
      let key = pending.values().next().value
      if (writeWakes && pending.has(801)) {
        key = 801
        writeWakes--
      }
      assert.ok(pending.delete(key))
      ready.add(key)
      return key
    },
    ':'(peer) { closed.push(peer) },
  })
  assert.equal(out, stop ? 'value err oom\n' : 'value (ok 2, ok 3)\n')
  assert.deepEqual(names, ['first.invalid', 'second.invalid'])
  assert.deepEqual(released, [1, 2])
  assert.deepEqual(tried, [32, 32])
  assert.deepEqual(closed, stop ? [81, 80] : [80, 81])
  assert.equal(checked, stop === 'flush')
  assert.equal(writeWakes + accepted, 0)
  if (stop) assert.deepEqual(sent, [stop === 'read' ? 'hello' : 'h', ''])
  assert.equal(pending.size + ready.size, 0)
}
