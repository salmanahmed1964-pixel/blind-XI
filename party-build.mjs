import {performanceSource} from './performance-assets.mjs'
import {buildHintIndex} from './hint-index-build.mjs'
import {legacyMatchSource} from './match-assets.mjs'
import {phaserVendor} from './phaser-assets.mjs'
import {embedFonts} from './font-assets.mjs'
import {readFileSync as read,writeFileSync as write,mkdirSync as mkdir,copyFileSync as copy} from 'node:fs'
const src=file=>read(file,'utf8')
const css=embedFonts(src('style.css').replace('STADIUM','stadium.jpg').replace('THEATRE_MASCOT','auctioneer.webp'))
const players=['defenders','midfield','forwards','extra','expansion','journeys','hint-bank','match-data','modern'].map(f=>src('lib/'+f+'.ts').replaceAll('export const','const')).join('\n')
const data=players+'\nconst pool=[...defenders,...midfield,...forwards,...extra,...expansion,...modernPlayers];\n'
const engine=data+src('party.js')+'\n'+src('game.js')+'\n'+src('headless-match.js')+'\n'+buildHintIndex(data,src('party.js'),src('game.js'))
const soloEngine=src('game.js').split('// The original three clues')[0]+src('lib/journeys.ts').replaceAll('export const','const')+'\n'+src('party.js')+'\n'
const quizAudio='const quizSoundAssets='+JSON.stringify(Object.fromEntries(['quiz','journey'].map(k=>[k,read('public/audio/'+k+'-correct.mp3').toString('base64')])))+';\n'
const script=soloEngine+quizAudio+legacyMatchSource()+['draw.js','theatre.js','controls.js','quiz-sounds.js','warmup-phaser.js','warmup.js','lobby.js','party-client.js','online.js'].map(src).join('\n')+performanceSource()
new Function(script)
const page=src('arena.html').replace('/*STYLE*/',()=>css).replace('/*GAME*/',()=>script)
mkdir('dist/party/public',{recursive:true})
write('dist/party/public/index.html',page)
write('dist/party/public/phaser.min.js',phaserVendor())
for(const file of ['stadium.jpg','auctioneer.webp'])copy('public/'+file,'dist/party/public/'+file)
write('dist/party/index.js',engine+'\n'+src('party-room-core.js')+'\n'+src('party-worker.js'))
console.log('Built authoritative PartyServer edition')
