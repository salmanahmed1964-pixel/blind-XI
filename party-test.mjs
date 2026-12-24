import assert from 'node:assert/strict'
import {action,view,createLobby,advanceClock,cancelShootout} from './dist/engine.mjs'
const go=(g,role,type,params={},now=1000)=>action(g,role,{type,rev:g.revision,present:g.teams.map(()=>true),ready:true,...params},now)
for(let count of [2,3,4]){
 let g=createLobby(count,100,{gameMode:'higher-lower'});g.linked=true
 assert.equal(view(g).gameMode,'higher-lower')
 assert.ok(go(g,1,'start'))
 assert.ok(go(g,-1,'start',{ready:false}))
 assert.equal(go(g,-1,'start'),undefined)
 assert.equal(view(g).phase,'quiz')
 for(let round=0;round<10;round++){
  let q=g.quiz;let v=view(g).quiz
  assert.equal(v.round,round+1);assert.equal(v.total,10);assert.equal(v.phase,'guess')
  for(const k of ['answer','guesses','correct','questions'])assert.ok(!(k in v))
  const correct=q.questions[round].answer>q.questions[round].known?1:0
  const token=q.id+':'+round,rev=g.revision
  assert.ok(go(g,-1,'quizGuess',{name:q.id+':-1',amount:correct}))
  assert.equal(go(g,-1,'quizGuess',{name:token,amount:correct}),undefined)
  assert.ok(go(g,-1,'quizGuess',{name:token,amount:1-correct}))
  assert.ok(!('guesses' in view(g).quiz))
  for(let seat=1;seat<count;seat++){
   // All guesses may arrive with the same revision, but only once per seat/token.
   if(round===1&&seat===count-1)continue
   assert.equal(go(g,seat,'quizGuess',{name:token,amount:seat===1?correct:1-correct,rev}),undefined)
  }
  if(round===1){assert.equal(advanceClock(g,q.deadline),true);assert.equal(view(g).quiz.guesses.at(-1),null)}
  v=view(g).quiz;assert.notEqual(v.phase,'guess');assert.equal(v.correct,correct?'higher':'lower')
  if(round<9){assert.ok(go(g,1,'quizNext'));assert.equal(go(g,-1,'quizNext'),undefined)}
 }
 assert.equal(view(g).quiz.phase,'finished');assert.equal(view(g).quiz.scores[0],10)
 assert.equal(go(g,-1,'reset'),undefined);assert.equal(view(g).phase,'lobby')
 assert.equal(view(g).gameMode,'higher-lower')
}
for(const options of [{},{gameMode:'higher-lower'}]){
 const g=createLobby(4,100,options);g.linked=true
 assert.ok(go(g,-1,'shootInvite',{seat:1,present:[true,false,false,false]}))
 assert.equal(go(g,1,'shootInvite',{seat:2}),undefined)
 assert.ok(go(g,-1,'shootAccept'))
 assert.ok(go(g,3,'shootAccept'))
 assert.equal(go(g,2,'shootAccept'),undefined)
 for(let k=0;k<10;k++){
  const d=g.shootout,token=d.id+':'+k,rev=g.revision,shooter=k%2
  assert.ok(go(g,3,'shootPick',{name:token,amount:0}))
  assert.equal(go(g,1,'shootPick',{name:token,amount:0}),undefined)
  let v=view(g).shootout;assert.deepEqual(v.locked,[true,false]);assert.equal(v.last,null);assert.ok(!('choices' in v))
  assert.ok(go(g,1,'shootPick',{name:token,amount:1}))
  assert.equal(go(g,2,'shootPick',{name:token,amount:shooter?0:1,rev}),undefined)
  v=view(g).shootout;assert.ok(v.last);assert.equal(v.last.goal,shooter===0);assert.equal(v.last.shooter,shooter)
  if(k<9){assert.ok(go(g,3,'shootNext',{name:token}));assert.equal(go(g,1,'shootNext',{name:token}),undefined)}
 }
 assert.equal(view(g).shootout.phase,'finished');assert.deepEqual(view(g).shootout.scores,[5,0])
 assert.equal(go(g,-1,'shootCancel'),undefined);assert.equal(view(g).shootout,null)
 assert.equal(go(g,-1,'shootInvite',{seat:2}),undefined);cancelShootout(g,2);assert.equal(view(g).shootout,null)
 assert.equal(go(g,-1,'shootInvite',{seat:1}),undefined)
 assert.equal(go(g,-1,'start'),undefined);assert.equal(view(g).shootout,null);assert.ok(go(g,-1,'shootInvite',{seat:2}))
}
console.log('PASS: 2–4 player ten-round quizzes, shared reveals, timeout, scores, hidden choices, concurrent moves, shootout invitations, spectators, ten kicks, cancel/start, both modes')
