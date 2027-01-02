// Exercise WASI imports and host replies that a shell cannot produce.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { after, test } from 'node:test'
import { joinedDials } from './children.mjs'
import {
  afterLookupRun, betweenDialsRun, computedLookupRun, exchangeRun,
  interruptedRun, literalRetryRun, literalRun, localDialsRun, portsRun,
  resolvedRun, retryTimerRun, reuseDialsRun, timedDialRun,
} from './exchange.mjs'
import { copyLookupRun, hostsRun } from './files.mjs'
import { peerTests } from './peers.mjs'
import { withImport } from './modules.mjs'
import { timerTests } from './timers.mjs'
import { tupleCommands } from './tuples.mjs'
import { writersRun } from './writers.mjs'
import {
  abandonRun, addressesRun, besideRun, bracketRun, cutoffRun, deadlineRun, dialRun,
  fallbackRun, intervalsRun, labelsRun, lateRun, layersRun, listenRun, lookupRun,
  nestedRun, readersRun, redialRun, retainedRun, runComponent, secondTickRun,
  socketModule, sprintRun, staggeredRun, taggedCases, taggedRun, timeoutRun,
} from './sockets.mjs'

const lyr = resolve(process.env.LYREN || readFileSync('.work/boot-path', 'utf8').trim())
const dir = mkdtempSync('.work/test-command-')
after(() => rmSync(dir, { recursive: true, force: true }))
const tasks = ['rest', 'paired', 'timers', 'batches', 'deadlines']
const clockOnly = ['twice', 'rounds', 'clusters', 'turn_timer', ...tupleCommands]
const names = [
  'roomed', 'framed', 'nested', 'decimal_limits',
  'repeated', 'filed', 'heaped', 'both', 'digits', 'owned_error',
  'given', 'moment', 'drawn', ...tasks, ...clockOnly, 'lanes', 'varied', 'refill',
  'reports', 'ordered', 'interlude', 'assembled', 'individual', 'releases', 'lifted', 'packed',
]
const dialGroups = [
  'bracket', 'limited', 'relayed', 'bundled', 'owned_dials', 'wrapped_dials',
]
const sockets = [
  'lookup', 'deadline', 'layers', 'refuse', 'beside', 'retained', 'dialing', 'redial',
  ...taggedCases.map(([name]) => name), 'alarm', 'shared', 'loaned', 'labels', 'sprint',
  'abandon', 'contenders', 'bounded', 'cutoff', 'expired', 'timeout', 'dial_ports',
  'timeout_error', 'patience', 'ipv6', 'ends', 'postponed', 'mixed', 'choice', 'nested_race',
  'readers', 'sequential', 'staggered', 'fallback', 'intervals', 'second_tick', 'composed',
  'hosts', 'copy_lookup', 'exchange', 'resolved', 'writers', 'interrupted', 'delayed',
  'addresses', 'local_dials', 'invalid_dials', 'bad_ports', 'rejected_calls',
  'retry_timer', 'computed_retries', 'computed_lookup', 'literal_retry', 'name_limits',
  'local_answers', 'local_join', 'local_race', 'rejected_race', ...dialGroups,
  'helper_dials', 'helper_answers', 'repeated_lookup', 'literal_peers', 'reuse_dials',
  'between_dials', 'after_lookup', 'timed_dial', 'repeated_peers', 'text_copies',
  ...joinedDials.map(([name]) => name), 'skipped_waits', 'round_writers',
  'round_saved', 'round_moved',
]
mkdirSync(dir + '/app')
writeFileSync(dir + '/.config.lyr', `let env.std.build.(full, member, profile, wasip1, wasip2, wasip3, workspace)

let {pub} root := workspace (
  members  := [member (name := "app", path := "app")],
  profiles := [
    profile (name := "one", backend := wasip1 ()),
    profile (name := "two", backend := wasip2 ()),
    profile (name := "three", backend := wasip3 ()),
  ],
  dialect  := full,
)
`)
writeFileSync(dir + '/app/.config.lyr', `let env.std.build.(binary, package)

let {pub} app := package (targets := [
${[...sockets, ...names].map(name =>
  `  binary (name := "${name}", source := "${name}.lyr"),\n`).join('')}])
`)

function buildCommand(profile, name, from = 'tests/compiler/wasm/command') {
  copyFileSync(from + '/' + name + '.lyr', dir + '/app/' + name + '.lyr')
  const { status, stdout, stderr } = spawnSync(
    lyr, ['build', '//app:' + name, '--profile', profile], { cwd: dir, encoding: 'utf8' })
  assert.equal(status, 0, stdout + stderr)
  return readFileSync(dir + '/.work/' + profile + '/app/' + name + '.wasm')
}

const built = Object.fromEntries(names.map(name => {
  const from = tasks.includes(name) ? 'tests/compiler/wasm/commands' : 'tests/compiler/wasm/command'
  const bytes = buildCommand('one', name, from)
  return [name, { size: bytes.length, module: new WebAssembly.Module(bytes) }]
}))

const encoded = text => new TextEncoder().encode(text)

// Observe the command's memory, output streams, exit status and traps.
function run(name, functions = {}, onWrite = () => {}) {
  const wrote = ['', '', '']
  let memory
  let status = 0
  const view = () => new DataView(memory.buffer)
  const own = {
    fd_write(stream, vectors, count, result) {
      let total = 0
      for (let i = 0; i < count; i++) {
        const at = view().getUint32(vectors + 8 * i, true)
        const size = view().getUint32(vectors + 8 * i + 4, true)
        wrote[stream] += Buffer.from(memory.buffer, at, size).toString('utf8')
        total += size
      }
      view().setUint32(result, total, true)
      onWrite()
      return 0
    },
    // A command that writes needs this function even if its output never fills up.
    poll_oneoff() { assert.fail('polled') },
    proc_exit(code) {
      status = code
      throw new Error('exit')
    },
  }
  for (const [key, value] of Object.entries(functions))
    own[key] = (...inputs) => value(view(), ...inputs)
  const { module } = built[name]
  const { exports } = new WebAssembly.Instance(module, { wasi_snapshot_preview1: own })
  memory = exports.memory
  let trapped = false
  try {
    exports._start()
  } catch (error) {
    if (error instanceof WebAssembly.RuntimeError) trapped = true
    else if (error.message !== 'exit') throw error
  }
  return { out: wrote[1], error: wrote[2], status, trapped, pages: memory.buffer.byteLength / 65536 }
}

// A host that opened no folder. No program with it gets to a wait for the time.
const folders = {
  clock_time_get() { assert.fail('asked for the time') },
  fd_prestat_get: () => 8,
  fd_prestat_dir_name: () => 8,
  path_filestat_get: () => 44,
}

// A pipe that does not block takes MOST bytes and answers EAGAIN until a poll for its
// stream. EVENT is the error that the poll gives with its event, and FAILS its own.
function slowly(name, most, { event = 0, fails = 0, last = 6 } = {}) {
  const calls = []
  let room = most
  let taken = ''
  const answer = run(name, {
    ...folders,
    fd_write(view, stream, vectors, count, result) {
      assert.equal(count, 1)
      const at = view.getUint32(vectors, true)
      const size = view.getUint32(vectors + 4, true)
      calls.push('write')
      if (size > 0 && room === 0) return calls.includes('poll') && event + fails ? last : 6
      const some = Math.min(room, size)
      taken += Buffer.from(view.buffer, at, some).toString('latin1')
      room -= some
      view.setUint32(result, some, true)
      return 0
    },
    poll_oneoff(view, sub, place, count, written) {
      calls.push('poll')
      assert.equal(count, 1)
      assert.equal(view.getUint8(sub + 8), 2)
      const stream = view.getUint32(sub + 16, true)
      assert.ok(stream === 1 || stream === 2)
      // What the host leaves there must not reach the program.
      const old = new Uint8Array(view.buffer)
      old.fill(0xaa, place, place + 32)
      view.setUint16(place + 8, event, true)
      view.setUint32(written, 1, true)
      if (event + fails === 0) room = most
      return fails
    },
  })
  return { ...answer, taken, calls }
}

test('a command prints both integer widths through their last decimal digit', () => {
  const { out, error, status, trapped } = run('decimal_limits')
  assert.ok(built.decimal_limits.size < 2048, String(built.decimal_limits.size))
  assert.equal(out, '0 0 0 0\n9 -10 99 -100\n' +
    '1000000000 -1000000000 10000000000000000000 -1000000000000000000\n' +
    '4294967295 -2147483648 18446744073709551615 -9223372036854775808\nvalue ()\n')
  assert.deepEqual([error, status, trapped], ['', 0, false])
})

// Exercise a file, repeated writes, a growing text and both output streams.
const writers = ['repeated', 'filed', 'heaped', 'both']

test('a full output is waited for, and every byte comes once', () => {
  for (const name of writers) {
    const whole = run(name, folders)
    for (const most of [1000, 4096, 65529]) {
      const { taken, calls, status, trapped } = slowly(name, most)
      assert.equal(trapped, false)
      assert.equal(status, 0)
      assert.equal(taken, whole.out + whole.error)
      assert.ok(calls.includes('poll'), name)
      // One call that finds no room comes before a poll, and none turns.
      assert.ok(calls.every((call, i) => call === 'write' || calls[i + 1] === 'write'))
    }
  }
})

test('after a wait that failed the next answer counts', () => {
  for (const name of writers)
    for (const how of [{ event: 29, last: 64 }, { event: 58 }, { fails: 52 }]) {
      const { taken, calls, status, trapped } = slowly(name, 1000, how)
      assert.equal(taken.length, 1000)
      assert.ok(trapped || status !== 0, name)
      const at = calls.indexOf('poll')
      assert.deepEqual(calls.slice(at - 1, at + 2), ['write', 'poll', 'write'], name)
    }
})

test('numbers have all of their digits, and the texts between them all letters', () => {
  const near = (count, sign) => Array.from({ length: count }, (_, i) => {
    const power = 10n ** BigInt(i + 1)
    return [power - 1n, power, power + 1n].map(n => String(sign * n)).join(' ')
  })
  assert.deepEqual(run('digits').out.split('\n'), [
    ...near(9, 1n), ...near(19, 1n), ...near(9, -1n), ...near(18, -1n),
    '0 4294967295 0 18446744073709551615',
    '-2147483648 2147483647',
    '-9223372036854775808 9223372036854775807',
    'a7bc7def7ghij7klmno7pqrstu7vwxyzab7', 'cdefghij7klmnopqrs',
    '日本xy7abcde日7é7ééé7éééé7',
    'value ()', '',
  ])
})

test('a constant provider keeps its limit', () => {
  assert.equal(run('roomed').out, 'kept\nfull\nvalue ()\n')
})

test('a frame in front of the bytes that wait keeps its words', () => {
  const long = [1, 2, 3, 4, 5].map(n => 'ab'.repeat(450) + n).join('')
  assert.equal(run('framed').out, `2080000000006240${long}\n`
    + '1000000000003 64000000000192 2080000000006240\nvalue ()\n')
})

test('calls that wait for each other have frames of their own', () => {
  assert.equal(run('nested').out,
    '7625501383387436 499350 14735274418768056553 303455 396\nvalue ()\n')
})

// The bytes come one behind the other, as in each host so far, or the last ones first.
function withArguments(texts, { sizes = 0, get = 0, backwards = false } = {}) {
  const calls = []
  const all = [encoded('command'), ...texts.map(text =>
    typeof text === 'string' ? encoded(text) : text)]
  const answer = run('given', {
    args_sizes_get(view, count, size) {
      calls.push('sizes')
      view.setUint32(count, all.length, true)
      view.setUint32(size, all.reduce((sum, text) => sum + text.length + 1, 0), true)
      return sizes
    },
    args_get(view, places, bytes) {
      calls.push('get')
      const order = all.map((_, i) => backwards ? all.length - 1 - i : i)
      for (const i of order) {
        view.setUint32(places + 4 * i, bytes, true)
        new Uint8Array(view.buffer).set(all[i], bytes)
        view.setUint8(bytes + all[i].length, 0)
        bytes += all[i].length + 1
      }
      return get
    },
  })
  return { ...answer, calls }
}

test('a command asks the host once for all of its arguments', () => {
  const none = withArguments([])
  assert.equal(none.out, 'none\nnone\nnone\nvalue ()\n')
  const texts = ['one', '', 'two words', '日本', 'x'.repeat(70000)]
  const lines = texts.map((text, i) => `${i} ${text}\n`).join('')
  for (const backwards of [false, true]) {
    const some = withArguments(texts, { backwards })
    assert.equal(some.out, lines + 'one\nnone\nnone\nvalue ()\n')
    assert.deepEqual(some.calls, ['sizes', 'get'])
  }
})

test('many arguments keep their order', () => {
  const texts = Array.from({ length: 5000 }, (_, i) => 'n' + i)
  const { out } = withArguments(texts)
  assert.equal(out, texts.map((text, i) => `${i} ${text}\n`).join('') +
    'n0\nnone\nnone\nvalue ()\n')
})

test('an argument has to be text once the program asks for it', () => {
  for (const wrong of [[0xff], [0x61, 0xe6, 0x97], [0xc0, 0x80], [0xed, 0xa0, 0x80]]) {
    const answer = withArguments(['first', Uint8Array.from(wrong)])
    assert.equal(answer.out, '0 first\n')
    assert.equal(answer.error, 'An argument is not text\n')
    assert.equal(answer.status, 1)
  }
})

test('the arguments have 8 MiB with the copies of those that are asked for', () => {
  const most = withArguments([new Uint8Array(4_194_000).fill(97)])
  assert.equal(most.status, 0)
  for (const size of [4_194_400, 9 << 20]) {
    const answer = withArguments([new Uint8Array(size).fill(97)])
    assert.equal(answer.error, 'Not completed: the text space is full\n')
    assert.equal(answer.status, 3)
  }
})

test('an error of the host for the arguments traps', () => {
  assert.equal(withArguments(['one'], { sizes: 28 }).trapped, true)
  assert.equal(withArguments(['one'], { get: 28 }).trapped, true)
})

// Node.js 22 loses the memory of a module with 1,024 pages or more once it is hot.
test('no command has more than 1,023 pages, and none grows', () => {
  assert.equal(withArguments([]).pages, 1023)
  for (const key of names) {
    const exports = WebAssembly.Module.exports(built[key].module)
    assert.deepEqual(exports.map(({ name }) => name).sort(), ['_start', 'memory'], key)
  }
})

// The library asks for whole seconds of 32 bits, so 2 ** 61 is near the end.
test('the time comes from a clock that never goes back', () => {
  for (const time of [0n, 999_999_999n, 1_000_000_000n, 2n ** 53n + 1n, 2n ** 61n + 7n]) {
    const { out } = run('moment', {
      clock_time_get(view, clock, precision, place) {
        assert.equal(clock, 1)
        assert.equal(precision, 0n)
        view.setBigUint64(place, time, true)
        return 0
      },
    })
    assert.equal(out, `${time}\nvalue ()\n`)
  }
  // The program needs neither a heap nor the code of any other part. The function that
  // waits for a full output has about 145 bytes of these with its import.
  assert.ok(built.moment.size < 600, String(built.moment.size))
})

timerTests(run, built, buildCommand)

test('random bytes go behind those of the program, or the host says why not', () => {
  const hash = bytes => bytes.reduce((sum, x) => (Math.imul(sum, 31) + x) >>> 0, 0)
  const kept = [1, 2, 3]
  const good = run('drawn', {
    random_get(view, at, size) {
      for (let i = 0; i < size; i++) {
        const x = i * 7 + size & 255
        view.setUint8(at + i, x)
        kept.push(x)
      }
      return 0
    },
  })
  const line = size => `${size} ${hash(kept.slice(0, size))}\n`
  assert.equal(good.out, line(3) + line(14) + line(5014) + 'value ()\n')
  const bad = run('drawn', { random_get: () => 6 })
  assert.equal(bad.out, 'the system could not do it\n'.repeat(3) + 'value ()\n')
})

const buildSocket = (...args) => socketModule(buildCommand(...args))
function buildSmallSocket(profile, name, limit = 16 * 1024) {
  const bytes = buildCommand(profile, name)
  // Sharing events with files and input adds 257 bytes to the 0.3 TCP adapter.
  const events = profile === 'three' && bytes.includes(Buffer.from('wasi:sockets/types@0.3.'))
  const bound = events && limit < 16 * 1024 ? limit + 257 : limit
  assert.ok(bytes.length < bound, name + ' ' + profile + ' ' + bytes.length + ' >= ' + bound)
  return socketModule(bytes)
}

test('WASI two keeps each pending flush with its writer', () =>
  writersRun(buildCommand('two', 'writers'), buildCommand('two', 'round_writers')))

for (const profile of ['two', 'three']) {
  test('WASI ' + profile + ' waits repeatedly without any socket imports', () => {
    for (const name of clockOnly) {
      const bytes = buildCommand(profile, name)
      assert.equal(bytes.includes(Buffer.from('wasi:sockets')), false)
      const limit = name === 'owned_group' ? 4096 :
        name === 'hole_await' ? 3696 :
        ['local_group', 'fresh_group'].includes(name) ? 3120 : 3072
      assert.ok(bytes.length < limit, name + ' ' + bytes.length)
    }
  })
  for (const [name, expected, log = '', limit, pages = 1023] of [
    ['text_copies', '"|a|bcbc|defdefdef|ghijghijghijghij||12345"'],
    ['skipped_waits', 'ok 8', 'win\nafter\n', 1536, 1],
    ['local_answers', '(ok "127.0.0.1", ok "192.0.2.7", ok "2001:DB8::1", err 200, err 200)'],
    ['local_join', '(ok "127.0.0.1", ok "2001:DB8::1", err 200)', '',
      profile === 'two' ? 2368 : 2592],
    ['helper_answers', '("127.0.0.1", "2001:db8::1")'],
    ['invalid_dials', '(err unknown, err failed, err unknown)',
      'port 65535\nport 65536\nport 80\nport 7\n', 3584],
    ['bad_ports', '(err failed, err failed, err failed, err failed)', 'name 4\n', 4608],
    ['rejected_calls', '(err unknown, err failed, err failed)',
      'mark 65535\nmark 1\nmark 65536\nmark 2\nmark 3\n', 2688],
  ]) {
    test('WASI ' + profile + ' needs no sockets or clocks for ' + name, () => {
      const bytes = buildCommand(profile, name)
      if (limit) assert.ok(bytes.length < limit, name + ' ' + bytes.length)
      assert.equal(bytes.includes(Buffer.from('wasi:sockets')), false)
      assert.equal(bytes.includes(Buffer.from('wasi:clocks')), false)
      const module = withImport(bytes, i => i.module === 'e' && i.name === 'w')
      const m = new WebAssembly.Memory({ initial: pages, maximum: pages })
      assert.equal(runComponent(module, { m }), log + 'value ' + expected + '\n')
    })
  }
  test('WASI ' + profile + ' replaces the name on a recursive lookup', () => {
    const module = buildSmallSocket(profile, 'repeated_lookup')
    deadlineRun(module, [[(1n << 63n) - 1n, 1n, 11]], '(err 13, ok "::1")', [
      [1, 256], [1, 257], [1, 259],
    ])
  })
  test('WASI ' + profile + ' joins and races a pending lookup with a local answer', () => {
    const module = buildSmallSocket(profile, 'local_race', profile === 'two' ? 7168 : 9216)
    deadlineRun(module, [[(1n << 63n) - 1n, 1n, 11]], '((err 13, ok "::2"), ok "::1")', [
      [1, 256], [1, 257], [1, 259], [2, 256], [2, 258],
    ])
  })
  test('WASI ' + profile + ' cancels DNS only when a rejected dial wins a race', () => {
    const limit = profile === 'two' ? 8192 : 10240
    const module = buildSmallSocket(profile, 'rejected_race', limit)
    deadlineRun(module, [[(1n << 63n) - 1n, 1n, 13]],
      '(65536, 65535, (err 13, err failed, err unknown))', [
        [1, 256], [1, 258], [2, 256], [2, 258], [3, 256], [3, 257], [3, 259],
      ])
  })
  test('WASI ' + profile + ' joins lookups in order and cancels a suspended sibling', () => {
    lookupRun(buildSmallSocket(profile, 'lookup', profile === 'two' ? 9744 : 11696))
  })
  test('WASI ' + profile + ' checks computed DNS name lengths before submission', () => {
    const names = [], released = []
    const unexpected = () => assert.fail('unexpected socket call or wait')
    const out = runComponent(buildSmallSocket(profile, 'name_limits'), {
      '<'(id, op) {
        if (!id) return names.push('')
        if (op < 256) names[id - 1] += String.fromCharCode(op)
        else if (op === 257) return -13
        else if (op === 259) released.push(id)
        else assert.equal(op, 256)
        return 0
      },
      '1': unexpected, '2': unexpected, '7': unexpected, '8': unexpected,
      '9': unexpected, ':': unexpected, ';': unexpected,
    })
    assert.deepEqual(names, ['a', 'a.'.repeat(127)])
    assert.deepEqual(released, [1, 2])
    assert.equal(out, 'value (err unknown, err 13, err denied, err 200)\n')
  })
  test('WASI ' + profile + ' distinguishes a late DNS response from a pending lookup', () => {
    lateRun(buildSmallSocket(profile, 'deadline', profile === 'two' ? 7024 : 6080))
  })
  test('WASI ' + profile + ' keeps the inner deadline when a DNS reply ties it', () => {
    layersRun(buildSocket(profile, 'layers', 'tests/compiler/wasm/command'))
  })
  test('WASI ' + profile + ' resumes a child that can only raise after DNS', () => {
    const module = buildSocket(profile, 'refuse', 'tests/compiler/wasm/command')
    const forever = (1n << 63n) - 1n
    deadlineRun(module, [
      [forever, 1n, 11], [forever, 2n, 13], [12n, 5n, 15], [forever, 6n, 17],
    ], '(err oom, err oom, err oom, err oom)', [
      [1, 256], [2, 256], [1, 257], [1, 259], [2, 258],
      [3, 256], [4, 256], [3, 257], [3, 259], [4, 258],
      [5, 256], [5, 257], [5, 259],
      [6, 256], [7, 256], [7, 257], [7, 259], [6, 258],
    ])
    deadlineRun(module, [
      [forever, 1n, 12], [forever, 2n, 11], [forever, 3n, 14], [13n, 13n, 0],
      [forever, 14n, 16],
    ], '(err oom, ok 5000000002, ok 5000000009, err oom)', [
      [1, 256], [2, 256], [2, 257], [2, 259], [1, 257], [1, 259],
      [3, 256], [4, 256], [4, 257], [4, 259], [3, 258],
      [5, 256], [5, 258],
      [6, 256], [7, 256], [6, 257], [6, 259], [7, 258],
    ])
  })
  test('WASI ' + profile + ' joins independent timers and lookups in either order', () => {
    besideRun(buildSmallSocket(profile, 'beside', profile === 'two' ? 7232 : 6272))
  })
  test('WASI ' + profile + ' retries the next address for a computed name', () => {
    dialRun(buildSocket(profile, 'dialing', 'tests/compiler/wasm/commands'))
  })
  peerTests(profile, dir, buildCommand, buildSmallSocket)
  for (const name of ['shared', 'mixed', 'sequential']) {
    test('WASI ' + profile + ' uses one callback for both dials in ' + name, () => {
      const module = buildSmallSocket(profile, name)
      dialRun(module, true)
      dialRun(module, true, true)
    })
  }
  test('WASI ' + profile + ' joins TCP retries and keeps the last error', () => {
    const module = buildSocket(profile, 'redial', 'tests/compiler/wasm/commands')
    for (const last of [180, -13]) redialRun(module, last)
  })
  test('WASI ' + profile + ' keeps joined TCP retries small through helpers', () => {
    const limit = profile === 'two' ? 12384 : 10304
    const module = buildSmallSocket(profile, 'helper_dials', limit)
    for (const last of [180, -13]) redialRun(module, last)
  })
  for (const [name, log, start] of taggedCases) {
    test('WASI ' + profile + ' keeps ' + name + ' callbacks across retries', () => {
      const module = buildSmallSocket(profile, name)
      for (const last of [180, -13]) taggedRun(module, last, log, start)
    })
  }
  test('WASI ' + profile + ' cancels a join while it holds a dial result', () => {
    for (const name of dialGroups) bracketRun(buildSmallSocket(profile, name))
  })
  test('WASI ' + profile + ' joins a race of dials with a timer', () => {
    nestedRun(buildSmallSocket(profile, 'nested_race'), 0n)
    nestedRun(buildSmallSocket(profile, 'composed'), 10n)
  })
  for (const [name, run, behavior, limit] of [
    ...joinedDials.map(([name, run, behavior, two, three]) =>
      [name, run, behavior, profile === 'two' ? two : three]),
    ['addresses', addressesRun, 'joins public DNS', profile === 'two' ? 12736 : 14688],
    ['hosts', hostsRun, 'keeps preopens across DNS', profile === 'two' ? 8704 : 10752],
    ['copy_lookup', copyLookupRun, 'checks file identity and resolves names together'],
    ['retained', retainedRun, 'keeps nested DNS results across a timer and a failure'],
    ['readers', readersRun, 'lends text to local readers through DNS retries'],
    ['intervals', intervalsRun, 'joins a dial with two timer intervals'],
    ['second_tick', secondTickRun, 'races a dial against a second tick'],
    ['staggered', staggeredRun, 'staggers DNS starts and resumes both callbacks'],
    ['delayed', m => staggeredRun(m, [[26n, 26n]]), 'waits after both streams close'],
    ['between_dials', betweenDialsRun, 'clears a timer between two DNS retries'],
    ['after_lookup', afterLookupRun, 'dials after a timed lookup'],
    ['timed_dial', timedDialRun, 'checks a dial deadline on sibling wakes',
      profile === 'two' ? 11552 : 9472],
    ['fallback', fallbackRun, 'starts a fallback only if the first dial is pending'],
    ['dial_ports', portsRun, 'checks ports before DNS',
      profile === 'two' ? 10896 : 8816],
    ['literal_retry', literalRetryRun, 'retries literal connections in a join and race',
      profile === 'two' ? 9632 : 7680],
    ['literal_peers', literalRun, 'packs literal addresses and checks dynamic ports',
      profile === 'two' ? 10832 : 8880],
    ['local_dials', localDialsRun, 'retries local addresses without a DNS import',
      profile === 'two' ? 10640 : 8688],
    ['retry_timer', retryTimerRun, 'bounds local and remote retries with one deadline',
      profile === 'two' ? 11104 : 9024],
    ['computed_retries', retryTimerRun, 'keeps parsed addresses across DNS waits',
      profile === 'two' ? 13568 : 11520],
    ['computed_lookup', computedLookupRun, 'separates computed DNS and dial results',
      profile === 'two' ? 15104 : 13024],
    ['exchange', exchangeRun, 'retries mixed lists', profile === 'two' ? 13568 : 11520],
    ['reuse_dials', reuseDialsRun, 'keeps four live lists across six dials',
      profile === 'two' ? 14528 : 12448],
    ['interrupted', interruptedRun, 'cancels pending I/O after both dials retry'],
    ['resolved', resolvedRun, 'joins DNS and TCP', profile === 'two' ? 11408 : 9344],
  ]) {
    test('WASI ' + profile + ' ' + behavior, () =>
      run(buildSmallSocket(profile, name, limit)))
  }
  for (const name of ['loaned', 'labels', 'postponed', 'choice']) {
    test('WASI ' + profile + ' keeps borrowed labels after a loss in ' + name, () => {
      labelsRun(buildSmallSocket(profile, name))
    })
  }
  test('WASI ' + profile + ' cancels only the losers of each nested race', () => {
    const module = buildSocket(profile, 'contenders', 'tests/compiler/wasm/command')
    const forever = (1n << 63n) - 1n
    const first = [[1, 256], [2, 256], [3, 256]]
    const next = [[4, 256], [5, 256], [6, 256]]
    const fail = [[6, 257], [6, 259]]
    deadlineRun(module, [[10n, 5n, 12], [forever, 6n, 14], [forever, 7n, 16]],
      '(ok 2, err oom)', [
        ...first, [2, 257], [2, 259], [1, 258], [3, 258],
        ...next, [4, 257], [4, 259], [5, 258], ...fail,
      ])
    // A reply delivered with the timer is released without being read.
    deadlineRun(module, [[10n, 10n, 11], [forever, 11n, 16]], '(ok 9, err oom)', [
      ...first, [1, 259], [2, 258], [3, 258],
      ...next, ...fail, [4, 258], [5, 258],
    ])
    // Unrelated wakes must leave the inner lookups armed for cancellation.
    deadlineRun(module, [[10n, 2n, 99], [10n, 9n, 13], [forever, 9n, 99],
      [forever, 10n, 16]], '(err oom, err oom)', [
      ...first, [3, 257], [3, 259], [1, 258], [2, 258],
      ...next, ...fail, [4, 258], [5, 258],
    ])
  })
  test('WASI ' + profile + ' bounds nested lookups with a single deadline', () => {
    const module = buildSmallSocket(profile, 'bounded')
    const forever = (1n << 63n) - 1n
    const first = [[1, 256], [2, 256]]
    const next = [[3, 256], [4, 256], [5, 256]]
    const last = [[5, 257], [5, 259]]
    deadlineRun(module, [[10n, 10n, 11], [17n, 17n, 14], [forever, 21n, 15]],
      '(9, (9, 13))', [
        ...first, [1, 259], [2, 258],
        ...next, [3, 258], [4, 259], ...last,
      ])
    deadlineRun(module, [
      [10n, 1n, 12], [10n, 4n, 11], [7n, 7n, 0], [14n, 8n, 15], [14n, 9n, 13],
    ], '(26, (13, 13))', [
      ...first, [2, 257], [2, 259], [1, 257], [1, 259],
      ...next, ...last, [3, 257], [3, 259], [4, 258],
    ])
    // The pause would pass the original deadline. The clock can cross
    // both instants before the first poll of the pause.
    const late = (stop, ...pause) => {
      deadlineRun(module, [
        [10n, 5n, 11], [10n, 9n, 12], ...pause, [stop, 13n, 14], [forever, 21n, 15],
      ], '(9, (13, 13))', [
        ...first, [1, 257], [1, 259], [2, 257], [2, 259],
        ...next, [4, 257], [4, 259], [3, 258], ...last,
      ])
    }
    late(17n, [10n, 10n, 0])
    late(19n, 9n, 9n, 9n, 12n)
  })
  test('WASI ' + profile + ' bounds joined TCP retries with one deadline', () => {
    const module = buildSocket(profile, 'cutoff', 'tests/compiler/wasm/command')
    cutoffRun(module, [0], 9, ['cancel 1', 'cancel 2'])
    cutoffRun(module, [12, 81, 0], 9, ['release 2', 'cancel 1', 'forget 181'])
    cutoffRun(module, [11, 12, 81, 181, 80, 0], 9,
      ['release 1', 'release 2', 'close 181', 'forget 180'])
    cutoffRun(module, [12, 11, 81, 181, 80, 180], 2,
      ['release 2', 'release 1', 'close 181', 'close 180'])
    // Both streams closed, but returning the last result took the rest
    // of the parent's time. The completed join cannot win this batch.
    cutoffRun(module, [12, 11, 81, 181, 80, 180, 100n], 9,
      ['release 2', 'release 1', 'close 181', 'close 180'])
  })
  test('WASI ' + profile + ' releases a completed join when its parent expires', () => {
    const bytes = buildCommand(profile, 'expired')
    assert.equal(bytes.includes(Buffer.from('wasi:sockets')), false)
    const module = withImport(bytes, i => i.module === 'e' && i.name === 't')
    deadlineRun(module, [], '(1, ok "::1", ok "::2")', [])
  })
  test('WASI ' + profile + ' races TCP attempts through DNS and retries', () => {
    const module = buildSocket(profile, 'sprint', 'tests/compiler/wasm/commands')
    sprintRun(module, [12, 81, 181], 180, 'ok 5000000008',
      ['release 2', 'close 181', 'cancel 1'])
    sprintRun(module, [11, 12, 80, 180], 180, 'ok 5000000007',
      ['release 1', 'release 2', 'close 180', 'forget 81'])
    sprintRun(module, [12, 11, 81, 80, 180], -13, 'err denied',
      ['release 2', 'release 1', 'forget 181'])
  })
  test('WASI ' + profile + ' unwinds a joined dial when a callback fails', () => {
    const module = buildSocket(profile, 'abandon', 'tests/compiler/wasm/command')
    abandonRun(module, [12, 81, 181], ['release 2', 'close 181', 'cancel 1'])
    const pending = ['release 1', 'release 2', 'close 181']
    abandonRun(module, [11, 12, 81, 181], [...pending, 'forget 80'])
    abandonRun(module, [11, 80, 12, 81, 181], [...pending, 'forget 180'])
    abandonRun(module, [11, 80, 180, 12, 81, 181],
      ['release 1', 'close 180', 'release 2', 'close 181'])
  })
  for (const name of ['timeout', 'alarm']) {
    test('WASI ' + profile + ' keeps one deadline through retries in ' + name, () => {
      const module = buildSmallSocket(profile, name)
      timeoutRun(module, [0], ['cancel lookup'])
      timeoutRun(module, [10, 0], ['release lookup', 'forget 41'])
      timeoutRun(module, [10, 41, 0], ['release lookup', 'forget 42'])
    })
  }
  test('WASI ' + profile + ' distinguishes a timeout error from a refused dial', () => {
    const module = buildSocket(profile, 'timeout_error', 'tests/compiler/wasm/command')
    const timed = 'value err failed\n'
    timeoutRun(module, [0], ['cancel lookup'], 100n, timed)
    timeoutRun(module, [10, 41, 42], ['release lookup', 'forget 42'], 100n, timed)
    timeoutRun(module, [10, 41, 42], ['release lookup'], 99n, 'value err refused\n')
  })
  test('WASI ' + profile + ' runs only the winning timer across TCP retries', () => {
    const module = buildSocket(profile, 'patience', 'tests/compiler/wasm/command')
    const retry = ['release lookup', 'forget 42']
    timeoutRun(module, [10, 41, 42], retry, 100n, 'middle\nvalue ok 100\n')
    timeoutRun(module, [10, 41, 42], retry, 200n, 'outer\nvalue ok 200\n')
    timeoutRun(module, [10, 41], ['release lookup', 'forget 41'], 170n,
      'middle\nvalue ok 100\n')
    timeoutRun(module, [10], ['release lookup'], 200n, 'outer\nvalue ok 200\n')
  })
  test('WASI ' + profile + ' keeps both IPv6 listeners open across nested waits', () => {
    const bytes = buildCommand(profile, 'ipv6', 'tests/compiler/wasm/commands')
    const module = socketModule(bytes)
    const errors = 'err failed, '.repeat(5) + 'err unknown)\n'
    assert.equal(listenRun(module), 'value ((ok 1, ok 1), ok 1, ' + errors)
    assert.equal(listenRun(module, 2), 'value ((ok 1, ok 0), ok 1, ' + errors)
    assert.equal(bytes.includes(Buffer.from('wasi:sockets/ip-name-lookup')), false)
    const imports = WebAssembly.Module.imports(module)
    const unused = ['<', '0', '1']
    assert.ok(!imports.some(i => i.module === 'e' && unused.includes(i.name)))
    assert.ok(bytes.length < (profile === 'two' ? 14336 : 12288), String(bytes.length))
  })
  test('WASI ' + profile + ' shares a saved callback between accept and connect', () => {
    const module = buildSmallSocket(profile, 'ends')
    assert.equal(listenRun(module), 'value ((ok (1, 1), ok (2, 2)), ok (3, 3))\n')
    assert.equal(listenRun(module, 2), 'value ((ok (1, 1), ok (0, 0)), ok (3, 3))\n')
  })
}
