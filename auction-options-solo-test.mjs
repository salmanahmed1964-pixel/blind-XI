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
// Force the first lots to use strikers in a 4-3-3, matching the requested example.
function strikerRoom(n,limit,options={}){
 const g=start(n,100,{passLimit:limit,...options})
 g.order=[...g.order.filter(p=>p==='ST'),...g.order.filter(p=>p!=='ST')]
 assert.equal(g.formation,'4-3-3')
 return g
}
function sellPreviousStrikers(g){
 // While more than one manager needs a striker, bid €1M then everyone else
 // freely withdraws; nobody spends a forced-buy allowance.
 for(let lot=0;lot<g.teams.length-1;lot++){
  let s=view(g)
  assert.equal(s.pos,'ST');assert.equal(s.forcedBuy,false)
  assert.equal(go(g,'bid',s.turn,{amount:1}),undefined)
  while(!view(g).sold)assert.equal(go(g,'pass',view(g).turn),undefined)
  assert.equal(go(g,'next',0),undefined)
 }
 assert.equal(view(g).forcedBuy,true)
 assert.equal(view(g).pos,'ST')
 return view(g).turn
}
for(const n of [2,3,4])for(const limit of [0,1,2,3]){
 let g=strikerRoom(n,limit)
 // Old saved ordinary-pass counters are intentionally ignored.
 g.passUsed=g.teams.map(()=>99)
 for(let cycle=0;cycle<6;cycle++){
  for(let i=0;i<n;i++){
   const s=view(g)
   assert.equal(s.forcedBuy,false)
   assert.equal(go(g,'pass',s.turn),undefined)
  }
  assert.equal(view(g).bid,0)
  assert.ok(view(g).teams.every(t=>t.passesLeft===limit))
 }
 const seat=sellPreviousStrikers(g),initial=view(g),balance=initial.teams[seat].money,lot=initial.lot
 assert.ok(initial.teams.every(t=>t.passesLeft===limit))
 assert.equal(initial.teams.filter(t=>t.open).length,1)
 for(let i=0;i<limit;i++){
  const before=view(g),name=g.bags.ST[0][1]
  assert.ok(before.canForcedRedraw)
  assert.equal(go(g,'pass',seat),undefined)
  const after=view(g)
  assert.notEqual(g.bags.ST[0][1],name)
  assert.equal(after.turn,seat);assert.equal(after.lot,lot)
  assert.equal(after.pos,'ST');assert.equal(after.bid,0);assert.equal(after.sold,false)
  assert.equal(after.teams[seat].passesLeft,limit-i-1)
  assert.equal(after.teams[seat].money,balance)
  assert.ok(after.teams.every((t,j)=>j===seat||t.passesLeft===limit))
  assert.deepEqual(view(g,seat||-1).hints,view(g,(seat+1)%n||-1).hints)
  g=JSON.parse(JSON.stringify(g))
 }
 assert.equal(view(g).teams[seat].passesLeft,0)
 const rev=g.revision
 assert.match(go(g,'pass',seat),/No forced-buy passes/)
 assert.equal(g.revision,rev)
 assert.equal(go(g,'bid',seat,{amount:1}),undefined)
 assert.equal(view(g).sold,true)
 assert.equal(view(g).teams[seat].money,balance-1)
 assert.equal(go(g,'next',0),undefined)
 // The same manager can still pass freely on another contested position,
 // even after all special passes are spent.
 let s=view(g)
 assert.equal(s.forcedBuy,false)
 while(s.turn!==seat){assert.equal(go(g,'pass',s.turn),undefined);s=view(g)}
 assert.equal(go(g,'pass',seat),undefined)
 assert.equal(view(g).teams[seat].passesLeft,0)
 // Finish a valid XI without using any further special passes.
 let steps=0
 while(!view(g).done){
  assert.ok(steps++<1000)
  s=view(g)
  if(s.sold)assert.equal(go(g,'next',0),undefined)
  else assert.equal(go(g,s.bid?'pass':'bid',s.turn,{amount:s.bid+1}),undefined)
 }
 for(const t of view(g).teams){
  assert.equal(t.players.length,11);assert.ok(t.money>=0)
  assert.deepEqual(t.players.map(p=>p.pos).sort(),formationLayout(g.formation).slice().sort())
 }
 assert.equal(go(g,'reset',0),undefined)
 assert.ok(view(g).teams.every(t=>t.passesLeft===limit))
}
let g=strikerRoom(2,3)
let seat=sellPreviousStrikers(g)
g.bags.ST=[g.bags.ST[0]]
assert.equal(view(g).canForcedRedraw,false)
assert.match(go(g,'pass',seat),/No replacement/)
assert.equal(view(g).teams[seat].passesLeft,3)
assert.equal(go(g,'bid',seat,{amount:1}),undefined)
g=strikerRoom(2,2,{timer:15})
assert.equal(advanceClock(g,g.deadline),true)
assert.equal(view(g).teams[0].passesLeft,2)
assert.equal(view(g).forcedBuy,false)
assert.equal(go(g,'bid',1,{amount:1}),undefined)
assert.equal(go(g,'next',0),undefined)
assert.equal(view(g).forcedBuy,true)
seat=view(g).turn
assert.equal(advanceClock(g,g.deadline),true)
assert.equal(view(g).sold,true)
assert.equal(view(g).teams[seat].passesLeft,2)
g=start(2,100,{passLimit:0})
assert.equal(go(g,'bid',0,{amount:5}),undefined)
assert.equal(view(g,1).hints.length,2)
assert.equal(go(g,'bid',1,{amount:10}),undefined)
assert.equal(view(g,0).hints.length,3)
assert.equal(go(g,'pass',0),undefined)
assert.equal(view(g).sold,true)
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
console.log('PASS: 2–4 players, 999M budget cap, free competitive passes, capped forced-buy passes, replacement redraws and timer rules, automatic hints, no stalls, solo ten-round scores/timeouts/restart')
