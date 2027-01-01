import assert from 'node:assert/strict'
import {pool,modernRecords,modernMatchData,modernLeagues,fresh,createLobby,createSoloQuiz,action,view,advanceClock,scheduled,playerHistoryId,clueOptions,clueEvidence,clueSubject,journeyModern,journeyDurations} from './dist/engine.mjs'
const now=100000
const move=(g,i,type,extra={},at=now)=>action(g,i||-1,{type,seat:i,rev:g.revision,ready:true,present:g.teams.map(()=>true),...extra},at)
assert.equal(pool.length,298);assert.equal(new Set(pool.map(p=>p[1])).size,pool.length)
assert.equal(pool.filter(p=>p[6]==='modern').length,154)
assert.equal(modernRecords.length,50);assert.equal(modernMatchData.length,50)
assert.ok(modernRecords.every(r=>r[5].split('|').every(l=>modernLeagues[l]?.includes(r[1]))))
assert.equal(new Set(pool.map(p=>playerHistoryId(p[1]))).size,pool.length)
for(const format of ['xi','quick'])for(const n of [2,3,4]){
 let recent=[],last=[]
 for(let round=0;round<3;round++){
  const g=createLobby(n,100,{format,recentPlayers:recent.join('.')})
  const picks=scheduled(g),names=picks.map(p=>p[1]),modern=picks.filter(p=>p[6]==='modern').length
  assert.equal(new Set(names).size,n*(format==='quick'?5:11))
  assert.ok(Math.abs(modern-names.length/2)<=1)
  assert.equal(names.filter(name=>last.includes(name)).length,0,'consecutive rooms should avoid repeats in the unrestricted pool')
  for(const p of picks){assert.equal(new Set(g.hintPlan[p[1]]).size,3);assert.ok(g.hintPlan[p[1]].every(h=>clueOptions(pool.find(q=>q[1]===p[1])).some(c=>c[2]===h)))}
  assert.ok(!('hintPlan' in view(g,-1))&&!('recentPlayers' in view(g,-1)))
  last=names;recent=[...new Set(recent.concat(names.map(playerHistoryId)))].slice(-96)
 }
}
// Actual room rematch preserves hidden authority history and changes the draw.
const start=g=>{g.linked=true;for(let i=0;i<g.teams.length;i++)assert.equal(move(g,i,'lobbyReady',{amount:1,name:String(g.lobbyState.epoch)}),undefined);assert.equal(move(g,0,'start'),undefined)}
const room=createLobby(2,100,{format:'quick'});start(room)
const first=scheduled(room).map(p=>p[1])
for(let i=0;i<room.order.length;i++){
 while(!room.sold){const s=view(room,-1);assert.equal(move(room,s.turn,s.bid?'pass':'bid',{amount:s.bid?undefined:1}),undefined)}
 if(i<room.order.length-1)assert.equal(move(room,0,'next'),undefined)
}
assert.equal(move(room,0,'reset'),undefined)
assert.ok(first.every(n=>!scheduled(room).some(p=>p[1]===n)))
assert.ok(first.every(n=>room.recentPlayers.includes(playerHistoryId(n))))
// Progression uses actual eligible players for structured evidence.
for(const p of pool){
 const options=clueOptions(p);assert.ok(options.length>=3)
 for(const c of options){const evidence=clueEvidence(p,c);if(evidence)assert.ok(evidence.has(p[1]))}
}
for(const timer of [0,30,45,60,90,999]){
 const g=createLobby(2,100,{gameMode:'career-journey',journeyTimer:timer})
 assert.equal(view(g,-1).journeyTimer,timer===999?0:timer)
 start(g)
 assert.ok(Math.abs(g.journey.questions.filter(p=>journeyModern.has(p.name)).length-5)<=1)
 assert.equal(new Set(g.journey.questions.map(p=>p.name)).size,10)
 assert.equal(g.journey.questions.slice(0,7).filter(p=>p.clubs.length>=4).length,7)
 for(let r=0;r<10;r++){
  const start=g.journey.roundDeadline-journeyDurations(g,g.journey.questions[r]).reduce((a,b)=>a+b,0)
  assert.equal(view(g,1).journey.answer,undefined)
  let clock=start;while(g.journey.phase==='guess'){clock=g.journey.deadline;advanceClock(g,clock)}
  if(timer&&timer!==999)assert.equal(clock-start,timer*1000)
  if(r<9)assert.equal(move(g,0,'journeyNext',{},clock),undefined)
 }
 const prior=g.journey.questions.map(p=>p.name)
 assert.equal(move(g,0,'reset'),undefined);start(g)
 assert.equal(g.journey.questions.filter(p=>prior.includes(p.name)).length,0)
}
console.log('PASS 298 unique players, 50 modern additions, balanced rotation in both formats, room rematch, clue evidence, hidden state and exact host-selected Career Journey timings')
