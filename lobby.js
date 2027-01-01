const entry=$('#entry')
let screen='home',sharedScreen=false,lastLobby='',flowError='',flowBusy=false
const labels={'2-1-1':'Five-a-side','4-3-3':'Balanced','4-4-2':'Two strikers','4-2-4':'Attack-minded','4-5-1':'Midfield control','3-5-2':'Three at the back','5-3-2':'Defensive'}
// Original Blind XI reaction illustrations. Each has a text equivalent for accessibility.
const roomEmojis={
 var:['VAR says no','<rect x="5" y="7" width="38" height="29" rx="6" fill="#9fd5ef"/><rect x="9" y="11" width="30" height="21" rx="3" fill="#1d3c51"/><path d="M19 37l-4 6h18l-4-6" fill="#9fd5ef"/><path d="M15 18l7 2m11-2l-7 2" stroke="#ecfafc" stroke-width="2.7"/><path d="M19 27h10" stroke="#ecfafc" stroke-width="2.5"/><path d="M38 6l5-4m-1 11l5-1" stroke="#ffcf7b" stroke-width="2.5"/>'],
 bus:['Park the bus','<rect x="5" y="11" width="38" height="27" rx="7" fill="#8acbbb"/><path d="M9 23V15h11v8Zm15 0v-8h11l4 8Z" fill="#263b48"/><path d="M13 26l4 2 4-2m8 0l4 2 4-2" stroke="#182b29" stroke-width="2.6"/><path d="M9 33h30" stroke="#e8fff3" stroke-width="2"/><circle cx="14" cy="38" r="5" fill="#172027"/><circle cx="34" cy="38" r="5" fill="#172027"/><circle cx="14" cy="38" r="2" fill="#d8e7e4"/><circle cx="34" cy="38" r="2" fill="#d8e7e4"/><path d="M3 8h7l-7 7h7" stroke="#d3f7d9" stroke-width="2.4" fill="none"/>'],
 bargain:['Absolute bargain','<rect x="6" y="14" width="35" height="25" rx="6" fill="#e7ae66"/><path d="M10 15l9-10 16 8" fill="#86d6a0"/><path d="M21 8l10 5" stroke="#e5ffdc" stroke-width="2"/><rect x="29" y="21" width="15" height="9" rx="3" fill="#b8794a"/><circle cx="34" cy="25.5" r="1.8" fill="#ffe9ad"/><path d="M12 22h7m3 0h7" stroke="#382923" stroke-width="4"/><path d="M16 29q5 8 12 0" fill="#fff5df" stroke="#382923" stroke-width="1.5"/><path d="M39 3v8m-4-4h8" stroke="#f8e988" stroke-width="2.5"/>'],
 bottle:['Bottled it','<path d="M17 5h14v6l-3 3v6c7 4 9 8 9 16v5c0 3-3 4-13 4s-13-1-13-4v-5c0-8 2-12 9-16v-6l-3-3Z" fill="#95c7ed"/><path d="M13 27h22v11H13z" fill="#e7efff"/><path d="M16 8h16" stroke="#476482" stroke-width="4"/><path d="M16 29l6 3m10-3l-6 3" stroke="#283b57" stroke-width="2.6"/><path d="M20 37q4-5 8 0" stroke="#283b57" stroke-width="2.2" fill="none"/><path d="M10 28l-5 7m33-7l5 7" stroke="#70cafa" stroke-width="3"/>'],
 topbins:['Top bins','<path d="M9 11h33v25H9Z" fill="#46604d" stroke="#e0ecba" stroke-width="2.5"/><path d="M17 12v23m8-23v23m8-23v23M10 20h32M10 28h32" stroke="#b4cba0" stroke-width="1"/><path d="M3 39l16-13M7 44l14-13M2 31l13-8" stroke="#ffbb59" stroke-width="2.8"/><circle cx="30" cy="16" r="12" fill="#f9f7e9" stroke="#1c2a25" stroke-width="1.6"/><path d="M30 9l6 4-2 6h-7l-2-6Zm-9 10 5 5-3 2m14-18 4 6-5 1" fill="#263c37"/><path d="M43 4v8m-4-4h8" stroke="#fbe978" stroke-width="2.5"/>'],
 redcard:['Off you go','<path d="M18 28l-9 8 7 8 13-11" fill="#f2bf8f"/><rect x="14" y="5" width="24" height="32" rx="4" transform="rotate(9 26 21)" fill="#f27778" stroke="#ffaf9f" stroke-width="1.8"/><path d="M19 15l6 2m7-3l-5 3" stroke="#5d2730" stroke-width="2.7"/><path d="M22 27l5-3 5 3" fill="none" stroke="#5d2730" stroke-width="2.7"/><path d="M8 5l-4 6m38 18l4 3M39 1l3 5" stroke="#ffd88a" stroke-width="2.5"/>']
}
function chatSequence(s){return s?.chat?.seq??s?.lobby?.seq??0}
function chatSticker(key){const item=roomEmojis[key];return item?'<svg class="chatSticker" viewBox="0 0 48 48" role="img" aria-label="'+esc(item[0])+'" stroke-linecap="round" stroke-linejoin="round">'+item[1]+'</svg>':esc(key)}
let chatRoom=null,chatScreen='',chatOpen=false,chatReadSeq=0,chatRenderedSeq=-1,chatPending=false,chatBound=false,chatGeneration=0,chatCanSend=null
function showChatPanel(open,focus=false){
 chatOpen=!!open
 const panel=$('#roomChatPanel'),toggle=$('#roomChatToggle')
 if(!panel||!toggle)return
 panel.hidden=!chatOpen;toggle.setAttribute?.('aria-expanded',String(chatOpen))
 document.body?.setAttribute?.('data-chat-dock',chatOpen?(screen==='lobby'?'lobby':'game'):'closed')
 if(chatOpen){chatReadSeq=chatSequence(state);const log=$('#chatLog');if(log)log.scrollTop=log.scrollHeight;if(focus&&!isSpectator())$('#chatInput')?.focus?.()}
 else if(focus)toggle.focus?.()
 updateChatBadge()
}
function updateChatBadge(){
 const badge=$('#roomChatUnread');if(!badge)return
 const count=Math.max(0,chatSequence(state)-chatReadSeq)
 badge.hidden=chatOpen||!count;badge.textContent=count>99?'99+':String(count)
 $('#roomChatToggle')?.setAttribute?.('aria-label',count&&!chatOpen?'Room chat, '+count+' unread messages':'Room chat')
}
function chatMessageMarkup(m){
 const mine=m.seat===mySeat(),label=m.reaction&&roomEmojis[m.text]?.[0]
 return '<div class="chatMessage '+(mine?'mine':'')+' t'+Number(m.seat)+'"><div class="chatSender">'+crest(m.seat)+'<strong>'+esc(m.name)+'</strong>'+(mine?' <small>you</small>':'')+'</div><p class="'+(m.reaction?'chatEmoji':'')+'">'+(m.reaction?chatSticker(m.text):esc(m.text))+(label?'<span>'+esc(label)+'</span>':'')+'</p></div>'
}
function chatControls(){
 const can=!!online&&!isSpectator()&&!chatPending
 if(chatCanSend===can)return
 chatCanSend=can
 const input=$('#chatInput'),sendButton=$('#chatSend');if(input)input.disabled=!online||isSpectator();if(sendButton)sendButton.disabled=!can
 document.querySelectorAll('[data-chat-reaction]').forEach(b=>b.disabled=!can)
}
async function postRoomChat(type,value){
 const chat=state?.chat||state?.lobby
 if(!chat||!online||isSpectator()||chatPending||!value)return false
 const generation=chatGeneration
 chatPending=true;chatControls()
 try{
  const ok=await (typeof sendChatCommand==='function'?sendChatCommand(type,value,chat.epoch):send(type,undefined,value,chat.epoch))
  if(generation!==chatGeneration)return false
  const note=$('#chatNote');if(note)note.textContent=ok?'':'Could not send. Try again shortly.'
  return ok!==false
 }finally{if(generation===chatGeneration){chatPending=false;chatControls()}}
}
function syncRoomChat(){
 const panel=$('#roomChatPanel'),toggle=$('#roomChatToggle'),log=$('#chatLog'),input=$('#chatInput'),form=$('#chatForm'),tray=$('#chatReactions')
 if(!panel||!toggle||!log||!input||!form||!tray)return
 const chat=state?.chat||state?.lobby,active=!!chat&&!!code&&roomIsOnline()&&['lobby','auction','quiz','journey','results','simulation'].includes(screen)
 toggle.hidden=!active
 if(!active){
  panel.hidden=true;document.body?.setAttribute?.('data-chat-dock','closed')
  if(chatRoom!==null){chatGeneration++;chatRoom=null;chatPending=false;chatCanSend=null;chatRenderedSeq=-1;input.value='';log.innerHTML=''}
  return
 }
 if(!chatBound){
  chatBound=true
  tray.innerHTML=Object.entries(roomEmojis).map(([key,item])=>'<button type="button" data-chat-reaction="'+key+'" aria-label="'+esc(item[0])+'" title="'+esc(item[0])+'">'+chatSticker(key)+'</button>').join('')
  tray.querySelectorAll?.('[data-chat-reaction]').forEach(b=>b.onclick=()=>postRoomChat('roomReact',b.dataset.chatReaction))
  toggle.onclick=()=>showChatPanel(!chatOpen,chatOpen?true:false)
  const close=$('#roomChatClose');if(close)close.onclick=()=>showChatPanel(false,true)
  form.onsubmit=async e=>{e.preventDefault();const value=input.value.trim(),g=chatGeneration;if(!value||chatPending)return;input.value='';const ok=await postRoomChat('roomChat',value);if(!ok&&g===chatGeneration&&!input.value)input.value=value;if(g===chatGeneration&&chatOpen&&!isSpectator())input.focus?.()}
  panel.addEventListener?.('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();showChatPanel(false,true)}})
 }
 const newRoom=chatRoom!==code
 if(newRoom){chatGeneration++;chatRoom=code;chatRenderedSeq=-1;chatReadSeq=chat.seq;chatPending=false;chatCanSend=null;input.value='';const note=$('#chatNote');if(note)note.textContent=''}
 if(newRoom||chatScreen!==screen){
  const previous=chatScreen;chatScreen=screen
  if(newRoom||screen==='lobby'||previous==='lobby'){
   const wide=typeof matchMedia==='function'&&matchMedia('(min-width: 1200px)').matches
   chatOpen=screen==='lobby'&&wide
  }
  showChatPanel(chatOpen)
 }
 const status=$('#roomChatStatus');if(status)status.textContent=!online?'Reconnecting…':isSpectator()?'Watching · read only':'Room '+code+' · '+state.teams.length+' managers'
 if(chatRenderedSeq!==chat.seq){
  const atBottom=chatRenderedSeq<0||log.scrollHeight-log.scrollTop-log.clientHeight<40,oldScroll=log.scrollTop
  log.innerHTML=chat.messages.length?chat.messages.map(chatMessageMarkup).join(''):'<p class="chatEmpty">No messages yet. Say hello!</p>'
  if(atBottom)log.scrollTop=log.scrollHeight;else log.scrollTop=oldScroll
  chatRenderedSeq=chat.seq
 }
 if(chatOpen)chatReadSeq=chat.seq
 updateChatBadge();chatControls()
}

function showEntry(html,name,theme){
 if(typeof auctionDockCleanup==='function'){auctionDockCleanup();auctionDockCleanup=null}
 if(screen==='home')disposeWarmup()
 if(screen==='lobby'&&name!=='lobby')disposeLobbyDuel()
 if(screen==='auction'&&name!=='auction')disposeTheatre()
 const mode=theme||(['quiz','journey','lobby','results','simulation'].includes(name)?state?.gameMode||'auction':'home');document.body?.setAttribute?.('data-game-theme',mode)
 const changed=screen!==name;screen=name;if(changed&&['setup','lobby','results','simulation'].includes(name))window.scrollTo?.(0,0);entry.hidden=false;$('#auction').hidden=true;$('#invite').hidden=true
 entry.innerHTML=html;syncHeader()
}
function fieldDiagram(formation,mini=false){
 const rows=formations[formation]
 return '<div class="shapePitch '+(mini?'mini':'')+'" aria-hidden="true"><div class="pitchMark"></div>'+rows.map((row,r)=>row.map((pos,c)=>'<span class="shapeDot" style="left:'+((c+1)*100/(row.length+1))+'%;top:'+([14,39,66,89][r])+'%">'+(mini?'':(['4-4-2','4-5-1','3-5-2'].includes(formation)&&r===1?({LW:'LM',RW:'RM'}[pos]||pos):pos))+'</span>').join('')).join('')+'</div>'
}
// Solo rounds run entirely on this device; they never create a room or save over a multiplayer session.
const rotationKey='blindxi-revealed-v1'
function storedRotation(){
 try{return cleanRecent(localStorage.getItem(rotationKey)||'')}catch{return []}
}
function rememberRevealed(s){
 const ids=(s.log||[]).map(p=>playerHistoryId(p.name))
 if(s.journey?.answer)ids.push(playerHistoryId(s.journey.answer))
 if(!ids.length)return
 try{const prior=storedRotation(),next=mergeRecent(prior,ids).join('.');if(next!==prior.join('.'))localStorage.setItem(rotationKey,next)}catch{}
}
function roomRotation(options={}){return {...options,recentPlayers:storedRotation().join('.')}}
let soloGame=null
function soloView(g){return g.gameMode==='higher-lower'?quizRoomView(g):journeyRoomView(g,-1)}
function soloClock(g,now=Date.now()){return g.gameMode==='higher-lower'?quizClock(g,now):journeyClock(g,now)}
function startSolo(mode){
 transportCancel();sharedScreen=false;role=-1;code=undefined;online=true;connected=[true];taken=[false]
 soloGame=createSoloQuiz(mode,Date.now(),roomRotation());state=null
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
function journeySetup(count=2,message='',timer=0){quizSetup(count,message,true,false,timer)}
function quizSetup(count=2,message='',journey=false,suddenDeath=false,journeyTimer=0){
 showEntry(`<div class="flowShell compactQuizSetup"><button class="backAction" id="backHome">← Choose another game</button><div class="flowHeading"><h1>${journey?'Career Journey':'Higher or Lower'}</h1><p>${journey?'Ten rounds. Name the player as their club history unfolds.':'Ten rounds. Guess the higher or lower football statistic in 20 seconds. Every correct answer earns a point.'}</p></div><form class="setupPanel" id="createQuiz"><div class="fieldTitle"><label>Number of players</label><span>Including you</span></div><div class="countOptions quizCountOptions">${[2,3,4].map(n=>`<label class="countOption"><input type="radio" name="players" value="${n}" ${n===count?'checked':''}><span><strong>${n===1?'Solo':n}</strong>${n===1?'':' players'}<small>${n===1?'Play on your own':(n-1)+' to invite'}</small></span></label>`).join('')}</div><p class="fieldHint">${journey?'Seven longer careers, then three harder short careers. First correct guess earns a point. Permanent senior clubs through December 2024.':'Compare stats from all five major leagues, international football, transfers, discipline and club history.'}</p>${journey?`<div class="quizHostRules"><label class="ruleSelect" for="journeyTimer"><span>Time per round</span><select id="journeyTimer">${JOURNEY_TIMER_CHOICES.map(n=>`<option value="${n}" ${n===journeyTimer?'selected':''}>${n?n+' seconds':'Classic (adaptive)'}</option>`).join('')}</select></label><p class="fieldHint">Clubs reveal progressively within the chosen time. The last clue gets extra time.</p></div>`:`<div class="quizHostRules"><label class="ruleToggle" id="suddenDeathRule"><span><strong>Sudden death tiebreaker</strong><small>Only tied leaders play extra questions. After eight tied rounds, they share victory.</small></span><input id="quizSuddenDeath" type="checkbox" ${suddenDeath?'checked':''} ${count===1?'disabled':''}></label></div>`}<p id="flowStatus" class="flowStatus" role="status">${esc(message)}</p><button class="yellow flowSubmit" id="quizSubmit">${count===1?'Play solo':'Create lobby'} →</button></form></div>`,'setup',journey?'career-journey':'higher-lower')
 $('#backHome').onclick=()=>modeScreen(false)
 $('#createQuiz').onchange=()=>{const solo=Number(document.querySelector('input[name="players"]:checked')?.value)===1;$('#quizSubmit').textContent=solo?'Play solo →':'Create lobby →';if(!journey){$('#quizSuddenDeath').disabled=solo;$('#suddenDeathRule').classList?.toggle('inactiveRule',solo)}}
 $('#createQuiz').onsubmit=async e=>{e.preventDefault();if(flowBusy)return;const n=Number(document.querySelector('input[name="players"]:checked')?.value??count);if(n===1){startSolo(journey?'career-journey':'higher-lower');return}flowBusy=true;$('#quizSubmit').disabled=true;$('#backHome').disabled=true;setFlowStatus('Opening your private lobby…');const tieEnabled=!journey&&!!$('#quizSuddenDeath')?.checked,timer=journey?normalizeJourneyTimer(Number($('#journeyTimer')?.value)):0;try{await transportHost(n,100,{gameMode:journey?'career-journey':'higher-lower',suddenDeath:tieEnabled,journeyTimer:timer})}catch(err){quizSetup(n,err.message,journey,tieEnabled,timer)}finally{flowBusy=false;if(screen==='setup'){$('#quizSubmit').disabled=false;$('#backHome').disabled=false}}}
}
function hostScreen(count=2,budget=100,message='',options={}){
 const o=normalizeOptions({...options,mode:REVERSE_AUCTION_ENABLED?options?.mode:'classic'})
 const toggle=(id,title,desc)=>`<label class="ruleToggle"><span><strong>${title}</strong><small>${desc}</small></span><input type="checkbox" id="rule-${id}" ${o[id]?'checked':''}></label>`
 const select=(id,title,values)=>`<label class="ruleSelect"><span>${title}</span><select id="rule-${id}">${Object.entries(values).map(([v,t])=>`<option value="${v}" ${String(o[id])===v?'selected':''}>${t}</option>`).join('')}</select></label>`
 const auctionTypeMarkup=REVERSE_AUCTION_ENABLED?`<div class="fieldTitle budgetTitle"><label>Auction type</label></div>
 <div class="modeOptions">${[['classic','Classic auction','Take turns raising bids.'],['reverse','Reverse auction','Price drops; first to claim wins.']].map(([v,t,d])=>`<label class="countOption modeOption"><input type="radio" name="auctionMode" value="${v}" ${o.mode===v?'checked':''}><span><strong>${t}</strong><small>${d}</small></span></label>`).join('')}</div>`:''

 showEntry(`<div class="flowShell hostSetupShell"><div class="setupHeading"><div class="flowHeading"><h1>Host a game</h1><p>Set up your Blind XI auction.</p></div><button id="backHome" class="backAction">← Choose another game</button></div>
 <form id="createRoom" class="setupPanel"><div class="hostSetupGrid"><section class="hostSetupGroup"><div class="fieldTitle"><label>Number of managers</label><span>Including you</span></div><div class="countOptions">
 ${[2,3,4].map(n=>`<label class="countOption"><input type="radio" name="players" value="${n}" ${count===n?'checked':''}><span><strong>${n}</strong> managers<small>${n-1} friend${n===2?'':'s'} to invite</small></span></label>`).join('')}</div>
 <div class="fieldTitle budgetTitle"><label for="setupBudget">Starting budget</label><span>Per manager</span></div>
 <div class="amountField setupAmount"><span>€</span><input id="setupBudget" type="number" inputmode="numeric" required min="30" max="999" step="1" value="${esc(budget)}"><span>M</span></div>
 <div class="budgetPresets">${[50,100,150,200].map(n=>`<button type="button" data-budget="${n}" class="plain">€${n}M</button>`).join('')}</div>
 <p class="fieldHint">Enter any whole amount from €30M to €999M.</p></section><section class="hostSetupGroup"><div class="fieldTitle"><label>Squad size</label></div><div class="draftFormatOptions">${[['xi','Classic XI','11 players'],['quick','Quick Draft','5 players']].map(([v,t,d])=>`<label class="countOption"><input type="radio" name="draftFormat" value="${v}" ${o.format===v?'checked':''}><span><strong>${t}</strong><small>${d}</small></span></label>`).join('')}</div>${auctionTypeMarkup}

 <button type="button" id="openAdvanced" class="advancedRules advancedTrigger" aria-haspopup="dialog"><span><strong>Advanced settings</strong><small>Optional rules and player filters</small></span><span id="advancedCount" class="advancedCount">Default</span><span aria-hidden="true">→</span></button></section></div><dialog id="advancedRules" class="advancedDialog" aria-labelledby="advancedTitle"><div class="advancedDialogHead"><h2 id="advancedTitle">Advanced settings</h2><button type="button" class="plain" id="closeAdvanced" aria-label="Close advanced settings">×</button></div><div class="advancedBody"><div class="advancedRulesColumns"><section><div class="fieldTitle"><label>Optional rules</label><span>Mix and match</span></div>
 <div class="ruleList"><label class="ruleSelect passRule"><span><strong>Forced-buy passes</strong><small>Per manager · skip a player only your team can sign. Normal bidding passes are free.</small></span><select id="passLimit" aria-label="Forced-buy passes per manager" ${o.mode==='reverse'?'disabled':''}>${[0,1,2,3].map(n=>`<option value="${n}" ${n===(o.passLimit??3)?'selected':''}>${n} pass${n===1?'':'es'}</option>`).join('')}</select></label><div class="hintRuleGroup">${toggle('scaledHints','Budget-scaled hints','Unlock clues at 5% and 10% of the starting budget. Automatically enabled from €200M.')}<p id="hintAutoStatus" class="hintAutoStatus" hidden>Automatically enabled for budgets of €200M or more.</p><div id="hintPreview" class="hintThresholds" role="status" aria-live="polite" aria-label="Hint unlock prices"><div><span>Hint 2</span><b id="hint2Price">—</b></div><div><span>Hint 3</span><b id="hint3Price">—</b></div></div></div>${toggle('mystery','Mystery cards','Around 20% of lots have no clues until signed.')}
 ${toggle('wildcard','Wildcard positions','One out-of-position signing per manager. Unsuitable positions reduce effective XI ratings.')}
 ${select('timer','Bidding timer',{0:'Off',15:'15 seconds',30:'30 seconds',45:'45 seconds',60:'60 seconds'})}
 ${toggle('market','Free agent market','Spend leftover cash on one same-position upgrade. Each manager has 30 seconds to sign or pass.')}
 ${toggle('power','Power cards','One private ability per manager: full scouting + 3%, 5% budget boost, or cashback up to 7%.')}
 ${toggle('randomFormation','Random formation','Draw a shared formation when the host starts.')}
 </div></section><section><div class="fieldTitle budgetTitle"><label>Player pool</label><span>Optional filters</span></div>
 <div class="ruleList">${select('era','Era mode',{all:'All eras',classic:'Classic era',modern:'Modern era'})}
 ${toggle('legends','Legends mode','Only players in the legend tier.')}
 ${select('league','League mode',leagueNames)}</div>
 <p class="fieldHint">League mode includes players who have played in that league. Filters may limit formations or room sizes.</p></section></div></div><div class="advancedDialogFoot"><button type="button" class="yellow" id="doneAdvanced">Done →</button></div></dialog>
 <div class="hostSetupFooter"><div><p id="poolStatus" class="poolStatus" role="status"></p><p id="flowStatus" class="flowStatus" role="status">${esc(message)}</p></div>
 <button id="createSubmit" class="yellow flowSubmit" type="submit">Create lobby <span>→</span></button></div></form></div>`,'setup')
 $('#backHome').onclick=()=>modeScreen()
 const advanced=$('#advancedRules')
 $('#openAdvanced').onclick=()=>advanced.showModal()
 $('#closeAdvanced').onclick=$('#doneAdvanced').onclick=()=>advanced.close()
 document.querySelectorAll('[data-budget]').forEach(b=>b.onclick=()=>{$('#setupBudget').value=b.dataset.budget;checkPool()})
 const readRules=()=>normalizeOptions({
  format:document.querySelector('input[name="draftFormat"]:checked')?.value||o.format,
  mode:REVERSE_AUCTION_ENABLED?(document.querySelector('input[name="auctionMode"]:checked')?.value||o.mode):'classic',
  ...Object.fromEntries(['mystery','wildcard','market','legends','randomFormation','power'].map(k=>[k,!!$('#rule-'+k)?.checked])),
  scaledHints:manualScaledHints,
  passLimit:$('#passLimit')?.value?.trim()?Number($('#passLimit').value):(o.passLimit??3),
  timer:Number($('#rule-timer')?.value||0),era:$('#rule-era')?.value,league:$('#rule-league')?.value
 })
 let manualScaledHints=o.scaledHints
 $('#rule-scaledHints').onchange=e=>{if(!e.target.disabled)manualScaledHints=e.target.checked}
 const checkPool=()=>{
  const rules=readRules();$('#passLimit').disabled=rules.mode==='reverse'
  const random=$('#rule-randomFormation');if(random){random.disabled=rules.format==='quick';if(random.disabled)random.checked=false}
  $('#poolStatus').textContent=rules.format==='quick'?'Five players per team · 1 GK, 2 CB, 1 CM, 1 ST.':''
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
  $('#poolStatus').textContent=f.length?(rules.format==='quick'?'Five-a-side · '+n*5+' total signings.':f.length+' formations available for '+n+' managers.'):'Not enough eligible players. Remove a filter or choose fewer managers.'
  $('#createSubmit').disabled=!f.length
  return !!f.length
 }
 $('#createRoom').onchange=checkPool;$('#setupBudget').oninput=checkPool;checkPool()
 $('#createRoom').onsubmit=async e=>{
  e.preventDefault();if(flowBusy||advanced.open)return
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
function lobbySnapshot(){return JSON.stringify([state?.rev,role,code,online,connected,taken,spectatorCount])}
function lobbySeatOnline(i){return typeof partyPushReady==='function'?online&&!!connected[i]:i===0?online:!!connected[i]}
function lobbyConnected(){return !!state&&online&&state.teams.every((_,i)=>lobbySeatOnline(i))}
function lobbyReady(){return lobbyConnected()&&state.lobby?.ready.every(Boolean)}
function renderLobby(force=false){
 if(!state||state.phase!=='lobby')return
 const stamp=lobbySnapshot()
 if(!force&&screen==='lobby'&&lastLobby===stamp)return

 lastLobby=stamp;const host=isHost(),ready=lobbyReady(),allConnected=lobbyConnected(),n=state.teams.length,joined=state.teams.filter((_,i)=>lobbySeatOnline(i)).length,me=mySeat(),flags=state.lobby?.ready||[],mineReady=!!flags[me],readyCount=flags.filter((v,i)=>v&&lobbySeatOnline(i)).length,startLabel=ready?'Start':!online?'Connecting…':!allConnected?'Waiting for players':'Waiting for ready-up'
 const journey=state.gameMode==='career-journey',quiz=journey||state.gameMode==='higher-lower',shape=state.formation||'4-3-3',enabled=state.availableFormations||availableFormations(n,state.settings),randomShape=state.settings?.randomFormation,quick=state.settings?.format==='quick'
 const duelVisible=lobbyDuelVisible(state.shootout)
 showEntry(`<div class="lobbyWrap ${duelVisible?'lobbyDuelOpen':''}"><div class="lobbyHeading"><div><div class="eyebrow"><span class="${online?'':'offline'}"></span>${online?(isSpectator()?'Spectating':'Private lobby'):'Connecting…'}${spectatorCount?' · '+spectatorCount+' watching':''}</div><h1>Waiting lobby</h1></div><div class="lobbyInviteTop"><div class="lobbyCode"><div><small>Room code</small><strong>${esc(code)}</strong></div><button class="plain" id="copyLobbyCode" aria-label="Copy room code">${icon('copy')}</button></div><button id="copyLobbyLink" class="entryChoice compact" aria-label="Copy invite link" ${location.protocol==='file:'?'hidden':''}><span>${icon('invite')} Copy invite link</span><span>→</span></button></div></div>
 ${lobbyShootout()}
 <div class="lobbyDashboard" ${duelVisible?'hidden':''}>
 <div class="lobbyStats"><div><small>Managers</small><strong>${joined}<span> / ${n}</span></strong></div>${quiz?`<div><small>Game mode</small><strong class="lobbyGameName">${journey?'Career Journey':'Higher or Lower'}</strong></div><div><small>Rounds</small><strong>10</strong></div>`:`<div><small>Budget per manager</small><strong>€${state.budget}<span>M</span></strong></div><div><small>${quick?'Squad size':'Round formation'}</small><strong>${quick?'Quick Draft · 5':randomShape?'Random':shape}</strong></div>`}</div><div class="settingsChips" aria-label="Room rules" tabindex="0">${quiz?(journey?`<span>${state.journeyTimer?state.journeyTimer+'s per round':'Adaptive timer'}</span><span>First correct answer wins</span>`:'<span>20s per round</span><span>1 point per correct answer</span>'):settingsSummary(state.settings).map(t=>'<span>'+esc(t)+'</span>').join('')}</div>
 <div class="lobbyGrid"><section class="lobbyPanel"><div class="panelTitle"><h2>Managers</h2><span class="statusPill ${ready?'ready':''}">${ready?'Everyone ready':readyCount+' / '+n+' ready'}</span></div>
 <div class="seatList">${state.teams.map((t,i)=>{
  const mine=i===me,on=lobbySeatOnline(i),held=!!taken[i]||typeof partyPushReady==='function'&&i===0
  const status=on?((i===(state.hostSeat||0)?'Host · ':'')+(flags[i]?'Ready':'Not ready')):held?'Reconnecting':'Waiting for player'
  return `<div class="lobbySeat t${i} ${on?'present':'empty'} ${on&&flags[i]?'seatReady':''}"><div class="seatAvatar">${on?crest(i):icon('users')}</div><div class="seatInfo"><strong>${on||held?esc(t.name):'Open seat'}${mine?' <small> (you)</small>':''}</strong><span><i></i>${status}</span></div>${mine?'<button class="plain seatEdit" data-act="name" data-i="'+i+'" aria-label="Edit team name">'+icon('edit')+'</button>':host&&held&&i>0?'<button class="plain seatEdit" data-release="'+i+'">Remove</button>':''}</div>`
 }).join('')}</div><div class="lobbySeatNotes" ${online&&typeof partyPushReady==='function'?'hidden':''}>${host&&!online&&typeof transportRetry==='function'?'<button id="retryLobby" class="plain">Retry connection</button>':''}<small id="lobbyConnection">${typeof lobbyConnectionHint==='function'?esc(lobbyConnectionHint()):'Share the code or link with your friends.'}</small></div>
 </section>${quiz?`<section class="lobbyPanel formationPanel"><div class="panelTitle"><h2>How to play</h2><span class="statusPill">10 rounds</span></div><p>${journey?'Clubs reveal one at a time in career order. Type a player’s name or common surname. The first correct answer earns one point; no point if time expires. Seven long careers, then three short ones.':'Compare the mystery statistic against the visible one. Everyone chooses Higher or Lower privately; answers reveal when everyone locks in or the timer expires.'}</p><p class="fieldHint">${!journey&&state.quizSuddenDeath?'Sudden death enabled: after 10 rounds, tied leaders answer fresh questions until one wins, or share victory after eight extra rounds.':'Most correct answers wins. Equal scores share first place.'}</p></section>`:`<section class="lobbyPanel formationPanel"><div class="panelTitle"><h2>${quick?'Five-a-side formation':'Formation'}</h2><span class="statusPill">${quick?'Fixed':host?'Host selects':'Host’s choice'}</span></div><p class="formationHelp">${quick?'Build a squad of five: two centre backs, a midfielder, a striker and a goalkeeper.':host?(allConnected?'One formation for everyone. Changing it resets readiness.':'Unlocks when every manager joins.'):'All managers build an XI in the selected formation.'}</p>
 <div class="formationGrid">${draftFormations(state.settings).map(f=>{
  let allowed=enabled.includes(f),selected=!randomShape&&f===shape
  return `<button class="shapeCard ${selected?'selected':''}" data-formation="${f}" ${host&&allConnected&&allowed&&!randomShape&&!quick?'':'disabled'} aria-pressed="${selected}" title="${allowed?labels[f]:'Not enough eligible players for this formation'}">${fieldDiagram(f,true)}<span><strong>${f}</strong><small>${allowed?labels[f]:'Unavailable'}</small></span>${selected?'<i>✓</i>':''}</button>`
 }).join('')}</div>
 <p class="fieldHint">${quick?'Ten to twenty signings, depending on the room size.':randomShape?'A formation will be randomly drawn from the available options at kickoff.':'Wide midfield uses the winger pool. Formation is fixed for the auction.'}</p>
 
 </section>`}</div><div class="lobbyActions"><div class="lobbyReadyInfo"><strong>${ready?'Everyone ready':readyCount+' / '+n+' ready'}</strong><small>${host?'Start when everyone is ready.':'Waiting for the host to start.'}</small></div><button ${isSpectator()?'hidden':''} id="readyToggle" class="readyToggle ${mineReady?'isReady':'yellow'}" aria-pressed="${mineReady}" ${online&&!isSpectator()?'':'disabled'}>${mineReady?'✓ Ready · unready':'✓ I’m ready'}</button>${host?`<button id="startRound" class="yellow flowSubmit" ${ready?'':'disabled'}>${ready?(quiz?'Start game':quick?'Start Quick Draft':'Start auction'):startLabel} <span>→</span></button>`:''}</div></div></div>`,'lobby')
 $('#copyLobbyCode').onclick=()=>copy(code)
 $('#copyLobbyLink').onclick=()=>copy(typeof inviteURL==='function'?inviteURL(code):location.origin+location.pathname+'?room='+code)
 document.querySelectorAll('[data-formation]').forEach(b=>b.onclick=()=>send('formation',undefined,b.dataset.formation))
 document.querySelectorAll('[data-release]').forEach(b=>b.onclick=()=>transportDrop(Number(b.dataset.release)))
 const readyBtn=$('#readyToggle');if(readyBtn&&!isSpectator())readyBtn.onclick=()=>send('lobbyReady',undefined,String(state.lobby?.epoch),mineReady?0:1)
 bindLobbyShootout()
 if(host)$('#startRound').onclick=()=>send('start')
 if(host&&!online&&typeof transportRetry==='function'&&$('#retryLobby'))$('#retryLobby').onclick=()=>transportRetry()
}
