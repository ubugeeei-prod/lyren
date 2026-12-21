import {compile} from './core.mjs'
import {performance} from 'node:perf_hooks'
import assert from 'node:assert/strict'
const quant=xs=>{xs.sort((a,b)=>a-b);return [xs[15],xs[29]].map(x=>+x.toFixed(3))}
for(const count of [64,1024]){
 const functions=Array.from({length:count},(_,i)=>({name:'f'+i,args:1,body:[['const',0],['add',0,1]],ret:2}))
 const mod={version:0,exports:functions.map(f=>f.name),functions}
 let cache=new Map(),times=[[],[],[]],size
 for(let i=-4;i<31;i++){
    functions[0].body[0][1]=i
    const timed=(id,c)=>{
      const t=performance.now(), result=compile(mod,c)
      if(i>=0)times[id].push(performance.now()-t)
      return result
    }
    const edit=timed(1,cache),same=timed(2,cache),fresh=timed(0,new Map())
    assert.equal(same.compiled.length,0);assert.equal(edit.compiled.length,i===-4?count:1)
    assert.deepEqual(fresh.bytes,edit.bytes);size=fresh.bytes.length
 }
 console.log(JSON.stringify({node:process.version,count,size,unit:'ms [p50,p95]',coldCache:quant(times[0]),edit:quant(times[1]),unchanged:quant(times[2])}))
}
