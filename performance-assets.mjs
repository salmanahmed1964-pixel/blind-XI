import {buildSync} from 'esbuild'
import {readFileSync} from 'node:fs'

// Keep one bundled, self-hosted copy in every edition; no CDN requests.
export function performanceSource(){
 const license=readFileSync(new URL('./node_modules/web-vitals/LICENSE',import.meta.url),'utf8')
 const result=buildSync({entryPoints:['performance-client.mjs'],bundle:true,platform:'browser',format:'iife',minify:true,write:false,legalComments:'inline'})
 return '\n;/* web-vitals license\n'+license.replaceAll('*/','* /')+'\n*/\n'+result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'\n'
}
