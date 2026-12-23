const $=s=>document.querySelector(s),modal=$('#modal')
let toastTimer,role=-1,state,code,online=false,connected=[false,false]
function notice(msg){$('#toast').textContent=msg;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),3200)}
function customButton(i,disabled=false){
 return `<button class="customBid" data-act="custom" data-i="${i}" aria-label="Custom bid for ${esc(state.teams[i].name)}" ${disabled?'disabled':''}>${icon('edit')}Custom bid</button>`
}
function editMoney(budget,i,slot){
 const team=state.teams[i],min=budget?11:state.bid+1,max=budget?9999:team.max
 const heading=budget?'Edit budget':'Custom bid'
 const help=budget?'Set the starting budget for every team. It locks after the first bid or pass.':`<b>${esc(team.name)}</b> · ${state.bid?'Current bid €'+state.bid+'M':'Opening bid €1M'}<br>Enter your total bid in millions. €1M stays reserved for each other open spot.`
 const revision=state.rev
 popup(heading,`<p>${help}</p><form id="moneyForm"><label for="amount">${budget?'Budget per team':'Total bid'} · € millions</label>
 <div class="amountField"><span>€</span><input id="amount" name="amount" required type="number" inputmode="numeric" step="1" min="${min}" max="${max}" value="${budget?state.budget:min}"><span>M</span></div>
 <div class="range">€${min}M minimum · €${max.toLocaleString('en-US')}M maximum</div>
 <div id="moneyError" role="alert"></div><button class="yellow" type="submit" id="placeAmount"></button></form>`)
 const field=$('#amount'),submit=$('#placeAmount')
 field.oninput=()=>{
  const valid=field.validity.valid&&Number.isSafeInteger(field.valueAsNumber)
  submit.disabled=!valid
  submit.textContent=(budget?'Save budget':'Place bid')+(valid?' · €'+field.valueAsNumber+'M':'')
 }
 field.oninput();field.select()
 $('#moneyForm').onsubmit=e=>{
  e.preventDefault()
  if(state.rev!==revision){$('#moneyError').textContent='The room changed. Close this window and check the latest bid.';submit.disabled=true;return}
  if(!field.validity.valid||submit.disabled)return
  modal.close()
  send(budget?'budget':'bid',budget?undefined:i,slot,field.valueAsNumber)
 }
}
function offer(t,i){
 const {bid,lead}=state
 let why=!t.open?'Position filled':lead===i?'Leading':t.max<=bid?'Limit reached':''
 return `<div class="manualOffer t${i}"><button data-act="bid" data-i="${i}" class="offer" ${why?'disabled':''}><span>${esc(t.name)}</span> ${why?'<b>'+why+'</b>':'<b>+ €1M</b>'}</button>${customButton(i,!!why||t.max<=bid+1)}</div>`
}
function clues(hints,host){
 if(state.mystery)return '<div class="mysteryRule"><span>?</span><div><strong>Mystery card</strong><p>No hints until this player is signed.</p></div></div>'

 const titles=['Hard','Football','Achievement']
 const cards=titles.map((title,i)=>{
  if(i<hints.length)return `<div class="hint"><div class="bulb">${icon(['bulb','pitch','cup'][i])}</div><div><label>Hint ${i+1} · ${title}</label><p>${esc(hints[i])}</p></div></div>`
  const ready=i===hints.length&&host
  return `<button class="covered" ${ready?'data-act="hint"':'disabled'}>${icon(i===1?'pitch':'cup')}<span>Hint ${i+1} · ${title}</span><b>${ready?'Reveal':host?'Locked':'Host reveals'}</b></button>`
 }).join('')
 return '<div class="hints" aria-live="polite">'+cards+'</div>'
}
function ownsTeam(i){
 return role===-1?(!state.duel||!state.linked||i===0):role===i
}
function duelControls(){
 const {turn,teams,sold,bid,passed,done,linked}=state
 if(done)return role===-1?'<button class="yellow wide" data-act="reset">Play again</button>':'<p class="wait">Auction complete</p>'
 if(sold)return '<button class="yellow wide" data-act="next">'+icon('next')+'Next player</button>'
 if(turn===null)return '<p class="wait">Waiting for a manager…</p>'
 const team=esc(teams[turn].name),solo=teams.filter(t=>t.open).length===1
 const passes=Array.isArray(passed)?passed:passed==null?[]:[passed]
 const uncontested=!bid&&!teams.some((t,i)=>i!==turn&&t.open&&!passes.includes(i))
 const mine=ownsTeam(turn)
 const message=mine?(linked?'Your turn · '+team:team+' to bid'):'Waiting for '+team
 const note=!teams[turn].naturalOpen?'Choose an open slot using your wildcard.':solo?'Only '+team+' needs this position.':bid?'Pass to withdraw from this lot. '+esc(teams[state.lead].name)+' leads at €'+bid+'M.':uncontested?'Sign for €1M or pass to draw another player.':passes.length?passes.length+' passed. If everyone passes, a new player is drawn.':'Open at €1M or set a higher bid. If everyone passes, a new player is drawn.'
 return `<div class="duel t${turn}"><div role="status">${message}</div>
 <div class="offers"><button class="yellow" data-act="bid" data-i="${turn}" ${mine?'':'disabled'}>${!teams[turn].naturalOpen?'Wildcard ·':uncontested?'Sign for':bid?'Raise to':'Bid'} €${bid+1}M</button>
 ${uncontested?'':customButton(turn,!mine||teams[turn].max<=bid+1)}${teams[turn].wildcardTargets?.length&&teams[turn].naturalOpen?`<button class="plain wildcardBtn" data-act="wildcard" data-i="${turn}" ${mine?'':'disabled'}>Use wildcard</button>`:''}
 ${solo?'':`<button class="pass" data-act="pass" data-i="${turn}" ${mine?'':'disabled'}>Pass</button>`}</div><p>${note}</p></div>`
}
let clockOffset=0
function livePrice(){const r=state?.reverse;return r?Math.max(1,r.opening-r.step*Math.max(0,Math.floor((Date.now()+clockOffset-r.startedAt)/r.interval))):1}
function clockMarkup(){
 return state.deadline&&!state.sold?`<div class="auctionClock">${icon('clock')} <span data-countdown>—</span><small>${state.settings.mode==='reverse'?'Until automatic signing':'Time left to act'}</small></div>`:''
}
function updateClock(){
 if(!state||screen!=='auction'||state.sold)return
 const t=$('[data-countdown]');if(t)t.textContent=Math.max(0,Math.ceil((state.deadline-Date.now()-clockOffset)/1000))+'s'
 const price=$('[data-live-price]');if(price)price.textContent='€'+livePrice()+'M'
 document.querySelectorAll('[data-claim]').forEach(b=>{const team=state.teams[Number(b.dataset.i)];b.disabled=!ownsTeam(Number(b.dataset.i))||!team.open||team.max<livePrice();b.textContent=(team.naturalOpen?'Claim':'Wildcard claim')+' · €'+livePrice()+'M'})
}
if(typeof setInterval==='function')setInterval(updateClock,200)
function reverseControls(){
 if(state.sold)return duelControls()
 return '<div class="reverseControls"><div class="reverseHeadline">First manager to claim wins</div><p>Price falls every 2 seconds. Keep €1M for each other open slot.</p>'+state.teams.map((t,i)=>ownsTeam(i)?`<div class="reverseRow"><span>${esc(t.name)} · €${t.max}M max</span><button class="yellow" data-claim data-act="claim" data-i="${i}" ${!t.open||t.max<livePrice()?'disabled':''}>Claim · €${livePrice()}M</button>${t.naturalOpen&&t.wildcardTargets?.length?`<button class="plain wildcardBtn" data-act="wildcard" data-i="${i}">Use wildcard</button>`:''}</div>`:'').join('')+'</div>'
}
function chooseWildcard(i,kind='bid'){
 const t=state.teams[i],rev=state.rev
 if(!t.wildcardTargets?.length)return notice('No wildcard slot is available for this lot.')
 const reverse=state.settings?.mode==='reverse'
 popup('Use wildcard',`<p>Sign this ${names[state.pos].toLowerCase()} in another open position. Each manager has one wildcard.</p><form id="wildForm"><label>Lineup position</label><select id="wildSlot">${t.wildcardTargets.map(p=>`<option value="${p}">${names[p]}</option>`).join('')}</select><button class="yellow" type="submit">${reverse?'Claim at current price':kind==='custom'?'Set custom bid':'Bid €'+(state.bid+1)+'M'}</button></form>`)
 $('#wildForm').onsubmit=e=>{e.preventDefault();if(state.rev!==rev){modal.close();return notice('The lot changed. Try again.')}const slot=$('#wildSlot').value;modal.close();if(reverse)send('claim',i,slot,livePrice());else if(kind==='custom')editMoney(false,i,slot);else send('bid',i,slot)}
}
function marketOffer(){
 const seat=role<0?0:role,t=state.teams[seat],rev=state.rev
 popup('Make a transfer offer',`<form id="tradeForm"><label>Offer your player</label><select id="tradeGive">${t.players.map(p=>`<option value="${esc(p.name)}">${p.pos} · ${esc(p.name)} · ${p.rating}</option>`).join('')}</select><label>Request player</label><select id="tradeWant"></select><label>Cash adjustment (€M)</label><input type="number" id="tradeCash" min="-9999" max="${t.money}" step="1" value="0" required><p>Positive: you pay. Negative: you receive. Both players must fill the same position.</p><button type="submit" class="yellow">Send offer</button></form>`)
 const update=()=>{const p=t.players.find(p=>p.name===$('#tradeGive').value);$('#tradeWant').innerHTML=state.teams.flatMap((team,i)=>i===seat?[]:team.players.filter(x=>x.pos===p?.pos).map(x=>`<option value="${esc(x.name)}" data-seat="${i}">${esc(team.name)} · ${esc(x.name)} · ${x.rating}</option>`)).join('')}
 $('#tradeGive').onchange=update;update()
 $('#tradeForm').onsubmit=e=>{e.preventDefault();if(state.rev!==rev){modal.close();return notice('The market changed. Open a new offer.')}const el=$('#tradeWant'),to=Number(el.selectedOptions[0]?.dataset.seat);if(!Number.isInteger(to))return notice('Choose a player.');const o={to,give:$('#tradeGive').value,want:el.value,cash:Number($('#tradeCash').value)};modal.close();send('offer',seat,JSON.stringify(o))}
}
function marketCenter(){
 const seat=role<0?0:role
 return `<section class="lot marketPanel"><div class="marketHeading"><span class="eyebrow">Post-auction</span><h2>Transfer market</h2><p>Trade players in matching lineup positions. Both managers must agree; include optional cash from your remaining budget.</p></div><button class="yellow wide" data-act="marketOffer">Make an offer</button><h3>Pending offers</h3>${state.offers.length?state.offers.map(o=>`<div class="tradeCard"><small>${esc(state.teams[o.from].name)} → ${esc(state.teams[o.to].name)}</small><strong>${esc(o.give)} ↔ ${esc(o.want)}</strong><p>${o.cash?esc(state.teams[o.cash>0?o.from:o.to].name)+' pays €'+Math.abs(o.cash)+'M':'Player swap'}</p><div class="tradeActions">${seat===o.to?`<button class="yellow" data-act="acceptTrade" data-i="${o.id}">Accept</button><button class="plain" data-act="rejectTrade" data-i="${o.id}">Decline</button>`:seat===o.from?`<button class="plain" data-act="cancelTrade" data-i="${o.id}">Cancel offer</button>`:''}</div></div>`).join(''):'<p class="wait">No pending offers.</p>'}<h3>Completed trades · ${state.trades.length}</h3>${state.trades.map(o=>`<p class="tradeDone">${esc(o.give)} ↔ ${esc(o.want)}${o.cash?' · €'+Math.abs(o.cash)+'M':''}</p>`).join('')}${role<0?'<button class="plain wide" data-act="finishMarket">Finish market &amp; see results</button>':'<p class="wait">The host will finish the market.</p>'}</section>`
}

function center(){
 if(state.phase==='market')return marketCenter()
 let {teams,sold,lot,pos,hints,bid,lead,log,done}=state,win=log.at(-1),host=role<0
 const reverse=state.settings?.mode==='reverse'
 const best=Math.max(...teams.map(t=>t.score)),winners=teams.filter(t=>t.score===best)
 let result=done?`<div class="result">${icon('cup')}<strong>${winners.length===1?esc(winners[0].name)+' wins!':winners.length===teams.length?'A draw!':'Draw: '+winners.map(t=>esc(t.name)).join(' &amp; ')}</strong><div>${teams.map((t,i)=>`<p class="t${i}">${esc(t.name)} <b>${t.score} pts</b></p>`).join('')}</div></div>`:''
 return `<section class="lot"><div class="photo ${sold?'revealed':''}"><span class="number">LOT ${String(lot).padStart(2,'0')} <em>/ ${teams.length*layout.length}</em></span>
 ${host&&!sold&&!state.duel?`<button class="skip" data-act="skip" ${bid?'disabled':''} title="Draw a different player in this position">Skip ${icon('next')}</button>`:''}
 ${sold?`<div class="reveal"><label>SOLD · ${win.rating} OVR</label><strong>${esc(win.name)}</strong></div>`:'<div class="mystery">?</div>'}
 <div class="position">${names[pos]}${sold&&win.wildcard?' · Wildcard → '+win.pos:''}</div><div class="lotProgress" aria-hidden="true"><span style="width:${100*(lot-1+Number(sold))/(teams.length*layout.length)}%"></span></div></div>
 <div class="deck">${done?result:clues(hints,host||state.duel)}${clockMarkup()}
 <div class="value"><div><label>${sold?'Sold to '+esc(teams[lead].name):reverse?'Current asking price':bid?'Current bid':'Opening bid'}</label><strong ${reverse&&!sold?'data-live-price':''}>€${reverse&&!sold?livePrice():bid||1}M</strong>${bid&&!sold?`<span class="t${lead}">${esc(teams[lead].name)} leads</span>`:''}</div></div>
 ${!sold?`<div class="mobileMoney">${teams.map((t,i)=>'<span class="t'+i+'">'+esc(t.name)+' · €'+t.money+'M</span>').join('')}</div>`:''}
 ${!sold&&!state.duel?`<div class="offers">${host?teams.map(offer).join(''):offer(teams[role],role)}</div>`:''}
 ${state.duel?(reverse?reverseControls():duelControls()):host?`<div class="sell"><button class="square" title="${sold?'Reverse sale':'Undo last bid'}" aria-label="${sold?'Reverse sale':'Undo last bid'}" data-act="undo" ${bid?'':'disabled'}>${icon('undo')}</button><button class="yellow" data-act="${done?'reset':sold?'next':'sell'}" ${bid?'':'disabled'}>${icon(done?'cup':sold?'next':'gavel')}${done?'Play again':sold?'Next player':'Sell player'}</button></div>`:`<p class="wait">${done?'Auction complete':online?'Waiting for the auctioneer':'Reconnecting…'}</p>`}
 </div></section>`
}
function render(s){
 state=s;clockOffset=(s.serverNow||Date.now())-Date.now()
 if(s.phase==='lobby'){renderLobby();return}
 screen='auction';$('#entry').hidden=true;$('#auction').hidden=false
 $('#editBudget').hidden=role!==-1||s.started||s.settings?.mode==='reverse'
 $('#code').textContent=code
 $('#invite').hidden=false
 $('#role').innerHTML=s.lobbyEnabled?(role<0?'Host':esc(s.teams[role].name))+' · '+s.formation+' · '+s.teams.length+' managers · '+(s.settings?.mode==='reverse'?'Reverse auction':'Classic auction'):role===-1?`<button class="mode" data-act="mode" title="Switch game mode">${icon(s.duel?'users':'gavel')}${s.duel?(s.teams.length===2?'1v1':s.teams.length+' players'):'Auctioneer'} ▾</button>`:icon('users')+esc(s.teams[role].name)
 $('#invite').innerHTML=icon(role<0?'invite':'close')+(role<0?(s.duel&&!s.started&&!s.linked?'Host / invite':s.teams.length===2&&s.duel?'Invite friend':'Invite friends'):'Leave room')
 $('.join').hidden=role!==-1||s.lobbyEnabled
 $('#arena').className=s.teams.length>2?'multiplayer players'+s.teams.length:''
 $('#arena').innerHTML=s.teams.length===2?side(s.teams[0],0)+center()+side(s.teams[1],1):center()+s.teams.map(side).join('')
 $('#bottom').innerHTML=`<button data-act="history">${icon('clock')}Auction history <small>${s.log.length}</small></button>${role===-1?'<button data-act="reset">'+icon('undo')+'New auction</button><button data-act="home">'+icon('close')+'Leave room</button>':''}`
}
function hostSetup(){
 if(state.lobbyEnabled||!state.duel||state.started||state.linked){invite();return}
 popup('Host room',`<p>Choose the total number of managers (including you) and the starting budget per manager.</p>
 <form id="hostForm"><label for="playerCount">Players</label>
 <select id="playerCount" name="players">${[2,3,4].map(n=>`<option value="${n}" ${state.teams.length===n?'selected':''}>${n} players · invite ${n-1}</option>`).join('')}</select>
 <label for="hostBudget">Budget per team · € millions</label>
 <div class="amountField"><span>€</span><input id="hostBudget" name="budget" required type="number" inputmode="numeric" min="11" max="9999" step="1" value="${state.budget}"><span>M</span></div>
 <button class="yellow" id="hostSubmit" type="submit">Save &amp; invite</button></form>`)
 $('#hostForm').onsubmit=async e=>{
  e.preventDefault()
  const count=Number($('#playerCount').value),budget=$('#hostBudget').valueAsNumber
  if(![2,3,4].includes(count)||!Number.isSafeInteger(budget)||budget<11||budget>9999)return notice('Choose 2–4 players and a whole budget from €11M to €9,999M.')
  const button=$('#hostSubmit');button.disabled=true
  try{if(await send('configure',count,undefined,budget))invite()}
  finally{button.disabled=false}
 }
}
function popup(title,body){
 modal.innerHTML='<div class="dialogtop"><h2>'+title+'</h2><button class="plain" aria-label="Close" data-act="close">'+icon('close')+'</button></div>'+body
 if(!modal.open)modal.showModal()
 modal.querySelector('input:not([readonly])')?.focus()
}
function list(i){
 let all=i===undefined,rows=(all?state.log:state.teams[i].players)
 popup(all?'Auction history':esc(state.teams[i].name),`<p>${all?rows.length+' of '+state.teams.length*layout.length+' players sold':rows.length+' / 11 players · '+state.teams[i].score+' points · €'+state.teams[i].money+'M left'}</p>`+
 (rows.length?rows.slice().reverse().map(p=>`<div class="item t${p.seat}"><b>${p.pos}${p.wildcard?' ★':''}</b><div>${esc(p.name)}<small>${esc(state.teams[p.seat].name)} · ${p.rating} OVR</small></div>€${p.price}M</div>`).join(''):'<p>Signings will appear here after the first sale.</p>'))
}
function rename(i){
 popup('Team name',`<form id="nameform"><input required maxlength="18" aria-label="Team name" value="${esc(state.teams[i].name)}"><button class="yellow">Save name</button></form>`)
 $('#nameform input').select()
 $('#nameform').onsubmit=e=>{e.preventDefault();send('name',i,$('#nameform input').value);modal.close()}
}
function confirmAction(title,msg,button,go){
 popup(title,'<p>'+msg+'</p><button class="yellow" id="confirm">'+button+'</button>')
 $('#confirm').onclick=()=>{modal.close();go()}
}
async function copy(v){
 try{await navigator.clipboard.writeText(v);notice('Copied to clipboard')}
 catch{let el=document.createElement('textarea');el.value=v;(modal.open?modal:document.body).append(el);el.select();let ok=document.execCommand('copy');el.remove();if(ok)notice('Copied to clipboard');else popup('Copy manually','<input readonly value="'+esc(v)+'">')}
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-act]');if(!b)return
 let a=b.dataset.act,i=Number(b.dataset.i)
 switch(a){
 case 'custom':if(!state.teams[i].naturalOpen&&state.teams[i].wildcardTargets?.length)chooseWildcard(i,'custom');else editMoney(false,i);break
 case 'bid':if(!state.teams[i].naturalOpen&&state.teams[i].wildcardTargets?.length)chooseWildcard(i);else send('bid',i);break
 case 'claim':if(!state.teams[i].naturalOpen)chooseWildcard(i);else send('claim',i,undefined,livePrice());break
 case 'wildcard':chooseWildcard(i);break
 case 'marketOffer':marketOffer();break
 case 'acceptTrade':case 'rejectTrade':case 'cancelTrade':send(a,undefined,undefined,i);break
 case 'finishMarket':confirmAction('Finish the transfer market?','Pending offers will expire and final XI ratings will determine the winner.','Show results',()=>send('finishMarket'));break
 case 'setBudget':editMoney(true);break
 case 'mode':{
  const target=state.duel?'Auctioneer':'1v1'
  const explanation=state.duel?'Run the auction for two other managers. You control hints and sales.':'Play against one friend. Take turns bidding or passing. The game handles sales.'
  confirmAction('Switch to '+target+'?',explanation+' This starts a fresh auction with €'+state.budget+'M per team.','Switch to '+target,()=>send('mode'))
  break
 }
 case 'help':popup('How to play',`<p><b>2–4 managers.</b> Host a room, select its size and budget, then invite your friends. Once everyone joins, the host chooses a formation and starts the auction. The owner manages the first team and guests take the remaining seats. Any manager can reveal hints.</p>
 <p><b>Automatic sales.</b> Take turns bidding or passing. Passing withdraws you from the current lot. When no other manager can or will raise, the highest bidder signs the player. If everyone passes before a bid, draw a replacement. If just one side needs this position, it signs the player for €1M. If you can’t afford a raise, the other team wins the bid.</p>
 <p><b>Auctioneer mode.</b> Tap the mode beside Auction room to switch. A third person runs the auction for two managers and controls hints and sales.</p>
 <p><b>Build your XI.</b> Every manager uses the same formation chosen in the lobby. Sign all 11 positions; wide midfield slots use the winger pool.</p>
 <p><b>Starting budget.</b> The room owner can use Edit budget before the first bid or pass. All teams start with €${state?.budget??100}M each.</p>
 <p><b>Three hints per player.</b> Start with the hard clue. Reveal the football clue, then the achievement, even during bidding. The sale uncovers the player and all three hints.</p>
 <p><b>Bidding.</b> Raise by €1M or tap Custom bid and enter the full price in millions. Enter 15 to bid €15M. Each other open spot needs €1M in reserve.</p>
 <p><b>Auctioneer controls.</b> Skip draws another player before bidding. Undo takes back a bid or reverses the latest sale before the next lot. Sell player locks the price and reveals the signing.</p>
 <p><b>Optional rules.</b> The host can choose Mystery cards, wildcards, a bidding timer, transfer market, era/league/legend filters and a shared random formation. Reverse auction starts high and drops until a manager claims. If a reverse timer is enabled, the player is signed for €1M after the floor countdown expires.</p><p><b>Highest XI total wins.</b> Ratings are our estimates of peak ability. Equal totals mean a draw. Tap any shirt to see a squad.</p>`);break
 case 'name':rename(i);break
 case 'history':list();break
 case 'roster':list(i);break
 case 'close':modal.close();break
 case 'reset':confirmAction('New auction?','This clears all lineups and restores €'+state.budget+'M per team. Managers keep their seats; hosted rooms return to the lobby.','Start new auction',()=>send('reset'));break
 case 'undo':if(state.sold)confirmAction('Reverse this sale?','Refund the fee and return to the last bid. The player’s identity has already been shown.','Reverse sale',()=>send('undo'));else send('undo');break
 case 'invite':if(role<0)hostSetup();else confirmAction('Leave room?','You can rejoin using the same code while the host is online.','Leave room',leave);break
 case 'copy':if($('#code').textContent==='—'){joinBox();break}if(role<0)hostSetup();else copy(code);break
 case 'join':joinBox();break
 case 'home':confirmAction('Leave this room?','This closes your current view. If you are hosting a peer room, the other managers will disconnect.','Return to home',leave);break
 default:send(a,i)
 }
})
