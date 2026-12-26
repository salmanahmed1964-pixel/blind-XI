import assert from 'node:assert/strict'
import {createLobby,action,view,advanceClock,reversePrice,positionPenalty,matchProfiles,isFreeAgentUpgrade} from './dist/engine.mjs'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
const step=(g,role,type,props={},now=100000)=>action(g,role,{type,rev:g.revision,seat:role<0?0:role,ready:true,present:g.teams.map(()=>true),...props},now)
function start(count,budget,settings){
 const g=createLobby(count,budget,settings);g.linked=true
 for(let i=0;i<count;i++)assert.equal(step(g,i||-1,'lobbyReady',{amount:1,name:String(g.lobbyState.epoch)}),undefined)
 assert.equal(step(g,-1,'start'),undefined);return g
}
for(const mode of ['classic','reverse'])for(const timer of [0,15])for(const count of [2,3,4]){
 const g=start(count,100,{mode,timer,power:true})
 const before=view(g,-1,101500),price=reversePrice(g,101500),deadline=g.deadline
 assert.ok(step(g,1,'pause',{},101500))
 assert.ok(step(g,-2,'pause',{},101500))
 assert.equal(step(g,-1,'pause',{},101500),undefined)
 const pausedRev=g.revision
 assert.equal(view(g,1,500000).paused,true)
 assert.equal(view(g,1,500000).pausedAt,101500)
 assert.equal(view(g,1,500000).hintLimit,before.hintLimit)
 assert.equal(reversePrice(g,500000),price)
 assert.equal(advanceClock(g,500000),false)
 assert.equal(g.revision,pausedRev)
 assert.ok(step(g,-1,mode==='reverse'?'claim':'bid',{amount:100},500000))
 assert.ok(step(g,-1,'power',{amount:1},500000))
 assert.ok(step(g,1,'resume',{},500000))
 // Transferred moderator can resume; original authority may not.
 assert.equal(step(g,-1,'transferHost',{seat:1},501000),undefined)
 assert.ok(step(g,-1,'resume',{},501000))
 assert.equal(step(g,1,'resume',{},501000),undefined)
 assert.equal(view(g,1,501000).paused,false)
 assert.equal(g.deadline,deadline?deadline+399500:0)
 assert.equal(reversePrice(g,501000),price)
 assert.equal(step(g,1,'pause',{},501500),undefined)
 assert.equal(step(g,1,'reset',{},502000),undefined)
 assert.equal(view(g).paused,false)
 assert.equal(view(g).deadline,0)
 assert.equal(view(g).marketCandidates.length,0)
}
for(const b of [30,50,100,500,999]){
 const g=start(2,b,{power:true})
 g.powerCards[0]={kind:'budget',used:false}
 const amount=Math.max(1,Math.round(b*.05))
 assert.equal(view(g,-1).power.bonus,amount)
 assert.equal(step(g,-1,'power'),undefined)
 assert.equal(view(g).teams[0].money,b+amount)
 assert.equal(view(g).teams[1].money,b)
 const g2=start(2,b,{mode:'reverse',power:true})
 g2.powerCards[0]={kind:'refund',used:false}
 const now=100000,price=reversePrice(g2,now)
 // A legal fee at a low budget may require waiting until the price reaches €1M.
 const at=price>view(g2,-1,now).teams[0].max?130000:now,fee=reversePrice(g2,at)
 assert.equal(step(g2,-1,'claim',{amount:fee},at),undefined)
 const cap=Math.max(1,Math.round(b*.07));assert.equal(view(g2,-1).power.cashbackCap,cap)
 const cash=view(g2).teams[0].money
 assert.equal(step(g2,-1,'power',{name:g2.log[0].name},at),undefined)
 assert.equal(view(g2).teams[0].money,cash+Math.min(cap,fee))
}
const g=start(2,100,{wildcard:true})
// Intentionally place a striker in goal; position fit must alter scoring everywhere.
g.log=[{name:'Erling Haaland',pos:'GK',naturalPos:'ST',wildcard:true,rating:94,price:10,seat:0},{name:'Gianluigi Buffon',pos:'GK',rating:97,price:10,seat:1}]
const s=view(g,-1)
assert.equal(s.teams[0].rawScore,94)
assert.equal(s.teams[0].score,94-positionPenalty('ST','GK'))
assert.equal(s.teams[0].playerInfo[0].penalty,23)
assert.equal(matchProfiles(g)[0].roster[0].effective,s.teams[0].score)
assert.ok(isFreeAgentUpgrade(g.log[0],{name:'A natural goalkeeper',pos:'GK',rating:85,price:10},20))
assert.equal(isFreeAgentUpgrade(g.log[1],{name:'A natural goalkeeper',pos:'GK',rating:85,price:10},20),false)
const html=readFileSync('dist/BlindXI.html','utf8'),script=html.split('<script>')[1].split('</script>')[0],nodes={}
const doc={querySelector(s){return nodes[s]??={innerHTML:'',style:{},classList:{add(){},remove(){},toggle(){}},querySelector(){},querySelectorAll(){return[]},setAttribute(){},showModal(){},close(){}}},querySelectorAll(){return[]},addEventListener(){}}
const ctx=vm.createContext({document:doc,window:{},location:{protocol:'file:'},URLSearchParams,crypto,console,localStorage:{getItem(){},setItem(){}},setTimeout(){},clearTimeout(){},setInterval(){},clearInterval(){},matchMedia(q){return {matches:q.includes('600px')}}})
const run=s=>vm.runInContext(s,ctx);run(script);run('localPlay()')
run(`game=fresh(['Alpha','Bravo','Charlie','Delta'],true,100,'4-3-3',false,{wildcard:true});game.linked=true;role=2;code='REFINE';render(view(game,2))`)
assert.match(nodes['#arena'].innerHTML,/data-team-seat="2" data-squad-order="0"/)
assert.match(nodes['#arena'].innerHTML,/data-squad-pitch hidden/)
assert.match(nodes['#arena'].innerHTML,/data-squad-list >/)
assert.ok(nodes['#arena'].innerHTML.includes('Your budget'))
assert.ok(!nodes['#arena'].innerHTML.includes('data-act="auctionPause"'))
run("role=-1;render(view(game,-1))")
assert.ok(nodes['#arena'].innerHTML.includes('data-act="auctionPause"'))
run("action(game,-1,{type:'pause',rev:game.revision});render(view(game,-1))")
assert.ok(nodes['#arena'].innerHTML.includes('Auction paused'))
assert.ok(!nodes['#arena'].innerHTML.includes('data-act="bid"'))
console.log('PASS: host-only pause/resume, timer and price freeze, 2–4 managers, moderator transfer, rematch reset, proportional powers, effective XI ratings, natural-position upgrade, mobile own-first list and controls')
