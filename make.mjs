import {performanceSource} from './performance-assets.mjs'
import {buildHintIndex} from './hint-index-build.mjs'
import {legacyMatchSource} from './match-assets.mjs'
import {embedPhaser} from './phaser-assets.mjs'
import {embedFonts} from './font-assets.mjs'
import {readFileSync as read,writeFileSync as write,mkdirSync as mkdir} from 'node:fs'
const get=f=>read(f,'utf8')
let data=''
for(let f of ['defenders','midfield','forwards','extra','expansion','journeys','hint-bank','match-data','modern'])data+=get('lib/'+f+'.ts').replaceAll('export const','const')+'\n'
data+='const pool=[...defenders,...midfield,...forwards,...extra,...expansion,...modernPlayers];\n'
const engine=data+get('party.js')+'\n'+get('game.js')+'\n'+get('headless-match.js')+'\n'+buildHintIndex(data,get('party.js'),get('game.js'))
const quizAudio='const quizSoundAssets='+JSON.stringify(Object.fromEntries(['quiz','journey'].map(k=>[k,read('public/audio/'+k+'-correct.mp3').toString('base64')])))+';\n'
const client=engine+quizAudio+legacyMatchSource()+['draw.js','theatre.js','controls.js','quiz-sounds.js','warmup-phaser.js','warmup.js','lobby.js','room.js'].map(get).join('\n')+performanceSource()
new Function(client)
const css=embedFonts(get('style.css').replace('STADIUM','data:image/jpeg;base64,'+read('public/stadium.jpg').toString('base64')).replace('THEATRE_MASCOT','data:image/webp;base64,'+read('public/auctioneer.webp').toString('base64')))
const html=embedPhaser(get('arena.html').replace('/*STYLE*/',()=>css).replace('/*GAME*/',()=>client))
mkdir('dist/server',{recursive:true});mkdir('dist/.openai',{recursive:true})
write('dist/BlindXI.html',html)
write('dist/.openai/hosting.json',get('.openai/hosting.json'))
write('dist/server/index.js','const page='+JSON.stringify(html)+';export default {async fetch(){return new Response(page,{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}})}}')
write('dist/engine.mjs',engine+'export {fresh,action,view,layout,pool,names,formations,formationLayout,availableFormations,createLobby,eligibleFormations,normalizeOptions,poolFor,advanceClock,reversePrice,freeAgentPrice,isFreeAgentUpgrade,journeyMatches,unlockedHints,cancelShootout,clearLobbyReady,lobbyView,clueOptions,drawPlayerHints,createSoloQuiz,roomSettings,roomHost,clearRoomSeat,hintPrices,matchProfiles,legacyMatchProfiles,chemistrySummary,simulateMatches,prepareMatchSimulation,prepareAnimatedMatchSimulation,headlessFixture,headlessLeague,hmBattle,matchFactors,positionPenalty,allMatchData as matchData,hostingModeAllowed,REVERSE_UNAVAILABLE,scheduled,playerHistoryId,cleanRecent,mergeRecent,clueEvidence,clueSubject,journeyDurations,journeyModern,modernRecords,modernMatchData,modernLeagues}')
write('dist/host.mjs',get('host.mjs'))
