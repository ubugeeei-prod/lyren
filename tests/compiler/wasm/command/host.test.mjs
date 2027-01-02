// What a command of WASI Preview 1 asks its host for, and what it does with an answer that
// no shell can bring about.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { after, test } from 'node:test'

const lyr = resolve(process.env.LYREN || readFileSync('.work/boot-path', 'utf8').trim())
const dir = mkdtempSync('.work/test-command-')
after(() => rmSync(dir, { recursive: true, force: true }))
const tasks = ['paired', 'timers', 'batches', 'deadlines']
const names = ['given', 'moment', 'drawn', ...tasks, 'lanes', 'varied', 'refill', 'twice',
  'repeated', 'filed', 'heaped', 'both', 'digits', 'roomed', 'framed',
  'nested']
mkdirSync(dir + '/app')
writeFileSync(dir + '/.config.lyr', `let env.std.build.(full, member, profile, wasip1, workspace)

let {pub} root := workspace (
  members  := [member (name := "app", path := "app")],
  profiles := [profile (name := "one", backend := wasip1 ())],
  dialect  := full,
)
`)
writeFileSync(dir + '/app/.config.lyr', `let env.std.build.(binary, package)

let {pub} app := package (targets := [
${names.map(name => `  binary (name := "${name}", source := "${name}.lyr"),\n`).join('')}])
`)

const built = Object.fromEntries(names.map(name => {
  const from = tasks.includes(name)
    ? 'tests/compiler/wasm/commands' : 'tests/compiler/wasm/command'
  copyFileSync(`${from}/${name}.lyr`, `${dir}/app/${name}.lyr`)
  const { status, stdout, stderr } = spawnSync(
    lyr, ['build', '//app:' + name, '--profile', 'one'], { cwd: dir, encoding: 'utf8' })
  assert.equal(status, 0, stdout + stderr)
  const bytes = readFileSync(`${dir}/.work/one/app/${name}.wasm`)
  return [name, { size: bytes.length, module: new WebAssembly.Module(bytes) }]
}))

const encoded = text => new TextEncoder().encode(text)

// Run a command with functions of WASI that see its memory. The answer is what it writes to
// each stream, its status, and whether it trapped.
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

// A few lines, a file, a text that grows on the heap, and both streams. The last one writes
// in two places, and the others in one, which has the loop that waits.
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
      // The lifted program goes on to say so on its error output.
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
    // A command that the lifter makes would export main as well.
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

// A late wake puts both children in the same ready batch. The first
// argument then wins even if its deadline was the later one.
function timers(wake, name = 'paired', writeTime = 0n, now = 2n ** 53n + 7n) {
  const waits = []
  const answer = run(name, {
    clock_time_get(view, clock, precision, place) {
      assert.equal(clock, 1)
      view.setBigUint64(place, now, true)
      return 0
    },
    poll_oneoff(view, sub, event, count, written) {
      assert.equal(count, 1)
      assert.equal(view.getUint8(sub + 8), 0)
      assert.equal(view.getUint32(sub + 16, true), 1)
      const timeout = view.getBigUint64(sub + 24, true)
      const absolute = view.getUint16(sub + 40, true) & 1
      if (name === 'twice') assert.equal(absolute, 0)
      const delay = absolute ? timeout - now : timeout
      assert.ok(delay > 0n && waits.length < 10)
      now += wake(delay, waits.length)
      waits.push(delay)
      view.setUint16(event + 8, 0, true)
      view.setUint32(written, 1, true)
      return 0
    },
  }, () => { now += writeTime })
  assert.equal(answer.trapped, false)
  assert.equal(answer.status, 0)
  return { out: answer.out, waits }
}

test('a lifted command gives the host relative waits even above 2 ** 53 ns', () => {
  const { waits } = timers(delay => delay, 'twice')
  assert.deepEqual(waits, [10n, 20n, 10n])
})

test('a lifted wait skips a deadline reached before the poll', () => {
  let now = 2n ** 53n + 7n
  const answer = run('twice', {
    clock_time_get(view, clock, precision, place) {
      assert.equal(clock, 1)
      view.setBigUint64(place, now, true)
      now += 40n
      return 0
    },
    poll_oneoff() { assert.fail('polled after the deadline') },
  })
  assert.equal(answer.trapped, false)
  assert.equal(answer.status, 0)
})

test('a join waits only for the time left and a race drops the later timer', () => {
  const { out, waits } = timers((delay, i) => i === 0 ? delay / 2n : delay)
  assert.equal(out, 'first\nlater\nwon\n1 2 4\n')
  assert.deepEqual(waits, [1_000_000n, 500_000n, 299_000_000n, 1_000_000n])
})

test('timers ready in one batch run in argument order', () => {
  const { out, waits } = timers(() => 700_000_000_000n)
  assert.equal(out, 'later\nfirst\nlost\n1 2 3\n')
  assert.deepEqual(waits, [1_000_000n, 1_000_000n])
})

test('a join runs each batch once and returns mixed results in argument order', () => {
  const value = 'value ((), 3, 5000000000, 4)\n'
  const onTime = timers(delay => delay, 'batches', 0n, 0n)
  assert.deepEqual(onTime.waits, [1_000_000n, 299_000_000n])
  assert.equal(onTime.out, 'now\nfirst\nsecond\nlate\n' + value)

  // The second wait wakes early. Keep the three completed children
  // through the retry, including the 64-bit result of the first tie.
  const early = timers((delay, i) => i === 1 ? 99_000_000n : delay, 'batches')
  assert.deepEqual(early.waits, [1_000_000n, 299_000_000n, 200_000_000n])
  assert.equal(early.out, onTime.out)

  const late = timers(() => 300_000_000n, 'batches')
  assert.deepEqual(late.waits, [1_000_000n])
  assert.equal(late.out, 'now\nlate\nfirst\nsecond\n' + value)
})

test('a four-way race retries early wakes and runs only the first ready child', () => {
  const early = timers((delay, i) => i === 0 ? delay / 2n : delay, 'deadlines')
  assert.deepEqual(early.waits, [1_000_000n, 500_000n])
  assert.equal(early.out, 'last\nvalue 13\n')
  for (const [seconds, expected] of [
    [1n, 'right\nvalue 11\n'],
    [2n, 'middle\nvalue 9\n'],
    [3n, 'left\nvalue 7\n'],
  ]) {
    const { waits, out } = timers(() => seconds * 1_000_000_000n, 'deadlines')
    assert.deepEqual(waits, [1_000_000n])
    assert.equal(out, expected)
  }
})

test('spread runs six equal delays three at a time', () => {
  const { out, waits } = timers(delay => delay, 'timers')
  assert.equal(out, 'first\nsecond\nwon\n0\n1\n2\n3\n4\n5\n')
  assert.deepEqual(waits, [10n, 290n, 5n, 50n, 50n].map(ms => ms * 1_000_000n))
})

test('spread refills a free slot while the next job is still running', () => {
  // Each write costs 10 ns. The first slot starts its next 100 ns delay
  // before the second write, leaving only 90 ns once both have written.
  const { out, waits } = timers(delay => delay, 'lanes', 10n)
  assert.equal(out, 'job 0\njob 1\njob 2\njob 3\njob 4\nlast 0\nlast 1\n')
  assert.deepEqual(waits, [10n, 10n, 100n, 90n, 90n, 20n])
})

test('a delay that depends on the job can finish out of order', () => {
  const { out, waits } = timers(delay => delay, 'varied')
  assert.equal(out, '1\n0\n')
  assert.deepEqual(waits, [50n, 250n])
})

test('a late wake resumes both spread lanes in lane order', () => {
  const { out, waits } = timers(() => 300n, 'varied')
  assert.equal(out, '0\n1\n')
  assert.deepEqual(waits, [50n])
})

test('a refilled lane keeps its place and can finish a job without waiting', () => {
  const { out, waits } = timers(delay => delay, 'refill', 10n)
  assert.equal(out, '1\n3\n4\n2\n5\n0\n')
  assert.deepEqual(waits, [50n, 100n, 20n, 80n])
})

test('time spent writing cannot add a lane to the current batch', () => {
  // Only job 1 is ready at 150 ns. Its write makes jobs 0 and 2 ready
  // together for the next pass, which starts with lane 0 again.
  const { out, waits } = timers(() => 150n, 'refill', 160n)
  assert.equal(out, '1\n0\n4\n2\n5\n3\n')
  assert.deepEqual(waits, [50n])
})

test('indexed spread fits in one KiB without the general task runtime', () => {
  for (const name of ['varied', 'refill'])
    assert.ok(built[name].size < 1024, name + ' ' + built[name].size)
})

test('a failed clock read traps before a timer can poll', () => {
  const answer = run('paired', {
    clock_time_get() { return 5 },
    poll_oneoff() { assert.fail('polled with no clock') },
  })
  assert.equal(answer.trapped, true)
  assert.equal(answer.out, '')
})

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
