import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import worker from './dist/server/index.js'
import {createServer} from 'node:http'
const sql=new DatabaseSync(':memory:')
sql.exec(readFileSync('drizzle/0000_auction_rooms.sql','utf8'))
const env={DB:{prepare(query){const s=sql.prepare(query);return {bind(...args){return {async first(){return s.get(...args)},async run(){return {meta:s.run(...args)}}}}}}}}
const base='https://game.test'
const request=(path,options={})=>worker.fetch(new Request(base+path,options),env,{waitUntil(){}})
const page=await(await request('/')).text()
// Legacy bags may need zero new players at a position.
const engine=readFileSync('dist/server/index.js','utf8').split('export default')[0]
const legacy=new Function(engine+';return {fresh,action,view,upgradeAuction}')()
for(let i=0;i<250;i++){
 const g=legacy.fresh(undefined,true)
 legacy.action(g,-1,{type:'bid',seat:0,amount:17,rev:0})
 legacy.action(g,-1,{type:'pass',seat:1,rev:g.revision})
 legacy.action(g,-1,{type:'next',rev:g.revision})
 assert.equal(legacy.view(g).teams[0].money,83)
 delete g.budget;delete g.started
 g.bids=[1,0]
 if(i%2)g.bags[g.order[1]][0]=[g.order[1],'old ineligible',70]
 const migrated=JSON.parse(JSON.stringify(g))
 assert.ok(legacy.upgradeAuction(migrated))
 assert.equal(legacy.view(migrated).bid,i%2?0:2)
 assert.equal(legacy.view(migrated).teams[0].money,83)
 assert.ok(!legacy.upgradeAuction(migrated))
}
console.log('PASS: 250 legacy rooms with an existing signing and unsold bids')
assert.ok(page.includes('Auction room')&&!page.includes('const hintBank=')&&!page.includes('const pool='))
const script=page.split('<script>')[1].split('</script>')[0]
async function open(search,legacy=true){
 const nodes={},requests=[]
 const doc={querySelector(s){return nodes[s]??={innerHTML:'',style:{},value:'',classList:{add(){},remove(){},toggle(){}},setAttribute(){},querySelector(){return{focus(){}}},querySelectorAll(){return[]},showModal(){this.open=true},close(){this.open=false}}},querySelectorAll(){return[]},addEventListener(){}}
 const ctx={document:doc,window:{},location:{origin:base,pathname:'/',search},URLSearchParams,crypto,console,history:{replaceState(){}},localStorage:{getItem(){},setItem(){}},setTimeout(){},clearTimeout(){},AbortController,fetch(path,params){requests.push(JSON.parse(params.body));return request(path,params)}}
 vm.createContext(ctx)
 const run=src=>vm.runInContext(src,ctx)
 run(script)
 if(legacy){const target=new URLSearchParams(search).get('room');run(target?'enter(target,false)':'enter(home,true)')}
 await new Promise(resolve=>setImmediate(resolve))
 return {run,nodes,requests,context:ctx}
}
for(const mode of ['higher-lower','career-journey']){
 const solo=await open('',false)
 solo.run(`startSolo('${mode}')`)
 assert.equal(solo.run('state.solo'),true)
 assert.equal(solo.run('state.teams.length'),1)
 assert.equal(solo.run('screen'),mode==='higher-lower'?'quiz':'journey')
 assert.equal(solo.requests.length,0)
 assert.ok(solo.nodes['#entry'].innerHTML.includes('Solo practice'))
 if(mode==='higher-lower'){
  const correct=solo.run('Number(soloGame.quiz.questions[0].answer>soloGame.quiz.questions[0].known)')
  await solo.run(`send('quizGuess',undefined,state.quiz.id+':0',${correct})`)
  assert.ok(solo.nodes['#entry'].innerHTML.includes('roundFeedback is-correct'))
  assert.ok(solo.nodes['#entry'].innerHTML.includes('+1 point'))
  await solo.run("send('quizNext')")
  const wrong=solo.run('Number(soloGame.quiz.questions[1].answer<soloGame.quiz.questions[1].known)')
  await solo.run(`send('quizGuess',undefined,state.quiz.id+':1',${wrong})`)
  assert.ok(solo.nodes['#entry'].innerHTML.includes('roundFeedback is-incorrect'))
  assert.ok(solo.nodes['#entry'].innerHTML.includes('Incorrect!'))
 }else{
  await solo.run("send('journeyGuess',undefined,'not a footballer',state.journey.id+':0')")
  assert.ok(solo.nodes['#entry'].innerHTML.includes('roundFeedback is-incorrect'))
  assert.ok(solo.nodes['#entry'].innerHTML.includes('Not quite — try again!'))
  // Move past the retry cooldown without a real-time wait.
  solo.run('soloGame.journey.lastAttempts[0]=0')
  await solo.run("send('journeyGuess',undefined,soloGame.journey.questions[0].name,state.journey.id+':0')")
  assert.ok(solo.nodes['#entry'].innerHTML.includes('roundFeedback is-correct'))
 }
 assert.equal(solo.run('state.quiz?.phase||state.journey?.phase'),'reveal')
 // Complete the remaining rounds and verify that the final-answer result remains prominent.
 while(solo.run('screen')!=='results'){
  await solo.run(mode==='higher-lower'?"send('quizNext')":"send('journeyNext')")
  if(mode==='higher-lower')await solo.run("send('quizGuess',undefined,state.quiz.id+':'+(state.quiz.round-1),Number(soloGame.quiz.questions[soloGame.quiz.round].answer>soloGame.quiz.questions[soloGame.quiz.round].known))")
  else await solo.run("send('journeyGuess',undefined,soloGame.journey.questions[soloGame.journey.round].name,state.journey.id+':'+(state.journey.round-1))")
 }
 assert.ok(solo.nodes['#entry'].innerHTML.includes('Final round'))
 assert.ok(solo.nodes['#entry'].innerHTML.includes('roundFeedback is-correct'))
 await solo.run("send('reset')")
 assert.equal(solo.run('state.quiz?.round||state.journey?.round'),1)
 solo.run('leave()');assert.equal(solo.run('soloGame'),null)
 assert.equal(solo.requests.length,0)
}
console.log('PASS: hosted solo games work without room requests')
const a=await open(''), code=a.run('code')
assert.equal(a.run('role'),-1)
assert.ok(a.nodes['#arena'].innerHTML.includes('Bid €1M'))
a.run('invite()')
assert.ok(a.nodes['#modal'].innerHTML.includes(base+'/?room='+code))
const b=await open('?room='+code)
assert.equal(b.run('role'),1)
assert.equal(b.run('state.linked'),true)
const c=await open('?room='+code)
assert.ok(c.nodes['#modal'].innerHTML.includes('full'))
const sync=p=>p.run("request(code,{type:'sync'}).then(accept)")
await sync(a)
for(let i=0;i<22;i++){
 const first=a,second=b
 let steps=0
 while(!a.run('state.sold')){
  assert.ok(steps++<12)
  const who=a.run('state.turn')===0?a:b,other=who===a?b:a
  await who.run("send(state.bid&&state.teams[state.turn].passesLeft>0?'pass':'bid',state.turn,undefined,state.bid&&state.teams[state.turn].passesLeft===0?state.teams[state.turn].max:state.bid+1)")
  await sync(other)
 }
 assert.ok(first.run('state.sold')&&second.run('state.sold'))
 if(i<21){await a.run("send('next')");await sync(b)}
}
assert.equal(a.run('state.log.length'),22)
assert.equal(a.run('JSON.stringify(state.log)'),b.run('JSON.stringify(state.log)'))
assert.ok(a.nodes['#entry'].innerHTML.includes('Play again'))
console.log('PASS: online page, room creation, link joins, room capacity, both clients agree after 22 lots')
const play=async (p,type,seat,amount)=>{
 p.context.move={type,seat,amount}
 return p.run("request(code,{...move,rev:state.rev}).then(d=>{accept(d);return d.state})")
}
const fails=async(p,type,seat,amount)=>assert.rejects(()=>play(p,type,seat,amount))
// Verify the forced-buy rule in a real hosted room, including the two clients'
// pass buttons, replacement clues and a zero-allowance competitive pass.
const fhost=await open('',false)
await fhost.run("transportHost(2,100,{passLimit:2})")
const fcode=fhost.run('code'),fguest=await open('?room='+fcode,false)
await fguest.run("transportJoin('"+fcode+"')")
await sync(fhost)
for(const p of [fhost,fguest])assert.equal(await p.run("send('lobbyReady',undefined,String(state.lobby.epoch),1)"),true)
await sync(fhost);await play(fhost,'start');await sync(fguest)
const fp=JSON.parse(sql.prepare('SELECT payload FROM rooms WHERE code=?').get(fcode).payload)
fp.g.order=[...fp.g.order.filter(x=>x==='ST'),...fp.g.order.filter(x=>x!=='ST')]
fp.g.revision++
sql.prepare('UPDATE rooms SET payload=? WHERE code=?').run(JSON.stringify(fp),fcode)
await sync(fhost);await sync(fguest)
assert.equal(fhost.run('state.pos'),'ST')
assert.ok(!fhost.nodes['#arena'].innerHTML.includes('forcedPass'))
await play(fhost,'bid',0,1);await sync(fguest)
await play(fguest,'pass',1);await sync(fhost)
assert.equal(fguest.run('state.teams[1].passesLeft'),2)
await play(fhost,'next');await sync(fguest)
assert.equal(fguest.run('state.forcedBuy'),true)
assert.ok(fguest.nodes['#arena'].innerHTML.includes('Pass player · 2 left'))
assert.ok(fguest.nodes['#arena'].innerHTML.includes('Sign for €1M'))
for(let i=1;i>=0;i--){
 const before=JSON.parse(sql.prepare('SELECT payload FROM rooms WHERE code=?').get(fcode).payload).g.bags.ST[0][1]
 await play(fguest,'pass',1);await sync(fhost)
 const after=JSON.parse(sql.prepare('SELECT payload FROM rooms WHERE code=?').get(fcode).payload).g.bags.ST[0][1]
 assert.notEqual(before,after)
 assert.equal(fhost.run('state.lot'),2);assert.equal(fguest.run('state.turn'),1)
 assert.equal(fguest.run('state.teams[1].money'),100)
 assert.equal(fguest.run('state.teams[1].passesLeft'),i)
 assert.equal(fhost.run('JSON.stringify(state.hints)'),fguest.run('JSON.stringify(state.hints)'))
}
assert.match(fguest.nodes['#arena'].innerHTML,/data-act="pass"[^>]*disabled[^>]*>Pass player · 0 left/)
await fails(fguest,'pass',1)
await play(fguest,'bid',1,1);await sync(fhost)
await play(fhost,'next');await sync(fguest)
assert.equal(fhost.run('state.forcedBuy'),false)
await play(fhost,'pass',0);await sync(fguest)
assert.match(fguest.nodes['#arena'].innerHTML,/data-act="pass" data-i="1" >Pass<\/button>/)
await play(fguest,'pass',1);await sync(fhost)
assert.equal(fguest.run('state.teams[1].passesLeft'),0)
console.log('PASS: synchronized forced-buy redraws, per-manager counters, exhausted-token enforcement, free ordinary passes')
await play(a,'reset');await sync(b)
await fails(b,'budget',1,500)
for(const invalid of [10,1.5,10000,'120',null])await fails(a,'budget',0,invalid)
await play(a,'budget',0,150);await sync(b)
assert.equal(b.run('state.teams[1].money'),150)
assert.equal(b.nodes['#editBudget'].hidden,true)
assert.equal(a.nodes['#editBudget'].hidden,false)
for(const invalid of [0,1.5,'15',141])await fails(a,'bid',0,invalid)
await play(a,'bid',0,15);await sync(b)
assert.equal(a.nodes['#editBudget'].hidden,true)
assert.equal(b.run('state.bid'),15)
assert.ok(b.nodes['#arena'].innerHTML.includes('Raise to €16M'))
await fails(a,'budget',0,180)
await fails(b,'bid',1,15)
await play(b,'bid',1,22);await sync(a)
await play(a,'pass',0);await sync(b)
assert.equal(b.run('state.teams[1].money'),128)
assert.equal(a.run('state.log[0].price'),22)
await play(a,'reset')
assert.equal(a.run('state.budget'),150)
await play(a,'bid',0,140)
assert.equal(a.run('state.sold'),true)
assert.equal(a.run('state.teams[0].money'),10)
await play(a,'reset');await play(a,'drop',1);await play(a,'mode')
await play(a,'budget',0,200)
await play(a,'bid',0,15);await play(a,'bid',1,25)
await play(a,'undo');assert.equal(a.run('state.bid'),15)
await play(a,'bid',1);assert.equal(a.run('state.bid'),16)
await play(a,'bid',0,30);await play(a,'sell')
assert.equal(a.run('state.teams[0].money'),170)
await play(a,'undo');assert.equal(a.run('state.teams[0].money'),200)
await play(a,'undo');assert.equal(a.run('state.bid'),16)
console.log('PASS: live API permissions, €150M setup, €15M opening, counterbid, reserve, undo, refund, reset')
for(const n of [3,4]){
 const owner=await open('')
 owner.run('hostSetup()')
 assert.ok(owner.nodes['#modal'].innerHTML.includes('4 players'))
 owner.run("$('#playerCount').value='"+n+"';$('#hostBudget').valueAsNumber=185")
 await owner.run("$('#hostForm').onsubmit({preventDefault(){}})")
 assert.ok(owner.nodes['#modal'].innerHTML.includes('Copy invite link'))
 assert.equal(owner.run('state.budget'),185)
 assert.equal(owner.run('state.teams.length'),n)
 const room=owner.run('code')
 assert.match(room,/^[A-HJ-NP-Z2-9]{4}$/)
 const guests=[]
 for(let i=1;i<n;i++){
  const guest=await open('?room='+room)
  assert.equal(guest.run('role'),i)
  assert.equal(guest.run('state.budget'),185)
  assert.equal(guest.nodes['#arena'].innerHTML.match(/class="shirt"/g).length,n*11)
  guests.push(guest)
 }
 const extra=await open('?room='+room)
 assert.ok(extra.nodes['#modal'].innerHTML.includes('full'))
 await sync(owner)
 await fails(owner,'configure',2,100)
 await fails(guests[0],'configure',4,100)
 await fails(guests.at(-1),'bid',0,1)
 await play(owner,'drop',n-1)
 assert.equal(owner.run('state.linked'),true)
 await assert.rejects(()=>sync(guests.at(-1)))
 const replacement=await open('?room='+room)
 assert.equal(replacement.run('role'),n-1)
 guests[n-2]=replacement
 const clients=[owner,...guests]
 const syncAll=()=>Promise.all(clients.map(sync))
 await syncAll()
 for(let lot=0;lot<n*11;lot++){
  let steps=0
  while(!owner.run('state.sold')){
   const turn=owner.run('state.turn')
   assert.ok(turn>=0&&turn<n&&steps++<20)
   const who=clients[turn]
   const type=who.run('state.bid&&state.teams[state.turn].passesLeft>0')&&steps>2?'pass':'bid'
   const amount=who.run('state.bid&&state.teams[state.turn].passesLeft===0?state.teams[state.turn].max:state.bid+1')
   await play(who,type,turn,amount)
   await syncAll()
  }
  const agreed=owner.run('JSON.stringify(state.log)')
  for(const c of clients)assert.equal(c.run('JSON.stringify(state.log)'),agreed)
  if(lot<n*11-1){await play(owner,'next');await syncAll()}
 }
 assert.equal(owner.run('state.log.length'),n*11)
 assert.equal(owner.run('new Set(state.log.map(p=>p.name)).size'),n*11)
 assert.ok(owner.run('state.teams.every(t=>t.players.length===11&&t.money>=0)'))
 assert.ok(owner.nodes['#entry'].innerHTML.includes('Play again'))
 await play(owner,'reset');await syncAll()
 assert.ok(clients.every(c=>c.run('state.budget===185&&state.log.length===0')))
}
const create=async (room,players,budget)=>(await request('/auction/room',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({code:room,key:'V'.repeat(26),type:'host',players,budget})})).json()
assert.ok((await create('VVVVVV2',5,100)).error)
assert.ok((await create('VVVVVV3',4,null)).error)
const created=await create('VVVVVV4',4,222)
assert.equal(created.state.teams.length,4)
assert.ok(created.state.teams.every(t=>t.money===222))
console.log('PASS: hosted 3/4-manager setup, 77 synchronized sales, room capacity, seat release, rematch and creation validation')
const lobbyOwner=await open('',false)
assert.ok(lobbyOwner.nodes['#entry'].innerHTML.includes('Host a game'))
assert.equal(lobbyOwner.requests.length,0)
lobbyOwner.run('hostScreen()')
assert.ok(lobbyOwner.nodes['#entry'].innerHTML.indexOf('id="advancedRules"')<lobbyOwner.nodes['#entry'].innerHTML.indexOf('id="passLimit"'))
assert.ok(lobbyOwner.nodes['#entry'].innerHTML.includes('<option value="3" selected>3 passes</option>'))
assert.ok(!lobbyOwner.nodes['#entry'].innerHTML.includes('Unlimited'))
lobbyOwner.run(`$('input[name="players"]:checked').value='4';$('#setupBudget').value='175'`)
await lobbyOwner.run("$('#createRoom').onsubmit({preventDefault(){}})")
assert.equal(lobbyOwner.run('state.phase'),'lobby')
assert.equal(lobbyOwner.run('state.budget'),175)
assert.ok(lobbyOwner.nodes['#entry'].innerHTML.includes('Waiting for players'))
await fails(lobbyOwner,'start')
const lobbyCode=lobbyOwner.run('code'),lobbyClients=[lobbyOwner]
for(let i=1;i<4;i++){
 const guest=await open('?room='+lobbyCode,false)
 assert.ok(guest.nodes['#entry'].innerHTML.includes('Join a game'))
 guest.run("$('#roomInput').value='"+lobbyCode+"'")
 await guest.run("$('#joinRoom').onsubmit({preventDefault(){}})")
 assert.equal(guest.run('state.phase'),'lobby')
 assert.equal(guest.run('role'),i)
 lobbyClients.push(guest)
}
await Promise.all(lobbyClients.map(sync))
assert.ok(lobbyOwner.run('lobbyConnected()'));assert.equal(lobbyOwner.run('lobbyReady()'),false)
assert.ok(lobbyClients.every(c=>c.nodes['#entry'].innerHTML.includes('0 / 4 ready')))
await fails(lobbyClients[1],'start')
const form=async(p,name)=>p.run("send('formation',undefined,'"+name+"')")
assert.equal(await form(lobbyOwner,'3-5-2'),false)
assert.equal(await form(lobbyClients[1],'4-4-2'),false)
assert.equal(await form(lobbyOwner,'4-4-2'),true)
await Promise.all(lobbyClients.map(sync))
assert.ok(lobbyClients.every(c=>c.run("state.formation==='4-4-2'")))
await play(lobbyOwner,'drop',3)
assert.equal(lobbyOwner.run('lobbyReady()'),false)
await fails(lobbyOwner,'start')
const replacement=await open('?room='+lobbyCode,false)
await replacement.run("transportJoin('"+lobbyCode+"')")
lobbyClients[3]=replacement
await Promise.all(lobbyClients.map(sync))
await fails(lobbyOwner,'start')
for(const p of lobbyClients){assert.equal(await p.run("send('lobbyReady',undefined,String(state.lobby.epoch),1)"),true)}
await Promise.all(lobbyClients.map(sync))
assert.ok(lobbyOwner.run('lobbyReady()'))
assert.equal(await lobbyClients[1].run("send('lobbyChat',undefined,'<b>hello</b>',state.lobby.epoch)"),true)
await sync(lobbyOwner)
assert.ok(lobbyOwner.nodes['#entry'].innerHTML.includes('&lt;b&gt;hello&lt;/b&gt;'))
await play(lobbyOwner,'start')
await Promise.all(lobbyClients.map(sync))
assert.ok(lobbyClients.every(c=>c.run("state.phase==='auction'&&state.budget===175&&state.formation==='4-4-2'")))
assert.ok(lobbyClients.every(c=>c.nodes['#arena'].innerHTML.match(/class="shirt"/g).length===44))
await play(lobbyOwner,'reset')
await Promise.all(lobbyClients.map(sync))
assert.ok(lobbyClients.every(c=>c.run("state.phase==='lobby'")))
console.log('PASS: hosted landing and setup, join form, ready lobby, guest restrictions, formation synchronization, seat replacement, start and rematch')
// Test the hosted transport's actual role-specific responses and UI renderers.
const raceHost=await open('',false)
raceHost.run('modeScreen()');assert.ok(raceHost.nodes['#entry'].innerHTML.includes('Career Journey'))
raceHost.run('journeySetup()');assert.ok(raceHost.nodes['#entry'].innerHTML.includes('Seven longer careers'))
await raceHost.run("transportHost(2,100,{gameMode:'career-journey'})")
const raceCode=raceHost.run('code'),raceGuest=await open('?room='+raceCode,false)
await raceGuest.run("transportJoin('"+raceCode+"')")
await sync(raceHost);for(const p of [raceHost,raceGuest])assert.equal(await p.run("send('lobbyReady',undefined,String(state.lobby.epoch),1)"),true);await sync(raceHost);await play(raceHost,'start');await sync(raceGuest)
assert.ok(raceHost.nodes['#entry'].innerHTML.includes('Who is this footballer?'))
assert.ok(raceGuest.nodes['#entry'].innerHTML.includes('journeyAnswer'))
assert.equal(raceHost.run("'answer' in state.journey"),false)
const authority=JSON.parse(sql.prepare('SELECT payload FROM rooms WHERE code=?').get(raceCode).payload).g.journey
raceGuest.context.guess=authority.questions[0].name
raceGuest.context.token=authority.id+':0'
assert.equal(await raceGuest.run("send('journeyGuess',undefined,guess,token)"),true)
await sync(raceHost)
assert.equal(raceHost.run('state.journey.winner'),1)
assert.equal(raceHost.run('state.journey.scores[1]'),1)
assert.ok(raceHost.nodes['#entry'].innerHTML.includes('Round lost'))
assert.ok(raceGuest.nodes['#entry'].innerHTML.includes('roundFeedback is-correct'))
await play(raceHost,'reset');await sync(raceGuest)
assert.equal(raceGuest.run('state.phase'),'lobby')

const powerHost=await open('',false)
await powerHost.run("transportHost(2,100,{power:true,market:true})")
const powerCode=powerHost.run('code'),powerGuest=await open('?room='+powerCode,false)
await powerGuest.run("transportJoin('"+powerCode+"')")
await sync(powerHost);for(const p of [powerHost,powerGuest])assert.equal(await p.run("send('lobbyReady',undefined,String(state.lobby.epoch),1)"),true);await sync(powerHost);await play(powerHost,'start');await sync(powerGuest)
assert.ok(powerHost.nodes['#arena'].innerHTML.includes('Private power card'))
assert.ok(powerGuest.nodes['#arena'].innerHTML.includes('Private power card'))
assert.notEqual(powerHost.run('state.power.kind'),powerGuest.run('state.power.kind'))
assert.equal(await powerGuest.run("send('pause')"),false)
assert.equal(await powerHost.run("send('pause')"),true)
await sync(powerGuest)
assert.equal(powerGuest.run('state.paused'),true)
assert.ok(powerGuest.nodes['#arena'].innerHTML.includes('Auction paused'))
assert.equal(await powerGuest.run("send('resume')"),false)
assert.equal(await powerHost.run("send('resume')"),true)
await sync(powerGuest)
assert.equal(powerGuest.run('state.paused'),false)
const authorityP=JSON.parse(sql.prepare('SELECT payload FROM rooms WHERE code=?').get(powerCode).payload)
authorityP.g.powerCards[0]={kind:'scout',used:false,hint:null,protected:null}
authorityP.g.revision++
sql.prepare('UPDATE rooms SET payload=? WHERE code=?').run(JSON.stringify(authorityP),powerCode)
await sync(powerHost);await sync(powerGuest)
assert.equal(await powerHost.run("send('power',0,undefined,state.lot)"),true)
await sync(powerGuest)
assert.ok(powerHost.run('state.power.hint'))
assert.equal(powerGuest.run('state.power.hint'),null)
assert.ok(powerHost.nodes['#arena'].innerHTML.includes('Your private clue'))
// Finish the room without bypassing the game rules; only the host may simulate.
for(let i=0;i<22;i++){
 let steps=0
 while(!powerHost.run('state.sold')){
  assert.ok(steps++<12)
  const who=powerHost.run('state.turn')===0?powerHost:powerGuest,other=who===powerHost?powerGuest:powerHost
  assert.equal(await who.run("send(state.bid&&state.teams[state.turn].passesLeft>0?'pass':'bid',state.turn,undefined,state.bid&&state.teams[state.turn].passesLeft===0?state.teams[state.turn].max:state.bid+1)"),true)
  await sync(other)
 }
 if(i<21){await powerHost.run("send('next')");await sync(powerGuest)}
}
while(powerHost.run("state.phase==='market'")){
 const p=powerHost.run('state.marketTurn')===0?powerHost:powerGuest
 await p.run("send('marketPass',state.marketTurn)");await sync(powerHost);await sync(powerGuest)
}
assert.ok(powerHost.nodes['#entry'].innerHTML.includes('Simulate match'))
assert.ok(powerGuest.nodes['#entry'].innerHTML.includes('Your match tactics'))
assert.equal(await powerGuest.run("send('matchTactic',0,'counter')"),false)
assert.equal(await powerGuest.run("send('matchTactic',1,'counter')"),true)
await sync(powerHost)
assert.equal(powerHost.run('state.matchTactic'),'balanced')
assert.equal(powerGuest.run('state.matchTactic'),'counter')
assert.equal(powerHost.run('state.matchTacticsReady[1]'),true)
assert.equal(await powerHost.run("send('matchTactic',0,'press')"),true)
await sync(powerGuest)
assert.equal(powerGuest.run('state.matchTactic'),'counter')
assert.ok(powerHost.nodes['#entry'].innerHTML.includes('Bargain Hunter'));assert.ok(powerGuest.nodes['#entry'].innerHTML.includes('Defensive Wall'));assert.equal(await powerGuest.run("send('simulate')"),false)
assert.equal(await powerHost.run("send('simulate')"),true);await sync(powerGuest)
assert.ok(powerHost.nodes['#entry'].innerHTML.includes('What decided the match'))
for(const client of [powerHost,powerGuest]){
 assert.ok(client.nodes['#entry'].innerHTML.includes('Match scorecard'))
 assert.ok(client.nodes['#entry'].innerHTML.includes('Shots on target'))
 assert.ok(client.nodes['#entry'].innerHTML.includes('Position fit'))
 assert.equal(client.run('state.simulation.profiles[0].tactic'),'press')
 assert.equal(client.run('state.simulation.profiles[1].tactic'),'counter')
}
assert.equal(await powerGuest.run("send('matchTactic',1,'balanced')"),false)
assert.equal(powerHost.run('JSON.stringify(state.simulation)'),powerGuest.run('JSON.stringify(state.simulation)'))
console.log('PASS: hosted Career Journey UI/first correct guess, role-specific power-card views/private clue, full auction and shared simulation UI')
// Cosmetic events use a separate counter, so a guest's reaction does not
// invalidate a bid drawn up at the previous auction revision.
const polishHost=await open('',false)
await polishHost.run("transportHost(2,100,{})")
const polishCode=polishHost.run('code'),polishGuest=await open('?room='+polishCode,false)
await polishGuest.run("transportJoin('"+polishCode+"')")
await sync(polishHost);for(const p of [polishHost,polishGuest])assert.equal(await p.run("send('lobbyReady',undefined,String(state.lobby.epoch),1)"),true);await sync(polishHost);await play(polishHost,'start');await sync(polishGuest)
assert.match(polishHost.nodes['#arena'].innerHTML,/Your turn|Bidding turn/)
assert.ok(polishHost.nodes['#arena'].innerHTML.includes('React: Fire'))
const revBeforeReaction=polishHost.run('state.rev')
const firstMarkup=polishHost.nodes['#arena'].innerHTML
assert.equal(await polishGuest.run("send('react',1,'fire',state.lot)"),true)
await polishHost.run("request(code,{type:'sync',rev:state.rev,reactionSeq:state.reactionSeq}).then(accept)")
assert.equal(polishHost.run('state.rev'),revBeforeReaction)
assert.equal(polishHost.run('state.reactions[0].kind'),'fire')
assert.equal(polishHost.nodes['#arena'].innerHTML,firstMarkup)
assert.equal(polishHost.run("reactionBubble(1).includes('🔥')"),true)
assert.equal((await polishHost.run("request(code,{type:'sync',rev:state.rev,reactionSeq:state.reactionSeq})")).state,null)
await play(polishHost,'bid',0,15);await sync(polishGuest)
await play(polishGuest,'pass',1);await sync(polishHost)
assert.ok(polishHost.nodes['#arena'].innerHTML.includes('saleFlip'))
assert.ok(polishGuest.nodes['#arena'].innerHTML.includes('−€15M'))
assert.ok(polishHost.nodes['#arena'].innerHTML.includes('€15M'))
assert.equal(polishHost.run('state.teams[0].money'),85)
assert.ok(polishHost.nodes['#arena'].innerHTML.includes('badgeSigned'))
assert.ok(polishGuest.nodes['#arena'].innerHTML.includes('slotNew'))
assert.equal(polishGuest.run('state.teams[0].playerInfo.length'),1)
assert.ok(polishGuest.run('state.teams[0].playerInfo[0].clubs.length'))
assert.equal(await polishGuest.run("send('kit',0,undefined,5)"),false)
assert.equal(await polishGuest.run("send('kit',1,undefined,5)"),true)
await sync(polishHost)
assert.equal(polishHost.run('state.teams[1].kit'),5)
assert.ok(polishHost.nodes['#arena'].innerHTML.includes('--team:#eddb80'))
polishGuest.run("playerInfo(0,state.teams[0].players[0].name)")
assert.ok(polishGuest.nodes['#modal'].innerHTML.includes('Known clubs'))
console.log('PASS: hosted cosmetic reaction polling, sale/badge animations, signed-only player profile and synchronized kit ownership')
if(process.argv.includes('--serve')){
 createServer(async(req,res)=>{
 let body='';for await(const chunk of req)body+=chunk
 const r=await request(req.url,{method:req.method,headers:req.headers,body:body||undefined})
 res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()))
 }).listen(8348,'127.0.0.1',()=>console.log('http://127.0.0.1:8348/'))
}
