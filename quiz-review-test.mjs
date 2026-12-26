import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'
import {createLobby,createSoloQuiz,action,view,advanceClock,journeyMatches,isFreeAgentUpgrade} from './dist/engine.mjs'
const move=(g,seat,type,extra={},now=100000)=>action(g,seat||-1,{type,seat,rev:g.revision,ready:true,present:g.teams.map(()=>true),...extra},now)
function start(n,opts){
 const g=createLobby(n,200,opts);g.linked=true
 for(let i=0;i<n;i++)assert.equal(move(g,i,'lobbyReady',{amount:1,name:String(g.lobbyState.epoch)}),undefined)
 assert.equal(move(g,0,'start'),undefined);return g
}
function answer(g,seat,right=true){
 const q=g.quiz,p=q.questions[q.round],correct=p.answer>p.known?1:0
 return move(g,seat,'quizGuess',{name:q.id+':'+q.round,amount:right?correct:1-correct})
}
function regular(g,leaders){
 for(let r=0;r<10;r++){
  const v=view(g).quiz
  assert.equal(v.round,r+1);assert.equal(v.total,10)
  assert.ok(!Object.hasOwn(v,'history')&&!Object.hasOwn(v,'answer')&&!Object.hasOwn(v,'guesses'))
  for(let i=0;i<g.teams.length;i++)assert.equal(answer(g,i,leaders.includes(i)),undefined)
  if(r<9)assert.equal(move(g,0,'quizNext'),undefined)
 }
}
for(const count of [2,3,4]){
 let g=start(count,{gameMode:'higher-lower',suddenDeath:false})
 regular(g,[0,1])
 let v=view(g).quiz
 assert.equal(v.phase,'finished');assert.deepEqual(v.winners,[0,1]);assert.equal(v.history.length,10)
 assert.ok(v.history.every((r,i)=>r.round===i+1&&r.answer!==r.known&&r.eligible.length===count))
 g=start(count,{gameMode:'higher-lower',suddenDeath:true})
 regular(g,[0])
 assert.equal(view(g).quiz.phase,'finished');assert.deepEqual(view(g).quiz.winners,[0])
 g=start(count,{gameMode:'higher-lower',suddenDeath:true})
 regular(g,[0,1]);assert.equal(view(g).quiz.nextTiebreak,true);assert.equal(view(g).quiz.phase,'reveal')
 assert.equal(move(g,0,'quizNext'),undefined);v=view(g).quiz
 assert.equal(v.tiebreak,true);assert.equal(v.tiebreakRound,1);assert.deepEqual(v.eligible,[0,1]);assert.equal(v.total,10)
 if(count>2)assert.ok(answer(g,2))
 // Both wrong: neither is eliminated. No extra points. Then one right, one timed out.
 assert.equal(answer(g,0,false),undefined);assert.equal(answer(g,1,false),undefined)
 assert.deepEqual(view(g).quiz.contenders,[0,1]);assert.equal(view(g).quiz.nextTiebreak,true)
 assert.equal(move(g,0,'quizNext'),undefined);assert.equal(answer(g,1),undefined)
 assert.equal(advanceClock(g,g.quiz.deadline),true);v=view(g).quiz
 assert.deepEqual(v.winners,[1]);assert.equal(v.phase,'finished');assert.equal(v.history.length,12)
 assert.equal(v.history.at(-1).guesses[0],null);assert.deepEqual(v.scores,[10,10,...Array(count-2).fill(0)])
 const keys=v.history.map(r=>JSON.stringify([r.label,r.context,...[r.a,r.b].sort()]));assert.equal(new Set(keys).size,12)
 assert.equal(move(g,0,'reset'),undefined);assert.equal(view(g).quiz,null);assert.equal(view(g).quizSuddenDeath,true)
}
const playoff=start(4,{gameMode:'higher-lower',suddenDeath:true})
regular(playoff,[0,1,2,3]);assert.equal(move(playoff,0,'quizNext'),undefined)
for(let i=0;i<4;i++)assert.equal(answer(playoff,i,i<2),undefined)
assert.deepEqual(view(playoff).quiz.contenders,[0,1])
assert.equal(move(playoff,0,'quizNext'),undefined);assert.ok(answer(playoff,2));assert.ok(answer(playoff,3))
assert.equal(answer(playoff,0),undefined);assert.equal(answer(playoff,1,false),undefined)
assert.deepEqual(view(playoff).quiz.winners,[0])
const cap=start(2,{gameMode:'higher-lower',suddenDeath:true});regular(cap,[0,1])
for(let i=0;i<8;i++){assert.equal(move(cap,0,'quizNext'),undefined);assert.equal(answer(cap,0),undefined);assert.equal(answer(cap,1),undefined)}
assert.equal(view(cap).quiz.phase,'finished');assert.deepEqual(view(cap).quiz.winners,[0,1]);assert.equal(view(cap).quiz.history.length,18)
const solo=createSoloQuiz('higher-lower',100000)
for(let i=0;i<10;i++){if(i===1)advanceClock(solo,solo.quiz.deadline);else assert.equal(answer(solo,0,i!==2),undefined);if(i<9)assert.equal(move(solo,0,'quizNext'),undefined)}
assert.equal(view(solo).quiz.history.length,10);assert.equal(view(solo).quiz.scores[0],8);assert.equal(view(solo).quiz.history[1].guesses[0],null)
assert.equal(move(solo,0,'reset'),undefined);assert.equal(solo.quiz.history.length,0)
// Parse trusted local data source as a literal and exercise every exact name/alias.
const data=readFileSync('lib/journeys.ts','utf8'),journeys=JSON.parse(data.slice(data.indexOf('export const journeys=')+'export const journeys='.length,data.indexOf('\n]')+2))
assert.equal(journeys.length,200);assert.equal(new Set(journeys.map(x=>x[0])).size,200)
const norm=s=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]/g,'')
assert.equal(new Set(journeys.map(x=>norm(x[0]))).size,200)
for(const [name,nation,position,clubs,aliases] of journeys){
 assert.ok(name&&nation&&position&&clubs&&aliases)
 assert.equal(new Set(clubs.split('|')).size,clubs.split('|').length)
 assert.equal(journeyMatches({name,aliases:aliases.split('|')},name),true)
}
const seen=new Set()
for(let i=0;i<200;i++){
 const g=createSoloQuiz('career-journey',100000),qs=g.journey.questions
 assert.equal(new Set(qs.map(p=>p.name)).size,10);assert.ok(qs.slice(0,7).every(p=>p.clubs.length>=4));assert.ok(qs.slice(7).every(p=>p.clubs.length<=3))
 qs.forEach(p=>seen.add(p.name))
}
assert.ok(seen.size>=190,seen.size)
// Full auction, a real free-agent signing, then rematch. No stale market fields.
const g=start(2,{mode:'reverse',market:true})
for(let i=0;i<22;i++){
 const now=g.reverse.startedAt+30000,seat=view(g).teams.findIndex(t=>t.naturalOpen)
 assert.equal(move(g,seat,'claim',{amount:1},now),undefined)
 if(i<21)assert.equal(move(g,0,'next',{},now),undefined)
}
let signed=0
while(g.phase==='market'){
 const v=view(g),seat=v.marketTurn,t=v.teams[seat],options=t.players.flatMap(give=>v.marketCandidates.filter(want=>isFreeAgentUpgrade(give,want,t.money)).map(want=>({give,want})))
 assert.ok(options.length);const {give,want}=options[0];assert.equal(move(g,seat,'marketSign',{name:JSON.stringify({give:give.name,want:want.name})}),undefined);signed++
}
assert.ok(signed>0);assert.ok(view(g).marketSignings.length>0)
assert.equal(move(g,0,'reset'),undefined)
for(const k of ['marketCandidates','marketSignings','marketOrder','marketLocked','offers','trades'])assert.deepEqual(g[k],[],k)
for(const k of ['marketVersion','marketPlayers','marketCash','marketAllowance','marketTurn'])assert.equal(g[k],null,k)
// Browser markup tests: the standalone bundle uses the same UI and data.
const html=readFileSync('dist/BlindXI.html','utf8'),script=html.split('<script>')[1].split('</script>')[0],nodes={}
const doc={querySelector(s){return nodes[s]??={innerHTML:'',style:{},classList:{add(){},remove(){},toggle(){}},querySelector(){},querySelectorAll(){return[]},setAttribute(){},showModal(){},close(){}}},querySelectorAll(){return[]},addEventListener(){}}
const ctx=vm.createContext({document:doc,window:{},location:{protocol:'file:'},URLSearchParams,crypto,console,localStorage:{getItem(){},setItem(){}},setTimeout(){},clearTimeout(){},setInterval(){},clearInterval(){}})
const run=s=>vm.runInContext(s,ctx);run(script)
run("quizSetup(2,'',false,true)");assert.ok(nodes['#entry'].innerHTML.includes('Sudden death tiebreaker'));assert.match(nodes['#entry'].innerHTML,/id="quizSuddenDeath"[^>]*checked/)
ctx.finished=view(playoff,-1);run('state=finished;role=-1;online=true;renderGameResults()')
assert.match(nodes['#entry'].innerHTML,/Answer review/);assert.match(nodes['#entry'].innerHTML,/Team Alpha wins!/);assert.equal((nodes['#entry'].innerHTML.match(/class="quizReviewRound"/g)||[]).length,12)
ctx.saved=g;run("saved.marketVersion=2;saved.marketCandidates=[{name:'stale'}];saved.marketSignings=[{gain:2}];saved.marketPlayers=[{name:'stale'}];upgradeAuction(saved)")
assert.equal(ctx.saved.marketCandidates.length,0);assert.equal(ctx.saved.marketSignings.length,0);assert.equal(ctx.saved.marketPlayers,null)
console.log('PASS: optional 2–4-manager playoffs, tiebreak elimination and cap, fixed scores, private guesses, complete review, solo, 200 distinct careers, 7 long/3 short, real market signing/rematch, persisted stale market migration, setup/results markup')
