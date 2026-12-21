import assert from 'node:assert/strict'
import {compile,verify} from './core.mjs'
import {lower} from './examples/rpn.mjs'
import {readFileSync} from 'node:fs'
const m=JSON.parse(readFileSync(new URL('./examples/poly.json',import.meta.url)))
const instance=x=>new WebAssembly.Instance(new WebAssembly.Module(x.bytes)).exports
const cache=new Map(), a=compile(m,cache), b=compile(lower('x x * 2 +'))
assert.equal(a.omitted,1)
const j=instance(a),k=instance(b)
for(let x=-32768;x<32768;x++) {
  const value=(Math.imul(x,x)+2)|0
  assert.equal(j.main(x),value);assert.equal(k.main(x),value)
}
const rev=structuredClone(m);rev.functions.reverse()
assert.deepEqual(compile(rev).bytes,a.bytes)
assert.equal(compile(m,cache).compiled.length,0)
const edit=structuredClone(m);edit.functions[0].body[0][0]='add'
const inc=compile(edit,cache)
assert.deepEqual(inc.compiled,['square']);assert.equal(instance(inc).main(4),10)
assert.deepEqual(inc.bytes,compile(edit).bytes)
edit.functions.push({name:'aaa',args:1,body:[],ret:0});edit.exports.push('aaa')
const shifted=compile(edit,cache)
assert.ok(shifted.compiled.includes('main'))
assert.deepEqual(shifted.bytes,compile(edit).bytes)
for(const n of [-2147483648,-8193,-65,-64,-1,0,63,64,8192,2147483647])
  assert.equal(instance(compile(lower(String(n)))).main(0),n)
for(const inst of [['add',0,1],['xor',0,0],['call','missing'],['call','main'],['const',2147483648],['const',0.5],['mul',-1,0],['const',1,2]]){
  const bad=lower('x x +');bad.functions[0].body=[inst];assert.throws(()=>verify(bad))
}
for(const patch of [{version:1},{exports:['unknown']},{exports:['main','main']},{functions:[...m.functions,...m.functions]},{unstable:true}])assert.throws(()=>verify({...m,...patch}))
console.log({inputs:65536,invalid:13,cold:a.compiled,warm:inc.reused,bytes:a.bytes.length,rpn:b.bytes.length})
import {start} from './session.mjs'
const session=start(m,2),first=session.current()
assert.equal(first,session.current())
assert.equal(new WebAssembly.Instance(first.module).exports.main(4),18)
assert.throws(()=>session.replace({...m.functions[0],ret:10}))
assert.equal(first,session.current())
const next=session.replace(edit.functions[0])
assert.equal(next.rebuilt,1)
assert.equal(new WebAssembly.Instance(next.module).exports.main(4),10)
assert.equal(new WebAssembly.Instance(first.module).exports.main(4),18)
console.log('snapshot and rollback OK')
