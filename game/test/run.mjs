// Bundles the tests for Node (the source imports JSON and three.js the browser way) and runs them.
import {build} from 'esbuild'
import {execFileSync} from 'node:child_process'
const out=new URL('../node_modules/.cache/race.test.cjs',import.meta.url).pathname
await build({entryPoints:[new URL('race.test.js',import.meta.url).pathname],bundle:true,platform:'node',outfile:out,logLevel:'warning'})
try{execFileSync(process.execPath,[out],{stdio:'inherit'})}catch{process.exit(1)}
