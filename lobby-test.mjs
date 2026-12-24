import assert from 'node:assert/strict'
import {fresh,view,action,createLobby,formationLayout,availableFormations,pool} from './dist/engine.mjs'
const readyAll=g=>g.teams.forEach((_,i)=>assert.equal(action(g,i||-1,{type:'lobbyReady',name:String(view(g).lobby.epoch),amount:1,present:g.teams.map(()=>true)}),undefined))
const call=(g,type,options={})=>action(g,options.role??-1,{...options,type,rev:g.revision})
assert.equal(createLobby(5,100),null)
assert.equal(createLobby(2,10),null)
let games=0,sales=0
for(const n of [2,3,4]){
 for(const shape of availableFormations(n)){
  for(let trial=0;trial<16;trial++){
   const budget=[11,97,150,999][trial%4],g=createLobby(n,budget)
   assert.equal(view(g).phase,'lobby')
   assert.deepEqual(view(g).hints,[])
   assert.ok(call(g,'bid',{seat:0,amount:1}))
   assert.ok(call(g,'start',{ready:false}))
   assert.ok(call(g,'start',{role:1,ready:true}))
   assert.ok(call(g,'formation',{name:shape,role:1,ready:true}))
   assert.ok(call(g,'formation',{name:'bad',ready:true}))
   assert.ok(call(g,'formation',{name:shape,ready:false}))
   if(n===4)assert.ok(call(g,'formation',{name:'3-5-2',ready:true}))
   g.linked=true
   assert.equal(call(g,'formation',{name:shape,ready:true}),undefined)
   const layout=formationLayout(shape)
   assert.equal(layout.length,11)
   assert.equal(view(g).formation,shape)
   assert.equal(g.linked,true)
   readyAll(g);assert.equal(call(g,'start',{ready:true}),undefined)
   assert.equal(view(g).phase,'auction')
   assert.ok(call(g,'formation',{name:'4-3-3',ready:true}))
   assert.ok(call(g,'start',{ready:true}))
   assert.ok(view(g).teams.every(t=>t.money===budget))
   for(let i=0;i<n*11;i++){
    assert.equal(view(g).lot,i+1)
    const elig=view(g).teams.filter(t=>t.open).length
    if(elig>1&&trial%2&&i%5===0&&view(g).teams.filter(t=>t.open).every(t=>t.passesLeft>0)){
     for(let x=0;x<elig;x++){
      const s=view(g);assert.equal(call(g,'pass',{seat:s.turn,role:s.turn||-1}),undefined)
     }
    }
    let steps=0
    while(!g.sold){
     const s=view(g),turn=s.turn
     assert.ok(Number.isInteger(turn)&&steps++<80)
     const t=s.teams[turn],pass=s.bid&&steps>2&&t.passesLeft>0
     const amount=s.bid&&t.passesLeft===0?t.max:s.bid+1
     assert.equal(call(g,pass?'pass':'bid',{seat:turn,role:turn||-1,amount}),undefined)
    }
    sales++
    if(i<n*11-1)assert.equal(call(g,'next'),undefined)
   }
   assert.ok(view(g).done)
   assert.equal(new Set(g.log.map(x=>x.name)).size,n*11)
   for(const t of view(g).teams){assert.deepEqual(t.players.map(p=>p.pos).sort(),layout.slice().sort());assert.ok(t.money>=0)}
   assert.equal(call(g,'reset'),undefined)
   assert.equal(view(g).phase,'lobby')
   assert.equal(view(g).formation,shape)
   assert.equal(view(g).budget,budget)
   assert.equal(view(g).linked,true)
   games++
  }
 }
}
console.log('PASS:',games,'complete formation-specific auctions;',sales,'unique-player sales; lobby locks, host-only formation/start, rematch, budget and shape validation')
