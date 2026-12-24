// Multiplayer knowledge game and lobby shootout. All private moves stay in the
// authoritative game state until everyone involved has locked their answer.
const worldCupCareer=[
 ['Miroslav Klose',16,24],['Ronaldo Nazário',15,19],['Gerd Müller',14,13],['Just Fontaine',13,6],['Lionel Messi',13,26],['Pelé',12,14],['Sándor Kocsis',11,5],['Jürgen Klinsmann',11,17],['Helmut Rahn',10,10],['Gabriel Batistuta',10,12],['Gary Lineker',10,12],['Teófilo Cubillas',10,13],['Thomas Müller',10,19],['Grzegorz Lato',10,20]
]
// FIFA's Qatar 2022 final tournament scoring table (not qualifiers or shootouts).
const qatarScorers=[['Kylian Mbappé',8],['Lionel Messi',7],['Olivier Giroud',4],['Julián Álvarez',4],['Gonçalo Ramos',3],['Richarlison',3],['Harry Kane',2]]
function makeQuestions(){
 const categories=[
  ['Men’s World Cup career goals · through 2022',worldCupCareer,1],
  ['Men’s World Cup career appearances · through 2022',worldCupCareer,2],
  ['Qatar 2022 World Cup goals',qatarScorers,1]
 ]
 const questions=[]
 for(const [label,rows,k] of categories){
  const pairs=[]
  for(let a of rows)for(let b of rows)if(a!==b&&a[k]!==b[k])pairs.push({label,a:a[0],b:b[0],known:a[k],answer:b[k]})
  questions.push(...shuffled(pairs).slice(0,label.startsWith('Qatar')?2:4))
 }
 return shuffled(questions)
}
function partyId(g){g.partySerial=(g.partySerial||0)+1;return g.partySerial}
function partySeat(role){return role===-1?0:Number.isInteger(role)&&role>0?role:-1}
function partyPresent(g,m,i){return Number.isInteger(i)&&i>=0&&i<g.teams.length&&m.present?.[i]===true}
function shootoutView(g){
 const d=g.shootout;if(!d)return null
 return {id:d.id,seats:d.seats,phase:d.phase,kick:d.kick,scores:d.scores.slice(),locked:d.choices.map(x=>x!==null),last:d.last?{...d.last}:null}
}
function cancelShootout(g,seat){
 if(g.shootout?.seats.includes(seat)){g.shootout=null;g.revision++}
}
function shootoutAction(g,role,m){
 if(g.phase!=='lobby')return 'Shootouts are only available in the lobby.'
 const me=partySeat(role),d=g.shootout
 if(me<0||me>=g.teams.length||!Number.isInteger(me))return 'Invalid manager.'
 if(m.type!=='shootPick'&&m.rev!==g.revision)return 'The lobby changed. Try again.'
 if(m.type==='shootInvite'){
  if(d&&d.phase!=='finished')return 'A shootout is already in progress.'
  if(me===m.seat||!partyPresent(g,m,me)||!partyPresent(g,m,m.seat))return 'Choose another connected manager.'
  g.shootout={id:partyId(g),seats:[me,m.seat],phase:'invite',kick:0,scores:[0,0],choices:[null,null],last:null}
 }else{
  if(!d)return 'No shootout is open.'
  const i=d.seats.indexOf(me)
  if(m.type==='shootCancel'){
   if(i<0&&role!==-1)return 'Only the participants or host can close the shootout.'
   g.shootout=null
  }else if(m.type==='shootAccept'){
   if(i!==1||d.phase!=='invite'||!d.seats.every(s=>partyPresent(g,m,s)))return 'Only the invited manager can accept while both players are connected.'
   d.phase='pick'
  }else if(m.type==='shootPick'){
   if(i<0||d.phase!=='pick'||m.name!==d.id+':'+d.kick||d.choices[i]!==null||![0,1,2].includes(m.amount))return 'This kick is not available.'
   d.choices[i]=m.amount
   if(d.choices.every(x=>x!==null)){
    const shooter=d.kick%2,shot=d.choices[shooter],dive=d.choices[1-shooter],goal=shot!==dive
    if(goal)d.scores[shooter]++
    d.last={shot,dive,goal,shooter};d.phase=d.kick===9?'finished':'reveal'
   }
  }else if(m.type==='shootNext'){
   if(i<0||d.phase!=='reveal'||m.name!==d.id+':'+d.kick)return 'Wait for the players.'
   d.kick++;d.choices=[null,null];d.last=null;d.phase='pick'
  }else return 'Unknown shootout action.'
 }
 g.revision++
}
function startQuiz(g,now){
 g.shootout=null;g.phase='quiz';g.started=true
 g.quiz={id:partyId(g),questions:makeQuestions(),round:0,phase:'guess',scores:g.teams.map(()=>0),guesses:g.teams.map(()=>null),deadline:now+20000}
}
function revealQuiz(g){
 const q=g.quiz,p=q.questions[q.round],correct=p.answer>p.known?'higher':'lower'
 q.guesses.forEach((x,i)=>{if(x===correct)q.scores[i]++})
 q.phase=q.round===q.questions.length-1?'finished':'reveal';q.deadline=0
}
function quizView(g){
 const q=g.quiz
 if(!q)return null
 const {label,a,b,known,answer}=q.questions[q.round]
 return {id:q.id,round:q.round+1,total:q.questions.length,phase:q.phase,scores:q.scores.slice(),locked:q.guesses.map(x=>x!==null),deadline:q.deadline,label,a,b,known,...(q.phase!=='guess'?{answer,guesses:q.guesses.slice(),correct:answer>known?'higher':'lower'}:{})}
}
function quizRoomView(g){
 return {gameMode:'higher-lower',phase:g.phase,teams:g.teams.map((name,i)=>({name,score:g.quiz?.scores[i]||0})),duel:true,linked:g.linked,lobbyEnabled:true,rev:g.revision,budget:g.budget,started:g.started,serverNow:Date.now(),quiz:quizView(g),shootout:g.phase==='lobby'?shootoutView(g):null}
}
function quizAction(g,role,m,now){
 const me=partySeat(role)
 if(!Number.isInteger(me)||me<0||me>=g.teams.length)return 'Invalid manager.'
 if(m.type!=='quizGuess'&&m.rev!==g.revision)return 'The room changed. Check the latest state.'
 if(m.type==='name'){
  if(g.phase!=='lobby'||m.seat!==me)return 'Change your own name in the lobby.'
  const n=String(m.name||'').trim().replace(/\s+/g,' ')
  if(!n||n.length>18||g.teams.some((x,i)=>i!==me&&x.toLowerCase()===n.toLowerCase()))return 'Choose a distinct name of 1–18 characters.'
  g.teams[me]=n
 }else if(m.type==='start'){
  if(role!==-1||g.phase!=='lobby'||m.ready!==true)return 'Only the host can start when all managers have joined.'
  startQuiz(g,now)
 }else if(m.type==='quizGuess'){
  const q=g.quiz
  if(g.phase!=='quiz'||q.phase!=='guess'||now>=q.deadline||m.name!==q.id+':'+q.round||q.guesses[me]!==null||![0,1].includes(m.amount))return 'This answer is no longer available.'
  q.guesses[me]=m.amount===1?'higher':'lower'
  if(q.guesses.every(x=>x!==null))revealQuiz(g)
 }else if(m.type==='quizNext'){
  const q=g.quiz
  if(role!==-1||g.phase!=='quiz'||q.phase!=='reveal')return 'Only the host can advance the revealed round.'
  q.round++;q.phase='guess';q.guesses=g.teams.map(()=>null);q.deadline=now+20000
 }else if(m.type==='reset'){
  if(role!==-1)return 'Only the host can restart.'
  g.phase='lobby';g.started=false;g.quiz=null;g.shootout=null
 }else return 'This action is not part of Higher or Lower.'
 g.revision++
}
function quizClock(g,now){
 if(g.phase!=='quiz'||g.quiz.phase!=='guess'||now<g.quiz.deadline)return false
 revealQuiz(g);g.revision++;return true
}
