const paths={
help:'<circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 1 1 5 2.2c-1.4 1-2 1.1-2 2.6m0 3h.01"/>',
invite:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20v-1a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5v1M19 7v7m-3.5-3.5h7"/>',
copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M4 16q-1 0-1-2V5q0-2 2-2h9q2 0 2 2"/>',
gavel:'<path d="m9 5 4-4 10 10-4 4zm-4 6 4-4m5 5-10 10-3-3 10-10M12 21h10"/>',
edit:'<path d="m4 16-1 5 5-1L21 7l-4-4zm10-10 4 4"/>',
undo:'<path d="M3 4v7h7M4 10a9 9 0 1 1 1 8"/>',
next:'<path fill="currentColor" d="m5 5 10 7-10 7z"/><path d="M19 5v14"/>',
plus:'<path d="M12 5v14M5 12h14"/>',
bulb:'<path d="M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9zm1 3h4m-3 2h2"/>',
pause:'<path d="M9 5v14M15 5v14"/>',
play:'<path d="m8 5 12 7-12 7Z"/>',
clock:'<path d="M3 4v6h6M4 9a9 9 0 1 1 0 7m8-9v6l4 2"/>',
close:'<path d="m5 5 14 14M19 5 5 19"/>',
users:'<circle cx="9" cy="8" r="3"/><path d="M2 20v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1M16 5q6 3 0 6m2 4q4 0 4 5"/>',
cup:'<path d="M6 3h12v6Q18 16 12 16T6 9ZM6 5H2q0 8 5 7M18 5h4q0 8-5 7m-5 4v5m-5 0h10"/>',
pitch:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M12 5v14M2 10h3v4H2m20-4h-3v4h3"/><circle cx="12" cy="12" r="3"/>',
shield:'<path d="M12 2 21 6v6q0 6-9 10-9-4-9-10V6zM8 12l3 3 5-6"/>',
wallet:'<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10V5l13-3v4m5 5h-5v4h5"/>'
}
function icon(k){return '<svg class="ico" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" fill="none" aria-hidden="true">'+paths[k]+'</svg>'}
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
function crest(i){
 return `<svg class="crest" style="${teamKitStyle(i)}" viewBox="0 0 50 54" aria-hidden="true"><path d="M25 2 46 9 44 31Q42 42 25 51 8 42 6 31L4 9Z" fill="var(--team)" stroke="var(--team)" stroke-width="2"/><path d="M25 5 43 11 41 30Q39 40 25 47 11 40 9 30L7 11Z" fill="#131d1b"/><path fill="var(--team)" d="${i?'M10 14L25 22 40 14 36 22 25 29 14 22ZM14 25 25 32 36 25 32 34 25 40 18 34ZM21 15 25 10 29 15 25 18Z':'M29 8 13 29 23 28 20 42 37 20 27 21Z'}"/></svg>`
}
function shirt(i,filled){
 return `<svg class="shirt" aria-hidden="true" viewBox="0 0 52 45"><path fill="url(#kit${i})" stroke="var(--team)" stroke-width=".9" stroke-linejoin="round" d="M18 3 10 6 2 17 11 23 14 19 13 42H39L38 19 41 23 50 17 42 6 34 3Q26 12 18 3Z"/><path d="M18 3Q26 15 34 3M5 14 13 20M39 20 47 14" stroke="#fff" stroke-opacity=".55" stroke-width="1.6" fill="none"/><path d="M10 7 14 11 14 21 11 23 15 14ZM42 7 38 11 38 21 41 23 37 14Z" fill="#000" opacity=".25"/><path d="M14 38H38M21 10V37M31 10V37" stroke="#fff" stroke-width="3" opacity=".07"/><text x="26" y="31" text-anchor="middle" fill="white" font-family="Arial" font-size="${filled?14:18}" font-weight="900">${filled||'?'}</text></svg>`
}
function activeManager(i){
 if(state.phase==='market')return state.marketTurn===i
 if(state.phase!=='auction'||!state.duel||state.sold||state.paused)return false
 return state.settings?.mode==='reverse'?state.teams[i].open&&state.teams[i].max>=livePrice():state.turn===i
}
function teamKitStyle(i){
 const [,team,light,shade,rgb]=kitPalette[state?.teams?.[i]?.kit]||kitPalette[i]||kitPalette[0]
 return '--team:'+team+';--light:'+light+';--shade:'+shade+';--rgb:'+rgb
}
function teamAuctionStatus(i){
 const t=state.teams[i]
 if(state.phase==='market')return state.marketTurn===i?{text:'Free-agent turn',dim:false}:{text:'Waiting',dim:false}
 if(state.paused)return {text:'Auction paused',dim:false}
 if(state.sold||state.done||state.phase!=='auction')return {text:t.players.length===draftSize(state.formation)?'Squad complete':'Lineup',dim:false}
 if(t.players.length===draftSize(state.formation))return {text:'Squad complete',dim:true}
 const reverse=state.settings?.mode==='reverse',need=reverse?livePrice():(state.bid||0)+1
 if(!reverse&&state.lead===i)return {text:'Leading bid',dim:false}
 const passed=Array.isArray(state.passed)?state.passed:state.passed==null?[]:[state.passed]
 if(!reverse&&passed.includes(i))return {text:'Passed this lot',dim:true}
 if(!t.open)return {text:'Position filled',dim:true}
 if(t.max<need)return {text:reverse?'Price too high':'Bid limit reached',dim:true}
 if(activeManager(i))return {text:reverse?'Ready to claim':ownsTeam(i)&&state.linked?'Your turn':'Bidding turn',dim:false}
 return {text:'Eligible',dim:false}
}
let squadViewRoom=null,squadViews={},squadRailOffset=0
function currentSquadView(i){return squadViews[i]||(typeof matchMedia==='function'&&matchMedia('(max-width: 600px)').matches?'list':'pitch')}
function teamInfo(t,p){return t.playerInfo?.find(x=>x.name===p?.name)||{name:p?.name,naturalPos:p?.naturalPos||p?.pos,penalty:p?positionPenalty(p.naturalPos||p.pos,p.pos):0,clubs:[],nation:null,tier:null}}
function squadSlots(t){
 const shape=state.formation||'4-3-3',rows=formations[shape]||formations['4-3-3'],roster=t.players.slice(),slots=[]
 for(let r=0;r<rows.length;r++)for(let c=0;c<rows[r].length;c++){
  const pos=rows[r][c],label=['4-4-2','4-5-1','3-5-2'].includes(shape)&&r===1?({LW:'LM',RW:'RM'}[pos]||pos):pos
  const j=roster.findIndex(x=>x.pos===pos),p=j<0?null:roster.splice(j,1)[0]
  slots.push({pos,label,p,row:r,x:(c+.5)*100/rows[r].length,y:[13,38,64,88][r],width:Math.min(28,94/rows[r].length),index:slots.length,filled:t.players.filter(x=>x.pos===pos).length>=rows.flat().filter(x=>x===pos).length,info:p?teamInfo(t,p):null})
 }
 return slots
}
function sharedChemistry(a,b){
 const clubs=(a?.clubs||[]).filter(c=>b?.clubs?.includes(c)),nation=a?.nation&&a.nation===b?.nation?a.nation:null
 return {clubs,nation}
}
function slotChemistry(slots){
 const links=[]
 for(let i=0;i<slots.length;i++)for(let j=i+1;j<slots.length;j++){
  if(!slots[i].p||!slots[j].p)continue
  const {clubs,nation}=sharedChemistry(slots[i].info,slots[j].info)
  if(clubs.length||nation)links.push({a:slots[i],b:slots[j],clubs,nation})
 }
 return links
}
function squadLineStats(slots){
 const groups=[['Attack',slots.filter(s=>s.row===0)],['Midfield',slots.filter(s=>s.row===1)],['Defence',slots.filter(s=>s.row>=2)]]
 return groups.map(([label,list])=>{
  const signed=list.filter(s=>s.p)
  // The simulated defensive score uses a 76/24 defender/keeper split.
  const w=s=>label==='Defence'?(s.pos==='GK'?.24:.76/list.filter(s=>s.row===2).length):1
  const actual=signed.reduce((n,s)=>n+Math.max(35,s.p.rating-(s.info.penalty||0))*w(s),0)
  const denominator=signed.reduce((n,s)=>n+w(s),0)
  return {label,count:signed.length,total:list.length,rating:denominator?Math.round(actual/denominator*10)/10:null}
 })
}
function chemistryLineMarkup(links){
 return '<svg class="chemLines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">'+links.map(({a,b,clubs,nation})=>`<line class="chemLine ${clubs.length&&nation?'doubleLink':clubs.length?'clubLink':'nationLink'}" data-a="${a.index}" data-b="${b.index}" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" vector-effect="non-scaling-stroke"/>`).join('')+'</svg>'
}
function teamPosClass(t,s,status){
 const alive=state.phase==='auction'&&!state.sold&&!state.done
 const direct=!s.p&&alive&&t.naturalOpen&&s.pos===state.pos
 const wildcard=!s.p&&alive&&t.wildcardTargets?.includes(s.pos)
 return [s.p?'filled':'emptySlot',s.filled?'positionFull':'',s.info?.tier==='legend'?'legendSlot':'',s.p?.wildcard?'wildcardSlot':'',direct?'currentSlot':'',wildcard&&!direct?'wildcardTarget':''].filter(Boolean).join(' ')
}
function slotButton(t,i,s,links,status,sale){
 const p=s.p,linkCount=links.filter(l=>l.a===s||l.b===s).length
 const title=p?`${p.name} · ${p.rating} natural OVR${s.info.penalty?' · '+effectiveRating(p)+' effective OVR':''} · €${p.price}M${p.wildcard?' · Wildcard ('+s.info.naturalPos+')':''}${linkCount?' · '+linkCount+' chemistry links':''}`:names[s.pos]+(s.pos===state.pos&&!status.dim&&!state.sold?' · current lot':'')
 return `<button class="slot ${teamPosClass(t,s,status)}${sale&&p?.name===sale.name?' slotNew':''}" style="left:${s.x}%;top:${s.y}%;width:${s.width}%" data-act="${p?'playerInfo':'roster'}" data-i="${i}" data-slot="${s.index}" ${p?'data-player="'+esc(p.name)+'"':''} title="${esc(title)}" aria-label="${esc(title)}"><span class="slotMeta"><b>${s.label}</b>${p?.wildcard?'<i title="Wildcard">★</i>':''}</span>${shirt(i,p?effectiveRating(p):null)}${p?`<span class="slotName">${esc(p.name.split(' ').at(-1))}</span><span class="slotPrice">€${p.price}M${linkCount?'<i class="linkDot" aria-label="'+linkCount+' chemistry links"></i>':''}</span>`:''}</button>`
}
function squadListMarkup(t,i,slots,status){
 return `<div class="squadList" data-squad-list ${currentSquadView(i)==='list'?'':'hidden'}>${slots.map(s=>`<button class="squadListRow ${teamPosClass(t,s,status)}" data-act="${s.p?'playerInfo':'roster'}" data-i="${i}" ${s.p?'data-player="'+esc(s.p.name)+'"':''}><span class="listPos">${s.label}</span><span class="listPlayer">${s.p?esc(s.p.name)+(s.p.wildcard?' ★':''):'<span class="vacantText">Open slot</span>'}</span><b>${s.p?effectiveRating(s.p):'—'}</b><span class="listPrice">${s.p?'€'+s.p.price+'M':'—'}</span></button>`).join('')}</div>`
}
function teamHeader(t,i,status,sale){
 const max=t.budgetStart||state.budget||1,pct=Math.max(0,Math.min(100,t.money/max*100)),avg=t.players.length?(t.score/t.players.length).toFixed(1):'—',rawAvg=t.players.length?((t.rawScore??t.score)/t.players.length).toFixed(1):'—'
 const moneyColor=pct>50?'budgetHealthy':pct>20?'budgetLow':'budgetCritical'
 return `<div class="identity squadIdentity"><div class="teamBadge ${sale?'badgeSigned':''}">${crest(i)}</div><div class="teamIdentityText"><div class="teamname">${esc(t.name)}${state.linked&&i===mySeat()?'<small class="youMarker">You</small>':''}</div><small class="teamSub">${esc(state.formation||'4-3-3')} · ${t.players.length}/${draftSize(state.formation)} signed</small></div>${ownsTeam(i)?`<div class="teamEditTools"><button class="edit" data-act="name" data-i="${i}" aria-label="Rename ${esc(t.name)}" title="Rename team">${icon('edit')}</button><button class="edit" data-act="kitPicker" data-i="${i}" title="Kit color" aria-label="Change kit color"><i class="kitSwatch" aria-hidden="true"></i></button></div>`:''}</div>
 <div class="teamStatusLine"><span class="squadStatus ${status.dim?'notEligible':''}" data-team-status title="${esc(status.text)}"><i></i><span>${esc(status.text)}</span></span><div class="teamReaction" data-reaction-seat="${i}" role="status" aria-live="polite">${reactionBubble(i)}</div><span class="signedTrack" role="progressbar" aria-label="Squad filled" aria-valuemin="0" aria-valuemax="${draftSize(state.formation)}" aria-valuenow="${t.players.length}">${Array.from({length:draftSize(state.formation)},(_,n)=>`<i class="${n<t.players.length?'signed':''}"></i>`).join('')}</span></div>
 <div class="budget squadBudget"><span>${icon('wallet')}Budget left</span><b>€${t.money}M</b>${sale?`<span class="budgetDelta" aria-hidden="true">−€${sale.price}M</span>`:''}</div><div class="budgetGauge ${moneyColor}" role="progressbar" aria-label="Remaining budget" aria-valuenow="${Math.round(pct)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>
 <div class="squadFacts"><div><small>Effective OVR</small><b>${avg}</b>${rawAvg!==avg?`<span class="rawRating">Raw ${rawAvg}</span>`:''}</div>${state.duel&&t.passesLeft!=null?`<div><small title="Forced-buy passes">Passes left</small><b>${t.passesLeft}/${state.settings.passLimit}</b></div>`:''}${state.settings?.wildcard?`<div><small>Wildcard</small><b class="${t.wildcardUsed?'usedWildcard':'readyWildcard'}">${t.wildcardUsed?'Used':'Ready'}</b></div>`:''}</div>`
}
function theatrePitchHeader(t,i){
 const avg=t.players.length?(t.score/t.players.length).toFixed(1):'—'
 const raw=t.players.length?((t.rawScore??t.score)/t.players.length).toFixed(1):'—'
 const budget=t.budgetStart||state.budget||1,pct=Math.max(0,Math.min(100,100*t.money/budget))
 return `<div class="theatrePitchTitle"><div class="theatrePitchIdentity">${crest(i)}<div><strong>${esc(t.name)}${state.linked&&i===mySeat()?'<small class="youMarker">You</small>':''}</strong><small>${esc(state.formation||'4-3-3')} · ${t.players.length}/${draftSize(state.formation)} signed</small></div></div>${ownsTeam(i)?`<div class="teamEditTools"><button class="edit" data-act="name" data-i="${i}" aria-label="Rename ${esc(t.name)}" title="Rename team">${icon('edit')}</button><button class="edit" data-act="kitPicker" data-i="${i}" title="Kit color" aria-label="Change kit color"><i class="kitSwatch"></i></button></div>`:''}</div>
 <div class="theatrePitchMetrics"><div><small>Budget left</small><b>€${t.money}M</b></div><div><small>Effective OVR</small><b>${avg}</b>${raw!==avg?`<small>Raw ${raw}</small>`:''}</div>${state.duel&&t.passesLeft!=null?`<div><small>Forced passes</small><b>${t.passesLeft}/${state.settings.passLimit}</b></div>`:''}${state.settings?.wildcard?`<div><small>Wildcard</small><b>${t.wildcardUsed?'Used':'Ready'}</b></div>`:''}</div>
 <div class="budgetGauge ${pct>50?'budgetHealthy':pct>20?'budgetLow':'budgetCritical'}" role="progressbar" aria-label="Remaining budget" aria-valuenow="${Math.round(pct)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>`
}
function side(t,i,order=i,options={}){
 const active=activeManager(i),sale=recentSale?.seat===i?recentSale:null,status=teamAuctionStatus(i)
 const slots=squadSlots(t),links=slotChemistry(slots),pitchOnly=options.pitchOnly===true,showList=!pitchOnly&&currentSquadView(i)==='list'
 const positions=slots.map(s=>slotButton(t,i,s,links,status,sale)).join('')
 return `<section data-team-seat="${i}" data-squad-order="${order}" class="team squadTeam t${i}${active?' current':''}${status.dim?' ineligibleSquad':''}" style="${teamKitStyle(i)}"${pitchOnly?' tabindex="-1" aria-label="'+esc(t.name)+' starting XI"':''}>${pitchOnly?theatrePitchHeader(t,i):teamHeader(t,i,status,sale)}
 <div class="squadViewBar"><span>${squadLabel(state.formation)}</span>${pitchOnly?'':`<div class="squadToggle" role="group" aria-label="Squad view"><button data-act="squadView" data-view="pitch" data-i="${i}" aria-pressed="${!showList}" title="Pitch view">${icon('pitch')}<span>Pitch</span></button><button data-act="squadView" data-view="list" data-i="${i}" aria-pressed="${showList}" title="List view">≡<span>List</span></button></div>`}</div>
 <div class="pitch squadPitch" data-squad-pitch ${showList?'hidden':''}><svg class="lines" viewBox="0 0 300 400" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-width=".8" aria-hidden="true"><defs><linearGradient id="kit${i}" x1=".18" x2=".7" y2="1"><stop stop-color="var(--light)"/><stop offset=".42" stop-color="var(--team)"/><stop offset="1" stop-color="var(--shade)"/></linearGradient></defs><rect x="8" y="8" width="284" height="384" rx="2"/><path d="M8 200H292M67 8V67H233V8M112 8V31H188V8M67 392V333H233V392M112 392V369H188V392M115 67Q150 105 185 67M115 333Q150 295 185 333"/><circle cx="150" cy="200" r="41"/><circle cx="150" cy="200" r="2" fill="currentColor"/></svg>${chemistryLineMarkup(links)}${positions}</div>${pitchOnly?'':squadListMarkup(t,i,slots,status)}
 <div class="squadStrength" aria-label="Signed player line strength">${squadLineStats(slots).map(({label,count,total,rating})=>`<div class="squadStrengthRow"><span>${label}</span><div class="strengthTrack" title="${count}/${total} signed · ${rating==null?'No rating':rating+' average effective rating'}"><i style="width:${rating??0}%"></i></div><b>${rating??'—'}</b><small>${count}/${total}</small></div>`).join('')}</div>
 <div class="squadFooter"><span title="Shared historical club and national-team links">${links.length} chem. link${links.length===1?'':'s'}</span><button data-act="roster" data-i="${i}" class="squadDetail">View squad ↗</button></div></section>`
}
