import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync as read} from 'node:fs'
import {createLobby,createSoloQuiz,action,view,advanceClock,eligibleFormations,formationLayout,matchProfiles} from './dist/engine.mjs'
const now=100000
const move=(g,i,type,extra={},at=now)=>action(g,i||-1,{type,seat:i,rev:g.revision,ready:true,present:g.teams.map(()=>true),...extra},at)
function start(n,options){const g=createLobby(n,100,options);assert.ok(g);g.linked=true;for(let i=0;i<n;i++)assert.equal(move(g,i,'lobbyReady',{amount:1,name:String(g.lobbyState.epoch)}),undefined);assert.equal(move(g,0,'start'),undefined);return g}
for(const n of [2,3,4]){
 assert.deepEqual(eligibleFormations(n,{format:'quick'}),['2-1-1'])
 assert.ok(!eligibleFormations(n,{}).includes('2-1-1'))
 for(const mode of ['classic','reverse'])for(const market of [false,true]){
  const g=start(n,{format:'quick',mode,market,mystery:true,power:true,wildcard:true,randomFormation:true})
  assert.equal(g.settings.wildcard,false);assert.equal(g.formation,'2-1-1');assert.equal(g.order.length,n*5);assert.equal(g.settings.randomFormation,false);assert.equal(g.mysteryLots.length,n)
  assert.equal(view(g).teams[0].max,96)
  for(let lot=0;lot<n*5;lot++){
   if(mode==='reverse'){
    let s=view(g,undefined,now),time=Math.max(now,g.reverse.startedAt)+g.reverse.interval*30
    // Claim at the floor directly without relying on the automatic timeout.
    let i=s.teams.findIndex(t=>t.naturalOpen)
    assert.equal(move(g,i,'claim',{amount:1},time),undefined)
   }else{
    let guard=0
    while(!g.sold){
     const s=view(g),i=s.turn
     assert.ok(guard++<20&&Number.isInteger(i))
     assert.equal(move(g,i,s.bid?'pass':'bid',{amount:s.bid?undefined:1,...(!s.bid&&!s.teams[i].naturalOpen?{name:s.teams[i].wildcardTargets[0]}:{})}),undefined)
    }
   }
   if(lot<n*5-1)assert.equal(move(g,0,'next'),undefined)
  }
  const s=view(g)
  assert.equal(g.log.length,n*5)
  assert.equal(new Set(g.log.map(p=>p.name)).size,n*5)
  for(const t of s.teams){assert.equal(t.players.length,5);assert.deepEqual(t.players.map(p=>p.pos).sort(),formationLayout('2-1-1').sort());assert.ok(t.money>=0)}
  assert.ok(matchProfiles(g).every(p=>p.roster.length===5&&p.chemistry>=0&&p.chemistry<=100&&!Object.hasOwn(p,'positionFit')))
  if(market){while(g.phase==='market'){assert.equal(move(g,g.marketTurn,'marketPass'),undefined)}}
  assert.equal(move(g,0,'simulate'),undefined)
  assert.ok(view(g).simulation.profiles.every(p=>p.roster.length===5))
  assert.equal(move(g,0,'reset'),undefined);assert.equal(g.order.length,n*5);assert.equal(g.log.length,0);assert.equal(g.settings.format,'quick')
 }
}
const j=createSoloQuiz('career-journey',now)
for(let i=0;i<10;i++){
 assert.ok(!Object.hasOwn(view(j).journey,'history'))
 if(i%3===0){while(j.journey.phase==='guess')advanceClock(j,j.journey.deadline)}
 else assert.equal(move(j,0,'journeyGuess',{name:j.journey.questions[i].name,amount:j.journey.id+':'+i}),undefined)
 if(i<9)assert.equal(move(j,0,'journeyNext'),undefined)
}
const end=view(j)
assert.equal(end.journey.history.length,10);assert.equal(end.teams[0].score,6)
const src=read('warmup.js','utf8'),startAt=src.indexOf('function quizShareData'),endAt=src.indexOf('function drawQuizShareCard')
const share=vm.runInNewContext(src.slice(startAt,endAt)+'\nquizShareData')
const result=share(end,0)
assert.equal(result.score,6);assert.equal(result.outcomes.filter(x=>x==='correct').length,6)
assert.equal(result.outcomes.filter(x=>x==='miss').length,4)
assert.equal(share({...end,journey:{...end.journey,history:[]}},0).outcomes.filter(x=>x==='unknown').length,10)
const q={gameMode:'higher-lower',teams:[{score:1}],quiz:{phase:'finished',total:10,history:[{round:1,guesses:['higher'],correct:'higher'},{round:2,guesses:['higher'],correct:'lower'},{round:11,tiebreak:true,guesses:['higher'],correct:'higher'}]}}
assert.equal(share(q,0).outcomes.filter(x=>x==='correct').length,1)
console.log('PASS Quick Draft: classic/reverse, 2–4 managers, budgets, mystery/power, wildcard rejection, market, simulation, rematch and honest quiz share data')
