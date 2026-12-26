// Node supplies the WebAssembly runtime. Lyren owns the requests and verdicts.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

if (process.argv[2]) {
  const module = new WebAssembly.Module(readFileSync(process.argv[2]))
  const input = readFileSync(0)
  let i = 0
  const output = []
  const read = () => input[i++] ?? -1
  const write = b => output.push(b)
  const instance = new WebAssembly.Instance(module, { env: { read, write } })
  try {
    instance.exports.run()
    writeFileSync(1, Buffer.from(output))
  } catch (error) {
    if (!(error instanceof WebAssembly.RuntimeError)) throw error
    process.exitCode = 70
  }
} else {
  const site = resolve(process.env.LYREN_SITE || 'site')
  const work = mkdtempSync(join(site, '.work/sql-'))
  execFileSync(join(site, '.work/sql'), [
    work, site, process.execPath, import.meta.filename
  ], { stdio: 'inherit', timeout: 30000 })
}
