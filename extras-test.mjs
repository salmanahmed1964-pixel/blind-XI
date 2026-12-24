import assert from 'node:assert/strict'
import {action,view,createLobby,formationLayout,eligibleFormations,poolFor,advanceClock,reversePrice,pool,stealFee} from './dist/engine.mjs'
const readyAll=g=>g.teams.forEach((_,i)=>assert.equal(action(g,i||-1,{type:'lobbyReady',name:String(view(g).lobby.epoch),amount:1,present:g.teams.map(()=>true)}),undefined))
const call=(g,type,props={},now=Date.now())=>action(g,props.role??-1,{...props,type,rev:g.revision},now)
const start=(n,options)=>{const g=createLobby(n,100,options);assert.ok(g,JSON.stringify(options));g.linked=true;readyAll(g);assert.equal(call(g,'start',{ready:true}),undefined);return g}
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
    assert.equal(call(g,s.bid&&t.passesLeft>0?'pass':'bid',{seat,role:seat||-1,name:slot,amount:s.bid&&t.passesLeft===0?t.max:s.bid+1}),undefined)
   }
  }
  const p=g.log.at(-1);assert.ok(eligible.some(x=>x[1]===p.name));if(p.wildcard)wilds++
  assert.ok(view(g).teams.every(t=>t.money>=0))
  if(lot<n*11-1)assert.equal(call(g,'next'),undefined)
  sales++
 }
 assert.ok(['market','results'].includes(view(g).phase))
 assert.equal(new Set(g.log.map(p=>p.name)).size,n*11)
 for(const t of view(g).teams){assert.deepEqual(t.players.map(p=>p.pos).sort(),shape.slice().sort());assert.ok(t.players.filter(p=>p.wildcard).length<=1)}
 const initial=view(g).teams.reduce((sum,t)=>sum+t.money,0);let turns=new Set()
 while(g.phase==='market'){
  const state=view(g),i=state.marketTurn,t=state.teams[i],locked=state.marketLocked,cash=Math.min(t.money,state.marketAllowance[i])
  assert.ok(!turns.has(i)&&cash>0);turns.add(i)
  const a=t.players.filter(p=>!locked.includes(p.name)).flatMap(give=>state.teams.flatMap((team,j)=>j===i?[]:team.players.filter(want=>!locked.includes(want.name)).map(want=>({give,want,to:j,fee:stealFee(give,want)})).filter(m=>m.fee!==null&&m.fee<=cash)))[0]
  assert.ok(a)
  const payload={seat:i,name:JSON.stringify({give:a.give.name,want:a.want.name})}
  assert.ok(call(g,'steal',{...payload,role:i===0?1:-1}))
  assert.equal(call(g,'steal',{...payload,role:i||-1}),undefined)
  const updated=view(g)
  assert.ok(updated.teams[i].players.some(p=>p.name===a.want.name))
  assert.equal(updated.teams[i].money,t.money-a.fee)
  assert.equal(updated.teams[a.to].money,state.teams[a.to].money+a.fee)
  assert.equal(updated.teams[i].score,t.score+a.want.rating-a.give.rating)
  assert.equal(updated.teams.reduce((sum,t)=>sum+t.money,0),initial)
  assert.ok(updated.teams.every(t=>t.players.length===11))
 }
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
console.log('PASS:',games,'complete optional-rules games,',sales,'sales,',wilds,'wildcard signings; filters, mystery, clock expiry, reverse claims, steal turns, money conservation, random formations, rematches')
