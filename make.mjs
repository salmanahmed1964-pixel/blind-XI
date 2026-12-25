import {embedFonts} from './font-assets.mjs'
import {readFileSync as read,writeFileSync as write,mkdirSync as mkdir} from 'node:fs'
const get=f=>read(f,'utf8')
let data=''
for(let f of ['defenders','midfield','forwards','extra','expansion','journeys','hint-bank','match-data'])data+=get('lib/'+f+'.ts').replaceAll('export const','const')+'\n'
data+='const pool=[...defenders,...midfield,...forwards,...extra,...expansion];\n'
const engine=data+get('party.js')+'\n'+get('game.js')+'\n'
const client=engine+['draw.js','controls.js','warmup.js','lobby.js','room.js'].map(get).join('\n')
new Function(client)
const css=embedFonts(get('style.css').replace('STADIUM','data:image/jpeg;base64,'+read('public/stadium.jpg').toString('base64')))
const html=get('arena.html').replace('/*STYLE*/',()=>css).replace('/*GAME*/',()=>client)
mkdir('dist/server',{recursive:true});mkdir('dist/.openai',{recursive:true})
write('dist/BlindXI.html',html)
write('dist/.openai/hosting.json',get('.openai/hosting.json'))
write('dist/server/index.js','const page='+JSON.stringify(html)+';export default {async fetch(){return new Response(page,{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}})}}')
write('dist/engine.mjs',engine+'export {fresh,action,view,layout,pool,names,formations,formationLayout,availableFormations,createLobby,eligibleFormations,normalizeOptions,poolFor,advanceClock,reversePrice,freeAgentPrice,isFreeAgentUpgrade,journeyMatches,unlockedHints,cancelShootout,clearLobbyReady,lobbyView,clueOptions,drawPlayerHints,createSoloQuiz,roomSettings,roomHost,clearRoomSeat,hintPrices,matchProfiles,simulateMatches,matchFactors,positionPenalty,matchData}')
write('dist/host.mjs',get('host.mjs'))
