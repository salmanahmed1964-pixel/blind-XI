import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const source=readFileSync('dist/party/index.js','utf8').split("import {Server,routePartykitRequest}")[0]
const {doRoomAction,roomSnapshot,roomRole,tickRoom,roomWake,validRoomMessage,ROOM_TTL,PRESENCE_TTL,view,createLobby}=new Function(source+';return {doRoomAction,roomSnapshot,roomRole,tickRoom,roomWake,validRoomMessage,ROOM_TTL,PRESENCE_TTL,view,createLobby}')()
const keys=['A','B','C','D','E','F'].map(k=>k.repeat(26))
const base=1730000000000
let now=base,room
function send(i,type,extra={},live=new Set()){
 const m={type,code:'ABCD',key:keys[i],rev:room?.g.revision,...extra}
 assert.ok(validRoomMessage(m,'ABCD'))
 const result=doRoomAction(room,m,now,live);room=result.record;return result.response
}
function good(...args){const res=send(...args);assert.equal(res.error,undefined,res.error);return res}
function host(mode='classic',options={}){room=null;now=base;return good(0,'host',{lobby:true,players:4,budget:250,options:{mode,...options}})}
function fill(){
 for(let i=1;i<4;i++)assert.equal(good(i,'join').role,i)
 for(let i=0;i<4;i++)good(i,'lobbyReady',{name:String(room.g.lobbyState.epoch),amount:1})
}
function tick(at,live=new Set()){now=at;let out=tickRoom(room,now,live);room=out.record;return out}
assert.ok(!validRoomMessage({type:'bid',code:'ABCD',key:'oops'},'ABCD'))
assert.ok(!validRoomMessage({type:'bid',code:'ABCD',key:keys[0],amount:1.5},'ABCD'))
assert.ok(!validRoomMessage({type:'sync',code:'ABCD',key:keys[0]},'EFGH'))
host('classic',{timer:15,power:true})
assert.equal(send(1,'host',{lobby:true}).collision,true)
assert.equal(send(5,'sync').released,true)
assert.ok(send(0,'start',{ready:true,present:[true,true,true,true]}).error)
fill()
assert.equal(good(4,'watch').role,-2)
assert.ok(send(4,'start').error)
assert.ok(send(5,'join').error)
assert.equal(good(0,'start').state.phase,'auction')
assert.equal(room.g.budget,250)
const initial=room.g.bags[room.g.order[0]][0]
const spectator=roomSnapshot(room,keys[4],now)
assert.equal(spectator.state.power,undefined)
assert.equal(spectator.state.bags,undefined)
assert.equal(spectator.state.hintPlan,undefined)
assert.ok(!JSON.stringify(spectator).includes(keys[0]))
assert.ok(!JSON.stringify(spectator).includes(initial[1]))
for(let i=0;i<4;i++)assert.equal(roomSnapshot(room,keys[i],now).state.power.kind,room.g.powerCards[i].kind)
const first=view(room.g,undefined,now).turn,revision=room.g.revision
assert.ok(send((first+1)%4,'bid',{seat:first,amount:5}).error)
const bid=good(first,'bid',{seat:first,amount:13,rev:revision})
assert.equal(bid.state.bid,13)
assert.ok(send(first,'bid',{seat:first,amount:25,rev:revision}).error)
assert.equal(room.g.bids.length,1)
const persisted=JSON.parse(JSON.stringify(room))
room=persisted
assert.equal(good(0,'sync').state.bid,13)
const deadline=room.g.deadline
assert.equal(roomWake(room,now),deadline)
assert.equal(tick(deadline).clock,true)
assert.ok(room.g.revision>bid.state.rev)
assert.equal(good(1,'sync').role,1)
console.log('PASS: four managers, authenticated seat ownership, hidden cards, stale bids, persistence, server bid timer')

// The disabled mode cannot be selected by a stale or custom client.
for(const format of ['xi','quick']){
 room=null;now=base
 const denied=send(0,'host',{lobby:true,players:4,budget:250,options:{mode:'reverse',format}})
 assert.match(denied.error,/temporarily unavailable/)
 assert.equal(room,null)
 const normal=host('classic',{format})
 assert.equal(normal.state.settings.mode,'classic')
 assert.equal(room.g.order.length,4*(format==='quick'?5:11))
}
console.log('PASS: reverse rooms disabled for new hosts; Classic XI and Quick Draft available')
// Load a reverse room as it existed before the availability flag changed.
host('classic',{timer:15})
room.g=createLobby(4,250,{mode:'reverse',timer:15});room.g.linked=true
room=JSON.parse(JSON.stringify(room))
fill();good(0,'start')
const firstUnlock=roomWake(room,now)
assert.ok(firstUnlock>now&&firstUnlock<room.g.deadline)
assert.equal(tick(firstUnlock).clock,true)
assert.ok(room.g.revealed>=2)
good(0,'pause');const paused=room.g.revision
assert.equal(tick(now+100000,new Set(keys.slice(0,4))).clock,false)
assert.ok(room.g.revision>=paused)
good(0,'resume');assert.ok(room.g.deadline>now)
console.log('PASS: reverse hint alarms, pause and resume')

host('classic',{gameMode:'higher-lower'})
fill();good(0,'start')
const q=room.g.quiz
assert.equal(roomSnapshot(room,keys[1],now).state.quiz.answer,undefined)
const result=good(1,'quizGuess',{name:q.id+':0',amount:1})
assert.equal(result.state.quiz.guesses,undefined)
assert.equal(tick(room.g.quiz.deadline).clock,true)
assert.equal(room.g.quiz.phase,'reveal')
assert.ok(roomSnapshot(room,keys[0],now).state.quiz.answer!==undefined)
console.log('PASS: quiz answers stay hidden until the server reveal')

host('classic',{gameMode:'career-journey'})
fill();good(0,'start')
const j=room.g.journey
assert.equal(roomSnapshot(room,keys[1],now).state.journey.answer,undefined)
assert.equal(tick(j.deadline).clock,true)
assert.ok(room.g.journey.shown>1)
assert.equal(good(3,'journeyGuess',{name:j.questions[0].name,amount:j.id+':0'}).state.journey.winner,3)
console.log('PASS: Career Journey progressive reveal and server-selected winner')

host();fill();good(0,'transferHost',{seat:1})
assert.ok(send(0,'drop',{seat:2}).error)
good(1,'drop',{seat:2});assert.equal(roomRole(room,keys[2]),null)
assert.equal(good(5,'join').role,2)
now=base+PRESENCE_TTL+1
tick(now,new Set([keys[1],keys[5]]))
assert.deepEqual(roomSnapshot(room,keys[1],now).connected,[false,true,true,false])
assert.equal(room.g.lobbyState.ready[0],false)
assert.equal(tick(room.updated+ROOM_TTL).record,null)
console.log('PASS: moderator transfer, released seat, connection expiry, room cleanup')
const page=readFileSync('dist/party/public/index.html','utf8')
assert.ok(!page.includes('const pool=')&&!page.includes('const hintBank='))
assert.ok(page.includes('partySubscribe')&&page.includes('More than<br>'))
console.log('PASS: client build excludes auction pool and includes original landing page')
