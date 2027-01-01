import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import worker from './dist/server/index.js'
const sql=new DatabaseSync(':memory:')
sql.exec(readFileSync('drizzle/0000_auction_rooms.sql','utf8'))
const env={DB:{prepare(query){const s=sql.prepare(query);return {bind(...args){return {async first(){return s.get(...args)},async run(){return {meta:s.run(...args)}}}}}}}}
const base='https://game.test'
const request=(path,options={})=>worker.fetch(new Request(base+path,options),env,{waitUntil(){}})
const page=await(await request('/')).text()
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

const sync=p=>p.run("request(code,{type:'sync'}).then(accept)")
const play=async (p,type,seat,amount)=>assert.equal(await p.run('send('+[type,seat,undefined,amount].map(v=>v===undefined?'undefined':JSON.stringify(v)).join(',')+')'),true)

const host=await open('',false)
host.run('journeySetup()')
assert.ok(host.nodes['#entry'].innerHTML.includes('Time per round'))
assert.ok(host.nodes['#entry'].innerHTML.includes('45 seconds'))
host.context.document.querySelector('input[name="players"]:checked').value='2'
host.context.document.querySelector('#journeyTimer').value='45'
await host.nodes['#createQuiz'].onsubmit({preventDefault(){}})
assert.equal(host.requests.find(r=>r.type==='host').options.journeyTimer,45)
assert.equal(host.run('state.journeyTimer'),45)
const code=host.run('code'),guest=await open('?room='+code,false)
await guest.run("transportJoin('"+code+"')")
await sync(host)
for(const p of [host,guest])assert.equal(await p.run("send('lobbyReady',undefined,String(state.lobby.epoch),1)"),true)
await sync(host);await play(host,'start');await sync(guest)
for(const p of [host,guest]){
 assert.equal(p.run('state.journeyTimer'),45)
 assert.ok(p.run('state.journey.roundDeadline>state.journey.deadline'))
 assert.ok(p.nodes['#entry'].innerHTML.includes('Round remaining'))
 assert.ok(!p.run("'answer' in state.journey"))
}
assert.equal(host.run('state.journey.roundDeadline'),guest.run('state.journey.roundDeadline'))
assert.equal(host.run('state.journey.deadline'),guest.run('state.journey.deadline'))
console.log('PASS: hosted timer selector, submitted 45 seconds, both clients synchronized, undisclosed answer remains hidden')
