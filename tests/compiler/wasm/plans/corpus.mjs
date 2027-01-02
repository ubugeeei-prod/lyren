// Replay the cases of a shard whose environment has its adapter in this directory. The
// reader of the corpus gives the text of each case and compares the answer.
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { chmodSync, readFileSync, realpathSync } from 'node:fs'
import { dirname } from 'node:path'
import { test } from 'node:test'

// The reader is a unit for the first compiler, which takes its wide form.
function caseReader(dir, lyr, shard) {
  const script = `set -euo pipefail
d=$1 tools=$2
join_reader() {
  bash .x/join.sh \\
    lyren/syntax/{memory.lyr,lexer.files,output.lyr,characters.lyr,text.lyr} \\
    tests/compiler/syntax/checks.lyr \\
    lyren/.x/runner/{summary,ir,claims,cases,adapters}.lyr \\
    lyren/.x/runner/{lists,environments,runs,aliases,previews,pairs}.lyr
}
if [[ $3 == darwin ]]; then
  join_reader | "$tools/c0_wide" | "$tools/darwin_arm64" > "$d/cases.o"
  cc "$d/cases.o" -o "$d/cases"
else
  c=lyren/bootstrap/c0/core
  bash .x/first_stage.sh "$d"
  bash .x/join.sh "$c"/{layout_wide,lexer,modules,image,signatures,expressions}.lyr \\
    "$c"/{variants,emit,clauses,b0_entry}.lyr | "$d/c0" | "$d/filter" > "$d/c0_wide"
  chmod 700 "$d/c0_wide"
  join_reader | "$d/c0_wide" | "$d/filter" > "$d/cases"
fi`
  const tools = dirname(realpathSync(lyr))
  execFileSync('bash', ['-c', script, 'reader', dir, tools, process.platform])
  chmodSync(dir + '/cases', 0o700)
  const text = readFileSync(shard)
  return request => {
    const input = Buffer.concat([Buffer.from(request), text])
    const { status, stdout } = spawnSync(dir + '/cases', { input })
    return { status, text: stdout.toString() }
  }
}

const supported = (process.platform === 'linux' && process.arch === 'x64') ||
  (process.platform === 'darwin' && process.arch === 'arm64')
const skip = supported ? false : 'the case reader needs Linux x86-64 or Apple silicon'

// adapter starts the hosts and gives the function from the text of a case to its reply.
export function replay(name, { dir, lyr, environment, shard }, adapter) {
  test(name, { skip }, async t => {
    const ask = caseReader(dir, lyr, shard)
    const answer = await adapter()
    for (let number = 0; ; number++) {
      const given = ask('A' + number + '\n')
      assert.equal(given.status, 0, given.text)
      if (!given.text) {
        assert.ok(number > 0, 'the reader returned no case of ' + environment)
        break
      }
      const [named] = given.text.split('\n', 1)
      assert.equal(named, environment)
      const reply = await answer(given.text.slice(named.length + 1))
      const paired = ask(`B${number}\n${Buffer.byteLength(reply)}\n${reply}`)
      await t.test(paired.text.trimEnd(), () => {
        assert.equal(paired.status, 0, reply)
        assert.match(paired.text, reply.startsWith('unsupported@')
          ? /, check pending\n$/ : /, check pass\n$/, reply)
      })
    }
  })
}
