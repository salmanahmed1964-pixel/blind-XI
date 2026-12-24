const formations={
 '4-3-3':[['LW','ST','RW'],['CM','CM','CM'],['LB','CB','CB','RB'],['GK']],
 '4-4-2':[['ST','ST'],['LW','CM','CM','RW'],['LB','CB','CB','RB'],['GK']],
 '4-2-4':[['LW','ST','ST','RW'],['CM','CM'],['LB','CB','CB','RB'],['GK']],
 '4-5-1':[['ST'],['LW','CM','CM','CM','RW'],['LB','CB','CB','RB'],['GK']],
 '3-5-2':[['ST','ST'],['LW','CM','CM','CM','RW'],['CB','CB','CB'],['GK']],
 '5-3-2':[['ST','ST'],['CM','CM','CM'],['LB','CB','CB','CB','RB'],['GK']]
}
const layout=formations['4-3-3'].flat()
const formationLayout=(formation='4-3-3')=>(formations[formation]||formations['4-3-3']).flat()
// Wide midfield slots use the existing winger pool. Three-centre-back systems
// have enough unique centre backs for 2–3 managers, but not for four.
function availableFormations(count){return Object.keys(formations).filter(f=>count<4||!['3-5-2','5-3-2'].includes(f))}
function roomSettings(players=2,budget=100){return Number.isInteger(players)&&players>=2&&players<=4&&Number.isSafeInteger(budget)&&budget>=11&&budget<=999}
const names={GK:'Goalkeeper',RB:'Right back',LB:'Left back',CB:'Centre back',CM:'Midfielder',RW:'Right winger',LW:'Left winger',ST:'Striker'}
const leagueNames={all:'All leagues',premier:'Premier League',laliga:'La Liga',seriea:'Serie A',bundesliga:'Bundesliga',ligue1:'Ligue 1'}
function normalizeOptions(o={}){
 o=o||{}
 return {mode:o.mode==='reverse'?'reverse':'classic',mystery:o.mystery===true,wildcard:o.wildcard===true,timer:[15,30,45,60].includes(o.timer)?o.timer:0,market:o.market===true,era:['classic','modern'].includes(o.era)?o.era:'all',legends:o.legends===true,league:Object.hasOwn(leagueNames,o.league)?o.league:'all',randomFormation:o.randomFormation===true,power:o.power===true,passLimit:o.mode==='reverse'?null:Number.isSafeInteger(o.passLimit)&&o.passLimit>=0&&o.passLimit<=3?o.passLimit:3}
}
// Prices are opening-auction fees; OVR improvement carries a cash premium.
function stealFee(give,want){
 if(!give||!want||give.pos!==want.pos||want.rating<=give.rating)return null
 return Math.max(1,want.price-give.price)+2*(want.rating-give.rating)
}
function unlockedHints(bid,mode='classic',price=1){
 return mode==='reverse'?(price<=5?3:price<=10?2:1):bid>=10?3:bid>=5?2:1
}
const reactionChoices={fire:'🔥',clap:'👏',goal:'⚽',shock:'😮',save:'🧤'}
function shuffled(a){
 a=a.slice()
 for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 return a
}
// The original three clues remain part of each player's expanded bank.
// Choose once on the host, never in view(): guests, reconnects and power
// cards must all see the exact same clues for the current lot.
function clueOptions(p){
 const original=[[0,'bio',p[3]],[1,'club',p[4]],[2,'honour',p[5]]]
 const seen=new Set()
 return original.concat(hintBank[p[1]]||[]).filter(c=>{
  if(!c[2]||seen.has(c[2]))return false
  seen.add(c[2]);return true
 })
}
function clueSubject(group){
 return ['worldcup','shirt','international','goals'].includes(group)?'international':group==='trophy'?'honour':group
}
function drawPlayerHints(p,plan,previous){
 const options=clueOptions(p),picked=[],subjects=new Set(),prior=previous?.[p[1]]||[]
 for(let tier=0;tier<3;tier++){
  let choices=options.map((c,i)=>({c,i})).filter(x=>x.c[0]===tier)
  const unused=choices.filter(x=>!prior.includes(x.c[2]))
  if(unused.length)choices=unused
  const varied=choices.filter(x=>!subjects.has(clueSubject(x.c[1])))
  if(varied.length)choices=varied
  const choice=choices[Math.floor(Math.random()*choices.length)].c
  picked.push(choice[2]);subjects.add(clueSubject(choice[1]))
 }
 plan[p[1]]=picked
 return [p[0],p[1],p[2],...picked,p[6],p[7]]
}
const byName=new Map(pool.map(p=>[p[1],p]))
const byPos=Object.fromEntries(Object.keys(names).map(pos=>[pos,pool.filter(p=>p[0]===pos)]))
function poolFor(options){
 const o=normalizeOptions(options)
 const league=o.league==='all'?null:new Set(leaguePlayers[o.league].split('|').concat(expansionLeagues[o.league]||[]))
 return pool.filter(p=>(o.era==='all'||p[6]===o.era)&&(!o.legends||p[7]==='legend')&&(!league||league.has(p[1])))
}
function filtered(o){return o&&(o.era!=='all'||o.legends||o.league!=='all')}
function eligibleFormations(n,options){
 const players=poolFor(options)
 return availableFormations(n).filter(f=>Object.keys(names).every(pos=>players.filter(p=>p[0]===pos).length>=formationLayout(f).filter(p=>p===pos).length*n))
}
function scheduled(g){
 const counts={}
 return g.order.map((pos,n)=>{
  if(n<g.log.length)return byName.get(g.log[n].name)||[pos,g.log[n].name,g.log[n].rating]
  const idx=counts[pos]||0
  counts[pos]=idx+1
  return g.bags[pos][idx]
 })
}
function balanced(players){
 const groups={legend:0,great:0,solid:0}
 let modern=0
 for(const p of players){
  if(!p||p[2]<=80)return false
  groups[p[7]]++
  if(p[6]==='modern')modern++
 }
 const n=players.length/layout.length
 return modern>=4*n&&modern<=7*n&&groups.legend>=Math.ceil(2.5*n)&&groups.legend<=6*n&&groups.great>=Math.ceil(2.5*n)&&groups.solid>=n
}
function fresh(teams=['Team Alpha','Team Bravo'],duel=false,budget=100,formation='4-3-3',lobby=false,options={},previousHints=null,keepHints=false){
 budget=Math.min(999,budget)
 const settings=normalizeOptions(options),eligible=eligibleFormations(teams.length,settings)
 if(!eligible.includes(formation))formation=eligible[0]||'4-3-3'
 const hintPlan={},candidates=poolFor(settings).map(p=>{
  const prior=previousHints?.[p[1]]
  if(keepHints&&Array.isArray(prior)&&prior.length===3){
   hintPlan[p[1]]=prior.slice()
   return [p[0],p[1],p[2],...prior,p[6],p[7]]
  }
  return drawPlayerHints(p,hintPlan,previousHints)
 })
 const available=Object.fromEntries(Object.keys(names).map(pos=>[pos,candidates.filter(p=>p[0]===pos)]))
 const shape=formationLayout(formation)
 const g={teams,hintPlan,bags:{},order:[],log:[],bids:[],sold:false,revision:0,revealed:1,legacy:false,duel,linked:false,passed:null,opener:0,cursor:null,budget,started:false,formation,phase:lobby?'lobby':'auction',lobbyEnabled:lobby,settings,forcedPassUsed:teams.map(()=>0),wildcards:teams.map(()=>false),mysteryLots:settings.mystery?shuffled(Array.from({length:teams.length*11},(_,i)=>i)).slice(0,Math.ceil(teams.length*11/5)):[],deadline:0,reverse:null,marketPlayers:null,marketCash:null,marketAllowance:null,marketOrder:[],marketLocked:[],marketTurn:null,offers:[],trades:[],powerCards:null,powerBonus:null,protectedPlayers:[],simulation:null,reactionSeq:0,reactions:[]}
 if(lobby)resetLobbyRound(g)
 // Each manager gets one full formation's worth of lots. Check the actual draw, not the full pool.
 for(let trial=0;trial<600;trial++){
  for(let pos in names)g.bags[pos]=shuffled(available[pos])
  g.order=['GK',...shuffled(shape.slice(0,-1)),...Array.from({length:teams.length-1},()=>shuffled(shape)).flat()]
  const picks=scheduled(g)
  if(filtered(settings))return g
  if(!balanced(picks))continue
  if(trial<100&&teams.some((_,i)=>
   !['legend','great','solid'].every(k=>picks.slice(i*11,(i+1)*11).some(p=>p[7]===k))))continue
  return g
 }
 // The larger draw has ample reserves and can still play with any valid mix.
 if(teams.length>2||formation!=='4-3-3')return g
 // A fixed, balanced 1v1 reserve also works when randomness is unavailable.
 const reserve=['Gianluigi Buffon','Jordan Pickford','Cafu','Achraf Hakimi','Theo Hernández','Patrice Evra',
  'William Saliba','Paolo Maldini','Pepe','Harry Maguire','Rodri','Luka Modrić','Jude Bellingham',
  'Andrea Pirlo','James Ward-Prowse','Marouane Fellaini','Pelé','Erling Haaland','Lamine Yamal',
  'Theo Walcott','Vinícius Júnior','Ronaldinho']
 for(let b of Object.values(g.bags))b.sort((a,b)=>Number(reserve.includes(b[1]))-Number(reserve.includes(a[1])))
 return g
}
function createLobby(players,budget,options={},previousHints=null){
 if(['higher-lower','career-journey'].includes(options?.gameMode)){
  if(!roomSettings(players,budget))return null
  const g=fresh(teamNames([],players),true,budget,'4-3-3',true,{},previousHints)
  g.gameMode=options.gameMode;return g
 }
 if(!roomSettings(players,budget)||!eligibleFormations(players,options).length)return null
 return fresh(teamNames([],players),true,budget,'4-3-3',true,options,previousHints)
}
// Keep completed transactions in saved rooms. Replace ineligible unsold lots
// before exposing any hints, and never transfer bids to a different player.
function upgradeAuction(g){
 if(g.budget!==undefined){
  if(g.phase==='market'&&!Array.isArray(g.marketAllowance)){
   const players=g.marketPlayers||g.log.map(p=>({...p})),cash=g.marketCash||g.teams.map(()=>0),trades=g.trades||[]
   openMarket(g);g.marketPlayers=players;g.marketCash=cash;g.trades=trades;g.marketLocked=trades.flatMap(t=>[t.give,t.want]);g.marketOrder=g.teams.map((_,i)=>i).filter(i=>g.marketAllowance[i]>0&&!trades.some(t=>t.from===i)).sort((a,b)=>g.marketAllowance[b]-g.marketAllowance[a]||a-b);g.phase='market';nextMarketTurn(g);g.revision++;return true
  }
  return false
 }
 g.budget=100
 g.started=!!(g.log.length||g.bids.length||g.passed!=null)
 g.bids=g.bids.map((seat,i)=>({seat,price:i+1}))
 const current=g.order[g.log.length-Number(g.sold)]
 const previous=g.bags[current][0]
 if(!g.sold&&!byName.has(previous[1])){
  g.bids=[];g.passed=null;g.revealed=1
 }
 const excluded=new Set(g.log.map(p=>p.name))
 for(const pos in names){
  const remaining=g.bags[pos].filter(p=>byName.has(p[1])&&!excluded.has(p[1])).map(p=>byName.get(p[1]))
  const extras=byPos[pos].filter(p=>!excluded.has(p[1])&&!remaining.includes(p))
  g.bags[pos]=remaining.concat(shuffled(extras))
 }
 if(g.sold)g.bags[current].unshift(previous)
 g.legacy=g.log.some(p=>p.rating<=80)
 g.revision++
 return true
}
function redraw(g,pos){
 const picks=scheduled(g),n=g.log.length,b=g.bags[pos]
 const slots=g.order.slice(n).filter(p=>p===pos).length
 // Try unused reserves first. Rotate the skipped card to the bottom.
 for(let k=slots;k<b.length;k++){
  picks[n]=b[k]
  if(!g.legacy&&!filtered(g.settings)&&!balanced(picks))continue
  const [replacement]=b.splice(k,1)
  b.push(b[0]);b[0]=replacement
  return
 }
 if(slots>1){b.splice(slots-1,0,b.shift());return}
 // On a late skip it can be impossible to match the opening distribution
 // exactly. Keep every tier and both eras represented without blocking play.
 for(let min=3;min>0;min--){
  for(let k=1;k<b.length;k++){
   picks[n]=b[k]
   if(!['classic','modern'].every(era=>picks.filter(p=>p[6]===era).length>=2*min))continue
   if(!['legend','great','solid'].every(tier=>picks.filter(p=>p[7]===tier).length>=Math.min(min,tier==='solid'?1:3)))continue
   const [replacement]=b.splice(k,1)
   b.push(b[0]);b[0]=replacement
   return
  }
 }
 b.push(b.shift())
}
// Old saved 1v1 rooms stored a single passed seat. New rooms keep all
// passes for the current lot, including passes made before the first bid.
function passedSeats(g){
 return Array.isArray(g.passed)?g.passed:g.passed==null?[]:[g.passed]
}
function nextBidder(teams,passed,lead,bid,start){
 for(let offset=0;offset<teams.length;offset++){
  const i=(start+offset)%teams.length
  if(i!==lead&&!passed.includes(i)&&teams[i].open&&teams[i].max>bid)return i
 }
 return null
}
function teamNames(current,count){
 const result=current.slice(0,count)
 const defaults=['Team Alpha','Team Bravo','Team Charlie','Team Delta']
 while(result.length<count){
  const name=defaults.find(name=>!result.some(t=>t.toLowerCase()===name.toLowerCase()))
  result.push(name)
 }
 return result
}
function view(g,role,now=Date.now()){
 if(g.gameMode==='higher-lower')return quizRoomView(g)
 if(g.gameMode==='career-journey')return journeyRoomView(g,role)
 const count=g.log.length, index=count-Number(g.sold),pos=g.order[index],shape=formationLayout(g.formation)
 const p=g.bags[pos][0]
 let teams=g.teams.map((name,i)=>{
  const players=(g.marketPlayers||g.log).filter(x=>x.seat===i)
  const money=teamBudget(g,i)-g.log.filter(x=>x.seat===i).reduce((t,x)=>t+x.price,0)+(g.marketCash?.[i]||0)
  const naturalOpen=players.filter(x=>x.pos===pos).length<shape.filter(y=>y===pos).length
  const wildcardTargets=!g.sold&&g.phase!=='lobby'&&g.settings?.wildcard&&!g.wildcards?.[i]&&g.bags[pos].length>g.order.slice(count).filter(p=>p===pos).length?[...new Set(shape)].filter(p=>p!==pos&&players.filter(x=>x.pos===p).length<shape.filter(y=>y===p).length&&g.order.slice(count+1).includes(p)):[]
  const open=naturalOpen||wildcardTargets.length>0
  const limit=normalizeOptions(g.settings).passLimit
  // Legacy passUsed counted ordinary bidding passes; it must not consume these tokens.
  const passesUsed=g.forcedPassUsed?.[i]||0
  return {name,players,money,open,naturalOpen,wildcardTargets,passesUsed,passesLeft:limit===null?null:Math.max(0,limit-passesUsed),wildcardUsed:!!g.wildcards?.[i],max:money-10+players.length,score:players.reduce((t,x)=>t+x.rating,0)}
 })
 const lead=g.bids.at(-1)?.seat
 const bid=g.bids.at(-1)?.price??0,passed=passedSeats(g)
 const start=g.cursor??(lead!==undefined?(lead+1)%teams.length:passed.length?(passed.at(-1)+1)%teams.length:g.opener)
 const turn=!g.duel||g.sold||g.settings?.mode==='reverse'?null:nextBidder(teams,passed,lead,bid,start)
 const forcedBuy=g.duel&&!g.sold&&(g.phase||'auction')==='auction'&&g.settings?.mode!=='reverse'&&!bid&&turn!==null&&teams.filter(t=>t.open&&t.max>=1).length===1
 const canForcedRedraw=!!forcedBuy&&g.bags[pos].length>1
 const settings=normalizeOptions(g.settings),mystery=!g.sold&&g.mysteryLots?.includes(index)
 const hintLimit=g.sold?3:mystery?0:unlockedHints(bid,settings.mode,reversePrice(g,now))
 const shown=hintLimit
 const marketLocked=g.marketLocked||[]
 const marketTurn=g.marketTurn??null
 const result={teams,settings,forcedBuy:!!forcedBuy,canForcedRedraw,lobby:lobbyView(g),reactionSeq:g.reactionSeq||0,reactions:(g.reactions||[]).filter(r=>r&&r.lot===index+1&&Date.now()-r.at<4000),simulation:g.simulation||null,shootout:g.phase==='lobby'?shootoutView(g):null,availableFormations:g.phase==='lobby'?eligibleFormations(g.teams.length,settings):undefined,mystery:!!mystery,hintLimit,marketTurn,marketOrder:g.marketOrder||[],marketLocked,marketAllowance:g.marketAllowance||[],serverNow:now,deadline:g.deadline||0,reverse:g.reverse,price:reversePrice(g,now),offers:g.offers||[],trades:g.trades||[],formation:g.formation||'4-3-3',phase:g.phase||'auction',lobbyEnabled:!!g.lobbyEnabled,budget:g.budget,started:g.started,duel:!!g.duel,linked:!!g.linked,turn,passed,log:g.log,sold:g.sold,lot:index+1,pos,hints:g.phase==='lobby'||mystery?[]:p.slice(3,3+shown),bid,lead,rev:g.revision,done:count===g.order.length}
 const power=privatePower(g,result,role);if(power)result.power=power
 return result
}
function reversePrice(g,now=Date.now()){
 const r=g.reverse
 return r?Math.max(1,r.opening-r.step*Math.max(0,Math.floor((now-r.startedAt)/r.interval))):1
}
function resetClock(g,now=Date.now(),newLot=false){
 if(g.phase!=='auction'||g.sold){g.deadline=0;return}
 const timer=g.settings?.timer||0
 if(g.settings?.mode==='reverse'){
  if(newLot||!g.reverse){
   const opening=Math.max(1,Math.ceil(g.budget*.3)),step=Math.max(1,Math.ceil((opening-1)/12))
   g.reverse={opening,step,interval:2000,startedAt:now}
   g.revealed=unlockedHints(0,'reverse',opening)
   g.deadline=timer?now+Math.ceil((opening-1)/step)*2000+timer*1000:0
  }
 }else g.deadline=timer?now+timer*1000:0
}
function settle(g,pos){
 const [,name,rating]=g.bags[pos][0],bid=g.bids.at(-1),slot=bid.slot||pos
 if(slot!==pos){
  const at=g.order.findIndex((p,i)=>i>g.log.length&&p===slot)
  if(at<0)throw Error('No future wildcard slot')
  g.order[at]=pos;g.wildcards[bid.seat]=true
 }
 g.log.push({pos:slot,name,rating,seat:bid.seat,price:bid.price,...(slot!==pos?{naturalPos:pos,wildcard:true}:{})})
 g.sold=true;g.revealed=3;g.deadline=0
 if(g.log.length===g.order.length&&g.settings?.market){
  openMarket(g)
 }
}
function openMarket(g){
 g.phase='market';g.marketPlayers=g.log.map(p=>({...p}));g.marketCash=g.teams.map(()=>0);g.offers=[];g.trades=[]
 g.marketAllowance=g.teams.map((_,i)=>teamBudget(g,i)-g.log.filter(p=>p.seat===i).reduce((sum,p)=>sum+p.price,0))
 g.marketOrder=g.teams.map((_,i)=>i).filter(i=>g.marketAllowance[i]>0).sort((a,b)=>g.marketAllowance[b]-g.marketAllowance[a]||a-b)
 g.marketLocked=(g.protectedPlayers||[]).slice();g.marketTurn=null;nextMarketTurn(g)
}
function marketMoves(g,seat){
 const locked=new Set(g.marketLocked||[]),cash=Math.min(g.marketAllowance?.[seat]||0,teamBudget(g,seat)-g.log.filter(p=>p.seat===seat).reduce((sum,p)=>sum+p.price,0)+(g.marketCash?.[seat]||0))
 if(cash<=0)return []
 return g.marketPlayers.filter(p=>p.seat===seat&&!locked.has(p.name)).flatMap(give=>g.marketPlayers.filter(p=>p.seat!==seat&&!locked.has(p.name)).map(want=>({give,want,fee:stealFee(give,want)})).filter(x=>x.fee!==null&&x.fee<=cash))
}
function nextMarketTurn(g){
 while(g.marketOrder.length){
  const seat=g.marketOrder.shift()
  if(marketMoves(g,seat).length){g.marketTurn=seat;return}
 }
 g.marketTurn=null;g.phase='results'
}
function marketAction(g,role,m){
 const seat=role<0?(g.linked?0:m.seat):role
 if(m.type==='finishMarket')return 'Every eligible manager must take or pass their market turn.'
 if(!['steal','marketPass'].includes(m.type))return 'The market now uses paid upgrades. Reload the game.'
 if(seat!==g.marketTurn||!Number.isInteger(seat))return 'Wait for your transfer turn.'
 if(m.type==='marketPass'){nextMarketTurn(g);return}
 let o;try{o=JSON.parse(m.name)}catch{return 'Invalid transfer.'}
 if(!o)return 'Choose a player to upgrade.'
 const move=marketMoves(g,seat).find(x=>x.give.name===o.give&&x.want.name===o.want)
 if(!move)return 'Choose an affordable, unlocked player in the same position with a higher rating.'
 const {give,want,fee}=move,to=want.seat
 give.seat=to;want.seat=seat;g.marketCash[seat]-=fee;g.marketCash[to]+=fee
 g.marketLocked.push(give.name,want.name);g.trades.push({from:seat,to,give:give.name,want:want.name,cash:fee,gain:want.rating-give.rating})
 nextMarketTurn(g)
}
function advanceClock(g,now=Date.now()){
 if(g.gameMode==='higher-lower')return quizClock(g,now)
 if(g.gameMode==='career-journey')return journeyClock(g,now)
 if(g.phase!=='auction'||g.sold)return false
 if(g.settings?.mode==='reverse'&&(!g.deadline||now<g.deadline)){
  const limit=unlockedHints(0,'reverse',reversePrice(g,now))
  if(limit>(g.revealed||1)){g.revealed=limit;g.revision++;return true}
 }
 if(!g.deadline||now<g.deadline)return false
 const s=view(g,undefined,now)
 if(g.settings?.mode==='reverse'){
  const n=g.teams.length,seat=Array.from({length:n},(_,i)=>(g.opener+i)%n).find(i=>s.teams[i].naturalOpen)
  if(seat===undefined)return false
  g.bids=[{seat,price:1}];g.started=true;settle(g,s.pos);g.revision++;return true
 }
 const seat=s.turn;if(seat===null)return false
 const t=s.teams[seat]
 // A timer expiry never spends a forced-buy pass. Sign at €1M if obligated;
 // otherwise withdraw from the competitive lot as before.
 const mustBid=s.forcedBuy
 // Internal clock actions use the active manager's seat, including wildcard-only slots.
 return !action(g,seat||-1,{type:mustBid?'bid':'pass',seat,amount:mustBid?s.bid+1:undefined,name:mustBid&&!t.naturalOpen?t.wildcardTargets[0]:undefined,rev:g.revision},now)
}
// Reactions are cosmetic events, independent of the auction revision.
function reactToBid(g,role,m,now){
 if(g.gameMode||g.phase!=='auction'||g.sold||!g.duel)return 'Reactions are available during bidding.'
 if(!(role===-1||Number.isInteger(role)&&role>0&&role<g.teams.length))return 'Join the auction first.'
 const seat=role<0?(g.linked?0:m.seat):role
 if(!Number.isInteger(seat)||seat<0||seat>=g.teams.length||m.seat!==seat)return 'React as your own team.'
 if(!Object.hasOwn(reactionChoices,m.name)||m.amount!==g.log.length+1)return 'Choose a reaction for the current lot.'
 g.reactions=g.reactions||[]
 if(g.reactions[seat]&&now-g.reactions[seat].at<1800)return 'Give your last reaction a moment.'
 g.reactionSeq=(g.reactionSeq||0)+1
 g.reactions[seat]={seat,kind:m.name,at:now,lot:m.amount,id:g.reactionSeq}
}
function action(g,role,m,now=Date.now()){
 if(['lobbyReady','lobbyChat','lobbyReact'].includes(m?.type))return lobbyAction(g,role,m,now)
 if(m?.type==='start'&&g.phase==='lobby'&&role===-1&&(!m.ready||!lobbyData(g).ready.every(Boolean)))return 'Every manager must connect and mark themselves ready.'
 if(m?.type==='react')return reactToBid(g,role,m,now)
 if(m&&['shootInvite','shootAccept','shootCancel','shootPick','shootNext'].includes(m.type))return shootoutAction(g,role,m)
 if(g.gameMode==='higher-lower')return quizAction(g,role,m||{},now)
 if(g.gameMode==='career-journey')return journeyAction(g,role,m||{},now)
 if(!m||!['bid','name','undo','sell','next','skip','reset','hint','pass','mode','budget','configure','formation','start','claim','offer','acceptTrade','rejectTrade','cancelTrade','finishMarket','steal','marketPass','power','simulate'].includes(m.type))return 'Unknown action'
 if(['budget','configure'].includes(m.type)&&role!==-1)return 'Only the room owner can set the budget.'
 if(g.duel){
  if(!(role===-1||Number.isInteger(role)&&role>0&&role<g.teams.length)||['sell','skip','undo'].includes(m.type))return 'The game runs this auction.'
  if(role!==-1&&['reset','mode'].includes(m.type))return 'Only the room owner can restart.'
  if(['name','bid','pass','claim'].includes(m.type)&&((role>=0&&m.seat!==role)||(role===-1&&g.linked&&m.seat!==0)))return 'That is your opponent’s team.'
 }else{
  if(m.type==='pass')return 'Passing is available in manager mode.'
  if(role!==-1&&(!['bid','name'].includes(m.type)||m.seat!==role))return 'Only the auctioneer can do that.'
 }
 if(m.rev!==g.revision)return 'The room changed. Check the latest state.'
 if(m.type==='power')return powerAction(g,role,m)
 if(m.type==='simulate'){
  if(role!==-1||g.phase==='market'||g.phase==='simulation'||g.log.length!==g.order.length)return 'Only the host can simulate after all XIs and transfers are complete.'
  g.simulation=simulateMatches(g);g.phase='simulation';g.revision++;return
 }
 if(g.phase==='simulation'&&m.type!=='reset')return 'Restart the game for another auction.'

 if(['offer','acceptTrade','rejectTrade','cancelTrade','finishMarket','steal','marketPass'].includes(m.type)){
  if(g.phase!=='market')return 'The transfer market is not open.'
  const error=marketAction(g,role,m);if(error)return error
  g.revision++;return
 }
 if(g.phase==='market'&&!['name','reset'].includes(m.type))return 'Finish the transfer market first.'
 if(['formation','start'].includes(m.type)){
  if(role!==-1)return 'Only the host can choose the formation and start.'
  if(g.phase!=='lobby')return 'The formation is locked during the auction.'
  if(m.ready!==true)return 'Wait until all managers have joined.'
  if(m.type==='formation'){
   if(g.settings?.randomFormation)return 'The formation will be drawn randomly.'
   if(!eligibleFormations(g.teams.length,g.settings).includes(m.name))return 'Choose an available formation.'
   if(m.name===g.formation)return
   const prior=g.lobbyState;Object.assign(g,fresh(g.teams,true,g.budget,m.name,true,g.settings,g.hintPlan,true),{linked:g.linked,revision:g.revision});resetLobbyRound(g,prior)
  }else{
   if(g.settings?.randomFormation){
    const shape=shuffled(eligibleFormations(g.teams.length,g.settings))[0]
    Object.assign(g,fresh(g.teams,true,g.budget,shape,true,g.settings,g.hintPlan,true),{linked:g.linked,revision:g.revision})
   }
   g.shootout=null;g.phase='auction';dealPowerCards(g);resetClock(g,now,true)
  }
  g.revision++;return
 }
 if(g.phase==='lobby'&&!['name','budget','reset'].includes(m.type))return 'The host must start the auction from the lobby.'
 const s=view(g,undefined,now),t=s.teams[m.seat]
 if(['name','bid','pass','claim'].includes(m.type)&&(!Number.isInteger(m.seat)||m.seat<0||m.seat>=g.teams.length))return 'Choose a team.'
 if(g.settings?.mode==='reverse'&&['bid','pass'].includes(m.type))return 'Use Claim in reverse auction.'
 if(g.settings?.mode!=='reverse'&&m.type==='claim')return 'Claim is only available in reverse auction.'
 if(g.duel&&['bid','pass'].includes(m.type)&&m.seat!==s.turn)return 'Wait for your turn.'
 if(m.type==='configure'){
  if(!g.duel)return 'Switch to manager mode to host multiple players.'
  if(g.started||g.linked)return 'Configure the room before bidding or inviting managers.'
  if(!Number.isInteger(m.seat)||m.seat<2||m.seat>4)return 'Choose 2, 3 or 4 players.'
  if(!Number.isSafeInteger(m.amount)||m.amount<11||m.amount>999)return 'Choose a whole amount from €11M to €999M.'
  if(m.seat===g.teams.length)g.budget=m.amount
  else Object.assign(g,fresh(teamNames(g.teams,m.seat),true,m.amount,'4-3-3',false,{},g.hintPlan),{revision:g.revision})
 }else if(m.type==='budget'){
  if(g.started||g.settings?.mode==='reverse'&&g.phase!=='lobby')return 'Start a new auction to change the budget.'
  if(!Number.isSafeInteger(m.amount)||m.amount<11||m.amount>999)return 'Choose a whole amount from €11M to €999M.'
  g.budget=m.amount;if(g.phase==='lobby')resetLobbyRound(g)
 }else if(m.type==='name'){
  let n=String(m.name||'').trim().replace(/\s+/g,' ')
  if(!n||n.length>18||g.teams.some((name,i)=>i!==m.seat&&name.toLowerCase()===n.toLowerCase()))return 'Choose a distinct name of 1–18 characters.'
  g.teams[m.seat]=n
 }else if(m.type==='reset'||m.type==='mode'){
  const change=m.type==='mode',prior=g.lobbyState
  g.shootout=null
  Object.assign(g,fresh(change?g.teams.slice(0,2):g.teams,change?!g.duel:!!g.duel,g.budget,change?'4-3-3':g.formation||'4-3-3',!change&&!!g.lobbyEnabled,change?{}:g.settings,g.hintPlan),{revision:g.revision,linked:!change&&!!g.linked});if(g.lobbyEnabled)resetLobbyRound(g,prior)
 }else if(m.type==='undo'){
  if(g.sold){
   const last=g.log.pop();g.sold=false
   if(last.rating<=80){g.bags[s.pos].shift();g.bids=[];g.revealed=1}
  }
  else if(g.bids.length)g.bids.pop()
  else return 'No bids to undo.'
 }else if(m.type==='next'){
  if(!s.sold||s.done)return 'Finish this lot first.'
  g.bags[s.pos].shift();g.sold=false;g.bids=[];g.revealed=1
  g.passed=null;g.cursor=null;g.opener=g.log.length%g.teams.length;resetClock(g,now,true)
 }else if(s.sold)return 'This player has been sold.'
 else if(m.type==='hint'){
  return s.mystery?'Mystery cards have no hints until sold.':'Hints reveal automatically at the price thresholds.'
 }
 else if(m.type==='pass'){
  if(s.forcedBuy){
   if(t.passesLeft===0)return 'No forced-buy passes remaining. Sign this player for €1M.'
   if(!s.canForcedRedraw)return 'No replacement player is available for this position.'
   // Only the sole eligible manager spends a token. Stay on the same lot,
   // replace its hidden player, and keep the same manager responsible for it.
   redraw(g,s.pos)
   g.forcedPassUsed=g.forcedPassUsed||g.teams.map(()=>0)
   g.forcedPassUsed[m.seat]=(g.forcedPassUsed[m.seat]||0)+1
   g.revealed=1;g.passed=null;g.cursor=null;g.opener=m.seat
  }else{
   // Competitive withdrawals are always free, including an all-pass redraw.
   g.passed=[...s.passed,m.seat]
   g.cursor=(m.seat+1)%g.teams.length
   if(nextBidder(s.teams,g.passed,s.lead,s.bid,g.cursor)===null){
    if(s.bid)settle(g,s.pos)
    else{
     redraw(g,s.pos);g.revealed=1;g.passed=null;g.cursor=null
     g.opener=(g.opener+1)%g.teams.length
    }
   }
  }
 }
 else if(m.type==='claim'){
  const price=reversePrice(g,now),slot=m.name||s.pos
  if(!t||slot===s.pos&&!t.naturalOpen||slot!==s.pos&&!t.wildcardTargets.includes(slot))return 'Choose an open lineup position.'
  if(!Number.isSafeInteger(m.amount)||m.amount<price)return 'Price changed. Check the current price.'
  if(price>t.max)return 'Not enough budget. Wait for a lower price.'
  g.bids=[{seat:m.seat,price,slot}];settle(g,s.pos);g.started=true
 }
 else if(m.type==='bid'){
  const slot=m.name||s.pos
  if(slot===s.pos&&!t.naturalOpen||slot!==s.pos&&!t.wildcardTargets.includes(slot))return 'Choose an open lineup position.'
  if(!t.open)return 'Position filled.'
  if(t.max<=s.bid)return 'Reserve €1M for each remaining spot.'
  if(m.seat===s.lead)return 'Already leading.'
  const price=m.amount==null?s.bid+1:m.amount
  if(!Number.isSafeInteger(price)||price<=s.bid)return 'Bid at least €'+(s.bid+1)+'M in whole millions.'
  if(price>t.max)return 'Maximum bid €'+t.max+'M. Keep €1M for each remaining spot.'
  // A sole remaining contender signs at the opening price.
  if(g.duel&&!s.bid&&!s.teams.some((team,i)=>i!==m.seat&&team.open&&!s.passed.includes(i))&&price!==1)return 'An uncontested player costs €1M.'
  g.bids.push({seat:m.seat,price,...(slot!==s.pos?{slot}:{})})
  g.cursor=(m.seat+1)%g.teams.length
  if(g.duel&&nextBidder(s.teams,s.passed,m.seat,price,g.cursor)===null)settle(g,s.pos)
 }else if(m.type==='sell'){
  if(!s.bid)return 'Enter a bid first.'
  settle(g,s.pos)
 }else if(m.type==='skip'){
  if(s.bid)return 'Undo the bids first.'
  const error=redraw(g,s.pos);if(error)return error
  g.revealed=1
 }
 if(m.type==='bid'||m.type==='pass'){g.started=true;resetClock(g,now)}
 g.revision++
}

// Optional one-use power cards. Private card identity and scouting clue never
// appear in an unscoped view. Only their public game effects are visible.
const powerKinds={scout:'Private scout',budget:'Budget boost',shield:'Transfer shield',refund:'Signing cashback'}
function dealPowerCards(g){
 if(!g.settings?.power)return
 const types=['scout','budget','refund',...(g.settings.market?['shield']:[])]
 let deck=[]
 g.powerCards=g.teams.map(()=>{if(!deck.length)deck=shuffled(types);return {kind:deck.pop(),used:false,hint:null,protected:null}})
 g.powerBonus=g.teams.map(()=>0)
 g.protectedPlayers=[]
}
function teamBudget(g,i){return g.budget+(g.powerBonus?.[i]||0)}
function privatePower(g,s,role){
 if(role===undefined||!g.powerCards)return null
 const i=partySeat(role),card=g.powerCards[i]
 if(!card)return null
 const owned=s.teams[i]?.players||[]
 const available=g.phase==='auction'&&!card.used&&(card.kind==='scout'?!s.sold&&s.hintLimit<3:card.kind==='budget'?!s.done:card.kind==='refund'?owned.length>0&&!s.done:owned.length>0&&!s.done&&g.settings.market)
 const hint=card.hint&&g.phase==='auction'&&!s.sold&&card.hint.lot===s.lot&&card.hint.player===g.bags[s.pos][0][1]?card.hint.text:null
 return {kind:card.kind,used:card.used,available,hint,protected:card.protected,bonus:card.kind==='budget'?Math.max(3,Math.min(10,Math.round(g.budget*.08))):null}
}
function powerAction(g,role,m){
 const seat=partySeat(role),card=g.powerCards?.[seat]
 if(!card||card.used||g.phase!=='auction')return 'Your power card is not available.'
 const s=view(g),p=privatePower(g,s,role)
 if(!p?.available)return 'Your power card cannot be used right now.'
 if(card.kind==='scout'){
  if(m.amount!==s.lot||s.hintLimit>=3||s.sold)return 'The lot changed or all clues are unlocked.'
  const player=g.bags[s.pos][0]
  card.hint={lot:s.lot,player:player[1],text:player[3+s.hintLimit]}
 }else if(card.kind==='budget'){
  g.powerBonus[seat]+=p.bonus
 }else{
  const player=g.log.find(x=>x.seat===seat&&x.name===m.name)
  if(!player)return 'Choose a signed player from your own XI.'
  if(card.kind==='refund')g.powerBonus[seat]+=Math.max(1,Math.min(8,Math.round(player.price*.25)))
  else if(card.kind==='shield'){g.protectedPlayers.push(player.name);card.protected=player.name}
 }
 card.used=true;g.revision++
}

// Match model: line-specific squad ratings, shape and shared league
// experience affect expected goals. This is a game simulation, not a forecast.
function matchProfiles(g){
 const shape=formations[g.formation],players=g.marketPlayers||g.log
 const leagueSets=Object.fromEntries(Object.keys(leaguePlayers).map(k=>[k,new Set(leaguePlayers[k].split('|').concat(expansionLeagues[k]||[]))]))
 return g.teams.map((name,i)=>{
  const xi=players.filter(p=>p.seat===i),used=new Set(),rows=shape.map(row=>row.map(pos=>{
   const p=xi.find((x,k)=>x.pos===pos&&!used.has(k));if(p)used.add(xi.indexOf(p));return p
  }).filter(Boolean))
  const mean=list=>list.reduce((n,p)=>n+p.rating-(p.wildcard?3:0),0)/Math.max(1,list.length)
  const attack=mean(rows[0]),midfield=mean(rows[1]),defense=(mean(rows[2])*rows[2].length+mean(rows[3])*1.4)/(rows[2].length+1.4)
  let links=0,total=0
  for(let a=0;a<xi.length;a++)for(let b=a+1;b<xi.length;b++){
   total++
   if(Object.values(leagueSets).some(set=>set.has(xi[a].name)&&set.has(xi[b].name)))links++
  }
  const chemistry=total?Math.round(100*links/total):0
  const round=n=>Math.round(n*10)/10
  return {seat:i,name,formation:g.formation,attack:round(attack),midfield:round(midfield),defense:round(defense),chemistry,overall:round(mean(xi)),front:shape[0].length,mid:shape[1].length,back:shape[2].length}
 })
}
function simulateMatches(g){
 const profiles=matchProfiles(g),table=profiles.map(p=>({seat:p.seat,played:0,w:0,d:0,l:0,gf:0,ga:0,pts:0})),fixtures=[]
 const clamp=(x,min,max)=>Math.max(min,Math.min(max,x))
 const rate=(a,b)=>clamp(1.4+(a.attack-b.defense)*.075+(a.midfield-b.midfield)*.045+(a.chemistry-b.chemistry)*.008+(a.front-b.back+1)*.08,.25,4.3)
 function goals(lambda){let n=0,v=1,cut=Math.exp(-lambda);while(n<8&&v>cut){v*=Math.random();n++}return Math.max(0,n-1)}
 function reasons(a,b,x,y,xa,xb){
  const fields=[['Attack',a.attack-b.attack],['Midfield',a.midfield-b.midfield],['Defence',a.defense-b.defense],['Chemistry',a.chemistry-b.chemistry]]
  const score=x-y
  const winner=score===0?null:score>0?a:b,loser=score===0?null:score>0?b:a
  if(!winner)return ['Neither team secured a decisive edge on the scoreboard.', 'Expected goals: '+xa.toFixed(2)+' vs '+xb.toFixed(2)+'.']
  const advantages=fields.map(([label,delta])=>[label,score>0?delta:-delta]).filter(([,d])=>d>0).sort((u,v)=>v[1]/(v[0]==='Chemistry'?5:1)-u[1]/(u[0]==='Chemistry'?5:1))
  const explanation=advantages.slice(0,2).map(([label])=>{const key={Attack:'attack',Midfield:'midfield',Defence:'defense',Chemistry:'chemistry'}[label];return label+' advantage: '+winner.name+' '+winner[key]+(key==='chemistry'?'%':'')+' vs '+loser[key]+(key==='chemistry'?'%':'')+'.'})
  const wx=score>0?xa:xb,lx=score>0?xb:xa
  if(wx<=lx)explanation.unshift('The winner converted its chances more effectively despite no expected-goals advantage.')
  else explanation.push('Created the stronger modeled chances ('+wx.toFixed(2)+' vs '+lx.toFixed(2)+' expected goals).')
  return explanation
 }
 for(let a=0;a<profiles.length;a++)for(let b=a+1;b<profiles.length;b++){
  const A=profiles[a],B=profiles[b],xa=rate(A,B),xb=rate(B,A),x=goals(xa),y=goals(xb)
  fixtures.push({a,b,x,y,xa:Number(xa.toFixed(2)),xb:Number(xb.toFixed(2)),reasons:reasons(A,B,x,y,xa,xb)})
  for(const [i,f,ag] of [[a,x,y],[b,y,x]]){const t=table[i];t.played++;t.gf+=f;t.ga+=ag;if(f>ag){t.w++;t.pts+=3}else if(f===ag){t.d++;t.pts++}else t.l++}
 }
 table.sort((a,b)=>b.pts-a.pts||(b.gf-b.ga)-(a.gf-a.ga)||b.gf-a.gf)
 const top=table[0],winners=table.filter(t=>t.pts===top.pts&&t.gf-t.ga===top.gf-top.ga&&t.gf===top.gf).map(t=>t.seat)
 return {profiles,fixtures,table,winners}
}
