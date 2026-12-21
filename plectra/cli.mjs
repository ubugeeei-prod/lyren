import {readFileSync,writeFileSync} from 'node:fs'
import {compile} from './core.mjs'
const [src,out]=process.argv.slice(2)
if(!src||!out)throw Error('node cli.mjs INPUT.json OUTPUT.wasm')
const {bytes,...stats}=compile(JSON.parse(readFileSync(src,'utf8')))
writeFileSync(out,bytes)
console.log({...stats,size:bytes.length})
