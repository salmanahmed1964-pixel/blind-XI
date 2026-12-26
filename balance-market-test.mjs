import assert from 'node:assert/strict'
import {action,view,advanceClock,roomSettings,createLobby,eligibleFormations,poolFor,formationLayout,hintPrices} from './dist/engine.mjs'
const step=(g,seat,type,extra={},now=100000)=>action(g,seat||-1,{type,seat,rev:g.revision,ready:true,present:g.teams.map(()=>true),...extra},now)
const start=(n,budget,options)=>{const g=createLobby(n,budget,options);g.linked=true;for(let i=0;i<n;i++)assert.equal(step(g,i,'lobbyReady',{name:String(g.lobbyState.epoch),amount:1}),undefined);assert.equal(step(g,0,'start'),undefined);return g}
for(const b of [0,11,29,1000])assert.equal(roomSettings(2,b),false)
assert.ok(roomSettings(4,30));assert.ok(roomSettings(4,999))
assert.deepEqual(hintPrices(199,{}),[5,10]);assert.deepEqual(hintPrices(200,{scaledHints:false}),[10,20]);assert.deepEqual(hintPrices(999,{}),[50,100])
assert.equal(view(createLobby(2,200)).settings.scaledHints,true)
assert.equal(eligibleFormations(4,{}).length,6)
for(const n of [2,3,4])for(const era of ['all','classic','modern'])for(const league of ['all','premier','laliga','seriea','bundesliga','ligue1'])for(const legends of [true,false]){
 const options={era,league,legends},p=poolFor(options)
 const expected=['4-3-3','4-4-2','4-2-4','4-5-1','3-5-2','5-3-2'].filter(f=>formationLayout(f).every(pos=>p.filter(x=>x[0]===pos).length>=n*formationLayout(f).filter(x=>x===pos).length))
 assert.deepEqual(eligibleFormations(n,options),expected)
}
for(const n of [2,3,4]){
 const g=start(n,200,{mode:'reverse',market:true})
 for(let lot=0;lot<n*11;lot++){
  const now=g.reverse.startedAt+30000,seat=view(g,undefined,now).teams.findIndex(t=>t.naturalOpen)
  assert.equal(step(g,seat,'claim',{amount:1},now),undefined)
  if(lot<n*11-1)assert.equal(step(g,0,'next',{},now),undefined)
 }
 assert.equal(g.phase,'market')
 let turns=0
 while(g.phase==='market'){
  const before=g.marketTurn,deadline=g.marketDeadline,rev=g.revision
  assert.equal(view(g,1,deadline-1000).marketSeconds,30)
  assert.equal(advanceClock(g,deadline-1),false)
  assert.equal(advanceClock(g,deadline),true)
  assert.equal(g.revision,rev+1)
  assert.notEqual(g.marketTurn,before)
  if(g.phase==='market')assert.equal(g.marketDeadline,deadline+30000)
  assert.ok(++turns<=n)
 }
 assert.equal(g.marketDeadline,0)
 assert.equal(g.marketSignings.length,0)
 assert.ok(g.marketPlayers.every((p,i)=>p.name===g.log[i].name))
 assert.equal(step(g,0,'reset'),undefined);assert.equal(view(g).marketDeadline,0)
}
for(const budget of [30,100,999]){
 const g=start(2,budget,{power:true})
 g.powerCards[0]={kind:'scout',used:false}
 const before=view(g,-1,100000)
 assert.equal(step(g,0,'power',{amount:1}),undefined)
 const after=view(g,-1,100000)
 assert.equal(after.teams[0].money,budget+Math.max(1,Math.round(budget*.03)))
 assert.equal(after.power.hint,g.bags[before.pos][0].slice(4,6).join(' · '))
 assert.equal(view(g,1,100000).power.hint,null)
 assert.ok(!JSON.stringify(view(g,1,100000)).includes(after.power.hint))
 assert.ok(step(g,0,'power',{amount:1}))
}
console.log('PASS: new minimum and automatic hint scaling, all six formations and 216 filtered combinations, private scout, market 30s expiration, no charges on timeout, clean rematches')
