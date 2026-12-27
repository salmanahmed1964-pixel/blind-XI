import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'
const files=['quiz','journey']
const quizSoundAssets=Object.fromEntries(files.map(k=>[k,readFileSync('public/audio/'+k+'-correct.mp3').toString('base64')]))
const events={},plays=[]
class AudioContext {
 constructor(){this.state='suspended';this.destination={}}
 async resume(){this.state='running'}
 async decodeAudioData(buffer){return {size:buffer.byteLength}}
 createBufferSource(){return {connect(){},disconnect(){},start(){plays.push(this.buffer.size)}}}
 createGain(){return {gain:{},connect(){},disconnect(){}}}
}
const ctx=vm.createContext({window:{AudioContext},document:{hidden:false,addEventListener(n,fn){events[n]=fn}},quizSoundAssets,atob,Uint8Array,code:'ABCD',screen:'quiz',mySeat:()=>ctx.seat,isSpectator:()=>ctx.spectating,seat:0,spectating:false})
const run=s=>vm.runInContext(s,ctx)
run(readFileSync('quiz-sounds.js','utf8'))
events.click()
async function round(kind,q){ctx.q=q;run('observeQuizSuccess("'+kind+'",q)');await new Promise(r=>setImmediate(r))}
const guess={id:12,round:1,phase:'guess'}
const right={...guess,phase:'reveal',correct:'higher',guesses:['higher','lower']}
await round('quiz',right);assert.equal(plays.length,0,'joining a completed round does not play')
await round('quiz',guess);await round('quiz',right);await round('quiz',right);assert.equal(plays.length,1,'correct reveal plays once even with repeated sync')
await round('quiz',{...guess,round:2});await round('quiz',{...right,round:2,guesses:['lower','higher']});assert.equal(plays.length,1,'incorrect guess stays silent')
await round('quiz',{...guess,round:3});await round('quiz',{...right,round:3,guesses:[null,'higher']});assert.equal(plays.length,1,'timeout stays silent')
ctx.spectating=true;await round('quiz',{...guess,round:4});await round('quiz',{...right,round:4});assert.equal(plays.length,1,'spectator stays silent')
ctx.spectating=false;ctx.screen='journey';await round('journey',guess);await round('journey',{...guess,phase:'reveal',winner:1});assert.equal(plays.length,1,'other manager winning stays silent')
await round('journey',{...guess,round:2});ctx.screen='results';await round('journey',{...guess,round:2,phase:'finished',winner:0});assert.equal(plays.length,2,'last winning answer plays on results screen');assert.notEqual(plays[0],plays[1],'distinct effects')
run('resetQuizSoundRound()');ctx.screen='quiz';await round('quiz',right);assert.equal(plays.length,2,'stale revealed round stays silent after leaving')
ctx.document.hidden=true;await round('quiz',guess);await round('quiz',right);assert.equal(plays.length,2,'hidden tab stays silent')
console.log('PASS: success audio unlock, current user only, solo/multiplayer shared feedback, no replay, silence on wrong/timeout/spectate/hidden, final round')
