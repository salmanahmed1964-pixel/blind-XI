const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
function random(n){return Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>alphabet[x%32]).join('')}
function keep(name,v){try{localStorage.setItem('blindxi-live-'+name,v)}catch{}return v}
function stored(name,n){let v;try{v=localStorage.getItem('blindxi-live-'+name)}catch{}return v&&v.length===n?v:keep(name,random(n))}
const key=stored('seat',26)
let home=(()=>{let v;try{v=localStorage.getItem('blindxi-live-home')}catch{}return /^(?:[A-HJ-NP-Z2-9]{4}|[A-HJ-NP-Z2-9]{7})$/.test(v||'')?v:keep('home',random(4))})(),taken=[false,false],clock,busy=false,session=0,loading=false,roomVersion=-1
const target=new URLSearchParams(location.search).get('room')?.toUpperCase()
const link=c=>location.origin+location.pathname+'?room='+c
document.querySelectorAll('nav,.top').forEach(el=>el.innerHTML=el.innerHTML.replace(/~(\w+)~/g,(_,k)=>icon(k)))

async function request(room,params,limit=15000){
 const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),limit)
 try{
  const res=await fetch(typeof partyPath==='function'?partyPath(room):'/auction/room',{method:'POST',headers:{'content-type':'application/json','accept':'application/json'},cache:'no-store',body:JSON.stringify({...params,code:room,key}),signal:ctrl.signal})
  if(!res.headers.get('content-type')?.includes('application/json')){
   throw new TypeError('The room server is unavailable (HTTP '+res.status+'). Please retry in a moment.')
  }
  const data=await res.json()
  if(data.error)throw Object.assign(Error(data.error),{released:data.released})
  return data
 }finally{clearTimeout(timeout)}
}
// Opening a seat again with the same key is safe. Never replay a bid or sale.
async function openSeat(room,type,settings={}){
 try{return await request(room,{type,...settings},12000)}
 catch(e){
  if(e.name!=='AbortError'&&e.name!=='TypeError')throw e
  const msg=$('#status')||$('.loading')
  if(msg)msg.textContent='Reconnecting to the auction…'
  return request(room,{type,...settings},30000)
 }
}
function accept(d){
 if(d.code!==code||d.state&&state&&d.state.rev<state.rev||Number.isSafeInteger(d.version)&&d.version<roomVersion)return
 if(Number.isSafeInteger(d.version))roomVersion=d.version
 const wasOffline=!online
 online=true;role=d.role;connected=d.connected;taken=d.taken||d.connected.map(()=>false);setSpectators(d.spectators||0)
 if(d.state&&(!state||state.rev!==d.state.rev||(state.reactionSeq||0)!==(d.state.reactionSeq||0)||chatSequence(state)!==chatSequence(d.state)||wasOffline))render(d.state)
 if(state?.phase==='lobby')renderLobby();if($('#seats'))updateSeats()
}
function poll(){
 clearTimeout(clock)
 const epoch=session
 clock=setTimeout(async()=>{
  if(epoch!==session)return
  if(!busy&&!loading&&!document.hidden){
   try{
    const d=await request(code,{type:'sync',rev:online?state.rev:-1,reactionSeq:state?.reactionSeq||0,lobbySeq:chatSequence(state)})
    if(epoch===session)accept(d)
   }catch(e){
    if(epoch!==session)return
    if(e.released&&role===-2){try{accept(await request(code,{type:'watch'}))}catch{};if(epoch===session)poll();return}
    if(e.released){notice(e.message);leave();return}
    if(online)notice('Connection interrupted. Reconnecting…')
    online=false;syncHeader();renderLobby(true)
   }
  }
  if(epoch===session)poll()
 },document.hidden?5000:typeof partyPushReady==='function'&&partyPushReady()?15000:role===-1&&!taken.some(Boolean)?2000:1000)
}
async function enter(room,owner=false,settings={},interactive=false){
 if(loading)return
 loading=true
 const epoch=session
 const msg=$('#status')
 if(msg)msg.textContent='Opening room…'
 try{
  let d=await openSeat(room,owner?'host':settings.watch?'watch':'join',settings)
  for(let retry=0;owner&&d.collision&&retry<5;retry++){room=home=keep('home',random(4));d=await openSeat(room,'host',settings)}
  if(epoch!==session)return
  if(!d.state)throw Error('Room unavailable. Please try again.')
  session++;online=false;state=null;roomVersion=-1;code=d.code
  modal.close();modal.innerHTML=''
  $('#invite').disabled=false;$('.code').disabled=false
  accept(d);rememberResume(room,role===-2)
  try{history.replaceState(null,'',link(room))}catch{}
  if(typeof partySubscribe==='function')partySubscribe(room)
  poll()
 }catch(e){
  if(epoch!==session)return
  const reason=e.name==='AbortError'?'Room timed out. Please try again.':e.message
  if(interactive)throw Error(reason)
  if($('#status')&&modal.open)$('#status').textContent=reason
  else if(!owner)joinBox(room,reason)
  else popup('Room unavailable','<p>'+esc(reason)+'</p><button class="yellow" id="retry">Retry</button>')
  if($('#retry'))$('#retry').onclick=()=>{modal.close();enter(home,true)}
 }finally{loading=false}
}
async function send(type,seat,name,amount){
 if(soloGame)return sendSolo(type,seat,name,amount)
 if(!state||busy||loading||role===-2)return false
 const epoch=session
 busy=true
 try{
  const d=await request(code,{type,seat,name,amount,rev:state.rev})
  if(epoch===session){accept(d);return true}
  return false
 }catch(e){
  if(epoch!==session)return false
  if(e.released){leave();return false}
  notice(e.message)
  try{const d=await request(code,{type:'sync'});if(epoch===session)accept(d)}catch{}
  return false
 }finally{busy=false}
}
async function sendChatCommand(type,value,epoch){
 if(!state||!online||loading||role===-2)return false
 const room=code,generation=session
 try{
  const d=await request(room,{type,name:value,amount:epoch})
  if(generation!==session)return false
  accept(d);return true
 }catch(e){
  if(generation===session)notice(e.message)
  return false
 }
}
function updateSeats(){
 const el=$('#seats')
 if(!el)return
 const list=state.teams.map((t,i)=>{
  const mine=state.duel&&i===partySeat(role)
  const info=mine?'You':connected[i]?'Connected':taken[i]?'Reserved for reconnect':'Open seat'
  return `<div class="item t${i}"><b>${i+1}</b><div>${esc(t.name)}<small>${info}</small></div>${isHost()&&i>0&&!mine&&taken[i]?'<button class="plain" data-drop="'+i+'">Release seat</button>':''}</div>`
 }).join('')
 if(el.innerHTML===list)return
 el.innerHTML=list
 el.querySelectorAll('[data-drop]').forEach(b=>b.onclick=()=>send('drop',Number(b.dataset.drop)))
}
function invite(){
 const url=link(code)
 popup(state.duel&&state.teams.length===2?'Invite friend':'Invite friends',`<p>${state.duel?'Send the same link to '+(state.teams.length-1)+' friend'+(state.teams.length>2?'s':'')+'. You manage the first team; your friends take the remaining seats.':'Send the same link to both managers. You control the auction.'}</p>
 <input readonly aria-label="Invite link" value="${esc(url)}"><button id="copyLink" class="yellow">${icon('copy')}Copy invite link</button>
 <p>Or choose Join room and enter this code.</p>
 <button class="code" id="copyCode">${code} ${icon('copy')}</button><div id="seats"></div>`)
 $('#copyLink').onclick=async()=>{await copy(url);if($('#copyLink'))$('#copyLink').textContent='Link copied'}
 $('#copyCode').onclick=()=>copy(code)
 modal.querySelector('input').onclick=e=>e.target.select()
 updateSeats()
}
function joinBox(room='',msg=''){
 popup('Join room',`<p>Enter your friend’s four-character room code.</p><form id="joinform"><input required aria-label="Room code" autocomplete="off" maxlength="${room.length===7?7:4}" style="text-transform:uppercase" value="${esc(room)}" placeholder="Room code"><button class="yellow">Join room</button></form><p id="status" class="status">${esc(msg)}</p>${state?'':'<button class="plain" id="own">Open my room</button>'}`)
 if($('#own'))$('#own').onclick=()=>enter(home,true)
 $('#joinform').onsubmit=e=>{
  e.preventDefault()
  const v=$('#joinform input').value.trim().toUpperCase()
  if(!/^(?:[A-HJ-NP-Z2-9]{4}|[A-HJ-NP-Z2-9]{7})$/.test(v)){$('#status').textContent='Check the four characters.';return}
  enter(v,v===home)
 }
}
function resumeHostRoom(){enter(home,true,{},true).catch(e=>joinScreen(home,e.message))}
function transportCancel(){soloGame=null;session++;clearTimeout(clock);if(typeof partyStop==='function')partyStop();online=false;state=null;roomVersion=-1}
async function transportHost(n,b,options={}){
 if(!hostingModeAllowed(options))throw Error(REVERSE_UNAVAILABLE)
 options=roomRotation(options)
 home=keep('home',random(4));await enter(home,true,{players:n,budget:b,lobby:true,options},true)
}
async function transportJoin(v,watch=false){await enter(v,v===home,{watch},true)}
function inviteURL(c){return link(c)}
function transportDrop(i){return send('drop',i)}
function leave(){
 if(role!==-1&&code)request(code,{type:'leave'}).catch(()=>{})
 forgetResume();transportCancel();role=-1;code=undefined;modal.close();try{history.replaceState(null,'',location.pathname)}catch{}homeScreen()
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&state&&!soloGame)poll()})
if(target===home)enter(home,true,{},true).catch(e=>joinScreen(home,e.message));else if(target&&/^(?:[A-HJ-NP-Z2-9]{4}|[A-HJ-NP-Z2-9]{7})$/.test(target)){joinScreen(target);if(loadResume()?.room===target)enter(target,false,{watch:loadResume().watch},true).catch(e=>joinScreen(target,e.message))}else homeScreen()
