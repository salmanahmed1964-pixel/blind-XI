import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {headlessFixture,headlessLeague,prepareMatchSimulation,prepareAnimatedMatchSimulation,formationLayout,pool,hmBattle,chemistrySummary,matchProfiles} from './dist/engine.mjs'
const data=JSON.parse(read('match-calibration.json','utf8')),hold=data.openfootball.holdout,sb=data.statsbomb.totals,matchCount=data.statsbomb.sampleMatches
const checkNear=(actual,target,tol,label)=>assert.ok(Math.abs(actual-target)<=tol,label+': '+actual+' vs '+target+' ± '+tol)
const profile=(seat,r,quick)=>({name:'Manager '+seat,seat,attack:r,midfield:r,defense:r,keeper:r,chemistry:10,front:quick?1:3,mid:quick?1:3,back:quick?2:4,roster:(quick?['ST','CM','CB','CB','GK']:['ST','LW','RW','CM','CM','CM','LB','CB','CB','RB','GK']).map((pos,i)=>({name:'Player '+seat+'-'+i,pos,rating:r,effective:r}))})
function validate(f,profiles,minutes){
 assert.equal(f.minutes,minutes)
 const score=[0,0]
 let lastMinute=0
 for(const e of f.events){
  assert.ok(e.minute>=lastMinute&&e.minute<=minutes&&e.minute>=1);lastMinute=e.minute
  assert.ok(profiles[e.side].roster.some(p=>p.name===e.player),JSON.stringify(e))
  if(e.type==='goal'){score[e.side]++;assert.deepEqual(e.score,score);if(e.assist)assert.ok(profiles[e.side].roster.some(p=>p.name===e.assist))}
 }
 assert.deepEqual([f.x,f.y],score)
 assert.equal(f.stats[0].possession+f.stats[1].possession,100)
 for(const [i,t] of f.stats.entries()){
  assert.equal(t.goals,score[i]);assert.ok(t.goals<=t.onTarget&&t.onTarget<=t.shots)
  assert.equal(f.stats[1-i].saves,t.onTarget-t.goals);assert.ok(t.completed<=t.passes);assert.ok(Number.isFinite(t.xg)&&t.xg>=0)
  const players=f.playerStats[i];assert.equal(players.length,profiles[i].roster.length)
  for(const key of ['goals','shots','passes','completed','saves','tackles','yellow','red'])assert.equal(players.reduce((s,p)=>s+p[key],0),t[key],key)
  assert.equal(players.reduce((s,p)=>s+p.assists,0),f.events.filter(e=>e.type==='goal'&&e.side===i&&e.assist).length)
  for(const eventType of ['yellow','red'])assert.equal(f.events.filter(e=>e.type===eventType&&e.side===i).length,t[eventType])
  assert.ok(players.every(p=>p.matchRating>=3&&p.matchRating<=10))
 }
}
function sample(quick,diff,n=1800,chemDelta=0){
 const A={...profile(0,90,quick),chemistry:10+chemDelta},B=profile(1,90-diff,quick),format=quick?'Quick Draft':'Classic XI'
 const totals={goals:0,draw:0,nil:0,win:0,loss:0,clean:0,shots:0,xg:0,passes:0,completed:0,onTarget:0,fouls:0,yellow:0,red:0,corners:0}
 for(let i=1;i<=n;i++){
  const f=headlessFixture(A,B,Math.imul(i,2654435761),format)
  validate(f,[A,B],quick?40:90)
  totals.goals+=f.x+f.y;totals.win+=+(f.x>f.y);totals.loss+=+(f.x<f.y);totals.draw+=+(f.x===f.y);totals.nil+=+(f.x===0&&f.y===0);totals.clean+=(+(f.x===0)+ +(f.y===0))/2
  for(const side of f.stats)for(const k of ['shots','xg','passes','completed','onTarget','fouls','yellow','red','corners'])totals[k]+=side[k]
 }
 const result=Object.fromEntries(Object.entries(totals).map(([k,v])=>[k,v/n]));result.passAccuracy=totals.completed/totals.passes
 console.log(format,diff+' OVR advantage, +'+chemDelta+' chemistry',JSON.stringify(Object.fromEntries(Object.entries(result).map(([k,v])=>[k,+v.toFixed(3)]))))
 return result
}
for(const quick of [false,true]){
 const equal=sample(quick,0),small=sample(quick,4),large=sample(quick,8)
 checkNear(equal.win,equal.loss,.06,'Neutral venue symmetry')
 const chemistry30=sample(quick,0,1600,30),chemistry60=sample(quick,0,1600,60)
 assert.ok(chemistry30.win>equal.win+.07&&chemistry60.win>chemistry30.win+.05,'Historical chemistry must substantially improve winning chances')
 assert.ok(chemistry60.loss>=.025&&chemistry60.win<.97,'Chemistry does not guarantee a win')

 assert.ok(equal.win<small.win&&small.win<large.win&&large.win>.60&&large.win<.95&&large.loss>.02,'Higher OVR improves odds but allows upsets')
 if(!quick){
  checkNear(equal.goals,hold.goalsPerGame,.30,'Held-out goals')
  checkNear(equal.draw,hold.drawRate,.06,'Held-out draws')
  checkNear(equal.nil,hold.nilNilRate,.03,'Held-out nil-nil')
  checkNear(equal.clean,hold.cleanSheetRate,.05,'Held-out clean sheets')
  checkNear(equal.shots,sb.shots/matchCount,2,'StatsBomb shot count')
  checkNear(equal.xg,sb.xg/matchCount,.35,'StatsBomb xG')
  checkNear(equal.onTarget,sb.onTarget/matchCount,1.5,'StatsBomb shots on target')
  checkNear(equal.passAccuracy,sb.completed/sb.passes,.03,'StatsBomb pass accuracy')
  checkNear(equal.fouls,sb.fouls/matchCount,4,'StatsBomb fouls')
  checkNear(equal.corners,sb.corner/matchCount,2.5,'StatsBomb corners')
 }else checkNear(equal.goals,data.futsal.knockout.mean,1.3,'Approximate small-sided goal comparator')
}
// Verified historical links: different eras, no teammate overlap required.
const chem=(...names)=>chemistrySummary(names.map(name=>({name})),5)
const clubOnly=chem('Peter Schmeichel','Bruno Fernandes') // Manchester United, different eras and nations
const nationOnly=chem('Djalma Santos','Alisson Becker') // Brazil, different eras
const both=chem('Pelé','Neymar') // Santos and Brazil, eras apart
const none=chem('Jordan Pickford','Pelé')
assert.equal(clubOnly.clubLinks,1);assert.equal(clubOnly.nationLinks,0)
assert.equal(nationOnly.clubLinks,0);assert.equal(nationOnly.nationLinks,1)
assert.equal(clubOnly.chemistry,nationOnly.chemistry)
assert.equal(both.doubleLinks,1);assert.ok(both.chemistry>clubOnly.chemistry)
assert.equal(none.chemistry,0)
assert.equal(chem('Ronaldo Nazário','Cody Gakpo').clubLinks,1) // PSV vs PSV Eindhoven
assert.equal(chem('Frank Lampard','Jarrod Bowen').doubleLinks,1) // West Ham vs West Ham United
assert.equal(chem('Fabio Cannavaro','Riyad Mahrez').clubLinks,0) // different Al-Ahli clubs
assert.equal(chem('Joe Hart','Kieran Trippier').doubleLinks,1) // Burnley in existing journey histories
const allLinked=chem('Pelé','Neymar','Djalma Santos','Alisson Becker','Cafu')
assert.equal(allLinked.chemistry,100)
assert.ok(allLinked.connectedPlayers===5)
const joined=chemistrySummary(['Pelé','Neymar'].map(name=>({name})),11)
assert.ok(joined.chemistry<both.chemistry,'Unfilled roster slots cannot artificially maximize chemistry')
const an=profile(0,90,false),bn=profile(1,90,false)
assert.equal(hmBattle(an,bn).score,0)
const weights=hmBattle(an,bn).components
assert.equal(weights.reduce((n,c)=>n+c.weight,0),100)
for(const [key,field,delta] of [['attack','attack',4],['midfield','midfield',4],['defense','defense',4],['keeper','keeper',4],['chemistry','chemistry',20]]){
 const updated=hmBattle({...an,[field]:an[field]+delta},bn)
 assert.ok(updated.score>0&&updated.components.find(c=>c.key===key).contribution>0)
}
console.log('PASS cross-era club/nationality links, equivalent link types, double links, chemistry saturation and weighted positional battles')
// Independent neutral venue scoreline benchmark using Penaltyblog's documented
// Dixon-Coles low-score correction. This does not alter the simulated score.
const lambda=data.openfootball.training.goalsPerGame/2,rho=data.openfootball.dixonColesReference.rho
const pois=[Math.exp(-lambda)];for(let i=1;i<=20;i++)pois.push(pois[i-1]*lambda/i)
let mass=0,draw=0,mean=0
for(let x=0;x<pois.length;x++)for(let y=0;y<pois.length;y++){
 const tau=x===0&&y===0?1-lambda*lambda*rho:x===0&&y===1?1+lambda*rho:x===1&&y===0?1+lambda*rho:x===1&&y===1?1-rho:1
 const p=pois[x]*pois[y]*tau;mass+=p;draw+=p*(x===y);mean+=p*(x+y)
}
checkNear(mass,1,1e-8,'Dixon-Coles normalized score grid')
console.log('Penaltyblog-style independent reference', {mean:mean/mass,draw:draw/mass,holdout:hold.drawRate})
for(const formation of ['4-3-3','4-4-2','4-2-4','4-5-1','3-5-2','5-3-2','2-1-1']){
 const used=new Set(),order=formationLayout(formation),log=Array.from({length:4},(_,seat)=>order.map(pos=>{
  const p=pool.find(p=>p[0]===pos&&!used.has(p[1]));assert.ok(p);used.add(p[1]);return {seat,pos,name:p[1],rating:p[2],price:1}
 })).flat()
 const room={formation,teams:['A','B','C','D'],log,order:log.map(p=>p.pos),duel:true,revision:1,phase:'results'}
 const m=prepareMatchSimulation(room,()=>.4321)
 const prior=structuredClone(room);prior.log[0].naturalPos='GK';prior.log[0].wildcard=true
 assert.deepEqual(matchProfiles(prior),matchProfiles(room))
 // Actual signed rosters and six fixtures in a four-manager league.
 assert.equal(m.version,4);assert.equal(m.engine,'headless-2');assert.ok(m.profiles.every(p=>!Object.hasOwn(p,'positionFit')&&p.roster.every(r=>r.rating===r.effective)));assert.equal(m.fixtures.length,6);assert.equal(m.table.length,4)
 for(const f of m.fixtures)validate(f,[m.profiles[f.a],m.profiles[f.b]],formation==='2-1-1'?40:90)
 assert.deepEqual(m,prepareMatchSimulation(room,()=>.4321));assert.ok(m.table.every(t=>t.played===3&&t.w+t.d+t.l===3&&t.pts===3*t.w+t.d))
 assert.equal(m.table.reduce((n,t)=>n+t.gf,0),m.table.reduce((n,t)=>n+t.ga,0))
 assert.ok(Buffer.byteLength(JSON.stringify(m))<100000,'Bounded compact stored report')
 console.log('PASS signed roster',formation,Buffer.byteLength(JSON.stringify(m))+' bytes')
}
// Verify that the legacy worker resolves old seed manifests without changing
// their engine or adding animation frames to the shared report.
const oldFormation='2-1-1',used=new Set()
const oldLog=Array.from({length:2},(_,seat)=>formationLayout(oldFormation).map(pos=>{const p=pool.find(p=>p[0]===pos&&!used.has(p[1]));used.add(p[1]);return {seat,pos,name:p[1],rating:p[2],price:1}})).flat()
const oldManifest=prepareAnimatedMatchSimulation({formation:oldFormation,teams:['A','B'],log:oldLog},()=>.17)
let legacyResponse
const self={postMessage:d=>{legacyResponse=d}}
new Function('self',read('match-engine.bundle.js','utf8')+'\n'+read('legacy-headless-worker.js','utf8'))(self)
self.onmessage({data:oldManifest})
assert.equal(legacyResponse.error,undefined)
assert.equal(legacyResponse.result.version,3)
assert.equal(legacyResponse.result.legacyResolved,true)
assert.ok(!Object.hasOwn(legacyResponse.result.fixtures[0],'frames'))
console.log('PASS results-only calibration, deterministic fixtures, event/accounting invariants, strength sensitivity, mini-league and archive separation')
