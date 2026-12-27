// Loaded only in the PartyServer edition. HTTP commands keep the existing UI
// request/response semantics (never automatically replay a bid). Authenticated
// WebSockets push personalized state immediately, with polling as a fallback.
let pushSocket=null,pushTimer=null,pushReady=false,pushFailures=0,pushGeneration=0
function partyPath(room){return '/parties/auction-room/'+encodeURIComponent(room)}
function partyPushReady(){return pushReady}
function partyStop(){
 pushGeneration++;clearTimeout(pushTimer);pushTimer=null;pushReady=false;pushFailures=0
 const previous=pushSocket;pushSocket=null
 if(previous){try{previous.close(1000,'Leaving room')}catch{}}
}
function partySubscribe(room){
 partyStop()
 const generation=pushGeneration,epoch=session
 function connect(){
  if(generation!==pushGeneration||epoch!==session||room!==code)return
  let ws
  try{
   const url=new URL(partyPath(room),location.origin)
   url.protocol=url.protocol==='https:'?'wss:':'ws:'
   ws=new WebSocket(url)
  }catch{return retry()}
  pushSocket=ws
  function current(){return generation===pushGeneration&&epoch===session&&ws===pushSocket}
  ws.onopen=()=>{if(current())ws.send(JSON.stringify({type:'subscribe',key}))}
  ws.onmessage=event=>{
   if(!current())return
   let msg
   try{msg=JSON.parse(event.data)}catch{return}
   if(msg.type!=='state')return
   if(msg.released){
    if(role===-2){try{ws.close()}catch{};return}
    notice(msg.error);leave();return
   }
   if(msg.error||msg.code!==room)return
   pushReady=true;pushFailures=0
   accept(msg)
  }
  ws.onclose=()=>{
   if(!current())return
   pushSocket=null;pushReady=false
   // Poll immediately at the fallback cadence while WebSocket reconnects.
   poll();retry()
  }
  ws.onerror=()=>{if(current())try{ws.close()}catch{}}
 }
 function retry(){
  if(generation!==pushGeneration||epoch!==session)return
  clearTimeout(pushTimer)
  pushTimer=setTimeout(connect,Math.min(10000,500*2**Math.min(pushFailures++,5)))
 }
 connect()
}
