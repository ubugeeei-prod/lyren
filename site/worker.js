import markdown from './.generated/markdown.wasm'
import contents from './.generated/contents.wasm'
import shell from './.generated/shell.wasm'
import decision from './.generated/decision.wasm'
import chapters from './guide/index.json'
import { guideWorker } from './edge.js'

export default guideWorker({ markdown, contents, shell, decision }, chapters)
