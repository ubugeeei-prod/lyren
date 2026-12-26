import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

const base = new URL('../public/',import.meta.url)
const html = url => readFileSync(new URL(url, base), 'utf8')
const chapters = JSON.parse(html('playground/examples/index.json'))
const decode = body => body.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&')

for (const locale of ['en','ja']) {
  const prefix = locale === 'ja' ? 'ja/' : ''
  test(locale + ' site links, navigation order and executable tutorial source', () => {
    const urls = ['', 'playground/', ...chapters.map(({slug}) => 'learn/' + slug + '/'), 'ui/']
    for (const route of urls) {
      const page = html(prefix + route + 'index.html')
      assert.ok(page.includes('<html lang="' + locale + '">'))
      for (const [, link] of page.matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
        const path = link.split(/[?#]/)[0]
        assert.ok(existsSync(new URL(path.slice(1) + (path.endsWith('/') ? 'index.html' : ''),base)),
          route + ' points to missing ' + link)
      }
      if (!route.startsWith('learn/')) continue
      const i = urls.indexOf(route) - 2
      const chapter = chapters[i]
      assert.equal(page.match(/<h1>(.*?)<\/h1>/)[1], chapter[locale])
      const neighbors = [...page.matchAll(/href="[^"]*\/learn\/([^/]+)\/" rel="(prev|next)"/g)]
      const keys = [chapters[i-1]?.slug, chapters[i+1]?.slug].filter(Boolean)
      assert.deepEqual(neighbors.map(match => match[1]),keys)
      assert.ok(page.includes('https://github.com/ubugeeei-prod/lyren/'))
      if (chapter.section === 'guide') continue
      const code = page.match(/<code class="language-lyren">([\s\S]+?)<\/code>/)[1]
      assert.equal(decode(code),html('playground/examples/'+chapter.slug+'.lyr'))
      assert.ok(page.includes('data-play="'+chapter.slug+'"'))
      assert.ok(page.includes('<details>'))
    }
  })
}

test('all five S0 motion tracks open monotonically and finish at one', () => {
  const mod = new WebAssembly.Module(readFileSync(new URL('playground/wasm/motion.wasm',base)))
  const bytes = []
  new WebAssembly.Instance(mod,{env:{read:()=>-1,write:b=>bytes.push(b)}}).exports.run()
  const table = Buffer.from(bytes)
  assert.equal(table.length,1010)
  for (let i=0;i<5;i++) {
    let last = 0
    for (let n=0;n<=100;n++) {
      const value = table.readUInt16LE(10*n + 2*i)
      if (!n) assert.equal(value,0)
      assert.ok(value >= last && value <= 1000)
      last = value
    }
    assert.equal(last,1000)
  }
})
