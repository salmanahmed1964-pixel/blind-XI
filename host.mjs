import {createServer} from 'node:http'
import {networkInterfaces} from 'node:os'
import {readFileSync} from 'node:fs'
import {action,view,fresh,createLobby,advanceClock,cancelShootout,clearLobbyReady,roomHost,clearRoomSeat,hostingModeAllowed,REVERSE_UNAVAILABLE} from './engine.mjs'
let hostIP='127.0.0.1'
try{hostIP=Object.values(networkInterfaces()).flat().find(n=>n.family==='IPv4'&&!n.internal&&/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(n.address))?.address||hostIP}catch{}
const port=Number(process.env.PORT)||8347
const url='http://'+hostIP+':'+port+'/'
const page=readFileSync(new URL('BlindXI.html',import.meta.url),'utf8').replace('<script>','<script>window.localArena='+JSON.stringify(url)+';')
const rooms=new Map()
function run(m,local){
 let {code,key,type}=m
 if(typeof code!=='string'||typeof key!=='string'||!/^(?:[A-HJ-NP-Z2-9]{4}|[A-Z2-9]{7})$/.test(code)||!/^[A-Z2-9]{26}$/.test(key))return {error:'Invalid code or key.'}
 let room=rooms.get(code)
 if(type==='host'&&!room&&local){
  if(!hostingModeAllowed(m.options))return {error:REVERSE_UNAVAILABLE}
  let g=fresh(undefined,true)
  if(m.players!==undefined||m.budget!==undefined){
   const error=action(g,-1,{type:'configure',seat:m.players===undefined?2:m.players,amount:m.budget===undefined?100:m.budget,rev:g.revision})
   if(error)return {error}
  }
  if(m.lobby===true){g=createLobby(g.teams.length,g.budget,m.options);if(!g)return {error:'Not enough eligible players for this room.'}}
  room={g,host:key,keys:g.teams.map(()=>null),seen:g.teams.map(()=>0)};rooms.set(code,room)
 }
 if(!room)return {error:'Room not found. Check your code and ask the host to open the game.'}
 if(type==='host'&&room.host!==key)return {collision:true}
 room.watchers=(room.watchers||[]).filter(w=>Date.now()-w.seen<32000)
 let role=room.host===key?-1:room.keys.indexOf(key)
 if(role===-1&&key!==room.host&&(type==='watch'||room.watchers.some(w=>w.key===key))){
  let w=room.watchers.find(w=>w.key===key)
  if(!w){if(room.watchers.length>=12)return {error:'Spectator seats are full.'};w={key};room.watchers.push(w)}
  w.seen=Date.now();role=-2
 }
 if(key!==room.host&&role===-1){
  if(type!=='join')return {error:'Join the room first.'}
  role=room.keys.findIndex((k,i)=>(!room.g.duel||i>0)&&(!k||(!room.g.duel&&Date.now()-room.seen[i]>25000)))
  if(role<0)return {error:room.g.duel?'This room is full.':'Both manager seats are taken.'}
  room.keys[role]=key
  if(room.g.duel){room.g.linked=true;room.g.revision++}
 }
 advanceClock(room.g)
 room.seen.forEach((t,i)=>{if(i>0&&(!room.keys[i]||Date.now()-t>=9000))clearLobbyReady(room.g,i)})
 if(role===-1)room.seen[0]=Date.now()
 if(role>=0)room.seen[role]=Date.now()
 if(role===-2&&!['sync','join','watch','leave'].includes(type))return {error:'Spectators can only watch.'}
 if(type==='leave'&&role===-2)room.watchers=room.watchers.filter(w=>w.key!==key)
 else if(type==='leave'&&role>=0){clearRoomSeat(room.g,role);cancelShootout(room.g,role);clearLobbyReady(room.g,role);room.keys[role]=null;room.seen[role]=0;room.g.linked=room.keys.some(Boolean);room.g.revision++}
 else if(type==='drop'&&roomHost(room.g,role)&&m.seat!==role&&Number.isInteger(m.seat)&&m.seat>=0&&m.seat<room.keys.length&&room.keys[m.seat]){
  clearRoomSeat(room.g,m.seat);cancelShootout(room.g,m.seat);clearLobbyReady(room.g,m.seat);room.keys[m.seat]=null;room.seen[m.seat]=0
  if(room.g.duel){room.g.linked=room.keys.some(Boolean);room.g.revision++}
 }
 else if(!['host','join','sync','watch'].includes(type)){
  if(['mode','configure'].includes(type)&&room.keys.some(Boolean))return {error:'Release guest seats in the invite panel before changing the room.'}
  const error=action(room.g,role,{...m,ready:room.keys.slice(1).every((k,i)=>k&&Date.now()-room.seen[i+1]<9000),present:room.seen.map((t,i)=>(i===0||!!room.keys[i])&&Date.now()-t<9000)});if(error)return {error}
  if(['mode','configure'].includes(type)){room.keys=room.g.teams.map(()=>null);room.seen=room.g.teams.map(()=>0)}
 }
 return {code,state:view(room.g,role),role,connected:room.seen.map(t=>Date.now()-t<9000),taken:room.keys.map(Boolean),spectators:room.watchers.length}
}
createServer(async(req,res)=>{
 res.setHeader('cache-control','no-store')
 if(req.method==='GET'&&req.url.split('?')[0]==='/'){res.setHeader('content-type','text/html; charset=utf-8');return res.end(page)}
 if(req.method!=='POST'||req.url!=='/api'||req.headers['content-type']!=='application/json'||(req.headers.origin&&req.headers.origin!=='http://'+req.headers.host)){res.writeHead(404);return res.end()}
 res.setHeader('content-type','application/json')
 try{let b='';for await(const s of req){b+=s;if(b.length>2048)throw Error()}
 res.end(JSON.stringify(run(JSON.parse(b),req.socket.remoteAddress==='127.0.0.1')))}
 catch{res.end(JSON.stringify({error:'Invalid request.'}))}
}).listen(port,'0.0.0.0',()=>console.log('Room owner: http://127.0.0.1:'+port+'/\nWi-Fi: '+url))
