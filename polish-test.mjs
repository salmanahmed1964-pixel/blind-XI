import assert from 'node:assert/strict'
import {createLobby,view,action} from './dist/engine.mjs'
const readyAll=g=>g.teams.forEach((_,i)=>assert.equal(action(g,i||-1,{type:'lobbyReady',name:String(view(g).lobby.epoch),amount:1,present:g.teams.map(()=>true)}),undefined))
for(const count of [2,3,4]){
 for(const mode of ['classic','reverse']){
  const g=createLobby(count,100,{mode})
  const send=(role,type,data={},time=Date.now())=>action(g,role,{type,rev:g.revision,ready:true,...data},time)
  const t=Date.now()
  assert.ok(send(-1,'react',{seat:0,name:'fire',amount:1},t))
  g.linked=true;readyAll(g);assert.equal(send(-1,'start',{},t),undefined)
  const rev=g.revision,turn=view(g,-1).turn
  assert.equal(send(-1,'react',{seat:0,name:'fire',amount:1},t),undefined)
  for(let i=1;i<count;i++)assert.equal(send(i,'react',{seat:i,name:'clap',amount:1,rev:rev-1},t),undefined)
  const a=view(g,-1),b=view(g,1)
  assert.deepEqual(a.reactions,b.reactions)
  assert.equal(a.reactions.length,count)
  assert.equal(a.reactionSeq,count)
  assert.equal(a.rev,rev);assert.equal(a.turn,turn);assert.equal(a.bid,0)
  assert.ok(send(1,'react',{seat:0,name:'fire',amount:1},t))
  assert.ok(send(-1,'react',{seat:1,name:'fire',amount:1},t))
  assert.ok(send(1,'react',{seat:1,name:'unknown',amount:1},t+2000))
  assert.ok(send(1,'react',{seat:1,name:'goal',amount:2},t+2000))
  assert.ok(send(1,'react',{seat:1,name:'goal',amount:1},t+100))
  assert.equal(send(1,'react',{seat:1,name:'goal',amount:1},t+2000),undefined)
  assert.equal(view(g,1).reactionSeq,count+1)
  assert.equal(g.revision,rev)
  // A bid carrying the pre-reaction revision still succeeds.
  if(mode==='classic'){
   assert.equal(send(-1,'bid',{seat:0,amount:15,rev},t),undefined)
   for(let seat=1;seat<count;seat++)assert.equal(send(seat,'pass',{seat},t),undefined)
  }else assert.equal(send(-1,'claim',{seat:0,amount:30,rev},t),undefined)
  assert.equal(g.sold,true);assert.ok(send(-1,'react',{seat:0,name:'fire',amount:1},t+3000))
  assert.equal(send(-1,'next',{},t+3000),undefined)
  assert.equal(view(g,-1).reactions.length,0)
  assert.equal(send(-1,'reset',{},t+3000),undefined)
  assert.equal(view(g,-1).reactionSeq,0)
 }
}
console.log('PASS: 2–4 manager reactions in both auction modes, ownership/cooldown/lot validation, no bid revision changes, no carryover on next lot or reset')
