import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'
import {createLobby,createSoloQuiz,action,view,advanceClock} from './dist/engine.mjs'
const move=(g,i,type,extra={},now=100000)=>action(g,i||-1,{type,seat:i,rev:g.revision,ready:true,present:g.teams.map(()=>true),...extra},now)
function prepare(mode,n=3,extra={}){
 const g=createLobby(n,200,{gameMode:mode,...extra});g.linked=true
 for(let i=0;i<n;i++)assert.equal(move(g,i,'lobbyReady',{amount:1,name:String(g.lobbyState.epoch)}),undefined)
 assert.equal(move(g,0,'start'),undefined);return g
}
function guess(g,i,right=true){
 const q=g.quiz,p=q.questions[q.round],correct=Number(p.answer>p.known)
 return move(g,i,'quizGuess',{name:q.id+':'+q.round,amount:right?correct:1-correct})
}
const g=prepare('higher-lower',3)
for(let r=0;r<3;r++){
 assert.deepEqual(view(g).quiz.streaks,[r,r,0])
 assert.equal(guess(g,0),undefined)
 assert.deepEqual(view(g).quiz.streaks,[r,r,0]) // locked guesses still private
 assert.equal(guess(g,1),undefined);assert.equal(guess(g,2,false),undefined)
 assert.deepEqual(view(g).quiz.streaks,[r+1,r+1,0])
 if(r<2)assert.equal(move(g,0,'quizNext'),undefined)
}
const third=view(g,-1)
assert.equal(move(g,0,'quizNext'),undefined)
assert.equal(guess(g,0,false),undefined);assert.equal(guess(g,1),undefined)
assert.equal(advanceClock(g,g.quiz.deadline),true)
assert.deepEqual(view(g).quiz.streaks,[0,4,0])
assert.equal(move(g,0,'reset'),undefined);assert.equal(view(g).quiz,null)
const tie=prepare('higher-lower',2,{suddenDeath:true})
for(let r=0;r<10;r++){assert.equal(guess(tie,0),undefined);assert.equal(guess(tie,1),undefined);if(r<9)assert.equal(move(tie,0,'quizNext'),undefined)}
assert.equal(move(tie,0,'quizNext'),undefined);assert.equal(guess(tie,0,false),undefined);assert.equal(guess(tie,1),undefined)
assert.deepEqual(view(tie).quiz.streaks,[10,10]);assert.deepEqual(view(tie).quiz.scores,[10,10])
const finalQuiz=view(tie,-1)
const journey=prepare('career-journey')
const secret=journey.journey.questions[0]
assert.equal(view(journey,-1).journey.clubs.length,1)
assert.equal(move(journey,1,'journeyGuess',{name:secret.name,amount:journey.journey.id+':0'}),undefined)
const revealed=view(journey,-1)
assert.deepEqual(revealed.journey.clubs,secret.clubs);assert.equal(revealed.journey.winner,1)
for(const i of [-1,1,2,-2])assert.equal(view(journey,i).journey.winner,1)
const html=readFileSync('dist/BlindXI.html','utf8'),script=html.split('<script>')[1].split('</script>')[0],nodes={}
const doc={querySelector(s){return nodes[s]??={innerHTML:'',style:{},classList:{add(){},remove(){},toggle(){}},querySelector(){},querySelectorAll(){return[]},setAttribute(){},showModal(){},close(){}}},querySelectorAll(){return[]},addEventListener(){}}
const ctx=vm.createContext({document:doc,window:{},location:{protocol:'file:'},URLSearchParams,crypto,console,localStorage:{getItem(){},setItem(){}},setTimeout(){},clearTimeout(){},setInterval(){},clearInterval(){}})
const run=s=>vm.runInContext(s,ctx);run(script)
ctx.third=third;run('state=third;code="TEST";role=-1;online=true;renderQuiz()')
let markup=nodes['#entry'].innerHTML
assert.match(markup,/quizRevealGlow/);assert.equal((markup.match(/data-round-point="/g)||[]).length,2);assert.equal((markup.match(/3 in a row/g)||[]).length,2)
assert.match(markup,/id="roundRevealValue"/)
run('renderQuiz()');markup=nodes['#entry'].innerHTML
assert.doesNotMatch(markup,/quizRevealGlow|data-round-point="/)
assert.match(markup,/quizRevealRight/);assert.match(markup,/3 in a row/)
run('role=2;renderQuiz()');assert.doesNotMatch(nodes['#entry'].innerHTML,/quizRevealRight/)
ctx.finalQuiz=finalQuiz;run('state=finalQuiz;renderGameResults()');markup=nodes['#entry'].innerHTML
assert.match(markup,/Answer review/);assert.doesNotMatch(markup,/data-round-point="/);assert.match(markup,/10 in a row/)
ctx.revealed=revealed;run('state=revealed;role=-2;renderJourney()')
markup=nodes['#entry'].innerHTML
assert.match(markup,/journeyFlip/);assert.match(markup,/Complete club journey/);assert.match(markup,/Team Bravo guessed first!/);assert.match(markup,/journeyManagerWinner/)
assert.equal((markup.match(/journeyClub known/g)||[]).length,secret.clubs.length)
assert.doesNotMatch(markup,/Hidden club/)
run('renderJourney()');assert.doesNotMatch(nodes['#entry'].innerHTML,/journeyFlip|journeyNewClub/)
// A long career must not place the input below the entire club list.
const longCareer=prepare('career-journey',4)
const longView=view(longCareer,-1)
const clubs=['Malmö','Ajax','Juventus','Inter Milan','Barcelona','AC Milan','Paris Saint-Germain','Manchester United','LA Galaxy','Birmingham City','Borussia Neunkirchen']
longView.journey={...longView.journey,id:999,clubCount:clubs.length,clubs:clubs.slice(0,2),shown:2,wrong:1,scores:[0,0,0,0]}
ctx.longView=longView
run('state=longView;role=-1;renderJourney()')
markup=nodes['#entry'].innerHTML
assert.match(markup,/journeyRoundView journeyLive/)
assert.match(markup,/journeyRoundHeader/)
assert.ok(markup.indexOf('id="journeyTimer"')<markup.indexOf('id="journeyAnswer"'))
assert.ok(markup.indexOf('id="journeyAnswer"')<markup.indexOf('journeyTimelineCompact'),'guess field must precede the full clue list in mobile reading order')
assert.match(markup,/journeyGuessStatus is-incorrect/)
assert.match(markup,/Not quite — try again!/)
assert.doesNotMatch(markup,/First club|Next club<\/small>|Small spelling errors are accepted/,'omit redundant card labels and oversized wrong-answer feedback')
assert.equal((markup.match(/journeyClub known/g)||[]).length,2)
assert.equal((markup.match(/journeyClub unknown/g)||[]).length,9)
assert.match(markup,/journeyScoreRows" data-count="4"/)
longView.journey.clubs=clubs
longView.journey.shown=clubs.length
run('renderJourney()')
markup=nodes['#entry'].innerHTML
assert.equal((markup.match(/journeyClub known/g)||[]).length,11)
assert.doesNotMatch(markup,/Hidden club/)
assert.equal((markup.match(/id="journeyAnswer"/g)||[]).length,1)
assert.match(markup,/11 \/ 11 revealed/)
const solo=createSoloQuiz('career-journey',100000)
for(let r=0;r<10;r++){assert.equal(move(solo,0,'journeyGuess',{name:solo.journey.questions[r].name,amount:solo.journey.id+':'+r}),undefined);if(r<9)assert.equal(move(solo,0,'journeyNext'),undefined)}
ctx.solo=view(solo,-1);run('state=solo;role=-1;renderGameResults()')
markup=nodes['#entry'].innerHTML
assert.match(markup,/journeyFlip/);assert.match(markup,/Complete club journey/);assert.match(markup,/You guessed correctly!/);assert.match(markup,/Final round winner/)
// Step the count-up frames deterministically; reduced-motion users retain the actual answer.
const frames=[],value={isConnected:true,textContent:'123'}
nodes['#roundRevealValue']=value
ctx.requestAnimationFrame=fn=>frames.push(fn);ctx.matchMedia=()=>({matches:false})
run('playQuizReaction({answer:123},true)')
assert.equal(value.textContent,'0');frames.shift()(0);frames.shift()(325);assert.ok(+value.textContent>0&&+value.textContent<123);frames.shift()(650);assert.equal(value.textContent,'123')
ctx.matchMedia=()=>({matches:true});run('playQuizReaction({answer:123},true)');assert.equal(value.textContent,'123');assert.equal(frames.length,0)
console.log('PASS: private, per-manager streaks; miss/timeout and restart resets, fixed tiebreak points; one-shot count-up/glow/point markup; winner visible to all and full final career; reduced motion')
