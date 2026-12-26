import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {createLobby,action,view,advanceClock,hintPrices,unlockedHints} from './dist/engine.mjs'
import worker from './dist/server/index.js'

assert.deepEqual(hintPrices(999,{}),[50,100])
assert.deepEqual(hintPrices(999,{scaledHints:true}),[50,100])
assert.deepEqual(hintPrices(11,{scaledHints:true}),[1,2])
for(const budget of [30,100,200,999]){
 const [low,high]=hintPrices(budget,{scaledHints:true})
 assert.equal(unlockedHints(low-1,'classic',1,[low,high]),1)
 assert.equal(unlockedHints(low,'classic',1,[low,high]),2)
 assert.equal(unlockedHints(high,'classic',1,[low,high]),3)
 assert.equal(unlockedHints(0,'reverse',high+1,[low,high]),1)
 assert.equal(unlockedHints(0,'reverse',high,[low,high]),2)
 assert.equal(unlockedHints(0,'reverse',low,[low,high]),3)
}
for(const options of [{scaledHints:true,power:true,timer:15},{scaledHints:true,mode:'reverse',timer:15},{gameMode:'higher-lower'},{gameMode:'career-journey'}]){
 const g=createLobby(3,999,options);g.linked=true
 const present=[true,true,true],now=Date.now()
 const go=(r,type,props={},at=now)=>action(g,r,{type,rev:g.revision,ready:true,present,...props},at)
 assert.ok(go(1,'transferHost',{seat:2}))
 assert.ok(go(-2,'transferHost',{seat:1}))
 assert.ok(go(-1,'transferHost',{seat:1,present:[true,false,true]}))
 assert.equal(go(-1,'transferHost',{seat:1}),undefined)
 assert.equal(view(g,-1).hostSeat,1)
 assert.ok(go(-1,'start'))
 if(!options.gameMode){assert.equal(go(1,'formation',{name:'4-4-2'}),undefined)}
 for(const r of [-1,1,2])assert.equal(go(r,'lobbyReady',{name:String(g.lobbyState.epoch),amount:1}),undefined)
 assert.equal(go(1,'start'),undefined)
 assert.ok(go(-2,options.gameMode==='higher-lower'?'quizGuess':options.gameMode==='career-journey'?'journeyGuess':'bid',{seat:0,amount:80}))
 assert.equal(view(g,-2).power,undefined)
 if(!options.gameMode&&options.mode!=='reverse'){
  assert.equal(go(-1,'bid',{seat:0,amount:49}),undefined)
  assert.equal(view(g,-2).hints.length,1)
  assert.equal(go(1,'bid',{seat:1,amount:50}),undefined)
  assert.equal(view(g,-2).hints.length,2)
  assert.equal(go(2,'bid',{seat:2,amount:100}),undefined)
  assert.equal(view(g,-2).hints.length,3)
 }
 if(options.mode==='reverse'){
  assert.equal(view(g,-2).hints.length,1)
  const r=g.reverse
  const until=price=>r.startedAt+Math.ceil((r.opening-price)/r.step)*r.interval
  advanceClock(g,until(100))
  assert.ok(view(g,-2,until(100)).hints.length>=2)
  advanceClock(g,until(50))
  assert.equal(view(g,-2,until(50)).hints.length,3)
 }
 assert.ok(go(-2,'restartVote',{amount:1}))
 assert.equal(go(-1,'restartVote',{amount:1}),undefined)
 assert.equal(go(1,'restartVote',{amount:1}),undefined)
 assert.equal(go(1,'restartVote',{amount:0}),undefined)
 assert.deepEqual(view(g,-1).restartVotes,[true,false,false])
 assert.equal(go(2,'restartVote',{amount:1}),undefined)
 assert.notEqual(g.phase,'lobby')
 assert.equal(go(1,'restartVote',{amount:1}),undefined)
 assert.equal(g.phase,'lobby');assert.equal(g.hostSeat,1);assert.equal(g.budget,999)
 assert.deepEqual(view(g,1).restartVotes,[false,false,false])
 assert.ok(g.lobbyState.ready.every(x=>!x))
 assert.equal(go(1,'transferHost',{seat:0}),undefined)
 assert.equal(view(g).hostSeat,0)
}

// Real worker transactions: guest identity, spectator privacy, privilege transfer,
// unanimous vote, and rematch with the same room and options.
const sql=new DatabaseSync(':memory:')
sql.exec(readFileSync('drizzle/0000_auction_rooms.sql','utf8'))
const env={DB:{prepare(q){const s=sql.prepare(q);return {bind(...args){return {async first(){return s.get(...args)},async run(){return {meta:s.run(...args)}}}}}}}}
const code='NW23',key=i=>'ABCDEFGHJKLMNPQ'[i].repeat(26)
assert.match(code,/^[A-HJ-NP-Z2-9]{4}$/)
const req=async(i,type,p={})=>(await worker.fetch(new Request('https://game.test/auction/room',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({code,key:key(i),type,...p})}),env,{waitUntil(){}})).json()
let d=await req(0,'host',{players:3,budget:999,lobby:true,options:{scaledHints:true,power:true}})
assert.equal(d.code,code)
assert.equal((await req(3,'host',{players:3,budget:100,lobby:true})).collision,true)
assert.equal(d.state.settings.scaledHints,true)
assert.equal((await req(1,'join')).role,1)
assert.equal((await req(2,'join')).role,2)
assert.ok((await req(3,'join')).error)
let watch=await req(3,'watch')
assert.equal(watch.role,-2);assert.equal(watch.spectators,1);assert.equal(watch.taken.filter(Boolean).length,2)
const sync=async i=>req(i,'sync')
const move=async(i,type,p={})=>{const {state}=await sync(i);return req(i,type,{rev:state.rev,...p})}
assert.ok((await move(3,'drop',{seat:2})).error)
assert.ok((await move(3,'restartVote',{amount:1})).error)
assert.equal((await move(0,'transferHost',{seat:2})).state.hostSeat,2)
assert.ok((await move(0,'start')).error)
for(let i=0;i<3;i++){
 const epoch=(await sync(i)).state.lobby.epoch
 assert.ok(!(await move(i,'lobbyReady',{name:String(epoch),amount:1})).error)
}
assert.equal((await move(2,'start')).state.phase,'auction')
assert.equal((await sync(3)).state.power,undefined)
assert.equal((await move(0,'bid',{seat:0,amount:50})).state.hints.length,2)
assert.equal((await req(1,'join')).state.bid,50) // same key restores seat, no repeated bid
assert.equal((await req(1,'join')).role,1)
assert.ok((await move(0,'transferHost',{seat:1})).error)
for(const i of [0,1,2])d=await move(i,'restartVote',{amount:1})
assert.equal(d.state.phase,'lobby');assert.equal(d.state.hostSeat,2);assert.equal(d.state.budget,999)
assert.equal((await sync(3)).state.phase,'lobby');assert.equal((await req(3,'leave')).spectators,0)
assert.equal((await move(2,'transferHost',{seat:0})).state.hostSeat,0)

// Static Pages transport: exercise actual PeerJS message handler and read-only UI.
const script=readFileSync('dist/BlindXI.html','utf8').split('<script>')[1].split('</script>')[0]
function page(storage=new Map()){
 const nodes={}
 const doc={querySelector(s){return nodes[s]??={innerHTML:'',textContent:'',style:{},classList:{add(){},remove(){},toggle(){}},querySelector(){},querySelectorAll(){return[]},showModal(){this.open=true},close(){this.open=false}}},querySelectorAll(){return[]},addEventListener(){}}
 const ctx={document:doc,window:{},location:{protocol:'file:'},URLSearchParams,crypto,console,localStorage:{getItem(k){return storage.get(k)},setItem(k,v){storage.set(k,v)},removeItem(k){storage.delete(k)}},setTimeout(){},clearTimeout(){},setInterval(){},clearInterval(){}}
 vm.createContext(ctx);const run=s=>vm.runInContext(s,ctx);run(script)
 return {ctx,run,nodes,storage}
}
const host=page(),guest=page(),spectator=page()
assert.match(host.run('random()'),/^[A-HJ-NP-Z2-9]{4}$/)
assert.equal(host.run('client').length,26)
host.run("game=createLobby(2,999,{scaledHints:true,power:true});code='TE23';online=true;seatKeys=game.teams.map(()=>null);links=seatKeys.slice();connected=seatKeys.map(Boolean);notifyGuests()")
function attach(p,type='join'){
 const events={},packets=[]
 host.ctx.sock={open:true,on(k,cb){events[k]=cb},send(m){packets.push(m);if(m.state){p.ctx.packet=structuredClone(m);p.run('role=packet.seat;code=packet.code;online=true;connected=packet.connected;taken=packet.taken;setSpectators(packet.spectators);render(packet.state)')}}}
 host.run('bindGuest(sock)');events.data({type,key:p.run('client')});return {events,packets}
}
let g=attach(guest),w=attach(spectator,'watch')
assert.equal(spectator.run('role'),-2);assert.equal(host.run('watchers.size'),1)
assert.ok(spectator.nodes['#entry'].innerHTML.includes('hidden id="readyToggle"'))
w.events.data({type:'transferHost',seat:1,rev:host.run('state.rev')})
assert.equal(host.run('state.hostSeat'),0)
await host.run("send('transferHost',1)")
assert.equal(guest.run('isHost()'),true)
assert.equal(host.run('isHost()'),false)
assert.equal(await host.run("send('start')"),false)
const epoch=host.run('state.lobby.epoch')
await host.run("send('lobbyReady',undefined,String(state.lobby.epoch),1)")
g.events.data({type:'lobbyReady',name:String(epoch),amount:1})
g.events.data({type:'start',rev:host.run('state.rev')})
assert.equal(host.run('state.phase'),'auction')
assert.equal(spectator.run('state.power'),undefined)
assert.equal(spectator.run('ownsTeam(0)'),false)
assert.ok(spectator.nodes['#arena'].innerHTML.includes('€50M bid'))
await host.run("send('bid',0,undefined,50)")
g.events.close()
const refreshed=page(guest.storage)
g=attach(refreshed)
assert.equal(refreshed.run('role'),1);assert.equal(refreshed.run('state.bid'),50)
assert.equal(refreshed.run('isHost()'),true)
await host.run("send('restartVote',undefined,undefined,1)")
g.events.data({type:'restartVote',amount:1,rev:host.run('state.rev')})
assert.equal(host.run('state.phase'),'lobby');assert.equal(refreshed.run('state.hostSeat'),1)
assert.equal(spectator.run('state.phase'),'lobby')
w.events.close();assert.equal(host.run('watchers.size'),0)
// A real transportHost flow retries an occupied four-character PeerJS ID.
const collisionPage=page(),attempts=[]
let generated=0
collisionPage.ctx.crypto={getRandomValues(bytes){bytes.fill(++generated);return bytes}}
class MockPeer{
 constructor(id){this.events={};attempts.push(id);queueMicrotask(()=>attempts.length===1?this.events.error({type:'unavailable-id'}):this.events.open(id))}
 on(type,cb){this.events[type]=cb}
 destroy(){}
}
collisionPage.ctx.Peer=MockPeer;collisionPage.ctx.window.Peer=MockPeer
await collisionPage.run('transportHost(2,100,{market:true})')
assert.equal(attempts.length,2)
assert.notEqual(attempts[0],attempts[1])
assert.ok(attempts.every(id=>/^blindxi6-[A-HJ-NP-Z2-9]{4}$/.test(id)))
assert.match(collisionPage.run('code'),/^[A-HJ-NP-Z2-9]{4}$/)
assert.equal(collisionPage.run('online'),true)
assert.match(collisionPage.run('loadResume().room'),/^[A-HJ-NP-Z2-9]{4}$/)
console.log('PASS: scaled hint gates and defaults; all modes; transfer authority, unanimous withdrawable restart, spectator privacy and capacity, peer reconnect with same persisted key, worker and peer rematches')
