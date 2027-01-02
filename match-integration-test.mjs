import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {pool,formationLayout,matchProfiles,prepareAnimatedMatchSimulation,action,view} from './dist/engine.mjs'
const engine=new Function(read('match-engine.bundle.js','utf8')+'\nreturn BlindXIEngine')()
function finished(n,formation){
 const used=new Set(),order=formationLayout(formation);
 let log=Array.from({length:n},(_,seat)=>order.map(pos=>{
  const p=pool.find(p=>p[0]===pos&&!used.has(p[1]));assert.ok(p);used.add(p[1]);
  return {seat,pos,name:p[1],rating:90-seat,price:1};
 })).flat();
 return {formation,teams:Array.from({length:n},(_,i)=>'Manager '+(i+1)),log,order:log.map(p=>p.pos),duel:true,revision:1,phase:'results'};
}
const toTeam=(p,id)=>({id,name:p.name,short:'M'+(id+1),formation:p.formation,atk:p.attack,mid:p.midfield,def:p.defense,keeper:p.keeper,fit:p.positionFit,chem:p.chemistry,roster:p.roster});
for(const formation of ['4-3-3','4-4-2','4-2-4','4-5-1','3-5-2','5-3-2','2-1-1']){
 const g=finished(4,formation),m=prepareAnimatedMatchSimulation(g,()=>.3456);
 assert.equal(m.version,3);assert.equal(m.fixtures.length,6);
 const f=m.fixtures[0],A=toTeam(m.profiles[f.a],f.a),B=toTeam(m.profiles[f.b],f.b);
 const match=engine.runMatch(A,B,f.seed,m.format);
 assert.equal(match.roster.length,formation==='2-1-1'?10:22);
 for(let i=0;i<2;i++){
  const names=match.roster.filter(p=>p.side===i).map(p=>p.name).sort();
  assert.deepEqual(names,(i===0?A:B).roster.map(p=>p.name).sort(),formation);
 }
 assert.equal(match.score.reduce((a,b)=>a+b),match.events.filter(e=>e.rawType==='goal').length);
 if(formation==='2-1-1'){
  const other=engine.runMatch(A,B,f.seed,m.format);
  assert.deepEqual(match.score,other.score);
  assert.deepEqual(match.frames,other.frames);
  assert.deepEqual(match.events,other.events);
 }
 console.log('PASS',formation,m.format,match.score,match.roster.length,'actual signed players');
}
const room=finished(2,'2-1-1');
const a=prepareAnimatedMatchSimulation(room,()=>.13),b=prepareAnimatedMatchSimulation(room,()=>.13);
assert.deepEqual(a,b);
assert.ok(a.profiles.every(p=>p.roster.every(r=>room.log.some(l=>l.name===r.name))));
console.log('PASS deterministic room fixtures and replay inputs')
