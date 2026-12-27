import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {setTimeout as sleep} from 'node:timers/promises'
import {Miniflare,convertV4MiniflareOptions} from 'miniflare'

const base='http://blindxi.test'
const page=readFileSync('dist/party/public/index.html','utf8')
const mf=new Miniflare(convertV4MiniflareOptions({
 name:'blindxi-test',modules:true,scriptPath:'dist/party-bundle/index.js',
 compatibilityDate:'2026-07-03',
 durableObjects:{AuctionRoom:{className:'AuctionRoom',useSQLite:true}},
 serviceBindings:{ASSETS:()=>new Response(page,{headers:{'content-type':'text/html'}})},
 host:'127.0.0.1',logRequests:false
}))
const keys=['A','B','C','D','E','F'].map(x=>x.repeat(26))
const sockets=[]
async function post(code,key,type,fields={},origin=base){
 const res=await mf.dispatchFetch(base+'/parties/auction-room/'+code,{method:'POST',
  headers:{origin,'content-type':'application/json'},
  body:JSON.stringify({code,key,type,...fields})})
 return {status:res.status,...await res.json()}
}
async function ok(...args){
 const r=await post(...args);assert.equal(r.status,200);assert.equal(r.error,undefined,r.error);return r
}
async function waitFor(test,ms=3000){
 const end=Date.now()+ms
 do{const value=test();if(value)return value;await sleep(20)}while(Date.now()<end)
 throw Error('Timed out waiting for WebSocket event')
}
async function socket(code,key,subscribe=true){
 const r=await mf.dispatchFetch(base+'/parties/auction-room/'+code,{headers:{upgrade:'websocket',origin:base}})
 assert.equal(r.status,101)
 const ws=r.webSocket,messages=[]
 assert.ok(ws)
 let closed=false
 ws.accept()
 ws.addEventListener('message',e=>messages.push(JSON.parse(e.data)))
 ws.addEventListener('close',()=>{closed=true})
 sockets.push(ws)
 if(subscribe)ws.send(JSON.stringify({type:'subscribe',key}))
 return {ws,messages,closed:()=>closed,wait:predicate=>waitFor(()=>messages.find(predicate))}
}
async function create(code,players=2,options={}){
 return ok(code,keys[0],'host',{lobby:true,players,budget:100,options})
}
async function start(code,players,host){
 for(let i=1;i<players;i++)await ok(code,keys[i],'join')
 const epoch=host.state.lobby.epoch
 for(let i=0;i<players;i++)await ok(code,keys[i],'lobbyReady',{name:String(epoch),amount:1})
 const current=await ok(code,keys[0],'sync')
 return ok(code,keys[0],'start',{rev:current.state.rev})
}
// Exercise the actual built browser script through a minimal DOM adapter and
// real Miniflare sockets. This deliberately disables polling; the guest must
// receive state changes through party-client.js.
function browserContext(search=''){
 const nodes={},storage=new Map(),events=new Map()
 const document={querySelector(s){return nodes[s]??={innerHTML:'',style:{},value:'',classList:{add(){},remove(){},toggle(){}},setAttribute(){},querySelector(){return{focus(){}}},querySelectorAll(){return[]},showModal(){this.open=true},close(){this.open=false}}},querySelectorAll(){return[]},addEventListener(type,fn){const handlers=events.get(type)||[];handlers.push(fn);events.set(type,handlers)}}
 class SocketAdapter{
  constructor(url){
   const target=new URL(url);target.protocol='http:'
   mf.dispatchFetch(target.href,{headers:{upgrade:'websocket',origin:base}}).then(r=>{
    if(r.status!==101)throw Error('Socket upgrade failed')
    this.ws=r.webSocket;this.ws.accept();sockets.push(this.ws)
    this.ws.addEventListener('message',e=>this.onmessage?.(e))
    this.ws.addEventListener('close',e=>this.onclose?.(e))
    if(this.closing)this.ws.close();else this.onopen?.()
   }).catch(e=>this.onerror?.(e))
  }
  send(message){this.ws.send(message)}
  close(){this.closing=true;this.ws?.close()}
 }
 const ctx={document,window:{},location:{origin:base,pathname:'/',search},URL,URLSearchParams,crypto,console,history:{replaceState(){}},
  localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
  setTimeout(){},clearTimeout(){},AbortController,WebSocket:SocketAdapter,
  fetch(path,params){return mf.dispatchFetch(base+path,{...params,headers:{...params.headers,origin:base}})}}
 vm.createContext(ctx)
 const run=script=>vm.runInContext(script,ctx)
 run(page.split('<script>')[1].split('</script>')[0])
 return {run,nodes,clickAction(act,i){
  const button={dataset:{act,...(i===undefined?{}:{i:String(i)})}}
  const target={closest:s=>s==='button[data-act]'?button:null}
  for(const listener of events.get('click')||[])listener({target})
 }}
}
try{
 const html=await mf.dispatchFetch(base+'/')
 assert.equal(html.status,200);assert.ok((await html.text()).includes('partySubscribe'))
 const code='ABCD',other='EFGH'
 const h=await create(code,4,{timer:15,power:true})
 await create(other,2)
 const outsider=await post(code,keys[5],'sync');assert.equal(outsider.released,true)
 assert.equal((await post(code,keys[0],'sync',{},'http://evil.test')).status,403)
 const unauthorized=await socket(code,keys[5],false)
 await sleep(80);assert.equal(unauthorized.messages.length,0)
 unauthorized.ws.send(JSON.stringify({type:'subscribe',key:keys[5]}))
 await waitFor(unauthorized.closed)
 assert.equal(unauthorized.messages.length,0)
 const hs=await socket(code,keys[0])
 await hs.wait(m=>m.state?.phase==='lobby')
 for(let i=1;i<4;i++)await ok(code,keys[i],'join')
 const gs=await socket(code,keys[1])
 await gs.wait(m=>m.role===1)
 await ok(code,keys[4],'watch')
 const ss=await socket(code,keys[4])
 await ss.wait(m=>m.role===-2)
 assert.ok((await post(code,keys[4],'lobbyChat',{name:'No',amount:h.state.lobby.epoch})).error)
 const s=await start(code,4,h)
 const pushed=await gs.wait(m=>m.state?.phase==='auction')
 assert.equal(pushed.state.teams.length,4)
 assert.ok(pushed.state.power)
 const watched=await ss.wait(m=>m.state?.phase==='auction')
 assert.equal(watched.state.power,undefined)
 assert.equal(watched.state.bags,undefined)
 assert.ok(!JSON.stringify(watched).includes(keys[0]))
 // Chat remains available after kickoff and pushes independently of bids.
 const chatEpoch=s.state.chat.epoch
 const chat=await ok(code,keys[1],'roomChat',{name:'Hello from the auction!',amount:chatEpoch,seat:0})
 assert.equal(chat.state.rev,s.state.rev)
 assert.equal(chat.state.chat.messages.at(-1).seat,1)
 assert.equal((await hs.wait(m=>m.state?.chat?.seq===chat.state.chat.seq)).state.chat.messages.at(-1).text,'Hello from the auction!')
 assert.equal((await ss.wait(m=>m.state?.chat?.seq===chat.state.chat.seq)).state.chat.messages.at(-1).text,'Hello from the auction!')
 assert.ok((await post(code,keys[4],'roomReact',{name:'var',amount:chatEpoch})).error)
 const sticker=await ok(code,keys[0],'roomReact',{name:'bottle',amount:chatEpoch})
 assert.equal(sticker.state.rev,s.state.rev)
 assert.equal((await gs.wait(m=>m.state?.chat?.seq===sticker.state.chat.seq)).state.chat.messages.at(-1).text,'bottle')
 const bidder=s.state.turn,rev=s.state.rev
 const [one,two]=await Promise.all([post(code,keys[bidder],'bid',{seat:bidder,amount:5,rev}),post(code,keys[bidder],'bid',{seat:bidder,amount:6,rev})])
 const success=[one,two].filter(r=>!r.error)
 assert.equal(success.length,1)
 const amount=success[0].state.bid
 await gs.wait(m=>m.state?.bid===amount)
 await ss.wait(m=>m.state?.bid===amount)
 assert.equal((await ok(other,keys[0],'sync')).state.phase,'lobby')
 console.log('PASS: real PartyServer WebSockets, four managers, authenticated spectator, concurrent bids and isolated rooms')
 // Host disconnects, guests retain state; no HTTP polling required for the timer.
 hs.ws.close(1000,'Host closes tab')
 await gs.wait(m=>m.connected?.[0]===false)
 const deadline=success[0].state.deadline
 const advanced=await waitFor(()=>gs.messages.find(m=>m.state?.rev>success[0].state.rev&&m.state.deadline!==deadline),18000)
 assert.ok(advanced)
 // Reconnect with the original key and confirm the state survived.
 const resumed=await ok(code,keys[0],'host')
 assert.equal(resumed.role,-1)
 assert.equal(resumed.state.rev,advanced.state.rev)
 const reconnect=await socket(code,keys[0])
 await reconnect.wait(m=>m.connected?.[0]===true&&m.state.rev===resumed.state.rev)
 console.log('PASS: host disconnection, automatic server alarm, original seat reconnect')
 // Invoke Miniflare eviction and reconnect to verify durable storage survives a cold start.
 await mf.unsafeEvictDurableObject('blindxi-test','AuctionRoom',{name:code})
 const after=await ok(code,keys[0],'sync')
 assert.equal(after.state.rev,resumed.state.rev)
 assert.equal(after.state.teams.length,4)
 console.log('PASS: state survives Durable Object eviction')
 const jcode='JKLM',j=await create(jcode,2,{gameMode:'career-journey'})
 await ok(jcode,keys[1],'join')
 const journeySocket=await socket(jcode,keys[1])
 await journeySocket.wait(m=>m.role===1)
 const journey=await start(jcode,2,j)
 assert.equal(journey.state.journey.answer,undefined)
 const next=await waitFor(()=>journeySocket.messages.find(m=>m.state?.journey?.shown>journey.state.journey.shown),13000)
 assert.equal(next.state.journey.answer,undefined)
 console.log('PASS: Career Journey clue alarm broadcasts without polling')
 // Compatibility for a tab that still has the previous click handler.
 // JSON.stringify({seat: NaN}) sends seat:null; never accept that for a seat-specific action.
 const oldCode='NPQR',oldHost=await create(oldCode,2)
 const oldStart=await start(oldCode,2,oldHost)
 const oldRev=oldStart.state.rev
 assert.equal((await post(oldCode,keys[0],'bid',{seat:null,amount:5,rev:oldRev})).status,400)
 assert.equal((await post(oldCode,keys[0],'pass',{seat:null,rev:oldRev})).status,400)
 const premature=await post(oldCode,keys[0],'next',{seat:null,rev:oldRev})
 assert.equal(premature.status,200);assert.equal(premature.error,'Finish this lot first.')
 const oldBid=await ok(oldCode,keys[0],'bid',{seat:0,amount:5,rev:oldRev})
 const oldSold=await ok(oldCode,keys[1],'pass',{seat:1,rev:oldBid.state.rev})
 assert.equal(oldSold.state.sold,true)
 await ok(oldCode,keys[4],'watch')
 const denied=await post(oldCode,keys[4],'next',{seat:null,rev:oldSold.state.rev})
 assert.ok(denied.error)
 const [oldAdvance,duplicateAdvance]=await Promise.all([
  post(oldCode,keys[0],'next',{seat:null,rev:oldSold.state.rev}),
  post(oldCode,keys[1],'next',{rev:oldSold.state.rev})
 ])
 const advancedRoom=[oldAdvance,duplicateAdvance].filter(r=>!r.error)
 assert.equal(advancedRoom.length,1)
 assert.equal(advancedRoom[0].state.lot,2)
 // Explicitly test the stale-browser path alone, not just a winning race.
 const oldSecond=await ok(oldCode,keys[1],'bid',{seat:1,amount:1,rev:advancedRoom[0].state.rev})
 const oldSecondSold=await ok(oldCode,keys[0],'pass',{seat:0,rev:oldSecond.state.rev})
 assert.equal(oldSecondSold.state.sold,true)
 const legacyNext=await ok(oldCode,keys[1],'next',{seat:null,rev:oldSecondSold.state.rev})
 assert.equal(legacyNext.state.lot,3)
 assert.equal(legacyNext.state.log.length,2)
 assert.equal(legacyNext.state.teams[0].money,95)
 assert.equal(legacyNext.state.teams[1].money,99)
 console.log('PASS: legacy null-seat Next player, current client, stale duplicate rejection, spectator and invalid seat protection')
 const a=browserContext(),b=browserContext()
 await a.run('transportHost(2,100,{})')
 const uiCode=a.run('code')
 await b.run('transportJoin('+JSON.stringify(uiCode)+')')
 await waitFor(()=>a.run('partyPushReady()')&&b.run('partyPushReady()'))
 await a.run("send('lobbyReady',undefined,String(state.lobby.epoch),1)")
 await b.run("send('lobbyReady',undefined,String(state.lobby.epoch),1)")
 await waitFor(()=>a.run('lobbyReady()'))
 assert.equal(await a.run("send('start')"),true)
 await waitFor(()=>b.run("state.phase==='auction'"))
 assert.equal(await a.run("send('bid',0,undefined,5)"),true)
 await waitFor(()=>b.run('state.bid===5'))
 // Test the real delegated click handler, not send('next') directly.
 // No data-i attribute exists on Next player; JSON must omit seat entirely.
 b.clickAction('bid',1)
 await waitFor(()=>a.run('state.bid===6'))
 a.clickAction('pass',0)
 await waitFor(()=>a.run('state.sold')&&b.run('state.sold'))
 assert.equal(a.run('state.log.at(-1).seat'),1)
 assert.equal(a.run('state.teams[1].money'),94)
 const firstLot=a.run('state.lot')
 a.clickAction('next')
 await waitFor(()=>a.run('!state.sold&&state.lot===2')&&b.run('!state.sold&&state.lot===2'))
 assert.equal(firstLot,1)
 // Let the host win the second lot, then advance from the guest.
 b.clickAction('bid',1)
 await waitFor(()=>a.run('state.bid===1'))
 a.clickAction('bid',0)
 await waitFor(()=>b.run('state.bid===2'))
 b.clickAction('pass',1)
 await waitFor(()=>a.run('state.sold')&&b.run('state.sold'))
 b.clickAction('next')
 await waitFor(()=>a.run('!state.sold&&state.lot===3')&&b.run('!state.sold&&state.lot===3'))
 assert.equal(a.run('state.log.length'),2)
 assert.equal(a.run('state.teams[0].money'),98)
 assert.equal(a.run('state.teams[1].money'),94)
 assert.notEqual(a.nodes['#toast']?.textContent,'Invalid room request.')
 assert.notEqual(b.nodes['#toast']?.textContent,'Invalid room request.')
 console.log('PASS: actual Next player button advances from both host and guest without invalid optional seat; signings and budgets retained')
 a.run('transportCancel()');b.run('transportCancel()')
 console.log('PASS: built browser client creates, joins, readies, starts and updates through WebSocket without polling')

}finally{
 for(const ws of sockets)try{ws.close()}catch{}
 await mf.dispose()
}
