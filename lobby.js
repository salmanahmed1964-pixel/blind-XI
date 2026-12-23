const entry=$('#entry')
let screen='home',sharedScreen=false,lastLobby='',flowError='',flowBusy=false
const labels={'4-3-3':'Balanced','4-4-2':'Two strikers','4-2-4':'Attack-minded','4-5-1':'Midfield control','3-5-2':'Three at the back','5-3-2':'Defensive'}
function showEntry(html,name){
 screen=name;entry.hidden=false;$('#auction').hidden=true;$('#invite').hidden=true
 entry.innerHTML=html
}
function fieldDiagram(formation,mini=false){
 const rows=formations[formation]
 return '<div class="shapePitch '+(mini?'mini':'')+'" aria-hidden="true"><div class="pitchMark"></div>'+rows.map((row,r)=>row.map((pos,c)=>'<span class="shapeDot" style="left:'+((c+1)*100/(row.length+1))+'%;top:'+([14,39,66,89][r])+'%">'+(mini?'':(['4-4-2','4-5-1','3-5-2'].includes(formation)&&r===1?({LW:'LM',RW:'RM'}[pos]||pos):pos))+'</span>').join('')).join('')+'</div>'
}
function homeScreen(){
 state=null;lastLobby='';flowBusy=false;flowError=''
 showEntry(`<div class="welcome">
 <div class="welcomeCopy"><div class="eyebrow"><span></span> Multiplayer football auction</div><h1>Build your<br>winning <em>XI.</em></h1><p class="intro">Bid on mystery footballers, outsmart your friends and assemble the strongest starting eleven.</p>
 <div class="homeActions"><button id="hostChoice" class="entryChoice primary"><span class="choiceIcon">${icon('invite')}</span><span><strong>Host a game</strong><small>Set up a private room for 2–4 managers</small></span><span class="chevron">→</span></button>
 <button id="joinChoice" class="entryChoice"><span class="choiceIcon">${icon('users')}</span><span><strong>Join a game</strong><small>Enter a room code from your host</small></span><span class="chevron">→</span></button></div>
 ${typeof localPlay==='function'?'<button id="sharedChoice" class="quietAction">Play on one screen →</button>':''}
 </div><div class="welcomeVisual"><div class="visualTop"><span>BLIND XI</span><span>01 — 11</span></div><div class="visualPitch">${fieldDiagram('4-3-3')}</div><div class="visualFoot"><span>11 players.<br>One winning squad.</span><span class="visualShape">4–3–3</span></div></div>
 </div>`,'home')
 $('#hostChoice').onclick=()=>hostScreen()
 $('#joinChoice').onclick=()=>joinScreen()
 if(typeof localPlay==='function')$('#sharedChoice').onclick=()=>localPlay()
}
function hostScreen(count=2,budget=100,message=''){
 showEntry(`<div class="flowShell"><button id="backHome" class="backAction">← Back to home</button><div class="flowHeading"><h1>Host a game</h1><p>Choose how many managers will compete and their starting budget.</p></div>
 <form id="createRoom" class="setupPanel"><div class="fieldTitle"><label>Number of managers</label><span>Including you</span></div><div class="countOptions">
 ${[2,3,4].map(n=>`<label class="countOption"><input type="radio" name="players" value="${n}" ${count===n?'checked':''}><span><strong>${n}</strong> managers<small>${n-1} friend${n===2?'':'s'} to invite</small></span></label>`).join('')}</div>
 <div class="fieldTitle budgetTitle"><label for="setupBudget">Starting budget</label><span>Per manager</span></div>
 <div class="amountField setupAmount"><span>€</span><input id="setupBudget" type="number" inputmode="numeric" required min="11" max="9999" step="1" value="${esc(budget)}"><span>M</span></div>
 <div class="budgetPresets">${[50,100,150,200].map(n=>`<button type="button" data-budget="${n}" class="plain">€${n}M</button>`).join('')}</div>
 <p class="fieldHint">Enter any whole amount from €11M to €9,999M.</p><p id="flowStatus" class="flowStatus" role="status">${esc(message)}</p>
 <button id="createSubmit" class="yellow flowSubmit" type="submit">Create lobby <span>→</span></button></form></div>`,'setup')
 $('#backHome').onclick=()=>homeScreen()
 document.querySelectorAll('[data-budget]').forEach(b=>b.onclick=()=>{$('#setupBudget').value=b.dataset.budget})
 $('#createRoom').onsubmit=async e=>{
  e.preventDefault();if(flowBusy)return
  const n=Number(document.querySelector('input[name="players"]:checked')?.value??count),b=Number($('#setupBudget').value)
  if(!roomSettings(n,b)){setFlowStatus('Choose 2–4 managers and a valid budget.');return}
  flowBusy=true;$('#createSubmit').disabled=true;$('#backHome').disabled=true;setFlowStatus('Opening your private lobby…')
  try{await transportHost(n,b)}catch(err){hostScreen(n,b,err.message)}finally{flowBusy=false;if(screen==='setup'){$('#createSubmit').disabled=false;$('#backHome').disabled=false}}
 }
}
function joinScreen(prefill='',message=''){
 showEntry(`<div class="flowShell joinShell"><button id="backHome" class="backAction">← Back to home</button><div class="flowHeading"><h1>Join a game</h1><p>Use the seven-character room code shared by your host.</p></div>
 <form id="joinRoom" class="setupPanel"><label class="fieldTitle" for="roomInput">Room code</label><input id="roomInput" required class="roomInput" maxlength="7" autocomplete="off" autocapitalize="characters" value="${esc(prefill)}" placeholder="ABC2345"><p id="flowStatus" class="flowStatus" role="status">${esc(message)}</p><button id="joinSubmit" class="yellow flowSubmit">Join lobby <span>→</span></button></form></div>`,'join')
 $('#backHome').onclick=()=>{transportCancel();homeScreen()}
 $('#joinRoom').onsubmit=async e=>{
  e.preventDefault();if(flowBusy)return
  const v=$('#roomInput').value.trim().toUpperCase()
  if(!/^[A-HJ-NP-Z2-9]{7}$/.test(v)){setFlowStatus('Check the seven characters on the invitation.');return}
  flowBusy=true;$('#joinSubmit').disabled=true;setFlowStatus('Connecting to '+v+'…')
  try{await transportJoin(v)}catch(err){joinScreen(v,err.message)}finally{flowBusy=false;if(screen==='join')$('#joinSubmit').disabled=false}
 }
}
function setFlowStatus(msg){
 const el=$('#flowStatus');if(el)el.textContent=msg
}
function lobbySnapshot(){return JSON.stringify([state?.rev,role,code,online,connected,taken])}
function lobbyReady(){return !!state&&online&&state.teams.slice(1).every((_,i)=>connected[i+1])}
function renderLobby(force=false){
 if(!state||state.phase!=='lobby')return
 const stamp=lobbySnapshot()
 if(!force&&screen==='lobby'&&lastLobby===stamp)return
 lastLobby=stamp;const host=role<0,ready=lobbyReady(),n=state.teams.length,joined=1+state.teams.slice(1).filter((_,i)=>connected[i+1]).length
 const shape=state.formation||'4-3-3',enabled=availableFormations(n)
 showEntry(`<div class="lobbyWrap"><div class="lobbyHeading"><div><div class="eyebrow"><span class="${online?'':'offline'}"></span>${online?'Private lobby':'Connecting…'}</div><h1>Waiting lobby</h1><p>${host?'Invite your friends. Choose a formation once everyone is here.':'You’re in. The host will choose the formation and start.'}</p></div><button class="plain leaveLobby" id="leaveLobby">Leave room ${icon('close')}</button></div>
 <div class="lobbyStats"><div><small>Managers</small><strong>${joined}<span> / ${n}</span></strong></div><div><small>Budget per manager</small><strong>€${state.budget}<span>M</span></strong></div><div><small>Round formation</small><strong>${shape}</strong></div></div>
 <div class="lobbyGrid"><section class="lobbyPanel"><div class="panelTitle"><h2>Managers</h2><span class="statusPill ${ready?'ready':''}">${ready?'All connected':joined+' of '+n+' connected'}</span></div>
 <div class="seatList">${state.teams.map((t,i)=>{
  const mine=role<0?i===0:role===i,on=i===0?online:!!connected[i],held=!!taken[i]
  const status=i===0?'Host':on?'Connected':held?'Reconnecting':'Waiting for player'
  return `<div class="lobbySeat t${i} ${on?'present':'empty'}"><div class="seatAvatar">${on?crest(i):icon('users')}</div><div class="seatInfo"><strong>${on||held?esc(t.name):'Open seat'}${mine?' <small> (you)</small>':''}</strong><span><i></i>${status}</span></div>${mine?'<button class="plain seatEdit" data-act="name" data-i="'+i+'" aria-label="Edit team name">'+icon('edit')+'</button>':host&&held?'<button class="plain seatEdit" data-release="'+i+'">Remove</button>':''}</div>`
 }).join('')}</div><div class="inviteBlock"><label>Room code</label><div class="lobbyCode"><strong>${esc(code)}</strong><button class="plain" id="copyLobbyCode" aria-label="Copy room code">${icon('copy')}</button></div><button id="copyLobbyLink" class="entryChoice compact" ${location.protocol==='file:'?'hidden':''}><span>${icon('invite')} Copy invite link</span><span>→</span></button>${host&&!online&&typeof transportRetry==='function'?'<button id="retryLobby" class="plain">Retry connection</button>':''}<small id="lobbyConnection">${typeof lobbyConnectionHint==='function'?esc(lobbyConnectionHint()):'Share the code or link with your friends.'}</small></div>
 </section><section class="lobbyPanel formationPanel"><div class="panelTitle"><h2>Formation</h2><span class="statusPill">${host?'Host selects':'Host’s choice'}</span></div><p class="formationHelp">${host?(ready?'Choose the same formation for every manager.':'Formation selection unlocks when every manager is connected.'):'All managers build an XI in the selected formation.'}</p>
 <div class="formationGrid">${Object.keys(formations).map(f=>{
  let allowed=enabled.includes(f),selected=f===shape
  return `<button class="shapeCard ${selected?'selected':''}" data-formation="${f}" ${host&&ready&&allowed?'':'disabled'} aria-pressed="${selected}" title="${allowed?labels[f]:'Not enough unique centre backs for four managers'}">${fieldDiagram(f,true)}<span><strong>${f}</strong><small>${allowed?labels[f]:'2–3 managers only'}</small></span>${selected?'<i>✓</i>':''}</button>`
 }).join('')}</div>
 <p class="fieldHint">Wide midfield positions use the winger pool. The formation stays fixed throughout the auction.</p>
 ${host?`<button id="startRound" class="yellow flowSubmit" ${ready?'':'disabled'}>${ready?'Start auction':!online?'Connecting…':'Waiting for '+(n-joined)+' manager'+(n-joined===1?'':'s')} <span>→</span></button>`:'<div class="waitingHost"><i></i> Waiting for the host to start</div>'}
 </section></div></div>`,'lobby')
 $('#leaveLobby').onclick=()=>confirmAction('Leave this room?',host?'If you close this room, your friends may disconnect.':'You can rejoin with the same room code.','Leave room',leave)
 $('#copyLobbyCode').onclick=()=>copy(code)
 $('#copyLobbyLink').onclick=()=>copy(typeof inviteURL==='function'?inviteURL(code):location.origin+location.pathname+'?room='+code)
 document.querySelectorAll('[data-formation]').forEach(b=>b.onclick=()=>send('formation',undefined,b.dataset.formation))
 document.querySelectorAll('[data-release]').forEach(b=>b.onclick=()=>transportDrop(Number(b.dataset.release)))
 if(host)$('#startRound').onclick=()=>send('start')
 if(host&&!online&&typeof transportRetry==='function'&&$('#retryLobby'))$('#retryLobby').onclick=()=>transportRetry()
}
