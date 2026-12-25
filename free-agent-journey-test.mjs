import assert from 'node:assert/strict'
import {createLobby,createSoloQuiz,action,view,journeyMatches,freeAgentPrice,isFreeAgentUpgrade,advanceClock,poolFor} from './dist/engine.mjs'
const beckham={name:'David Beckham',aliases:['beckham']}
for(const input of ['David Beckham','david beckam','Beckhm','Bekhm','Beckahm','BECKHAM','Beck-ham'])assert.ok(journeyMatches(beckham,input),input)
for(const input of ['Bkhm','David Villa','Berbatov','Messi',''])assert.ok(!journeyMatches(beckham,input),input)
assert.ok(journeyMatches({name:'Zlatan Ibrahimović',aliases:['zlatan','ibrahimovic']},'Ibrahmovc'))
assert.ok(!journeyMatches({name:'Zlatan Ibrahimović',aliases:['zlatan','ibrahimovic']},'Ibrhmvc'))
assert.ok(journeyMatches({name:'Ronaldo Nazário',aliases:['r9','ronaldo']},'R9'))
assert.ok(!journeyMatches({name:'Ronaldo Nazário',aliases:['r9','ronaldo']},'R8'))
const step=(g,seat,type,extra={},now=100000)=>action(g,seat||-1,{type,seat,rev:g.revision,ready:true,present:g.teams.map(()=>true),...extra},now)
for(const count of [1,2,3,4]){
 const g=count===1?createSoloQuiz('career-journey'):createLobby(count,100,{gameMode:'career-journey'})
 if(count!==1){g.linked=true;for(let i=0;i<count;i++)assert.equal(step(g,i,'lobbyReady',{amount:1,name:String(g.lobbyState.epoch)}),undefined);assert.equal(step(g,0,'start'),undefined)}
 const j=g.journey,seat=count-1
 j.questions[j.round]={...beckham,nation:'England',position:'Midfielder',clubs:['Manchester United','Real Madrid','AC Milan','Paris Saint-Germain']}
 const token=j.id+':'+j.round,now=j.deadline-5000
 assert.equal(step(g,seat,'journeyGuess',{name:'Bkhm',amount:token},now),undefined)
 assert.equal(view(g,seat||-1).journey.wrong,1)
 assert.equal(j.scores[seat],0)
 assert.ok(step(g,seat,'journeyGuess',{name:'Bekhm',amount:token},now+100))
 assert.equal(step(g,seat,'journeyGuess',{name:'Bekhm',amount:token},now+1900),undefined)
 assert.equal(j.scores[seat],1);assert.equal(j.winner,seat)
 assert.equal(view(g,seat||-1).journey.answer,'David Beckham')
 assert.ok(step(g,0,'journeyGuess',{name:'Beckham',amount:token},now+2000))
}
const tiers=[[80,10],[85,15],[90,25],[93,35],[95,45],[98,60],[99,65]]
for(const budget of [11,50,100,200,999])for(const [rating,pct] of tiers)assert.equal(freeAgentPrice(rating,budget),Math.max(1,Math.round(budget*pct/100)))
for(const n of [2,3,4])for(const market of [false,true]){
 const g=createLobby(n,200,{mode:'reverse',market});g.linked=true
 for(let i=0;i<n;i++)assert.equal(step(g,i,'lobbyReady',{amount:1,name:String(g.lobbyState.epoch)}),undefined)
 assert.equal(step(g,0,'start'),undefined)
 for(let lot=0;lot<n*11;lot++){
  const now=g.reverse.startedAt+30000
  const s=view(g),seat=s.teams.findIndex(t=>t.naturalOpen)
  assert.equal(step(g,seat,'claim',{amount:1},now),undefined)
  if(lot<n*11-1)assert.equal(step(g,0,'next',{},now),undefined)
 }
 assert.equal(view(g).teams.every(t=>t.players.length===11),true)
 if(!market){assert.equal(view(g).marketCandidates.length,0);continue}
 const original=structuredClone(view(g).teams),sold=new Set(g.log.map(p=>p.name))
 const listing=view(g).marketCandidates
 assert.ok(listing.length>=5&&listing.length<=10)
 assert.ok(listing.every(p=>!sold.has(p.name)&&p.price===freeAgentPrice(p.rating,200)))
 assert.deepEqual(view(g,-1).marketCandidates,view(g,1).marketCandidates)
 const passed=new Set()
 while(g.phase==='market'){
  const s=view(g),i=s.marketTurn,t=s.teams[i]
  assert.ok(!passed.has(i));passed.add(i)
  const options=t.players.flatMap(give=>s.marketCandidates.filter(want=>isFreeAgentUpgrade(give,want,t.money)).map(want=>({give,want})))
  assert.ok(options.length)
  const {give,want}=options[0],other=(i+1)%n,opponent=s.teams[other].players[0]
  const names=o=>JSON.stringify(o)
  assert.ok(step(g,i,'marketSign',{name:names({give:give.name,want:opponent.name})}))
  assert.ok(step(g,i,'marketSign',{name:names({give:opponent.name,want:want.name})}))
  assert.ok(step(g,other,'marketSign',{name:names({give:give.name,want:want.name})}))
  const before=structuredClone(s.teams)
  assert.equal(step(g,i,'marketSign',{name:names({give:give.name,want:want.name})}),undefined)
  const after=view(g)
  assert.equal(after.teams[i].money,before[i].money-want.price)
  assert.equal(after.teams[i].players.length,11)
  assert.equal(after.teams[i].score,before[i].score+want.rating-give.rating)
  assert.ok(!after.marketCandidates.some(p=>p.name===want.name||p.name===give.name))
  for(let k=0;k<n;k++)if(k!==i)assert.deepEqual(after.teams[k].players,before[k].players)
  assert.ok(step(g,i,'marketSign',{name:names({give:give.name,want:want.name})}))
 }
 assert.equal(view(g).phase,'results')
 assert.ok(view(g).teams.every((t,i)=>t.money<=original[i].money))
}
console.log('PASS: premium tiers, optional free agents, one upgrade, no steals/refunds, solo and multiplayer typo tolerance')
