const formations={
 '4-3-3':[['LW','ST','RW'],['CM','CM','CM'],['LB','CB','CB','RB'],['GK']],
 '4-4-2':[['ST','ST'],['LW','CM','CM','RW'],['LB','CB','CB','RB'],['GK']],
 '4-2-4':[['LW','ST','ST','RW'],['CM','CM'],['LB','CB','CB','RB'],['GK']],
 '4-5-1':[['ST'],['LW','CM','CM','CM','RW'],['LB','CB','CB','RB'],['GK']],
 '3-5-2':[['ST','ST'],['LW','CM','CM','CM','RW'],['CB','CB','CB'],['GK']],
 '5-3-2':[['ST','ST'],['CM','CM','CM'],['LB','CB','CB','CB','RB'],['GK']],
 '2-1-1':[['ST'],['CM'],['CB','CB'],['GK']]
}
const layout=formations['4-3-3'].flat()
const formationLayout=(formation='4-3-3')=>(formations[formation]||formations['4-3-3']).flat()
const QUICK_FORMATION='2-1-1'
const draftSize=formation=>formationLayout(formation).length
const draftFormations=options=>Object.keys(formations).filter(f=>(f===QUICK_FORMATION)===(options?.format==='quick'))
const squadLabel=formation=>formation===QUICK_FORMATION?'Starting five':'Starting XI'
// Every formation is validated against the actual eligible pool, not a room-size blacklist.
const MIN_BUDGET=30, MAX_BUDGET=999, AUTO_HINT_BUDGET=200, MARKET_SECONDS=30
// Availability gate only: preserve reverse-auction rules and persisted rooms.
const REVERSE_AUCTION_ENABLED=false
function hostingModeAllowed(options){return REVERSE_AUCTION_ENABLED||options?.mode!=='reverse'||['higher-lower','career-journey'].includes(options?.gameMode)}
const REVERSE_UNAVAILABLE='Reverse Auction is temporarily unavailable. Choose Classic XI or Quick Draft.' 
function availableFormations(count,options={}){return typeof eligibleFormations==='function'?eligibleFormations(count,options):draftFormations(options)}
function scaledHintsEnabled(budget,settings={}){return budget>=AUTO_HINT_BUDGET||settings?.scaledHints===true}
function roomSettings(players=2,budget=100){return Number.isInteger(players)&&players>=2&&players<=4&&Number.isSafeInteger(budget)&&budget>=MIN_BUDGET&&budget<=MAX_BUDGET}
const names={GK:'Goalkeeper',RB:'Right back',LB:'Left back',CB:'Centre back',CM:'Midfielder',RW:'Right winger',LW:'Left winger',ST:'Striker'}
const leagueNames={all:'All leagues',premier:'Premier League',laliga:'La Liga',seriea:'Serie A',bundesliga:'Bundesliga',ligue1:'Ligue 1'}
function normalizeOptions(o={}){
 o=o||{}
 return {format:o.format==='quick'?'quick':'xi',mode:o.mode==='reverse'?'reverse':'classic',mystery:o.mystery===true,wildcard:false,timer:[15,30,45,60].includes(o.timer)?o.timer:0,market:o.market===true,era:['classic','modern'].includes(o.era)?o.era:'all',legends:o.legends===true,league:Object.hasOwn(leagueNames,o.league)?o.league:'all',randomFormation:o.format!=='quick'&&o.randomFormation===true,power:o.power===true,scaledHints:o.scaledHints===true,passLimit:o.mode==='reverse'?null:Number.isSafeInteger(o.passLimit)&&o.passLimit>=0&&o.passLimit<=3?o.passLimit:3}
}
// Free agents are revealed before purchase, so premium prices scale with the
// original room budget. Interpolate between the approved rating brackets.
const freeAgentTiers=[[80,10],[85,15],[90,25],[93,35],[95,45],[98,60],[99,65]]
function freeAgentPrice(rating,budget){
 let percent=Math.max(3,10+rating-80)
 for(let i=1;i<freeAgentTiers.length;i++){
  const [lo,a]=freeAgentTiers[i-1],[hi,b]=freeAgentTiers[i]
  if(rating>=lo&&rating<=hi){percent=a+(b-a)*(rating-lo)/(hi-lo);break}
 }
 if(rating>=99)percent=65+5*(rating-99)
 return Math.max(1,Math.round(budget*percent/100))
}
function isFreeAgentUpgrade(give,want,cash){
 return !!give&&!!want&&give.pos===want.pos&&effectiveRating(want)>effectiveRating(give)&&Number.isInteger(want.price)&&want.price>=1&&want.price<=cash
}
// Use the original starting budget, never the remaining balance or power bonuses.
function hintPrices(budget=100,settings={}){
 if(!scaledHintsEnabled(budget,settings))return [5,10]
 const first=Math.max(1,Math.round(budget*.05))
 return [first,Math.max(first+1,Math.round(budget*.10))]
}
function unlockedHints(bid,mode='classic',price=1,thresholds=[5,10]){
 const [low,high]=thresholds
 return mode==='reverse'?(price<=low?3:price<=high?2:1):bid>=high?3:bid>=low?2:1
}
const reactionChoices={fire:'🔥',clap:'👏',goal:'⚽',shock:'😮',save:'🧤'}
function shuffled(a){
 a=a.slice()
 for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 return a
}
// These labels also ship in the lightweight hosted client.
// Shared with the lightweight client. Preset kit colors are safe, readable
// CSS values, never arbitrary user-provided styles.
const kitPalette=[
 ['Periwinkle','#a9b9ff','#d0d9ff','#7185c5','169,185,255'],
 ['Jade','#69dbc9','#b3f4e9','#379589','105,219,201'],
 ['Copper','#ffbf83','#ffdfbf','#c8804c','255,191,131'],
 ['Rose','#ed9fc4','#f8cde0','#b76693','237,159,196'],
 ['Scarlet','#ff8c89','#ffc8c4','#ba5755','255,140,137'],
 ['Gold','#eddb80','#fff0b4','#a89a43','237,219,128'],
 ['Sky','#82caff','#c6e8ff','#498ab9','130,202,255'],
 ['Violet','#c5a2fb','#e0cbff','#8764bf','197,162,251']
]
function positionPenalty(natural,assigned){
 if(natural===assigned)return 0
 if(natural==='GK'||assigned==='GK')return 23
 const pair=[natural,assigned].sort().join('/')
 if(['LW/RW','LB/RB','CB/LB','CB/RB','LW/ST','RW/ST'].includes(pair))return 4
 if(['CM/LW','CM/RW','LB/LW','RB/RW','CB/CM','CM/ST'].includes(pair))return 7
 return 12
}
function legacyEffectiveRating(player){
 const natural=player.naturalPos||(typeof byName!=='undefined'?byName.get(player.name)?.[0]:null)||player.pos
 return Math.max(35,player.rating-positionPenalty(natural,player.pos))
}
// Current signings use their original OVR; position is a role, not a penalty.
function effectiveRating(player){return player.rating}


// The original three clues remain part of each player's expanded bank.
// Choose once at room creation; never reroll in view() or on reconnect.
const leagueKeys=['premier','laliga','seriea','bundesliga','ligue1']
const leagueMembership=Object.fromEntries(leagueKeys.map(l=>[l,new Set(leaguePlayers[l].split('|').concat(expansionLeagues[l]||[],modernLeagues[l]||[]))]))
const clueCache=new Map()
const clueTextKey=s=>String(s).normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
function clueOptions(p){
 if(clueCache.has(p[1]))return clueCache.get(p[1])
 if(typeof hintIndex!=='undefined'&&hintIndex[p[1]]){const options=hintIndex[p[1]].map(entry=>entry[0]);clueCache.set(p[1],options);return options}
 const career=matchCareer.get(p[1]),clubs=[...(career?.clubs||[])],leagues=leagueKeys.filter(l=>leagueMembership[l].has(p[1]))
 const leagueText=l=>['premier','bundesliga'].includes(l)?'the '+leagueNames[l]:leagueNames[l]
 const original=[[0,'bio',p[3]],[1,'club',p[4]],[2,'honour',p[5]]],generated=[]
 if(career?.nation)generated.push([0,'nation','Represented '+career.nation+' internationally.',{nation:career.nation}])
 for(const l of leagues){
  generated.push([0,'league','Has played in '+leagueText(l)+'.',{leagues:[l]}])
  if(career?.nation)generated.push([1,'league','Represented '+career.nation+' and played in '+leagueText(l)+'.',{nation:career.nation,leagues:[l]}])
 }
 // Only positive facts from selected known club spells: absence is not a claim.
 for(const club of clubs)generated.push([1,'club','Played senior football for '+club+'.',{clubs:[club]}])
 for(let i=0;i<leagues.length;i++)for(let j=i+1;j<leagues.length;j++)generated.push([1,'league','Has played in both '+leagueText(leagues[i])+' and '+leagueText(leagues[j])+'.',{leagues:[leagues[i],leagues[j]]}])
 if(clubs.length>1)generated.push([2,'club','Played for both '+clubs[0]+' and '+clubs.at(-1)+'.',{clubs:[clubs[0],clubs.at(-1)]}])
 const seen=new Set()
 const options=original.concat(hintBank[p[1]]||[],modernHintBank[p[1]]||[],generated).filter(c=>{
  const key=clueTextKey(c[2]);if(!key||seen.has(key))return false
  seen.add(key);return true
 })
 clueCache.set(p[1],options);return options
}
function clueSubject(group,text=''){
 if(['worldcup','shirt','international','goals','nation'].includes(group))return 'international'
 if(group==='bio'&&/\b(represented|international|squad)\b/i.test(text))return 'international'
 if(group==='milestone'){
  if(/\b(joined|moved|transferred|loan|signed|played for|transfer)\b/i.test(text))return 'club'
  if(/\b(EURO|World Cup|national team|senior international)\b/i.test(text))return 'international'
  if(/\b(won|winner|title|award|final|best XI|scored|goals|named|voted|trophy|champion)\b/i.test(text))return 'honour'
 }
 return ['trophy','achievement'].includes(group)?'honour':group
}
const evidenceCache=new Map()
function clueEvidence(p,c){
 const key=p[1]+'\n'+c[2]
 if(evidenceCache.has(key))return evidenceCache.get(key)
 if(typeof hintIndex!=='undefined'&&hintIndex[p[1]]){const entry=hintIndex[p[1]].find(e=>e[0][2]===c[2]);if(entry){const matching=entry[1]===null?null:new Set(entry[1].map(i=>pool[i][1]));evidenceCache.set(key,matching);return matching}}
 const career=matchCareer.get(p[1]),text=clueTextKey(c[2]),explicit=c[3]
 let facts=explicit
 if(!facts){
  const clubs=[...(career?.clubs||[])].filter(club=>{const k=clueTextKey(club);return k.length>=4&&(' '+text+' ').includes(' '+k+' ')})
  const country=career?.nation&&clueTextKey(career.nation)
  const nation=country&&(' '+text+' ').includes(' '+country+' ')&&/\b(represented|squad|international|born|debut)\b/.test(text)?career.nation:null
  const leagues=leagueKeys.filter(l=>leagueMembership[l].has(p[1])&&text.includes(clueTextKey(leagueNames[l])))
  if(clubs.length||nation||leagues.length)facts={clubs,nation,leagues}
 }
 // Only backed predicates can eliminate candidates. Narrative milestones are
 // deliberately treated as estimates, not claims about unknown careers.
 const matching=facts?new Set(pool.filter(other=>{
  if(other[0]!==p[0])return false
  const meta=matchCareer.get(other[1])
  return (!facts.nation||meta?.nation===facts.nation)&&(!facts.clubs?.length||facts.clubs.every(club=>meta?.clubs.has(club)))&&(!facts.leagues?.length||facts.leagues.every(l=>leagueMembership[l].has(other[1])))
 }).map(other=>other[1])):null
 if(matching)matching.add(p[1])
 evidenceCache.set(key,matching);return matching
}
function drawPlayerHints(p,plan,previous,eligible=byPos[p[0]],usedText=new Map()){
 const options=clueOptions(p),picked=[],subjects=new Set(),prior=previous?.[p[1]]||[]
 let remaining=eligible.map(q=>q[1]),initial=remaining.length
 const usedFacts=new Set()
 for(let tier=0;tier<3;tier++){
  const target=tier===0?Math.max(3,initial*.5):tier===1?Math.max(2,initial*.22):Math.max(1,initial*.07)
  let choices=options.filter(c=>!picked.includes(c[2]))
  const fresh=choices.filter(c=>!prior.slice(-3).includes(c[2]));if(fresh.length)choices=fresh
  // Prefer different topics even when the bank has imperfect tier labels.
  const diverse=choices.filter(c=>!subjects.has(clueSubject(c[1],c[2])))
  if(diverse.length)choices=diverse
  const scored=choices.map(c=>{
   const support=clueEvidence(p,c),matches=support?remaining.filter(n=>support.has(n)):remaining
   const subject=clueSubject(c[1],c[2]),actual=support?matches.length:Math.max(1,remaining.length*[.67,.4,.18][c[0]])
   const signature=support?[...support].sort().join('|'):null
   let cost=Math.abs(Math.log(Math.max(1,actual)/Math.max(1,Math.min(target,remaining.length))))+Math.abs(c[0]-tier)*.24
   if(!support)cost+=tier===0?.6:.2
   if(tier===0&&initial>=6&&actual<3)cost+=3
   if(support&&matches.length===remaining.length&&remaining.length>2)cost+=.7
   if(signature&&usedFacts.has(signature))cost+=2
   cost+=Math.min(3.2,1.9*Math.log2(1+(usedText.get(clueTextKey(c[2]))||0)))
   if(prior.includes(c[2]))cost+=1.8+2.8*(prior.indexOf(c[2])+1)/prior.length
   if(subject==='club'&&subjects.has('league')||subject==='league'&&subjects.has('club'))cost+=.32
   // Tie-breaking adds variation without letting a poorly ranked clue win.
   return {c,support,matches,signature,cost:cost+Math.random()*.38}
  }).sort((a,b)=>a.cost-b.cost)
  const choice=scored[0]
  picked.push(choice.c[2]);const key=clueTextKey(choice.c[2]);usedText.set(key,(usedText.get(key)||0)+1);subjects.add(clueSubject(choice.c[1],choice.c[2]))
  if(choice.support){remaining=choice.matches;usedFacts.add(choice.signature)}
 }
 plan[p[1]]=picked
 return [p[0],p[1],p[2],...picked,p[6],p[7]]
}
const byName=new Map(pool.map(p=>[p[1],p]))
const byPos=Object.fromEntries(Object.keys(names).map(pos=>[pos,pool.filter(p=>p[0]===pos)]))
function poolFor(options){
 const o=normalizeOptions(options)
 const league=o.league==='all'?null:leagueMembership[o.league]
 return pool.filter(p=>(o.era==='all'||p[6]===o.era)&&(!o.legends||p[7]==='legend')&&(!league||league.has(p[1])))
}
function filtered(o){return o&&(o.era!=='all'||o.legends||o.league!=='all')}
function eligibleFormations(n,options){
 const players=poolFor(options)
 return draftFormations(options).filter(f=>Object.keys(names).every(pos=>players.filter(p=>p[0]===pos).length>=formationLayout(f).filter(p=>p===pos).length*n))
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
function balanced(players,size=11){
 const groups={legend:0,great:0,solid:0}
 let modern=0
 for(const p of players){
  if(!p||p[2]<=80)return false
  groups[p[7]]++
  if(p[6]==='modern')modern++
 }
 if(size===5)return modern>=Math.ceil(players.length*.25)&&modern<=Math.floor(players.length*.75)&&Object.values(groups).every(n=>n>=1)
 const n=players.length/size
 return modern>=4*n&&modern<=7*n&&groups.legend>=Math.ceil(2.5*n)&&groups.legend<=6*n&&groups.great>=Math.ceil(2.5*n)&&groups.solid>=n
}
function auctionHistory(g){
 const recent=cleanRecent(g?.recentPlayers)
 if(!g||g.phase==='lobby')return recent
 const current=g.order?.[g.log?.length-Number(g.sold)]
 const name=g.bags?.[current]?.[0]?.[1]
 return mergeRecent(recent,[...(g.log||[]).map(p=>playerHistoryId(p.name)),...(name?[playerHistoryId(name)]:[])])
}
function auctionHintHistory(g){
 const history={...(g?.hintHistory||{})}
 if(!g||g.phase==='lobby')return history
 const current=g.order?.[g.log?.length-Number(g.sold)],name=g.bags?.[current]?.[0]?.[1]
 const namesSeen=new Set([...(g.log||[]).map(p=>playerHistoryId(p.name)),...(g.exposedPlayers||[]),...(name?[playerHistoryId(name)]:[])])
 const keep=new Set(auctionHistory(g));for(const name of Object.keys(history))if(!keep.has(playerHistoryId(name)))delete history[name]
 for(const name of Object.keys(g.hintPlan||{}))if(namesSeen.has(playerHistoryId(name))){
  history[name]=[...(history[name]||[]).filter(h=>!g.hintPlan[name].includes(h)),...g.hintPlan[name]].slice(-9)
 }
 return history
}
function fresh(teams=['Team Alpha','Team Bravo'],duel=false,budget=100,formation='4-3-3',lobby=false,options={},previousHints=null,keepHints=false,previousGame=null){
 budget=Math.max(MIN_BUDGET,Math.min(MAX_BUDGET,budget))
 const settings=normalizeOptions(options),eligible=eligibleFormations(teams.length,settings)
 if(!eligible.includes(formation))formation=eligible[0]||(settings.format==='quick'?QUICK_FORMATION:'4-3-3')
 const hintPlan={},eligiblePool=poolFor(settings),recentPlayers=previousGame?auctionHistory(previousGame):cleanRecent(options.recentPlayers),
  hintHistory=previousGame?auctionHintHistory(previousGame):{},candidates=eligiblePool
 const available=Object.fromEntries(Object.keys(names).map(pos=>[pos,candidates.filter(p=>p[0]===pos)]))
 const shape=formationLayout(formation)
 const g={teams,hintPlan,hintHistory,recentPlayers,exposedPlayers:[],bags:{},order:[],log:[],bids:[],sold:false,revision:0,revealed:1,legacy:false,duel,linked:false,passed:null,opener:0,cursor:null,budget,started:false,formation,phase:lobby?'lobby':'auction',lobbyEnabled:lobby,settings,forcedPassUsed:teams.map(()=>0),wildcards:teams.map(()=>false),mysteryLots:settings.mystery?shuffled(Array.from({length:teams.length*shape.length},(_,i)=>i)).slice(0,Math.ceil(teams.length*shape.length/5)):[],deadline:0,pausedAt:null,reverse:null,marketVersion:null,marketCandidates:[],marketSignings:[],marketPlayers:null,marketCash:null,marketAllowance:null,marketOrder:[],marketLocked:[],marketTurn:null,marketDeadline:0,offers:[],trades:[],powerCards:null,powerBonus:null,protectedPlayers:[],simulation:null,kits:teams.map((_,i)=>i),reactionSeq:0,reactions:[]}
 if(lobby)resetLobbyRound(g)
 // Build a rotation-aware draw. Position counts remain fixed and recent
 // players are only reused if necessary to fill a position or balance the eras.
 const recentRank=new Map(recentPlayers.map((id,i)=>[id,i+1]))
 const rankByName=new Map(candidates.map(p=>[p[1],recentRank.get(playerHistoryId(p[1]))||0]))
 const rank=p=>rankByName.get(p[1])||0
 const count=teams.length*shape.length,needs=Object.fromEntries(Object.keys(names).map(pos=>[pos,shape.filter(p=>p===pos).length*teams.length]))
 let best=null
 for(let trial=0;trial<12;trial++){
  const parts={}
  for(const pos in names){
   const list=shuffled(available[pos]).sort((a,b)=>rank(a)-rank(b))
   const modern=list.filter(p=>p[6]==='modern'),classic=list.filter(p=>p[6]!=='modern')
   const n=needs[pos],lo=Math.max(0,n-classic.length),hi=Math.min(n,modern.length)
   const quota=Math.max(lo,Math.min(hi,Math.floor(n/2)))
   parts[pos]={modern,classic,n,lo,hi,quota}
  }
  // Adjust feasible quotas toward an even overall mix. Select the cheapest
  // marginal card, favouring unseen players over recently revealed ones.
  const entries=Object.values(parts),target=Math.round(count/2)
  let total=entries.reduce((sum,x)=>sum+x.quota,0)
  while(total!==target){
   const add=total<target,choices=entries.filter(x=>add?x.quota<x.hi:x.quota>x.lo)
   if(!choices.length)break
   choices.sort((a,b)=>{
    const delta=x=>add?rank(x.modern[x.quota])-rank(x.classic[x.n-x.quota-1]):rank(x.classic[x.n-x.quota])-rank(x.modern[x.quota-1])
    return delta(a)-delta(b)
   })
   choices[0].quota+=add?1:-1;total+=add?1:-1
  }
  for(const pos in names){
   const {modern,classic,n,quota}=parts[pos],selected=modern.slice(0,quota).concat(classic.slice(0,n-quota))
   const used=new Set(selected)
   g.bags[pos]=shuffled(selected).concat(shuffled(available[pos].filter(p=>!used.has(p))).sort((a,b)=>rank(a)-rank(b)))
  }
  g.order=['GK',...shuffled(shape.slice(0,-1)),...Array.from({length:teams.length-1},()=>shuffled(shape)).flat()]
  const picks=scheduled(g)
  if(picks.some(p=>!p))continue
  const modern=picks.filter(p=>p[6]==='modern').length,groups=new Set(picks.map(p=>p[7]))
  const mix=settings.era!=='all'?0:Math.abs(modern-count/2)*3+(filtered(settings)?0:(3-groups.size)*10+(!balanced(picks,shape.length)?25:0))
  const cost=picks.reduce((n,p)=>n+(rank(p)?10+rank(p)/100:0),0)+mix
  if(!best||cost<best.cost)best={cost,bags:{...g.bags},order:g.order}
  if(cost<=1.5)break
 }
 if(best){g.bags=best.bags;g.order=best.order}
 // Rank scheduled lots before reserves so generic wording cannot dominate the
 // actual auction. All candidates still receive a fixed plan for safe redraws.
 const ordered=scheduled(g),chosen=new Set(ordered),usedText=new Map(),planned=new Map()
 for(const p of ordered.concat(candidates.filter(p=>!chosen.has(p)))){
  if(!p)continue
  const prior=previousHints?.[p[1]]
  let card
  if(keepHints&&Array.isArray(prior)&&prior.length===3){
   hintPlan[p[1]]=prior.slice()
   card=[p[0],p[1],p[2],...prior,p[6],p[7]]
   for(const text of prior){const key=clueTextKey(text);usedText.set(key,(usedText.get(key)||0)+1)}
  }else card=drawPlayerHints(p,hintPlan,{[p[1]]:[...(hintHistory[p[1]]||[]).filter(h=>!prior?.includes(h)),...(prior||[])]},available[p[0]],usedText)
  planned.set(p[1],card)
 }
 for(const pos in names)g.bags[pos]=g.bags[pos].map(p=>planned.get(p[1])||p)
 return g
}
function createLobby(players,budget,options={},previousHints=null){
 if(['higher-lower','career-journey'].includes(options?.gameMode)){
  if(!roomSettings(players,budget))return null
  const g=fresh(teamNames([],players),true,budget,'4-3-3',true,{},previousHints)
  g.gameMode=options.gameMode;g.journeyTimer=normalizeJourneyTimer(options.journeyTimer);g.journeyRecent=cleanRecent(options.recentPlayers);g.quizSuddenDeath=options.gameMode==='higher-lower'&&options.suddenDeath===true;return g
 }
 if(!roomSettings(players,budget)||!eligibleFormations(players,options).length)return null
 return fresh(teamNames([],players),true,budget,'4-3-3',true,options,previousHints)
}
// Keep completed transactions in saved rooms. Replace ineligible unsold lots
// before exposing any hints, and never transfer bids to a different player.
function upgradeAuction(g){
 if(g.budget!==undefined){
  let changed=false
  // Discard any old tactical choices; never recalculate an already completed match.
  if(Object.hasOwn(g,'matchTactics')){delete g.matchTactics;changed=true}
  // Do not reintroduce wildcards in an old lobby or a fresh auction.
  if(g.settings?.wildcard&&(!g.log?.length&&!g.bids?.length||g.phase==='lobby')){g.settings.wildcard=false;changed=true}
  // Older rematches could leave candidate/signing arrays behind. Do not
  // touch completed results or active markets; discard stale market state
  // only while the next auction is still in progress.
  if(!g.gameMode&&['lobby','auction'].includes(g.phase)&&g.log?.length<g.order?.length&&
    (g.marketVersion!=null||g.marketPlayers!=null||g.marketCandidates?.length||g.marketSignings?.length||g.marketOrder?.length||g.marketTurn!=null||g.marketDeadline||g.marketCash!=null||g.marketAllowance!=null||g.marketLocked?.length||g.offers?.length||g.trades?.length)){
   Object.assign(g,{marketVersion:null,marketPlayers:null,marketCandidates:[],marketSignings:[],marketCash:null,marketAllowance:null,marketOrder:[],marketLocked:[],marketTurn:null,marketDeadline:0,offers:[],trades:[]});changed=true
  }
  // Old in-progress stealing markets end without further steals. Keep already
  // completed transactions and final ownership exactly as saved.
  if(g.phase==='market'&&g.marketVersion!==2){
   g.marketTurn=null;g.marketDeadline=0;g.marketOrder=[];g.phase='results';changed=true
  }
  for(const card of g.powerCards||[])if(card.kind==='shield'&&!card.used){
   card.kind='refund';card.protected=null;changed=true
  }
  if(changed)g.revision++
  if(changed)return true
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
 const skipped=playerHistoryId(b[0][1]);g.recentPlayers=mergeRecent(g.recentPlayers,[skipped]);g.exposedPlayers=mergeRecent(g.exposedPlayers,[skipped])
 // Try unused reserves first. Rotate the skipped card to the bottom.
 for(let k=slots;k<b.length;k++){
  picks[n]=b[k]
  if(!g.legacy&&!filtered(g.settings)&&!balanced(picks,draftSize(g.formation)))continue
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
  return {name,players,money,budgetStart:teamBudget(g,i),kit:g.kits?.[i]??i,playerInfo:players.map(signedPlayerInfo),...chemistrySummary(players,shape.length),open,naturalOpen,wildcardTargets,passesUsed,passesLeft:limit===null?null:Math.max(0,limit-passesUsed),wildcardUsed:!!g.wildcards?.[i],max:money-(shape.length-1)+players.length,rawScore:players.reduce((t,x)=>t+x.rating,0),score:players.reduce((t,x)=>t+effectiveRating(x),0)}
 })
 const lead=g.bids.at(-1)?.seat
 const bid=g.bids.at(-1)?.price??0,passed=passedSeats(g)
 const start=g.cursor??(lead!==undefined?(lead+1)%teams.length:passed.length?(passed.at(-1)+1)%teams.length:g.opener)
 const turn=!g.duel||g.sold||g.settings?.mode==='reverse'?null:nextBidder(teams,passed,lead,bid,start)
 const forcedBuy=g.duel&&!g.sold&&(g.phase||'auction')==='auction'&&g.settings?.mode!=='reverse'&&!bid&&turn!==null&&teams.filter(t=>t.open&&t.max>=1).length===1
 const canForcedRedraw=!!forcedBuy&&g.bags[pos].length>1
 const settings={...normalizeOptions(g.settings),wildcard:g.phase==='auction'&&!!g.settings?.wildcard,scaledHints:scaledHintsEnabled(g.budget,g.settings)},mystery=!g.sold&&g.mysteryLots?.includes(index)
 const hintLimit=g.sold?3:mystery?0:unlockedHints(bid,settings.mode,reversePrice(g,now),hintPrices(g.budget,settings))
 const shown=hintLimit
 const marketLocked=g.marketLocked||[]
 const marketTurn=g.marketTurn??null
 const result={...roomMeta(g),teams,settings,hintPrices:hintPrices(g.budget,settings),forcedBuy:!!forcedBuy,canForcedRedraw,lobby:lobbyView(g),chat:roomChatView(g),reactionSeq:g.reactionSeq||0,reactions:(g.reactions||[]).filter(r=>r&&r.lot===index+1&&Date.now()-r.at<4000),simulation:g.simulation||null,shootout:g.phase==='lobby'?shootoutView(g):null,availableFormations:g.phase==='lobby'?eligibleFormations(g.teams.length,settings):undefined,mystery:!!mystery,hintLimit,marketTurn,marketDeadline:g.marketDeadline||0,marketSeconds:MARKET_SECONDS,marketOrder:g.marketOrder||[],marketLocked,marketAllowance:g.marketAllowance||[],marketCandidates:g.marketCandidates||[],marketSignings:g.marketSignings||[],serverNow:now,paused:g.pausedAt!=null,pausedAt:g.pausedAt??null,deadline:g.deadline||0,reverse:g.reverse,price:reversePrice(g,now),offers:g.offers||[],trades:g.trades||[],formation:g.formation||'4-3-3',phase:g.phase||'auction',lobbyEnabled:!!g.lobbyEnabled,budget:g.budget,started:g.started,duel:!!g.duel,linked:!!g.linked,turn,passed,log:g.log,sold:g.sold,lot:index+1,pos,hints:g.phase==='lobby'||mystery?[]:p.slice(3,3+shown),bid,lead,rev:g.revision,done:count===g.order.length}
 const power=privatePower(g,result,role);if(power)result.power=power
 return result
}
function reversePrice(g,now=Date.now()){
 const r=g.reverse
 return r?Math.max(1,r.opening-r.step*Math.max(0,Math.floor(((g.pausedAt??now)-r.startedAt)/r.interval))):1
}
function resetClock(g,now=Date.now(),newLot=false){
 if(g.phase!=='auction'||g.sold){g.deadline=0;return}
 const timer=g.settings?.timer||0
 if(g.settings?.mode==='reverse'){
  if(newLot||!g.reverse){
   const opening=Math.max(1,Math.ceil(g.budget*.3)),step=Math.max(1,Math.ceil((opening-1)/12))
   g.reverse={opening,step,interval:2000,startedAt:now}
   g.revealed=unlockedHints(0,'reverse',opening,hintPrices(g.budget,g.settings))
   g.deadline=timer?now+Math.ceil((opening-1)/step)*2000+timer*1000:0
  }
 }else g.deadline=timer?now+timer*1000:0
}
function settle(g,pos,now=Date.now()){
 const [,name,rating]=g.bags[pos][0],bid=g.bids.at(-1),slot=bid.slot||pos
 if(slot!==pos){
  const at=g.order.findIndex((p,i)=>i>g.log.length&&p===slot)
  if(at<0)throw Error('No future wildcard slot')
  g.order[at]=pos;g.wildcards[bid.seat]=true
 }
 g.log.push({pos:slot,name,rating,seat:bid.seat,price:bid.price,...(slot!==pos?{naturalPos:pos,wildcard:true}:{})})
 g.recentPlayers=mergeRecent(g.recentPlayers,[playerHistoryId(name)]);g.exposedPlayers=mergeRecent(g.exposedPlayers,[playerHistoryId(name)])
 g.sold=true;g.revealed=3;g.deadline=0
 if(g.log.length===g.order.length&&g.settings?.market){
  openMarket(g,now)
 }
}
function openMarket(g,now=Date.now()){
 g.phase='market';g.marketVersion=2;g.marketPlayers=g.log.map(p=>({...p}));g.marketCash=g.teams.map(()=>0);g.offers=[];g.trades=[];g.marketSignings=[]
 g.marketAllowance=g.teams.map((_,i)=>teamBudget(g,i)-g.log.filter(p=>p.seat===i).reduce((sum,p)=>sum+p.price,0))
 g.marketOrder=g.teams.map((_,i)=>i).filter(i=>g.marketAllowance[i]>0).sort((a,b)=>g.marketAllowance[b]-g.marketAllowance[a]||a-b)
 const owned=new Set(g.log.map(p=>p.name)),positions=new Set(formationLayout(g.formation))
 const available=shuffled(poolFor(g.settings).filter(p=>!owned.has(p[1])&&positions.has(p[0])).map(p=>({pos:p[0],name:p[1],rating:p[2],price:freeAgentPrice(p[2],g.budget)})))
 const picked=[],chosen=new Set()
 const add=p=>{if(p&&!chosen.has(p.name)&&picked.length<10){picked.push(p);chosen.add(p.name)}}
 const useful=(p,seat)=>g.marketPlayers.some(give=>give.seat===seat&&isFreeAgentUpgrade(give,p,g.marketAllowance[seat]))
 // Give every cash-eligible manager a chance at an affordable upgrade where
 // the remaining filtered player pool permits it, then diversify positions.
 for(const seat of g.marketOrder){
  if(picked.some(p=>useful(p,seat)))continue
  add(available.find(p=>!chosen.has(p.name)&&useful(p,seat)))
 }
 for(const pos of shuffled([...positions]))if(!picked.some(p=>p.pos===pos)){
  add(available.find(p=>p.pos===pos&&!chosen.has(p.name)&&g.marketOrder.some(seat=>useful(p,seat)))||available.find(p=>p.pos===pos&&!chosen.has(p.name)))
 }
 for(const p of available.filter(p=>g.marketOrder.some(seat=>useful(p,seat))))add(p)
 for(const p of available)add(p)
 g.marketCandidates=shuffled(picked);g.marketLocked=[];g.marketTurn=null;nextMarketTurn(g,now)
}
function marketMoves(g,seat){
 const cash=g.marketAllowance?.[seat]||0
 if(cash<=0)return []
 return g.marketPlayers.filter(p=>p.seat===seat).flatMap(give=>(g.marketCandidates||[]).filter(want=>isFreeAgentUpgrade(give,want,cash)).map(want=>({give,want,fee:want.price})))
}
function nextMarketTurn(g,now=Date.now()){
 while(g.marketOrder.length){
  const seat=g.marketOrder.shift()
  if(marketMoves(g,seat).length){g.marketTurn=seat;g.marketDeadline=now+MARKET_SECONDS*1000;return}
 }
 g.marketTurn=null;g.marketDeadline=0;g.phase='results'
}
function marketAction(g,role,m,now){
 if(g.marketDeadline&&now>=g.marketDeadline){advanceClock(g,now);return 'Your market turn expired. Check the latest state.'}
 const seat=role<0?(g.linked?0:m.seat):role
 if(g.marketVersion!==2||!['marketSign','marketPass'].includes(m.type))return 'Only free-agent signings are allowed.'
 if(seat!==g.marketTurn||!Number.isInteger(seat)||m.seat!==seat)return 'Wait for your free-agent turn.'
 if(m.type==='marketPass'){nextMarketTurn(g,now);return}
 let o;try{o=JSON.parse(m.name)}catch{return 'Invalid signing.'}
 if(!o)return 'Choose a player to replace.'
 const move=marketMoves(g,seat).find(x=>x.give.name===o.give&&x.want.name===o.want)
 if(!move)return 'Choose an affordable free agent with a higher rating in the same position.'
 const {give,want,fee}=move,at=g.marketPlayers.indexOf(give)
 g.marketPlayers[at]={...want,seat,freeAgent:true}
 g.marketCash[seat]-=fee
 g.marketCandidates=g.marketCandidates.filter(p=>p.name!==want.name)
 g.marketSignings.push({seat,give:give.name,want:want.name,cash:fee,gain:effectiveRating(want)-effectiveRating(give),pos:want.pos})
 nextMarketTurn(g,now)
}
function advanceClock(g,now=Date.now()){
 if(g.gameMode==='higher-lower')return quizClock(g,now)
 if(g.gameMode==='career-journey')return journeyClock(g,now)
 if(g.phase==='market'&&g.marketVersion===2){
  if(!g.marketDeadline){g.marketDeadline=now+MARKET_SECONDS*1000;g.revision++;return true}
  if(now<g.marketDeadline)return false
  nextMarketTurn(g,now);g.revision++;return true
 }
 if(g.phase!=='auction'||g.sold||g.pausedAt!=null)return false
 if(g.settings?.mode==='reverse'&&(!g.deadline||now<g.deadline)){
  const limit=unlockedHints(0,'reverse',reversePrice(g,now),hintPrices(g.budget,g.settings))
  if(limit>(g.revealed||1)){g.revealed=limit;g.revision++;return true}
 }
 if(!g.deadline||now<g.deadline)return false
 const s=view(g,undefined,now)
 if(g.settings?.mode==='reverse'){
  const n=g.teams.length,seat=Array.from({length:n},(_,i)=>(g.opener+i)%n).find(i=>s.teams[i].naturalOpen)
  if(seat===undefined)return false
  g.bids=[{seat,price:1}];g.started=true;settle(g,s.pos,now);g.revision++;return true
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
 if(role===-2)return 'Spectators can watch but cannot control the game.'
 if(['transferHost','restartVote'].includes(m?.type))return roomAction(g,role,m,now)

 if(['lobbyReady','lobbyChat','lobbyReact'].includes(m?.type))return lobbyAction(g,role,m,now)
 if(['roomChat','roomReact'].includes(m?.type))return roomChatAction(g,role,m,now)
 if(m?.type==='start'&&g.phase==='lobby'&&roomHost(g,role)&&(!m.ready||!lobbyData(g).ready.every(Boolean)))return 'Every manager must connect and mark themselves ready.'
 if(m?.type==='react')return reactToBid(g,role,m,now)
 if(m&&['shootInvite','shootAccept','shootCancel','shootPick','shootNext'].includes(m.type))return shootoutAction(g,role,m)
 if(g.gameMode==='higher-lower')return quizAction(g,role,m||{},now)
 if(g.gameMode==='career-journey')return journeyAction(g,role,m||{},now)
 if(!m||!['bid','name','undo','sell','next','skip','reset','hint','pass','mode','budget','configure','formation','start','claim','offer','acceptTrade','rejectTrade','cancelTrade','finishMarket','steal','marketSign','marketPass','power','simulate','kit','pause','resume'].includes(m.type))return 'Unknown action'
 if(['budget','configure'].includes(m.type)&&!roomHost(g,role))return 'Only the room owner can set the budget.'
 if(g.duel){
  if(!(role===-1||Number.isInteger(role)&&role>0&&role<g.teams.length)||['sell','skip','undo'].includes(m.type))return 'The game runs this auction.'
  if(!roomHost(g,role)&&['reset','mode'].includes(m.type))return 'Only the room owner can restart.'
  if(['name','bid','pass','claim','kit'].includes(m.type)&&((role>=0&&m.seat!==role)||(role===-1&&g.linked&&m.seat!==0)))return 'That is your opponent’s team.'
 }else{
  if(m.type==='pass')return 'Passing is available in manager mode.'
  if(role!==-1&&(!['bid','name','kit'].includes(m.type)||m.seat!==role))return 'Only the auctioneer can do that.'
 }
 if(m.rev!==g.revision)return 'The room changed. Check the latest state.'
 if(m.type==='pause'||m.type==='resume'){
  if(!roomHost(g,role))return 'Only the host can pause or resume the auction.'
  if(g.phase!=='auction'||g.log.length===g.order.length)return 'Pause is available during an active auction.'
  if(m.type==='pause'){
   if(g.pausedAt!=null)return 'The auction is already paused.'
   g.pausedAt=now
  }else{
   if(g.pausedAt==null)return 'The auction is not paused.'
   const elapsed=Math.max(0,now-g.pausedAt)
   if(g.deadline)g.deadline+=elapsed
   if(g.reverse&&!g.sold)g.reverse.startedAt+=elapsed
   g.pausedAt=null
  }
  g.revision++;return
 }
 if(g.pausedAt!=null&&!['name','kit','reset','mode'].includes(m.type))return 'The host paused the auction. Wait for it to resume.'
 if(m.type==='power')return powerAction(g,role,m)
 if(m.type==='kit'){
  const seat=m.seat,k=Number(m.amount)
  if(g.phase==='simulation'||!Number.isInteger(seat)||seat<0||seat>=g.teams.length||!Number.isInteger(m.amount)||k<0||k>=kitPalette.length)return 'Choose a valid team and kit color.'
  if(!g.kits)g.kits=g.teams.map((_,i)=>i)
  g.kits[seat]=k;g.revision++;return
 }
 if(m.type==='simulate'){
  if(!roomHost(g,role)||g.phase==='market'||g.phase==='simulation'||g.log.length!==g.order.length)return 'Only the host can simulate after all XIs and transfers are complete.'
  g.simulation=prepareMatchSimulation(g);g.phase='simulation';g.revision++;return
 }
 if(g.phase==='simulation'&&m.type!=='reset')return 'Restart the game for another auction.'

 if(['offer','acceptTrade','rejectTrade','cancelTrade','finishMarket','steal','marketSign','marketPass'].includes(m.type)){
  if(g.phase!=='market')return 'The transfer market is not open.'
  const error=marketAction(g,role,m,now);if(error)return error
  g.revision++;return
 }
 if(g.phase==='market'&&!['name','reset'].includes(m.type))return 'Finish the transfer market first.'
 if(['formation','start'].includes(m.type)){
  if(!roomHost(g,role))return 'Only the host can choose the formation and start.'
  if(g.phase!=='lobby')return 'The formation is locked during the auction.'
  if(m.ready!==true)return 'Wait until all managers have joined.'
  if(m.type==='formation'){
   if(g.settings?.randomFormation)return 'The formation will be drawn randomly.'
   if(!eligibleFormations(g.teams.length,g.settings).includes(m.name))return 'Choose an available formation.'
   if(m.name===g.formation)return
   const prior=g.lobbyState;Object.assign(g,fresh(g.teams,true,g.budget,m.name,true,g.settings,g.hintPlan,true,g),{linked:g.linked,revision:g.revision,kits:g.kits});resetLobbyRound(g,prior)
  }else{
   if(g.settings?.randomFormation){
    const shape=shuffled(eligibleFormations(g.teams.length,g.settings))[0]
    Object.assign(g,fresh(g.teams,true,g.budget,shape,true,g.settings,g.hintPlan,true,g),{linked:g.linked,revision:g.revision,kits:g.kits})
   }
   g.settings.wildcard=false;g.shootout=null;g.phase='auction';dealPowerCards(g);resetClock(g,now,true)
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
  if(!Number.isSafeInteger(m.amount)||m.amount<MIN_BUDGET||m.amount>MAX_BUDGET)return 'Choose a whole amount from €30M to €999M.'
  if(m.seat===g.teams.length)g.budget=m.amount
  else Object.assign(g,fresh(teamNames(g.teams,m.seat),true,m.amount,'4-3-3',false,{},g.hintPlan,false,g),{revision:g.revision})
 }else if(m.type==='budget'){
  if(g.started||g.settings?.mode==='reverse'&&g.phase!=='lobby')return 'Start a new auction to change the budget.'
  if(!Number.isSafeInteger(m.amount)||m.amount<MIN_BUDGET||m.amount>MAX_BUDGET)return 'Choose a whole amount from €30M to €999M.'
  g.budget=m.amount;if(g.phase==='lobby')resetLobbyRound(g)
 }else if(m.type==='name'){
  let n=String(m.name||'').trim().replace(/\s+/g,' ')
  if(!n||n.length>18||g.teams.some((name,i)=>i!==m.seat&&name.toLowerCase()===n.toLowerCase()))return 'Choose a distinct name of 1–18 characters.'
  g.teams[m.seat]=n
 }else if(m.type==='reset'||m.type==='mode'){
  const change=m.type==='mode',prior=g.lobbyState,kits=g.kits?.slice()
  g.restartVotes=g.teams.map(()=>false);if(change)g.hostSeat=0
  g.shootout=null
  Object.assign(g,fresh(change?g.teams.slice(0,2):g.teams,change?!g.duel:!!g.duel,g.budget,change?'4-3-3':g.formation||'4-3-3',!change&&!!g.lobbyEnabled,change?{}:g.settings,g.hintPlan,false,g),{revision:g.revision,linked:!change&&!!g.linked});if(kits&&!change)g.kits=kits;if(g.lobbyEnabled)resetLobbyRound(g,prior)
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
    if(s.bid)settle(g,s.pos,now)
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
  g.bids=[{seat:m.seat,price,slot}];settle(g,s.pos,now);g.started=true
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
  if(g.duel&&nextBidder(s.teams,s.passed,m.seat,price,g.cursor)===null)settle(g,s.pos,now)
 }else if(m.type==='sell'){
  if(!s.bid)return 'Enter a bid first.'
  settle(g,s.pos,now)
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
 const types=['scout','budget','refund']
 let deck=[]
 g.powerCards=g.teams.map(()=>{if(!deck.length)deck=shuffled(types);return {kind:deck.pop(),used:false,hint:null,protected:null}})
 g.powerBonus=g.teams.map(()=>0)
 g.protectedPlayers=[]
}
// Guaranteed cash is smaller than conditional cashback. Scouting combines
// private information with a smaller cash bonus so it is not eclipsed by cash.
function powerBudgetAmount(budget,kind='budget'){return Math.max(1,Math.round(budget*({budget:.05,scout:.03,refund:.07}[kind]||.05)))}
function teamBudget(g,i){return g.budget+(g.powerBonus?.[i]||0)}
function privatePower(g,s,role){
 if(role===undefined||!g.powerCards)return null
 const i=partySeat(role),card=g.powerCards[i]
 if(!card)return null
 const owned=s.teams[i]?.players||[]
 const available=g.phase==='auction'&&g.pausedAt==null&&!card.used&&(card.kind==='scout'?!s.sold&&s.hintLimit<3&&s.teams[i]?.open:card.kind==='budget'?!s.done:card.kind==='refund'?owned.length>0&&!s.done:false)
 const hint=card.hint&&g.phase==='auction'&&!s.sold&&card.hint.lot===s.lot&&card.hint.player===g.bags[s.pos][0][1]?card.hint.text:null
 return {kind:card.kind,used:card.used,available,hint,protected:card.protected,bonus:['budget','scout'].includes(card.kind)?powerBudgetAmount(g.budget,card.kind):null,cashbackCap:card.kind==='refund'?powerBudgetAmount(g.budget,'refund'):null}
}
function powerAction(g,role,m){
 const seat=partySeat(role),card=g.powerCards?.[seat]
 if(!card||card.used||g.phase!=='auction')return 'Your power card is not available.'
 const s=view(g),p=privatePower(g,s,role)
 if(!p?.available)return 'Your power card cannot be used right now.'
 if(card.kind==='scout'){
  if(m.amount!==s.lot||s.hintLimit>=3||s.sold)return 'The lot changed or all clues are unlocked.'
  const player=g.bags[s.pos][0]
  card.hint={lot:s.lot,player:player[1],text:player.slice(3+s.hintLimit,6).join(' · ')}
  g.powerBonus[seat]+=p.bonus
 }else if(card.kind==='budget'){
  g.powerBonus[seat]+=p.bonus
 }else{
  const player=g.log.find(x=>x.seat===seat&&x.name===m.name)
  if(!player)return 'Choose a signed player from your own XI.'
  if(card.kind==='refund')g.powerBonus[seat]+=Math.min(powerBudgetAmount(g.budget,'refund'),player.price)
 }
 card.used=true;g.revision++
}

// Match model: a bounded, stochastic football game, not a real-world forecast.
// Chemistry is based on selected senior club histories and international teams.
// We deliberately do not imply players were teammates at the same time.
const allMatchData=[...matchData,...modernMatchData]
const matchCareer=new Map(allMatchData.map(([name,nation,clubs])=>[name,{nation,clubs:new Set(clubs.split('|'))}]))
// Canonical aliases present in our two curated datasets. Do not merge clubs
// on a generic fuzzy name (e.g. Al Ahli and Al-Ahli refer to different clubs here).
const chemistryClubAliases={'Hamburg':'Hamburger SV','PSV':'PSV Eindhoven','Stuttgart':'VfB Stuttgart','West Ham':'West Ham United','Al-Gharafa':'Al Gharafa','Newell’s Old Boys':"Newell's Old Boys"}
const chemistryClubName=club=>chemistryClubAliases[club]||club
const chemistryCareer=new Map([...matchCareer].map(([name,p])=>[name,{nation:p.nation,clubs:new Set([...p.clubs].map(chemistryClubName))}]))
for(const [name,,,clubPath] of journeys){
 const record=chemistryCareer.get(name)
 if(record&&typeof clubPath==='string')for(const club of clubPath.split('|'))if(club)record.clubs.add(chemistryClubName(club))
}
// A link is independent of the dates of the club spells or international
// careers. A club link and a nationality link have equal value; both count
// 1.5 rather than 2, and each player has a capped contribution.
function chemistrySummary(players,size=players.length){
 const strength=players.map(()=>0),target=size<=5?2:3
 let clubLinks=0,nationLinks=0,doubleLinks=0,pairs=0
 for(let i=0;i<players.length;i++)for(let j=i+1;j<players.length;j++){
  pairs++
  const a=chemistryCareer.get(players[i].name),b=chemistryCareer.get(players[j].name)
  if(!a||!b)continue
  const club=[...a.clubs].some(c=>b.clubs.has(c)),nation=!!a.nation&&a.nation===b.nation
  if(club)clubLinks++;if(nation)nationLinks++;if(club&&nation)doubleLinks++
  const weight=club&&nation?1.5:club||nation?1:0
  strength[i]+=weight;strength[j]+=weight
 }
 const chemistry=size?Math.round(100*strength.reduce((n,v)=>n+Math.min(1,v/target),0)/size):0
 return {chemistry,clubLinks,nationLinks,doubleLinks,pairs,connectedPlayers:strength.filter(x=>x>0).length}
}

const simClamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x))
const simRound=(x,places=1)=>Number(x.toFixed(places))
// Only signed players are exposed in the room view. Metadata is independently
// derived from the fixed roster and does not expose unsold bags or clues.
function signedPlayerInfo(p){
 const record=byName.get(p.name),career=chemistryCareer.get(p.name)
 const natural=p.naturalPos||record?.[0]||p.pos
 return {name:p.name,naturalPos:natural,tier:record?.[7]||null,nation:career?.nation||null,clubs:career?[...career.clubs]:[],penalty:0}
}
function legacyMatchProfiles(g){
 const players=g.marketPlayers||g.log
 return g.teams.map((name,i)=>{
  const formation=g.formation||'4-3-3',shape=formations[formation]||formations['4-3-3']
  const xi=players.filter(p=>p.seat===i).map(p=>{
   const natural=p.naturalPos||byName.get(p.name)?.[0]||p.pos,penalty=positionPenalty(natural,p.pos)
   return {...p,naturalPos:natural,penalty,effective:legacyEffectiveRating(p)}
  }),remaining=xi.slice(),rows=shape.map(row=>row.map(pos=>{
   const at=remaining.findIndex(p=>p.pos===pos);return at<0?null:remaining.splice(at,1)[0]
  })),mean=list=>list.reduce((n,p)=>n+(p?.effective||35),0)/Math.max(1,list.length)
  const [attack,midfield,back,keeper]=rows.map(mean)
  let clubLinks=0,nationLinks=0,both=0,pairs=0
  for(let a=0;a<xi.length;a++)for(let b=a+1;b<xi.length;b++){
   pairs++
   const A=matchCareer.get(xi[a].name),B=matchCareer.get(xi[b].name)
   if(!A||!B)continue
   const club=[...A.clubs].some(c=>B.clubs.has(c)),nation=A.nation===B.nation
   if(club)clubLinks++;if(nation)nationLinks++;if(club&&nation)both++
  }
  // A club link counts more than a national link; a pair with both is capped at 1.
  const chemistry=pairs?Math.round(100*(clubLinks*.8+nationLinks*.6-both*.4)/pairs):0
  const positionFit=Math.round(100*simClamp(1-xi.reduce((n,p)=>n+p.penalty,0)/(draftSize(formation)*12),0,1))
  return {seat:i,name,formation,attack:simRound(attack),midfield:simRound(midfield),defense:simRound(back*.76+keeper*.24),keeper:simRound(keeper),chemistry,clubLinks,nationLinks,pairs,positionFit,overall:simRound(xi.reduce((n,p)=>n+p.rating,0)/Math.max(1,xi.length)),effectiveOverall:simRound(mean(xi)),front:shape[0].length,mid:shape[1].length,back:shape[2].length,
   roster:xi.map(({name,pos,naturalPos,rating,effective,penalty})=>({name,pos,naturalPos,rating,effective,penalty}))}
 })
}
// New results use raw ratings and distinct outfield-defence and keeper lines.
// Legacy wildcard signings remain attached to their saved role, with no OVR deduction.
function matchProfiles(g){
 const players=g.marketPlayers||g.log
 return g.teams.map((name,seat)=>{
  const formation=g.formation||'4-3-3',shape=formations[formation]||formations['4-3-3']
  const roster=players.filter(p=>p.seat===seat).map(p=>({name:p.name,pos:p.pos,rating:p.rating,effective:p.rating}))
  const remaining=roster.slice(),rows=shape.map(row=>row.map(pos=>{
   const at=remaining.findIndex(p=>p.pos===pos);return at<0?null:remaining.splice(at,1)[0]
  })),mean=list=>simRound(list.reduce((n,p)=>n+(p?.rating??35),0)/Math.max(1,list.length))
  const [attack,midfield,defense,keeper]=rows.map(mean)
  return {seat,name,formation,attack,midfield,defense,keeper,...chemistrySummary(roster,shape.flat().length),overall:mean(roster),effectiveOverall:mean(roster),front:shape[0].length,mid:shape[1].length,back:shape[2].length,roster}
 })
}
// Formation affects how each line's quality translates to chances, e.g.
// extra midfield bodies or thin defence. No post-auction tactic modifiers.
function matchFactors(a,b){
 const midfieldEdge=simClamp((a.midfield-b.midfield)*.035,-.65,.65)
 const shape=simClamp((a.front-b.back+1)*.09+(a.mid-b.mid)*.08+(4-b.back)*.08+(a.front-2)*(a.attack-b.defense)*.012+(a.mid-3)*(a.midfield-b.midfield)*.012,-.4,.4)
 const components=[
  {key:'attack',label:'Attack vs defence',value:simClamp((a.attack-b.defense)*.065,-.95,.95)},
  {key:'midfield',label:'Midfield quality',value:midfieldEdge},
  {key:'chemistry',label:'Club & national links',value:simClamp((a.chemistry-b.chemistry)*.014,-.55,.55)},
  {key:'shape',label:'Formation matchup',value:shape}
 ]
 const lambda=simClamp(1.4+components.reduce((sum,c)=>sum+c.value,0),.35,3.4)
 const control=simClamp((a.midfield-b.midfield)*.85+(a.mid-b.mid)*3+(a.chemistry-b.chemistry)*.09,-19,19)
 return {lambda,control,components}
}
// Retained seed manifest for archived animated-match tests and future use.
function prepareAnimatedMatchSimulation(g,rng=Math.random){
 const profiles=legacyMatchProfiles(g),fixtures=[];
 for(let a=0;a<profiles.length;a++)for(let b=a+1;b<profiles.length;b++){
  const seed=(Math.floor(rng()*4294967296)>>>0)||1;
  fixtures.push({a,b,seed,factors:[matchFactors(profiles[a],profiles[b]).components,matchFactors(profiles[b],profiles[a]).components]});
 }
 return {version:3,engine:'hd2d-1',format:g.formation===QUICK_FORMATION?'Quick Draft':'Classic XI',profiles,fixtures};
}
// The authority resolves each seeded fixture once and persists the compact
// report. Clients cannot submit outcomes or reroll on refresh.
function prepareMatchSimulation(g,rng=Math.random){
 const profiles=matchProfiles(g),fixtures=[]
 for(let a=0;a<profiles.length;a++)for(let b=a+1;b<profiles.length;b++)fixtures.push({a,b,seed:(Math.floor(rng()*4294967296)>>>0)||1})
 return headlessLeague(profiles,fixtures,g.formation===QUICK_FORMATION?'Quick Draft':'Classic XI')
}
function simulateMatches(g,rng=Math.random){
 const profiles=legacyMatchProfiles(g),table=profiles.map(p=>({seat:p.seat,played:0,w:0,d:0,l:0,gf:0,ga:0,pts:0})),fixtures=[]
 const roll=(lo,hi)=>lo+Math.floor(rng()*(hi-lo+1))
 function play(a,b,f,poss){
  const expectedShots=simClamp(11+(poss-50)*.15+(f.lambda-1.4)*2,5,19)
  const shots=simClamp(Math.round(expectedShots+roll(-3,3)),4,24)
  const quality=simClamp(f.lambda/expectedShots,.045,.25)
  const targetChance=simClamp(.36+(a.attack-87)*.006+(a.chemistry-b.chemistry)*.001,.27,.56)
  let onTarget=0,goals=0
  const scorers=[]
  function scorer(){
   const weighted=a.roster.filter(p=>p.pos!=='GK').map(p=>({name:p.name,w:Math.max(1,p.effective-55)*({ST:5,LW:3.6,RW:3.6,CM:1.8,CB:.6,LB:.7,RB:.7}[p.pos]||1)}))
   let r=rng()*weighted.reduce((sum,p)=>sum+p.w,0)
   for(const p of weighted){r-=p.w;if(r<0)return p.name}
   return weighted.at(-1)?.name||'Unknown'
  }
  for(let i=0;i<shots;i++)if(rng()<targetChance){onTarget++;if(rng()<Math.min(.85,quality/targetChance)){goals++;scorers.push(scorer())}}
  return {possession:poss,shots,onTarget,goals,xg:simRound(shots*quality,2),scorers}
 }
 function explanation(A,B,sa,sb,fa,fb){
  const diff=sa.goals-sb.goals,win=diff>0?A:B,lose=diff>0?B:A,w=diff>0?sa:sb,l=diff>0?sb:sa
  const wf=diff>0?fa:fb,lf=diff>0?fb:fa
  if(!diff)return [
   'The teams finished level at '+sa.goals+'–'+sb.goals+'.',
   sa.xg===sb.xg?'Both created the same modeled chance quality.':(sa.xg>sb.xg?A.name:B.name)+' created more expected goals, but did not turn that advantage into a win.',
   'Shot accuracy: '+sa.onTarget+'/'+sa.shots+' vs '+sb.onTarget+'/'+sb.shots+' on target.'
  ]
  const out=[]
  if(w.xg<l.xg)out.push('Upset: '+win.name+' won despite fewer expected goals ('+w.xg.toFixed(2)+' vs '+l.xg.toFixed(2)+'). Chance conversion and saves outweighed the modeled advantage.')
  else out.push(win.name+' created '+w.xg.toFixed(2)+' expected goals vs '+l.xg.toFixed(2)+' and scored '+w.goals+' times.')
  const edges=wf.components.map((c,i)=>({...c,edge:c.value-lf.components[i].value})).filter(c=>c.edge>.06).sort((a,b)=>b.edge-a.edge)
  const details={
   attack:()=>win.name+' had the stronger attack-versus-defence matchup ('+win.attack+' attack vs '+lose.defense+' defence; opponent '+lose.attack+' vs '+win.defense+').',
   midfield:()=>win.name+' had the midfield quality edge ('+win.midfield+' vs '+lose.midfield+'), helping create chances.',
   chemistry:()=>win.name+' benefited from stronger club and national-team links ('+win.chemistry+'% vs '+lose.chemistry+'%).',
   shape:()=>win.name+' benefited from the '+win.formation+' vs '+lose.formation+' positional matchup.'
  }
  for(const c of edges.slice(0,2))out.push(details[c.key]())
  if(win.positionFit>lose.positionFit&&lose.roster.some(p=>p.penalty))out.push(lose.name+' lost effectiveness through out-of-position players; position fit '+lose.positionFit+'% vs '+win.positionFit+'%.')
  if(w.onTarget-w.goals<l.onTarget-l.goals)out.push(win.name+' made '+(l.onTarget-l.goals)+' saves, compared with '+(w.onTarget-w.goals)+' for '+lose.name+'.')
  if(!edges.length||w.xg<=l.xg)out.push('Finishing varied in the simulation: '+w.goals+' goals from '+w.onTarget+' shots on target vs '+l.goals+' from '+l.onTarget+'.')
  return out
 }
 for(let a=0;a<profiles.length;a++)for(let b=a+1;b<profiles.length;b++){
  const A=profiles[a],B=profiles[b],fa=matchFactors(A,B),fb=matchFactors(B,A)
  const possession=simClamp(Math.round(50+fa.control+roll(-4,4)),30,70)
  const sa=play(A,B,fa,possession),sb=play(B,A,fb,100-possession),x=sa.goals,y=sb.goals
  sa.saves=sb.onTarget-y;sb.saves=sa.onTarget-x
  fixtures.push({a,b,x,y,xa:sa.xg,xb:sb.xg,stats:[sa,sb],factors:[fa.components,fb.components],reasons:explanation(A,B,sa,sb,fa,fb)})
  for(const [i,f,ag] of [[a,x,y],[b,y,x]]){const t=table[i];t.played++;t.gf+=f;t.ga+=ag;if(f>ag){t.w++;t.pts+=3}else if(f===ag){t.d++;t.pts++}else t.l++}
 }
 table.sort((a,b)=>b.pts-a.pts||(b.gf-b.ga)-(a.gf-a.ga)||b.gf-a.gf)
 const top=table[0],winners=table.filter(t=>t.pts===top.pts&&t.gf-t.ga===top.gf-top.ga&&t.gf===top.gf).map(t=>t.seat)
 return {version:2,profiles,fixtures,table,winners}
}
