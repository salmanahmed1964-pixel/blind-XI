const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}})
const valid=/^(?:[A-HJ-NP-Z2-9]{4}|[A-HJ-NP-Z2-9]{7})$/
const expired=86400000*7
async function transact(db,m){
 const {code,key,type}=m
 if(typeof code!=='string'||!valid.test(code)||typeof key!=='string'||!/^[A-HJ-NP-Z2-9]{26}$/.test(key))return {error:'Check the room code.'}
 for(let attempt=0;attempt<5;attempt++){
  const now=Date.now()
  const row=await db.prepare('SELECT payload,version FROM rooms WHERE code=?').bind(code).first()
  if(!row){
   if(type!=='host')return {error:'Room not found. Check the four-character code.'}
   if(!hostingModeAllowed(m.options))return {error:REVERSE_UNAVAILABLE}
   let g=fresh(undefined,true)
   if(m.players!==undefined||m.budget!==undefined){
    const error=action(g,-1,{type:'configure',seat:m.players===undefined?2:m.players,amount:m.budget===undefined?100:m.budget,rev:g.revision})
    if(error)return {error}
   }
   if(m.lobby===true){g=createLobby(g.teams.length,g.budget,m.options);if(!g)return {error:'Not enough eligible players for this room.'}}
   const payload={g,host:key,keys:g.teams.map(()=>null),seen:g.teams.map(()=>0)}
   const created=await db.prepare('INSERT OR IGNORE INTO rooms(code,payload,version,updated) VALUES(?,?,0,?)').bind(code,JSON.stringify(payload),now).run()
   if(!created.meta.changes)continue
   return {role:-1,code,state:view(payload.g,-1),connected:g.teams.map(()=>false),taken:g.teams.map(()=>false)}
  }
  const r=JSON.parse(row.payload),g=r.g
  const nowSeen=t=>now-t<32000
  r.watchers=(r.watchers||[]).filter(w=>nowSeen(w.seen))
  let role=key===r.host?-1:r.keys.indexOf(key),dirty=false
  if(role===-1&&r.host!==key&&(type==='watch'||r.watchers.some(w=>w.key===key))){
   let w=r.watchers.find(w=>w.key===key)
   if(!w){if(r.watchers.length>=12)return {error:'Spectator seats are full.'};w={key,seen:now};r.watchers.push(w);dirty=true}
   if(now-w.seen>10000){w.seen=now;dirty=true}
   role=-2
  }
  if(type==='host'&&r.host!==key)return {collision:true}
  if(role===-1&&r.host!==key){
   if(type!=='join')return {error:'Your seat was released. Join again to take a seat.',released:true}
   role=r.keys.findIndex((k,i)=>!k&&(!g.duel||i>0))
   if(role<0)return {error:'This room is full. Ask the room owner to release a seat.'}
   r.keys[role]=key;g.linked=!!g.duel;g.revision++;dirty=true
  }
  if(upgradeAuction(g))dirty=true
  if(advanceClock(g,now)){
   const saved=await db.prepare('UPDATE rooms SET payload=?,version=version+1,updated=? WHERE code=? AND version=?').bind(JSON.stringify(r),now,code,row.version).run()
   if(!saved.meta.changes)continue
   if(type==='journeyGuess'||type==='react')continue
   if(!['host','sync','join','watch'].includes(type))return {error:'The timer expired. Check the latest state.'}
   return {code,role,state:view(g,role),connected:r.seen.map(t=>now-t<32000),taken:r.keys.map(Boolean),spectators:r.watchers.length}
  }
  r.seen.forEach((t,i)=>{if(i>0&&(!r.keys[i]||now-t>=32000)&&clearLobbyReady(g,i))dirty=true})
  if(role===-1&&now-r.seen[0]>10000){r.seen[0]=now;dirty=true}
  if(role>=0&&now-r.seen[role]>10000){r.seen[role]=now;dirty=true}
  if(role===-2&&!['sync','join','watch','leave'].includes(type))return {error:'Spectators can only watch.'}
  if(type==='leave'&&role===-2){r.watchers=r.watchers.filter(w=>w.key!==key);dirty=true}
  else if(type==='leave'&&role>=0){clearRoomSeat(g,role);cancelShootout(g,role);clearLobbyReady(g,role);r.keys[role]=null;r.seen[role]=0;g.linked=r.keys.some(Boolean);g.revision++;dirty=true}
  else if(type==='drop'){
   if(!roomHost(g,role)||(g.duel&&m.seat===partySeat(role))||!Number.isInteger(m.seat)||m.seat<0||m.seat>=r.keys.length||!r.keys[m.seat])return {error:'Choose a guest seat to release.'}
   clearRoomSeat(g,m.seat);cancelShootout(g,m.seat);clearLobbyReady(g,m.seat);r.keys[m.seat]=null;r.seen[m.seat]=0
   if(g.duel)g.linked=r.keys.some(Boolean)
   g.revision++;dirty=true
  }else if(!['host','sync','join','watch'].includes(type)){
   if(['mode','configure'].includes(type)&&r.keys.some(Boolean))return {error:'Release guest seats in the invite panel first.'}
   const error=action(g,role,{...m,ready:r.keys.slice(1).every((k,i)=>k&&now-r.seen[i+1]<32000),present:r.seen.map((t,i)=>(i===0||!!r.keys[i])&&now-t<32000)})
   if(error)return {error}
   if(['mode','configure'].includes(type)){r.keys=g.teams.map(()=>null);r.seen=g.teams.map(()=>0)}
   dirty=true
  }
  if(dirty){
   const saved=await db.prepare('UPDATE rooms SET payload=?,version=version+1,updated=? WHERE code=? AND version=?').bind(JSON.stringify(r),now,code,row.version).run()
   if(!saved.meta.changes)continue
  }
  const unchanged=type==='sync'&&m.rev===g.revision&&(m.reactionSeq||0)===(g.reactionSeq||0)&&(m.lobbySeq||0)===(g.lobbyState?.seq||0)
  return {code,role,state:unchanged?null:view(g,role),connected:r.seen.map(t=>now-t<32000),taken:r.keys.map(Boolean),spectators:r.watchers.length}
 }
 return {error:'Another bid arrived. Try again.'}
}
export default {
 async fetch(req,env,ctx){
  const path=new URL(req.url).pathname
  if(req.method==='GET'||req.method==='HEAD'){
   if(path==='/favicon.ico')return new Response(null,{status:204})
   return new Response(req.method==='GET'?page:null,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer'}})
  }
  if(req.method!=='POST'||!['/api','/auction/room'].includes(path)||!req.headers.get('content-type')?.includes('application/json'))return json({error:'Invalid request.'},400)
  try{
   const body=await req.text()
   if(body.length>1500)return json({error:'Request too large.'},413)
   const m=JSON.parse(body)
   const answer=await transact(env.DB,m)
   if(m.type==='host'&&Math.random()<0.04)ctx.waitUntil(env.DB.prepare('DELETE FROM rooms WHERE updated < ?').bind(Date.now()-expired).run())
   return json(answer)
  }catch(err){console.error('Auction request error',err.message);return json({error:'The room did not load. Please try again.'},503)}
 }
}
