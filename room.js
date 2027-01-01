const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
function random(n=4){return Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>alphabet[x%32]).join('')}
function load(k){try{return JSON.parse(localStorage.getItem('blxi4'+k))}catch{}}
function save(k,v){try{localStorage.setItem('blxi4'+k,JSON.stringify(v))}catch{}}
const local=location.protocol==='file:',lan=!!window.localArena,base=window.localArena||location.origin+location.pathname
const client=load('id')||random(26);save('id',client)
function resumeGame(){
 const g=load('threeHints')||load('game')
 if(!g)return fresh(undefined,true)
 if(!('duel' in g)&&!g.log.length&&!g.bids.length)return fresh(g.teams,true)
 if(g.revealed){upgradeAuction(g);return g}
 if(!g.log.length&&!g.bids.length)return fresh(g.teams)
 // Preserve signings and bids from a two-clue game without reusing outdated facts.
 upgradeAuction(g)
 g.revealed=g.sold?3:1
 g.legacy=true
 return g
}
let game=resumeGame(),home=load('home')||random(),peer,wire,seatKeys=game.teams.map((_,i)=>load('keys')?.[i]||null),links=game.teams.map(()=>null),taken=seatKeys.map(Boolean),connectedCode='',peerReady,serverKey=load('serverKey')||random(26)
connected=game.teams.map(()=>false)
if(game.duel)game.linked=seatKeys.some(Boolean)
if(game.phase==='lobby')game.teams.forEach((_,i)=>clearLobbyReady(game,i))
save('serverKey',serverKey);save('home',home)
const urlCode=new URLSearchParams(location.search).get('room')?.toUpperCase()
let roomMessage='',watchers=new Map(),reconnectTimer,joiningRoom='',retryCount=0
function setRoomStatus(msg){roomMessage=msg;if($('#status'))$('#status').textContent=msg;if(screen==='join'||screen==='setup')setFlowStatus(msg);if(screen==='lobby'&&$('#lobbyConnection'))$('#lobbyConnection').textContent=msg}
function lobbyConnectionHint(){return roomMessage||(local?'Share the room code and this HTML file. Keep this tab open.':lan?'Share the link on your local network.':'Share the link. Keep this tab open while hosting.')}
function inviteURL(c){return local?c:base+'?room='+c}
function setURL(c){try{if(!local)history.replaceState(null,'',c?inviteURL(c):location.pathname)}catch{}}
function guestPacket(i){return {state:view(game,i),seat:i,code,connected:connected.slice(),taken:seatKeys.map(Boolean),spectators:watchers.size}}
function broadcastGuests(){links.forEach((w,i)=>{if(w?.open)w.send(guestPacket(i))});watchers.forEach(w=>{if(w?.open)w.send(guestPacket(-2))})}
function syncPresence(){taken=seatKeys.map(Boolean);connected[0]=online;setSpectators(watchers.size);updateSeats();broadcastGuests()}
function notifyGuests(){
 save('threeHints',game);taken=seatKeys.map(Boolean);setSpectators(watchers.size);render(view(game,-1));updateSeats();broadcastGuests()
}
function updateSeats(){
 if(state?.phase==='lobby')renderLobby()
 if(!$('#seats'))return
 $('#seats').innerHTML=state.teams.map((t,i)=>{
  const mine=state.duel&&i===partySeat(role),held=role!==-1||lan?taken[i]:!!seatKeys[i]
  return `<div class="item t${i}"><b>${i+1}</b><div>${esc(t.name)}<small>${mine?'You':connected[i]?'Connected':held?'Waiting for friend to reconnect':'Open seat'}</small></div>${isHost()&&(!state.duel||i>0)&&!mine&&(connected[i]||held)?'<button class="plain" data-drop="'+i+'">'+(connected[i]?'Remove':'Release seat')+'</button>':''}</div>`
 }).join('')
 modal.querySelectorAll('[data-drop]').forEach(b=>b.onclick=()=>transportDrop(+b.dataset.drop))
}
function bindGuest(c){
 let seat=-1,watchKey=null
 c.on('data',m=>{
  if(!m||typeof m!=='object')return
  if(seat===-2){if(m.type==='leave'&&watchers.get(watchKey)===c){watchers.delete(watchKey);syncPresence()}return}
  if(seat<0){
   if(!['join','watch'].includes(m.type)||typeof m.key!=='string'||!/^[A-Z2-9]{26}$/.test(m.key))return
   let i=seatKeys.indexOf(m.key)
   if(m.type==='watch'&&i<0){
    if(!watchers.has(m.key)&&watchers.size>=12){c.send({error:'Spectator seats are full.',removed:true});return}
    seat=-2;watchKey=m.key;watchers.set(m.key,c);syncPresence();return
   }
   if(game.duel&&i===-1)i=seatKeys.findIndex((key,i)=>i>0&&!key)
   if(!game.duel&&i===-1)i=links.findIndex(w=>!w?.open)
   if(i===-1){c.send({error:game.duel?'This room is full.':'Both managers are already in this room.',removed:true});return}
   const newSeat=!seatKeys[i]
   seat=i;seatKeys[i]=m.key;save('keys',seatKeys);links[i]=c;connected[i]=true; taken=seatKeys.map(Boolean)
   // Publish presence and room revisions to every participant after seat assignment.
   if(game.duel&&newSeat){game.linked=true;game.revision++}
   notifyGuests();return
  }
  if(links[seat]!==c)return
  if(m.type==='leave'){releasePeerSeat(seat);return}
  if(m.type==='drop'){if(roomHost(game,seat)&&Number.isInteger(m.seat)&&m.seat!==seat&&m.seat>0&&m.seat<game.teams.length)releasePeerSeat(m.seat);return}
  if(advanceClock(game))notifyGuests()
  const err=action(game,seat,{...m,ready:lobbyConnected(),present:connected.map((v,i)=>i===0?online:v)});if(err)c.send({...guestPacket(seat),error:err});else notifyGuests()
 })
 const closed=()=>{if(seat===-2&&watchers.get(watchKey)===c){watchers.delete(watchKey);syncPresence()}if(seat>=0&&links[seat]===c){links[seat]=null;connected[seat]=false;if(clearLobbyReady(game,seat))notifyGuests();syncPresence()}}
 c.on('close',closed);c.on('error',closed)
}
function loadPeer(){
 if(window.Peer)return Promise.resolve()
 if(!peerReady)peerReady=new Promise((ok,fail)=>{
  const el=document.createElement('script');el.src='https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js'
  el.onload=()=>ok();el.onerror=()=>{peerReady=null;fail(new Error('Could not reach online rooms. Check internet access or play on one screen.'))};document.head.append(el)
 })
 return peerReady
}
let peerEpoch=0,peerFinish,peerFailure
function stopPeer(){
 peerEpoch++;peerFinish?.(false);peerFinish=null;clearTimeout(reconnectTimer);watchers.clear()
 let old=peer;peer=null;wire=null;online=false;connectedCode='';connected=game.teams.map(()=>false);links=game.teams.map(()=>null);old?.destroy()
}
function retryGuest(target,watch){
 if(joiningRoom!==target)return
 clearTimeout(reconnectTimer);online=false;syncHeader();renderLobby(true);setRoomStatus('Reconnecting to '+target+'…')
 reconnectTimer=setTimeout(()=>{if(joiningRoom===target)startPeer(target,watch,true)},Math.min(10000,1000*2**Math.min(retryCount++,4)))
}
async function startPeer(target,watch=false,auto=false,creating=false){
 if(!target&&online&&connectedCode===code){setRoomStatus('Room open · Keep this tab open.');return true}
 stopPeer();peerFailure=null;if(target){joiningRoom=target;if(!auto)retryCount=0}if(!target&&game.phase==='lobby'){game.teams.forEach((_,i)=>clearLobbyReady(game,i));save('threeHints',game);render(view(game,-1))}const epoch=peerEpoch
 try{
  await loadPeer();if(epoch!==peerEpoch)return false
  const host=!target
  let p=host?new Peer('blindxi6-'+code,{debug:0}):new Peer({debug:0});peer=p
  return await new Promise(resolve=>{
   let timer
   const finish=ok=>{clearTimeout(timer);if(peerFinish===finish)peerFinish=null;resolve(ok)}
   peerFinish=finish
   timer=setTimeout(()=>{if(p===peer&&!online){setRoomStatus('Connection timed out. Check the code and internet access.');finish(false);if(target&&auto)retryGuest(target,watch)}},14000)
   p.on('error',e=>{
    if(p!==peer)return
    let msg=e.type==='peer-unavailable'?'Room not found. Check the code and whether the host is online.':'Room connection failed. Please retry.'
    peerFailure=e.type
    if(e.type==='unavailable-id')msg='Room already open in another tab. Close that tab first.'
    setRoomStatus(msg);if(!modal.open&&!auto&&!creating)notice(msg);finish(false);if(target&&auto&&!online)retryGuest(target,watch)
   })
   p.on('disconnected',()=>{if(p===peer&&!p.destroyed){online=false;if(host){clearLobbyReady(game,0);notifyGuests();syncPresence()}else{syncHeader();renderLobby(true)}setRoomStatus('Reconnecting…');try{p.reconnect()}catch{}}})
   if(host)p.on('connection',bindGuest)
   p.on('open',()=>{
    if(p!==peer)return
    if(host){online=true;connectedCode=code;rememberResume(code,false);syncPresence();setRoomStatus('Room open · Keep this tab open.');finish(true);return}
    const c=p.connect('blindxi6-'+target,{reliable:true});wire=c
    c.on('open',()=>c.send({type:watch?'watch':'join',key:client}))
    c.on('data',d=>{
     if(c!==wire)return
     if(d.removed){finish(false);joiningRoom='';clearTimeout(reconnectTimer);forgetResume();stopPeer();joinScreen(target,d.error);return}
     if(d.state){
      if(!online)modal.close();online=true;code=d.code;role=d.seat
      connected=d.connected||d.state.teams.map((_,i)=>i===0||i===role);taken=d.taken||connected.slice()
      setSpectators(d.spectators||0);rememberResume(code,role===-2);retryCount=0;render(d.state);setURL(code);finish(true)
     }
     if(d.error)notice(d.error)
    })
    c.on('close',()=>{if(wire===c){online=false;finish(false);if(loadResume()?.room===target)retryGuest(target,watch);else setRoomStatus('The host closed this room.')}})
    c.on('error',()=>{setRoomStatus('Could not connect. Try another network.');finish(false);if(auto||loadResume()?.room===target)retryGuest(target,watch)})
   })
  })
 }catch(e){if(epoch===peerEpoch){setRoomStatus(e.message);if(target&&auto)retryGuest(target,watch)}return false}
}
function resumeHostRoom(){code=home;role=-1;sharedScreen=false;if(lan)connectLan().catch(e=>joinScreen(home,e.message));else{render(view(game,-1));startPeer()}}
function transportRetry(){if(!lan&&role===-1&&state?.phase==='lobby'){roomMessage='Reconnecting…';startPeer()}}
let polling,pending=false
async function api(m){
 const res=await fetch('/api',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({code,key:serverKey,...m}),cache:'no-store'})
 const d=await res.json();if(d.error)throw Error(d.error);return d
}
function accept(d){
 if(d.code!==code)return
 connected=d.connected;taken=d.taken||d.connected;setSpectators(d.spectators||0)
 if(!online||d.role!==role||!state||d.state.rev>state.rev||d.state.rev===state.rev&&((d.state.reactionSeq||0)>(state.reactionSeq||0)||chatSequence(d.state)>chatSequence(state))){role=d.role;online=true;render(d.state)}
 updateSeats()
}
async function connectLan(target,settings,watch=false){
 try{
 let d=await api({type:target?(watch?'watch':'join'):'host',code:target||home,...settings})
 for(let retry=0;!target&&settings&&d.collision&&retry<5;retry++){home=random();code=home;save('home',home);d=await api({type:'host',code:home,...settings})}
 if(!d.state)throw Error(d.collision?'Room code in use. Create another room.':'Room unavailable. Please try again.')
 clearInterval(polling);online=false;code=d.code;state=null;accept(d);modal.close();rememberResume(code,role===-2);setURL(code)
 polling=setInterval(async()=>{
  if(pending)return
  try{accept(await api({type:'sync'}))}catch(e){if(online){online=false;syncHeader();renderLobby(true);notice('Room disconnected. Reconnecting…')}}
 },850)
 }catch(e){throw e}
}
function invite(){
 let url=local?code:base+'?room='+code
 const people=state.duel?(state.teams.length===2?'your friend':'your '+(state.teams.length-1)+' friends'):'both friends'
 popup(state.duel&&state.teams.length===2?'Invite friend':'Invite friends',`<p>${local?'Send '+people+' this same HTML file. Ask them to open it in a browser, choose Join room and enter this code. Keep this tab open.':lan?'Share this link with '+people+' on the same Wi-Fi. Keep the game server running.':'Send this link to '+people+'. Keep this tab open while you play.'}</p>
 <button class="code" id="copyCode">${code} ${icon('copy')}</button>${local?'':'<input aria-label="Invite link" readonly value="'+esc(url)+'"><button class="yellow" id="copyLink">Copy invite link</button>'}
 <p id="status" class="status">${lan?'Room open':'Connecting to online rooms…'}</p><div id="seats"></div>`)
 $('#copyCode').onclick=()=>{copy(code);setRoomStatus('Room code copied')}
 if(!local)$('#copyLink').onclick=()=>{copy(url);setRoomStatus('Invite link copied')}
 updateSeats();if(!lan)startPeer()
}
function joinBox(target='',message=''){
 popup('Join room',`<p>Enter the four-character code your friend shared.</p><form id="joinform"><input placeholder="Room code" autocomplete="off" required maxlength="${target.length===7?7:4}" aria-label="Room code" style="text-transform:uppercase" value="${esc(target)}"><button class="yellow">Join room</button></form><p id="status" class="status">${esc(message)}</p>`)
 $('#joinform').onsubmit=e=>{e.preventDefault();const v=$('#joinform input').value.trim().toUpperCase()
 if(!/^(?:[A-HJ-NP-Z2-9]{4}|[A-HJ-NP-Z2-9]{7})$/.test(v))return setRoomStatus('Enter the four characters from the host.')
 if(v===home)return setRoomStatus('That is your own room code.')
 setRoomStatus('Joining '+v+'…');if(lan)connectLan(v).catch(err=>setRoomStatus(err.message));else startPeer(v)}
}
function transportCancel(){soloGame=null;joiningRoom='';clearInterval(polling);stopPeer();setSpectators(0)}
function leave(){
 if(role!==-1){if(lan)api({type:'leave'}).catch(()=>{});else if(wire?.open)wire.send({type:'leave'})}
 forgetResume();transportCancel();role=-1;code=undefined;setURL(null);modal.close();homeScreen()
}
function localPlay(){
 transportCancel();sharedScreen=true;role=-1;code=home
 if(game.lobbyEnabled)game=fresh(undefined,true,100,'4-3-3',false,roomRotation(),game.hintPlan,false,game)
 seatKeys=game.teams.map(()=>null);links=seatKeys.slice();taken=seatKeys.map(Boolean);connected=taken.slice();game.linked=false
 render(view(game,-1))
}
async function transportHost(n,b,options={}){
 if(!hostingModeAllowed(options))throw Error(REVERSE_UNAVAILABLE)
 options=roomRotation(options)
 transportCancel();roomMessage='';sharedScreen=false;role=-1;home=random();code=home
 save('home',home);game=createLobby(n,b,options,game?.hintPlan);if(!game)throw Error('Not enough eligible players. Change your filters or room size.')
 seatKeys=game.teams.map(()=>null);links=seatKeys.slice();taken=seatKeys.map(Boolean);connected=taken.slice()
 save('keys',seatKeys);save('threeHints',game)
 if(lan)await connectLan(undefined,{players:n,budget:b,lobby:true,options})
 else{
  for(let retry=0;retry<6;retry++){
   render(view(game,-1))
   if(await startPeer(undefined,false,false,true)){setURL(code);return}
   if(peerFailure!=='unavailable-id')throw Error(roomMessage||'Could not open the room.')
   home=random();code=home;save('home',home)
  }
  throw Error('Could not find an unused room code. Please retry.')
 }
}
async function transportJoin(v,watch=false){
 if(v===home)throw Error('That is your own room code. Share it with a friend or host a new room.')
 sharedScreen=false;role=-1
 if(lan)await connectLan(v,{},watch);else if(!await startPeer(v,watch))throw Error(roomMessage||'Could not connect to the room.')
}
async function transportDrop(i){
 if(!isHost()||i<0||state.duel&&i===0||role>=0&&i===role)return
 if(lan){try{accept(await api({type:'drop',seat:i}))}catch(e){notice(e.message)}return}
 if(role!==-1){if(wire?.open)wire.send({type:'drop',seat:i});return}
 releasePeerSeat(i)
}
function releasePeerSeat(i){
 if(i<0||game.duel&&i===0||!seatKeys[i])return
 clearRoomSeat(game,i)
 if(links[i]?.open)links[i].send({error:'The host released your seat.',removed:true})
 cancelShootout(game,i);clearLobbyReady(game,i);seatKeys[i]=null;save('keys',seatKeys);links[i]=null;connected[i]=false
 game.linked=seatKeys.some(Boolean);game.revision++;notifyGuests()
}
async function send(type,seat,name,amount){
 if(soloGame)return sendSolo(type,seat,name,amount)
 if(!state||role===-2)return false
 if(role>=0&&!online){notice('Reconnecting… please wait before acting.');return false}
 let m={type,rev:state.rev,...(seat!==undefined?{seat}:{}),...(name!==undefined?{name}:{}),...(amount!==undefined?{amount}:{})}
 if(['mode','configure'].includes(type)&&(lan?taken:seatKeys).some(Boolean)){notice('Release guest seats in the invite panel before changing the room.');return false}
 if(lan&&!sharedScreen){if(pending)return false;pending=true;try{accept(await api(m));return true}catch(e){notice(e.message);return false}finally{pending=false}}
 if(role===-1){
  if(advanceClock(game))notifyGuests()
  const err=action(game,-1,{...m,ready:lobbyConnected(),present:connected.map((v,i)=>i===0?online:v)});if(err){notice(err);return false}
  if(['mode','configure'].includes(type)){seatKeys=game.teams.map(()=>null);links=seatKeys.slice();connected=seatKeys.map(Boolean);save('keys',seatKeys)}
  notifyGuests();return true
 }
 else if(wire?.open&&online)wire.send(m);else notice('Reconnecting… please wait before acting.')
}
if(typeof setInterval==='function')setInterval(()=>{if(!soloGame&&role===-1&&state&&(sharedScreen||!lan&&online)&&advanceClock(game))notifyGuests()},250)
document.querySelectorAll('nav,.top').forEach(el=>el.innerHTML=el.innerHTML.replace(/~(\w+)~/g,(_,k)=>icon(k)))
if(urlCode&&/^(?:[A-HJ-NP-Z2-9]{4}|[A-HJ-NP-Z2-9]{7})$/.test(urlCode)){
 if(urlCode===home&&game.lobbyEnabled){
  code=home;role=-1;sharedScreen=false
  if(lan)connectLan().catch(e=>joinScreen(urlCode,e.message));else{render(view(game,-1));startPeer()}
 }else if(loadResume()?.room===urlCode){joinScreen(urlCode,'Rejoining your room…');const saved=loadResume();if(lan)connectLan(urlCode,{},saved.watch).catch(e=>joinScreen(urlCode,e.message));else startPeer(urlCode,saved.watch,true)}else joinScreen(urlCode)
}else homeScreen()
