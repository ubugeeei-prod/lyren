import assert from 'node:assert/strict'
import { test } from 'node:test'

export const tupleCommands = [
  'resumed', 'indirect', 'packed_group', 'nested_capture', 'owned_group',
  'wrapped_group', 'logged_group', 'dependent_group', 'computed_group',
  'sequenced_group', 'wrapped_owners', 'borrowed_group', 'kept_owner',
  'repeated_label', 'fresh_group', 'local_group', 'interpolated_group', 'tuple_await',
  'argument_await', 'block_await', 'hole_await', 'child_timer',
  'ready_timer', 'ready_winner', 'losing_captures', 'failed_race', 'failed_join',
  'inner_failure',
]

export function tupleTimers(timers) {
  test('an inner failure drains only the inner group', () => {
    assert.deepEqual(timers(t => t, 'inner_failure'), {
      waits: [3n, 4n], out: 'drain\nvalue (err 2, 3)\n',
    })
  })

  test('a failed join drops held results before raising the selected error', () => {
    for (const [wake, result] of [
      [t => t, 'ok (err "early")'],
      [() => 3n, 'err oom'],
      [() => 10n, 'ok (ok (err 5000000000))'],
    ]) {
      assert.deepEqual(timers(wake, 'failed_join'), {
        waits: [2n], out: 'drop\nafter\nvalue ' + result + '\n',
      })
    }
  })

  test('text holes start saved races in order beside a shorter timer', () => {
    assert.deepEqual(timers(t => t, 'hole_await'), {
      waits: [3n, 2n, 4n], out: 'value ("5/4", 3)\n',
    })
    assert.deepEqual(timers(() => 30n, 'hole_await'), {
      waits: [3n, 4n], out: 'value ("5/9", 3)\n',
    })
  })

  test('a child wrapping a race yields before delivering its option', () => {
    for (const [wake, waits] of [[t => t, [3n, 2n]], [() => 30n, [3n]]]) {
      assert.deepEqual(timers(wake, 'child_timer'), {
        waits, out: 'value (some 5, 3)\n',
      })
    }
  })

  test('a block inside some drops its owner before the deferred cleanup', () => {
    for (const [wake, winner] of [[t => t, 3], [() => 30n, 5]]) {
      assert.deepEqual(timers(wake, 'block_await'), {
        waits: [3n, 3n],
        out: 'drop\ncleanup\n'.repeat(3) + 'out\n' +
          `value (err 1, err 2, ok (some ${winner}))\n`,
      })
    }
  })

  for (const [site, name] of [
    ['a tuple field', 'tuple_await'], ['an argument', 'argument_await'],
  ]) {
    test(site + ' starts the race only after its prefix succeeds', () => {
      for (const [wake, winner] of [[t => t, 3], [() => 30n, 5]]) {
        assert.deepEqual(timers(wake, name), {
          waits: [3n, 3n],
          out: 'closed 1\n' + 'closed 2\nclosed 1\n'.repeat(2) +
            `value (err 1, err 2, ok ${winner})\n`,
        })
      }
    })
  }

  test('a child yields to the shorter timer before and after a captured await', () => {
    for (const name of ['indirect', 'nested_capture'])
      assert.deepEqual(timers(t => t, name), { out: 'value 3\n', waits: [3n] })
    assert.deepEqual(timers(t => t, 'packed_group'),
      { out: 'value 3\n', waits: [1n, 2n, 7n, 4n, 3n] })
    assert.deepEqual(timers(t => t, 'resumed'),
      { out: 'value (3, (4, 2))\n', waits: [2n, 1n, 1n, 1n, 3n] })
  })

  test('a tuple helper evaluates its inputs in order and keeps the join cold', () => {
    assert.deepEqual(timers(t => t, 'wrapped_group'),
      { out: 'value (7, 1, 2, 3)\n', waits: [1n, 2n, 3n] })
    assert.deepEqual(timers(t => t, 'logged_group'), {
      out: 'argument\nenter\nreturn\ncaller\nvalue (2, 3)\n',
      waits: [2n, 4n, 3n],
    })
  })

  test('a helper can read and return a fresh delay on each call', () => {
    for (const [wake, winner] of [[t => t, 3], [() => 30n, 5]]) {
      const { out, waits } = timers(wake, 'dependent_group')
      assert.deepEqual(waits, [2n, 2n, 4n, 4n, 3n])
      assert.equal(out, `value (2, 4, ${winner})\n`)
    }
  })

  test('computing delays reads each saved input without repeating its wait', () => {
    for (const [wake, winner] of [[t => t, 3], [() => 30n, 5]]) {
      assert.deepEqual(timers(wake, 'computed_group'), {
        out: `value (5, 2, ${winner})\n`,
        waits: [2n, 5n, 3n, 4n, 2n, 16n, 3n],
      })
    }
  })

  test('a delay block keeps waits in order and shadows only its own input', () => {
    const waits = [2n, 3n, 1n, 4n, 5n, 2n, 8n, 3n, 4n, 5n, 3n]
    for (const [wake, winner] of [[t => t, 3], [() => 30n, 5]]) {
      assert.deepEqual(timers(wake, 'sequenced_group', 0n, undefined, waits.length), {
        out: `value (2, 3, 4, ${winner})\n`,
        waits,
      })
    }
  })

  test('a tuple helper lends a message in one field and moves it in the next', () => {
    for (const [wake, winner] of [[t => t, 3], [() => 30n, 5]]) {
      assert.deepEqual(timers(wake, 'borrowed_group'), {
        out: 'start join\n'.repeat(3) + `value ("start join", ${winner})\n`,
        waits: [3n],
      })
    }
  })

  test('a tuple helper copies a text view and unit after one call each', () => {
    for (const [wake, winner] of [[t => t, 3], [() => 30n, 5]]) {
      assert.deepEqual(timers(wake, 'repeated_label'), {
        out: `input\nbefore note\nafter note\nvalue ${winner}\n`,
        waits: [2n, 3n],
      })
    }
  })

  test('a tuple helper builds a fresh string before the race', () => {
    for (const [wake, winner] of [[t => t, 3], [() => 30n, 5]]) {
      assert.deepEqual(timers(wake, 'fresh_group'), {
        out: 'made\nmade\nreturned\nnote 1\n' +
          `value (err 1, err 2, ok ${winner})\n`,
        waits: [3n],
      })
    }
  })

  test('a tuple helper evaluates text holes from left to right before the race', () => {
    for (const [wake, winner] of [[t => t, 3], [() => 30n, 5]]) {
      assert.deepEqual(timers(wake, 'interpolated_group'), {
        out: `value ${winner}\n`,
        waits: [2n, 3n, 4n, 3n],
      })
    }
  })

  test('a tuple helper moves a string twice and releases the other', () => {
    const { out, waits } = timers(t => t, 'local_group', 0n, 0n, 7001)
    assert.equal(out, 'value 1\n')
    assert.equal(waits.length, 7001)
    assert.ok(waits.every(delay => delay === 1n))
  })

  test('a tuple helper drops only the owners it leaves behind', () => {
    const all = 'closed 3\nclosed 2\nclosed 1\n'
    // The third run fails after token 2 has moved to the result.
    const partial = 'inside\nclosed 2\nclosed 3\nclosed 1\n'
    const kept = 'inside\nclosed 3\nclosed 1\nback\nclosed 2\n'
    for (const [wake, winner] of [[t => t, 3], [() => 30n, 5]]) {
      assert.deepEqual(timers(wake, 'kept_owner'), {
        out: all + 'inside\n' + all + partial + kept.repeat(2) +
          `value (err 1, err 2, err 3, err 4, ok ${winner})\n`,
        waits: [3n],
      })
    }
  })

  test('owners follow a cold task through construction, moves and unpacking', () => {
    const closed = (...ids) => ids.map(id => `closed ${id}\n`).join('')
    // Fail in the last input, inside the helper, after return, then finish.
    assert.deepEqual(timers(t => t, 'wrapped_owners'), {
      waits: [3n],
      out: closed(2, 1) + 'enter\n' + closed(2, 1) + closed(1, 2) + closed(2, 1) +
        'value (err 1, err 3, err 2, ok 3)\n',
    })
    // The unnamed field stays behind when the first token moves to its name.
    const unpacked = (...rest) => 'held 7\n' + closed(...rest, 1, 2, 4, 3, 6)
    const before = closed(2, 1, 6) + closed(3, 2, 1, 6) + closed(4, 2, 1, 3, 6)
    for (const [wake, winner] of [[t => t, 3], [() => 30n, 5]]) {
      const { waits, out } = timers(wake, 'owned_group')
      assert.deepEqual(waits, [1n, 1n, 2n, 1n, 2n, 1n, 2n, 3n])
      assert.equal(out, before + unpacked() + unpacked(5) +
        `value (err 1, err 2, err 3, err 4, ok ${winner})\n`)
    }
  })
}
