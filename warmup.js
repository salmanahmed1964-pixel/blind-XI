const shotZones=['Left','Centre','Right']
function pitchScene({id='',crossbar=false,disabled=false,verb='Shoot',message='Pick a target in the goal'}={}){
 return `<div class="penaltyScene ${crossbar?'crossbarScene':''}" ${id?'id="'+id+'"':''}>
 <div class="penaltySky"></div><div class="penaltyGrass"></div><div class="penaltyBox"></div>
 <div class="penaltyGoal"><div class="goalNet"></div>${crossbar?'<div class="barTarget" aria-hidden="true"></div>':`<div class="targetRow">${shotZones.map((zone,i)=>`<button type="button" class="shotTarget" data-shot="${i}" aria-label="${verb} ${zone.toLowerCase()}" ${disabled?'disabled':''}><span></span></button>`).join('')}</div><div class="keeper" aria-hidden="true"><i class="keeperHead"></i><i class="keeperBody"></i><i class="keeperArms"></i><i class="keeperLegs"></i></div>`}</div>
 <div class="penaltyArc"></div><div class="penaltySpot"></div><div class="penaltyBall" aria-hidden="true"><i></i></div>
 <div class="penaltyResult" role="status">${esc(message)}</div></div>`
}
function warmupStack(){return trainingMarkup()}
function bindWarmup(){bindTraining()}
function lobbyShootout(){
 const d=state.shootout,me=mySeat(),host=isHost(),visible=lobbyDuelVisible(d)
 const available=state.teams.map((t,i)=>({t,i})).filter(({i})=>i!==me&&lobbySeatOnline(i))
 let body=''
 if(!d){
  body=`<div class="shootLobbyRow"><p>Challenge a friend to five penalties each. Everyone else can watch.</p>${!isSpectator()&&available.length?`<div class="shootInviteRow"><select id="shootOpponent" aria-label="Opponent">${available.map(({t,i})=>`<option value="${i}">${esc(t.name)}</option>`).join('')}</select><button class="yellow" id="shootInvite">Challenge</button></div>`:'<span class="statusPill">Waiting for another manager</span>'}</div>`
 }else{
  const i=d.seats.indexOf(me),participants=d.seats.map(s=>state.teams[s].name),shooter=d.kick%2,token=d.id+':'+d.kick
  const score=`<div class="shootScores">${participants.map((name,j)=>`<div><small>${esc(name)}</small><strong>${d.scores[j]}</strong><span>${Math.floor((d.kick+(d.phase==='reveal'||d.phase==='finished'?1:0)+(j===0?1:0))/2)} / 5 shots</span></div>`).join('')}</div>`
  const close=(i>=0||host)?'<button class="plain" id="shootCancel">'+(d.phase==='finished'?'Close':'Cancel shootout')+'</button>':''
  if(d.phase==='invite'){
   body=`<div class="shootLobbyRow"><p><strong>${esc(participants[0])}</strong> challenged <strong>${esc(participants[1])}</strong>.</p><div class="shootInviteRow">${i===1?'<button class="yellow" id="shootAccept">Accept challenge</button>':'<span class="statusPill">Waiting for acceptance</span>'}${close}</div></div>`
  }else if(!visible){
   body=`<div class="shootLobbyRow"><p>${esc(participants.join(' vs '))} · ${d.scores.join('–')}</p><button class="plain duelOpenButton" id="duelShow">Watch / play shootout →</button></div>`
  }else{
   const picking=d.phase==='pick',canPick=i>=0&&picking&&!d.locked[i]&&online,ended=d.phase==='finished'
   const status=ended?(d.scores[0]===d.scores[1]?'Draw!':participants[d.scores[0]>d.scores[1]?0:1]+' wins!'):d.phase==='reveal'?(d.last.goal?'GOAL!':'SAVED!'):i<0?'Watching · '+participants[shooter]+' to shoot':d.locked[i]?'Choice locked · waiting for opponent':i===shooter?'Your shot · choose a target':'Your save · choose a dive'
   body=`<div class="duelMatchLayout"><div class="shootStage">${lobbyDuelStage(canPick,i===shooter?'Shoot':'Dive',status)}</div><div class="duelMatchSide">`+score+`
   <div class="shootMeta"><span>${ended?'Shootout complete':'Kick '+(d.kick+1)+' / 10 · '+esc(participants[shooter])+' shooting'}</span><span>${i<0?'Spectator':picking&&!d.seats.every(s=>s===0?online:connected[s])?'Opponent disconnected':picking?d.locked.filter(Boolean).length+'/2 locked':''}</span></div>
   <div class="shootInviteRow">${d.phase==='reveal'&&i>=0?`<button class="yellow" id="shootNext" data-token="${token}">Next kick</button>`:''}${close}</div></div></div>`
  }
 }
 return `<section class="lobbyPanel shootPanel lobbyWarmup ${!d?'shootIdle':d.phase==='invite'?'shootPending':visible?'shootActive':'shootIdle'}" aria-label="Lobby penalty shootout"><div class="panelTitle"><h2><span class="shootLobbyIcon" aria-hidden="true">⚽</span> Penalty shootout</h2><span class="statusPill">${d?d.phase==='invite'?'Challenge pending':'Live warm-up':'2 players'}</span>${visible?'<button class="plain duelBackButton" id="duelBack">← Lobby</button>':''}</div>${body}</section>`
}
let lobbyDuelMount=null,lobbyDuelViewKey='',lobbyDuelOpen=false
function lobbyDuelKey(d){return d?code+':'+d.id:''}
function lobbyDuelVisible(d){
 const key=lobbyDuelKey(d)
 if(key!==lobbyDuelViewKey){lobbyDuelViewKey=key;lobbyDuelOpen=!!d}
 return !!d&&d.phase!=='invite'&&lobbyDuelOpen
}
function disposeLobbyDuel(){
 const mount=lobbyDuelMount;lobbyDuelMount=null
 if(mount){mount.closed=true;mount.game?.destroy(true)}
}
function lobbyDuelStage(canPick,verb,status){
 return `<div class="trainingStage lobbyDuelStage" id="lobbyShootScene"><div class="trainingCanvas" id="lobbyDuelCanvas" aria-hidden="true"></div><div class="trainingLoading" id="lobbyDuelLoading"><span>Preparing the pitch…</span></div><div class="trainingTargets">${lobbyDuelTargets.map((p,i)=>`<button type="button" class="trainingTarget" style="--tx:${p.x/trainingWidth*100}%;--ty:${p.y/trainingHeight*100}%" data-shot="${i}" aria-label="${verb} ${p.label.toLowerCase()}" ${canPick?'':'disabled'}><i></i></button>`).join('')}</div><div class="duelStageStatus" role="status">${esc(status)}</div></div>`
}
function bindLobbyShootout(){
 const d=state.shootout
 if($('#shootInvite'))$('#shootInvite').onclick=()=>send('shootInvite',Number($('#shootOpponent').value))
 if($('#shootAccept'))$('#shootAccept').onclick=()=>send('shootAccept')
 if($('#shootCancel'))$('#shootCancel').onclick=()=>send('shootCancel')
 if($('#duelShow'))$('#duelShow').onclick=()=>{lobbyDuelOpen=true;renderLobby(true)}
 if($('#duelBack'))$('#duelBack').onclick=()=>{lobbyDuelOpen=false;renderLobby(true)}
 const stage=$('#lobbyShootScene')
 if(!d||!stage){disposeLobbyDuel();return}
 const token=d.id+':'+d.kick,key=lobbyDuelKey(d)
 if($('#shootNext'))$('#shootNext').onclick=()=>send('shootNext',undefined,token)
 const targets=[...stage.querySelectorAll('[data-shot]')]
 targets.forEach(b=>b.onclick=async()=>{targets.forEach(b=>b.disabled=true);const ok=await send('shootPick',undefined,token,Number(b.dataset.shot));if(!ok&&stage.isConnected&&state.shootout?.phase==='pick'&&!state.shootout.locked[state.shootout.seats.indexOf(mySeat())])targets.forEach(b=>b.disabled=false)})
 // Keep the same canvas/scene across lobby syncs and kick transitions.
 const update=mount=>{
  if(!mount.scene)return
  const shot=mount.duel.last,round=mount.duel.kick
  if(mount.kick!==round){mount.kick=round;mount.revealed=false;mount.scene.resetBall()}
  if(shot&&!mount.revealed){mount.revealed=true;mount.scene.fire(lobbyDuelPlan(shot))}
 }
 const parent=$('#lobbyDuelCanvas'),loading=$('#lobbyDuelLoading')
 if(lobbyDuelMount?.key===key){
  const mount=lobbyDuelMount
  parent.replaceWith(mount.parent);mount.loading=loading;mount.duel=d
  if(mount.scene){loading.hidden=true;update(mount);requestAnimationFrame(()=>mount.game?.scale?.refresh())}
  else if(mount.failed){loading.textContent='Pitch unavailable · choose a target';loading.classList.add('duelFallback')}
  return
 }
 disposeLobbyDuel()
 const mount={key,parent,loading,duel:d,game:null,scene:null,kick:-1,revealed:false,closed:false,failed:false};lobbyDuelMount=mount
 loadWarmupPhaser().then(Phaser=>{
  if(mount.closed||!mount.parent.isConnected)return
  mount.game=createTrainingGame(Phaser,mount.parent,{
   mode:()=> 'penalty',duel:true,reduced:typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches,
   complete:()=>mount.duel.phase==='finished',power:()=>{},result:()=>{},
   ready:scene=>{if(mount.closed)return;mount.scene=scene;mount.loading.hidden=true;update(mount)}
  })
 }).catch(()=>{if(!mount.closed){mount.failed=true;mount.loading.textContent='Pitch unavailable · choose a target';mount.loading.classList.add('duelFallback')}})
}
// Persistent, personalized round outcomes. Text and symbols convey the result even without color.
function roundFeedback(kind,title,detail='',points=''){
 const symbol=kind==='correct'?'✓':kind==='incorrect'?'×':'−'
 return `<div class="roundFeedback is-${kind}" role="status"><span class="feedbackIcon" aria-hidden="true">${symbol}</span><div class="feedbackCopy"><strong>${esc(title)}</strong>${detail?`<span>${esc(detail)}</span>`:''}</div>${points?`<b class="feedbackPoints">${esc(points)}</b>`:''}</div>`
}
function quizRoundFeedback(q,me){
 if(isSpectator()||q.tiebreak&&!q.eligible.includes(me))return roundFeedback('neutral','Answer revealed',q.b+': '+q.answer+' · '+q.correct)
 const correct=q.guesses[me]===q.correct,unanswered=q.guesses[me]==null
 const direction=q.correct==='higher'?'Higher':'Lower'
 const detail=(unanswered?'No answer submitted. ':correct?'':'You chose '+(q.guesses[me]==='higher'?'Higher':'Lower')+'. ')+q.b+' had '+q.answer+' vs '+q.known+' '+(q.metric||'total')+' — '+direction+'.'
 return roundFeedback(correct?'correct':unanswered?'neutral':'incorrect',correct?'Correct!':unanswered?'Time’s up!':'Incorrect!',detail,q.tiebreak?(q.contenders.includes(me)?'Still in contention':'Eliminated'):correct?'+1 point':'0 points')
}
function journeyRoundFeedback(q,me){
 if(isSpectator())return roundFeedback('neutral',q.answer,q.winner===null?'No correct guesses':state.teams[q.winner].name+' guessed first.')
 if(q.winner===me)return roundFeedback('correct','Correct!','You identified '+q.answer+'.','+1 point')
 if(q.winner===null)return roundFeedback(q.wrong?'incorrect':'neutral','Time’s up!','The correct answer was '+q.answer+'.','0 points')
 return roundFeedback('incorrect','Round lost',state.teams[q.winner].name+' guessed '+q.answer+' first.','0 points')
}
// Reveal animations run only once per room/game/round, even when a sync or
// reaction re-renders the page. All final values remain visible without motion.
const roundReactionKeys={quiz:'',journey:''}
function freshRoundReaction(kind,q){
 if(!q||q.phase==='guess')return false
 const key=JSON.stringify([code??'solo',q.id,q.round])
 if(roundReactionKeys[kind]===key)return false
 roundReactionKeys[kind]=key
 return true
}
function quizStreakBadge(q,i){
 const n=q.streaks?.[i]||0
 return n>=3?`<span class="quizStreak" title="${n} consecutive correct regular answers"><span aria-hidden="true">⚡</span> ${n} in a row</span>`:''
}
function quizEarnedPoint(q,i){
 return q.phase!=='guess'&&!q.tiebreak&&q.guesses?.[i]===q.correct
}
function roundScoreValue(value,seat,earned,animate){
 return `<b class="roundScoreValue${earned?' roundPointEarned':''}" ${earned&&animate?'data-round-point="'+seat+'"':''}>${value}</b>`
}
function quizComparison(q,me,fresh){
 const live=q.phase==='guess',metric=q.metric||'total'
 const right=!live&&(isSpectator()?q.eligible?.some(i=>q.guesses[i]===q.correct):q.guesses?.[me]===q.correct)
 return `<div class="quizCompare"><div class="quizCard"><small>Known statistic</small><h3>${esc(q.a)}</h3><strong>${q.known}</strong><small class="statUnit">${esc(metric)}</small></div><span class="quizVs">VS</span><div class="quizCard mysteryStat ${right?'quizRevealRight':''} ${right&&fresh?'quizRevealGlow':''}"><small>${live?'Your challenge':'Revealed statistic · '+(q.correct==='higher'?'↑ Higher':'↓ Lower')}</small><h3>${esc(q.b)}</h3><strong ${live?'':'id="roundRevealValue" aria-label="'+q.answer+'"'}>${live?'?':q.answer}</strong><small class="statUnit">${esc(metric)}</small></div></div>`
}
function playQuizReaction(q,fresh,final=false){
 if(!fresh||typeof requestAnimationFrame!=='function'||typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const value=$('#roundRevealValue')
 if(!value||!value.isConnected)return
 const delay=final?700:0
 const run=()=>{
  if(!value.isConnected)return
  const answer=Number(q.answer)
  if(Number.isFinite(answer)&&answer>=0){
   value.textContent='0'
   let start
   const tick=now=>{
    if(!value.isConnected)return
    if(typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches){value.textContent=String(answer);return}
    start??=now
    const t=Math.min(1,(now-start)/650),progress=1-Math.pow(1-t,3)
    value.textContent=String(t===1?answer:Math.round(answer*progress))
    if(t<1)requestAnimationFrame(tick)
   }
   requestAnimationFrame(tick)
  }
  // A point travels from the revealed number to the earning manager's score.
  // Using a fixed layer keeps it clear of cards and responsive layouts.
  if(!document.createElement||!value.getBoundingClientRect)return
  const origin=value.getBoundingClientRect(),points=[...document.querySelectorAll('[data-round-point]')]
  points.forEach((target,index)=>{
   const dest=target.getBoundingClientRect(),point=document.createElement('span')
   const sx=origin.left+origin.width/2,sy=origin.top+origin.height/2,tx=dest.left+dest.width/2,ty=dest.top+dest.height/2
   point.className='quizPointFlight';point.textContent='+1';point.setAttribute('aria-hidden','true')
   point.style.left=sx+'px';point.style.top=sy+'px';point.style.setProperty('--point-x',(tx-sx)+'px');point.style.setProperty('--point-y',(ty-sy)+'px')
   point.style.animationDelay=(index*45)+'ms'
   document.body.appendChild(point)
   const remove=()=>point.remove()
   point.addEventListener('animationend',remove,{once:true});setTimeout(remove,1000+index*45)
  })
 }
 if(delay){value.textContent='0';setTimeout(run,delay)}else run()
}
function journeyRevealName(q,fresh){
 return `<div class="journeyRevealCard ${fresh?'journeyFlip':''}"><div class="journeyRevealInner"><div class="journeyRevealFront" aria-hidden="true">Mystery footballer</div><h2 class="quizQuestion journeyRevealBack">${esc(q.answer)}</h2></div></div>`
}
function journeyWinnerMarkup(q){
 return q.winner===null||!Number.isInteger(q.winner)?'':`<div class="journeyRoundWinner"><span class="quizAvatar t${q.winner}">${crest(q.winner)}</span><div><small>Round winner</small><strong>${state.solo?'You guessed correctly!':esc(state.teams[q.winner].name)+' guessed first!'}</strong></div><b>+1 PT</b></div>`
}
function journeyTimelineMarkup(q,live,fresh,compact=false){
 const heading=compact
  ?'<div class="journeyTimelineHeading"><h3>'+(live?'Club journey':'Complete club journey')+'</h3><span>'+q.clubs.length+' / '+q.clubCount+(live?' revealed':' clubs')+'</span></div>'
  :live?'':'<div class="journeyTimelineHeading"><h3>Complete club journey</h3><span>'+q.clubCount+' permanent senior '+(q.clubCount===1?'club':'clubs')+'</span></div>'
 return heading+`<div class="journeyTimeline${compact?' journeyTimelineCompact':''}">${Array.from({length:q.clubCount},(_,i)=>`<div class="journeyClub ${i<q.clubs.length?'known':'unknown'} ${!live&&fresh&&i>=q.shown?'journeyNewClub':''}" ${!live&&fresh&&i>=q.shown?'style="--club-delay:'+Math.min(180,(i-q.shown)*45)+'ms"':''}><b>${compact||i<q.clubs.length?String(i+1).padStart(2,'0'):'?'}</b><div><strong>${i<q.clubs.length?esc(q.clubs[i]):'Hidden club'}</strong>${compact?'':`<small>${i===0?'First club':!live&&i===q.clubCount-1?'Last listed club':'Next club'}</small>`}</div>${compact?'':i<q.clubs.length?'<span>✓</span>':'<span>·</span>'}</div>`).join('')}</div>`
}

function renderQuiz(){
 const q=state.quiz,me=mySeat(),host=isHost(),live=q.phase==='guess',done=q.phase==='finished',fresh=freshRoundReaction('quiz',q)
 observeQuizSuccess('quiz',q)
 const metric=q.metric||'total',context=q.context||q.label,eligible=q.eligible||state.teams.map((_,i)=>i)
 const canAnswer=!isSpectator()&&eligible.includes(me)&&!q.locked[me]&&online
 const scoreRows=state.teams.map((t,i)=>{
  const plays=eligible.includes(i),right=!live&&q.guesses[i]===q.correct
  const status=!plays?'Watching tiebreaker':live?(q.locked[i]?'Locked in':'Choosing…'):right?'Correct':q.guesses[i]===null?'No answer':'Incorrect'
  return `<div class="quizManager ${!plays?'quizEliminated':''}"><span class="quizAvatar t${i}">${crest(i)}</span><div><strong>${esc(t.name)}${i===me&&!state.solo?' <small>(you)</small>':''}</strong><small class="${live||!plays?'':right?'correctAnswer':q.guesses[i]===null?'':'incorrectAnswer'}">${status}</small>${quizStreakBadge(q,i)}</div>${roundScoreValue(q.scores[i],i,quizEarnedPoint(q,i),fresh)}</div>`
 }).join('')
 const roundLabel=q.tiebreak?'Sudden death':'Round',roundNumber=q.tiebreak?q.tiebreakRound:q.round,roundTotal=q.tiebreak?q.tiebreakLimit:q.total
 const nextLabel=q.nextTiebreak?(q.tiebreak?'Next tiebreak question':'Start sudden death'):'Next round'
 let waiting=state.solo?'Choose higher or lower.':isSpectator()?'Watching the round.':!eligible.includes(me)?'You are watching the tied leaders.':q.locked[me]?'Answer locked. Waiting for the others…':eligible.filter(i=>q.locked[i]).length+' / '+eligible.length+' answers locked'
 showEntry(`<div class="quizWrap"><div class="quizHeading"><div><div class="eyebrow"><span></span> ${state.solo?'Solo practice':'Room '+esc(code)}</div><h1>Higher or Lower</h1></div><div class="roundCount ${q.tiebreak?'suddenDeathCount':''}"><span>${roundLabel}</span><strong>${roundNumber}<small> / ${roundTotal}</small></strong></div></div>
 ${q.tiebreak?`<div class="suddenDeathBanner"><strong>Sudden death</strong><span>Only tied leaders answer. A correct subset advances; if everyone is right or wrong, all remaining contenders continue. Regular scores stay fixed.</span></div>`:''}
 ${live?`<div class="quizTimer" id="quizTimer"><div class="timerHeading"><span>Time remaining</span><strong id="quizClock">20<small>s</small></strong></div><div class="quizTrack" id="quizTrack" role="progressbar" aria-label="Time remaining" aria-valuemin="0" aria-valuemax="20" aria-valuenow="20"><i id="quizTimerFill"></i></div></div>`:`<div class="quizRoundStatus"><span>${done?'Game complete':'Round revealed'}</span><span>${roundNumber} / ${roundTotal} ${q.tiebreak?'tiebreak rounds':'rounds'}</span></div>`}
 <div class="quizLayout"><section class="lobbyPanel quizBoard"><div class="quizPrompt"><span class="quizCategory">${esc(q.label)}</span><h2 class="quizQuestion">Does <em>${esc(q.b)}</em> have ${metric==='€M'?'a higher or lower reported transfer fee':q.metric?'more or fewer '+esc(metric):'a higher or lower total'} than ${esc(q.a)}?</h2><p class="quizContext">${esc(context)}</p></div>
 ${quizComparison(q,me,fresh)}
 ${live?`<div class="quizChoices"><button class="quizChoice" data-guess="1" ${canAnswer?'':'disabled'}><b>↑</b> Higher</button><button class="quizChoice" data-guess="0" ${canAnswer?'':'disabled'}><b>↓</b> Lower</button></div><p class="answerStatus" role="status">${waiting}</p>`:`${quizRoundFeedback(q,me)}${q.nextTiebreak&&!q.tiebreak?'<p class="suddenDeathBanner">The leaders are tied. Sudden death will decide the winner.</p>':''}${host?`<button class="yellow flowSubmit" id="quizNext">${done?'Return to lobby':nextLabel} →</button>`:'<p>Waiting for the host…</p>'}`}</section><section class="lobbyPanel quizScores"><div class="panelTitle"><h2>Scoreboard</h2><span class="statusPill">${q.tiebreak?'Regular-round scores':'1 point / correct'}</span></div>${scoreRows}</section></div></div>`,'quiz')
 document.querySelectorAll('[data-guess]').forEach(b=>b.onclick=()=>send('quizGuess',undefined,q.id+':'+(q.round-1),Number(b.dataset.guess)))
 if($('#quizNext'))$('#quizNext').onclick=()=>send(done?'reset':'quizNext')
 playQuizReaction(q,fresh)
 updateQuizClock()
}
function updateQuizClock(){
 if(screen!=='quiz'||state?.quiz?.phase!=='guess')return
 const remaining=Math.max(0,Math.min(20000,state.quiz.deadline-Date.now()-clockOffset)),sec=Math.ceil(remaining/1000)
 const el=$('#quizClock'),fill=$('#quizTimerFill'),track=$('#quizTrack'),timer=$('#quizTimer')
 if(el)el.innerHTML=sec+'<small>s</small>'
 if(fill)fill.style.width=(remaining/200)+'%'
 track?.setAttribute?.('aria-valuenow',String(sec))
 timer?.classList.toggle('warning',sec<=10)
 timer?.classList.toggle('critical',sec>0&&sec<=5)
}
if(typeof setInterval==='function')setInterval(updateQuizClock,100)

// Race mode. Preserve the draft when a rival guesses or the next club appears.
let journeyDraft='',journeyToken='',journeyFocus=false,journeySelection=null
function renderJourney(){
 const q=state.journey,me=mySeat(),host=isHost(),live=q.phase==='guess',done=q.phase==='finished',fresh=freshRoundReaction('journey',q)
 observeQuizSuccess('journey',q)
 const token=q.id+':'+(q.round-1),key=code+':'+token,entering=screen!=='journey',newRound=journeyToken!==key
 if(newRound){journeyDraft='';journeyFocus=false;journeySelection=null;journeyToken=key}
 else if(screen==='journey'&&$('#journeyAnswer')){
  const previous=$('#journeyAnswer')
  journeyDraft=previous.value;journeyFocus=document.activeElement===previous
  journeySelection=journeyFocus?[previous.selectionStart,previous.selectionEnd]:null
 }
 const scoreRows=state.teams.map((t,i)=>`<div class="quizManager ${!live&&q.winner===i?'journeyManagerWinner':''}"><span class="quizAvatar t${i}">${crest(i)}</span><div><strong>${esc(t.name)}${i===me&&!state.solo?' <small>(you)</small>':''}</strong><small class="${!live&&q.winner===i?'correctAnswer':!live&&q.winner!==null?'incorrectAnswer':''}">${!live&&q.winner===i?'Correct · +1 point':live?'In the race':q.winner===null?'No point':'Round lost'}</small></div><b>${q.scores[i]}</b></div>`).join('')
 const timer=live?`<div class="quizTimer" id="journeyTimer"><div class="timerHeading"><span>${q.finalCluePending?'Final clue in':q.shown===q.clubCount?'Final chance · guess the player':'Next club revealed in'}</span><strong id="journeyClock">—</strong></div>${state.journeyTimer&&q.roundDeadline?`<p class="fieldHint" style="margin:2px 0 6px">Round remaining <b id="journeyRoundClock">—</b></p>`:''}<div class="quizTrack" role="progressbar" id="journeyTrack" aria-label="Time to next clue" aria-valuemin="0" aria-valuemax="${q.duration/1000}"><i id="journeyFill"></i></div></div>`:`<div class="quizRoundStatus"><span>${done?'Game complete':'Round complete'}</span><span>${q.round} / ${q.total} rounds</span></div>`
 const guess=live?(isSpectator()?'<p class="wait">Watching the managers guess…</p>':`<form id="journeyForm" class="journeyForm"><label for="journeyAnswer">Your guess</label><div class="journeyInputRow"><input id="journeyAnswer" required maxlength="80" autocomplete="off" autocapitalize="words" placeholder="Type a player name" spellcheck="false" aria-describedby="journeyStatus" value="${esc(journeyDraft)}"><button class="yellow" id="journeySubmit" type="submit" ${online?'':'disabled'}>Guess →</button></div><p id="journeyStatus" class="journeyGuessStatus${q.wrong?' is-incorrect':''}" role="status">${q.wrong?'<span aria-hidden="true">×</span> <strong>Not quite — try again!</strong>':state.solo?'Guess before time runs out.':'First correct answer wins this round.'}</p></form>`):`${journeyWinnerMarkup(q)+journeyRoundFeedback(q,me)}${host?`<button class="yellow flowSubmit" id="journeyNext">${done?'Return to lobby':'Next career'} →</button>`:'<p class="wait">Waiting for the host…</p>'}`
 showEntry(`<div class="quizWrap journeyWrap journeyRoundView ${live?'journeyLive':'journeyRevealed'}"><div class="journeyRoundHeader"><div class="quizHeading"><div><div class="eyebrow"><span></span> ${state.solo?'Solo practice':'Room '+esc(code)}</div><h1>Career Journey</h1></div><div class="roundCount"><span>Round</span><strong>${q.round}<small> / ${q.total}</small></strong></div></div>${timer}</div>
 <div class="journeyRoundGrid"><section class="lobbyPanel quizBoard journeyBoard"><div class="quizPrompt">${q.round>7?'<span class="quizCategory">Final challenge · short career</span>':''}${live?'<h2 class="quizQuestion">Who is this footballer?</h2>':journeyRevealName(q,fresh)}<div class="journeyFacts"><span><small>Nationality</small><strong>${esc(q.nation)}</strong></span><span><small>Position</small><strong>${esc(q.position)}</strong></span><span><small>Clubs</small><strong>${q.clubCount}</strong></span></div></div>${guess}</section>
 <section class="lobbyPanel journeyClues" aria-label="Club journey">${journeyTimelineMarkup(q,live,fresh,true)}${q.hardHint?`<div class="journeyHint"><strong>Final clue</strong><p>${esc(q.hardHint)}</p></div>`:''}<p class="journeyFoot">Permanent senior clubs through December 2024 · loans excluded</p></section>
 <section class="lobbyPanel quizScores journeyScores"><div class="panelTitle"><h2>Scoreboard</h2><span class="statusPill">${state.solo?'1 point / correct':'First to answer'}</span></div><div class="journeyScoreRows" data-count="${state.teams.length}">${scoreRows}</div></section></div></div>`,'journey')
 if(entering||newRound)window.scrollTo?.(0,0)
 if(live){
  const input=$('#journeyAnswer'),form=$('#journeyForm')
  if(input&&journeyFocus){input.focus?.({preventScroll:true});input.setSelectionRange?.(...(journeySelection||[input.value.length,input.value.length]))}
  if(form)form.onsubmit=e=>{e.preventDefault();if(isSpectator()||!online||Date.now()+clockOffset<q.retryAt)return;const answer=input.value.trim();if(!answer)return;journeyDraft='';input.value='';send('journeyGuess',undefined,answer,token)}
 }
 if($('#journeyNext'))$('#journeyNext').onclick=()=>send(done?'reset':'journeyNext')
 updateJourneyClock()
}
function updateJourneyClock(){
 if(screen!=='journey'||state?.journey?.phase!=='guess')return
 const q=state.journey,now=Date.now()+clockOffset,remaining=Math.max(0,Math.min(q.duration,q.deadline-now)),el=$('#journeyClock'),fill=$('#journeyFill'),button=$('#journeySubmit')
 if(el)el.innerHTML=Math.ceil(remaining/1000)+'<small>s</small>'
 const total=$('#journeyRoundClock');if(total&&q.roundDeadline)total.textContent=Math.ceil(Math.max(0,q.roundDeadline-now)/1000)+'s'
 if(fill)fill.style.width=remaining/q.duration*100+'%'
 $('#journeyTrack')?.setAttribute?.('aria-valuenow',String(Math.round(remaining/100)/10))
 $('#journeyTimer')?.classList.toggle('critical',remaining>0&&remaining<=5000)
 if(button)button.disabled=isSpectator()||!online||remaining<=0||now<q.retryAt
}
if(typeof setInterval==='function')setInterval(updateJourneyClock,100)

function matchStatRow(label,a,b,suffix='',precision=0){
 const left=Number(a),right=Number(b),total=left+right,width=total?100*left/total:50
 return `<div class="matchStat"><div><b>${left.toFixed(precision)}${suffix}</b><span>${label}</span><b>${right.toFixed(precision)}${suffix}</b></div><div class="matchStatBar" aria-hidden="true"><i style="width:${width}%"></i><i style="width:${100-width}%"></i></div></div>`
}
function matchScorers(list){
 if(!list.length)return '<span class="noScorers">No goals</span>'
 const counts=new Map();for(const name of list)counts.set(name,(counts.get(name)||0)+1)
 return [...counts].map(([name,n])=>`<span>${esc(name)}${n>1?' ×'+n:''}</span>`).join('')
}
function matchEventReport(f){
 if(!Array.isArray(f.events))return ''
 const labels={goal:'Goal',yellow:'Yellow card',red:'Red card','penalty-miss':'Penalty missed'}
 const events=f.events.filter(e=>labels[e.type]&&e.side>=0&&e.side<=1)
 return '<details class="matchStats matchMoments"><summary>Match events ('+events.length+')</summary><ol class="matchEventList">'+(events.length?events.map(e=>'<li><time>'+e.minute+'′</time><div><strong>'+esc(labels[e.type])+(e.penalty?' (penalty)':'')+' · '+esc(e.player||'Unknown')+'</strong><small>'+esc(state.teams[e.side===0?f.a:f.b].name)+(e.assist?' · Assist: '+esc(e.assist):'')+'</small></div>'+(e.type==='goal'&&Array.isArray(e.score)?'<b>'+e.score.join('–')+'</b>':'')+'</li>').join(''):'<li>No goals or cards.</li>')+'</ol></details>'
}
function matchPlayerReport(f){
 if(!f.bestPlayer||!Array.isArray(f.playerStats))return ''
 const best=f.bestPlayer,columns=f.playerStats.map((ps,i)=>'<section><h4>'+esc(state.teams[i===0?f.a:f.b].name)+'</h4>'+ps.map(p=>'<div class="matchPlayerLine"><span>'+esc(p.name)+'<small> '+esc(p.pos)+'</small></span><b>'+p.matchRating.toFixed(1)+'</b></div>').join('')+'</section>').join('')
 return '<div class="matchBest"><span>Player of the match</span><strong>'+esc(best.name)+' <b>'+best.matchRating.toFixed(1)+'</b></strong></div><details class="matchStats"><summary>Player ratings</summary><div class="matchPlayerGrid">'+columns+'</div></details>'
}
function matchBattleReport(f){
 if(!Array.isArray(f.battles)||f.battles.length!==2)return ''
 const [a,b]=f.battles,signed=n=>(n>0?'+':'')+Number(n).toFixed(2)
 return '<details class="matchStats matchBattle"><summary>Weighted positional battles</summary><p class="fieldHint">Pre-match advantages in model rating points. Positive values favour that team; these are not win probabilities.</p><div class="matchBattleGrid"><b>'+esc(state.teams[f.a].name)+'</b><span>Matchup · weight</span><b>'+esc(state.teams[f.b].name)+'</b>'+a.components.map((c,i)=>'<strong>'+signed(c.contribution)+'</strong><span>'+esc(c.label)+' · '+c.weight+'%</span><strong>'+signed(b.components[i].contribution)+'</strong>').join('')+'<b>'+signed(a.score)+'</b><b>Total advantage</b><b>'+signed(b.score)+'</b></div></details>'
}
function matchScorecard(f,index,league){
 if(!f.stats)return `<div class="simXg"><span>Expected goals</span><b>${f.xa.toFixed(2)} – ${f.xb.toFixed(2)}</b></div>`
 const [a,b]=f.stats
 return `<div class="matchScorers"><div>${matchScorers(a.scorers)}</div><div>${matchScorers(b.scorers)}</div></div><details class="matchStats" ${!league||index===0?'open':''}><summary>Match scorecard</summary><div class="matchStatsBody">${matchStatRow('Possession',a.possession,b.possession,'%')}${matchStatRow('Shots',a.shots,b.shots)}${matchStatRow('Shots on target',a.onTarget,b.onTarget)}${matchStatRow('Expected goals (xG)',a.xg,b.xg,'',2)}${matchStatRow('Saves',a.saves,b.saves)}${a.passAccuracy!==undefined?matchStatRow('Pass accuracy',a.passAccuracy,b.passAccuracy,'%'):''}${a.corners!==undefined?matchStatRow('Corners',a.corners,b.corners):''}${a.fouls!==undefined?matchStatRow('Fouls',a.fouls,b.fouls)+matchStatRow('Yellow cards',a.yellow,b.yellow)+matchStatRow('Red cards',a.red,b.red):''}</div></details>${matchBattleReport(f)}${matchPlayerReport(f)}${matchEventReport(f)}`
}
let legacyMatchJob=null
function legacyResultKey(m){return JSON.stringify([code,m.engine,m.fixtures.map(f=>[f.a,f.b,f.seed]),m.profiles.map(p=>p.roster.map(r=>r.name))])}
function renderLegacyMatch(m){
 const key=legacyResultKey(m)
 if(legacyMatchJob?.key===key&&legacyMatchJob.result){renderSimulation(legacyMatchJob.result);return}
 if(legacyMatchJob?.key===key&&legacyMatchJob.worker){if(screen!=='simulation')showEntry('<div class="simWrap" aria-busy="true"><h1>Preparing match results</h1><p role="status">Resolving the original stored fixture seeds…</p></div>','simulation');return}
 if(legacyMatchJob?.worker)legacyMatchJob.worker.terminate()
 const job={key,worker:null,result:null};legacyMatchJob=job
 const retry=message=>showEntry('<div class="simWrap"><h1>Match results</h1><p role="status">'+esc(message)+'</p><button class="backAction" data-act="viewResults">← View auction results</button><button class="plain" data-act="viewSimulation">Retry</button></div>','simulation')
 showEntry('<div class="simWrap" aria-busy="true"><h1>Preparing match results</h1><p role="status">Resolving the original stored fixture seeds…</p><button class="backAction" data-act="viewResults">← View auction results</button></div>','simulation')
 if(typeof Worker==='undefined'||typeof Blob==='undefined'){retry('This browser cannot resolve a legacy match. Start a new room to use the current results-only engine.');return}
 try{
  const url=URL.createObjectURL(new Blob([legacyMatchWorkerSource],{type:'text/javascript'}))
  try{job.worker=new Worker(url)}finally{URL.revokeObjectURL(url)}
  const finish=({data})=>{
   job.worker?.terminate();job.worker=null
   if(data?.result)job.result=data.result
   if(legacyMatchJob!==job||screen!=='simulation'||!state?.simulation||legacyResultKey(state.simulation)!==key)return
   if(job.result)renderSimulation(job.result)
   else retry('The stored match could not be resolved. Try again or start a new round.')
  }
  job.worker.onmessage=finish;job.worker.onerror=()=>finish({data:{error:true}});job.worker.postMessage(m)
 }catch{job.worker?.terminate();job.worker=null;retry('The legacy match could not be opened. Try again or start a new round.')}
}
function renderSimulation(m=state.simulation){
 if(m?.version===3&&!m.legacyResolved){renderLegacyMatch(m);return}
 if(!m?.fixtures||!m.winners)return
 const teams=state.teams,host=isHost(),league=teams.length>2
 const winners=m.winners.map(i=>teams[i].name)
 const title=winners.length===1?winners[0]+' wins '+(league?'the league':'the match')+'!':league?'Shared title · '+winners.join(' & '):'It’s a draw!'
 const profileCards=m.profiles.map(p=>`<article class="simProfile t${p.seat}"><div class="simTeam">${crest(p.seat)}<div><h3>${esc(p.name)}</h3><small>${esc(p.formation)} · XI ${p.overall} avg.</small></div></div>${[['Attack',p.attack],['Midfield',p.midfield],['Defence',p.defense],...(m.engine==='headless-2'?[['Keeper',p.keeper]]:[]),['Chemistry',p.chemistry],...(p.positionFit!==undefined?[['Position fit',p.positionFit]]:[])].map(([label,v])=>`<div class="simMetric"><span>${label}</span><div><i style="width:${Math.max(0,Math.min(100,v))}%"></i></div><b>${v}${['Chemistry','Position fit'].includes(label)?'%':''}</b></div>`).join('')}${p.clubLinks!==undefined?`<p class="chemLinks">${p.clubLinks} club links · ${p.nationLinks} national links${p.connectedPlayers!==undefined?' · '+p.connectedPlayers+'/'+p.roster.length+' linked players':''}</p>`:''}<details><summary>View starting squad</summary><div class="simRoster">${(p.roster||teams[p.seat].players).map(x=>`<div><small>${esc(x.pos)}</small><span>${esc(x.name)}${x.penalty?`<small class="fitPenalty"> Natural ${esc(x.naturalPos)} · −${x.penalty} OVR</small>`:''}</span><b>${x.effective??x.rating}</b></div>`).join('')}</div></details></article>`).join('')
 const fixtures=m.fixtures.map((f,i)=>`<article class="simFixture"><div class="matchFixtureMeta"><span>FULL TIME</span>${league?'<span>Match '+(i+1)+' / '+m.fixtures.length+'</span>':''}</div><div class="simScore"><div class="t${f.a}">${crest(f.a)}<strong>${esc(teams[f.a].name)}</strong></div><b>${f.x}<span>:</span>${f.y}</b><div class="t${f.b}">${crest(f.b)}<strong>${esc(teams[f.b].name)}</strong></div></div>${matchScorecard(f,i,league)}<div class="simReasons"><h3>What decided the match</h3><ul>${f.reasons.map(r=>'<li>'+esc(r)+'</li>').join('')}</ul></div></article>`).join('')
 showEntry(`<div class="simWrap"><div class="simHero"><div class="eyebrow"><span></span> ${league?'Mini-league':'Full time'}</div><h1>${esc(title)}</h1><p>${league?'Every squad played every other squad once.':'Your drafted squads played a completed simulated match.'}</p></div>${league?`<section class="lobbyPanel simTable" tabindex="0" aria-label="League table" role="region"><div class="panelTitle"><h2>League table</h2><span class="statusPill">3 pts win · 1 pt draw</span></div><table><thead><tr><th>Team</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GF</th><th>GA</th><th>GD</th><th>Pts</th></tr></thead><tbody>${m.table.map(t=>`<tr class="t${t.seat}"><th>${esc(teams[t.seat].name)}</th><td>${t.played}</td><td>${t.w}</td><td>${t.d}</td><td>${t.l}</td><td>${t.gf}</td><td>${t.ga}</td><td>${t.gf-t.ga>0?'+':''}${t.gf-t.ga}</td><td><strong>${t.pts}</strong></td></tr>`).join('')}</tbody></table></section>`:''}<div class="simFixtures ${league?'leagueFixtures':'singleFixture'}">${fixtures}</div><h2 class="simSectionTitle">Squad analysis</h2><div class="simProfiles">${profileCards}</div><button class="backAction" data-act="viewResults">← View auction results</button><p class="simDisclaimer">${m.engine==='headless-2'?'Results-only engine · Weighted positional battles and historical chemistry (shared clubs or national teams, regardless of era) shape possession and chances. Original ratings, no position-suitability deduction. 11v11 uses OpenFootball and StatsBomb calibration; 5v5 uses approximate futsal targets.':m.version===4?'Results-only engine · Estimated peak ratings, formation and historical links influence chances. This is a stored report from the earlier model.':'Results from an earlier simulation engine.'} This is a game, not a real-match forecast. ${league?'League ties are decided by goal difference, then goals scored; exact ties share first place.':''}</p>${host?'<button class="yellow flowSubmit" data-act="rematch">Rematch · same room →</button>':'<p class="wait">Waiting for the host to restart.</p>'}</div>`,'simulation')
}

// Final results are a separate shared-state view, never a blocking game-over dialog.
function auctionAwards(teams,log){
 const best=Math.max(...teams.map(t=>t.score))
 const managers=teams.filter(t=>t.score===best).map(t=>t.name)
 const bestValue=log.reduce((m,p)=>!m||p.rating*m.price>m.rating*p.price?p:m,null)
 const maxFee=Math.max(0,...log.map(p=>p.price))
 const value=bestValue?log.filter(p=>p.rating*bestValue.price===bestValue.rating*p.price):[]
 const expensive=log.filter(p=>p.price===maxFee)
 const defensive=teams.map(t=>{const ps=t.players.filter(p=>['GK','CB','LB','RB','LWB','RWB'].includes(p.pos));return ps.length?ps.reduce((a,p)=>a+effectiveRating(p),0)/ps.length:0})
 const bestDef=Math.max(...defensive)
 const signings=(xs)=>xs.map(p=>teams[p.seat].name+' · '+p.name)
 return [
  ['cup','Best Manager',managers,best+' squad points','Highest total squad rating'],
  ['wallet','Bargain Hunter',signings(value),bestValue?(bestValue.rating/bestValue.price).toFixed(1)+' OVR / €1M':'—','Best value at the auction'],
  ['gavel','Big Spender',signings(expensive),'€'+maxFee+'M','Highest individual auction fee'],
  ['shield','Defensive Wall',teams.filter((_,i)=>defensive[i]===bestDef).map(t=>t.name),bestDef.toFixed(1)+' OVR','Goalkeeper and defender rating']
 ]
}
function quizReviewMarkup(q,teams,me){
 const history=q.history||[],regular=history.filter(r=>!r.tiebreak),extra=history.filter(r=>r.tiebreak)
 const outcome=(r,i)=>!r.eligible.includes(i)?['Watching','watching']:r.guesses[i]===null?['No answer','missed']:r.guesses[i]===r.correct?[(r.guesses[i]==='higher'?'Higher':'Lower')+' ✓','right']:[(r.guesses[i]==='higher'?'Higher':'Lower')+' ×','wrong']
 const scorecards=teams.map((t,i)=>{
  const correct=regular.filter(r=>r.guesses[i]===r.correct).length,missed=regular.filter(r=>r.guesses[i]===null).length
  return `<div class="reviewSummaryCard ${i===me?'myReview':''}"><strong>${esc(t.name)}${i===me&&!state.solo?' (you)':''}</strong><b>${t.score} / 10</b><small>${correct} correct · ${regular.length-correct-missed} incorrect · ${missed} unanswered</small></div>`
 }).join('')
 const card=r=>`<article class="quizReviewRound"><div class="reviewRoundHead"><span>${r.tiebreak?'Sudden death '+(r.round-10):'Round '+r.round}</span><span class="reviewAnswer">${r.correct==='higher'?'↑ Higher':'↓ Lower'}</span></div><strong class="reviewCategory">${esc(r.label)}</strong><p class="reviewContext">${esc(r.context)}</p><div class="reviewValues"><div><span>${esc(r.a)}</span><b>${r.known} <small>${esc(r.metric)}</small></b></div><div><span>${esc(r.b)}</span><b>${r.answer} <small>${esc(r.metric)}</small></b></div></div><div class="reviewManagers">${teams.map((t,i)=>{const [text,kind]=outcome(r,i);return `<div class="reviewChoice ${kind} ${i===me?'ownChoice':''}"><span>${esc(t.name)}${i===me&&!state.solo?' (you)':''}</span><b>${text}</b></div>`}).join('')}</div></article>`
 return `<section class="lobbyPanel quizReview"><div class="panelTitle"><h2>Answer review</h2><span class="statusPill">${regular.length} / 10 rounds</span></div>${regular.length!==10?'<p class="fieldHint">Some answers from an older room were not recorded; only available comparisons appear here.</p>':''}${history.length?`<div class="reviewSummaries">${scorecards}</div><div class="reviewRounds">${regular.map(card).join('')}</div>${extra.length?`<h3 class="reviewExtraHeading">Sudden death · ${extra.length} extra ${extra.length===1?'round':'rounds'}</h3><div class="reviewRounds">${extra.map(card).join('')}</div>`:''}`:'<p class="fieldHint">No recorded answers are available for this older game.</p>'}</section>`
}
function renderGameResults(){
 const s=state,auction=!s.gameMode,teams=s.teams,host=isHost(),me=mySeat(),q=s.quiz||s.journey
 const quizMode=s.gameMode==='higher-lower',journeyMode=s.gameMode==='career-journey',fresh=!auction&&freshRoundReaction(quizMode?'quiz':'journey',q)
 if(quizMode||journeyMode)observeQuizSuccess(quizMode?'quiz':'journey',q)
 const resolved=!auction&&s.gameMode==='higher-lower'&&Array.isArray(q?.winners)?q.winners:null
 const isWinner=t=>resolved?resolved.includes(t.seat):t.score===Math.max(...teams.map(x=>x.score))
 const sorted=teams.map((t,i)=>({...t,seat:i})).sort((a,b)=>Number(isWinner(b))-Number(isWinner(a))||b.score-a.score||a.seat-b.seat)
 const winners=sorted.filter(isWinner)
 const rankOf=t=>isWinner(t)?1:sorted.findIndex(x=>!isWinner(x)&&x.score===t.score)+1
 const title=s.solo?'You scored '+sorted[0].score+' / '+q.total:winners.length===1?winners[0].name+' wins!':winners.length===teams.length?'It’s a draw!':'Shared victory'
 const mode=auction?(s.settings?.format==='quick'?'Quick Draft':'Blind XI'):s.gameMode==='career-journey'?'Career Journey':'Higher or Lower'
 const awards=auction?auctionAwards(teams,s.log):[]
 const scoreRows=sorted.map(t=>`<article class="standingCard t${t.seat} ${isWinner(t)?'firstPlace':''} ${journeyMode&&q.winner===t.seat?'journeyManagerWinner':''}"><div class="standingTop"><span class="rank">${rankOf(t)}</span>${crest(t.seat)}<div><h3>${esc(t.name)}${me===t.seat&&!s.solo?' <small>(you)</small>':''}</h3><small>${auction?t.players.length+' / '+draftSize(s.formation)+' signings · €'+t.money+'M left':q.total+' rounds'+(q.tiebreak&&isWinner(t)?' · Tiebreak winner':'')}</small>${quizMode?quizStreakBadge(q,t.seat):journeyMode&&q.winner===t.seat?'<small class="correctAnswer">Final round winner</small>':''}</div><div class="standingPoints">${quizMode?roundScoreValue(t.score,t.seat,quizEarnedPoint(q,t.seat),fresh):'<b>'+t.score+'</b>'}<small>${auction?'Effective squad points':'pts'}</small></div></div>${auction?`<details><summary>View final squad · ${(t.score/Math.max(1,t.players.length)).toFixed(1)} OVR${t.rawScore!=null&&t.rawScore!==t.score?' · raw '+(t.rawScore/Math.max(1,t.players.length)).toFixed(1):''}</summary><div class="simRoster">${t.players.map(p=>`<div><small>${esc(p.pos)}</small><span>${esc(p.name)}</span><b>${effectiveRating(p)}${effectiveRating(p)!==p.rating?`<small class="ratingOriginal">Raw ${p.rating}</small>`:''}</b></div>`).join('')}</div></details>`:''}</article>`).join('')
 const last=auction?'':q.answer!==undefined?`<section class="lobbyPanel lastAnswer ${fresh?'finalRoundReaction':''}"><h2>${q.tiebreak?"Final sudden-death round":"Final round"}</h2>${journeyMode?journeyRevealName(q,fresh)+journeyWinnerMarkup(q)+journeyRoundFeedback(q,me)+journeyTimelineMarkup(q,false,fresh):quizComparison(q,me,fresh)+quizRoundFeedback(q,me)}</section>`:''
 const review=s.gameMode==='higher-lower'?quizReviewMarkup(q,teams,me):''
 const transfer=auction&&s.settings?.market?`<section class="lobbyPanel"><h2>Free-agent summary</h2>${marketSummaryMarkup(s)}</section>`:'' 
 showEntry(`<div class="resultsWrap"><div class="resultsHero"><div class="resultsTrophy">${icon('cup')}</div><div><div class="eyebrow"><span></span> Full-time · ${mode}</div><h1>${esc(title)}</h1><p>${winners.length>1?esc(winners.map(t=>t.name).join(' & '))+' · ':''}${auction?'Total squad rating':'Final score'} · ${sorted[0].score} points${!auction&&q.tiebreak?(winners.length===1?' · Won in sudden death':' · Shared after sudden death'):''}</p></div></div>
 ${last}<div class="resultsGrid ${auction?'':'quizFinalGrid'}"><section class="lobbyPanel resultsStandings"><div class="panelTitle"><h2>${s.solo?'Your result':'Final standings'}</h2><span class="statusPill">${auction?s.formation:q.total+' rounds'}</span></div>${scoreRows}</section><div class="resultsSide">${auction&&recentSale&&!s.settings?.market?'<section class="lobbyPanel finalSalePanel"><h2>Final signing</h2>'+auctionSaleFeedback(recentSale)+saleCard(recentSale,true)+'</section>':''}${auction?`<section class="lobbyPanel awardsPanel"><h2>Post-match awards</h2><div class="awardsGrid">${awards.map(([ico,label,who,metric,desc])=>`<article class="awardCard"><span class="awardIcon">${icon(ico)}</span><h3>${label}</h3><strong>${esc(metric)}</strong><div class="awardNames">${who.map(name=>`<p>${esc(name)}</p>`).join('')}</div><small>${desc}</small></article>`).join('')}</div></section>`:''}${transfer}</div></div>
 <div class="resultsActions">${!auction&&!isSpectator()?'<button class="yellow flowSubmit quizShareButton" data-act="shareQuiz">Share my result ↗</button>':''}${auction?`<div><h2>${teams.length>2?'Who wins the league?':'Settle it on the pitch.'}</h2><p>Positional battles, historical chemistry and formation influence the match.</p></div>${s.simulation?'<button class="yellow flowSubmit" data-act="viewSimulation">View match results →</button>':host?`<button class="yellow flowSubmit" data-act="simulate">${teams.length>2?'Simulate mini-league':'Simulate match'} →</button>`:'<p class="wait">The host can launch the simulation.</p>'}`:''}${host?`<button class="backAction" data-act="rematch">${s.lobbyEnabled?'Rematch · same room':'Play again'} →</button>`:'<p class="wait">The host can start another game.</p>'}${auction&&!s.duel&&!s.simulation&&!s.settings?.market?'<button class="backAction" data-act="undo">Undo last sale</button>':''}</div>${review}</div>`,'results')
 if(quizMode)playQuizReaction(q,fresh,true)
}

// The card uses only the requesting player's completed public result.
// Unknown outcomes from legacy rooms remain neutral rather than guessed.
function quizShareData(s,seat){
 const q=s.quiz||s.journey,t=s.teams?.[seat]
 if(!t||!q||q.phase!=='finished')return null
 const journey=s.gameMode==='career-journey',total=q.total||10
 const outcomes=Array.from({length:total},(_,i)=>{
  const r=q.history?.find(x=>x.round===i+1&&!x.tiebreak)
  return !r?'unknown':(journey?r.winner===seat:r.guesses?.[seat]===r.correct)?'correct':'miss'
 })
 return {mode:journey?'Career Journey':'Higher or Lower',score:t.score,total,outcomes,journey,tiebreak:!journey&&!!q.tiebreak&&q.winners?.includes(seat)&&q.winners.length===1}
}
function drawQuizShareCard(canvas,result){
 canvas.width=1080;canvas.height=1080
 const c=canvas.getContext('2d')
 if(!c)return false
 const rounded=(x,y,w,h,r,fill,stroke)=>{c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();if(stroke){c.lineWidth=2;c.strokeStyle=stroke;c.stroke()}}
 const txt=(v,x,y,size,color='#edf7ec',weight=700,align='left')=>{c.font=weight+' '+size+'px system-ui, sans-serif';c.fillStyle=color;c.textAlign=align;c.fillText(v,x,y)}
 const gradient=c.createLinearGradient(0,0,1080,1080);gradient.addColorStop(0,'#263e29');gradient.addColorStop(.55,'#14261e');gradient.addColorStop(1,'#0a1511');c.fillStyle=gradient;c.fillRect(0,0,1080,1080)
 c.save();c.translate(540,540);c.rotate(-.18);c.strokeStyle='#87b58b22';c.lineWidth=3;c.strokeRect(-460,-400,920,800);c.beginPath();c.moveTo(0,-400);c.lineTo(0,400);c.stroke();c.beginPath();c.arc(0,0,160,0,Math.PI*2);c.stroke();c.strokeRect(-460,-150,150,300);c.strokeRect(310,-150,150,300);c.restore()
 rounded(62,62,956,956,40,'#13231ce8','#66875c')
 c.save();c.translate(132,147);c.fillStyle='#c9f777';c.beginPath();c.arc(0,0,32,0,Math.PI*2);c.fill();c.fillStyle='#1b3222';c.beginPath();for(let i=0;i<5;i++){const a=-Math.PI/2+i*2*Math.PI/5;c[i?'lineTo':'moveTo'](Math.cos(a)*13,Math.sin(a)*13)}c.closePath();c.fill();for(let i=0;i<5;i++){const a=-Math.PI/2+i*2*Math.PI/5;c.beginPath();c.arc(Math.cos(a)*26,Math.sin(a)*26,6,0,Math.PI*2);c.fill()};c.restore()
 c.font='italic 900 48px system-ui, sans-serif';c.textAlign='left';c.fillStyle='#f1f7ee';c.fillText('BLIND',181,165);const w=c.measureText('BLIND').width;c.fillStyle='#c9f777';c.fillText('XI',181+w+3,165)
 txt('FULL-TIME',950,153,23,'#b5c7b1',750,'right')
 c.strokeStyle='#476049';c.lineWidth=2;c.beginPath();c.moveTo(115,204);c.lineTo(965,204);c.stroke()
 txt(result.mode,540,294,52,'#d6e5d6',750,'center')
 txt(result.score+' / '+result.total,540,500,164,'#c9f777',900,'center')
 txt(result.tiebreak?'SUDDEN DEATH WINNER':result.journey?'ROUNDS WON':'CORRECT ANSWERS',540,554,26,'#b5c7b1',750,'center')
 const step=76,cell=60,x=540-(result.total*step-16)/2
 result.outcomes.forEach((outcome,i)=>{
  const color=outcome==='correct'?'#c9f777':outcome==='miss'?'#9f5651':'#41564a'
  rounded(x+i*step,615,cell,cell,13,color)
  c.beginPath();c.strokeStyle=outcome==='correct'?'#1e3326':'#faf2eb';c.lineWidth=5;c.lineCap='round';c.lineJoin='round'
  const mid=x+i*step+30
  if(outcome==='correct'){c.moveTo(mid-12,645);c.lineTo(mid-3,654);c.lineTo(mid+13,635)}
  else if(outcome==='miss'){c.moveTo(mid-9,636);c.lineTo(mid+9,654);c.moveTo(mid+9,636);c.lineTo(mid-9,654)}
  else{c.moveTo(mid-8,645);c.lineTo(mid+8,645)}c.stroke()
 })
 txt('Think you can beat me?',540,802,49,'#f0f5eb',800,'center')
 txt('play.blindxi.workers.dev',540,871,30,'#c9f777',650,'center')
 txt('MORE THAN A GAME',540,960,20,'#8ea28c',750,'center')
 return true
}
function openQuizShare(){
 const result=quizShareData(state,mySeat())
 if(!result||isSpectator())return
 popup('Share your result','<canvas id="quizShareCanvas" class="quizShareCanvas" aria-label="'+esc(result.mode+' · '+result.score+' out of '+result.total)+'"></canvas><div class="quizShareActions"><button class="yellow" id="downloadQuizCard">Download image ↓</button><button class="backAction" id="nativeQuizShare" hidden>Share image ↗</button></div><p class="fieldHint">Your score and round outcomes only. No answers or room code are included.</p>')
 const canvas=$('#quizShareCanvas')
 if(!drawQuizShareCard(canvas,result)){notice('Result image is unavailable in this browser.');return}
 const filename='blind-xi-'+result.mode.toLowerCase().replaceAll(' ','-')+'.png'
 const download=()=>{const a=document.createElement('a');a.href=canvas.toDataURL('image/png');a.download=filename;a.click()}
 $('#downloadQuizCard').onclick=download
 if(typeof File==='function'&&typeof navigator.share==='function'&&typeof navigator.canShare==='function'){
  canvas.toBlob(blob=>{
   if(!blob||!canvas.isConnected)return
   const file=new File([blob],filename,{type:'image/png'})
   if(!navigator.canShare({files:[file]}))return
   const button=$('#nativeQuizShare');button.hidden=false
   button.onclick=async()=>{try{await navigator.share({files:[file],title:result.mode,text:'I scored '+result.score+'/'+result.total+' on Blind XI!'})}catch(e){if(e.name!=='AbortError')notice('Sharing unavailable. Download the image instead.')}}
  },'image/png')
 }
}
