import assert from 'node:assert/strict'
import {pool,matchData,legacyMatchProfiles as matchProfiles,matchFactors,positionPenalty,simulateMatches,formationLayout,fresh,action,view} from './dist/engine.mjs'
const records=new Map(matchData.map(p=>[p[0],p]))
assert.equal(records.size,pool.length)
assert.ok(pool.every(p=>records.get(p[1])?.[1]&&records.get(p[1])?.[2]))
assert.equal(positionPenalty('ST','ST'),0)
assert.ok(positionPenalty('LW','ST')<positionPenalty('CB','ST'))
assert.ok(positionPenalty('GK','ST')>positionPenalty('CB','ST'))
const rngSeed=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
function setup(n=2,formation='4-3-3',ratings=[90,87,88,89]){
 const order=formationLayout(formation),used=new Set()
 const log=Array.from({length:n},(_,seat)=>order.map(pos=>{
  const p=pool.find(p=>p[0]===pos&&!used.has(p[1]));assert.ok(p)
  used.add(p[1]);return {seat,pos,name:p[1],rating:ratings[seat],price:1}
 })).flat()
 return {formation,log,order:log.map(p=>p.pos),teams:Array.from({length:n},(_,i)=>'Manager '+(i+1)),revision:0,duel:true}
}
const g=setup()
// Club/nation overlap must contribute only when there is an actual known shared link.
const pair={formation:'4-3-3',teams:['Linked','Unlinked'],log:[
 {seat:0,name:'Lionel Messi',pos:'RW',rating:98},{seat:0,name:'Neymar',pos:'LW',rating:95},
 {seat:1,name:'Jordan Pickford',pos:'GK',rating:87},{seat:1,name:'Djalma Santos',pos:'RB',rating:94}
]}
const [linked,unlinked]=matchProfiles(pair)
assert.equal(linked.clubLinks,1);assert.equal(linked.nationLinks,0);assert.equal(linked.chemistry,80)
assert.equal(unlinked.chemistry,0)
const profiles=matchProfiles(g)
assert.equal(profiles[0].positionFit,100)
const wrong=structuredClone(g);wrong.log[0].naturalPos='GK';wrong.log[0].wildcard=true
assert.ok(matchProfiles(wrong)[0].attack<profiles[0].attack)
assert.ok(matchProfiles(wrong)[0].positionFit<100)
// Legacy tactical choices are ignored; identical seed and squads produce
// identical match stats and analysis with or without the saved values.
const old=structuredClone(g);old.matchTactics=['press','counter']
assert.deepEqual(matchProfiles(old),profiles)
assert.deepEqual(simulateMatches(old,rngSeed(72)),simulateMatches(g,rngSeed(72)))
assert.deepEqual(matchFactors({...profiles[0],tactic:'counter'},{...profiles[1],tactic:'press'}),matchFactors(profiles[0],profiles[1]))
assert.deepEqual(matchFactors(profiles[0],profiles[1]).components.map(c=>c.key),['attack','midfield','chemistry','shape'])
assert.notEqual(matchFactors(profiles[0],profiles[1]).components.find(c=>c.key==='shape').value,matchFactors({...profiles[0],front:4,mid:2},profiles[1]).components.find(c=>c.key==='shape').value)
let wins=0,upsets=0,draws=0
const rng=rngSeed(12)
for(let i=0;i<3000;i++){const f=simulateMatches(g,rng).fixtures[0];if(f.x>f.y)wins++;else if(f.x<f.y)upsets++;else draws++}
assert.ok(wins>upsets&&upsets>200&&draws>100,[wins,upsets,draws].join(','))
for(const n of [2,3,4])for(const formation of ['4-3-3','4-4-2','4-2-4','4-5-1','3-5-2','5-3-2']){
 const g=setup(n,formation)
 for(let i=0;i<60;i++){
  const sim=simulateMatches(g,rng)
  assert.equal(sim.fixtures.length,n*(n-1)/2)
  for(const f of sim.fixtures){
   const [a,b]=f.stats
   assert.equal(a.possession+b.possession,100)
   assert.equal(a.goals,f.x);assert.equal(b.goals,f.y)
   assert.equal(a.saves,b.onTarget-b.goals);assert.equal(b.saves,a.onTarget-a.goals)
   for(const [s,p] of [[a,sim.profiles[f.a]],[b,sim.profiles[f.b]]]){
    assert.ok(s.shots>=s.onTarget&&s.onTarget>=s.goals&&s.goals>=0)
    assert.ok(s.xg>0&&s.xg<=s.shots)
    assert.equal(s.scorers.length,s.goals)
    assert.ok(s.scorers.every(n=>p.roster.some(p=>p.name===n)))
   }
   assert.ok(f.reasons.length>=2)
  }
  assert.ok(sim.table.every(t=>t.played===n-1&&t.pts===3*t.w+t.d&&t.played===t.w+t.d+t.l))
  assert.equal(sim.table.reduce((sum,t)=>sum+t.gf-t.ga,0),0)
 }
}
console.log('PASS: '+pool.length+' player records; club and nation links, position suitability, legacy tactics ignored, formation effects, scorecard consistency, 2–4 managers, six formations; 90 vs 87:',{wins,upsets,draws})
