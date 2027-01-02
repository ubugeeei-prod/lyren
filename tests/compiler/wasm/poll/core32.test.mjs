// The layout queries of a module of WebAssembly, whose references are offsets of 32 bits.
// The cases of core32 stand in the corpus, and the programs of ../plans show every build.
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { after, test } from 'node:test'
import { resolve } from 'node:path'
import { modulesOf, withImport } from '../command/modules.mjs'
import { runComponent } from '../command/sockets.mjs'
import { answer, runCommand, runPoll, wasmBuilds } from '../plans/core32.mjs'
import { replay } from '../plans/corpus.mjs'

const dir = mkdtempSync('.work/test-core32-')
after(() => rmSync(dir, { recursive: true, force: true }))
const lyr = resolve(process.env.LYREN || readFileSync('.work/boot-path', 'utf8').trim())
const builds = wasmBuilds(lyr, dir)

function library(...flags) {
  const { status, said, stem } = builds.library(...flags)
  assert.equal(status, 0, said)
  return stem
}

const shard = 'lyren/.x/tests/abi/boundaries/signatures.lyr'

replay('both hosts print what each case says',
  { dir, lyr, environment: 'core32', shard }, () => text => answer(text, builds, dir))

const layouts = readFileSync('tests/compiler/wasm/plans/layouts.lyr', 'utf8')

test('each build for WebAssembly gives the flat bytes', async () => {
  const printed = 'value [4, 4, 4, 8, 4, 12, 6, 5, 4]\n'
  assert.equal(await answer(layouts, builds, dir), 'accepted\n' + printed)
  for (const profile of ['two', 'three']) {
    const { status, said, wasm } = builds.command(profile)
    assert.equal(status, 0, said)
    const module = withImport(wasm, i => i.module === 'e' && i.name === 'w')
    const m = new WebAssembly.Memory({ initial: 1, maximum: 1 })
    assert.equal(runComponent(module, { m }), printed, profile)
  }
  assert.equal(await runPoll(library('--wasm-poll', '--workers', '--js')), printed)
})

// A library has no main, so its exports give the same bytes one by one.
test('each library for WebAssembly gives the flat bytes', () => {
  builds.take(layouts)
  const core = new WebAssembly.Module(readFileSync(library('--wasm-core') + '.wasm'))
  const { thin, optional, early } = new WebAssembly.Instance(core).exports
  assert.deepEqual([thin(), optional(), early()], [4n, 8n, 4n])
  writeFileSync(dir + '/layouts.wit', `package lyren:layouts@0.1.0;

world layouts {
  export thin: func() -> u64;
  export optional: func() -> u64;
  export early: func() -> u64;
}
`)
  const component = readFileSync(library('--world', 'layouts.wit') + '.wasm')
  const [module] = modulesOf(component)
  const { 0: first, 1: second, 2: third } = new WebAssembly.Instance(module).exports
  assert.deepEqual([first(), second(), third()], [4n, 8n, 4n])
})

const noStacks = WebAssembly.Suspending ? false : 'the host has no WebAssembly.Suspending'

test('a JSPI library gives the flat bytes', { skip: noStacks }, async () => {
  builds.take(`let env.core.mem.(mem, ref)
let env.core.num.(u32)

let main : () -> u32 :=
  | () -> match mem.size_of (ref u32) with
    | 4 -> 4
    | _ -> 0
`)
  assert.equal(await runPoll(library('--wasm-jspi', '--js')), 4)
})

// A module keeps eight bytes for a raw pointer, and the next field shows it. Those are not
// the four of a flat offset, so a query has no answer instead of one of the two.
const pointed = `let env.core.mem.(mem)
let env.core.num.(u8, u32, u64)
let env.core.ptr.(ptr)

let held := (
  tag   : u8,
  place : ptr u32,
  last  : u8,
)

let c_held := layout c held

`

test('a module shows eight bytes of a raw pointer', async () => {
  builds.take(pointed + `let gap : ptr u32 -> u64 / address_observation :=
  | p -> (
    let w     := c_held (tag := 1, place := p, last := 2);
    let first := ptr.from_ref w.tag;
    let last  := ptr.from_ref w.last;
    ptr.address last - ptr.address first
  )

let main :=
  | () -> (
    let n := u32 7;
    gap (ptr.from_ref n)
  )
`)
  const { status, said, wasm } = builds.command('one')
  assert.equal(status, 0, said)
  assert.equal(await runCommand(wasm, dir), 'value 16\n')
})

test('a query that reaches a raw pointer has no flat answer', () => {
  for (const [query, native] of [
    ['mem.size_of (ptr u32)', 8],
    ['mem.offset_of c_held last', 16],
    ['comptime (mem.size_of (ptr u32))', 8],
  ]) {
    builds.take(pointed + 'let main :=\n  | () -> ' + query + '\n')
    assert.equal(builds.interpret().said, `value ${native}\n`)
    const command = builds.command('one')
    const poll = builds.library('--wasm-poll')
    for (const { status, said } of [command, poll]) {
      assert.equal(status, 2, query)
      const [where] = said.split(' Not ', 1)
      assert.match(where, /^app\/main\.lyr:14:\d+  warning\[N3[58]\]$/)
    }
  }
})

test('the evaluator answers for the native target', () => {
  builds.take(layouts)
  assert.deepEqual(builds.interpret(),
    { status: 0, said: 'value [8, 8, 8, 8, 8, 24, 10, 9, 8]\n' })
})
