import assert from 'node:assert/strict'
import {pool,clueOptions,fresh,createLobby,action,view} from './dist/engine.mjs'
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
const counts={};let total=0
for(const player of pool){
 const clues=clueOptions(player), texts=clues.map(c=>c[2])
 assert.ok(clues.length>=9&&clues.length<=10,player[1])
 assert.equal(new Set(texts.map(norm)).size,clues.length,player[1])
 assert.ok(texts.every(t=>t.trim()&&!norm(t).includes(norm(player[1]))),player[1])
 for(let tier=0;tier<3;tier++)assert.ok(clues.filter(c=>c[0]===tier).length>=2,player[1]+' tier '+tier)
 counts[clues.length]=(counts[clues.length]||0)+1;total+=clues.length
}
let g=fresh(),before=structuredClone(g.hintPlan)
assert.equal(Object.keys(before).length,pool.length)
// The same state supplies the same clues to all managers, including a reconnect.
for(let i=0;i<4;i++)assert.deepEqual(view(g,i).hints,view(g,-1).hints)
assert.deepEqual(view(JSON.parse(JSON.stringify(g))).hints,view(g).hints)
assert.equal(view(g).hints.length,1);assert.ok(!Object.hasOwn(view(g),'hintPlan'))
const original=g.bags.GK[0].slice(3,6)
for(let i=0;i<10;i++){
 assert.ok(!action(g,-1,{type:'bid',seat:i%2,rev:g.revision}))
 if(i===4||i===9){assert.ok(!action(g,-1,{type:'hint',rev:g.revision}));assert.deepEqual(view(g).hints,original.slice(0,i===4?2:3))}
}
assert.ok(!action(g,-1,{type:'reset',rev:g.revision}))
for(const p of pool){assert.equal(g.hintPlan[p[1]].length,3);assert.ok(g.hintPlan[p[1]].every(x=>!before[p[1]].includes(x)),p[1])}
let lobby=createLobby(4,100),plan=structuredClone(lobby.hintPlan)
assert.ok(!action(lobby,-1,{type:'formation',name:'4-4-2',ready:true,rev:lobby.revision}))
assert.deepEqual(lobby.hintPlan,plan)
lobby.teams.forEach((_,i)=>assert.equal(action(lobby,i||-1,{type:'lobbyReady',name:String(view(lobby).lobby.epoch),amount:1,present:lobby.teams.map(()=>true)}),undefined))
assert.ok(!action(lobby,-1,{type:'start',ready:true,rev:lobby.revision}))
assert.deepEqual(lobby.hintPlan,plan)
for(const p of Object.values(lobby.bags).flat())assert.deepEqual(p.slice(3,6),plan[p[1]])
// Distinct rooms are randomized, not globally fixed to one clue set.
const distinct=new Set(Array.from({length:12},()=>JSON.stringify(fresh().hintPlan)))
assert.equal(distinct.size,12)
console.log('PASS: '+pool.length+' players, '+total+' distinct per-player clue options, '+JSON.stringify(counts)+'; randomized rounds, synchronized views, refresh, price unlocks and formation stability')
