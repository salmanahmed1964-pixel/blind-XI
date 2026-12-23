import assert from 'node:assert/strict'
import {action,view,createLobby,formationLayout,eligibleFormations,poolFor,advanceClock,reversePrice,pool} from './dist/engine.mjs'
const call=(g,type,props={},now=Date.now())=>action(g,props.role??-1,{...props,type,rev:g.revision},now)
const start=(n,options)=>{const g=createLobby(n,100,options);assert.ok(g,JSON.stringify(options));g.linked=true;assert.equal(call(g,'start',{ready:true}),undefined);return g}
let sales=0,games=0,wilds=0
for(const n of [2,3,4])for(const options of [{},{era:'classic'},{era:'modern'},{legends:true},...['premier','laliga','seriea','bundesliga','ligue1'].map(league=>({league}))])for(const mode of ['classic','reverse']){
 const g=start(n,{...options,mode,mystery:true,wildcard:true,market:true,randomFormation:true,timer:15})
 const eligible=poolFor(options),shape=formationLayout(g.formation)
 assert.ok(eligibleFormations(n,options).includes(g.formation))
 for(let lot=0;lot<n*11;lot++){
  let s=view(g);assert.ok(s.deadline)
  assert.equal(s.lot,lot+1)
  if(s.mystery){assert.deepEqual(s.hints,[]);assert.ok(call(g,'hint'))}
  if(mode==='reverse'){
   assert.equal(s.turn,null)
   assert.ok(call(g,'bid',{seat:0}))
   assert.ok(reversePrice(g,g.reverse.startedAt)>=reversePrice(g,g.reverse.startedAt+2000))
   const turn=s.teams.findIndex(t=>t.naturalOpen),orWildcard=s.teams.findIndex(t=>t.wildcardTargets.length)
   const seat=orWildcard>=0&&lot<4?orWildcard:turn,t=s.teams[seat]
   const slot=seat===orWildcard&&lot<4?t.wildcardTargets[0]:s.pos
   assert.equal(call(g,'claim',{seat,role:seat||-1,name:slot,amount:1},g.deadline-1),undefined)
  }else{
   let k=0
   while(!g.sold){
    s=view(g);const seat=s.turn,t=s.teams[seat]
    assert.ok(k++<20&&Number.isInteger(seat))
    const slot=!t.naturalOpen||lot<3&&t.wildcardTargets.length?t.wildcardTargets[0]:s.pos
    assert.equal(call(g,s.bid?'pass':'bid',{seat,role:seat||-1,name:slot}),undefined)
   }
  }
  const p=g.log.at(-1);assert.ok(eligible.some(x=>x[1]===p.name));if(p.wildcard)wilds++
  assert.ok(view(g).teams.every(t=>t.money>=0))
  if(lot<n*11-1)assert.equal(call(g,'next'),undefined)
  sales++
 }
 assert.equal(view(g).phase,'market')
 assert.equal(new Set(g.log.map(p=>p.name)).size,n*11)
 for(const t of view(g).teams){assert.deepEqual(t.players.map(p=>p.pos).sort(),shape.slice().sort());assert.ok(t.players.filter(p=>p.wildcard).length<=1)}
 let state=view(g),a=state.teams[0].players[0],b=state.teams[1].players.find(p=>p.pos===a.pos),cash=2
 assert.ok(a&&b)
 assert.equal(call(g,'offer',{name:JSON.stringify({to:1,give:a.name,want:b.name,cash})}),undefined)
 const id=g.offers[0].id
 assert.ok(call(g,'acceptTrade',{amount:id}))
 assert.equal(call(g,'acceptTrade',{role:1,amount:id}),undefined)
 assert.ok(view(g).teams[0].players.some(p=>p.name===b.name))
 assert.equal(view(g).teams[0].money,state.teams[0].money-cash)
 assert.equal(view(g).teams[1].money,state.teams[1].money+cash)
 assert.ok(call(g,'finishMarket',{role:1}))
 assert.equal(call(g,'finishMarket'),undefined)
 assert.equal(view(g).phase,'results')
 assert.equal(call(g,'reset'),undefined)
 assert.equal(view(g).phase,'lobby')
 assert.equal(view(g).teams[0].players.length,0)
 assert.equal(view(g).settings.mode,mode)
 games++
}
const timed=start(3,{timer:15})
let s=view(timed)
assert.equal(advanceClock(timed,timed.deadline-1),false)
assert.equal(call(timed,'bid',{seat:s.turn,role:s.turn||-1}),undefined)
assert.ok(advanceClock(timed,timed.deadline))
assert.ok(advanceClock(timed,timed.deadline))
assert.equal(timed.sold,true)
const reverse=start(4,{mode:'reverse',timer:15})
assert.ok(call(reverse,'claim',{seat:0,amount:1},reverse.reverse.startedAt))
assert.ok(advanceClock(reverse,reverse.deadline))
assert.equal(reverse.log[0].price,1)
assert.ok(!createLobby(4,100,{era:'modern',legends:true,league:'bundesliga'}))
assert.equal(new Set(pool.map(p=>p[1])).size,pool.length)
console.log('PASS:',games,'complete optional-rules games,',sales,'sales,',wilds,'wildcard signings; filters, mystery, clock expiry, reverse claims, trade ownership, money conservation, random formations, rematches')
