import {externalizeFonts} from './font-assets.mjs'
import {execFileSync} from 'node:child_process'
import {readFileSync as read,writeFileSync as write,mkdirSync as mkdir,copyFileSync} from 'node:fs'
execFileSync(process.execPath,['make.mjs'],{stdio:'inherit'})
const stadium=read('public/stadium.jpg').toString('base64')
const html=externalizeFonts(read('dist/BlindXI.html','utf8').replace('data:image/jpeg;base64,'+stadium,'stadium.jpg'),'dist/pages')
mkdir('dist/pages',{recursive:true})
write('dist/pages/index.html',html)
write('dist/pages/.nojekyll','')
copyFileSync('public/stadium.jpg','dist/pages/stadium.jpg')
console.log('Built static Pages edition:',Buffer.byteLength(html),'bytes')
