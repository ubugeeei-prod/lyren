// Wire v0. Pure i32, one result, single block per function. No host imports.
const ok=x=>{if(!x) throw new TypeError('invalid IR')}
const nat=n=>Number.isInteger(n)&&n>=0
const name=x=>typeof x==='string'&&/^[a-z][a-z_0-9]{0,95}$/.test(x)
const shape=(o,keys)=>o&&Object.keys(o).sort().join(' ')==keys
export function verify(m){
  ok(shape(m,'exports functions version')&&m.version===0&&Array.isArray(m.functions)&&Array.isArray(m.exports))
  ok(m.functions.length<=10000&&m.exports.length&&new Set(m.exports).size===m.exports.length)
  const by=new Map()
  for(const f of m.functions){
    ok(shape(f,'args body name ret')&&name(f.name)&&!by.has(f.name)&&nat(f.args)&&f.args<=128)
    ok(Array.isArray(f.body)&&f.body.length<=10000)
    by.set(f.name,f)
  }
  for(const s of m.exports)ok(by.has(s))
  for(const f of m.functions){
    let next=f.args
    const ref=n=>nat(n)&&n<next
    for(const inst of f.body){
      ok(Array.isArray(inst))
      const [op,a,...rest]=inst
      if(op==='const')ok(Number.isInteger(a)&&a>=-2147483648&&a<=2147483647&&!rest.length)
      else if(op==='call')ok(by.has(a)&&rest.length===by.get(a).args&&rest.every(ref))
      else ok(['add','sub','mul'].includes(op)&&ref(a)&&rest.length===1&&ref(rest[0]))
      next++
    }
    ok(ref(f.ret))
  }
  return by
}
function u(n){let a=[];do{const b=n&127;n>>>=7;a.push(n?b|128:b)}while(n);return a}
function i(n){
  let a=[]
  while(true){
    let b=n&127;n>>=7
    if((n===0&&!(b&64))||(n===-1&&(b&64)))return [...a,b]
    a.push(b|128)
  }
}
const seq=a=>[...u(a.length),...a.flat()]
const section=(id,a)=>[id,...u(a.length),...a]
function emit(f,index){
  const a=f.body.length?[1,...u(f.body.length),127]:[0]
  let id=f.args
  const get=n=>a.push(32,...u(n))
  for(const [op,x,...ys] of f.body){
    if(op==='const')a.push(65,...i(x))
    else if(op==='call'){ys.forEach(get);a.push(16,...u(index.get(x)))}
    else{get(x);get(ys[0]);a.push({add:106,sub:107,mul:108}[op])}
    a.push(33,...u(id++))
  }
  get(f.ret);a.push(11)
  return [...u(a.length),...a]
}
export function compile(m,cache=new Map()){
  const by=verify(m),live=new Set(m.exports)
  for(const s of live)for(const [op,t] of by.get(s).body)if(op==='call')live.add(t)
  const names=[...live].sort(), idx=new Map(names.map((s,k)=>[s,k]))
  const sigs=[...new Set(names.map(s=>by.get(s).args))].sort((a,b)=>a-b)
  const types=sigs.map(n=>[96,...u(n),...Array(n).fill(127),1,127])
  const compiled=[],reused=[]
  const bodies=names.map(s=>{
    const f=by.get(s)
    const refs=f.body.filter(r=>r[0]==='call').map(r=>idx.get(r[1]))
    const key=JSON.stringify(['wasm0',s,f.args,f.body,f.ret,refs])
    if(cache.has(key))reused.push(s)
    else{compiled.push(s);cache.set(key,emit(f,idx))}
    return cache.get(key)
  })
  const ex=[...m.exports].sort().map(s=>[...u(s.length),...new TextEncoder().encode(s),0,...u(idx.get(s))])
  const bytes=Uint8Array.from([0,97,115,109,1,0,0,0,...section(1,seq(types)),...section(3,seq(names.map(s=>u(sigs.indexOf(by.get(s).args))))),...section(7,seq(ex)),...section(10,seq(bodies))])
  ok(WebAssembly.validate(bytes))
  return {bytes,compiled,reused,omitted:m.functions.length-live.size}
}
