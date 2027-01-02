// The adapter of the core32 environment. A case gives a unit with main, which lyr builds
// for two hosts. Coda writes the command and the generator the module of the poll host, so
// neither answers for the other, and a case has an answer only if they agree.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { closeSync, mkdirSync, openSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { WASI } from 'node:wasi'

const workspace = `let env.std.build.(full, member, profile, wasip1, wasip2, wasip3, workspace)

let {pub} root := workspace (
  members  := [member (name := "app", path := "app")],
  profiles := [
    profile (name := "one", backend := wasip1 ()),
    profile (name := "two", backend := wasip2 ()),
    profile (name := "three", backend := wasip3 ()),
  ],
  dialect  := full,
)
`

const member = `let env.std.build.(binary, package)

let {pub} app := package (targets := [binary (name := "main", source := "main.lyr")])
`

// A workspace in dir that builds and runs one source after the other.
export function wasmBuilds(lyr, dir) {
  const source = 'app/main.lyr'
  let builds = 0
  mkdirSync(dir + '/app', { recursive: true })
  writeFileSync(dir + '/.config.lyr', workspace)
  writeFileSync(dir + '/app/.config.lyr', member)
  const ask = (...args) => {
    const { status, stdout, stderr } = spawnSync(lyr, args, { cwd: dir, encoding: 'utf8' })
    return { status, said: stdout + stderr }
  }
  return {
    take: text => writeFileSync(dir + '/' + source, text),
    // A case leaves out the imports of the prelude, which its text stands without.
    addImports: () => ask('fix', '--write', source),
    interpret: () => ask('run', '--interpret', source),
    // The bytes of the module behind what lyr said of it.
    command(profile) {
      const built = ask('build', '//app:main', '--profile', profile)
      const wasm = () => readFileSync(`${dir}/.work/${profile}/app/main.wasm`)
      return { ...built, wasm: built.status === 0 ? wasm() : undefined }
    },
    // Each build needs a name of its own, since Node keeps the first module of a path.
    library(...flags) {
      const stem = 'library' + builds++
      const built = ask('build', '--dialect', 'full', ...flags, source, '--out', stem + '.wasm')
      return { ...built, stem: resolve(dir, stem) }
    },
  }
}

export async function runCommand(wasm, dir) {
  const path = dir + '/out'
  const stdout = openSync(path, 'w')
  try {
    const wasi = new WASI({ version: 'preview1', stdout, returnOnExit: true })
    const { instance } = await WebAssembly.instantiate(wasm, wasi.getImportObject())
    assert.equal(wasi.start(instance), 0)
  } finally {
    closeSync(stdout)
  }
  return readFileSync(path, 'utf8')
}

export async function runPoll(stem) {
  const host = await import(pathToFileURL(stem + '.js'))
  return host.run({ wasm: readFileSync(stem + '.wasm') })
}

// Name the first line of a refusal, which ends the case without an answer.
const refused = ({ said }) => `unsupported@0: ${said.split('\n', 1)[0]}\n`

export async function answer(text, builds, dir) {
  builds.take(text)
  const fixed = builds.addImports()
  if (fixed.status !== 0) return refused(fixed)
  const command = builds.command('one')
  if (command.status !== 0) return refused(command)
  assert.match(command.said, /through Coda/)
  const poll = builds.library('--wasm-poll', '--js')
  if (poll.status !== 0) return refused(poll)
  const printed = await runCommand(command.wasm, dir)
  assert.equal(await runPoll(poll.stem), printed)
  return 'accepted\n' + printed
}
