import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {fresh,action,view,pool,matchProfiles} from './dist/engine.mjs'
for(const count of [2,3,4]){
 const g=fresh(Array.from({length:count},(_,i)=>'Manager '+i),true,100,'4-3-3',false,{wildcard:true})
 g.linked=true
 const go=(role,type,fields={})=>action(g,role,{type,rev:g.revision,...fields})
 assert.equal(view(g,-1).teams[0].playerInfo.length,0)
 assert.ok(view(g,-1).teams.every(t=>t.budgetStart===100))
 assert.ok(go(1,'kit',{seat:0,amount:5}))
 assert.ok(go(-1,'kit',{seat:1,amount:5}))
 assert.ok(go(1,'kit',{seat:1,amount:9}))
 assert.equal(go(1,'kit',{seat:1,amount:5}),undefined)
 assert.equal(view(g,-1).teams[1].kit,5)
 assert.equal(view(g,1).teams[1].kit,5)
 // Every authority client receives only signed metadata; no clue or unsigned candidate enters it.
 const opener=view(g).turn
 assert.equal(go(opener||-1,'bid',{seat:opener,amount:8}),undefined)
 while(!g.sold){const i=view(g).turn;assert.equal(go(i||-1,'pass',{seat:i}),undefined)}
 const winner=view(g).teams[opener],p=winner.players[0],info=winner.playerInfo[0]
 assert.equal(info.name,p.name);assert.ok(info.nation&&info.clubs.length);assert.equal(info.penalty,0)
 assert.equal(winner.money,92);assert.ok(view(g).teams.filter((_,i)=>i!==opener).every(t=>!t.playerInfo.length))
 assert.equal(go(-1,'reset'),undefined);assert.equal(view(g).teams[1].kit,5)
}
const html=readFileSync('dist/BlindXI.html','utf8'),script=html.split('<script>')[1].split('</script>')[0],nodes={}
const doc={querySelector(s){return nodes[s]??={innerHTML:'',style:{},classList:{add(){},remove(){},toggle(){}},querySelector(){},querySelectorAll(){return[]},showModal(){this.open=true},close(){this.open=false}}},querySelectorAll(){return[]},addEventListener(){}}
const ctx=vm.createContext({document:doc,window:{},location:{protocol:'file:'},URLSearchParams,crypto,console,localStorage:{getItem(){},setItem(){}},setTimeout(){},clearTimeout(){},setInterval(){},clearInterval(){}})
const run=s=>vm.runInContext(s,ctx);run(script);run('localPlay()')
for(const n of [2,3,4]){
 run(`game=fresh(Array.from({length:${n}},(_,i)=>'Manager '+i),true,100,'4-3-3',false,{wildcard:true});code='TESTUI'+${n};render(view(game,-1))`)
 assert.equal(nodes['#arena'].innerHTML.match(/class="shirt"/g).length,n*11)
 assert.equal(nodes['#arena'].innerHTML.match(/class="budgetGauge /g).length,n)
 assert.ok(nodes['#arena'].innerHTML.includes('currentSlot'))
 assert.ok(nodes['#arena'].innerHTML.includes('squadNavigation'))
 assert.ok(nodes['#arena'].innerHTML.includes('auctionActions'))
 run("toggleSquadView(0,'list');render(view(game,-1))")
 assert.match(nodes['#arena'].innerHTML,/data-squad-pitch hidden/)
 assert.match(nodes['#arena'].innerHTML,/data-squad-list >/)
 run("toggleSquadView(0,'pitch');render(view(game,-1))")
}
run(`game=fresh(['Alpha','Bravo'],true,100,'4-3-3');game.log=[{name:'Lionel Messi',pos:'RW',rating:98,price:10,seat:0},{name:'Neymar',pos:'LW',rating:95,price:12,seat:0}];render(view(game,-1))`)
assert.ok(nodes['#arena'].innerHTML.includes('class="chemLine clubLink"'))
assert.ok(nodes['#arena'].innerHTML.includes('legendSlot'))
assert.ok(nodes['#arena'].innerHTML.includes('positionFull'))
run("playerInfo(0,'Lionel Messi')")
assert.ok(nodes['#modal'].innerHTML.includes('Neymar'));assert.ok(nodes['#modal'].innerHTML.includes('Barcelona'));assert.ok(nodes['#modal'].innerHTML.includes('€10M'))
run("kitPicker(0)");assert.equal(nodes['#modal'].innerHTML.match(/data-act="kitColor"/g).length,8)
console.log('PASS: 2–4 teams, signed metadata only, synchronized kit ownership/reset, squad views, budget, chemistry lines, player modal, current lot and responsive markup')
