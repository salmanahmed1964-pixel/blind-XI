// Transport-independent room state machine for the authoritative PartyServer.
// The auction/quiz rules remain in game.js and party.js. Never send this record
// to a client: keys, undisclosed players, questions and power cards are private.
const ROOM_CODE=/^[A-HJ-NP-Z2-9]{4}$/
const SEAT_KEY=/^[A-HJ-NP-Z2-9]{26}$/
const ROOM_TTL=7*24*60*60*1000
const PRESENCE_TTL=32000
const ROOM_ACTIONS=new Set(('host join watch sync leave drop bid name undo sell next skip reset hint pass mode budget configure formation start claim offer acceptTrade rejectTrade cancelTrade finishMarket steal marketSign marketPass power simulate kit pause resume transferHost restartVote lobbyReady lobbyChat lobbyReact roomChat roomReact react shootInvite shootAccept shootCancel shootPick shootNext quizGuess quizNext journeyGuess journeyNext').split(' '))
const PRESENT_ACTIONS=new Set(['host','join','watch','sync'])
// Previously cached clients serialized a missing manager index (NaN) as null.
// Normalize only room-wide progression actions, never manager-specific bids,
// passes, claims or ownership-sensitive commands.
const LEGACY_NULL_SEAT_ACTIONS=new Set(['next','skip','sell','quizNext','journeyNext','shootNext'])
function normalizeRoomMessage(m){
 if(m&&m.seat===null&&LEGACY_NULL_SEAT_ACTIONS.has(m.type)){
  const {seat,...rest}=m;return rest
 }
 return m
}

function validRoomMessage(m,code){
 return m&&typeof m==='object'&&!Array.isArray(m)&&ROOM_CODE.test(code)&&m.code===code&&typeof m.key==='string'&&SEAT_KEY.test(m.key)&&ROOM_ACTIONS.has(m.type)
  &&(m.seat===undefined||Number.isSafeInteger(m.seat))
  &&(m.rev===undefined||Number.isSafeInteger(m.rev))
  &&(m.name===undefined||typeof m.name==='string'&&m.name.length<=500)
  &&(m.amount===undefined||Number.isSafeInteger(m.amount)||typeof m.amount==='string'&&m.amount.length<=100)
  &&(m.options===undefined||m.options!==null&&typeof m.options==='object'&&!Array.isArray(m.options))
}
function roomRole(r,key){
 if(!r||!key)return null
 if(r.host===key)return -1
 const i=r.keys.indexOf(key)
 if(i>0)return i
 return r.watchers.some(w=>w.key===key)?-2:null
}
function roomConnected(r,now){
 return r.seen.map((t,i)=>(i===0||!!r.keys[i])&&t>0&&now-t<PRESENCE_TTL)
}
function roomSnapshot(r,key,now=Date.now()){
 const role=roomRole(r,key)
 if(role===null)return {error:'Your seat was released. Join again to take a seat.',released:true}
 return {code:r.code,role,state:view(r.g,role,now),connected:roomConnected(r,now),taken:r.keys.map(Boolean),spectators:r.watchers.length,version:r.version}
}
function tickRoom(r,now,liveKeys=new Set()){
 if(!r||now-r.updated>=ROOM_TTL)return {record:null,dirty:!!r,clock:false}
 let dirty=false
 for(let i=0;i<r.seen.length;i++){
  const key=i===0?r.host:r.keys[i]
  if(key&&liveKeys.has(key)){
   if(!r.seen[i]||now-r.seen[i]>=10000){r.seen[i]=now;dirty=true}
  }else if(r.seen[i]&&now-r.seen[i]>=PRESENCE_TTL){
   r.seen[i]=0;clearLobbyReady(r.g,i);dirty=true
  }
 }
 for(const w of r.watchers)if(liveKeys.has(w.key)&&now-w.seen>=10000){w.seen=now;dirty=true}
 const watchers=r.watchers.filter(w=>now-w.seen<PRESENCE_TTL)
 if(watchers.length!==r.watchers.length){r.watchers=watchers;dirty=true}
 const clock=advanceClock(r.g,now)
 return {record:r,dirty:dirty||clock,clock}
}
function roomWake(r,now){
 if(!r)return null
 const g=r.g,dates=[r.updated+ROOM_TTL,...r.seen.filter(Boolean).map(t=>t+PRESENCE_TTL),...r.watchers.map(w=>w.seen+PRESENCE_TTL)]
 if(g.phase==='quiz'&&g.quiz?.phase==='guess')dates.push(g.quiz.deadline)
 if(g.phase==='journey'&&g.journey?.phase==='guess')dates.push(g.journey.deadline)
 if(g.phase==='market'&&g.marketVersion===2)dates.push(g.marketDeadline||now)
 if(g.phase==='auction'&&!g.sold&&g.pausedAt==null){
  if(g.deadline)dates.push(g.deadline)
  const rev=g.reverse
  if(g.settings?.mode==='reverse'&&rev){
   const limits=hintPrices(g.budget,g.settings)
   const shown=g.revealed||1
   const target=shown<2?limits[1]:shown<3?limits[0]:null
   if(target!==null)dates.push(rev.startedAt+Math.max(0,Math.ceil((rev.opening-target)/rev.step))*rev.interval)
  }
 }
 // Alarms that fire just as a deadline changes shouldn't form a tight loop.
 return Math.max(now+25,Math.min(...dates.filter(Number.isFinite)))
}
function doRoomAction(original,m,now=Date.now(),liveKeys=new Set()){
 let {record:r,dirty,clock}=tickRoom(original,now,liveKeys)
 function finish(answer,changed=dirty,activity=false){
  if(r&&changed){r.version++;if(activity)r.updated=now}
  return {record:r,dirty:changed,response:answer||roomSnapshot(r,m.key,now)}
 }
 if(!r){
  if(m.type!=='host'||m.lobby!==true)return finish({error:'Room not found. Check the four-character code.',released:true})
  if(!hostingModeAllowed(m.options))return finish({error:REVERSE_UNAVAILABLE})
  const g=createLobby(m.players===undefined?2:m.players,m.budget===undefined?100:m.budget,m.options||{})
  if(!g)return finish({error:'Choose valid room settings and enough eligible players.'})
  // A production room is never a browser-controlled two-team auction.
  g.linked=true
  r={code:m.code,g,host:m.key,keys:g.teams.map(()=>null),seen:g.teams.map((_,i)=>i===0?now:0),watchers:[],version:0,updated:now}
  return finish(null,true,true)
 }
 if(m.type==='host'&&r.host!==m.key)return finish({collision:true})
 let role=roomRole(r,m.key)
 if(role===null&&m.type==='watch'){
  if(r.watchers.length>=12)return finish({error:'Spectator seats are full.'})
  r.watchers.push({key:m.key,seen:now});role=-2;dirty=true
 }else if(role===null&&m.type==='join'){
  role=r.keys.findIndex((k,i)=>i>0&&!k)
  if(role<0)return finish({error:'This room is full. Ask the room owner to release a seat.'})
  r.keys[role]=m.key;r.g.linked=true;r.g.revision++;dirty=true
 }
 if(role===null)return finish({error:'Your seat was released. Join again to take a seat.',released:true})
 if(role===-2&&!['sync','watch','join','leave'].includes(m.type))return finish({error:'Spectators can only watch.'})
 const seat=role===-1?0:role
 if(role===-2){
  const w=r.watchers.find(w=>w.key===m.key)
  if(now-w.seen>=10000){w.seen=now;dirty=true}
 }else if(!r.seen[seat]||now-r.seen[seat]>=10000){
  r.seen[seat]=now;dirty=true
 }
 if(clock&&!PRESENT_ACTIONS.has(m.type)&&!['journeyGuess','react','roomChat','roomReact','leave','drop'].includes(m.type))return finish({error:'The timer expired. Check the latest state.'},dirty,true)
 if(m.type==='leave'){
  if(role===-2)r.watchers=r.watchers.filter(w=>w.key!==m.key)
  else if(role>=1){
   clearRoomSeat(r.g,role);cancelShootout(r.g,role);clearLobbyReady(r.g,role)
   r.keys[role]=null;r.seen[role]=0;r.g.revision++
  }else{r.seen[0]=0;clearLobbyReady(r.g,0)}
  return finish({code:r.code,left:true},true,true)
 }
 if(m.type==='drop'){
  if(!roomHost(r.g,role)||m.seat===seat||!Number.isInteger(m.seat)||m.seat<=0||m.seat>=r.keys.length||!r.keys[m.seat])return finish({error:'Choose a guest seat to release.'},dirty,true)
  clearRoomSeat(r.g,m.seat);cancelShootout(r.g,m.seat);clearLobbyReady(r.g,m.seat)
  r.keys[m.seat]=null;r.seen[m.seat]=0;r.g.revision++
  return finish(null,true,true)
 }
 if(!PRESENT_ACTIONS.has(m.type)){
  // The public backend only hosts the manager/lobby variant, never the old
  // auctioneer mode (which intentionally permits one person to control all teams).
  if(['mode','configure'].includes(m.type))return finish({error:'Create a new room to change its game mode or manager count.'},dirty,true)
  const g=structuredClone(r.g),present=roomConnected(r,now)
  // Never trust a caller's role, ready/present flags, clock or other internal fields.
  const error=action(g,role,{type:m.type,seat:m.seat,name:m.name,amount:m.amount,rev:m.rev,ready:present.every(Boolean),present},now)
  if(error)return finish({error},dirty,true)
  g.linked=true;r.g=g
  return finish(null,true,true)
 }
 return finish(null,dirty,true)
}
