import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { after, test } from 'node:test'

const work = mkdtempSync(join(tmpdir(), 'lyren-web-'))
after(() => rmSync(work, { recursive: true, force: true }))
const host = resolve(process.env.LYREN_HOST || 'site/.work/host')
const raw = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8')
const server = raw('lyren/std/web/server.lyr')
function run(tool, input = '', fail = false) {
  const result = spawnSync(tool, { input, timeout: 10000, maxBuffer: 1 << 23 })
  if (result.error) throw result.error
  assert.equal(result.status, +fail, result.stdout.subarray(0, 160).toString())
  return result.stdout
}
const compile = (text, fail) => run(join(host, 'c0'), text, fail)
function executable(name, text) {
  const path = join(work, name)
  writeFileSync(path, run(join(host, 'filter'), compile(text)))
  chmodSync(path, 0o700)
  return path
}
const web = executable('web', raw('lyren/compiler/macros/web.lyr'))
const expand = (text, fail) => run(web, text, fail).toString()
const program = src => expand(src + '\n\n' + server)
const output = src => run(executable('page', program(src))).toString()
const main = expr => 'let main := | () -> ' + expr

test('multiline template with a runtime bytes argument', () => {
  const demo = raw('lyren/compiler/macros/card.lyr')
  assert.equal(output(demo),
    '<article class="card">\n  <h2>Lyren &amp; Vega</h2>\n</article>\n')
  const html = main('(let x := "<&>\\"\'"; template!(`日本語 {{ x }}{{x}}`))')
  assert.equal(output(html), '日本語 ' + '&lt;&amp;&gt;&quot;&#39;'.repeat(2))
  assert.equal(output(main('template!(`a``b {{{{c}} \\n`)')), 'a`b {{c}} \\n')
})

test('ordinary macros, comments and quoted strings are transparent', () => {
  const lines = [
    'let style! := | (s : bytes) : bytes -> s',
    'let f := | () -> style!("title")',
    '// template!(`{{bad + 1}}`)',
    'let g := | () -> "\\"template!(`{{abc}}`)"',
    'let h := | () -> my_template!(`body`)'
  ].join('\n')
  assert.equal(expand(lines), lines)
  const unit = expand('let f := | () -> template!(`hello`)')
  assert.equal(expand(unit), unit)
})

test('plain and scoped styles emit static CSS only', () => {
  assert.equal(output(main('style!(`a {color:red}`)')), 'a {color:red}')
  assert.equal(output(main('style!(card, `h2 {color:red}`)')),
    '@scope (.card) {h2 {color:red}}')
  assert.match(expand('style!(`{{value}}`)', true), /^style must be static@/)
})

test('staging rejects malformed holes and overflow, C0 rejects bad types', () => {
  assert.equal(expand('text template!(`{{x + 1}}`)', true), 'expected }}@20\n')
  assert.match(expand('template!(`', true), /^unterminated literal@/)
  assert.match(expand('template!(`ok`', true), /^expected \)@/)
  assert.match(expand('x'.repeat(122880), true), /^source too large@/)
  assert.match(expand('template!(`' + '"'.repeat(62000) + '`)', true),
    /^expansion too large@/)
  const wrong = main('(let x := 17; template!(`{{x}}`))')
  assert.match(compile(program(wrong), true).toString(), /^E\d+@/)
})
