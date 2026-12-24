import assert from 'node:assert/strict'
import {createLobby,view,action,clearLobbyReady} from './dist/engine.mjs'
for(const gameMode of ['auction','higher-lower','career-journey']){
 for(const n of [2,3,4]){
  const g=createLobby(n,100,{gameMode})
  const present=g.teams.map(()=>true),send=(role,type,rest={},now=20000)=>action(g,role,{type,rev:g.revision,ready:true,present,...rest},now)
  const flag=(i,amount=1,extra={})=>send(i||-1,'lobbyReady',{name:String(view(g).lobby.epoch),amount,...extra})
  assert.ok(send(-1,'start'))
  assert.ok(send(1,'lobbyReady',{name:'bad',amount:1}))
  assert.equal(flag(0),undefined)
  assert.ok(send(-1,'start'))
  assert.equal(flag(1,1,{seat:0}),undefined)
  assert.equal(view(g).lobby.ready[1],true)
  assert.equal(flag(1,0),undefined)
  assert.ok(send(-1,'start'))
  assert.equal(flag(1),undefined)
  assert.equal(clearLobbyReady(g,1),true)
  assert.equal(view(g).lobby.ready[1],false)
  assert.ok(flag(1,1,{present:present.map((v,i)=>i!==1)}))
  const epoch=view(g).lobby.epoch,rev=g.revision
  assert.equal(send(1,'lobbyChat',{name:'<b>Hi</b>',amount:epoch,seat:0}),undefined)
  assert.equal(g.revision,rev)
  assert.equal(view(g,1).lobby.messages[0].seat,1)
  assert.ok(send(1,'lobbyReact',{name:'⚽',amount:epoch},20001))
  assert.ok(send(1,'lobbyChat',{name:'x'.repeat(181),amount:epoch},22000))
  assert.ok(send(1,'lobbyReact',{name:'not emoji',amount:epoch},22000))
  assert.equal(send(1,'lobbyReact',{name:'⚽',amount:epoch},22000),undefined)
  assert.equal(view(g).lobby.seq,2)
  for(let i=0;i<n;i++)flag(i)
  if(gameMode==='auction'){
   assert.equal(send(-1,'formation',{name:'4-4-2'}),undefined)
   assert.ok(view(g).lobby.ready.every(x=>!x))
   assert.ok(send(-1,'start'))
   assert.ok(send(1,'lobbyReady',{name:String(epoch),amount:1}))
   for(let i=0;i<n;i++)flag(i)
  }
  assert.ok(send(-1,'start',{ready:false}))
  assert.equal(send(-1,'start'),undefined)
  assert.equal(view(g).lobby,null)
  assert.ok(send(1,'lobbyChat',{name:'too late',amount:epoch},25000))
  assert.equal(send(-1,'reset'),undefined)
  assert.ok(view(g).lobby.ready.every(x=>!x))
  assert.equal(view(g).lobby.messages.length,2)
  assert.ok(view(g).lobby.epoch>epoch)
 }
}
console.log('PASS: all lobby modes, independent chat sequence, role ownership, rate limits, stale ready epochs, formation and rematch reset, readiness start gate')
