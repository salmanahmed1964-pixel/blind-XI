import assert from 'node:assert/strict'
import {fresh,action,view,createLobby,reversePrice,advanceClock,formationLayout,freeAgentPrice,isFreeAgentUpgrade} from './dist/engine.mjs'
const readyAll=g=>g.teams.forEach((_,i)=>assert.equal(action(g,i||-1,{type:'lobbyReady',name:String(view(g).lobby.epoch),amount:1,present:g.teams.map(()=>true)}),undefined))
const move=(g,type,seat,extra={},role=seat||-1,now=Date.now())=>action(g,role,{type,seat,rev:g.revision,...extra},now)
const start=(options,n=2,budget=100)=>{const g=createLobby(n,budget,options);g.linked=true;readyAll(g);assert.equal(move(g,'start',0,{ready:true}),undefined);return g}
// Explicit guest quick bids and PeerJS BinaryPack null-encoded optional fields.
let g=start({wildcard:true})
assert.equal(move(g,'bid',0,{amount:1}),undefined)
const lost=view(g).teams[1].wildcardTargets[0];assert.ok(lost)
assert.equal(move(g,'bid',1,{name:lost,amount:null}),undefined)
assert.equal(view(g).bid,2)
assert.equal(g.wildcards[1],false)
assert.equal(move(g,'bid',0,{amount:3}),undefined)
assert.equal(move(g,'pass',1),undefined)
assert.equal(g.wildcards[1],false)
assert.equal(g.log[0].wildcard,undefined)
assert.equal(move(g,'next',0),undefined)
let s=view(g),seat=s.turn,slot=s.teams[seat].wildcardTargets[0];assert.ok(slot)
assert.equal(move(g,'bid',seat,{name:slot,amount:1}),undefined)
assert.equal(move(g,'pass',1-seat),undefined)
assert.equal(g.log[1].pos,slot)
assert.equal(g.wildcards[seat],true)
assert.equal(view(g).teams[seat].wildcardUsed,true)
assert.equal(move(g,'next',0),undefined)
assert.equal(view(g).teams[seat].wildcardTargets.length,0)
while(!view(g).done){
 s=view(g)
 if(s.sold){assert.equal(move(g,'next',0),undefined);continue}
 const t=s.teams[s.turn]
 // Never silently consume a wildcard. Pass if the natural slot is filled;
 // otherwise choose regular bid, with explicit slot if only a wildcard is possible.
 if((!t.naturalOpen||s.bid)&&t.passesLeft>0&&!(s.bid===0&&s.teams.filter(x=>x.open).length===1)) assert.equal(move(g,'pass',s.turn),undefined)
 else assert.equal(move(g,'bid',s.turn,{name:t.naturalOpen?s.pos:t.wildcardTargets[0],amount:s.bid&&t.passesLeft===0?t.max:null}),undefined)
}
for(const t of view(g).teams)assert.deepEqual(t.players.map(p=>p.pos).sort(),formationLayout(g.formation).slice().sort())
assert.equal(new Set(g.log.map(p=>p.name)).size,22)
// Automatic hint unlocks at exactly €5M and €10M; unopened clues never leave host.
g=start({})
assert.ok(move(g,'hint',0))
assert.equal(move(g,'bid',0,{amount:4}),undefined)
assert.ok(move(g,'hint',1))
assert.equal(move(g,'bid',1,{amount:5}),undefined)
assert.ok(move(g,'hint',0))
assert.equal(view(g).hints.length,2)
assert.ok(move(g,'hint',0))
assert.equal(move(g,'bid',0,{amount:10}),undefined)
assert.ok(move(g,'hint',1))
assert.equal(view(g).hints.length,3)
assert.equal(move(g,'pass',1),undefined)
assert.equal(move(g,'next',0),undefined)
assert.equal(view(g).hints.length,1)
g=start({mode:'reverse'})
const r=g.reverse,t=r.startedAt
assert.ok(move(g,'hint',0,{},-1,t))
const at10=t+Math.ceil((r.opening-10)/r.step)*r.interval
assert.equal(advanceClock(g,at10),true)
assert.equal(view(g,-1,at10).hints.length,2)
assert.ok(move(g,'hint',0,{},-1,at10))
const at5=t+Math.ceil((r.opening-5)/r.step)*r.interval
assert.equal(advanceClock(g,at5),true)
assert.equal(view(g,-1,at5).hints.length,3)
assert.equal(g.revealed,3)
assert.ok(reversePrice(g,at5)<=5)
for(const [rating,price] of [[80,10],[85,15],[90,25],[93,35],[95,45],[98,60],[99,65]]){assert.equal(freeAgentPrice(rating,100),price);assert.equal(freeAgentPrice(rating,200),price*2)}
assert.equal(freeAgentPrice(99,999),649)
assert.equal(freeAgentPrice(91,100),28)
assert.equal(isFreeAgentUpgrade({pos:'CB',rating:84},{pos:'CB',rating:90,price:25},25),true)
assert.equal(isFreeAgentUpgrade({pos:'CB',rating:84},{pos:'LW',rating:90,price:25},100),false)
assert.equal(isFreeAgentUpgrade({pos:'CB',rating:90},{pos:'CB',rating:89,price:25},100),false)
// A manager with no unspent auction cash is not eligible to sign.
g=start({market:true},2,11)
while(!view(g).done){
 s=view(g)
 if(s.sold){assert.equal(move(g,'next',0),undefined);continue}
 const t=s.turn
 assert.equal(move(g,s.bid&&s.teams[t].passesLeft>0?'pass':'bid',t,{amount:s.bid&&s.teams[t].passesLeft===0?s.teams[t].max:s.bid+1}),undefined)
}
assert.equal(view(g).phase,'results')
assert.deepEqual(view(g).marketAllowance,[0,0])
assert.ok(move(g,'marketSign',0,{name:'{}'}))
console.log('PASS: null peer bid, losing/winning wildcard, token/slot invariants, exact classic and reverse hint gates, premium pricing, zero-cash market exclusion')
