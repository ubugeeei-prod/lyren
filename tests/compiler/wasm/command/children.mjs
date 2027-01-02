import assert from 'node:assert/strict'
import { exchangeRun, portsRun, priorDials, quadDialsRun } from './exchange.mjs'
import { driveDials, sprintRun, timeoutRun } from './sockets.mjs'

export const joinedDials = [
  ...priorDials.map(([name, run, two = 11520, three = 9472]) =>
    [name, run, 'keeps the dial before a join in ' + name, two, three]),
  ['child_dials', childDialsRun, 'joins a child wrapping DNS', 11168, 9088],
  ['round_dials', roundDialsRun, 'yields between DNS and retries in rounds', 13312, 11264],
  ['round_constants', roundDialsRun,
    'skips address parsing for comptime DNS names in rounds', 13952, 11776],
  ['round_locals', roundDialsRun,
    'keeps each captured DNS name through shadowing and retries', 14080, 12032],
  ['round_fields', m => roundDialsRun(m, 0n, 'bound\n'),
    'retries borrowed DNS names from nested tuple fields', 14208, 12160],
  ['round_targets', roundPeersRun,
    'resolves only the DNS name in an owned tuple', 14592, 12544],
  ['round_peers', roundPeersRun,
    'joins a captured DNS name and a local IPv6 address', 14592, 12544],
  ['round_numeric', roundPeersRun,
    'joins a chosen DNS name and a fixed IPv6 peer in rounds', 14720, 12544],
  ['round_instance', roundPeersRun,
    'joins a chosen DNS name in a generic helper', 15296, 13120],
  ['round_changed', roundDialsRun, 'reads both reassigned hosts', 15168, 13056],
  ['round_hosts', roundHostsRun, 'joins a mixed address and DNS choice in rounds',
    14208, 12096],
  ['round_ports', portsRun, 'checks ports before DNS in rounds', 13952, 11840],
  ['round_temporaries', roundDialsRun,
    'keeps temporary host names across retries in rounds', 15744, 13632],
  ['staged_dial', failedPairRun, 'joins temporary hosts with a comptime port',
    12800, 10752],
  ['round_exchange', m => exchangeRun(m, true),
    'retries both lists through the last address in rounds', 16384, 14208],
  ['round_lookup', m => roundDeadlineRun(m, false),
    'releases a lookup delivered at expiry in rounds', 12544, 11520],
  ['round_timeout', m => roundDeadlineRun(m, true),
    'withdraws a dial at expiry in rounds', 14208, 12096],
  ['ready_join', readyJoinRun, 'keeps a ready sibling across retries', 11040, 8928],
  ['ready_race', readyRaceRun, 'races a ready sibling against DNS', 9248, 7168],
  ['failed_dial', failedDialRun, 'drains retries before reporting failure', 10176, 8064],
  ['failed_pair', failedPairRun, 'cancels a joined dial on refusal', 10944, 8864],
  ['round_pair', m => failedPairRun(m, true),
    'cancels a joined dial on refusal in rounds', 13440, 11328],
  ['inner_pair', innerPairRun, 'withdraws a dial on inner failure', 10800, 8720],
  ['draining_failure', drainingFailureRun,
    'checks the deadline after a failed join drains', 11600, 9376],
  ['draining_limit', drainingLimitRun,
    'checks the deadline after a timed dial drains', 10320, 8080],
  ['leading_limit', leadingLimitRun,
    'checks a leading deadline during cleanup', 10976, 8752],
  ['leading_log', leadingLogRun,
    'polls a leading timer after cleanup', 11872, 9648],
  ['leading_winner', leadingWinnerRun,
    'polls a leading timer before delivering a winner', 13008, 10768],
  ['joined_winner', joinedWinnerRun,
    'drops a nested winner on joined failure', 11584, 9344],
  ['matched_dials', matchedDialsRun, 'matches both dial retries', 9440, 7360],
  ['branch_dials', branchDialsRun, 'joins dials in selected arms', 10928, 8848],
  ['branch_limit', dialDeadlineRun, 'bounds a dial in a selected arm', 10000, 7920],
  ['checked_dials', checkedDialsRun, 'checks each dial independently', 10944, 8864],
  ['checked_limit', dialDeadlineRun, 'expires before a dial error', 9952, 7872],
  ['dial_inputs', dialInputsRun, 'joins dials inside arguments', 9520, 7440],
  ['interpolated_dials', interpolatedDialsRun,
    'joins dials in text holes', 12064, 9936],
  ['interpolated_limit', labelDeadlineRun,
    'bounds a dial in a text hole', 11008, 8928],
  ['saved_holes', interpolatedDialsRun,
    'joins saved dials in text holes', 12064, 9936],
  ['saved_hole_limit', labelDeadlineRun,
    'bounds a saved dial in a text hole', 11008, 8928],
  ['attempt_dials', attemptDialsRun, 'catches failure after dial retries', 10128, 8048],
  ['try_dials', tryDialsRun, 'propagates the winning dial error', 11040, 8960],
  ['deferred_dials', deferredDialsRun, 'unwinds the losing dial', 11344, 9264],
  ['deferred_limit', deferredLimitRun, 'unwinds a timed dial', 10000, 7920],
  ['draining_dials', drainingDialsRun, 'waits for dial cleanup', 12080, 9840],
  ['caught_cleanup', caughtCleanupRun, 'catches a dial cleanup failure', 12512, 10272],
  ['caught_limit', caughtLimitRun, 'bounds a dial catching cleanup', 9072, 6992],
  ['draining_pair', drainingPairRun, 'waits for both dial cleanups', 12432, 10192],
  ['draining_join', drainingJoinRun, 'waits for cleanup in a dial join', 11824, 9584],
  ['turn_dials', turnDialsRun, 'yields during dial cleanup', 11520, 9472],
  ['turn_join', turnJoinRun, 'yields beside joining dials', 11984, 9904],
  ['turn_limit', turnLimitRun, 'gives a dial join one turn', 11424, 9344],
  ['operand_dials', operandDialsRun, 'evaluates dial operands in order', 11056, 8976],
  ['guarded_dials', guardedDialsRun, 'skips a guarded dial race', 11152, 9072],
  ['piped_dials', pipedDialsRun, 'finishes DNS before the pipe argument', 11360, 9280],
  ['child_limit', childLimitRun, 'bounds a child wrapping DNS', 11296, 9216],
  ['nested_dials', nestedDialsRun, 'joins a named child inside a join', 11568, 9488],
  ['nested_limit', nestedLimitRun, 'bounds a named child inside a join', 11664, 9584],
  ['cached_limit', cachedLimitRun, 'returns the cached option at expiry', 10496, 8416],
  ['quad_dials', quadDialsRun, 'fma after DNS', 13376, 11296],
]

export function roundDialsRun(module, start = 0n, prefix = '') {
  const events = [12, 11, 81, 80, 181, 180]
  const { out, calls } = driveDials(module, events, 180, { rounds: true, start })
  assert.deepEqual(calls, ['release 2', 'release 1', 'close 181', 'close 180'])
  assert.equal(out, prefix + 'value (ok 7, ok 7)\n')
}

function roundHostsRun(module) {
  roundDialsRun(module, 1n)
  roundPeersRun(module)
}

export function roundPeersRun(module, firstDeadline = 0n) {
  // Both first attempts return 22. Only the numeric probe can retry.
  const forever = (1n << 63n) - 1n
  for (const immediate of [false, true]) {
    const events = immediate ? [[firstDeadline, 0n, 1, 80]]
      : [[firstDeadline, 0n, 1, 11], [forever, 0n, 1, 80]]
    events.push([1n, 0n, 1, 81], [forever, 0n, 1, 181])
    const { out, calls } = driveDials(module, events, 180, {
      rounds: true, lookups: 1, localRetry: true, count: 1, first: -22, immediate,
    })
    assert.deepEqual(calls, ['release 1', 'close 181'])
    assert.equal(out, 'value (err failed, ok 7)\n')
  }
}

// The first poll gives both spawns a turn. On a tie the leading timer wins.
// DNS has already retired a delivered task, but a TCP event still owns a peer.
function roundDeadlineRun(module, dial) {
  const wake = (now, id = 0) => [30n, now, 1, id]
  const run = (events, calls, value = 9) => {
    const options = { rounds: true, lookups: 1 }
    const result = driveDials(module, [[0n, 0n, 1], ...events], 180, options)
    assert.deepEqual(result.calls, calls)
    assert.equal(result.out, 'value ' + (dial ? 'ok ' : '') + value + '\n')
  }
  run([wake(30n)], ['cancel 1'])
  run([wake(30n, 11)], ['discard 1'])
  const dns = wake(5n, 11)
  if (!dial) return run([dns], ['release 1'], 7)
  const refused = wake(10n, 80)
  run([dns, wake(30n, 80)], ['release 1', 'forget 80'])
  run([dns, refused, wake(30n)], ['release 1', 'forget 180'])
  run([dns, refused, wake(30n, 180)], ['release 1', 'forget 180'])
  run([dns, refused, wake(29n, 180)], ['release 1', 'close 180'], 7)
}

function readyJoinRun(module) {
  const forever = (1n << 63n) - 1n
  for (const last of [180, -111]) {
    const first = [11, 80, 180].map(peer => [forever, 0n, 1, peer])
    const { calls, out } = driveDials(module, [...first, 12, 81, 181], last)
    const before = last === 180 ? ['release 1', 'close 180'] : ['release 1']
    assert.deepEqual(calls, [...before, 'release 2', 'close 181'])
    assert.equal(out, `once\nvalue ("slot 8", "${last === 180 ? 7 : 0}/7")\n`)
  }
}

function readyRaceRun(module) {
  const pending = driveDials(module, [], 180, { lookups: 1 })
  assert.equal(pending.out, 'value (8, 9)\n')
  assert.deepEqual(pending.calls, ['cancel 1'])
  const dial = driveDials(module, [], 180, { lookups: 1, immediate: true })
  assert.equal(dial.out, 'value (8, 9)\n')
  assert.deepEqual(dial.calls, ['release 1', 'forget 80'])
  // An empty answer or immediate denial lets the first child finish now.
  for (const count of [0, -13]) {
    const done = driveDials(module, [], 180, { lookups: 1, immediate: true, count })
    assert.equal(done.out, 'value (8, 0)\n')
    assert.deepEqual(done.calls, ['release 1'])
  }
}

function failedDialRun(module) {
  const dns = [30n, 5n, 1, 11], refused = [30n, 10n, 1, 80]
  const expired = [30n, 30n, 1]
  for (const [events, calls, result = 'err "expired"'] of [
    [[expired], ['cancel 1']],
    [[dns, expired], ['release 1', 'forget 80']],
    [[dns, refused, expired], ['release 1', 'forget 180']],
    [[dns, refused, [30n, 25n, 1, 180]], ['release 1', 'close 180'], 'ok 7'],
  ]) {
    const answer = driveDials(module, events, 180, { lookups: 1 })
    assert.deepEqual(answer.calls, calls)
    assert.equal(answer.out, 'cleanup\nafter\nvalue ' + result + '\n')
  }
}

function failedPairRun(module, rounds = false) {
  const first = [11, 80, 180], second = [12, 81, 181]
  for (const [prefix, calls, order = 'first\nsecond'] of [
    [[], ['release 1', 'cancel 2']],
    [[12], ['release 2', 'release 1', 'forget 81']],
    [[12, 81], ['release 2', 'release 1', 'forget 181']],
    [second, ['release 2', 'close 181', 'release 1'], 'second\nfirst'],
  ]) {
    const answer = driveDials(module, [...prefix, ...first], -111, { rounds })
    assert.deepEqual(answer.calls, calls)
    assert.equal(answer.out, order + '\nvalue err refused\n')
  }
  // A denial in the second child interrupts the first child's retry.
  const denied = driveDials(module, [11, 80, 12], 180, { rounds, count: [2, -13] })
  assert.deepEqual(denied.calls, ['release 1', 'release 2', 'forget 180'])
  assert.equal(denied.out, 'second\nfirst\nvalue err denied\n')
  const both = driveDials(module, [...first, ...second], 180, { rounds })
  assert.deepEqual(both.calls, ['release 1', 'close 180', 'release 2', 'close 181'])
  assert.equal(both.out, 'first\nsecond\nvalue ok (7, 7)\n')
}

function innerPairRun(module) {
  for (const [prefix, calls] of [
    [[], ['release 2', 'cancel 1']],
    [[11], ['release 1', 'release 2', 'forget 80']],
    [[11, 80], ['release 1', 'release 2', 'forget 180']],
    [[11, 80, 180], ['release 1', 'close 180', 'release 2']],
  ]) {
    const empty = driveDials(module, [...prefix, 12], 180, { count: [2, 0] })
    assert.deepEqual(empty.calls, calls)
    assert.equal(empty.out, 'value (err unknown, 3)\n')
  }
  const refused = driveDials(module, [12, 81, 11, 80, 180], -111)
  assert.deepEqual(refused.calls, ['release 2', 'release 1', 'forget 181'])
  assert.equal(refused.out, 'value (err refused, 3)\n')
}

function drainingFailureRun(module) {
  const inner = 'exit\ninner\nvalue 9', outer = 'exit\nouter\nvalue 8'
  for (const [event, wake, expected] of [
    [29n, 49n, 'after\nexit\nvalue 0'],
    [30n, 50n, inner], [39n, 59n, inner],
    [40n, 60n, outer], [45n, 65n, outer], [10n, 60n, outer],
    // At 50 the inner timeout wins before the refusal can be consumed.
    [50n, 70n, outer], [60n, 80n, outer],
  ]) {
    const events = [12, 81, 11, 80, [50n, event, 2, 180],
      { until: event + 20n, wake, idle: true }]
    const answer = driveDials(module, events, -111)
    const cancel = event < 50n ? [] : ['forget 180']
    assert.deepEqual(answer.calls, ['release 2', 'release 1', ...cancel, 'forget 181'])
    assert.equal(answer.out, 'start\ndone\n' + expected + '\n')
  }
}

function drainingLimitRun(module) {
  for (const wake of [70n, 79n, 80n, 90n]) {
    const events = [[50n, 5n, 1, 11], [50n, 10n, 1, 80], [50n, 50n, 1],
      { until: 70n, wake, idle: true }]
    const answer = driveDials(module, events, 180, { lookups: 1 })
    assert.deepEqual(answer.calls, ['release 1', 'forget 180'])
    const result = wake < 80n ? 'inner\nvalue ok 9' : 'outer\nvalue ok 8'
    assert.equal(answer.out, 'done\n' + result + '\n')
  }
}

function leadingLimitRun(module) {
  for (const [event, expected] of [
    [29n, 'after\ndrop\nvalue 0'], [30n, 'drop\nvalue 9'],
    [45n, 'drop\nvalue 9'], [50n, 'value 9'],
  ]) {
    const events = [12, 81, 11, 80, [50n, event, 2, 180],
      { until: event + 20n, wake: event + 20n, idle: true }]
    const answer = driveDials(module, events, -111)
    const cancel = event < 50n ? [] : ['forget 180']
    assert.deepEqual(answer.calls, ['release 2', 'release 1', ...cancel, 'forget 181'])
    assert.equal(answer.out, 'start\ndone\n' + expected + '\n')
  }
}

function leadingLogRun(module) {
  const expired = 'tick\nstart\ndone\nwon\ndrop\nexit\nvalue 9'
  for (const [event, wake, expected] of [
    [10n, 30n, 'start\ndone\ntick\nafter\ndrop\nexit\nvalue 0'],
    [29n, 49n, 'tick\nstart\ndone\nafter\ndrop\nexit\nvalue 0'],
    [30n, 50n, expired], [45n, 65n, expired], [26n, 60n, expired],
    [50n, 70n, 'tick\nwon\nstart\ndone\nexit\nvalue 9'],
  ]) {
    const events = [12, 81, 11, 80]
    const due = event < 25n ? 25n : 50n
    if (event >= 25n) events.push([25n, 25n, 2])
    events.push([due, event, 2, 180], { until: event + 20n, wake, idle: true })
    // A zero deadline polls the newly ready sibling without sleeping.
    if (event < due && wake >= due) events.push([0n, wake, 2])
    const answer = driveDials(module, events, -111)
    const cancel = event < 50n ? [] : ['forget 180']
    assert.deepEqual(answer.calls, ['release 2', 'release 1', ...cancel, 'forget 181'])
    assert.equal(answer.out, expected + '\n')
  }
}

function leadingWinnerRun(module) {
  const expired = 'start\ndone\nwon\nexit\nvalue "late"'
  for (const [event, wake, expected] of [
    [29n, 49n, 'start\ndone\nafter\nexit\nvalue "winwin"'],
    [30n, 50n, expired], [45n, 65n, expired], [10n, 60n, expired],
    [50n, 70n, 'won\nstart\ndone\nexit\nvalue "late"'],
  ]) {
    const events = [12, 81, 11, 80, [50n, event, 2, 180],
      { until: event + 20n, wake, idle: true }]
    if (event < 50n && wake >= 50n) events.push([0n, wake, 2])
    const answer = driveDials(module, events, 180)
    const first = event < 50n ? 'close 180' : 'forget 180'
    assert.deepEqual(answer.calls, ['release 2', 'release 1', first, 'forget 181'])
    assert.equal(answer.out, expected + '\n')
  }
  // The second dial can start its defer before the first one connects.
  // Only an inner winner makes that defer mandatory before the next poll.
  const ready = [12, 81, 11, 80, [50n, 40n, 2, 181]]
  const end = { until: 60n, wake: 60n, idle: true }
  const won = driveDials(module, [...ready, [50n, 45n, 2, 180], end, [0n, 60n, 2]], 180)
  const pending = driveDials(module, [...ready, [50n, 50n, 2], end], 180)
  const closed = ['release 2', 'release 1', 'close 181']
  assert.deepEqual(won.calls, [...closed, 'close 180'])
  assert.deepEqual(pending.calls, [...closed, 'forget 180'])
  assert.equal(won.out, expired + '\n')
  assert.equal(pending.out, 'start\nwon\ndone\nexit\nvalue "late"\n')
}

function joinedWinnerRun(module) {
  const calls = ['release 2', 'release 1', 'close 181']
  const end = (until, wake = until) => ({ until, wake, idle: true })
  const check = (events, last, log) => {
    const answer = driveDials(module, [12, 81, 11, 80, ...events], 180)
    assert.deepEqual(answer.calls, [...calls, last])
    assert.equal(answer.out, 'start\n' + log + '\ncaught\nvalue err 9\n')
  }
  // Both streams closed. The first dial wins while the second is in its defer.
  const early = [[50n, 10n, 2, 181], [30n, 20n, 2, 180]]
  check([...early, end(30n), [50n, 50n]], 'close 180',
    'done\ndrop 2\nafter\ndrop 1\nexit\nfailed')
  for (const wake of [50n, 65n]) {
    check([...early, end(30n, wake), [0n, wake]], 'close 180',
      'done\ndrop 2\nfailed\ndrop 1\nexit')
  }
  // At expiry the first retry is ready but its callback cannot start.
  check([[50n, 40n, 2, 181], [50n, 50n, 2, 180], end(60n)], 'forget 180',
    'failed\ndone\ndrop 2\nexit')
}

function childDialsRun(module) {
  runPair(module, value => `some ${value}`)
}

function matchedDialsRun(module) {
  const closed = ['release 2', 'release 1', 'close 181']
  const retries = [12, 11, 81, 80, 181, 180]
  sprintRun(module, [...retries], 180, '(7, 7)', [...closed, 'close 180'])
  sprintRun(module, [...retries], -111, '(0, 7)', closed)
  const empty = driveDials(module, [11, 80, 180, 12], 180, { count: [2, 0] })
  assert.deepEqual(empty.calls, ['release 1', 'close 180', 'release 2'])
  assert.equal(empty.out, 'value (7, 1)\n')
}

function branchDialsRun(module) {
  const skipped = driveDials(module, [], 180, { lookups: 0 })
  assert.deepEqual(skipped, { out: 'value (ok 1, ok 2)\n', calls: [] })
  const forever = (1n << 63n) - 1n
  const retry = [11, 80, 180].map(peer => [forever, 1n, 1, peer])
  const one = driveDials(module, retry, 180, { start: 1n, lookups: 1 })
  assert.equal(one.out, 'value (ok 7, ok 2)\n')
  assert.deepEqual(one.calls, ['release 1', 'close 180'])
  const both = driveDials(module, [12, 11, 81, 80, 181, 180], -111, { start: 2n })
  assert.equal(both.out, 'value (err refused, ok 7)\n')
  assert.deepEqual(both.calls, ['release 2', 'release 1', 'close 181'])
}

function checkedDialsRun(module) {
  const closed = ['release 1', 'release 2', 'close 181']
  const retry = [11, 80, 180, 12, 81, 181]
  sprintRun(module, [...retry, [7n, 7n, 2]], 180, '(ok 7, ok 7)',
    ['release 1', 'close 180', 'release 2', 'close 181'])
  sprintRun(module, [...retry], -111, '(err refused, ok 7)', closed)
  const empty = driveDials(module, [12, 11, 80, 180, [7n, 7n, 2]], 180,
    { count: [2, 0] })
  assert.deepEqual(empty.calls, ['release 2', 'release 1', 'close 180'])
  assert.equal(empty.out, 'value (ok 7, err unknown)\n')
}

function labelDeadlineRun(module) {
  dialDeadlineRun(module, '"inner"', '"outer"')
}

function dialDeadlineRun(module, inner = '9', outer = '8') {
  const retry = ['release lookup', 'forget 42']
  timeoutRun(module, [10, 41, 42], ['release lookup'], 99n, 'value err refused\n')
  timeoutRun(module, [10, 41, 42], retry, 100n, 'value ok ' + inner + '\n')
  timeoutRun(module, [10, 41, 42], retry, 199n, 'value ok ' + inner + '\n')
  timeoutRun(module, [10, 41, 42], retry, 200n, 'value ok ' + outer + '\n')
}

function interpolatedDialsRun(module) {
  const retry = [12, 11, 81, 80, 181, 180]
  const closed = ['release 2', 'release 1', 'close 181']
  sprintRun(module, [...retry], 180, '("17/7", ok "28/7")', [...closed, 'close 180'])
  sprintRun(module, [...retry], -111, '("17/0", ok "28/7")', closed)
  const empty = driveDials(module, [11, 80, 12, 180], 180, { count: [2, 0] })
  assert.deepEqual(empty.calls, ['release 1', 'release 2', 'close 180'])
  assert.equal(empty.out, 'value ("17/7", err unknown)\n')
}

function dialInputsRun(module) {
  const retry = [12, 11, 81, 80, 181, 180]
  const closed = ['release 2', 'release 1', 'close 181']
  sprintRun(module, [...retry], 180, '((1, 7), some 7)', [...closed, 'close 180'])
  sprintRun(module, [...retry], -111, '((1, 0), some 7)', closed)
}

function attemptDialsRun(module) {
  runPair(module, (_, connected) => connected ? 'ok (7, 7)' : 'err 9')
}

function tryDialsRun(module) {
  runWinner(module, '(2, ok (some 7))')
}

function deferredDialsRun(module) {
  const done = n => `inner ${n}\ndrop ${n}\nouter ${n}\n`
  function check(events, last, winner, expected) {
    const { out, calls } = driveDials(module, [[5n, 5n, 2], ...events], last)
    assert.deepEqual(calls, expected)
    const result = last > 0 ? 'ok 7' : 'err refused'
    assert.equal(out, done(winner) + done(3 - winner) + `value (2, ${result})\n`)
  }
  check([11, 80, 180], 180, 1, ['release 1', 'close 180', 'cancel 2'])
  check([12, 11, 81, 80, 181], 180, 2,
    ['release 2', 'release 1', 'close 181', 'forget 180'])
  check([11, 12, 80, 81, 180], -111, 1,
    ['release 1', 'release 2', 'forget 181'])
  // The first child can finish before the second has entered its body.
  const early = driveDials(module, [[5n, 5n, 1]], 180,
    { immediate: true, count: 0, lookups: 1 })
  assert.deepEqual(early.calls, ['release 1'])
  assert.equal(early.out, done(1) + 'value (2, err unknown)\n')
}

function deferredLimitRun(module) {
  timeoutRun(module, [0], ['cancel lookup'], 100n, 'done\nvalue ok 9\n')
  const retry = ['release lookup', 'forget 42']
  timeoutRun(module, [10, 41, 42], retry, 100n, 'done\nvalue ok 9\n')
  timeoutRun(module, [10, 41, 42], retry, 200n, 'done\nvalue ok 8\n')
  timeoutRun(module, [10, 41, 42], ['release lookup'], 99n,
    'done\nvalue err refused\n')
}

function drainingDialsRun(module) {
  const clock = (until, wake = until) => ({ until, wake })
  function check(events, expected, result) {
    const { out, calls } = driveDials(module, [[5n, 5n, 2], ...events], 180)
    assert.deepEqual(calls, expected)
    const log = 'closing\nagain\nclosed\npublished\n'
    assert.equal(out, log + `value (2, ok ${result})\n`)
  }
  const left = [11, 80, 180]
  const closed = ['release 1', 'close 180']
  const both = [...closed, 'release 2', 'close 181']
  // The first lookup loses. Both timers start under cancellation.
  check([12, 81, 181, clock(25n), clock(28n)],
    ['release 2', 'close 181', 'cancel 1'], 8)
  // The first child already started closing. Keep its absolute deadline,
  // even if the host wakes early. Never repeat the prefix of the defer.
  check([...left, [25n, 9n, 2, 12], 81, 181, clock(25n, 17n), clock(25n),
    clock(28n)], both, 8)
  check([...left, [25n, 25n], [28n, 26n, 2, 12], 81, 181, clock(28n)], both, 8)
  check([...left, [25n, 25n], [28n, 28n]], [...closed, 'cancel 2'], 7)
}

function caughtCleanupRun(module) {
  const clock = until => ({ until, wake: until })
  function check(events, expected, resumed = false) {
    const { out, calls } = driveDials(module, [[5n, 5n, 2], ...events], 180)
    assert.deepEqual(calls, expected)
    const log = 'closing\nagain\nclosed\nlocal\ninner\n' + (resumed ? 'resumed\n' : '')
    assert.equal(out, log + 'drop\nouter\npublished\n' +
      `value (2, ok ${resumed ? 9 : 8})\n`)
  }
  const left = [11, 80, 180]
  const closed = ['release 1', 'close 180']
  const both = [...closed, 'release 2', 'close 181']
  check([...left, [25n, 25n], [28n, 28n]], [...closed, 'cancel 2'], true)
  check([12, 81, 181, clock(25n), clock(28n)],
    ['release 2', 'close 181', 'cancel 1'])
  check([...left, [25n, 9n, 2, 12], 81, 181, clock(25n), clock(28n)], both)
  check([...left, [25n, 25n], [28n, 26n, 2, 12], 81, 181, clock(28n)], both)
}

function caughtLimitRun(module) {
  const retry = ['release lookup', 'forget 42']
  timeoutRun(module, [10, 41, 42], ['release lookup'], 99n, 'done\nvalue err 5\n')
  timeoutRun(module, [10, 41, 42], retry, 100n, 'done\nvalue err 9\n')
  timeoutRun(module, [10, 41, 42], retry, 200n, 'done\nvalue err 8\n')
}

function drainingPairRun(module) {
  const clock = until => ({ until, wake: until, idle: true })
  function check(events, result) {
    const { out, calls } = driveDials(module, events, 180)
    const order = result === 8 ? [2, 1] : [1, 2]
    assert.deepEqual(calls, order.flatMap(i => [`release ${i}`, `close ${179 + i}`]))
    const log = ['start', 'done'].flatMap(s => order.map(i => s + ' ' + i))
    assert.equal(out, [...log, 'value ok ' + result, ''].join('\n'))
  }
  const early = [11, 80, 180]
  // Simultaneously ready children commit in argument order.
  check([...early, 12, 81, 181, [20n, 20n]], 7)
  check([...early, [20n, 5n, 2, 12], 81, 181, [20n, 20n], clock(25n)], 7)
  // The winner can also be the second child. Its sibling keeps its stop.
  check([12, 81, 181, [20n, 5n, 2, 11], 80, 180, [20n, 20n], clock(25n)], 8)
  // The deadline wins. Resume both registered timers on the same path.
  check([[50n, 39n, 2, 11], 80, 180, [50n, 43n, 2, 12], 81, 181,
    [50n, 50n], clock(59n), clock(63n)], 9)

  // Stop both dials before blocking on either cleanup. A reply delivered
  // at the deadline must be discharged without starting another attempt.
  function expire(events, stop, expected) {
    const { out, calls } = driveDials(module, [...events, clock(stop),
      clock(stop + 20n)], 180)
    assert.deepEqual(calls, expected)
    assert.equal(out, 'start 1\ndone 1\nstart 2\ndone 2\nvalue ok 9\n')
  }
  expire([[50n, 50n]], 70n, ['cancel 1', 'cancel 2'])
  const closing = [[50n, 39n, 2, 11], 80, 180]
  const closed = ['release 1', 'close 180']
  expire([...closing, [50n, 50n]], 59n, [...closed, 'cancel 2'])
  expire([...closing, [50n, 50n, 2, 12]], 59n, [...closed, 'discard 2'])
  expire([...closing, [50n, 45n, 2, 12], 81, [50n, 50n]], 59n,
    [...closed, 'release 2', 'forget 181'])
}

function drainingJoinRun(module) {
  const clock = { until: 35n, wake: 35n, idle: true }
  const closed = ['release 1', 'close 180', 'release 2']
  function check(events, expected, result) {
    const { out, calls } = driveDials(module, events, 180)
    assert.deepEqual(calls, expected)
    assert.equal(out, 'start\ndone\nvalue ' + result + '\n')
  }
  check([[5n, 5n, 0], 11, 80, 180, 12, 81, 181, [25n, 25n]],
    [...closed, 'close 181'], 'ok (3, ok 7, ok 7)')
  check([[5n, 5n, 0], [25n, 25n], 11, 80, 180, 12, 81, [30n, 30n]],
    [...closed, 'forget 181'], 'err 9')
  // A late wake puts the defer beyond the parent's original deadline.
  check([[5n, 15n, 0], [30n, 30n], clock], ['cancel 1', 'cancel 2'], 'err 9')
  check([[5n, 15n, 0], 11, 80, 180, 12, 81, [30n, 30n], clock],
    [...closed, 'forget 181'], 'err 9')
}

function turnDialsRun(module) {
  function check(events, expected, winner) {
    const { out, calls } = driveDials(module, [[5n, 5n, 2], ...events], 180)
    assert.deepEqual(calls, expected)
    const log = 'closing\nagain\nclosed\npublished\n'
    assert.equal(out, log + `value (2, ok ${winner})\n`)
  }
  // The first child yields to the second one's retry. A zero deadline
  // polls the sockets once without blocking the next turn.
  const retry = [11, 12, 80, 81, 180]
  const closed = ['release 1', 'release 2', 'close 180']
  check([...retry, [0n, 5n, 2, 181]], [...closed, 'close 181'], 8)
  // A tie on the second turn goes to the first child in source order.
  check([...retry, [0n, 5n], [0n, 5n, 2, 181]], [...closed, 'forget 181'], 7)
  // When the other dial wins first, cleanup needs no more polls.
  check([12, 81, 181], ['release 2', 'close 181', 'cancel 1'], 8)
}

function turnJoinRun(module) {
  function check(events, expected, log, result = 'err 9') {
    const { out, calls } = driveDials(module, [[5n, 5n, 0], ...events], 180)
    assert.deepEqual(calls, expected)
    assert.equal(out, 'start\n' + log + 'stop\nvalue ' + result + '\n')
  }
  const both = [[0n, 6n, 2, 11], [0n, 7n, 2, 12]]
  const released = ['release 1', 'release 2']
  check([...both, 81, 181, [0n, 9n, 2, 80], 180, [0n, 10n]],
    [...released, 'close 181', 'close 180'],
    'next\ndone\n', 'ok (3, ok 7, ok 7)')
  // Expire while the first callback is yielding with its stream on loan.
  check([...both, 80, 180, [0n, 30n, 2, 81]],
    [...released, 'close 180', 'forget 81'], 'next\ndone\n')
  check([[0n, 30n]], ['cancel 1', 'cancel 2'], '')
  check([[0n, 6n, 2, 11], [0n, 30n, 2, 12]],
    ['release 1', 'forget 80', 'discard 2'], 'next\n')
}

function turnLimitRun(module) {
  for (const [event, expected] of [
    [0, ['cancel 1', 'cancel 2']],
    [11, ['release 1', 'forget 80', 'cancel 2']],
    [12, ['release 2', 'cancel 1', 'forget 81']],
  ]) {
    const { out, calls } = driveDials(module, [[0n, 0n, 2, event]], 180)
    assert.deepEqual(calls, expected)
    assert.equal(out, 'value err 9\n')
  }
  const early = driveDials(module, [], 180, { immediate: true, count: 0 })
  assert.deepEqual(early.calls, ['release 1', 'release 2'])
  assert.equal(early.out, 'value ok (err unknown, err unknown)\n')
}

function operandDialsRun(module) {
  runWinner(module, '(2, ok 34)', [[3n, 3n, 0]])
}

function guardedDialsRun(module) {
  const late = [[1n, 3n, 0], [5n, 5n, 0]]
  const skipped = driveDials(module, late, 180, { lookups: 0 })
  assert.deepEqual(skipped.calls, [])
  assert.equal(skipped.out, 'value (2, ok false)\n')
  const early = [[1n, 1n, 0], [5n, 5n, 2]]
  sprintRun(module, [...early, 11, 80, 180], 180, '(2, ok true)',
    ['release 1', 'close 180', 'cancel 2'])
  sprintRun(module, [...early, 12, 81, 181, [12n, 12n, 2]], 180, '(2, ok true)',
    ['release 2', 'close 181', 'cancel 1'])
  sprintRun(module, [...early, 11, 80, 180], -111, '(2, err refused)',
    ['release 1', 'cancel 2'])
}

function runWinner(module, success, before = []) {
  const start = [...before, [5n, 5n, 2]]
  const retry = [...start, 11, 12, 80, 81, 180]
  sprintRun(module, [...retry, [12n, 12n, 2]], 180, success,
    ['release 1', 'release 2', 'close 180', 'forget 181'])
  sprintRun(module, [...start, 12, 11, 81, 80, 181, [12n, 12n, 2]], 180, success,
    ['release 2', 'release 1', 'close 181', 'forget 180'])
  sprintRun(module, [...retry], -111, '(2, err refused)',
    ['release 1', 'release 2', 'forget 181'])
  sprintRun(module, [...start, 11, 80, 180], -111, '(2, err refused)',
    ['release 1', 'cancel 2'])
}

function pipedDialsRun(module) {
  runPair(module, value => `(4, ${value})`, { after: [[12n, 12n, 2]] })
}

function nestedDialsRun(module) {
  runPair(module, value => `(1, some ${value})`, { before: [[1n, 1n, 2]] })
}

function nestedLimitRun(module) {
  runPair(module, value => `ok ${value}`)
  const start = [5n, 5n, 2]
  const stop = [30n, 30n, 2]
  const retry = [start, 11, 12, 80, 180, 81]
  const cancelled = ['release 1', 'release 2', 'close 180', 'forget 181']
  sprintRun(module, [start, stop], 180, '(2, err 9)', ['cancel 1', 'cancel 2'])
  sprintRun(module, [...retry, stop], 180, '(2, err 9)', cancelled)
  // No retry or callback may start on a wake at or past the deadline.
  for (const now of [30n, 31n]) {
    sprintRun(module, [...retry, [30n, now, 2, 181]], 180, '(2, err 9)', cancelled)
    sprintRun(module, [start, [30n, now, 2, 12]], 180, '(2, err 9)',
      ['cancel 1', 'discard 2'])
  }
}

function cachedLimitRun(module) {
  const retry = [11, 12, 80, 180, 81]
  const closed = ['release 1', 'release 2', 'close 180']
  sprintRun(module, [...retry, [30n, 29n, 2, 181]], 180,
    '(true, some "fresh")', [...closed, 'close 181'])
  sprintRun(module, [...retry, [30n, 30n, 2, 181]], 180,
    '(false, some "cached")', [...closed, 'forget 181'])
}

function runPair(module, wrap, { before = [], after = [] } = {}) {
  const closed = ['release 2', 'release 1', 'close 181']
  for (const [last, value] of [[180, 'ok 7'], [-111, 'err refused']]) {
    const events = [...before, [5n, 5n, 2], 12, 11, 81, 80, 181, 180, ...after]
    const pair = `(${value}, ok 7)`
    const connected = last > 0
    sprintRun(module, events, last, `(2, ${wrap(pair, connected)})`,
      connected ? [...closed, 'close 180'] : closed)
  }
}

function childLimitRun(module) {
  const start = [5n, 5n, 0]
  const retry = [start, 11, 12, 80, 180, 81]
  const closed = ['release 1', 'release 2', 'close 180']
  sprintRun(module, [...retry, 181], 180, 'ok (ok 7, ok 7)', [...closed, 'close 181'])
  sprintRun(module, [start, [30n, 30n, 2, 12]], 180, 'err 9', ['cancel 1', 'discard 2'])
  sprintRun(module, [...retry, [30n, 30n, 2, 181]], 180, 'err 9',
    [...closed, 'forget 181'])
}
