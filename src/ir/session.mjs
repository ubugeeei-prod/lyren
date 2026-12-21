import {compile} from './core.mjs'
// Immutable published module; a synchronous transaction never mutates the old snapshot.
export function start(input,limit=4096){
  if(!Number.isSafeInteger(limit)||limit<0)throw new RangeError()
  let model=structuredClone(input),cache=new Map()
  function build(m){
    const c=new Map(cache)
    const r=compile(m,c)
    const module=new WebAssembly.Module(r.bytes)
    while(c.size>limit)c.delete(c.keys().next().value)
    cache=c
    model=m
    return Object.freeze({module,bytes:r.bytes.length,rebuilt:r.compiled.length})
  }
  let snapshot=build(model)
  return Object.freeze({
    current:()=>snapshot,
    replace(f){
      const i=model.functions.findIndex(x=>x.name===f.name)
      if(i<0)throw RangeError()
      const functions=model.functions.slice()
      functions[i]=structuredClone(f)
      snapshot=build({...model,functions})
      return snapshot
    },
    reset(m){snapshot=build(structuredClone(m));return snapshot}
  })
}
