// Incremental line trees for the single-line let fragment. UTF-16 editor offsets.
const token=/\/\/[^\r\n]*|"(?:\\.|[^"\\\r\n])*"?|'(?:\\.|[^'\\\r\n])*'?|\s+|[\p{ID_Start}_][\p{ID_Continue}_]*|[0-9]+|==|!=|=>|->|<=|>=|[\s\S]/gu
function parseLine(raw){
 const tokens=Object.freeze(raw.match(token)??[])
 const parts=tokens.filter(x=>x.trim()&&!x.startsWith('//'))
 const stack=[],missing=[]
 for(const t of parts){
   if(['(','[','{'].includes(t))stack.push(t)
   if([')',']','}'].includes(t)&&stack.pop()!==({')':'(',']':'[','}':'{'})[t])missing.push('open')
   if((t[0]==='"'||t[0]==="'")&&(t.length===1||!t.endsWith(t[0])))missing.push('quote')
 }
 if(parts[0]==='let'&&(parts.length<4||parts[2]!=='='))missing.push('binding')
 if(['=','+','-','*','->'].includes(parts.at(-1)))missing.push('rhs')
 missing.push(...stack.reverse().map(x=>({'(':')','[':']','{':'}'})[x]))
 const binding=parts[0]==='let'&&/^[\p{ID_Start}_][\p{ID_Continue}_]*$/u.test(parts[1]??'')?parts[1].normalize('NFC'):null
 return Object.freeze({raw,tokens,binding,missing:Object.freeze(missing)})
}
const split=s=>s.match(/[^\r\n]*(?:\r\n|\r|\n)|[^\r\n]+$/gu)??[]
export function document(text,version=0,previous=null){
 const reuse=new Map(previous?.lines.map(t=>[t.raw,t]))
 const lines=Object.freeze(split(text).map(s=>reuse.get(s)??parseLine(s)))
 return Object.freeze({text,version,lines})
}
export function position(doc,i){
 const t=doc.text
 if(!Number.isInteger(i)||i<0||i>t.length||(/[\uD800-\uDBFF]/.test(t[i-1])&&/[\uDC00-\uDFFF]/.test(t[i]))||(t[i-1]==='\r'&&t[i]==='\n'))throw RangeError()
 const before=t.slice(0,i),lines=before.split(/\r\n|\n|\r/)
 return {line:lines.length-1,character:lines.at(-1).length,byte:new TextEncoder().encode(before).length}
}
export function edit(doc,version,start,end,replacement){
 if(version!==doc.version||end<start)throw RangeError()
 position(doc,start);position(doc,end)
 return document(doc.text.slice(0,start)+replacement+doc.text.slice(end),version+1,doc)
}
export function facts(doc){
 return {version:doc.version,bindings:doc.lines.flatMap(n=>n.binding?[n.binding]:[]),
         holes:doc.lines.flatMap((n,line)=>n.missing.map(expected=>({line,expected})))}
}
export function format(doc){
 // Restrict rewriting to whole, plain declarations whose tokens are known.
 if(/"""|\/\*/.test(doc.text))return doc.text
 return doc.lines.map(t=>t.missing.length?t.raw:t.raw.replace(/^(let[ \t]+[a-z_]\w*)[ \t]*=[ \t]*([0-9]+|[a-z_]\w*)(?=[ \t]*(?:\/\/[^\r\n]*)?(?:\r\n|\r|\n)?$)/,'$1 = $2')).join('')
}
