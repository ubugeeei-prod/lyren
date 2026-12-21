import {readFileSync as read} from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const here = new URL('.',import.meta.url)
const yes = {status:'accepted'}, no = {status:'rejected'}
const value = x => ({...yes, value:String(x)})
const hex = b => ({...yes,hex:b.toString('hex')})
// Only the seven boundary families. Never dispatch on a test ID.
export function observe(s){
 let m
 if(m=/^\(u8 (\d+)\) \+ 1$/.exec(s))return +m[1]<256?value((+m[1]+1)&255):no
 if(m=/^bytes "\\x([a-f0-9]{2})"$/.exec(s))return hex(Buffer.of(parseInt(m[1],16)))
 if(m=/^let s : str = "\\x([a-f0-9]{2})"$/.exec(s)){
   try{new TextDecoder('utf-8',{fatal:true}).decode(Buffer.from(m[1],'hex'));return yes}catch{return no}
 }
 if(m=/^bytes "\\u\{([a-f0-9]+)\}"$/.exec(s)){
   const n=parseInt(m[1],16)
   return n>0x10ffff||n>=0xd800&&n<=0xdfff?no:hex(Buffer.from(String.fromCodePoint(n)))
 }
 if(m=/^let n : ([iu])(8|16|32|64|128) = (-?\d+)$/.exec(s)){
   const n=BigInt(m[3])
   return (m[1]==='i'?BigInt.asIntN:BigInt.asUintN)(+m[2],n)===n?yes:no
 }
 if(m=/^(quot|div|rem|mod) \((-?\d+)\) \((-?\d+)\)$/.exec(s)){
   const a=BigInt(m[2]),b=BigInt(m[3])
   if(!b)return no
   const q=a/b,r=a%b,d=q-(r!==0n&&(a<0n)!==(b<0n)?1n:0n)
   return value({quot:q,rem:r,div:d,mod:a-d*b}[m[1]])
 }
 if(m=/^bits \((-?\d+(?:\.\d+)?(?:e-?\d+)?) : f(32|64)\)$/.exec(s)){
   const b=Buffer.alloc(+m[2]/8)
   if(b.length===4)b.writeFloatBE(+m[1]);else b.writeDoubleBE(+m[1])
   return value('0x'+b.toString('hex'))
 }
 return {status:'unsupported'}
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 if(process.argv.includes('--check')){
   let count=0
   for(const row of read(new URL('cases.jsonl',here),'utf8').trim().split('\n').map(s=>JSON.parse(s))){
     if(!/^[UXTICFN]/.test(row.id))continue
     const actual=observe(read(new URL(row.file,here),'utf8'))
     assert.deepEqual(actual,row.expect,row.id)
     count++
   }
   assert.equal(count,1077)
   console.log({literalChecks:count})
 }else{
   const r=JSON.parse(read(0,'utf8'))
   console.log(JSON.stringify(observe(Buffer.from(r.source_b64,'base64').toString())))
 }
}
