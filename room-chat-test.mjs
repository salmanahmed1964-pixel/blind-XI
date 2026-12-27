import assert from 'node:assert/strict'
import {createLobby,createSoloQuiz,action,view} from './dist/engine.mjs'
const stickers=['var','bus','bargain','bottle','topbins','redcard']
for(const gameMode of ['auction','higher-lower','career-journey']){
 for(const players of [2,3,4]){
  const g=createLobby(players,100,{gameMode})
  const present=g.teams.map(()=>true)
  const send=(role,type,rest={},now=20000)=>action(g,role,{type,rev:g.revision,ready:true,present,...rest},now)
  const epoch=view(g,-1).chat.epoch,rev=g.revision
  assert.equal(send(1,'roomChat',{name:'<img onerror=alert(1)>',amount:epoch,seat:0}),undefined)
  assert.equal(view(g).chat.messages[0].seat,1)
  assert.equal(view(g).chat.messages[0].text,'<img onerror=alert(1)>')
  assert.equal(view(g).rev,rev)
  assert.ok(send(-2,'roomChat',{name:'spectator',amount:epoch}))
  assert.ok(send(1,'roomReact',{name:'var',amount:epoch},20010))
  assert.ok(send(1,'roomChat',{name:'x'.repeat(181),amount:epoch},22000))
  assert.ok(send(1,'roomReact',{name:'bad',amount:epoch},22000))
  assert.ok(send(1,'roomChat',{name:'offline',amount:epoch,present:present.map((v,i)=>i!==1)},22000))
  for(let i=0;i<players;i++)assert.equal(send(i||-1,'lobbyReady',{name:String(epoch),amount:1}),undefined)
  assert.equal(send(-1,'start'),undefined)
  const startedRev=g.revision
  assert.equal(view(g).lobby,null)
  for(let i=0;i<stickers.length;i++)assert.equal(send(1,'roomReact',{name:stickers[i],amount:epoch},23000+i*1000),undefined)
  assert.equal(view(g).chat.messages.length,7)
  assert.equal(view(g).rev,startedRev)
  assert.equal(view(g,-2).chat.seq,7)
  assert.equal(send(-1,'roomChat',{name:'Game chat!',amount:epoch},30000),undefined)
  assert.equal(view(g,1).chat.messages.at(-1).text,'Game chat!')
  assert.equal(send(-1,'reset',{},31000),undefined)
  assert.equal(view(g).chat.messages.length,8)
  assert.ok(view(g).chat.epoch>epoch)
  assert.ok(send(1,'roomChat',{name:'stale',amount:epoch},32000))
  const newEpoch=view(g).chat.epoch
  for(let i=0;i<55;i++)assert.equal(send(1,'roomChat',{name:'Message '+i,amount:newEpoch},33000+i*1000),undefined)
  assert.equal(view(g).chat.messages.length,50)
  assert.equal(view(g).chat.messages.at(-1).text,'Message 54')
 }
}
for(const mode of ['higher-lower','career-journey']){const g=createSoloQuiz(mode);assert.equal(view(g).chat,null);assert.ok(action(g,-1,{type:'roomChat',name:'no',amount:1,present:[true]}))}
console.log('PASS: room chat across three modes, 2–4 managers, all six emoji IDs, authenticated senders, spectator read-only, bounded history, rematches, cooldown and independent revision')
