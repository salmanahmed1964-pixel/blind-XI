const shotZones=['Left','Centre','Right']
function pitchScene({id='',crossbar=false,disabled=false,verb='Shoot',message='Pick a target in the goal'}={}){
 return `<div class="penaltyScene ${crossbar?'crossbarScene':''}" ${id?'id="'+id+'"':''}>
 <div class="penaltySky"></div><div class="penaltyGrass"></div><div class="penaltyBox"></div>
 <div class="penaltyGoal"><div class="goalNet"></div>${crossbar?'<div class="barTarget" aria-hidden="true"></div>':`<div class="targetRow">${shotZones.map((zone,i)=>`<button type="button" class="shotTarget" data-shot="${i}" aria-label="${verb} ${zone.toLowerCase()}" ${disabled?'disabled':''}><span></span></button>`).join('')}</div><div class="keeper" aria-hidden="true"><i class="keeperHead"></i><i class="keeperBody"></i><i class="keeperArms"></i><i class="keeperLegs"></i></div>`}</div>
 <div class="penaltyArc"></div><div class="penaltySpot"></div><div class="penaltyBall" aria-hidden="true"><i></i></div>
 <div class="penaltyResult" role="status">${esc(message)}</div></div>`
}
function warmupCard(cross=false){
 const id=cross?'crossbar':'penalty',name=cross?'Crossbar challenge':'Penalty challenge'
 return `<article class="welcomeVisual penaltyVisual warmCard ${cross?'rear':'front'}" id="${id}Card" ${cross?'inert aria-hidden="true"':''}>
 <div class="penaltyHeader"><div><span class="eyebrow"><span></span> Warm-up</span><h2>${name}</h2></div><div class="penaltyScore"><strong id="${id}Score">0/5</strong><small>${cross?'Hits':'Goals'} / 5 shots</small></div></div>
 ${pitchScene({id:id+'Scene',crossbar:cross,message:cross?'Stop the power marker in the target zone':'Pick a target in the goal'})}
 ${cross?'<div class="powerControl"><div class="powerMeter" aria-label="Power meter"><i class="powerSweet"></i><i id="powerMarker"></i></div><button class="yellow" id="crossbarShoot">Shoot</button></div>':''}
 <div class="penaltyFoot"><div class="attemptDots" id="${id}Dots" aria-label="Shot results">${'<i></i>'.repeat(5)}</div><button id="${id}Reset" class="plain" type="button">Restart</button></div></article>`
}
function warmupStack(){
 return `<div class="warmupStack"><div class="warmTabs" role="tablist" aria-label="Warm-up games"><button role="tab" aria-selected="true" aria-controls="penaltyCard" data-warm="penalty">Penalty</button><button role="tab" aria-selected="false" aria-controls="crossbarCard" data-warm="crossbar">Crossbar</button></div><div class="warmCards">${warmupCard()}${warmupCard(true)}</div></div>`
}
function miniConfetti(scene){
 const layer=document.createElement('div');layer.className='miniConfetti';layer.setAttribute('aria-hidden','true')
 for(let i=0;i<28;i++){const conf=document.createElement('i');conf.style.setProperty('--x',((i*37)%99)+'%');conf.style.setProperty('--delay',(i%7)*.07+'s');conf.style.setProperty('--spin',(i%2?1:-1)*(210+i*11)+'deg');conf.style.setProperty('--color',['#c7f36c','#f5df86','#74d9b5','#f2f5e9'][i%4]);layer.append(conf)}
 scene.append(layer);setTimeout(()=>layer.remove(),2300)
}
function bindWarmup(){
 let active='penalty'
 const tabs=[...document.querySelectorAll('[data-warm]')]
 const games={}
 const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches
 for(const id of ['penalty','crossbar']){
  const cross=id==='crossbar',scene=$('#'+id+'Scene'),score=$('#'+id+'Score'),dots=$('#'+id+'Dots'),result=scene.querySelector('.penaltyResult'),buttons=cross?[$('#crossbarShoot')]:[...scene.querySelectorAll('[data-shot]')]
  let hits=0,shots=0,busy=false,generation=0,start=Date.now(),power=0,raf=0
  const message=cross?'Stop the marker in the green zone':'Pick a target in the goal'
  function tick(){
   if(active!==id||screen!=='home'||!scene.isConnected)return
   if(!busy&&shots<5){const t=((Date.now()-start)%1500)/750;power=t<=1?t:2-t;$('#powerMarker').style.left=power*100+'%'}
   raf=requestAnimationFrame(tick)
  }
  function update(){score.textContent=hits+'/5';buttons.forEach(b=>b.disabled=busy||shots>=5)}
  function clear(){scene.classList.remove('shooting','goal','saved','barHit','barHigh','barLow');for(const k of ['--shot-x','--keeper-x'])scene.style.removeProperty(k)}
  function reset(){
   generation++;hits=shots=0;busy=false;start=Date.now();power=0
   clear();scene.querySelector('.miniConfetti')?.remove();dots.innerHTML='<i></i>'.repeat(5);result.textContent=message;update()
  }
  function shoot(zone){
   if(active!==id||busy||shots>=5)return
   busy=true;update();clear()
   const turn=++generation,dive=Math.floor(Math.random()*3),goal=cross?power>=.44&&power<=.64:zone!==dive
   if(cross)scene.classList.add(goal?'barHit':power>.64?'barHigh':'barLow')
   scene.style.setProperty('--shot-x',cross?0:zone-1);scene.style.setProperty('--keeper-x',dive-1);scene.classList.add('shooting');result.textContent='Shot taken…'
   setTimeout(()=>{
    if(turn!==generation||screen!=='home'||!scene.isConnected)return
    shots++;if(goal)hits++;dots.children[shots-1]?.classList.add(goal?'hit':'miss');scene.classList.add(goal?'goal':'saved')
    result.textContent=shots===5?(hits===5?'PERFECT 5/5!':hits+'/5 · Round complete'):goal?(cross?'CROSSBAR!':'GOAL!'):(cross?'MISSED!':'SAVED!')
    if(shots===5&&hits===5)miniConfetti(scene)
    update()
    setTimeout(()=>{if(turn!==generation||screen!=='home'||!scene.isConnected)return;busy=false;if(shots<5){clear();result.textContent=message;start=Date.now()}update()},reduced?30:850)
   },reduced?30:600)
  }
  buttons.forEach(b=>b.onclick=()=>shoot(cross?1:Number(b.dataset.shot)))
  $('#'+id+'Reset').onclick=reset
  games[id]={activate(){if(cross&&typeof requestAnimationFrame==='function'){start=Date.now();if(raf)cancelAnimationFrame(raf);tick()}},deactivate(){if(raf&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(raf)}}
 }
 for(const tab of tabs)tab.onclick=()=>{
  const next=tab.dataset.warm;if(next===active)return
  games[active].deactivate();active=next
  for(const id of ['penalty','crossbar']){
   const el=$('#'+id+'Card'),on=id===active;el.classList.toggle('front',on);el.classList.toggle('rear',!on);el.inert=!on;el.setAttribute('aria-hidden',String(!on))
  }
  tabs.forEach(t=>t.setAttribute('aria-selected',String(t.dataset.warm===active)))
  games[active].activate()
 }
}
function lobbyShootout(){
 const d=state.shootout,me=role<0?0:role,host=role<0
 const available=state.teams.map((t,i)=>({t,i})).filter(({i})=>i!==me&&(i===0?online:connected[i]))
 let body=''
 if(!d){
  body=`<p>Challenge one manager to five penalties each. Everyone else can watch.</p>${available.length?`<div class="shootInviteRow"><select id="shootOpponent" aria-label="Opponent">${available.map(({t,i})=>`<option value="${i}">${esc(t.name)}</option>`).join('')}</select><button class="yellow" id="shootInvite">Challenge</button></div>`:'<span class="statusPill">Waiting for another manager</span>'}`
 }else{
  const i=d.seats.indexOf(me),participants=d.seats.map(s=>state.teams[s].name),shooter=d.kick%2,token=d.id+':'+d.kick
  const score=`<div class="shootScores">${participants.map((name,j)=>`<div><small>${esc(name)}</small><strong>${d.scores[j]}</strong><span>${Math.floor((d.kick+(d.phase==='reveal'||d.phase==='finished'?1:0)+(j===0?1:0))/2)} / 5 shots</span></div>`).join('')}</div>`
  const close=(i>=0||host)?'<button class="plain" id="shootCancel">'+(d.phase==='finished'?'Close':'Cancel shootout')+'</button>':''
  if(d.phase==='invite'){
   body=`<p><strong>${esc(participants[0])}</strong> challenged <strong>${esc(participants[1])}</strong>.</p><div class="shootInviteRow">${i===1?'<button class="yellow" id="shootAccept">Accept challenge</button>':'<span class="statusPill">Waiting for acceptance</span>'}${close}</div>`
  }else{
   const picking=d.phase==='pick',canPick=i>=0&&picking&&!d.locked[i]&&online,ended=d.phase==='finished'
   const status=ended?(d.scores[0]===d.scores[1]?'Draw!':participants[d.scores[0]>d.scores[1]?0:1]+' wins!'):d.phase==='reveal'?(d.last.goal?'GOAL!':'SAVED!'):i<0?'Watching · '+participants[shooter]+' to shoot':d.locked[i]?'Choice locked · waiting for opponent':i===shooter?'Your shot · choose a target':'Your save · choose a dive'
   body=score+`<div class="shootStage">${pitchScene({id:'lobbyShootScene',disabled:!canPick,verb:i===shooter?'Shoot':'Dive',message:status})}</div>
   <div class="shootMeta"><span>${ended?'Shootout complete':'Kick '+(d.kick+1)+' / 10 · '+esc(participants[shooter])+' shooting'}</span><span>${i<0?'Spectator':picking&&!d.seats.every(s=>s===0?online:connected[s])?'Opponent disconnected':picking?d.locked.filter(Boolean).length+'/2 locked':''}</span></div>
   <div class="shootInviteRow">${d.phase==='reveal'&&i>=0?`<button class="yellow" id="shootNext" data-token="${token}">Next kick</button>`:''}${close}</div>`
  }
 }
 return `<section class="lobbyPanel shootPanel"><div class="panelTitle"><h2>Penalty shootout</h2><span class="statusPill">${d?'Live warm-up':'2 players'}</span></div>${body}</section>`
}
let lastShootAnimation=''
function bindLobbyShootout(){
 const d=state.shootout
 if($('#shootInvite'))$('#shootInvite').onclick=()=>send('shootInvite',Number($('#shootOpponent').value))
 if($('#shootAccept'))$('#shootAccept').onclick=()=>send('shootAccept')
 if($('#shootCancel'))$('#shootCancel').onclick=()=>send('shootCancel')
 if(!d)return
 const token=d.id+':'+d.kick
 if($('#shootNext'))$('#shootNext').onclick=()=>send('shootNext',undefined,token)
 const scene=$('#lobbyShootScene')
 if(!scene)return
 scene.querySelectorAll('[data-shot]').forEach(b=>b.onclick=()=>send('shootPick',undefined,token,Number(b.dataset.shot)))
 if(d.last){
  const animate=()=>{if(!scene.isConnected)return;scene.style.setProperty('--shot-x',d.last.shot-1);scene.style.setProperty('--keeper-x',d.last.dive-1);scene.classList.add('shooting',d.last.goal?'goal':'saved')}
  const key=code+':'+token
  if(lastShootAnimation!==key){lastShootAnimation=key;if(typeof requestAnimationFrame==='function')requestAnimationFrame(()=>requestAnimationFrame(animate));else animate()}else{scene.classList.add('noKickTransition');animate()}
 }
}
function renderQuiz(){
 const q=state.quiz,me=role<0?0:role,host=role<0,live=q.phase==='guess',done=q.phase==='finished'
 const winners=state.teams.filter((_,i)=>q.scores[i]===Math.max(...q.scores)).map(t=>t.name)
 const metric=q.metric||'total',context=q.context||q.label
 const scoreRows=state.teams.map((t,i)=>`<div class="quizManager"><span class="quizAvatar t${i}">${crest(i)}</span><div><strong>${esc(t.name)}${i===me?' <small>(you)</small>':''}</strong><small class="${!live&&q.guesses[i]===q.correct?'correctAnswer':''}">${live?(q.locked[i]?'Locked in':'Choosing…'):q.guesses[i]===q.correct?'Correct':q.guesses[i]===null?'No answer':'Incorrect'}</small></div><b>${q.scores[i]}</b></div>`).join('')
 showEntry(`<div class="quizWrap"><div class="quizHeading"><div><div class="eyebrow"><span></span> Room ${esc(code)}</div><h1>Higher or Lower</h1></div><div class="roundCount"><span>Round</span><strong>${q.round}<small> / ${q.total}</small></strong></div></div>
 ${live?`<div class="quizTimer" id="quizTimer"><div class="timerHeading"><span>Time remaining</span><strong id="quizClock">20<small>s</small></strong></div><div class="quizTrack" id="quizTrack" role="progressbar" aria-label="Time remaining" aria-valuemin="0" aria-valuemax="20" aria-valuenow="20"><i id="quizTimerFill"></i></div></div>`:`<div class="quizRoundStatus"><span>${done?'Game complete':'Round revealed'}</span><span>${q.round} / ${q.total} rounds</span></div>`}
 <div class="quizLayout"><section class="lobbyPanel quizBoard"><div class="quizPrompt"><span class="quizCategory">${esc(q.label)}</span><h2 class="quizQuestion">Does <em>${esc(q.b)}</em> have ${q.metric?'more or fewer '+esc(metric):'a higher or lower total'} than ${esc(q.a)}?</h2><p class="quizContext">${esc(context)}</p></div>
 <div class="quizCompare"><div class="quizCard"><small>Known statistic</small><h3>${esc(q.a)}</h3><strong>${q.known}</strong><small class="statUnit">${esc(metric)}</small></div><span class="quizVs">VS</span><div class="quizCard mysteryStat"><small>${live?'Your challenge':'Revealed statistic'}</small><h3>${esc(q.b)}</h3><strong>${live?'?':q.answer}</strong><small class="statUnit">${esc(metric)}</small></div></div>
 ${live?`<div class="quizChoices"><button class="quizChoice" data-guess="1" ${q.locked[me]||!online?'disabled':''}><b>↑</b> Higher</button><button class="quizChoice" data-guess="0" ${q.locked[me]||!online?'disabled':''}><b>↓</b> Lower</button></div><p class="answerStatus" role="status">${q.locked[me]?'Answer locked. Waiting for the others…':q.locked.filter(Boolean).length+' / '+state.teams.length+' answers locked'}</p>`:`<div class="quizReveal"><strong>${done?(winners.length>1?'Draw · '+esc(winners.join(' & ')):esc(winners[0])+' wins!'):(q.guesses[me]===q.correct?'Correct!':'The answer was '+q.correct)}</strong><p>${q.known} vs ${q.answer} · ${esc(metric)}</p></div>${host?`<button class="yellow flowSubmit" id="quizNext">${done?'Return to lobby':'Next round'} →</button>`:'<p>Waiting for the host…</p>'}`}</section><section class="lobbyPanel quizScores"><div class="panelTitle"><h2>Scoreboard</h2><span class="statusPill">1 point / correct</span></div>${scoreRows}</section></div></div>`,'quiz')
 document.querySelectorAll('[data-guess]').forEach(b=>b.onclick=()=>send('quizGuess',undefined,q.id+':'+(q.round-1),Number(b.dataset.guess)))
 if($('#quizNext'))$('#quizNext').onclick=()=>send(done?'reset':'quizNext')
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
 timer?.classList.toggle('critical',sec<=5)
}
if(typeof setInterval==='function')setInterval(updateQuizClock,100)
