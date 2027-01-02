import {performanceSource} from './performance-assets.mjs'
import {buildHintIndex} from './hint-index-build.mjs'
import {legacyMatchSource} from './match-assets.mjs'
import {embedPhaser} from './phaser-assets.mjs'
import {embedFonts} from './font-assets.mjs'
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs'
const src=file=>read(file,'utf8')
const css=embedFonts(src('style.css').replace('STADIUM','data:image/jpeg;base64,'+read('public/stadium.jpg').toString('base64')).replace('THEATRE_MASCOT','data:image/webp;base64,'+read('public/auctioneer.webp').toString('base64')))
const players=['defenders','midfield','forwards','extra','expansion','journeys','hint-bank','match-data','modern'].map(f=>src('lib/'+f+'.ts').replaceAll('export const','const')).join('\n')
const data=players+'\nconst pool=[...defenders,...midfield,...forwards,...extra,...expansion,...modernPlayers];\n'
const engine=data+src('party.js')+'\n'+src('game.js')+'\n'+src('headless-match.js')+'\n'+buildHintIndex(data,src('party.js'),src('game.js'))
const soloEngine=src('game.js').split('// The original three clues')[0]+src('lib/journeys.ts').replaceAll('export const','const')+'\n'+src('party.js')+'\n'
const quizAudio='const quizSoundAssets='+JSON.stringify(Object.fromEntries(['quiz','journey'].map(k=>[k,read('public/audio/'+k+'-correct.mp3').toString('base64')])))+';\n'
const script=soloEngine+quizAudio+legacyMatchSource()+['draw.js','theatre.js','controls.js','quiz-sounds.js','warmup-phaser.js','warmup.js','lobby.js','online.js'].map(src).join('\n')+performanceSource()
new Function(script)
const page=embedPhaser(src('arena.html').replace('/*STYLE*/',()=>css).replace('/*GAME*/',()=>script))
const bundle='const page='+JSON.stringify(page)+';\n'+engine+'\n'+src('site-worker.js')
mkdirSync('dist/server',{recursive:true});mkdirSync('dist/.openai',{recursive:true})
write('dist/.openai/hosting.json',src('.openai/hosting.json'))
write('dist/server/index.js',bundle)
console.log('Built online edition',Buffer.byteLength(bundle))
