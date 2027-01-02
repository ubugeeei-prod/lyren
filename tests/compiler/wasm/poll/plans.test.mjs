// Replay the cases of web_host in lyren/.x/tests/abi/web on the hosts that lyr writes.
// The reader of the corpus gives each plan and compares the answer.
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import {
  chmodSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync,
} from 'node:fs'
import { after, test } from 'node:test'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { answer } from '../plans/adapter.mjs'
import { coreProfile, sliceProfile } from '../plans/core.mjs'
import { jspiProfile } from '../plans/jspi.mjs'
import { pollProfile } from '../plans/poll.mjs'
import { worldProfile } from '../plans/world.mjs'

const dir = mkdtempSync('.work/test-plans-')
after(() => rmSync(dir, { recursive: true, force: true }))
writeFileSync(dir + '/package.json', '{"type":"module"}\n')
const lyr = resolve(process.env.LYREN || readFileSync('.work/boot-path', 'utf8').trim())
const tools = dirname(realpathSync(lyr))
const shard = 'lyren/.x/tests/abi/web/hosts.lyr'
const plans = 'tests/compiler/wasm/plans/'

async function host(name, source, ...flags) {
  const stem = dir + '/' + name
  const wasm = stem + '.wasm'
  execFileSync(lyr,
    ['build', '--dialect', 'full', ...flags, '--js', source, '--out', wasm])
  // Expose the private range calculation only in this test copy.
  if (name === 'core') {
    const path = stem + '.js'
    writeFileSync(path, readFileSync(path, 'utf8') + '\nexport { sliceEnd }\n')
  }
  return { ...await import(pathToFileURL(stem + '.js')), wasm: readFileSync(wasm) }
}

// The reader of the corpus is a unit for the first compiler, which takes its wide form.
function caseReader() {
  const script = `set -euo pipefail
d=$1 tools=$2
join_reader() {
  bash .x/join.sh \\
    lyren/syntax/{memory.lyr,lexer.files,output.lyr,characters.lyr,text.lyr} \\
    tests/compiler/syntax/checks.lyr \\
    lyren/.x/runner/{summary,ir,claims,cases,adapters}.lyr \\
    lyren/.x/runner/{lists,runs,aliases,previews,pairs}.lyr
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
  execFileSync('bash', ['-c', script, 'reader', dir, tools, process.platform])
  chmodSync(dir + '/cases', 0o700)
  const text = readFileSync(shard)
  return request => {
    const input = Buffer.concat([Buffer.from(request), text])
    const { status, stdout } = spawnSync(dir + '/cases', { input })
    return { status, text: stdout.toString() }
  }
}

function component(world) {
  const path = dir + '/plan.wit'
  writeFileSync(path, world)
  writeFileSync(dir + '/plan.lyr',
    'let env.core.num.(u32)\n\nlet {pub} answer : () -> u32 := | () -> 42\n')
  const args = ['build', '--dialect', 'full', '--world', path, dir + '/plan.lyr']
  return spawnSync(lyr, [...args, '--out', dir + '/plan.wasm'], { encoding: 'utf8' })
}

const supported = (process.platform === 'linux' && process.arch === 'x64') ||
  (process.platform === 'darwin' && process.arch === 'arm64')
const skip = supported ? false : 'the case reader needs Linux x86-64 or Apple silicon'

test('the hosts answer each plan as its case says', { skip }, async t => {
  const ask = caseReader()
  const [core, poll, jspi, jspiPoll] = await Promise.all([
    host('core', plans + 'core.lyr', '--wasm-core', '--abi'),
    host('poll', plans + 'poll.lyr', '--wasm-poll'),
    host('jspi', 'tests/compiler/wasm/poll/heartbeat.lyr', '--wasm-jspi'),
    host('jspi_poll', 'tests/compiler/wasm/poll/heartbeat.lyr', '--wasm-poll'),
  ])
  const { exports: map } = JSON.parse(readFileSync(dir + '/core.abi.json'))

  const profiles = {
    slice: sliceProfile(core),
    core: coreProfile({ ...core, tagColumn: map.sample.tagColumn }),
    poll: pollProfile(poll),
    jspi: jspiProfile({ ...jspi, pollRun: jspiPoll.run }),
    wasip2: worldProfile('0.2', component),
    wasip3: worldProfile('0.3', component),
  }

  for (let number = 0; ; number++) {
    const given = ask('A' + number + '\n')
    assert.equal(given.status, 0, given.text)
    if (!given.text) {
      assert.ok(number > 0, 'the reader returned no web host plans')
      break
    }
    const [environment] = given.text.split('\n', 1)
    assert.equal(environment, 'web_host')
    const reply = await answer(given.text.slice(environment.length + 1), profiles)
    const paired = ask(`B${number}\n${Buffer.byteLength(reply)}\n${reply}`)
    await t.test(paired.text.trimEnd(), () => {
      assert.equal(paired.status, 0, reply)
      assert.match(paired.text, reply.startsWith('unsupported@')
        ? /, check pending\n$/ : /, check pass\n$/, reply)
    })
  }
})
