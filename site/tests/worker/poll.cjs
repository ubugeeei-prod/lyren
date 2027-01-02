const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const read = file => fs.readFileSync(path.resolve(__dirname, '../../..', file), 'utf8')

module.exports = ({ test, example, full }) => {
  test('the two polls count the same votes and ignore an unknown choice', async () => {
    const page = example('full/poll')
    const server = example('full/server')

    async function run(source, expected) {
      const reply = await full('run', source)
      assert.ok(reply.ok, reply.error)
      assert.equal(reply.output, expected)
      assert.equal(reply.written, Buffer.byteLength(expected))
    }
    for (const [source, file, project] of [
      [page, 'tests/stdlib/html/poll.lyr', 'frontend'],
      [server, 'lyren/examples/server/script.lyr', 'server'],
    ]) {
      assert.equal(source, read(file))
      const log = read('lyren/examples/' + project + '/transcript.txt')
      const printed = log.split('$ exec --interpret script.lyr\n')[1].split('value ()\n[0]')[0]
      await run(source, printed)
      assert.equal((await full('format', source)).output, source)
    }

    // After every edit, check both the intermediate responses and the totals.
    for (const votes of [['Milk'], ['Coffee', 'Milk', 'Coffee'], ['Milk', 'Tea', 'Coffee', 'Tea']]) {
      let tea = 0, coffee = 0
      const show = () => 'Tea or coffee?\n[Tea] ' + tea + '\n[Coffee] ' + coffee + '\n'
      const score = () => '> GET /score\n200 OK\ntea ' + tea + ', coffee ' + coffee + '\n'
      let shown = show(), served = score()
      const clicks = [], requests = ['GET /score']
      for (const vote of votes) {
        const click = 'click ' + vote
        const post = 'POST /vote ' + vote.toLowerCase()
        clicks.push(click)
        requests.push(post, 'GET /score')
        if (vote === 'Tea') tea++
        if (vote === 'Coffee') coffee++
        shown += '> ' + click + '\n' + (vote === 'Milk' ? 'no button has this name\n' : show())
        served += '> ' + post + '\n' + (vote === 'Milk'
          ? '422 Unprocessable Content\nno milk here\n'
          : '303 See Other\nsee /score\n') + score()
      }
      const script = lines => '"""\n  ' + lines.join('\n  ') + '\n  """'
      await run(page.replace(/"""[^]*?"""/, script(clicks)), shown)
      await run(server.replace(/"""[^]*?"""/, script(requests)), served)
    }
  })
}
