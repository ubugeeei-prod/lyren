// Replay the cases of web_host in lyren/.x/tests/abi/web on the hosts that lyr writes.
// The reader of the corpus gives each plan and compares the answer.
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { after } from 'node:test'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { answer } from '../plans/adapter.mjs'
import { coreProfile, sliceProfile } from '../plans/core.mjs'
import { replay } from '../plans/corpus.mjs'
import { jspiProfile } from '../plans/jspi.mjs'
import { isOwnerPlan, ownerProfile } from '../plans/owners.mjs'
import { pollProfile } from '../plans/poll.mjs'
import { worldProfile } from '../plans/world.mjs'

const dir = mkdtempSync('.work/test-plans-')
after(() => rmSync(dir, { recursive: true, force: true }))
writeFileSync(dir + '/package.json', '{"type":"module"}\n')
const lyr = resolve(process.env.LYREN || readFileSync('.work/boot-path', 'utf8').trim())
const shards = 'lyren/.x/tests/abi/web/'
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

function component(world) {
  const path = dir + '/plan.wit'
  writeFileSync(path, world)
  writeFileSync(dir + '/plan.lyr',
    'let env.core.num.(u32)\n\nlet {pub} answer : () -> u32 := | () -> 42\n')
  const args = ['build', '--dialect', 'full', '--world', path, dir + '/plan.lyr']
  return spawnSync(lyr, [...args, '--out', dir + '/plan.wasm'], { encoding: 'utf8' })
}

// Build a guest that a plan wrote. lyr may refuse it.
let guests = 0
async function owner(source) {
  const stem = dir + '/owner' + guests++
  writeFileSync(stem + '.lyr', source)
  const wasm = stem + '.wasm'
  const args = ['build', '--dialect', 'full', '--wasm-poll', '--js', stem + '.lyr']
  const { status, stderr } = spawnSync(lyr, [...args, '--out', wasm], { encoding: 'utf8' })
  if (status !== 0) return { stderr }
  return { ...await import(pathToFileURL(stem + '.js')), wasm: readFileSync(wasm) }
}

// Both shards use the same hosts.
let started
const hosts = () => started ??= start()
for (const name of ['hosts', 'loans']) {
  const plansOf = { dir, lyr, environment: 'web_host', shard: shards + name + '.lyr' }
  replay(`the hosts answer each plan of ${name} as its case says`, plansOf, hosts)
}

async function start() {
  const [core, poll, jspi, jspiPoll] = await Promise.all([
    host('core', plans + 'core.lyr', '--wasm-core', '--abi'),
    host('poll', plans + 'poll.lyr', '--wasm-poll'),
    host('jspi', 'tests/compiler/wasm/poll/heartbeat.lyr', '--wasm-jspi'),
    host('jspi_poll', 'tests/compiler/wasm/poll/heartbeat.lyr', '--wasm-poll'),
  ])
  const { exports: map } = JSON.parse(readFileSync(dir + '/core.abi.json'))

  const [onPoll, onOwners] = [pollProfile(poll), ownerProfile(owner)]
  const profiles = {
    slice: sliceProfile(core),
    core: coreProfile({ ...core, tagColumn: map.sample.tagColumn }),
    poll: (fields, place) =>
      (isOwnerPlan(fields) ? onOwners : onPoll)(fields, place),
    jspi: jspiProfile({ ...jspi, pollRun: jspiPoll.run }),
    wasip2: worldProfile('0.2', component),
    wasip3: worldProfile('0.3', component),
  }
  return text => answer(text, profiles)
}
