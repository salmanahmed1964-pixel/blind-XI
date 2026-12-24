import assert from 'node:assert/strict'
import {createLobby,createSoloQuiz,normalizeOptions,roomSettings,action,view,advanceClock,formationLayout} from './dist/engine.mjs'
const go=(g,type,seat,extra={},now=Date.now())=>action(g,seat||-1,{type,seat,rev:g.revision,...extra},now)
function start(n,budget,options){
 const g=createLobby(n,budget,options)
 g.linked=true
 g.teams.forEach((_,i)=>assert.equal(go(g,'lobbyReady',i,{name:String(view(g).lobby.epoch),amount:1,present:g.teams.map(()=>true)}),undefined))
 assert.equal(go(g,'start',0,{ready:true}),undefined)
 return g
}
assert.equal(roomSettings(4,999),true)
assert.equal(roomSettings(2,1000),false)
assert.equal(createLobby(2,1000),null)
assert.equal(normalizeOptions({}).passLimit,3)
assert.equal(normalizeOptions({passLimit:0}).passLimit,0)
assert.equal(normalizeOptions({passLimit:99}).passLimit,3)
assert.equal(normalizeOptions({passLimit:null}).passLimit,3)
assert.equal(normalizeOptions({passLimit:-1}).passLimit,3)
assert.equal(normalizeOptions({passLimit:2}).passLimit,2)
assert.equal(normalizeOptions({passLimit:3}).passLimit,3)
assert.equal(normalizeOptions({mode:'reverse',passLimit:3}).passLimit,null)
for(const n of [2,3,4]){
 const capped=start(n,100,{passLimit:999})
 assert.equal(view(capped).settings.passLimit,3)
 for(let cycle=0;cycle<3;cycle++)for(let seat=0;seat<n;seat++){
  const turn=view(capped).turn
  assert.equal(go(capped,'pass',turn),undefined)
 }
 assert.ok(view(capped).teams.every(t=>t.passesLeft===0))
 assert.ok(go(capped,'pass',view(capped).turn))
 let g=start(n,999,{passLimit:1,timer:15})
 for(let i=0;i<n;i++){
  const s=view(g)
  assert.equal(s.teams[s.turn].passesLeft,1)
  assert.equal(go(g,'pass',s.turn),undefined)
 }
 assert.equal(view(g).bid,0)
 assert.equal(view(g).lot,1)
 assert.ok(view(g).teams.every(t=>t.passesLeft===0))
 assert.ok(go(g,'pass',view(g).turn))
 assert.equal(advanceClock(g,g.deadline),true)
 assert.equal(view(g).bid,1)
 assert.ok(view(g).teams.every(t=>t.passesLeft===0))
 let rounds=0
 while(!view(g).done){
  assert.ok(rounds++<5000)
  if(view(g).sold)assert.equal(go(g,'next',0),undefined)
  else assert.equal(advanceClock(g,g.deadline),true)
 }
 for(const t of view(g).teams){
  assert.equal(t.players.length,11);assert.ok(t.money>=0)
  assert.deepEqual(t.players.map(p=>p.pos).sort(),formationLayout(g.formation).slice().sort())
 }
 assert.equal(go(g,'reset',0),undefined)
 assert.ok(view(g).teams.every(t=>t.passesLeft===1))
}
let g=start(2,100,{passLimit:0})
assert.ok(go(g,'pass',0))
assert.equal(go(g,'bid',0,{amount:5}),undefined)
assert.equal(view(g,1).hints.length,2)
assert.equal(go(g,'bid',1,{amount:10}),undefined)
assert.equal(view(g,0).hints.length,3)
g=start(2,100,{passLimit:2,timer:15})
assert.equal(advanceClock(g,g.deadline),true)
assert.equal(view(g).teams[0].passesLeft,1)
assert.equal(go(g,'bid',1,{amount:1}),undefined)
assert.equal(view(g).hints.length,3)
assert.equal(go(g,'next',0),undefined)
assert.equal(view(g).hints.length,1)
assert.equal(view(g).teams[0].passesLeft,1)
assert.equal(view(g).teams[1].passesLeft,2)
for(const mode of ['higher-lower','career-journey']){
 const g=createSoloQuiz(mode,1000)
 assert.equal(view(g,-1).solo,true)
 assert.equal(view(g,-1).lobbyEnabled,false)
 assert.equal(view(g,-1).lobby,null)
 assert.equal(g.teams.length,1)
 const quiz=mode==='higher-lower',next=quiz?'quizNext':'journeyNext'
 let now=1000
 for(let round=0;round<10;round++){
  const q=quiz?g.quiz:g.journey,p=q.questions[round],token=q.id+':'+round
  if(round===4){now=q.deadline+120000;assert.equal(advanceClock(g,now),true)}
  else assert.equal(go(g,quiz?'quizGuess':'journeyGuess',0,quiz?{name:token,amount:p.answer>p.known?1:0}:{name:p.name,amount:token},now),undefined)
  assert.equal(q.phase,round===9?'finished':'reveal')
  if(round!==9){now+=1;assert.equal(go(g,next,0,{},now),undefined)}
 }
 assert.equal((g.quiz||g.journey).scores[0],9)
 assert.equal(go(g,'reset',0,{},now),undefined)
 assert.equal((g.quiz||g.journey).round,0)
 assert.equal((g.quiz||g.journey).scores[0],0)
 assert.notEqual(g.phase,'lobby')
}
console.log('PASS: 2–4 players, 999M budget cap, shared pass limits, automatic bids after exhaustion, automatic hints, no stalls, solo ten-round scores/timeouts/restart')
