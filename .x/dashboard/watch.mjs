// Host for the progress collector. Only data comes from origin/main. The viewer,
// reader and coverage program belong to the checkout that started it.
import { once } from 'node:events'
import { mkdir, mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { createServer } from 'node:http'
import { resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { parseArgs } from 'node:util'
import { Failure, run as runGroup } from './process.mjs'
import model from './snapshot.js'

const root = resolve(import.meta.dirname, '../..')
const stopping = new AbortController()
const { signal } = stopping
const branch = 'refs/remotes/origin/main'
const inputs = [
  '.github/START_HERE.md', '.x/progress/issues.txt',
  'lyren/.x/runner/shards.txt', 'lyren/.x/runner/shards_2.txt',
  'lyren/.x/spec', 'lyren/.x/tests', 'tests/corpus/laws.txt',
  'tests/compiler/*/cases.jsonl', 'tests/compiler/*/rows.txt', 'tests/elaboration/rules'
]
// The collector opens each path in these files.
const manifests = {
  'lyren/.x/runner/shards.txt': model.sourcePath,
  'lyren/.x/runner/shards_2.txt': model.sourcePath,
  'lyren/.x/spec/rules.files': /^lyren\/\.x\/spec\/rules\/(?:[\w-]+\/)*[\w-]+\.json$/
}

function run(command, args, options) {
  return runGroup(command, args, { cwd: root, signal, ...options })
}

function settings() {
  const { values } = parseArgs({ options: {
    github: { type: 'boolean' },
    port: { type: 'string', default: '4173' },
    interval: { type: 'string', default: '30' }
  } })
  function number(value, min, max) {
    if (!/^\d+$/.test(value) || +value < min || +value > max) {
      throw new Error(`Expected an integer in ${min}..${max}.`)
    }
    return Number(value)
  }
  return { github: values.github, port: number(values.port, 0, 65535),
    interval: number(values.interval, 1, 86400) }
}

// A link or a path out of the tree would read files of another revision.
async function checkTree() {
  const entries = await readdir(tree, { recursive: true, withFileTypes: true })
  if (!entries.every(entry => entry.isFile() || entry.isDirectory())) {
    throw new Failure('Symbolic link in the data')
  }
  // The collector also ends a line at a zero byte, so none may hide a name.
  async function checkLines(file, valid) {
    const lines = (await readFile(resolve(tree, file), 'utf8')).replace(/\n$/, '').split('\n')
    const bad = lines.findIndex((line, i) => line.includes('\0') || !valid(line, i))
    if (bad >= 0) throw new Failure(`Unexpected path at ${file}:${bad + 1}`)
    return lines
  }
  for (const [file, pattern] of Object.entries(manifests)) {
    await checkLines(file, line => pattern.test(line))
  }
  // A command of a transcript ends with a program beside it. The collector takes
  // the first line and every later one after $ for a command.
  const groups = await checkLines('tests/elaboration/rules/groups.txt', line => /^[\w-]+$/.test(line))
  for (const group of groups) {
    await checkLines(`tests/elaboration/rules/${group}/transcript.txt`, (line, i) =>
      i > 0 && !line.startsWith('$') || /^\$ (?:.* )?[\w-]+\.lyr$/.test(line))
  }
}

async function collect(revision) {
  await rm(tree, { recursive: true, force: true })
  await mkdir(tree)
  await run('git', ['archive', '--format=tar', '--output', archive, revision, '--', ...inputs])
  await run('tar', ['-xf', archive, '-C', tree])
  await checkTree()
  const body = await run(resolve(work, 'report'), [work, revision, root], { cwd: tree })
  if (model.readSnapshot(body).revision !== revision) throw new Failure('Wrong revision')
  return { body, revision, tag: model.watchTag({ revision }) }
}

let snapshot, stale = false
async function update(github) {
  let step = 'fetch origin/main'
  try {
    await run('git', ['fetch', '--quiet', '--no-tags', '--no-recurse-submodules',
      '--no-auto-maintenance', '--no-write-fetch-head', '--refmap=',
      'origin', '+refs/heads/main:' + branch],
      { env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } })
    const revision = (await run('git', ['rev-parse', '--verify', branch + '^{commit}'])).trim()
    let next = snapshot
    if (next?.revision !== revision) {
      step = 'collect ' + revision
      next = await collect(revision)
    }
    if (github) {
      step = 'collect open GitHub issues'
      const issues = await run('bash', ['.x/progress/open_issues.sh'])
      if (issues !== next.issues) {
        const body = JSON.stringify({ ...JSON.parse(next.body), openIssues: JSON.parse(issues),
          generatedAt: new Date().toISOString() })
        next = { body, revision, issues, tag: model.watchTag(model.readSnapshot(body)) }
      }
    }
    if (next !== snapshot) console.log('Showing origin/main at ' + revision)
    snapshot = next
    stale = false
  } catch (err) {
    if (signal.aborted) return
    stale = true
    const reason = err instanceof Failure ? err.message : err.code ?? 'invalid snapshot'
    console.error(`Could not ${step} (${reason}). Will retry.`)
  }
}

async function watch({ port, interval, github }) {
  await run('./x', ['dashboard', '--prepare', work],
    { limit: 600_000, stdio: ['ignore', 'pipe', 'inherit'] })
  const html = await readFile(resolve(work, 'index.html'))
  const server = createServer((req, res) => {
    const send = (status, body) => {
      res.writeHead(status)
      res.end(req.method === 'HEAD' ? undefined : body)
    }
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    const host = req.headers.host, port = server.address().port
    if (host !== '127.0.0.1:' + port && !(port === 80 && host === '127.0.0.1')) {
      return send(403)
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(405)
    if (req.url === '/') {
      res.setHeader('Content-Type', 'text/html; charset=utf-8')
      return send(200, html)
    }
    if (req.url !== '/progress.json') return send(404)
    if (!snapshot) return send(503)
    res.setHeader('Content-Type', 'application/json')
    res.setHeader('ETag', snapshot.tag)
    if (stale) res.setHeader('X-Lyren-Stale', '1')
    if (req.headers['if-none-match'] === snapshot.tag) return send(304)
    send(200, snapshot.body)
  })
  try {
    server.listen(port, '127.0.0.1')
    await once(server, 'listening')
    console.log(`Open http://127.0.0.1:${server.address().port}/`)
    while (!signal.aborted) {
      await update(github)
      await delay(1000 * interval, null, { signal })
    }
  } finally {
    server.close()
    server.closeAllConnections()
  }
}

let config
try {
  config = settings()
} catch (err) {
  console.error(err.message)
  process.exit(2)
}
for (const name of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(name, () => stopping.abort())
await mkdir(resolve(root, '.work'), { recursive: true, mode: 0o700 })
// Only remove what this process has made, never a path from its arguments.
const work = await mkdtemp(resolve(root, '.work/progress.'))
const tree = resolve(work, 'tree')
const archive = resolve(work, 'data.tar')
try {
  await watch(config)
} catch (err) {
  if (!signal.aborted) {
    console.error(err.message)
    process.exitCode = 1
  }
} finally {
  await rm(work, { recursive: true, force: true })
}
