import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  checkRetries, immediatePeers, localAttempts, nestedPeers,
} from './peer_attempts.mjs'
import { roundDialsRun, roundPeersRun } from './children.mjs'
import { portsRun, repeatedPeersRun, retryTimerRun } from './exchange.mjs'
import { driveDials, runComponent, socketModule } from './sockets.mjs'

// These helpers are never called. Their 300 local strings used to
// exhaust the table before the compiler reached either child of main.
function manyLocals(source, last = false) {
  const body = Array.from({ length: 25 }, (_, n) =>
    '    let addr' + n + ' : string := "127.0.0.1";\n').join('')
  const helpers = Array.from({ length: 12 }, (_, n) =>
    'let unused' + n + ' :=\n  | () -> (\n' + body + '    8\n  )\n\n').join('')
  if (last) return source + '\n' + helpers
  assert.ok(source.includes('let main :='))
  return source.replace('let main :=', helpers + 'let main :=')
}

function ipv4Only(module) {
  const imports = WebAssembly.Module.imports(module)
  assert.ok(!imports.some(i => i.module === 'e' && [';', '<'].includes(i.name)))
  repeatedPeersRun(module, false)
}

export function peerTests(profile, dir, build, small) {
  function variant(name, change) {
    const path = 'tests/compiler/wasm/command/' + name + '.lyr'
    writeFileSync(dir + '/' + name + '.lyr', change(readFileSync(path, 'utf8')))
    return build(profile, name, dir)
  }

  test('WASI ' + profile + ' shares retries across repeated literal peers', () => {
    const name = 'repeated_peers'
    const mixed = variant(name, s => s.replace('"192.0.2.17" 89', '"::1" 89'))
    repeatedPeersRun(socketModule(mixed), true)
    ipv4Only(small(profile, name, profile === 'two' ? 8192 : 6272))
  })

  test('WASI ' + profile + ' keeps local IPv4 peers after many bindings', () => {
    ipv4Only(socketModule(variant('repeated_peers', manyLocals)))
  })

  function savedPeersRun(module, prefix) {
    const peers = immediatePeers(module, prefix)
    assert.deepEqual(peers, [[80, 0x110200c0], [81, 1, 0x0db82001, 0, 0, 0xabcd0000]])
  }

  test('WASI ' + profile + ' joins peers from a saved tuple without DNS', () => {
    const module = small(profile, 'round_saved', profile === 'two' ? 12800 : 10880)
    savedPeersRun(module, 'bound\n')
  })

  test('WASI ' + profile + ' keeps both block results without DNS', () => {
    const bytes = variant('round_saved', source => source
      .replace('("192.0.2.17", "2001:db8::abcd")',
        '(log "pair"; ((log "left"; "192.0.2.17"), (log "right"; "2001:db8::abcd")))'))
    savedPeersRun(socketModule(bytes), 'pair\nleft\nright\nbound\n')
  })

  test('WASI ' + profile + ' retries only the fixed IPv4 peers in rounds', () => {
    for (const [address, word] of [['192.0.2.17', 0x110200c0], ['192.0.2.18', 0x120200c0]]) {
      const bytes = variant('round_dials', source => source
        .replace('first.invalid', '192.0.2.17')
        .replace('second.invalid', address))
      const module = socketModule(bytes)
      assert.ok(!WebAssembly.Module.imports(module).some(i => i.name === ';'))
      const peers = immediatePeers(module, '', true).sort(([a], [b]) => a - b)
      assert.deepEqual(peers, [[80, 0x110200c0], [80, 0x110200c0], [81, word], [81, word]])
    }
  })

  test('WASI ' + profile + ' retries a fixed IPv6 peer beside one DNS answer', () => {
    const bytes = variant('round_dials', source =>
      source.replace('second.invalid', '2001:db8::abcd'))
    // Both children have started when the direct join first waits.
    roundPeersRun(socketModule(bytes), 1n)
    assert.ok(bytes.length < (profile === 'two' ? 13600 : 11776), String(bytes.length))
  })

  test('WASI ' + profile + ' retries the chosen address without DNS', () => {
    const bytes = variant('round_numeric', source => source
      .replace('mem.(ref)', 'effect.(log), mem.(ref)')
      .replace('"2001:db8::abcd"', '"192.0.2.18"')
      .replace('"first.invalid"', '(log "four"; "192.0.2.17")')
      .replace('"other.invalid"', '(log "six"; "2001:db8::abcd")'))
    const module = socketModule(bytes)
    const other = [81, 0x120200c0]
    for (const [now, prefix, peer] of [
      [0n, 'four\n', [80, 0x110200c0]],
      [1n, 'six\n', [80, 1, 0x0db82001, 0, 0, 0xabcd0000]],
    ]) {
      const peers = immediatePeers(module, prefix, true, now)
      assert.deepEqual(peers.sort(([a], [b]) => a - b), [peer, peer, other, other])
    }
    assert.ok(bytes.length < (profile === 'two' ? 12928 : 11136), String(bytes.length))
  })

  function directPeers(source, first = 'host', second = 'addr') {
    return source
      .replace('with scope (', '(')
      .replace(/    let second := spawn[^]*?\(join \(first, second\)\)/, [
        '    (join (',
        '      future (tcp.connect (ref ' + first + ') 80 ready),',
        '      future (tcp.connect (ref ' + second + ') 81 ready),',
        '    ))',
      ].join('\n'))
  }

  test('WASI ' + profile + ' uses only the chosen IPv4 peer in a direct join', () => {
    const bytes = variant('round_numeric', source => directPeers(source)
      .replace('"first.invalid"', '"192.0.2.17"')
      .replace('"other.invalid"',
        '(match now () with | 1 -> "localhost" | _ -> "192.0.2.18")')
      .replace('"2001:db8::abcd"', '"192.0.2.19"'))
    const module = socketModule(bytes)
    assert.ok(!WebAssembly.Module.imports(module).some(i => i.name === ';'))
    for (const [now, ip] of [[0n, 0x110200c0], [1n, 0x0100007f], [2n, 0x120200c0]]) {
      const peers = immediatePeers(module, '', true, now)
      assert.deepEqual(peers.filter(([p]) => p === 80), [[80, ip], [80, ip]])
    }
    assert.ok(bytes.length < (profile === 'two' ? 9216 : 7552), String(bytes.length))
  })

  test('WASI ' + profile + ' retries the selected mixed peer in a direct join', () => {
    const bytes = variant('round_hosts', source => directPeers(source, 'firstName', 'name')
      .replace('mem.(ref)', 'effect.(log), mem.(ref)')
      .replace('let name : string := comptime', 'let firstName : string := comptime')
      .replace(/    let first := spawn.*\n/, '')
      .replace('"2001:db8::abcd"', '(log "local"; "2001:db8::abcd")')
      .replace('"second.invalid"', '(log "dns"; "second.invalid")'))
    const module = socketModule(bytes)
    const forever = (1n << 63n) - 1n
    for (const immediate of [false, true]) {
      const order = immediate ? [80, 81, 181] : [11, 80, 81, 181]
      const events = order.map(id => [forever, 0n, 1, id])
      const local = driveDials(module, events, 180, {
        lookups: 1, localRetry: true, count: 1, first: -22, immediate,
      })
      assert.deepEqual(local.calls, ['release 1', 'close 181'])
      assert.equal(local.out, 'local\nvalue (err failed, ok 7)\n')
    }
    const dns = driveDials(module, [12, 11, 81, 80, 181, 180], 180, { start: 1n })
    assert.deepEqual(dns.calls, ['release 2', 'release 1', 'close 181', 'close 180'])
    assert.equal(dns.out, 'dns\nvalue (ok 7, ok 7)\n')
    assert.ok(bytes.length < (profile === 'two' ? 11264 : 9408), String(bytes.length))
  })

  test('WASI ' + profile + ' shares retries for two mixed choices in rounds', () => {
    function pair(extra) {
      const arms = Array.from({ length: extra }, (_, i) =>
        '| ' + (i + 4) + ' -> "192.0.2.' + (i + 1) + '"').join(' ')
      return variant('round_hosts', source => source
        .replace('let name : string := comptime "first.invalid"\n\n', '')
        .replace('    let first :=', [
          '    let name : string := match now () with',
          '      | 2 -> "192.0.2.17" | 3 -> "Shop.LOCALHOST." ' + arms,
          '      | _ -> "first.invalid";',
          '    let first :=',
        ].join('\n'))
        .replace('| 0 -> "2001:db8::abcd"', [
          '| 1 -> "second.invalid"',
          '      | 3 -> "2001:db8::192.0.2.17" ' + arms,
        ].join('\n'))
        .replace('| _ -> "second.invalid"', '| _ -> "2001:db8::abcd"'))
    }
    // Both sites fit individually. The union of their addresses can overflow.
    for (const extra of [0, 4, 5]) {
      const bytes = pair(extra)
      const module = socketModule(bytes)
      roundDialsRun(module, 1n)
      roundPeersRun(module)
      for (const [now, ip, last] of [
        [2n, 0x110200c0, 0xabcd0000],
        [3n, 0x0100007f, 0x0211c000],
      ]) {
        const peers = localAttempts(module, '', true, now)
        const first = [80, ip], second = [81, 1, 0x0db82001, 0, 0, last]
        assert.deepEqual(peers.sort(([a], [b]) => a - b), [first, first, second, second])
      }
      if (extra <= 4) {
        assert.ok(bytes.length < (profile === 'two' ? 14848 : 12992), String(bytes.length))
      }
    }
  })

  test('WASI ' + profile + ' shares retries for malformed, IP and DNS peers', () => {
    const addresses = Array.from({ length: 7 }, (_, i) =>
      '| ' + (i + 3) + ' -> "192.0.2.' + (i + 1) + '"').join(' ')
    for (const [arms, two, three] of [
      ['| 1 -> "second.invalid"', 14336, 12480],
      [addresses, 15296, 13440],
    ]) {
      const bytes = variant('round_hosts', source => source
        .replace('| _ -> "second.invalid"', arms + ' | _ -> "bad..name"'))
      const module = socketModule(bytes)
      roundPeersRun(module)
      if (arms !== addresses) roundDialsRun(module, 1n)
      const first = driveDials(module, [], 180, {
        rounds: true, start: 2n, lookups: 1, immediate: true, count: -13,
      })
      assert.deepEqual(first.calls, ['release 1'])
      assert.equal(first.out, 'value (err denied, err unknown)\n')
      assert.ok(bytes.length < (profile === 'two' ? two : three), String(bytes.length))
    }
  })

  for (const fixture of ['dial_ports', 'round_ports']) {
    function chosenHost(valid, wide = false) {
      const rest = wide
        ? '| 2 -> "127.0.0.256" | 4 -> "::1" | 5 -> ":::" | 6 -> "localhost" ' +
          '| 7 -> "bad..test" | 8 -> "192.0.2.19" | _ -> ""'
        : '| _ -> (match now () with | 2 -> "127.0.0.256" | _ -> "")'
      const choice = [
        '    let name : string := match now () with',
        '      | 0 -> "' + valid + '"',
        '      | 1 -> "bad.\\u{2e}localhost"',
        '      ' + rest + ';',
      ].join('\n')
      return variant(fixture, source => {
        const base = source
          .replace('let env.std.net.tcp', 'let env.std.(host.(now), net.tcp)')
          .replace('"skip.invalid"', '(ref name)')
        return fixture === 'dial_ports'
          ? base.replace(/    let name : string := .*/, choice)
          : base.replace('num.(u32),', 'num.(u32), text.(string),')
            .replace('"Last.\\u{45}xample."', '(ref name)')
            .replace('    let first', choice + '\n    let first')
      })
    }

    function rejected(module) {
      for (const now of [1n, 2n, 3n]) {
        const fail = () => assert.fail('unexpected host request')
        const out = runComponent(module, {
          t: () => now, '<': fail, '1': fail, ';': fail, '2': fail, ':': fail,
          '7': fail, '8': fail, '9': fail,
        })
        assert.equal(out, 'port 65536\nport 65535\nvalue (err failed, err unknown)\n')
      }
    }

    test('WASI ' + profile + ' rejects malformed names in ' + fixture, () => {
      const bytes = chosenHost('Last.\\u{45}xample.')
      const module = socketModule(bytes)
      rejected(module)
      portsRun(module)
      const [two, three] = fixture === 'dial_ports' ? [11200, 9344] : [14336, 12480]
      assert.ok(bytes.length < (profile === 'two' ? two : three), String(bytes.length))
    })

    function localOnly(wide) {
      const module = socketModule(chosenHost('192.0.2.17', wide))
      rejected(module)
      const calls = []
      const out = runComponent(module, {
        t: () => 0n,
        '1'(port, ip) { return calls.push([port, ip]) === 1 ? -22 : 41 },
        '2'(peer) { return peer },
        ':'(peer) { calls.push(peer) },
        '7'() { assert.fail('unexpected wait') },
        '8'() { assert.fail('unexpected cancellation') },
        '9'() { assert.fail('unexpected sleep') },
        '<'() { assert.fail('unexpected lookup') },
        ';'() { assert.fail('unexpected IPv6') },
      })
      assert.deepEqual(calls, [[65535, 0x110200c0], [65535, 0x110200c0], 41])
      assert.equal(out, 'port 65536\nport 65535\nvalue (err failed, ok 7)\n')
      const imports = WebAssembly.Module.imports(module)
      assert.ok(!imports.some(i => i.module === 'e' && i.name === '<'))
      if (!wide) assert.ok(!imports.some(i => i.module === 'e' && i.name === ';'))
    }

    test('WASI ' + profile + ' skips DNS for local or malformed ' + fixture, () => {
      localOnly(false)
      localOnly(true)
    })
  }

  function peerArms(values) {
    return values.map((value, i) =>
      '| ' + (i + 1) + ' -> "' + value + '"').join('\n      ')
  }

  function peerChoices(values, fallback) {
    return variant('round_numeric', source => source
      .replace('| 0 -> "first.invalid"', peerArms(values))
      .replace('other.invalid', fallback))
  }

  const addresses = Array.from({ length: 9 }, (_, i) => '192.0.2.' + (i + 1))

  nestedPeers(profile, peerArms(addresses), (rounds, change) =>
    variant('round_numeric', source => change(rounds ? source : directPeers(source))))

  test('WASI ' + profile + ' packs distinct addresses after repeated peers or DNS', () => {
    const names = Array.from({ length: 9 }, (_, i) => 'peer' + (i + 1) + '.example')
    for (const [earlier, two, three] of [
      [names, 15040, 13184], [Array(9).fill('192.0.2.17'), 14912, 13056],
    ]) {
      const bytes = peerChoices([...earlier, '192.0.2.18'], 'first.invalid')
      const module = socketModule(bytes)
      roundPeersRun(module)
      const peers = localAttempts(module, '', true, 10n)
      const last = [80, 0x120200c0]
      assert.deepEqual(peers.filter(([p]) => p === 80), [last, last])
      if (earlier !== names) {
        const first = [80, 0x110200c0]
        const repeated = localAttempts(module, '', true, 1n)
        assert.deepEqual(repeated.filter(([p]) => p === 80), [first, first])
      }
      assert.ok(bytes.length < (profile === 'two' ? two : three), String(bytes.length))
    }
  })

  test('WASI ' + profile + ' keeps up to eight packed IPv4 peers beside DNS', () => {
    for (const count of [7, 8]) {
      const values = addresses.slice(0, count)
      const bytes = peerChoices(values, 'first.invalid')
      const repeated = [...values, ...Array(8).fill('first.invalid')]
      assert.equal(peerChoices(repeated, 'first.invalid').length, bytes.length)
      const module = socketModule(bytes)
      roundPeersRun(module)
      // The first DNS address refuses. The fixed peer finishes its own
      // retry before the second address from the DNS reply connects.
      const forever = (1n << 63n) - 1n
      const events = [
        [0n, 0n, 1, 11], [forever, 0n, 1, 80], [forever, 0n, 1, 81],
        [forever, 0n, 1, 181], [1n, 0n, 1, 180],
      ]
      const { calls, out } = driveDials(module, events, 180, {
        rounds: true, lookups: 1, localRetry: true, count: 2, first: -111,
      })
      assert.deepEqual(calls, ['release 1', 'close 181', 'close 180'])
      assert.equal(out, 'value (ok 7, ok 7)\n')
      for (let i = 1; i <= count; i++) {
        const peers = localAttempts(module, '', true, BigInt(i))
        const peer = [80, (i << 24) | 0x0200c0]
        assert.deepEqual(peers.filter(([p]) => p === 80), [peer, peer])
      }
      assert.ok(bytes.length < (profile === 'two' ? 15104 : 13248), String(bytes.length))
    }
  })

  test('WASI ' + profile + ' checks match arms past the packing limit', () => {
    for (const [last, peer] of [
      ['192.0.2.18', [80, 0x120200c0]],
      ['Shop.localhost.', [80, 0x0100007f]],
      ['::1', [80, 1, 0, 0, 0, 0x00010000]],
    ]) {
      const local = peerChoices(addresses.slice(0, 8), last)
      const peers = immediatePeers(socketModule(local), '', true)
      assert.deepEqual(peers.filter(([p]) => p === 80), [peer, peer])
    }
    roundPeersRun(socketModule(peerChoices(addresses, 'first.invalid')))
  })

  test('WASI ' + profile + ' cancels DNS beside wide IPv4 lists at the deadline', () => {
    const bytes = variant('retry_timer', source => source
      .replace('let env.std.net.tcp', 'let env.std.(host.(now), net.tcp)')
      .replace('"first.invalid"', '(ref name)')
      .replace('    let both :=', [
        '    let name : string := match now () with',
        '      ' + peerArms(addresses),
        '      | _ -> "first.invalid";',
        '    let both :=',
      ].join('\n')))
    retryTimerRun(socketModule(bytes))
  })

  function widePeers(rounds, left, first, right, second) {
    return variant('round_numeric', source => (rounds ? source : directPeers(source))
      .replace('| 0 -> "first.invalid"', peerArms(left))
      .replace('other.invalid', first)
      .replace('"2001:db8::abcd"',
        'match now () with ' + peerArms(right) + ' | _ -> "' + second + '"'))
  }

  test('WASI ' + profile + ' shares wide choices of IPv4 and IPv6 in rounds', () => {
    const bad = Array.from({ length: 8 }, (_, i) => 'bad..' + i)
    const bytes = widePeers(true, bad, '192.0.2.17', bad, '2001:db8::abcd')
    const module = socketModule(bytes)
    const peers = immediatePeers(module, '', true)
    const a = [80, 0x110200c0], b = [81, 1, 0x0db82001, 0, 0, 0xabcd0000]
    assert.deepEqual(peers.sort(([a], [b]) => a - b), [a, a, b, b])
    const fail = () => assert.fail('unexpected host request')
    const out = runComponent(module, {
      t: () => 1n, '1': fail, ';': fail, '2': fail, ':': fail,
      '7': fail, '8': fail, '9': fail,
    })
    assert.equal(out, 'value (err unknown, err unknown)\n')
    assert.ok(bytes.length < (profile === 'two' ? 13184 : 11456), String(bytes.length))
  })

  for (const [rounds, last, two, three] of [
    [false, '::1', 12192, 10304],
    [false, '192.0.2.8', 11648, 9792],
    [true, '192.0.2.8', 15312, 13456],
  ]) {
    const form = rounds ? 'in rounds' : 'in a direct join'
    const name = last === '::1'
      ? 'shares the parser for wide choices'
      : 'joins wide choices beside DNS'
    test('WASI ' + profile + ' ' + name + ' ' + form, () => {
      const left = addresses.slice(0, 7)
      const bytes = widePeers(rounds, left, 'first.invalid', [...left, last], 'bad..test')
      const module = socketModule(bytes)
      const peers = localAttempts(module, '', true, 7n).sort(([a], [b]) => a - b)
      const a = [80, 0x070200c0], b = [81, 0x070200c0]
      assert.deepEqual(peers, [a, a, b, b])
      const result = driveDials(module, [], 180, {
        rounds, lookups: 1, immediate: true, count: -13,
      })
      assert.deepEqual(result.calls, ['release 1'])
      assert.equal(result.out, 'value (err denied, err unknown)\n')
      assert.ok(bytes.length < (profile === 'two' ? two : three), String(bytes.length))
    })
  }

  for (const rounds of [false, true]) {
    const form = rounds ? 'in rounds' : 'in a direct join'
    const others = addresses.map(ip => ip.replace('192.0.2.', '198.51.100.'))
    test('WASI ' + profile + ' retries DNS beside wide IPv4 lists ' + form, () => {
      // The second child starts first in rounds. Five addresses per child
      // overflow only the shared table. Nine overflow each list on its own.
      // A failed IPv4 parse can leave three or four bytes in the reply slot.
      const hosts = ['1.2.3.Example.', '1.2.3.4.example']
      const [first, second] = rounds ? [...hosts].reverse() : hosts
      for (const n of [5, 9]) {
        const bytes = widePeers(rounds, addresses.slice(0, n), first,
          others.slice(0, n), second)
        const module = socketModule(bytes)
        const peers = localAttempts(module, '', true, BigInt(n)).sort(([a], [b]) => a - b)
        const a = [80, (n << 24) | 0x0200c0], b = [81, (n << 24) | 0x6433c6]
        assert.deepEqual(peers, [a, a, b, b])
        checkRetries(module, rounds, hosts)
        const [two, three] = rounds ? [14848, 12992] : [11776, 9856]
        assert.ok(bytes.length < (profile === 'two' ? two : three), String(bytes.length))
      }
    })

    const bad = addresses.map((_, i) => 'a..' + (i + 1))
    const numeric = addresses.map((_, i) => '01.2.3.' + (i + 1))

    test('WASI ' + profile + ' retries only validated DNS names ' + form, () => {
      const hosts = ['first.invalid', 'second.invalid']
      const [first, second] = rounds ? [...hosts].reverse() : hosts
      for (const n of [5, 9]) {
        const bytes = widePeers(rounds, bad.slice(0, n), first, numeric.slice(0, n), second)
        const module = socketModule(bytes)
        checkRetries(module, rounds, hosts)
        for (const start of [1n, BigInt(n)]) {
          const { calls, out } = driveDials(module, [], 180, { rounds, start, lookups: 0 })
          assert.deepEqual(calls, [])
          assert.equal(out, 'value (err unknown, err unknown)\n')
        }
        const [two, three] = rounds ? [14144, 12288] : [11008, 9152]
        assert.ok(bytes.length < (profile === 'two' ? two : three), String(bytes.length))
      }
    })

    test('WASI ' + profile + ' finds an IPv4 peer after nine rejections ' + form, () => {
      const bytes = widePeers(rounds, [...bad, '192.0.2.17'], 'first.invalid',
        [...numeric, '192.0.2.18'], 'second.invalid')
      const peers = localAttempts(socketModule(bytes), '', true, 10n)
      const a = [80, 0x110200c0], b = [81, 0x120200c0]
      assert.deepEqual(peers.sort(([x], [y]) => x - y), [a, a, b, b])
    })

    test('WASI ' + profile + ' keeps a late malformed address out of DNS ' + form, () => {
      const cases = [[4, '01.2.3.4'], [9, '01.2.3.4'], [9, 'bad..test'], [9, '']]
      for (const [n, bad] of cases) {
        const invalid = [...addresses.slice(0, n), bad]
        const valid = others.slice(0, n)
        for (const left of [true, false]) {
          const bytes = widePeers(rounds, left ? invalid : valid, 'first.invalid',
            left ? valid : invalid, 'first.invalid')
          const module = socketModule(bytes)
          const { calls, out } = driveDials(module, [], 180, {
            rounds, lookups: 1, start: BigInt(n + 1), immediate: true, count: -13,
          })
          assert.deepEqual(calls, ['release 1'])
          assert.equal(out, left ? 'value (err unknown, err denied)\n'
            : 'value (err denied, err unknown)\n')
          checkRetries(module, rounds, ['first.invalid', 'first.invalid'])
          const [two, three] = rounds ? [14592, 12736] : [11456, 9600]
          assert.ok(bytes.length < (profile === 'two' ? two : three), String(bytes.length))
        }
      }
    })

    test('WASI ' + profile + ' keeps wide IPv4 choices across retries ' + form, () => {
      const bytes = widePeers(rounds, addresses, '192.0.2.256', others, '01.2.3.4')
      const module = socketModule(bytes)
      const imports = WebAssembly.Module.imports(module)
      assert.ok(!imports.some(i => i.name === ';' || i.name === '<'))
      for (const now of [0n, 9n]) {
        const events = now ? [80, 81, 181, 180] : []
        const attempts = [0, 0], closed = []
        let ready = 0
        const out = runComponent(module, {
          t: () => now,
          '1'(port, ip) {
            assert.equal(ip, port === 80 ? 0x090200c0 : 0x096433c6)
            return port + 100 * attempts[port - 80]++
          },
          '2'(peer) {
            if (ready !== peer) return -11
            ready = 0
            return peer < 100 ? -22 : peer
          },
          '7'(peer) { return ready === peer ? 0 : peer },
          '8'() { assert.fail('unexpected cancellation') },
          '9'() {
            assert.ok(events.length)
            ready = events.shift()
            return ready
          },
          ':'(peer) { closed.push(peer) },
        })
        assert.deepEqual(events, [])
        assert.deepEqual(attempts, now ? [2, 2] : [0, 0])
        assert.deepEqual(closed, now ? [181, 180] : [])
        assert.equal(out, now ? 'value (ok 7, ok 7)\n' : 'value (err unknown, err unknown)\n')
      }
      const [two, three] = rounds ? [12800, 11072] : [9856, 8128]
      assert.ok(bytes.length < (profile === 'two' ? two : three), String(bytes.length))
    })
  }

  test('WASI ' + profile + ' shares validation with a local IPv4 list in rounds', () => {
    const bad = addresses.map((_, i) => 'a..' + (i + 1))
    const bytes = widePeers(true, bad, 'first.invalid', addresses, '127.0.0.256')
    const result = driveDials(socketModule(bytes), [], 180, {
      rounds: true, lookups: 1, immediate: true, count: -13,
    })
    assert.equal(result.out, 'value (err denied, err unknown)\n')
    assert.ok(bytes.length < (profile === 'two' ? 14592 : 12736), String(bytes.length))
  })

  test('WASI ' + profile + ' reads mutable addresses in match arms at run time', () => {
    const bytes = variant('round_numeric', source => source
      .replace('mem.(ref)', 'mem.(mut, ref)')
      .replace('let host : string :=',
        'let x : string := mut "192.0.2.17"; x := "first.invalid"; let host : string :=')
      .replace('-> "first.invalid"', '-> x')
      .replace('other.invalid', '192.0.2.18'))
    roundPeersRun(socketModule(bytes))
  })

  test('WASI ' + profile + ' sends the chosen name with its own length', () => {
    const bytes = variant('round_locals', source => source
      .replace('let env.std.net.tcp', 'let env.std.(host.(now), net.tcp)')
      .replace('"first.invalid"',
        'match now () with | 0 -> "unused.test" | _ -> "first.invalid"'))
    roundDialsRun(socketModule(bytes), 1n)
    assert.ok(bytes.length < (profile === 'two' ? 14336 : 12544), String(bytes.length))
  })

  test('WASI ' + profile + ' shares a fixed peer across generic instances', () => {
    const bytes = variant('round_instance', source => source
      .replace('let (_, both) := run (u32 3);\n    both', [
        'match now () with',
        '      | 0 -> (let (_, both) := run (); both)',
        '      | _ -> (let (_, both) := run (u32 3); both)',
      ].join('\n')))
    roundPeersRun(socketModule(bytes))
    assert.ok(bytes.length < (profile === 'two' ? 19328 : 17472), String(bytes.length))
  })

  test('WASI ' + profile + ' evaluates block results once before DNS retries', () => {
    const bytes = variant('round_dials', source => source
      .replace('effect.(diverge)', 'effect.(diverge, log)')
      .replace('"first.invalid"', '(ref (log "left"; "first.invalid"))')
      .replace('"second.invalid"', '(ref (log "right"; "second.invalid"))'))
    roundDialsRun(socketModule(bytes), 0n, 'left\nright\n')
    const flat = variant('round_dials', source => source
      .replace('effect.(diverge)', 'effect.(diverge, log)')
      .replace('tcp.connect "first.invalid"', 'log "left"; $&')
      .replace('tcp.connect "second.invalid"', 'log "right"; $&'))
    assert.equal(bytes.length, flat.length)
    assert.ok(bytes.equals(flat))
  })

  test('WASI ' + profile + ' reads block results from mutable peers at run time', () => {
    const bytes = variant('round_saved', source => source
      .replace('mem.(ref)', 'mem.(mut, ref)')
      .replace('("192.0.2.17", "2001:db8::abcd")',
        '(log "init"; mut $&);\n    peers := ("first.invalid", "second.invalid")'))
    roundDialsRun(socketModule(bytes), 0n, 'init\nbound\n')
  })

  function afterMoves(name, next, moves) {
    const bytes = variant(name, source => {
      assert.ok(source.includes(next))
      return source.replace(next, moves + next)
    })
    const original = build(profile, name)
    assert.equal(bytes.length, original.length)
    assert.ok(bytes.equals(original))
    return socketModule(bytes)
  }

  test('WASI ' + profile + ' keeps a saved tuple small across 300 moves', () => {
    afterMoves('round_saved', 'let work :=', 'let peers := peers;\n    '.repeat(300))
  })

  test('WASI ' + profile + ' preserves drop order and retries across 300 moves', () => {
    const moves = 'let peers := (peers);\n    '.repeat(300)
    const module = afterMoves('round_moved', 'let saved :=', moves)
    roundDialsRun(module, 0n, 'inside\ndrop 3\ndrop 2\nafter\ndrop 1\n')
  })

  test('WASI ' + profile + ' keeps both peers across 300 alternating moves', () => {
    const moves = 'let left := left;\n    let right := right;\n    '.repeat(150)
    afterMoves('round_saved', 'let first ', moves)
    const module = afterMoves('round_moved', 'let first ', moves)
    roundDialsRun(module, 0n, 'inside\ndrop 3\ndrop 2\nafter\ndrop 1\n')
  })

  test('WASI ' + profile + ' drops the moved owner before its sibling', () => {
    const bytes = variant('round_moved', source =>
      source.replace('log "inside"', 'let again := a; log "inside"'))
    roundDialsRun(socketModule(bytes), 0n, 'inside\ndrop 2\ndrop 3\nafter\ndrop 1\n')
  })

  test('WASI ' + profile + ' retries both names after replacing a saved tuple', () => {
    const bytes = variant('round_saved', source => source
      .replace('mem.(ref)', 'mem.(mut, ref)')
      .replace('("192.0.2.17", "2001:db8::abcd");',
        'mut $&\n    peers := ("first.invalid", "second.invalid");'))
    roundDialsRun(socketModule(bytes), 0n, 'bound\n')
  })

  test('WASI ' + profile + ' retries borrowed names from a saved tuple', () => {
    const fields = '((ref b, log "bound"), ref a)'
    const pattern = 'let ((right, _), left) := '
    const bytes = variant('round_fields', source => {
      assert.ok(source.includes(pattern + fields))
      return source.replace(pattern + fields, 'let peers := ' + fields + ';\n    ' +
        pattern + 'peers')
    })
    roundDialsRun(socketModule(bytes), 0n, 'bound\n')
    assert.equal(bytes.length, build(profile, 'round_fields').length)
  })

  test('WASI ' + profile + ' ignores an unused computed dial', () => {
    const unused = '\nlet unused :=\n  | (name : ref string) -> tcp.connect name 99 ready\n'
    ipv4Only(socketModule(variant('repeated_peers', source => source + unused)))
    const bytes = variant('round_locals', source => source + unused)
    roundDialsRun(socketModule(bytes))
    assert.ok(bytes.equals(build(profile, 'round_locals')))
  })

  test('WASI ' + profile + ' joins captured DNS names after many bindings', () => {
    const bytes = variant('round_locals', manyLocals)
    roundDialsRun(socketModule(bytes))
    // Keep the same space for literals, but put both children first.
    const reordered = variant('round_locals', source => manyLocals(source, true))
    assert.equal(bytes.length, reordered.length)
    assert.ok(bytes.equals(reordered))
  })
}
