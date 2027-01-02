const assert = require('node:assert/strict')

const fs = require('node:fs')
const path = require('node:path')

module.exports = ({ test, example, full }) => {
  test('hex and DEFLATE lessons reproduce the CLI and respect a byte limit', async () => {
    for (const [name, folder, file] of [
      ['hex_text', 'encoding/hex', 'read.lyr'],
      ['unpack', 'compress', 'page.lyr'],
    ]) {
      const read = f => fs.readFileSync(path.join(__dirname, '../../../tests/stdlib', folder, f), 'utf8')
      const source = example('full/' + name)
      assert.equal(source, read(file))
      const log = read('transcript.txt').split('$ exec --interpret ' + file + '\n')[1]
      const reply = await full('run', source)
      assert.ok(reply.ok, reply.error)
      assert.equal(reply.output, log.split('value ()\n[0]')[0])
      assert.equal((await full('format', source)).output, source)
    }
    const rose = 'a rose is a rose is a rose'
    for (const limit of [rose.length - 1, rose.length]) {
      const source = example('full/unpack').replace('deflate.into 1000', 'deflate.into ' + limit)
      const result = await full('run', source)
      assert.ok(result.ok, result.error)
      const first = limit === rose.length ? rose : 'the data is larger than the limit'
      assert.equal(result.output.split('\n')[0], first)
    }
  })

  test('hex fragments keep only complete pairs and report offsets across lines', async () => {
    const source = example('full/fragments')
    async function check(pieces, bytes, result, room = 1000000) {
      const program = source.replace(/^let pieces := .*$/m,
        () => 'let pieces := ' + JSON.stringify(pieces)).replace('arena 1000000', 'arena ' + room)
      const reply = await full('run', program)
      assert.ok(reply.ok, reply.error)
      assert.equal(reply.output, 'bytes [' + bytes + ']\n' + result + '\n', JSON.stringify(pieces))
    }

    // Splits may fall inside either byte of a UTF-8 character or inside a hex pair.
    const digits = '48C3a9'
    for (let i = 0; i <= digits.length; i++) {
      const parts = [digits.slice(0, i), '', digits.slice(i)]
      await check(parts.join('\r\n'), '48c3a9', 'text [Hé]')
    }
    await check([...digits].join('\n'), '48c3a9', 'text [Hé]')
    await check('', '', 'text []')
    await check('0a\n0b0', '0a0b', 'ends within a byte at offset 5')
    await check('0a\n0b0\n\nc', '0a0b0c', 'text [\n\u000b\f]')
    await check('48C\nz\n3a9', '48', 'has no hexadecimal digit at offset 3')
    await check('41\n42\nG0\n44', '4142', 'has no hexadecimal digit at offset 4')
    await check('41\n4 2', '41', 'has no hexadecimal digit at offset 3')
    await check('4\n1ff', '41ff', 'invalid UTF-8 at byte 1')
    await check('01\n020\n3', '0102', 'finds no room for its bytes at offset 4', 3)
  })
}
