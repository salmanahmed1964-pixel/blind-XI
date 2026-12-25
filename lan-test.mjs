import {readFileSync} from 'node:fs'
import {action,view,fresh,createLobby,advanceClock,cancelShootout,clearLobbyReady,roomHost,clearRoomSeat} from './dist/engine.mjs'
import assert from 'node:assert/strict'
const code=readFileSync('host.mjs','utf8')
const run=new Function('action','view','fresh','createLobby','advanceClock','cancelShootout','clearLobbyReady','roomHost','clearRoomSeat',code.slice(code.indexOf('const rooms='),code.indexOf('createServer(async'))+';return run')(action,view,fresh,createLobby,advanceClock,cancelShootout,clearLobbyReady,roomHost,clearRoomSeat)
const call=(i,type,props={})=>run({type,key:'ABCD'[i].repeat(26),code:'ABCDEF2',...props,rev:props.rev===undefined?undefined:props.rev+1},i===0)
assert.ok(call(1,'host').error)
assert.equal(call(0,'host').role,-1)
assert.equal(run({type:'host',key:'A'.repeat(26),code:'AB23'},true).code,'AB23')
assert.equal(run({type:'host',key:'B'.repeat(26),code:'AB23'},true).collision,true)
assert.equal(run({type:'join',key:'B'.repeat(26),code:'AB23'},false).role,1)
assert.equal(run({type:'mode',key:'A'.repeat(26),code:'ABCDEF2',rev:0},true).state.duel,false)
assert.equal(call(1,'join').role,0)
assert.equal(call(2,'join').role,1)
assert.ok(call(3,'join').error)
assert.ok(call(2,'bid',{seat:0,rev:0}).error)
assert.equal(call(1,'bid',{seat:0,rev:0}).state.bid,1)
assert.ok(call(1,'sell',{rev:1}).error)
assert.equal(call(2,'bid',{seat:1,rev:1}).state.bid,2)
assert.equal(call(0,'sell',{rev:2}).state.log.length,1)
assert.equal(call(2,'sync').state.teams[1].money,98)
assert.ok(call(1,'reset',{rev:3}).error)
assert.equal(call(0,'drop',{seat:1}).connected[1],false)
assert.ok(call(2,'sync').error)
assert.equal(call(0,'next',{rev:3}).state.hints.length,1)
assert.ok(call(1,'hint',{rev:4}).error)
assert.ok(call(0,'hint',{rev:4}).error)
assert.equal(call(1,'bid',{rev:4,seat:0,amount:5}).state.bid,5)
assert.ok(call(0,'hint',{rev:5}).error)
assert.equal(call(1,'sync').state.hints.length,2)
assert.ok(call(0,'hint',{rev:5}).error)
assert.equal(call(0,'bid',{rev:5,seat:1,amount:10}).state.bid,10)
assert.ok(call(0,'hint',{rev:6}).error)
assert.equal(call(1,'sync').state.hints.length,3)
console.log('PASS: Wi-Fi request handler, capacity, seat ownership, bid steps, budget sync and disconnection')

const duel=(i,type,rest={})=>run({key:'ABC'[i].repeat(26),code:'ZZZZZZZ',type,...rest},i===0)
assert.equal(duel(0,'host').state.duel,true)
assert.equal(duel(1,'join').role,1)
assert.ok(duel(2,'join').error)
assert.equal(duel(0,'sync').state.linked,true)
assert.equal(duel(0,'bid',{rev:1,seat:0}).state.bid,1)
assert.ok(duel(0,'pass',{rev:2,seat:1}).error)
assert.ok(duel(1,'sell',{rev:2}).error)
assert.equal(duel(1,'pass',{rev:2,seat:1}).state.sold,true)
assert.equal(duel(0,'sync').state.teams[0].money,99)
assert.equal(duel(1,'next',{rev:3}).state.turn,1)
assert.equal(duel(0,'drop',{seat:1}).state.linked,false)
assert.equal(duel(2,'join').role,1)
console.log('PASS: Wi-Fi 1v1 room, automatic sale, owner restrictions and seat release')


for(const n of [3,4]){
 const code=n===3?'ZZZZZZ3':'ZZZZZZ4'
 const req=(i,type,rest={})=>run({key:'ABCDE'[i].repeat(26),code,type,...rest},i===0)
 let s=req(0,'host',{players:n,budget:177}).state
 assert.equal(s.teams.length,n)
 assert.equal(s.budget,177)
 for(let i=1;i<n;i++)assert.equal(req(i,'join').role,i)
 assert.ok(req(n,'join').error)
 s=req(0,'sync').state
 assert.ok(req(1,'configure',{rev:s.rev,seat:2,amount:50}).error)
 assert.ok(req(0,'configure',{rev:s.rev,seat:2,amount:50}).error)
 assert.equal(req(n-1,'join').role,n-1)
 s=req(0,'bid',{rev:s.rev,seat:0,amount:15}).state
 for(let i=1;i<n;i++){
  assert.equal(s.turn,i)
  s=req(i,'pass',{rev:s.rev,seat:i}).state
 }
 assert.equal(s.sold,true)
 assert.equal(s.teams[0].money,162)
 assert.equal(req(0,'drop',{seat:n-1}).state.linked,true)
 assert.ok(req(n-1,'sync').error)
 assert.equal(req(n,'join').role,n-1)
}
console.log('PASS: Wi-Fi 3/4-manager creation, custom budgets, capacity, pass rotation and seat replacement')

const room='LOBBY23',reqLobby=(i,type,rest={})=>run({type,key:'ABCDE'[i].repeat(26),code:room,...rest},i===0)
let lobby=reqLobby(0,'host',{lobby:true,players:4,budget:180}).state
assert.equal(lobby.phase,'lobby')
assert.ok(reqLobby(0,'start',{rev:lobby.rev,ready:true}).error)
for(let i=1;i<4;i++)assert.equal(reqLobby(i,'join').role,i)
lobby=reqLobby(0,'sync').state
assert.ok(reqLobby(1,'formation',{rev:lobby.rev,name:'4-4-2',ready:true}).error)
lobby=reqLobby(0,'formation',{rev:lobby.rev,name:'4-2-4'}).state
assert.equal(lobby.formation,'4-2-4')
assert.equal(reqLobby(2,'leave').taken[2],false)
lobby=reqLobby(0,'sync').state
assert.ok(reqLobby(0,'start',{rev:lobby.rev,ready:true}).error)
assert.equal(reqLobby(4,'join').role,2)
lobby=reqLobby(0,'sync').state
for(const i of [0,1,3,4]){const d=reqLobby(i,'lobbyReady',{name:String(lobby.lobby.epoch),amount:1});assert.ok(!d.error,d.error);lobby=d.state}
lobby=reqLobby(0,'start',{rev:lobby.rev}).state
assert.equal(lobby.phase,'auction')
assert.equal(reqLobby(1,'sync').state.formation,'4-2-4')
assert.equal(lobby.budget,180)
console.log('PASS: LAN lobby creation, host-only formation selection, explicit leave, seat replacement and start gate')
