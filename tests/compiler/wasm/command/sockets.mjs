import assert from 'node:assert/strict'

// Drive the command directly to control completion order without a network.
export function socketModule(component) {
  const sockets = ['0', '1', ';', '<']
  return withImport(component, i => i.module === 'e' && sockets.includes(i.name))
}

export function withImport(component, matches) {
  let at = 8
  while (at < component.length) {
    const kind = component[at++]
    let size = 0, shift = 0
    do {
      size |= (component[at] & 127) << shift
      shift += 7
    } while (component[at++] & 128)
    if (kind === 1) {
      const module = new WebAssembly.Module(component.subarray(at, at + size))
      if (WebAssembly.Module.imports(module).some(matches)) return module
    }
    at += size
  }
  assert.fail('missing socket imports')
}

export function runComponent(module, calls) {
  const memory = calls.m ?? new WebAssembly.Memory({ initial: 1023, maximum: 1023 })
  let out = ''
  const host = {
    m: memory,
    o: () => 1,
    e: () => 2,
    w(stream, from, count, result) {
      assert.equal(stream, 1)
      out += Buffer.from(memory.buffer, from, count).toString()
      if (result !== undefined) new DataView(memory.buffer).setUint8(result, 0)
      return count
    },
    x(code) { assert.fail('unexpected exit ' + code) },
    ...calls,
  }
  const { exports } = new WebAssembly.Instance(module, { e: host })
  assert.equal(exports['0'](), 0)
  return out
}

// Two variant records, with 16-bit IPv6 groups in little-endian order.
export function answers() {
  const addresses = Buffer.alloc(36)
  addresses.set([192, 0, 2, 17], 2)
  addresses.set([1, 0, 1, 32, 184, 13], 18)
  addresses.writeUInt16LE(0xabcd, 34)
  return addresses
}

// The second reply arrives first, either immediately or after a wait.
export function addressesRun(module) {
  for (const [counts, expected, immediate] of [
    [[2, 1], ['192.0.2.17', '2001:db8::abcd']],
    [[0, -13], ['unknown', 'denied']],
    [[1, -13], ['192.0.2.17', 'denied'], true],
  ]) {
    const names = [], released = [], events = immediate ? [11] : [12, 11]
    const data = answers()
    let ready = 0
    const out = runComponent(module, {
      '9'() {
        assert.deepEqual(names, ['One.Example.', 'Two.Example.'])
        assert.ok(events.length)
        ready = events.shift()
        return ready
      },
      '<'(id, op) {
        if (!id) return names.push('')
        if (op < 256) {
          names[id - 1] += String.fromCharCode(op)
          return 0
        }
        if (op === 256 && immediate && id === 2) {
          ready = 12
          return 0
        }
        if (op === 256) return 10 + id
        assert.equal(ready, 10 + id)
        if (op === 257) return counts[id - 1]
        if (op === 259) {
          released.push(id)
          return 0
        }
        assert.ok(op >= 260 && counts[id - 1] > 0)
        return data.readUInt8((id - 1) * 18 + op - 260)
      },
    })
    assert.deepEqual(released, [2, 1])
    assert.equal(out, `value ("${expected[0]}", "${expected[1]}")\n`)
  }
}

export function lookupRun(module) {
  const names = ['one.test.', 'two.test', '18446744073709551617.test', 'none.test',
    'wait.test', 'ready.test', 'quit.test', 'notlocalhost.']
  const started = [], released = [], ready = new Set()
  // One unrelated event precedes the second answer and then the first.
  const events = [99, 12, 11]
  const addresses = answers()
  let next = 0
  const out = runComponent(module, {
    '9'() {
      assert.equal(started.length, 2)
      assert.ok(events.length)
      const event = events.shift()
      if (event !== 99) ready.add(event - 10)
      return event
    },
    '<'(id, op) {
      if (!id) {
        assert.equal(op, 0)
        started.push('')
        return ++next
      }
      assert.ok(!released.includes(id))
      if (op < 256) {
        started[id - 1] += String.fromCharCode(op)
        return 0
      }
      if (op === 256) {
        assert.equal(started[id - 1], names[id - 1])
        if (id <= 2 || id === 5) return 10 + id
        ready.add(id)
        return 0
      }
      if (op === 258) {
        assert.equal(id, 5)
        released.push(id)
        return 0
      }
      assert.ok(ready.has(id))
      if (op === 257) return [2, 33, -13, 0, 0, 2, -5, -13][id - 1]
      if (op === 259) {
        released.push(id)
        return 0
      }
      assert.ok(op >= 260)
      if (id === 1 || id === 6) return addresses.readUInt8(op - 260)
      assert.equal(id, 2)
      assert.ok(op - 260 < 18 * 32)
      return addresses.readUInt8((op - 260) % 18)
    },
  })
  assert.deepEqual(started, names)
  assert.deepEqual(released, [2, 1, 3, 4, 6, 7, 5, 8])
  const many = Array(32).fill('192.0.2.17').join(' ')
  assert.equal(out, `value ("192.0.2.17 2001:db8:0:0:0:0:0:abcd", "${many}", ` +
    'err 13, err 200, err 200, err 200, err 200, ok "127.0.0.1", 1, ' +
    'err 13, ok "127.0.0.1", err 200)\n')
}

// A tuple advances time on a poll. A bare instant advances it on a clock
// read, modelling time spent running between polls.
// A wake can arrive after the deadline.
// Its task has already retired, so release that response (259) and cancel
// only lookups that are still pending (258).
export function deadlineRun(module, events, expected, calls) {
  let now = 0n, next = 0
  const seen = []
  const out = runComponent(module, {
    t() {
      if (typeof events[0] === 'bigint') now = events.shift()
      return now
    },
    '9'(until) {
      assert.ok(events.length)
      const [deadline, wake, event] = events.shift()
      assert.equal(until, deadline)
      now = wake
      return event
    },
    '<'(id, op) {
      if (!id) return ++next
      if (op < 256) return 0
      seen.push([id, op])
      if (op === 256) return 10 + id
      if (op === 257) return -13
      return 0
    },
  })
  assert.deepEqual(events, [])
  assert.deepEqual(seen, calls)
  assert.equal(out, 'value ' + expected + '\n')
}

// The first address refuses the connection. The second one succeeds.
// The direct call with an invalid port and the empty label need no host.
export function dialRun(module, shared = false, retryLocal = false) {
  let name = ''
  const addresses = answers()
  const seen = []
  const out = runComponent(module, {
    '<'(id, op) {
      if (!id) return 1
      if (op < 256) name += String.fromCharCode(op)
      if (op === 256) assert.equal(name, 'offline.invalid')
      if (op === 257) return 2
      if (op === 259) seen.push('released')
      if (op >= 260) return addresses.readUInt8(op - 260)
      return 0
    },
    '1'(port, ip) {
      seen.push([port, ip >>> 0])
      if (shared && port === 81) return retryLocal && seen.length === 1 ? -22 : 41
      return -111
    },
    ';'(kind, port, ...words) {
      seen.push([kind, port, ...words.map(word => word >>> 0)])
      return 42
    },
    '2'(peer) { return peer },
    '7'() { assert.fail('unexpected wait') },
    '9'() { assert.fail('unexpected sleep') },
    ':'(peer) { seen.push(['closed', peer]) },
  })
  // Each IPv6 word holds the earlier group in its low 16 bits.
  const retry = ['released', [80, 0x110200c0],
    [1, 80, 0x0db82001, 0, 0, 0xabcd0000], ['closed', 42]]
  if (shared) {
    const local = [81, 0x0100007f]
    const attempts = retryLocal ? [local, local] : [local]
    assert.deepEqual(seen, [...attempts, ['closed', 41], ...retry])
    assert.equal(out, 'once\nvalue (ok 7, ok 7)\n')
  } else {
    assert.deepEqual(seen, retry)
    assert.equal(out, 'value (err failed, err unknown, ok 7)\n')
  }
}

// Both names must be pending before either reply. Refuse each IPv4
// connection after a wait. The second task finishes both attempts first.
export function redialRun(module, last) {
  const { out, calls } = driveDials(module, [12, 11, 81, 181, 80, 180], last)
  const expected = ['release 2', 'release 1', 'close 181']
  if (last >= 0) expected.push('close 180')
  assert.deepEqual(calls, expected)
  const first = last < 0 ? 'err denied' : 'ok (7, 5000000000)'
  assert.equal(out, 'value (' + first + ', ok "replyreply")\n')
}

export const taggedCases = [
  ['tagged', 'left port\nfirst\nsecond\nright port\n'],
  ['queued', 'left\nright\n'],
  ['deferred', 'between\nready\nleft\nright\n', 30n],
  ['reserved', 'first\nsecond\nprepare\nwait 30\nready\nleft\nright\n', 30n],
  ['saved', 'first\nsecond\nleft port\nright port\n'],
  ['booked', 'first\nsecond\nleft port\nright port\n'],
  ['named', 'first\nleft port\nright port\n'],
]

export function taggedRun(module, last, log, start = 0n) {
  // The second callback starts first. Both callbacks sleep after the
  // retry. A failed first dial still evaluated its inputs before DNS.
  const events = [12, 11, 81, 181, 80, 180]
  const expected = ['release 2', 'release 1']
  // Wake once before the deadline. DNS must still wait.
  if (start) events.unshift(start, start)
  if (last >= 0) {
    events.push([start + 7n, start + 7n])
    expected.push('close 180')
  }
  events.push([start + 8n, start + 8n])
  expected.push('close 181')
  const { out, calls } = driveDials(module, events, last)
  assert.deepEqual(calls, expected)
  const first = last < 0 ? 'err denied' : 'ok (7, 5000000001)'
  assert.equal(out, log + 'value (' + first + ', ok (8, 6000000002))\n')
}

export function readersRun(module) {
  const both = [12, 11, 81, 181, 80, 180, [7n, 7n]]
  const closed = ['release 2', 'release 1', 'close 181']
  sprintRun(module, [...both, [8n, 8n]], 180, '((ok "aaaa", ok "bbbb"), "aa", "bb")',
    [...closed, 'close 180'])
  sprintRun(module, both, -13, '((err denied, ok "bbbb"), "aa", "bb")', closed)
}

export function labelsRun(module) {
  const both = [12, 11, 81, 181, 80, 180]
  const released = ['release 2', 'release 1']
  // Both streams are open. The earlier wake must not close either.
  sprintRun(module, [...both, [7n, 5n], [7n, 7n]], 180, '(ok "bbbb", "aa", "bb")',
    [...released, 'close 181', 'close 180'])
  // A refusal can win while the other callback sleeps.
  sprintRun(module, both, -13, '(err denied, "aa", "bb")',
    [...released, 'close 181'])
  // Early clock and socket wakes must leave the sleeping stream
  // registered for cleanup until the other dial fails.
  const early = [12, 11, 81, 181, [7n, 1n], [7n, 2n, 2, 80], [7n, 4n], [7n, 6n, 2, 180]]
  sprintRun(module, early, -13, '(err denied, "aa", "bb")',
    [...released, 'close 181'])
  sprintRun(module, [11, 80, 180, [8n, 8n]], 180, '(ok "aaaa", "aa", "bb")',
    ['release 1', 'close 180', 'cancel 2'])
}

export function staggeredRun(module, rest = []) {
  // The first early wake starts nothing. Only the first lookup is
  // pending at the second deadline. Deliver the second reply first.
  const start = [[5n, 3n, 0], [5n, 5n, 0], [12n, 12n, 1]]
  const both = [...start, 12, 11, 81, 181, 80, 180]
  const released = ['release 2', 'release 1']
  const finish = [[19n, 19n], [20n, 20n], [22n, 22n], [23n, 23n]]
  sprintRun(module, [...both, ...finish, ...rest], 180,
    '(ok (7, 5000000001), ok (8, 6000000002))', [...released, 'close 180', 'close 181'])
  sprintRun(module, [...both, [20n, 20n], [23n, 23n], ...rest], -13,
    '(err denied, ok (8, 6000000002))', [...released, 'close 181'])
}

export function fallbackRun(module) {
  const retry = [[30n, 5n, 1, 11], [30n, 10n, 1, 80]]
  // Either terminal result wins before the fallback is due.
  for (const last of [180, -13]) {
    const events = [...retry, [30n, 15n, 1, 180]]
    const { out, calls } = driveDials(module, events, last, { lookups: 1 })
    assert.equal(out, last < 0 ? 'value err denied\n' : 'value ok 7\n')
    assert.deepEqual(calls, last < 0 ? ['release 1'] : ['release 1', 'close 180'])
  }
  const second = [[30n, 30n, 1], 12, 81, 181]
  sprintRun(module, [[30n, 20n, 1], ...second], 180, 'ok 8',
    ['release 2', 'close 181', 'cancel 1'])
  sprintRun(module, [...retry, ...second], 180, 'ok 8',
    ['release 1', 'release 2', 'close 181', 'forget 180'])
}

export function nestedRun(module, start) {
  const before = start ? [start, start] : []
  const end = start + 20n
  const result = '((ok "winwin", 5000000001), "win")'
  sprintRun(module, [...before, 11, 80, 180, [end, end]], 180, result,
    ['release 1', 'close 180', 'cancel 2'])
  const pending = [...before, 11, 80, 12, 81]
  sprintRun(module, [...pending, 181, [end, end]], 180, result,
    ['release 1', 'release 2', 'close 181', 'forget 180'])
  // The outer timer can also finish before either attempt.
  sprintRun(module, [...pending, [end, end], 180], -13,
    '((err denied, 5000000001), "win")', ['release 1', 'release 2', 'forget 181'])
}

export function intervalsRun(module) {
  const ready = [[5n, 2n, 1, 11], [5n, 5n, 1], [12n, 7n, 1, 80], [12n, 9n, 1, 180]]
  const first = driveDials(module, [...ready, [12n, 12n, 1]], 180, { lookups: 1 })
  assert.equal(first.out, 'value (ok 7, "aa")\n')
  assert.deepEqual(first.calls, ['release 1', 'close 180'])
  // Waking at 8 moves the second deadline to 15.
  const forever = (1n << 63n) - 1n
  const late = [[5n, 8n, 1], [15n, 15n, 1], [forever, 16n, 1, 11],
    [forever, 17n, 1, 80], [forever, 18n, 1, 180]]
  const second = driveDials(module, late, -13, { lookups: 1 })
  assert.equal(second.out, 'value (err denied, "aa")\n')
  assert.deepEqual(second.calls, ['release 1'])
}

export function secondTickRun(module) {
  const before = [[5n, 1n, 1, 11], [5n, 2n, 1, 80], [5n, 3n, 1, 180]]
  const after = [[5n, 5n, 1], [12n, 6n, 1, 11], [12n, 7n, 1, 80]]
  for (const events of [before, [...after, [12n, 9n, 1, 180]]]) {
    const { out, calls } = driveDials(module, events, 180, { lookups: 1 })
    assert.equal(out, 'value ok 7\n')
    assert.deepEqual(calls, ['release 1', 'close 180'])
  }
  const expired = driveDials(module, [...after, [12n, 12n, 1]], 180, { lookups: 1 })
  assert.equal(expired.out, 'value ok 9\n')
  assert.deepEqual(expired.calls, ['release 1', 'forget 180'])
}

export function abandonRun(module, events, expected) {
  sprintRun(module, events, 180, 'err oom', expected)
}

export function cutoffRun(module, events, result, expected) {
  sprintRun(module, events, 180, result, expected, 100n)
}

export function sprintRun(module, events, last, result, expected, deadline) {
  const { out, calls } = driveDials(module, events, last, { deadline })
  assert.deepEqual(calls, expected)
  assert.equal(out, 'value ' + result + '\n')
}

export function driveDials(module, events, last, options = {}) {
  const { deadline, lookups = 2, localRetry, rounds } = options
  const { immediate, count = 2, first = -111, hosts: dns } = options
  let now = options.start ?? 0n, attempts = 0
  const names = [], calls = [], addresses = answers()
  const waiting = new Set(), ready = new Set()
  const out = runComponent(module, {
    '<'(id, op) {
      if (!id) return names.push('')
      if (op < 256) names[id - 1] += String.fromCharCode(op)
      if (op === 256) {
        if (immediate) {
          ready.add(10 + id)
          return 0
        }
        waiting.add(10 + id)
        return 10 + id
      }
      if (op === 257) {
        assert.ok(ready.delete(10 + id))
        return Array.isArray(count) ? count[id - 1] : count
      }
      if (op === 258) {
        assert.ok(waiting.delete(10 + id))
        calls.push('cancel ' + id)
      }
      if (op === 259) calls.push((ready.delete(10 + id) ? 'discard ' : 'release ') + id)
      if (op >= 260) return addresses.readUInt8(op - 260)
      return 0
    },
    '1'(port, ip) {
      if (localRetry) assert.equal(port, 80)
      assert.equal(ip >>> 0, 0x110200c0)
      return port
    },
    ';'(kind, port, ...words) {
      assert.equal(kind, 1)
      assert.deepEqual(words.map(w => w >>> 0), [0x0db82001, 0, 0, 0xabcd0000])
      if (localRetry && port === 81) {
        attempts++
        assert.ok(attempts <= 2)
        return attempts === 1 ? 81 : 181
      }
      return port + 100
    },
    '2'(peer) {
      assert.ok(!waiting.has(peer), 'polled a pending connection ' + peer)
      if (!ready.delete(peer)) return -11
      if (localRetry && peer === 81) return -22
      if (peer < 100) return first
      return peer === 180 ? last : peer
    },
    '7'(peer, which) {
      assert.equal(which, 2)
      if (rounds && ready.has(peer)) return 0
      if (!rounds) assert.ok(!waiting.has(peer), 'registered a second wait for ' + peer)
      waiting.add(peer)
      return peer
    },
    '8'(peer, which) {
      assert.equal(which, 2)
      assert.ok(waiting.delete(peer) || ready.delete(peer))
      calls.push('forget ' + peer)
    },
    t() { return now },
    v(until) {
      const clock = events.shift()
      if (clock.idle) assert.deepEqual([...waiting, ...ready], [])
      assert.equal(until, names.length ? clock.until : clock)
      now = names.length ? clock.wake : now === 0n ? until - 1n : until
    },
    '9'(until) {
      let event = events.shift()
      if (Array.isArray(event)) {
        const [stop, wake, started = 2, peer = 0] = event
        assert.equal(until, stop)
        assert.equal(names.length, started)
        now = wake
        if (!peer) return 0
        event = peer
      } else {
        assert.equal(names.length, 2)
        if (deadline !== undefined) {
          assert.equal(until, deadline)
          now = event === 0 ? until : now + 10n
          if (event === 0) return 0
        }
      }
      assert.ok(waiting.delete(event))
      ready.add(event)
      return event
    },
    ':'(peer) {
      calls.push('close ' + peer)
      if (typeof events[0] === 'bigint') now = events.shift()
    },
  })
  assert.deepEqual(names, dns ?? ['first.invalid', 'second.invalid'].slice(0, lookups))
  assert.deepEqual(events, [])
  assert.equal(waiting.size, 0)
  assert.equal(ready.size, 0)
  return { out, calls }
}

// The deadline stays at 100 ns even after the lookup and a refusal.
// A failed connect is already closed. Only the pending attempt needs
// tcp_forget, which consumes the handle itself.
export function timeoutRun(module, events, expected, lastWake, output = 'value ok 9\n') {
  const addresses = answers()
  const seen = []
  let now = 0n, waiting = 0, ready = 0
  const out = runComponent(module, {
    t() { return now },
    '9'(until) {
      assert.equal(until, 100n)
      assert.ok(events.length && waiting)
      ready = events.shift()
      if (ready) assert.equal(ready, waiting)
      now = ready ? now + 25n : until
      if (!events.length && lastWake !== undefined) now = lastWake
      return ready
    },
    '<'(id, op) {
      if (!id) return 1
      assert.equal(id, 1)
      if (op === 256) {
        waiting = 10
        return waiting
      }
      if (op === 257) {
        assert.equal(ready, 10)
        return 2
      }
      if (op === 258) seen.push('cancel lookup')
      if (op === 259) seen.push('release lookup')
      if (op >= 260) return addresses.readUInt8(op - 260)
      return 0
    },
    '1'() { return 41 },
    ';'() { return 42 },
    '2'(peer) { return peer === ready ? -111 : -11 },
    '7'(peer, which) {
      assert.equal(which, 2)
      waiting = peer
      return peer
    },
    '8'(peer, which) {
      assert.equal(which, 2)
      seen.push('forget ' + peer)
    },
    ':'() { assert.fail('double close') },
  })
  assert.deepEqual(events, [])
  assert.deepEqual(seen, expected)
  assert.equal(out, output)
}

// Both listeners must be open before the first sleep. Finish the second
// pair first and verify each port stays open until its two streams close.
export function listenRun(module, refused = 0) {
  let opened = 0
  const events = [2, 12, 1, 11, 3, 13]
  const ready = new Set(), closed = new Set()
  const out = runComponent(module, {
    '0'() { assert.fail('unexpected IPv4 listen') },
    '1'() { assert.fail('unexpected IPv4 connect') },
    '<'() { assert.fail('unexpected lookup') },
    ';'(kind, port, ...address) {
      assert.deepEqual(address, [0, 0, 0, 65536])
      if (kind === 0) {
        assert.equal(port, 0)
        return ++opened
      }
      assert.equal(kind, 1)
      return 10 + port
    },
    '6'(listener) { return listener },
    '3'(listener) {
      if (!ready.delete(listener)) return -11
      return listener === refused ? -13 : 20 + listener
    },
    '2'(peer) { return ready.delete(peer) ? peer : -11 },
    '7'(peer) { return peer },
    '9'() {
      assert.ok(opened >= 2)
      assert.ok(events.length)
      const next = events.shift()
      ready.add(next)
      return next
    },
    ':'(peer) {
      assert.ok(!closed.has(peer))
      if (peer < 10) {
        assert.ok(closed.has(10 + peer))
        assert.equal(closed.has(20 + peer), peer !== refused)
      }
      closed.add(peer)
    },
  })
  assert.equal(opened, 3)
  assert.equal(closed.size, refused ? 8 : 9)
  assert.deepEqual(events, [])
  return out
}

export function lateRun(module) {
  const early = Array(100).fill([50n, 1n, 99])
  deadlineRun(module, [...early, [50n, 201n, 12], [301n, 301n, 0]], '((9, 9, 9), 9)', [
    [1, 256], [2, 256], [3, 256], [1, 258], [2, 259], [3, 258], [4, 256], [4, 258],
  ])
  deadlineRun(module, [[50n, 25n, 12], [50n, 50n, 0], [100n, 99n, 11], [199n, 198n, 14]],
    '((13, 13, 9), 13)', [
      [1, 256], [2, 256], [3, 256], [2, 257], [2, 259], [3, 258],
      [1, 257], [1, 259], [4, 256], [4, 257], [4, 259],
    ])
  // Only the last child is pending when its reply arrives at the deadline.
  deadlineRun(module, [[50n, 10n, 11], [50n, 20n, 12], [50n, 50n, 13], [150n, 150n, 0]],
    '((13, 13, 9), 9)', [
      [1, 256], [2, 256], [3, 256], [1, 257], [1, 259], [2, 257], [2, 259],
      [3, 259], [4, 256], [4, 258],
    ])
}

export function layersRun(module) {
  const forever = (1n << 63n) - 1n
  deadlineRun(module, [[5n, 5n, 11], [10n, 10n, 12], [forever, 20n, 13]],
    '(5, (5, 13))', [
      [1, 256], [1, 259], [2, 256], [3, 256], [2, 259], [3, 257], [3, 259],
    ])
  deadlineRun(module, [[5n, 3n, 11], [8n, 5n, 13], [8n, 7n, 12]],
    '(13, (13, 13))', [
      [1, 256], [1, 257], [1, 259], [2, 256], [3, 256], [3, 257], [3, 259],
      [2, 257], [2, 259],
    ])
  deadlineRun(module, [[5n, 5n, 0], [10n, 15n, 12], [forever, 18n, 13]],
    '(5, (10, 13))', [
      [1, 256], [1, 258], [2, 256], [3, 256], [2, 259], [3, 257], [3, 259],
    ])
}

export function retainedRun(module) {
  const pair = '(7, 5000000007, ok 6000000007, (err 13, ok "192.0.2.7"))'
  deadlineRun(module, [[10n, 5n, 11], [10n, 10n, 0]],
    '((' + pair + ', 10, ok "127.0.0.1"), 1)', [
      [1, 256], [1, 257], [1, 259], [2, 256], [2, 258],
    ])
}

export function bracketRun(module) {
  const both = [11, 12, 80, 180, 81]
  const closed = ['release 1', 'release 2', 'close 180']
  const late = '(ok "late", ok "late")'
  sprintRun(module, [...both, 181], 180, '(ok "winwin", ok "winwin")',
    [...closed, 'close 181'])
  // A reply tied with expiry cannot start a retry or enter the callback.
  for (const last of [[30n, 30n], [30n, 30n, 2, 181], [30n, 31n, 2, 181]]) {
    sprintRun(module, [...both, last], 180, late, [...closed, 'forget 181'])
  }
  sprintRun(module, [11, [30n, 30n, 2, 80]], 180, late,
    ['release 1', 'forget 80', 'cancel 2'])
  sprintRun(module, [[30n, 30n, 2, 11]], 180, late, ['discard 1', 'cancel 2'])
  sprintRun(module, [[30n, 30n, 2, 12]], 180, late, ['cancel 1', 'discard 2'])
  sprintRun(module, [...both, [30n, 29n, 2, 181], 30n], 180, late,
    [...closed, 'close 181'])
  sprintRun(module, [[30n, 30n]], 180, late, ['cancel 1', 'cancel 2'])
}

export function besideRun(module) {
  const forever = (1n << 63n) - 1n
  deadlineRun(module, [
    [30n, 10n, 11], [30n, 30n, 0],
    [50n, 50n, 0], [forever, 60n, 12],
    [70n, 70n, 0], [95n, 80n, 13], [95n, 95n, 0],
    [100n, 98n, 14], [100n, 100n, 0], [107n, 107n, 0], [forever, 120n, 15],
  ], '((13, 30), (20, 13), (35, 13, 5000000000), ((12, -5000000001, 13), 13))', [
    [1, 256], [1, 257], [1, 259], [2, 256], [2, 257], [2, 259],
    [3, 256], [3, 257], [3, 259],
    [4, 256], [4, 257], [4, 259], [5, 256], [5, 257], [5, 259],
  ])
}
