import assert from 'node:assert/strict'
import {createLobby,view,action,advanceClock,pool,eligibleFormations} from './dist/engine.mjs'
const readyAll=g=>g.teams.forEach((_,i)=>assert.equal(action(g,i||-1,{type:'lobbyReady',name:String(view(g).lobby.epoch),amount:1,present:g.teams.map(()=>true)}),undefined))
const go=(g,role,type,params={},now=100000)=>action(g,role,{type,rev:g.revision,ready:true,present:g.teams.map(()=>true),...params},now)
assert.equal(pool.length,248)
assert.equal(new Set(pool.map(p=>p[1])).size,pool.length)
for(const count of [2,3,4]){
 const g=createLobby(count,100,{gameMode:'career-journey'})
 assert.ok(go(g,1,'start'));readyAll(g);assert.equal(go(g,-1,'start'),undefined)
 assert.equal(g.journey.questions.length,10)
 assert.ok(g.journey.questions.slice(0,7).every(q=>q.clubs.length>=4))
 assert.ok(g.journey.questions.slice(7).every(q=>q.clubs.length<=3))
 assert.equal(new Set(g.journey.questions.map(q=>q.name)).size,10)
 for(let r=0;r<10;r++){
  const q=g.journey,p=q.questions[r],token=q.id+':'+r
  const now=q.deadline-4000,rv=g.revision
  const v=view(g,-1).journey
  assert.equal(v.clubs.length,1);assert.ok(!('answer'in v)&&!('questions'in v)&&!('aliases'in v))
  if(r===0){
   assert.equal(go(g,-1,'journeyGuess',{name:'wrong guess',amount:token},now),undefined)
   assert.equal(view(g,-1).journey.wrong,1);assert.equal(view(g,1).journey.wrong,0)
   assert.ok(go(g,-1,'journeyGuess',{name:p.name,amount:token},now+1))
   assert.equal(advanceClock(g,q.deadline),true);assert.equal(view(g,1).journey.clubs.length,2)
  }
  if(r===9){
   assert.equal(advanceClock(g,q.deadline+200000),true)
   assert.equal(view(g,-1).journey.winner,null)
  }else{
   const time=Math.min(q.deadline-1,now+3000)
   assert.ok(go(g,1,'journeyGuess',{name:p.name,amount:q.id+':-1'},time))
   assert.equal(go(g,1,'journeyGuess',{name:p.aliases[0],amount:token,rev:rv},time),undefined)
   assert.equal(view(g,-1).journey.answer,p.name)
   assert.ok(go(g,-1,'journeyGuess',{name:p.name,amount:token,rev:rv},time))
   assert.equal(view(g,1).journey.winner,1)
  }
  if(r<9){assert.ok(go(g,1,'journeyNext'));assert.equal(go(g,-1,'journeyNext',{},q.deadline+1000),undefined)}
 }
 assert.equal(view(g,-1).journey.phase,'finished');assert.equal(view(g,1).journey.scores[1],9)
 assert.equal(go(g,-1,'reset'),undefined);assert.equal(view(g,-1).phase,'lobby')
}
function sale(g){
 let steps=0
 while(!g.sold){let s=view(g),i=s.turn;assert.ok(steps++<10);let t=s.teams[i];assert.equal(go(g,i||-1,s.bid&&t.passesLeft>0?'pass':'bid',{seat:i,amount:s.bid&&t.passesLeft===0?t.max:s.bid+1}),undefined)}
}
for(const count of [2,3,4]){
 const g=createLobby(count,100,{power:true,market:true});g.linked=true
 assert.equal(view(g,-1).power,undefined)
 readyAll(g);assert.equal(go(g,-1,'start'),undefined)
 assert.equal(new Set(g.powerCards.map(x=>x.kind)).size,count)
 assert.ok(!('power' in view(g)))
 for(let i=0;i<count;i++)assert.equal(view(g,i||-1).power.kind,g.powerCards[i].kind)
 // Force each kind in isolated runs for deterministic coverage.
 g.powerCards[0]={kind:'scout',used:false,hint:null,protected:null}
 let s=view(g,-1),privateText=g.bags[s.pos][0][4]
 assert.equal(go(g,-1,'power',{seat:1,amount:s.lot}),undefined)
 assert.equal(view(g,-1).power.hint,privateText);assert.equal(view(g,1).power.hint,null)
 assert.ok(!JSON.stringify(view(g,1)).includes(privateText));assert.ok(go(g,-1,'power',{amount:s.lot}))
 g.powerCards[0]={kind:'budget',used:false,hint:null,protected:null}
 const old=view(g).teams[0].money
 assert.equal(go(g,-1,'power'),undefined);assert.equal(view(g).teams[0].money,old+8)
 assert.equal(view(g).teams[1].money,100)
 assert.ok(go(g,1,'simulate'))
 // Sell one signing to the opening team; cashback and shield belong to that team.
 sale(g);const signed=g.log.at(-1),owner=signed.seat,role=owner||-1
 g.powerCards[owner]={kind:'refund',used:false,hint:null,protected:null}
 const cash=view(g).teams[owner].money
 assert.equal(go(g,role,'power',{name:signed.name}),undefined);assert.equal(view(g).teams[owner].money,cash+1)
 g.powerCards[owner]={kind:'shield',used:false,hint:null,protected:null}
 assert.equal(go(g,role,'power',{name:signed.name}),undefined);assert.equal(view(g,role).power.protected,signed.name)
 assert.ok(!view(g).marketLocked.includes(signed.name))
 while(!view(g).done){assert.equal(go(g,-1,'next'),undefined);sale(g)}
 assert.ok(view(g).marketLocked.includes(signed.name))
 while(g.phase==='market'){const i=g.marketTurn;assert.equal(go(g,i||-1,'marketPass',{seat:i}),undefined)}
 const before=view(g).teams.map(t=>t.players.map(p=>p.name))
 assert.ok(go(g,1,'simulate'))
 assert.ok(go(g,1,'matchTactic',{seat:0,name:'counter'}))
 assert.ok(go(g,1,'matchTactic',{seat:1,name:'invalid'}))
 for(let i=0;i<count;i++)assert.equal(go(g,i||-1,'matchTactic',{seat:i,name:['press','counter','possession','defensive'][i]}),undefined)
 assert.equal(view(g,-1).matchTactic,'press');assert.equal(view(g,1).matchTactic,'counter')
 assert.ok(!Object.hasOwn(view(g,1),'matchTactics'))
 assert.equal(go(g,-1,'simulate'),undefined)
 const sim=view(g).simulation
 assert.equal(sim.fixtures.length,count*(count-1)/2)
 assert.equal(sim.profiles.length,count);assert.equal(sim.table.length,count);assert.equal(sim.profiles[1].tactic,'counter');assert.ok(sim.fixtures.every(f=>f.stats.length===2))
 assert.ok(sim.fixtures.every(f=>Number.isFinite(f.xa)&&Number.isFinite(f.xb)&&f.reasons.length))
 assert.ok(sim.profiles.every(p=>p.chemistry>=0&&p.chemistry<=100))
 assert.deepEqual(view(g).teams.map(t=>t.players.map(p=>p.name)),before)
 assert.deepEqual(view(g,1).simulation,sim)
 assert.ok(go(g,-1,'simulate'))
 assert.equal(go(g,-1,'reset'),undefined);assert.equal(view(g).simulation,null);assert.ok(view(g,-1).matchTacticsReady.every(x=>!x))
 assert.equal(view(g,-1).power,undefined)
}
console.log('PASS: 248 unique players; 2–4-player career race, progressive clues, private guesses, stale/duplicate attempts, exact first winner, timeout/rematch; private cards, bonus/refund, shield and market, shared match/league simulations, host-only and reset')
