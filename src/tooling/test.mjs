import assert from 'node:assert/strict'
import {document,edit,format,position,facts} from './document.mjs'
const a=document('let x=(1+\r\nlet y=2 // kept\r\n')
assert.equal(format(a),'let x=(1+\r\nlet y = 2 // kept\r\n')
assert.deepEqual(facts(a).bindings,['x','y'])
assert.equal(facts(a).holes.length,2)
const b=edit(a,0,9,9,'2)')
assert.equal(a.lines[1],b.lines[1])
assert.equal(facts(b).holes.length,0)
assert.throws(()=>edit(b,0,0,0,''))
assert.throws(()=>position(a,10))
const c=document('😀é\r\nlet é=2')
assert.throws(()=>position(c,1))
assert.deepEqual(position(c,2),{line:0,character:2,byte:4})
assert.deepEqual(position(c,6),{line:1,character:0,byte:9})
let count=0
for(const s of ['let x = (1 + 2)\nlet y=33','let π = "😃"\r\nlet y=2','let x="unterminated\nlet y=2','let a=1 // z\nlet b=[1,2]','let é = 9\nlet y=2']){
 const base=document(s)
 for(let i=0;i<=s.length;i++)for(const v of ['\n','(','','😃','//','"',']',' ']){
  try{position(base,i)}catch{continue}
  const inc=edit(base,0,i,i,v),cold=document(inc.text,1)
  assert.deepEqual(inc,cold)
  assert.equal(inc.lines.flatMap(l=>l.tokens).join(''),inc.text)
  assert.equal(format(document(format(inc))),format(inc))
  const fixed=edit(inc,1,i,i+v.length,'')
  assert.equal(fixed.text,s);count++
 }
}
console.log({edits:count})
