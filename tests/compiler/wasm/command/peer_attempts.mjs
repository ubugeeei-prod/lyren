import assert from 'node:assert/strict'
import { test } from 'node:test'
import { driveDials, runComponent, socketModule } from './sockets.mjs'

export function immediatePeers(module, prefix, retry = false, now = 0n) {
  assert.ok(!WebAssembly.Module.imports(module).some(i => i.name === '<'))
  return localAttempts(module, prefix, retry, now)
}

export function localAttempts(module, prefix, retry, now) {
  const peers = [], closed = []
  const out = runComponent(module, {
    '<'() { assert.fail('unexpected lookup') },
    '1'(port, word) {
      const first = !peers.some(([p]) => p === port)
      peers.push([port, word])
      return retry && first ? -22 : port
    },
    ';'(kind, port, ...words) {
      const first = !peers.some(([p]) => p === port)
      peers.push([port, kind, ...words.map(w => w >>> 0)])
      return retry && first ? -22 : port
    },
    '2'(peer) { return peer },
    ':'(peer) { closed.push(peer) },
    '7'() { assert.fail('unexpected wait') },
    '8'() { assert.fail('unexpected cancellation') },
    '9'() { assert.fail('unexpected sleep') },
    t() { return now },
  })
  assert.deepEqual(closed.sort(), [80, 81])
  assert.equal(out, prefix + 'value (ok 7, ok 7)\n')
  return peers
}

export function checkRetries(module, rounds, hosts, start = 0n) {
  // Both IPv4 answers fail. Each dial must still try its IPv6 answer.
  const events = [12, 11, 81, 80, 181, 180]
  const { out, calls } = driveDials(module, events, 180, { rounds, hosts, start })
  assert.deepEqual(calls, ['release 2', 'release 1', 'close 181', 'close 180'])
  assert.equal(out, 'value (ok 7, ok 7)\n')
  const single = driveDials(module, [81, 80], 180, {
    rounds, hosts, immediate: true, count: 1, first: -22,
  })
  assert.deepEqual(single.calls, ['release 1', 'release 2'])
  assert.equal(single.out, 'value (err failed, err failed)\n')
}

export function nestedPeers(profile, arms, build) {
  for (const rounds of [false, true]) {
    const form = rounds ? 'in rounds' : 'in a direct join'
    function pair(first, second, alternative = '01.2.3.4') {
      const choice = (end, other) => 'match now () with ' + arms +
        ' | _ -> (match now () with | 10 -> "' + other + '" | _ -> "' + end + '")'
      return build(rounds, source => source
        .replace(/match now \(\) with[^;]+/, choice(first, alternative))
        .replace('"2001:db8::abcd"', choice(second, '01.2.3.4')))
    }

    test('WASI ' + profile + ' keeps nested IPv4 fallbacks local ' + form, () => {
      const bytes = pair('192.0.2.17', '192.0.2.18')
      const module = socketModule(bytes)
      const attempts = immediatePeers(module, '', true)
      const a = [80, 0x110200c0], b = [81, 0x120200c0]
      assert.deepEqual(attempts.sort(([x], [y]) => x - y), [a, a, b, b])
      assert.ok(!WebAssembly.Module.imports(module).some(i => i.name === ';'))
      const [two, three] = rounds ? [12288, 10560] : [9344, 7616]
      assert.ok(bytes.length < (profile === 'two' ? two : three), String(bytes.length))
    })

    test('WASI ' + profile + ' retries nested DNS fallbacks ' + form, () => {
      const hosts = ['first.invalid', 'second.invalid']
      const bytes = pair(...(rounds ? [...hosts].reverse() : hosts))
      const module = socketModule(bytes)
      checkRetries(module, rounds, hosts)
      const { out, calls } = driveDials(module, [], 180, {
        rounds, start: 10n, lookups: 0,
      })
      assert.deepEqual(calls, [])
      assert.equal(out, 'value (err unknown, err unknown)\n')
      const [two, three] = rounds ? [14528, 12672] : [11392, 9536]
      assert.ok(bytes.length < (profile === 'two' ? two : three), String(bytes.length))
    })

    for (const n of [128, 192, 256]) {
      const name = ' retries DNS after ' + n + ' IPv4 choices '
      test('WASI ' + profile + name + form, () => {
        const hosts = ['first.invalid', 'second.invalid']
        const [first, second] = rounds ? [...hosts].reverse() : hosts
        // A wide first key keeps the long sequential path through the cycle check.
        const high = 0x1_0000_0000n
        const many = Array.from({ length: n }, (_, i) => {
          const key = n === 192 && i === 0 ? high + 1n : i + 1
          return '| ' + key + ' -> "192.0.2.' + ((i + 1) % 256) + '"'
        })
        const choice = end =>
          'match now () with ' + many.join(' ') + ' | _ -> "' + end + '"'
        const bytes = build(rounds, source => source
          .replace(/match now \(\) with[^;]+/, choice(first))
          .replace('"2001:db8::abcd"', choice(second)))
        const module = socketModule(bytes)
        // A clock reading that matches only in its low word must still use DNS.
        checkRetries(module, rounds, hosts, high + BigInt(n))
        const peers = localAttempts(module, '', true, BigInt(n))
        const ip = (n << 24) | 0x0200c0
        const a = [80, ip], b = [81, ip]
        assert.deepEqual(peers.sort(([x], [y]) => x - y), [a, a, b, b])
        if (n === 128) {
          const [two, three] = rounds ? [18432, 16576] : [15360, 13504]
          const limit = profile === 'two' ? two : three
          assert.ok(bytes.length < limit, String(bytes.length))
        }
        if (n === 192) {
          const first = localAttempts(module, '', false, high + 1n)
          assert.deepEqual(first.sort(([x], [y]) => x - y),
            [[80, 0x010200c0], [81, 0x010200c0]])
        }
      })
    }

    if (!rounds) test('WASI ' + profile + ' shares a nested IPv6 parser', () => {
      // The right child needs the full parser. Giving the left child an
      // IPv6 alternative of the same length should cost no extra code.
      const bytes = pair('first.invalid', '2001:db8::abcd', 'bad..tag')
      const full = pair('first.invalid', '2001:db8::abcd', '2001::17')
      assert.equal(bytes.length, full.length)
      const forever = (1n << 63n) - 1n
      const events = [11, 80, 81, 181, 180].map(id => [forever, 0n, 1, id])
      const result = driveDials(socketModule(bytes), events, 180, {
        lookups: 1, localRetry: true, first: -22,
      })
      assert.equal(result.out, 'value (ok 7, ok 7)\n')
      assert.deepEqual(result.calls, ['release 1', 'close 181', 'close 180'])
    })

    test('WASI ' + profile + ' visits a saved peer match once ' + form, () => {
      const choices = Array.from({ length: 40 }, (_, i) => '| ' + (i + 1) + ' -> saved')
      const bytes = build(rounds, source => source
        .replace(/let host : string := [^;]+;/, [
          'let saved : string := match now () with',
          '      | 1 -> "01.2.3.4" | _ -> "192.0.2.17";',
          '    let host : string := match now () with ' + choices.join(' '),
          '      | _ -> "192.0.2.19";',
        ].join('\n'))
        .replace('"2001:db8::abcd"', '"192.0.2.18"'))
      const peers = immediatePeers(socketModule(bytes), '', true, 40n)
      const a = [80, 0x110200c0], b = [81, 0x120200c0]
      assert.deepEqual(peers.sort(([x], [y]) => x - y), [a, a, b, b])
    })

    test('WASI ' + profile + ' finds DNS at the nested match limit ' + form, () => {
      const hosts = ['first.invalid', 'second.invalid']
      const [first, second] = rounds ? [...hosts].reverse() : hosts
      // Each occurrence is a distinct match even when its arms are identical.
      // Decoding every arm into fresh buffers exhausted the compiler arena.
      const nested = end => '(match now () with | 1 -> "bad..test" ' +
        '| 2 -> "192.0.2.20" | _ -> "' + end + '")'
      for (const count of [32, 33]) {
        const choices = Array.from({ length: count - 1 }, (_, i) =>
          '| ' + (i + 1) + ' -> ' + nested('192.0.2.18'))
        const bytes = build(rounds, source => source
          .replace(/match now \(\) with[^;]+/,
            'match now () with ' + choices.join(' ') + ' | _ -> ' + nested(first))
          .replace('2001:db8::abcd', second))
        checkRetries(socketModule(bytes), rounds, hosts)
      }
    })
  }
}
