import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { annotation } from '../../lyren/std/web/canvas.js'
import { ribbons } from '../../lyren/std/shader/webgl.js'

const read = name => readFileSync(new URL('../public/' + name,import.meta.url),'utf8')

test('both generated stages share the same varyings and the GL host batches segments', () => {
  const vert = read('field.vert'), frag = read('field.frag')
  for (const text of [vert,frag]) assert.ok(text.startsWith('#version 300 es\n'))
  for (const field of ['vec4 ink;', 'vec2 edge;']) {
    assert.ok(vert.includes('out ' + field))
    assert.ok(frag.includes('in ' + field))
  }
  const calls = []
  const gl = new Proxy({
    getProgramParameter: () => true,
    getUniformLocation: (p,name) => name,
    isContextLost: () => false,
    TRIANGLE_STRIP: 5
  }, { get(target, k) {
    return target[k] ?? ((...args) => { calls.push([k,...args]) })
  } })
  const ctx = {canvas:{width:800,height:600},save(){},restore(){},drawImage(){}}
  assert.equal(ribbons({getContext:()=>null},vert,frag),null)
  const device = ribbons({getContext:()=>gl},vert,frag)
  const line = { data:Float32Array.of(1,0,0,0,0,1,0,0,0,0,1,0), col:'#ff8800', alpha:.5,w:1 }
  device.upload([line,line])
  const draw = () => device.draw(ctx,400,300,[1,1,0,0],Array(4).fill([0,1,2]),
    [0,0,0,0],[1,0,1,1])
  assert.equal(draw(),true)
  const data = calls.find(([op]) => op === 'bufferData')[2]
  assert.equal(data.length,4*13)
  assert.deepEqual([...data.slice(0,8)],[1,0,0,0,0,1,0,0])
  assert.deepEqual(calls.filter(([op]) => op === 'drawArraysInstanced'),
    [['drawArraysInstanced',5,0,4,4]])
  gl.isContextLost = () => true
  assert.equal(draw(),false)
  device.dispose()
})

test('HTML annotation preserves the node on unsupported engines and after paint failure', t => {
  const caption = {}
  const context = {clearRect(){}}
  const canvas = {getContext:()=>context,hidden:true}
  annotation(canvas,caption)()
  assert.equal(canvas.hidden,true)
  let child = caption, drawn = false
  const parent = {insertBefore(element) { child = element }}
  caption.parentNode = parent
  globalThis.ResizeObserver = class { observe(){} disconnect(){} }
  t.after(() => { delete globalThis.ResizeObserver })
  Object.assign(canvas,{onpaint:null,requestPaint(){},setAttribute(){},removeAttribute(){},
    append(element){ assert.equal(element,caption); child = null }})
  context.drawElementImage = element => { drawn = element === caption }
  const stop = annotation(canvas,caption)
  assert.equal(child,null)
  canvas.onpaint()
  assert.equal(drawn,true)
  context.drawElementImage = () => { throw Error('Unsupported draw') }
  canvas.onpaint()
  assert.equal(child,caption)
  assert.equal(canvas.hidden,true)
  stop()
})
