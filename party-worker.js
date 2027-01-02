// Built with the private engine by party-build.mjs.
import {Server,routePartykitRequest} from 'partyserver'

const roomJson=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}})
const roomPath=/^\/parties\/auction-room\/([A-HJ-NP-Z2-9]{4})$/
const MAX_MESSAGE=2048

export class AuctionRoom extends Server {
 static options={hibernate:true}
 // Serialize all read/modify/write operations (HTTP actions, socket lifecycle,
 // alarms). The queue lives only in this isolate; the record lives in DO storage.
 queue=Promise.resolve()
 serial(fn){
  const job=this.queue.then(fn)
  this.queue=job.catch(()=>{})
  return job
 }
 async record(){return (await this.ctx.storage.get('room'))||null}
 liveKeys(exclude){return new Set([...this.getConnections()].filter(c=>c.id!==exclude&&c.state?.key).map(c=>c.state.key))}
 async persist(r,dirty){
  const alarm=roomWake(r,Date.now())
  await this.ctx.storage.transaction(async storage=>{
   if(dirty){
    if(r)await storage.put('room',r)
    else await storage.delete('room')
   }
   // Persist the state and its next alarm together. On a restart or retry,
   // an unchanged state can also repair a missing alarm.
   const prior=await storage.getAlarm()
   if(alarm===null){if(prior!==null)await storage.deleteAlarm()}
   else if(prior!==alarm)await storage.setAlarm(alarm)
  })
 }
 publish(r){
  for(const conn of this.getConnections()){
   const key=conn.state?.key
   if(!key)continue
   const snapshot=r?roomSnapshot(r,key):{error:'This room expired.',released:true}
   try{
    conn.send(JSON.stringify({type:'state',...snapshot}))
    if(snapshot.released)conn.close(4003,'Seat unavailable')
   }catch{try{conn.close(1011,'Reconnect')}catch{}}
  }
 }
 async onRequest(request){
  if(request.method!=='POST'||!request.headers.get('content-type')?.includes('application/json'))return roomJson({error:'Invalid request.'},400)
  let m
  try{
   const declared=Number(request.headers.get('content-length'))
   if(declared>MAX_MESSAGE)return roomJson({error:'Request too large.'},413)
   const reader=request.body?.getReader()
   if(!reader)return roomJson({error:'Invalid request.'},400)
   let total=0,data=''
   const decoder=new TextDecoder()
   for(;;){
    const {done,value}=await reader.read()
    if(done)break
    total+=value.byteLength
    if(total>MAX_MESSAGE){await reader.cancel();return roomJson({error:'Request too large.'},413)}
    data+=decoder.decode(value,{stream:true})
   }
   m=normalizeRoomMessage(JSON.parse(data+decoder.decode()))
  }catch{return roomJson({error:'Invalid request.'},400)}
  if(!validRoomMessage(m,this.name))return roomJson({error:'Invalid room request.'},400)
  return this.serial(async()=>{
   const outcome=doRoomAction(await this.record(),m,Date.now(),this.liveKeys())
   await this.persist(outcome.record,outcome.dirty)
   if(outcome.dirty)this.publish(outcome.record)
   return roomJson(outcome.response)
  })
 }
 async onConnect(conn){
  // No room state is sent until the browser proves it owns a seat or spectator token.
  if([...this.getConnections()].length>24){conn.close(1013,'Room connection limit');return}
  conn.setState({key:null})
 }
 async onMessage(conn,message){
  if(conn.state?.key||typeof message!=='string'||message.length>MAX_MESSAGE){conn.close(1008,'Invalid subscription');return}
  let m
  try{m=JSON.parse(message)}catch{conn.close(1008,'Invalid subscription');return}
  if(m?.type!=='subscribe'||typeof m.key!=='string'||!SEAT_KEY.test(m.key)){conn.close(1008,'Invalid subscription');return}
  return this.serial(async()=>{
   const r=await this.record()
   if(!r||roomRole(r,m.key)===null){conn.close(4003,'Seat unavailable');return}
   const outcome=doRoomAction(r,{type:'sync',code:this.name,key:m.key},Date.now(),this.liveKeys())
   await this.persist(outcome.record,outcome.dirty)
   if(outcome.response.released||outcome.response.error){conn.close(4003,'Seat unavailable');return}
   conn.setState({key:m.key})
   if(outcome.dirty)this.publish(outcome.record)
   else conn.send(JSON.stringify({type:'state',...outcome.response}))
  })
 }
 async onClose(conn){
  const key=conn.state?.key
  if(!key)return
  return this.serial(async()=>{
   if(this.liveKeys(conn.id).has(key))return
   const r=await this.record(),role=roomRole(r,key)
   if(role===null)return
   if(role===-2){
    // Keep the spectator reservation briefly so reconnects can resume it.
    return
   }
   const seat=role===-1?0:role
   if(!r.seen[seat])return
   r.seen[seat]=0;clearLobbyReady(r.g,seat);r.version++
   await this.persist(r,true);this.publish(r)
  })
 }
 async onAlarm(){
  return this.serial(async()=>{
   const now=Date.now(),outcome=tickRoom(await this.record(),now,this.liveKeys())
   if(outcome.record&&outcome.dirty)outcome.record.version++
   await this.persist(outcome.record,outcome.dirty)
   if(outcome.dirty)this.publish(outcome.record)
  })
 }
}

export default {
 async fetch(request,env){
  const url=new URL(request.url)
  if(url.pathname.startsWith('/parties/')){
   if(!roomPath.test(url.pathname))return roomJson({error:'Check the four-character room code.'},404)
   const upgrade=request.headers.get('upgrade')?.toLowerCase()==='websocket'
   // The app is served from this Worker. Reject cross-origin browser actions
   // and WebSockets; the seat key is still required for every action.
   if(request.headers.get('origin')!==url.origin)return roomJson({error:'Invalid origin.'},403)
   if(!upgrade&&request.method!=='POST')return roomJson({error:'Invalid request.'},405)
   try{return (await routePartykitRequest(request,env,{routingRetry:false}))||roomJson({error:'Room not found.'},404)}
   catch(err){console.error('Room request failed',err?.name);return roomJson({error:'The room did not load. Please retry.'},503)}
  }
  if(request.method!=='GET'&&request.method!=='HEAD')return roomJson({error:'Invalid request.'},405)
  if(url.pathname==='/favicon.ico')return new Response(null,{status:204})
  if(!['/','/index.html','/phaser.min.js','/stadium.jpg','/auctioneer.webp'].includes(url.pathname))return new Response('Not found',{status:404})
  const res=await env.ASSETS.fetch(request)
  const headers=new Headers(res.headers)
  headers.set('Cache-Control',['/phaser.min.js','/stadium.jpg','/auctioneer.webp'].includes(url.pathname)?'public, max-age=86400':'no-cache')
  headers.set('Referrer-Policy','no-referrer')
  headers.set('X-Content-Type-Options','nosniff')
  return new Response(res.body,{status:res.status,headers})
 }
}
