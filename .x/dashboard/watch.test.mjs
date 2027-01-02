// Run after ./x boot. Both checkouts come from committed sources only.
import assert from 'node:assert/strict'
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import {
  existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync,
  unlinkSync, writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { run } from './process.mjs'

const root = resolve(import.meta.dirname, '../..')
const manifest = 'lyren/.x/runner/shards.txt'
const rules = 'lyren/.x/spec/rules.files'
const issues = '.x/progress/issues.txt'
const groups = 'tests/elaboration/rules/groups.txt'

function assertEnded(file) {
  const pid = Number(readFileSync(file, 'utf8'))
  assert.ok(pid > 0)
  assert.throws(() => process.kill(pid, 0), {code:'ESRCH'})
}

test('A stopped command leaves no process of its group', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'watch-group-'))
  t.after(() => rmSync(dir, {recursive:true, force:true}))
  const {signal} = new AbortController()

  // The leader ends on SIGTERM. Its child ignores the signal.
  function hold(name, options) {
    const script = `(trap '' TERM; exec sleep 60) > /dev/null & echo $! > "$1"; wait`
    return run('sh', ['-c', script, 'sh', join(dir, name)], options)
  }

  await assert.rejects(hold('timeout', {signal, limit:3000}), {message:'sh timed out'})
  assertEnded(join(dir, 'timeout'))
  const stopping = new AbortController()
  const held = hold('abort', {signal:stopping.signal})
  held.catch(() => {})
  try {
    await t.waitFor(() => assert.match(readFileSync(join(dir, 'abort'), 'utf8'), /\n$/),
      {interval:50, timeout:30_000})
  } finally {
    stopping.abort()
  }
  await assert.rejects(held, {message:'sh was stopped'})
  assertEnded(join(dir, 'abort'))
  await assert.rejects(run('yes', [], {signal}), {message:'yes wrote too much output'})
})

test('A failed command reports its status without its output', async () => {
  const {signal} = new AbortController()
  const script = 'echo secret; echo secret >&2; '
  await assert.rejects(run('sh', ['-c', script + 'exit 3'], {signal}),
    {message:'sh exited with code 3'})
  await assert.rejects(run('sh', ['-c', script + 'kill -9 $$'], {signal}),
    {message:'sh was ended by SIGKILL'})
})

test('Watch rejects bad arguments and never removes a directory they name', t => {
  mkdirSync(join(root, '.work'), {recursive:true, mode:0o700})
  const dir = mkdtempSync(join(root, '.work/progress.ab'))
  t.after(() => rmSync(dir, {recursive:true, force:true}))
  const path = '.work/' + dir.split('/').at(-1)
  const watch = args => spawnSync(process.execPath, ['.x/dashboard/watch.mjs', ...args],
    {cwd:root, encoding:'utf8'})
  for (const args of [[path, 'lyr'], ['--interval', '0'], ['--port', '65536']]) {
    const {status, stderr} = watch(args)
    assert.equal(status, 2, stderr)
  }
  assert.ok(existsSync(dir))
})

test('Watch keeps the last good snapshot of main', {timeout:900_000}, async t => {
  const lyr = resolve(root, readFileSync(join(root, '.work/boot-path'), 'utf8').trim())
  const dir = mkdtempSync(join(root, '.work/watch-test-'))
  const origin = join(dir, 'origin')
  const client = join(dir, 'client')
  const work = join(client, '.work')
  const bin = join(dir, 'bin')
  const boot = join(dir, 'boot')
  const env = {
    PATH:bin + ':' + process.env.PATH, TMPDIR:dir, LYREN:join(boot, 'lyr'),
    GIT_ALLOW_PROTOCOL:'file',
    GIT_CONFIG_GLOBAL:'/dev/null', GIT_CONFIG_NOSYSTEM:'1'
  }
  let watch, log = ''
  t.after(async () => {
    // Each command of the watcher leads a group of its own, which only the watcher ends.
    if (watch?.exitCode === null && watch.signalCode === null) {
      // A command that outlives it could hold its output open, so close may not come.
      const ended = once(watch, 'exit')
      watch.kill('SIGTERM')
      const timer = setTimeout(() => watch.kill('SIGKILL'), 15_000)
      await ended
      clearTimeout(timer)
    }
    rmSync(dir, {recursive:true, force:true})
  })

  function git(cwd, ...args) {
    return execFileSync('git', args, {cwd, env, encoding:'utf8'}).trim()
  }

  function publish(path, content, message) {
    writeFileSync(join(origin, path), content)
    return commit(path, message)
  }

  // The next commit takes this along, so main never stops at a revision to collect.
  function restore(path, content) {
    writeFileSync(join(origin, path), content)
    git(origin, 'add', '--', path)
  }

  function commit(path, message) {
    git(origin, 'add', '--', path)
    git(origin, '-c', 'user.name=Fixture', '-c', 'user.email=test@example.invalid',
      'commit', '-q', '-m', message)
    return git(origin, 'rev-parse', 'HEAD')
  }

  // While the file hold exists, tar waits for a child of its own.
  const tar = execFileSync('sh', ['-c', 'command -v tar'], {encoding:'utf8'}).trim()
  mkdirSync(bin)
  symlinkSync(dirname(lyr), boot, 'dir')
  writeFileSync(join(bin, 'tar'), `#!/bin/sh
[ -e '${bin}/hold' ] || exec '${tar}' "$@"
sleep 60 & echo $! > '${bin}/pid'
wait
`, {mode:0o700})

  git(dir, 'clone', '-q', '--no-local', '--depth=1', pathToFileURL(root).href, origin)
  git(origin, 'remote', 'remove', 'origin')
  git(origin, 'switch', '-qC', 'main')
  git(dir, 'clone', '-q', origin, client)
  git(client, 'switch', '-qc', 'topic')
  const head = git(client, 'rev-parse', 'HEAD')
  writeFileSync(join(client, manifest), 'staged')
  git(client, 'add', '--', manifest)
  const index = git(client, 'write-tree')
  writeFileSync(join(client, manifest), 'unstaged')
  // A workspace marker below a development scope would be skipped by lyr.
  mkdirSync(join(client, '.x', '.work'))
  symlinkSync('.x/.work', work, 'dir')
  writeFileSync(join(work, 'dashboard.html'), 'local HTML')
  writeFileSync(join(work, 'progress.json'), 'local JSON')
  const status = git(client, 'status', '--porcelain')

  function checkClient() {
    assert.equal(git(client, 'branch', '--show-current'), 'topic')
    assert.equal(git(client, 'rev-parse', 'HEAD'), head)
    assert.equal(git(client, 'write-tree'), index)
    assert.equal(git(client, 'status', '--porcelain'), status)
    assert.equal(readFileSync(join(client, manifest), 'utf8'), 'unstaged')
    assert.equal(readFileSync(join(work, 'dashboard.html'), 'utf8'), 'local HTML')
    assert.equal(readFileSync(join(work, 'progress.json'), 'utf8'), 'local JSON')
  }

  // Keep the first 503 independent of how quickly the collector runs.
  const shards = readFileSync(join(origin, manifest))
  publish(manifest, 'missing final LF', 'test: start without a valid snapshot')
  watch = spawn('./x', ['dashboard', '--watch', '--interval', '1', '--port', '0'], {
    cwd:client, env, stdio:['ignore', 'pipe', 'pipe']
  })
  watch.stderr.setEncoding('utf8').on('data', text => {
    log += text
    process.stderr.write(text)
  })
  const closed = once(watch, 'close')
  const lines = createInterface({input:watch.stdout})
  const [line] = await Promise.race([once(lines, 'line'), closed])
  const open = /^Open (http:\/\/127\.0\.0\.1:[1-9]\d*\/)$/.exec(line)
  assert.ok(open, `Expected a listening URL, got ${line}`)

  async function request(path, status, method = 'GET', tag) {
    const headers = {Origin:'https://example.invalid'}
    if (tag) headers['If-None-Match'] = tag
    const response = await fetch(open[1] + path, {
      method, headers, redirect:'error', signal:AbortSignal.timeout(5000)
    })
    assert.equal(response.status, status, `${method} /${path}`)
    assert.equal(response.headers.has('Access-Control-Allow-Origin'), false)
    return {headers:response.headers, body:await response.text()}
  }

  async function snapshot(revision, stale = null) {
    const tag = `"${revision}"`
    await t.waitFor(async () => {
      const head = await request('progress.json', 200, 'HEAD')
      assert.equal(head.headers.get('ETag'), tag)
      assert.equal(head.headers.get('X-Lyren-Stale'), stale)
    }, {interval:200, timeout:180_000})
    const {headers, body} = await request('progress.json', 200)
    assert.equal(headers.get('ETag'), tag)
    assert.equal(headers.get('X-Lyren-Stale'), stale)
    assert.equal(JSON.parse(body).revision, revision)
    const same = await request('progress.json', 304, 'GET', tag)
    assert.equal(same.headers.get('X-Lyren-Stale'), stale)
    return body
  }

  await request('progress.json', 503)
  const initial = publish(manifest, shards, 'test: supply a valid corpus')
  const corpus = JSON.parse(await snapshot(initial))
  assert.match((await request('', 200)).body, /<title>.*Lyren/)
  await request('', 200, 'HEAD')
  await request('', 405, 'POST')
  await request('progress.json', 405, 'POST')
  await request('.git/config', 404)
  await request('.work/progress.json', 404)

  // Boots eventually remove the version that started the watcher.
  unlinkSync(boot)
  const config = join(client, '.config.lyr')
  const original = readFileSync(config)
  // While the checkout changes, its workspace may not even parse.
  const unfinished = 'let root = workspace\n'
  writeFileSync(config, unfinished)
  // Include IDs that share a slot or cross a read boundary, wherever the
  // corpus puts them. Their links must still follow the order of issues.txt.
  const ids = corpus.shards.flatMap(shard => shard.cases.map(c => c.id)).reverse()
  const links = 'R001 #123456\n' + ids.map(id => id + ' #1\n').join('')
  // Only the measured revision has this Full source. The local root is unfinished.
  restore('.x/languages/extra.lyr', '// Count this path without running it.\n')
  const fresh = publish(issues, links, 'test: link a rule and every case')
  const body = await snapshot(fresh)
  assert.equal(readFileSync(config, 'utf8'), unfinished)
  writeFileSync(config, original)
  const {issueLinks, sourceDialects} = JSON.parse(body)
  assert.deepEqual(sourceDialects, {
    ...corpus.sourceDialects, full:corpus.sourceDialects.full + 1
  })
  assert.deepEqual(issueLinks[0], {number:123456, kind:'rule', target:'R001'})
  assert.deepEqual(issueLinks.slice(1, ids.length + 1),
    ids.map(target => ({number:1, kind:'case', target})))
  const unknown = publish(issues, links + 'UNKNOWN.CASE.001 #1\n', 'test: link an unknown case')
  await refuse(unknown, 'report exited with code 1')
  assert.ok(await snapshot(fresh, '1') === body, 'A partial list of links escaped')
  const repaired = publish(issues, 'R001 #123456\n', 'test: restore the links')
  const restored = await snapshot(repaired)
  publish(manifest, 'missing final LF', 'test: break the corpus')
  assert.ok(await snapshot(repaired, '1') === restored, 'The last good snapshot changed')
  await snapshot(publish(manifest, shards, 'test: repair the corpus'))
  checkClient()

  // Both paths and the link exist, but lead out of the archived commit.
  const texts = readFileSync(join(origin, rules), 'utf8')
  const guide = readFileSync(join(origin, issues))
  async function refuse(revision, reason) {
    await t.waitFor(() => assert.ok(log.includes(`collect ${revision} (${reason})`)),
      {interval:200, timeout:180_000})
  }
  await refuse(publish(manifest, shards + '\n', 'test: leave an empty path'),
    `Unexpected path at ${manifest}:${shards.toString().split('\n').length}`)
  await refuse(publish(manifest, '/' + shards, 'test: start with a slash'),
    `Unexpected path at ${manifest}:1`)
  restore(manifest, shards)
  const second = 'lyren/.x/runner/shards_2.txt'
  const rest = readFileSync(join(origin, second))
  await refuse(publish(second, '/' + rest, 'test: start the second list with a slash'),
    `Unexpected path at ${second}:1`)
  restore(second, rest)
  await refuse(publish(rules, '../../../' + texts, 'test: leave the tree'),
    `Unexpected path at ${rules}:1`)
  restore(rules, texts)
  const listed = readFileSync(join(origin, groups), 'utf8')
  await refuse(publish(groups, '../../..\n' + listed, 'test: leave the programs'),
    `Unexpected path at ${groups}:1`)
  restore(groups, listed)
  const transcript = `tests/elaboration/rules/${listed.split('\n')[0]}/transcript.txt`
  const told = readFileSync(join(origin, transcript), 'utf8')
  for (const outside of ['$ exec ../../outside.lyr', 'value\0$ exec ../../outside.lyr']) {
    await refuse(publish(transcript, told + outside + '\n[0]\n',
      'test: run a program out of the tree'),
      `Unexpected path at ${transcript}:${told.split('\n').length}`)
  }
  restore(transcript, told)
  unlinkSync(join(origin, issues))
  symlinkSync(join(client, issues), join(origin, issues))
  await refuse(commit(issues, 'test: link to the client'), 'Symbolic link in the data')
  unlinkSync(join(origin, issues))
  await snapshot(publish(issues, guide, 'test: restore the issues'))
  checkClient()

  writeFileSync(join(bin, 'hold'), '')
  publish(issues, 'R001 #1\n', 'test: stop during a collection')
  await t.waitFor(() => assert.ok(readFileSync(join(bin, 'pid'), 'utf8').endsWith('\n')),
    {interval:100, timeout:180_000})
  watch.kill('SIGTERM')
  const [code] = await closed
  assert.equal(code, 0)
  assertEnded(join(bin, 'pid'))
  assert.deepEqual(readdirSync(dir).sort(), ['bin', 'client', 'origin'])
  assert.deepEqual(readdirSync(work).sort(), ['dashboard.html', 'progress.json'])
  checkClient()
})
