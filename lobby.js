const entry=$('#entry')
let screen='home',sharedScreen=false,lastLobby='',flowError='',flowBusy=false
const labels={'4-3-3':'Balanced','4-4-2':'Two strikers','4-2-4':'Attack-minded','4-5-1':'Midfield control','3-5-2':'Three at the back','5-3-2':'Defensive'}
function showEntry(html,name,theme){
 if(screen==='home')disposeWarmup()
 const mode=theme||(['quiz','journey','lobby','results','simulation'].includes(name)?state?.gameMode||'auction':'home');document.body?.setAttribute?.('data-game-theme',mode)
 const changed=screen!==name;screen=name;if(changed&&['results','simulation'].includes(name))window.scrollTo?.(0,0);entry.hidden=false;$('#auction').hidden=true;$('#invite').hidden=true
 entry.innerHTML=html;syncHeader()
}
function fieldDiagram(formation,mini=false){
 const rows=formations[formation]
 return '<div class="shapePitch '+(mini?'mini':'')+'" aria-hidden="true"><div class="pitchMark"></div>'+rows.map((row,r)=>row.map((pos,c)=>'<span class="shapeDot" style="left:'+((c+1)*100/(row.length+1))+'%;top:'+([14,39,66,89][r])+'%">'+(mini?'':(['4-4-2','4-5-1','3-5-2'].includes(formation)&&r===1?({LW:'LM',RW:'RM'}[pos]||pos):pos))+'</span>').join('')).join('')+'</div>'
}
// Solo rounds run entirely on this device; they never create a room or save over a multiplayer session.
let soloGame=null
function soloView(g){return g.gameMode==='higher-lower'?quizRoomView(g):journeyRoomView(g,-1)}
function soloClock(g,now=Date.now()){return g.gameMode==='higher-lower'?quizClock(g,now):journeyClock(g,now)}
function startSolo(mode){
 transportCancel();sharedScreen=false;role=-1;code=undefined;online=true;connected=[true];taken=[false]
 soloGame=createSoloQuiz(mode);state=null
 showKickoff('Kick-off');render(soloView(soloGame))
}
function sendSolo(type,seat,name,amount){
 if(!soloGame)return false
 if(soloClock(soloGame))render(soloView(soloGame))
 const act=soloGame.gameMode==='higher-lower'?quizAction:journeyAction
 const err=act(soloGame,-1,{type,seat,name,amount,rev:state.rev},Date.now())
 if(err){notice(err);return false}
 render(soloView(soloGame));return true
}
if(typeof setInterval==='function')setInterval(()=>{if(soloGame&&soloClock(soloGame))render(soloView(soloGame))},100)
function homeScreen(){
 state=null;lastLobby='';flowBusy=false;flowError=''
 showEntry(`<div class="welcome">
 <div class="welcomeCopy"><h1>More than<br><em>a game.</em></h1><p class="intro">Build a winning XI, compare football stats, or guess the player from their career.</p>
 <div class="homeActions"><button id="hostChoice" class="entryChoice primary"><span class="choiceIcon">${icon('invite')}</span><span><strong>Play with friends</strong><small>Host a private game for 2–4 players</small></span><span class="chevron">→</span></button>
 <button id="soloChoice" class="entryChoice"><span class="choiceIcon">${icon('gavel')}</span><span><strong>Play solo</strong><small>Higher or Lower or Career Journey</small></span><span class="chevron">→</span></button>
 <button id="joinChoice" class="entryChoice"><span class="choiceIcon">${icon('users')}</span><span><strong>Join a room</strong><small>Enter a room code from your host</small></span><span class="chevron">→</span></button></div>
 ${loadResume()?.room?'<button id="rejoinChoice" class="quietAction">Rejoin room '+esc(loadResume().room)+' →</button>':''}
 ${typeof localPlay==='function'?'<button id="sharedChoice" class="quietAction">Play on one screen →</button>':''}
 </div>${warmupStack()}
 </div>`,'home')
 $('#hostChoice').onclick=()=>modeScreen(false)
 $('#soloChoice').onclick=()=>modeScreen(true)
 $('#joinChoice').onclick=()=>joinScreen()
 if(loadResume()?.room)$('#rejoinChoice').onclick=()=>{const saved=loadResume();joinScreen(saved.room,'Rejoining…');if(saved.room===home&&typeof resumeHostRoom==='function')resumeHostRoom();else transportJoin(saved.room,saved.watch).catch(e=>joinScreen(saved.room,e.message))}
 if(typeof localPlay==='function')$('#sharedChoice').onclick=()=>localPlay()
 bindWarmup()
}
function settingsSummary(o){
 o=normalizeOptions(o)
 return [o.mode==='reverse'?'Reverse auction':'Classic auction',o.passLimit===null?'':o.passLimit+' forced-buy passes / manager',o.mystery?'Mystery cards':'',o.wildcard?'Wildcard positions':'',o.timer?o.timer+'s timer':'',o.market?'Free Agent Market':'',o.power?'Power cards':'',o.scaledHints?'Budget-scaled hints':'',o.era==='all'?'':o.era==='classic'?'Classic era':'Modern era',o.legends?'Legends only':'',o.league==='all'?'':leagueNames[o.league],o.randomFormation?'Random formation':''].filter(Boolean)
}
function modeScreen(solo=false){
 const art=[
  '<div class="modeArt auctionArt"><div class="artPitch">'+[14,39,66,89].map((y,r)=>Array.from({length:[3,3,4,1][r]},(_,c)=>`<i style="--x:${(c+1)*100/([3,3,4,1][r]+1)}%;--y:${y}%"></i>`).join('')).join('')+'</div><div class="artBid"><b>€</b><i></i><i></i></div></div>',
  '<div class="modeArt higherArt"><div class="artStat low"><span>↓</span><i></i></div><div class="artStat high"><span>↑</span><i></i></div></div>',
  '<div class="modeArt journeyArt"><div class="artRoute"><i></i><i></i><i></i><i></i></div><div class="artClub firstClub">★</div><div class="artClub secondClub">⚑</div><div class="artClub mysteryClub">?</div></div>'
 ]
 const modes=[['auctionMode','Blind XI auction','Bid, build and compete for the best starting XI.'],['higherMode','Higher or Lower','Compare football stats across ten fast rounds.'],['journeyMode','Career Journey','Race to identify famous footballers as their club history unfolds.']]
 showEntry(`<div class="flowShell modeShell"><button class="backAction" id="backHome">← Back to home</button><div class="flowHeading"><h1>${solo?'Play solo':'Play with friends'}</h1><p>${solo?'Choose a football quiz to play on your own.':'Choose a game and invite up to three friends.'}</p></div><div class="modePicker ${solo?'soloModePicker':''}">${modes.map(([id,title,desc],i)=>solo&&i===0?'':`<button class="modeCard" data-mode="${['auction','higher-lower','career-journey'][i]}" id="${id}"><div class="modeIllustration" aria-hidden="true">${art[i]}</div><div class="modeCardCopy"><strong>${title}</strong><small>${desc}</small><span class="modeArrow" aria-hidden="true">→</span></div></button>`).join('')}</div></div>`,'mode')
 $('#backHome').onclick=homeScreen;if(!solo)$('#auctionMode').onclick=()=>hostScreen();$('#higherMode').onclick=()=>solo?startSolo('higher-lower'):quizSetup();$('#journeyMode').onclick=()=>solo?startSolo('career-journey'):journeySetup()
}
function journeySetup(count=2,message=''){quizSetup(count,message,true)}
function quizSetup(count=2,message='',journey=false,suddenDeath=false){
 showEntry(`<div class="flowShell"><button class="backAction" id="backHome">← Choose another game</button><div class="flowHeading"><h1>${journey?'Career Journey':'Higher or Lower'}</h1><p>${journey?'Ten rounds. Name the player as their club history unfolds.':'Ten rounds. Guess the higher or lower football statistic in 20 seconds. Every correct answer earns a point.'}</p></div><form class="setupPanel" id="createQuiz"><div class="fieldTitle"><label>Number of players</label><span>Including you</span></div><div class="countOptions quizCountOptions">${[2,3,4].map(n=>`<label class="countOption"><input type="radio" name="players" value="${n}" ${n===count?'checked':''}><span><strong>${n===1?'Solo':n}</strong>${n===1?'':' players'}<small>${n===1?'Play on your own':(n-1)+' to invite'}</small></span></label>`).join('')}</div><p class="fieldHint">${journey?'Seven longer careers, then three harder short careers. First correct guess earns a point. Permanent senior clubs through December 2024.':'Compare stats from all five major leagues, international football, transfers, discipline and club history.'}</p>${journey?'':`<div class="quizHostRules"><label class="ruleToggle" id="suddenDeathRule"><span><strong>Sudden death tiebreaker</strong><small>Only tied leaders play extra questions. After eight tied rounds, they share victory.</small></span><input id="quizSuddenDeath" type="checkbox" ${suddenDeath?'checked':''} ${count===1?'disabled':''}></label></div>`}<p id="flowStatus" class="flowStatus" role="status">${esc(message)}</p><button class="yellow flowSubmit" id="quizSubmit">${count===1?'Play solo':'Create lobby'} →</button></form></div>`,'setup',journey?'career-journey':'higher-lower')
 $('#backHome').onclick=()=>modeScreen(false)
 $('#createQuiz').onchange=()=>{const solo=Number(document.querySelector('input[name="players"]:checked')?.value)===1;$('#quizSubmit').textContent=solo?'Play solo →':'Create lobby →';if(!journey){$('#quizSuddenDeath').disabled=solo;$('#suddenDeathRule').classList?.toggle('inactiveRule',solo)}}
 $('#createQuiz').onsubmit=async e=>{e.preventDefault();if(flowBusy)return;const n=Number(document.querySelector('input[name="players"]:checked')?.value??count);if(n===1){startSolo(journey?'career-journey':'higher-lower');return}flowBusy=true;$('#quizSubmit').disabled=true;$('#backHome').disabled=true;setFlowStatus('Opening your private lobby…');const tieEnabled=!journey&&!!$('#quizSuddenDeath')?.checked;try{await transportHost(n,100,{gameMode:journey?'career-journey':'higher-lower',suddenDeath:tieEnabled})}catch(err){quizSetup(n,err.message,journey,tieEnabled)}finally{flowBusy=false;if(screen==='setup'){$('#quizSubmit').disabled=false;$('#backHome').disabled=false}}}
}
function hostScreen(count=2,budget=100,message='',options={}){
 const o=normalizeOptions(options)
 const toggle=(id,title,desc)=>`<label class="ruleToggle"><span><strong>${title}</strong><small>${desc}</small></span><input type="checkbox" id="rule-${id}" ${o[id]?'checked':''}></label>`
 const select=(id,title,values)=>`<label class="ruleSelect"><span>${title}</span><select id="rule-${id}">${Object.entries(values).map(([v,t])=>`<option value="${v}" ${String(o[id])===v?'selected':''}>${t}</option>`).join('')}</select></label>`

 showEntry(`<div class="flowShell"><button id="backHome" class="backAction">← Choose another game</button><div class="flowHeading"><h1>Host a game</h1><p>Choose how many managers will compete and their starting budget.</p></div>
 <form id="createRoom" class="setupPanel"><div class="fieldTitle"><label>Number of managers</label><span>Including you</span></div><div class="countOptions">
 ${[2,3,4].map(n=>`<label class="countOption"><input type="radio" name="players" value="${n}" ${count===n?'checked':''}><span><strong>${n}</strong> managers<small>${n-1} friend${n===2?'':'s'} to invite</small></span></label>`).join('')}</div>
 <div class="fieldTitle budgetTitle"><label for="setupBudget">Starting budget</label><span>Per manager</span></div>
 <div class="amountField setupAmount"><span>€</span><input id="setupBudget" type="number" inputmode="numeric" required min="30" max="999" step="1" value="${esc(budget)}"><span>M</span></div>
 <div class="budgetPresets">${[50,100,150,200].map(n=>`<button type="button" data-budget="${n}" class="plain">€${n}M</button>`).join('')}</div>
 <p class="fieldHint">Enter any whole amount from €30M to €999M.</p><div class="settingsDivider"></div><div class="fieldTitle"><label>Game mode</label></div>
 <div class="modeOptions">${[['classic','Classic auction','Take turns raising bids.'],['reverse','Reverse auction','Price drops; first to claim wins.']].map(([v,t,d])=>`<label class="countOption modeOption"><input type="radio" name="auctionMode" value="${v}" ${o.mode===v?'checked':''}><span><strong>${t}</strong><small>${d}</small></span></label>`).join('')}</div>

 <details id="advancedRules" class="advancedRules" ${settingsSummary(o).length-1-Number(o.passLimit===3)>0?'open':''}><summary><span><strong>Advanced settings</strong><small>Optional rules and player filters</small></span><span id="advancedCount" class="advancedCount">Default</span><i aria-hidden="true"></i></summary><div class="advancedBody"><div class="fieldTitle"><label>Optional rules</label><span>Mix and match</span></div>
 <div class="ruleList"><label class="ruleSelect passRule"><span><strong>Forced-buy passes</strong><small>Per manager · skip a player only your team can sign. Normal bidding passes are free.</small></span><select id="passLimit" aria-label="Forced-buy passes per manager" ${o.mode==='reverse'?'disabled':''}>${[0,1,2,3].map(n=>`<option value="${n}" ${n===(o.passLimit??3)?'selected':''}>${n} pass${n===1?'':'es'}</option>`).join('')}</select></label><div class="hintRuleGroup">${toggle('scaledHints','Budget-scaled hints','Unlock clues at 5% and 10% of the starting budget. Automatically enabled from €200M.')}<p id="hintAutoStatus" class="hintAutoStatus" hidden>Automatically enabled for budgets of €200M or more.</p><div id="hintPreview" class="hintThresholds" role="status" aria-live="polite" aria-label="Hint unlock prices"><div><span>Hint 2</span><b id="hint2Price">—</b></div><div><span>Hint 3</span><b id="hint3Price">—</b></div></div></div>${toggle('mystery','Mystery cards','Around 20% of lots have no clues until signed.')}
 ${toggle('wildcard','Wildcard positions','One out-of-position signing per manager. Unsuitable positions reduce effective XI ratings.')}
 ${select('timer','Bidding timer',{0:'Off',15:'15 seconds',30:'30 seconds',45:'45 seconds',60:'60 seconds'})}
 ${toggle('market','Free agent market','Spend leftover cash on one same-position upgrade. Each manager has 30 seconds to sign or pass.')}
 ${toggle('power','Power cards','One private ability per manager: full scouting + 3%, 5% budget boost, or cashback up to 7%.')}
 ${toggle('randomFormation','Random formation','Draw a shared formation when the host starts.')}
 </div><div class="fieldTitle budgetTitle"><label>Player pool</label><span>Optional filters</span></div>
 <div class="ruleList">${select('era','Era mode',{all:'All eras',classic:'Classic era',modern:'Modern era'})}
 ${toggle('legends','Legends mode','Only players in the legend tier.')}
 ${select('league','League mode',leagueNames)}</div>
 <p class="fieldHint">League mode includes players who have played in that league. Filters may limit formations or room sizes.</p></div></details>
 <p id="poolStatus" class="poolStatus" role="status"></p><p id="flowStatus" class="flowStatus" role="status">${esc(message)}</p>
 <button id="createSubmit" class="yellow flowSubmit" type="submit">Create lobby <span>→</span></button></form></div>`,'setup')
 $('#backHome').onclick=()=>modeScreen()
 document.querySelectorAll('[data-budget]').forEach(b=>b.onclick=()=>{$('#setupBudget').value=b.dataset.budget;checkPool()})
 const readRules=()=>normalizeOptions({
  mode:document.querySelector('input[name="auctionMode"]:checked')?.value||o.mode,
  ...Object.fromEntries(['mystery','wildcard','market','legends','randomFormation','power'].map(k=>[k,!!$('#rule-'+k)?.checked])),
  scaledHints:manualScaledHints,
  passLimit:$('#passLimit')?.value?.trim()?Number($('#passLimit').value):(o.passLimit??3),
  timer:Number($('#rule-timer')?.value||0),era:$('#rule-era')?.value,league:$('#rule-league')?.value
 })
 let manualScaledHints=o.scaledHints
 $('#rule-scaledHints').onchange=e=>{if(!e.target.disabled)manualScaledHints=e.target.checked}
 const checkPool=()=>{
  const rules=readRules();$('#passLimit').disabled=rules.mode==='reverse'
  const rawBudget=Number($('#setupBudget').value),b=Number.isInteger(rawBudget)&&rawBudget>=MIN_BUDGET&&rawBudget<=MAX_BUDGET?rawBudget:budget
  const forced=b>=AUTO_HINT_BUDGET,box=$('#rule-scaledHints')
  box.disabled=forced;$('#hintAutoStatus').hidden=!forced
  box.checked=forced||manualScaledHints
  rules.scaledHints=scaledHintsEnabled(b,{scaledHints:box.checked})
  const [lo,hi]=hintPrices(b,rules)
  $('#hint2Price').textContent=(rules.mode==='reverse'?'≤ €'+hi:'€'+lo)+'M'
  $('#hint3Price').textContent=(rules.mode==='reverse'?'≤ €'+lo:'€'+hi)+'M'
  const active=settingsSummary(rules).length-1-Number(rules.passLimit===3)
  $('#advancedCount').textContent=active?active+' active':'Default'
  if(typeof eligibleFormations!=='function')return true
  const n=Number(document.querySelector('input[name="players"]:checked')?.value??count)
  const f=eligibleFormations(n,readRules())
  $('#poolStatus').textContent=f.length?f.length+' formations available for '+n+' managers.':'Not enough players for a full XI. Remove a filter or choose fewer managers.'
  $('#createSubmit').disabled=!f.length
  return !!f.length
 }
 $('#createRoom').onchange=checkPool;$('#setupBudget').oninput=checkPool;checkPool()
 $('#createRoom').onsubmit=async e=>{
  e.preventDefault();if(flowBusy)return
  const n=Number(document.querySelector('input[name="players"]:checked')?.value??count),b=Number($('#setupBudget').value)
  if(!checkPool())return
  const selected=readRules()
  if(!$('#passLimit').disabled&&$('#passLimit').value&&!['0','1','2','3'].includes($('#passLimit').value)){setFlowStatus('Choose between 0 and 3 forced-buy passes per manager.');return}
  if(!roomSettings(n,b)){setFlowStatus('Choose 2–4 managers and a valid budget.');return}
  flowBusy=true;$('#createSubmit').disabled=true;$('#backHome').disabled=true;setFlowStatus('Opening your private lobby…')
  try{await transportHost(n,b,selected)}catch(err){hostScreen(n,b,err.message,selected)}finally{flowBusy=false;if(screen==='setup'){$('#createSubmit').disabled=false;$('#backHome').disabled=false}}
 }
}
function joinScreen(prefill='',message=''){
 showEntry(`<div class="flowShell joinShell"><button id="backHome" class="backAction">← Back to home</button><div class="flowHeading"><h1>Join a room</h1><p>Use the four-character room code shared by your host.</p></div>
 <form id="joinRoom" class="setupPanel"><label class="fieldTitle" for="roomInput">Room code</label><input id="roomInput" required class="roomInput" maxlength="${prefill.length===7?7:4}" autocomplete="off" autocapitalize="characters" value="${esc(prefill)}" placeholder="AB23"><p id="flowStatus" class="flowStatus" role="status">${esc(message)}</p><button id="joinSubmit" class="yellow flowSubmit">Join game <span>→</span></button><button id="watchSubmit" type="button" class="backAction watchAction">Watch as spectator →</button></form></div>`,'join')
 $('#backHome').onclick=()=>{transportCancel();homeScreen()}
 const connect=async watch=>{
  if(flowBusy)return
  const v=$('#roomInput').value.trim().toUpperCase()
  if(!/^(?:[A-HJ-NP-Z2-9]{4}|[A-HJ-NP-Z2-9]{7})$/.test(v)){setFlowStatus('Check the four characters on the invitation.');return}
  flowBusy=true;$('#joinSubmit').disabled=true;setFlowStatus('Connecting to '+v+'…')
  try{await transportJoin(v,watch)}catch(err){joinScreen(v,err.message)}finally{flowBusy=false;if(screen==='join')$('#joinSubmit').disabled=false}
 }
 $('#joinRoom').onsubmit=e=>{e.preventDefault();return connect(false)};$('#watchSubmit').onclick=()=>connect(true)
}
function setFlowStatus(msg){
 const el=$('#flowStatus');if(el)el.textContent=msg
}
function lobbySnapshot(){return JSON.stringify([state?.rev,state?.lobby?.seq,role,code,online,connected,taken,spectatorCount])}
function lobbySeatOnline(i){return typeof partyPushReady==='function'?online&&!!connected[i]:i===0?online:!!connected[i]}
function lobbyConnected(){return !!state&&online&&state.teams.every((_,i)=>lobbySeatOnline(i))}
function lobbyReady(){return lobbyConnected()&&state.lobby?.ready.every(Boolean)}
function lobbyChatMarkup(){
 const l=state.lobby||{messages:[]},me=mySeat()
 return `<section class="lobbyPanel chatPanel"><div class="panelTitle"><h2>Lobby chat</h2><span class="statusPill">${l.messages.length} messages</span></div><div id="chatLog" class="chatLog" role="log" aria-label="Lobby messages" aria-live="polite">${l.messages.length?l.messages.map(m=>`<div class="chatMessage ${m.seat===me?'mine':''} t${m.seat}"><div class="chatSender">${crest(m.seat)}<strong>${esc(m.name)}</strong>${m.seat===me?' <small>you</small>':''}</div><p class="${m.reaction?'chatEmoji':''}">${esc(m.text)}</p></div>`).join(''):'<p class="chatEmpty">Say hello while everyone gets ready.</p>'}</div><div class="chatReactions" aria-label="Quick reactions">${['⚽','🔥','👏','😂','👀','💪'].map(e=>`<button type="button" data-chat-reaction="${e}" aria-label="Send ${e} reaction" ${online&&!isSpectator()?'':'disabled'}>${e}</button>`).join('')}</div><form id="chatForm" class="chatForm"><input id="chatInput" autocomplete="off" maxlength="180" aria-label="Lobby message" placeholder="Message your friends…" ${online&&!isSpectator()?'':'disabled'}><button class="yellow" type="submit" ${online&&!isSpectator()?'':'disabled'}>Send ↑</button></form></section>`
}
function renderLobby(force=false){
 if(!state||state.phase!=='lobby')return
 const stamp=lobbySnapshot()
 if(!force&&screen==='lobby'&&lastLobby===stamp)return
 const oldInput=screen==='lobby'?$('#chatInput'):null,oldLog=screen==='lobby'?$('#chatLog'):null,draft=oldInput?.value||'',focused=oldInput&&document.activeElement===oldInput,atBottom=!oldLog||oldLog.scrollHeight-oldLog.scrollTop-oldLog.clientHeight<32,scroll=oldLog?.scrollTop||0,selection=[oldInput?.selectionStart,oldInput?.selectionEnd]
 lastLobby=stamp;const host=isHost(),ready=lobbyReady(),allConnected=lobbyConnected(),n=state.teams.length,joined=state.teams.filter((_,i)=>lobbySeatOnline(i)).length,me=mySeat(),flags=state.lobby?.ready||[],mineReady=!!flags[me],readyCount=flags.filter((v,i)=>v&&lobbySeatOnline(i)).length,startLabel=ready?'Start':!online?'Connecting…':!allConnected?'Waiting for players':'Waiting for ready-up'
 const journey=state.gameMode==='career-journey',quiz=journey||state.gameMode==='higher-lower',shape=state.formation||'4-3-3',enabled=state.availableFormations||availableFormations(n),randomShape=state.settings?.randomFormation
 showEntry(`<div class="lobbyWrap"><div class="lobbyHeading"><div><div class="eyebrow"><span class="${online?'':'offline'}"></span>${online?'Private lobby':'Connecting…'}</div><h1>Waiting lobby</h1><p>${quiz?(host?'Invite your friends, then start the quiz.':'You’re in. The host will start the quiz.'):(host?'Invite your friends. Choose a formation once everyone is here.':'You’re in. The host will choose the formation and start.')}</p></div></div>
 ${lobbyShootout()}
 <div class="lobbyStats"><div><small>Managers</small><strong>${joined}<span> / ${n}</span></strong></div>${quiz?`<div><small>Game mode</small><strong class="lobbyGameName">${journey?'Career Journey':'Higher or Lower'}</strong></div><div><small>Rounds</small><strong>10</strong></div>`:`<div><small>Budget per manager</small><strong>€${state.budget}<span>M</span></strong></div><div><small>Round formation</small><strong>${randomShape?'Random':shape}</strong></div>`}</div><div class="settingsChips">${quiz?(journey?'<span>Progressive clues</span><span>First correct answer wins</span>':'<span>20s per round</span><span>1 point per correct answer</span>'):settingsSummary(state.settings).map(t=>'<span>'+esc(t)+'</span>').join('')}</div>
 <div class="lobbyGrid"><section class="lobbyPanel"><div class="panelTitle"><h2>Managers</h2><span class="statusPill ${ready?'ready':''}">${ready?'Everyone ready':readyCount+' / '+n+' ready'}</span></div>
 <div class="seatList">${state.teams.map((t,i)=>{
  const mine=i===me,on=lobbySeatOnline(i),held=!!taken[i]||typeof partyPushReady==='function'&&i===0
  const status=on?((i===(state.hostSeat||0)?'Host · ':'')+(flags[i]?'Ready':'Not ready')):held?'Reconnecting':'Waiting for player'
  return `<div class="lobbySeat t${i} ${on?'present':'empty'} ${on&&flags[i]?'seatReady':''}"><div class="seatAvatar">${on?crest(i):icon('users')}</div><div class="seatInfo"><strong>${on||held?esc(t.name):'Open seat'}${mine?' <small> (you)</small>':''}</strong><span><i></i>${status}</span></div>${mine?'<button class="plain seatEdit" data-act="name" data-i="'+i+'" aria-label="Edit team name">'+icon('edit')+'</button>':host&&held&&i>0?'<button class="plain seatEdit" data-release="'+i+'">Remove</button>':''}</div>`
 }).join('')}</div><button ${isSpectator()?'hidden':''} id="readyToggle" class="readyToggle ${mineReady?'isReady':'yellow'}" aria-pressed="${mineReady}" ${online&&!isSpectator()?'':'disabled'}>${mineReady?'✓ Ready · click to unready':'✓ I’m ready'}</button><div class="inviteBlock"><label>Room code</label><div class="lobbyCode"><strong>${esc(code)}</strong><button class="plain" id="copyLobbyCode" aria-label="Copy room code">${icon('copy')}</button></div><button id="copyLobbyLink" class="entryChoice compact" ${location.protocol==='file:'?'hidden':''}><span>${icon('invite')} Copy invite link</span><span>→</span></button>${host&&!online&&typeof transportRetry==='function'?'<button id="retryLobby" class="plain">Retry connection</button>':''}<small>Extra friends can enter the code and select Watch as spectator.</small><small id="lobbyConnection">${typeof lobbyConnectionHint==='function'?esc(lobbyConnectionHint()):'Share the code or link with your friends.'}</small></div>
 </section>${quiz?`<section class="lobbyPanel formationPanel"><div class="panelTitle"><h2>How to play</h2><span class="statusPill">10 rounds</span></div><p>${journey?'Clubs reveal one at a time in career order. Type a player’s name or common surname. The first correct answer earns one point; no point if time expires. Seven long careers, then three short ones.':'Compare the mystery statistic against the visible one. Everyone chooses Higher or Lower privately; answers reveal when everyone locks in or the timer expires.'}</p><p class="fieldHint">${!journey&&state.quizSuddenDeath?'Sudden death enabled: after 10 rounds, tied leaders answer fresh questions until one wins, or share victory after eight extra rounds.':'Most correct answers wins. Equal scores share first place.'}</p>${host?`<button id="startRound" class="yellow flowSubmit" ${ready?'':'disabled'}>${ready?'Start game':startLabel} →</button>`:'<div class="waitingHost"><i></i> Waiting for the host to start</div>'}</section>`:`<section class="lobbyPanel formationPanel"><div class="panelTitle"><h2>Formation</h2><span class="statusPill">${host?'Host selects':'Host’s choice'}</span></div><p class="formationHelp">${host?(allConnected?'Choose the same formation for every manager. Changing it resets readiness.':'Formation selection unlocks when every manager is connected.'):'All managers build an XI in the selected formation.'}</p>
 <div class="formationGrid">${Object.keys(formations).map(f=>{
  let allowed=enabled.includes(f),selected=!randomShape&&f===shape
  return `<button class="shapeCard ${selected?'selected':''}" data-formation="${f}" ${host&&allConnected&&allowed&&!randomShape?'':'disabled'} aria-pressed="${selected}" title="${allowed?labels[f]:'Not enough eligible players for this formation'}">${fieldDiagram(f,true)}<span><strong>${f}</strong><small>${allowed?labels[f]:'Unavailable'}</small></span>${selected?'<i>✓</i>':''}</button>`
 }).join('')}</div>
 <p class="fieldHint">${randomShape?'A formation will be randomly drawn from the available options at kickoff.':'Wide midfield positions use the winger pool. The formation stays fixed throughout the auction.'}</p>
 ${host?`<button id="startRound" class="yellow flowSubmit" ${ready?'':'disabled'}>${ready?'Start auction':startLabel} <span>→</span></button>`:'<div class="waitingHost"><i></i> Waiting for the host to start</div>'}
 </section>`} ${lobbyChatMarkup()}</div></div>`,'lobby')
 $('#copyLobbyCode').onclick=()=>copy(code)
 $('#copyLobbyLink').onclick=()=>copy(typeof inviteURL==='function'?inviteURL(code):location.origin+location.pathname+'?room='+code)
 document.querySelectorAll('[data-formation]').forEach(b=>b.onclick=()=>send('formation',undefined,b.dataset.formation))
 document.querySelectorAll('[data-release]').forEach(b=>b.onclick=()=>transportDrop(Number(b.dataset.release)))
 const readyBtn=$('#readyToggle');if(readyBtn&&!isSpectator())readyBtn.onclick=()=>send('lobbyReady',undefined,String(state.lobby?.epoch),mineReady?0:1)
 const input=$('#chatInput'),log=$('#chatLog'),form=$('#chatForm')
 if(input){input.value=draft;if(focused){input.focus?.();if(selection[0]!=null)input.setSelectionRange?.(...selection)}}
 if(log)log.scrollTop=atBottom?log.scrollHeight:scroll
 if(form)form.onsubmit=async e=>{e.preventDefault();const value=input.value.trim();if(!value)return;input.value='';const ok=await send('lobbyChat',undefined,value,state.lobby.epoch);if(ok===false&&$('#chatInput')&&!$('#chatInput').value)$('#chatInput').value=value}
 document.querySelectorAll('[data-chat-reaction]').forEach(b=>b.onclick=()=>send('lobbyReact',undefined,b.dataset.chatReaction,state.lobby.epoch))
 bindLobbyShootout()
 if(host)$('#startRound').onclick=()=>send('start')
 if(host&&!online&&typeof transportRetry==='function'&&$('#retryLobby'))$('#retryLobby').onclick=()=>transportRetry()
}
