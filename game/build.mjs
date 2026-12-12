// Builds the game into one self-contained page at ../vehicle-bench/index.html (the address the site serves).
// node build.mjs            bundle and write the page
// node build.mjs --check    bundle and fail if the committed page differs
import {build} from 'esbuild'
import fs from 'node:fs'
const here=new URL('.',import.meta.url),out=new URL('../vehicle-bench/index.html',here)
const result=await build({entryPoints:[new URL('src/main.js',here).pathname],bundle:true,minify:true,write:false,format:'iife',legalComments:'eof'})
const js=result.outputFiles[0].text
const page=fs.readFileSync(new URL('index.html',here),'utf8').replace('/*BUNDLE*/',()=>js.replace(/<\/script/gi,'<\\/script'))
if(process.argv.includes('--check')){
  if(fs.readFileSync(out,'utf8')!==page){console.error('vehicle-bench/index.html is out of date: run node game/build.mjs');process.exit(1)}
  console.log('vehicle-bench/index.html is up to date')
}else{fs.writeFileSync(out,page);console.log('wrote vehicle-bench/index.html',(page.length/1e6).toFixed(2),'MB')}
