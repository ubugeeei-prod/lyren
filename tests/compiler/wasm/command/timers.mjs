import assert from 'node:assert/strict'
import { test } from 'node:test'
import { withImport } from './modules.mjs'
import { tupleTimers } from './tuples.mjs'

// Drive the same Preview 2 poll list that delivers socket and lookup events.
function pollDeadlines(component) {
  const module = withImport(component, i => i.module === 'x' && i.name === 'p')
  const m = new WebAssembly.Memory({ initial: 1 })
  const view = new DataView(m.buffer)
  const timers = [], drops = [], lists = []
  let ready = [0]
  const { exports: poll } = new WebAssembly.Instance(module, { x: {
    m, a: () => 512, f() {},
    t(when) { timers.push(when); return 0 },
    d(handle) { drops.push(handle) },
    p(from, count, at) {
      lists.push([...new Uint32Array(m.buffer, from, count)])
      view.setUint32(at, 768, true)
      view.setUint32(at + 4, ready.length, true)
      new Uint32Array(m.buffer, 768, ready.length).set(ready)
    },
  } })
  const never = 1n << 61n
  assert.equal(poll['9'](never), 0) // Nothing to wait for.
  assert.equal(poll['9'](0n), 0) // Poll without blocking.
  poll.w(128, 41)
  poll.w(144, 42)
  ready = [2, 1] // The clock is listed first. Deliver the older socket.
  assert.equal(poll['9'](never - 1n), 128)
  ready = [0]
  assert.equal(poll['9'](never), 144)
  assert.deepEqual(lists, [[0], [42, 41, 0], [42]])
  assert.deepEqual(timers, [0n, never - 1n])
  assert.deepEqual(drops, [0, 0, 41, 42])
}

export function timerTests(run, built, buildCommand) {
  test('WASI two polls finite deadlines and prefers a ready socket on ties', () =>
    pollDeadlines(buildCommand('two', 'redial', 'tests/compiler/wasm/commands')))

  // A late wake puts both children in the same ready batch. The first
  // argument then wins even if its deadline was the later one.
  function timers(wake, name = 'paired', writeTime = 0n, now = 2n ** 53n + 7n, limit = 10) {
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
        if (['rest', 'twice', 'lifted', 'rounds'].includes(name)) assert.equal(absolute, 0)
        const delay = absolute ? timeout - now : timeout
        assert.ok(delay > 0n && waits.length < limit)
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

  test('a single spawned sleep retries only the remaining time after an early wake', () => {
    const { out, waits } = timers((delay, i) => i === 0 ? 400n : delay, 'rest')
    assert.deepEqual(waits, [1000n, 600n])
    assert.equal(out, 'value ()\n')
  })

  test('the winning timer returns its owned error text', () => {
    const { out, waits } = timers(delay => delay, 'owned_error')
    assert.equal(out, 'value err "expired"\n')
    assert.deepEqual(waits, [1n])
  })

  for (const name of ['twice', 'lifted']) {
    test(name + ' gives the host relative waits even above 2 ** 53 ns', () => {
      const { waits } = timers(delay => delay, name)
      assert.deepEqual(waits, [10n, 20n, 10n])
    })
  }

  for (const name of ['twice', 'lifted', 'rounds']) {
    test(name + ' skips a deadline reached before the poll', () => {
      let now = 2n ** 53n + 7n
      const answer = run(name, {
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
      // Even an already due second request belongs to the next turn.
      if (name === 'rounds') assert.equal(answer.out, 'value ((5000000001, 2, 3), 5)\n')
    })
  }

  test('a cancelled join releases its held result on every iteration', () => {
    const { out, waits } = timers(delay => delay, 'releases', 0n, 0n, 14_002)
    assert.equal(out, 'value 1\n')
    assert.equal(waits.length, 14_002)
    assert.ok(waits.every(delay => delay === 1n))
  })

  test('a join polls its nested race and join on the same clock', () => {
    const { out, waits } = timers(delay => delay, 'clusters')
    assert.equal(out, 'value (3, (5, 8))\n')
    assert.deepEqual(waits, [3n, 2n, 3n])
    assert.equal(timers(() => 30n, 'clusters').out, 'value (7, (5, 8))\n')
  })

  test('a single yield resumes before a timer without sleeping', () => {
    const { out, waits } = timers(delay => delay, 'turn_timer', 1n)
    assert.equal(out, 'first\nsecond\nlast\nvalue (1, 2, 3)\n')
    assert.deepEqual(waits, [6n])
  })

  test('a second delay starts on resume and leaves the other deadlines intact', () => {
    const { out, waits } = timers(delay => delay, 'rounds')
    assert.equal(out, 'value ((5000000001, 2, 3), 5)\n')
    assert.deepEqual(waits, [5n, 3n, 4n, 3n, 4n, 3n])
    assert.equal(timers(() => 30n, 'rounds').out, out)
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

  test('a ready child completes once beside two timers', () => {
    for (const [wake, waits] of [
      [t => t, [3n, 2n]],
      [() => 1n, [3n, 2n, 1n, 2n, 1n]],
      [() => 30n, [3n]],
    ]) {
      assert.deepEqual(timers(wake, 'ready_timer'), {
        out: 'ready\nvalue (5, 8, 3)\n', waits,
      })
    }
    assert.ok(built.ready_timer.size < 2048, 'ready_timer ' + built.ready_timer.size)
  })

  test('a ready child wins without waiting in either position', () => {
    assert.deepEqual(timers(t => t, 'ready_winner'), {
      out: 'ready\nvalue (7, 8)\n', waits: [],
    })
    assert.ok(built.ready_winner.size < 960, 'ready_winner ' + built.ready_winner.size)
  })

  test('losing children release owned captures once before each race returns', () => {
    assert.deepEqual(timers(t => t, 'losing_captures'), {
      out: 'cold\nbetween\nparked\nmoved\nafter\ncaller\nvalue (7, 8, 9, 3)\n',
      waits: [],
    })
  })

  test('a failed racer stops siblings before returning to the parent attempt', () => {
    for (const [wake, result] of [[t => t, 'err 7'], [() => 10n, 'ok 3']]) {
      assert.deepEqual(timers(wake, 'failed_race'), {
        waits: [1n, 2n], out: 'drained\nvalue (err 5, err 6, ' + result + ')\n',
      })
    }
  })

  tupleTimers(timers)

  test('named and inline timers share one poll order', () => {
    const early = timers(delay => delay, 'ordered')
    assert.deepEqual(early.waits, [10n, 10n, 5n])
    assert.equal(early.out, 'value ((2, 3, 1), 4)\n')
    const late = timers(() => 30n, 'ordered')
    assert.deepEqual(late.waits, [10n, 5n])
    assert.equal(late.out, 'value ((2, 3, 1), 5)\n')
    assert.ok(built.ordered.size < 2048, 'ordered ' + built.ordered.size)
  })

  for (const name of ['interlude', 'assembled', 'packed']) {
    test('intervening waits leave timers cold until await in ' + name, () => {
      const { out, waits } = timers(delay => delay, name)
      assert.deepEqual(waits, [15n, 5n, 1n, 10n, 3n])
      assert.equal(out, 'value ((5, 6), 3)\n')
      assert.equal(timers(() => 30n, name).out, 'value ((5, 6), 4)\n')
      assert.ok(built[name].size < 2048, name + ' ' + built[name].size)
    })
  }

  test('a direct await transfers the result after the last delay', () => {
    const { out, waits } = timers((delay, i) => i % 2 ? delay : delay - 1n, 'individual')
    assert.deepEqual(waits, [15n, 1n, 5n, 1n, 7n, 1n])
    assert.equal(out, 'value ("xx", "yyy")\n')
  })

  test('joined timers keep result tags and wide payloads through later batches', () => {
    const value = 'value (err 30, (), ok 5000000001, err 10)\n'
    const early = timers((delay, i) => i === 1 ? 4n : delay, 'reports')
    assert.deepEqual(early.waits, [10n, 10n, 6n, 10n])
    assert.equal(early.out, 'ok\nerr\nerr\n' + value)
    const late = timers(() => 30n, 'reports')
    assert.deepEqual(late.waits, [10n])
    assert.equal(late.out, 'err\nok\nerr\n' + value)
    assert.ok(built.reports.size < 2048, 'reports ' + built.reports.size)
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
}
