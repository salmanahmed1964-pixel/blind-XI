const $=s=>document.querySelector(s),modal=$('#modal')
let toastTimer,role=-1,state,code,online=false,connected=[false,false]
let spectatorCount=0
function isSpectator(){return role===-2}
function isHost(){return !!state&&!isSpectator()&&roomHost(state,role)}
function mySeat(){return partySeat(role)}
function setSpectators(n){spectatorCount=Number(n)||0;syncHeader()}
function loadResume(){try{return JSON.parse(localStorage.getItem('blindxi-resume'))}catch{return null}}
function rememberResume(room,watch){try{localStorage.setItem('blindxi-resume',JSON.stringify({room,watch:!!watch}))}catch{}}
function forgetResume(){try{localStorage.removeItem('blindxi-resume')}catch{}}
function roomIsOnline(){return !!state?.lobbyEnabled&&!state?.solo&&!sharedScreen}
function voteRestart(){
 if(!roomIsOnline()||isSpectator()||!online)return
 const voted=state.restartVotes?.[mySeat()]
 if(voted){send('restartVote',undefined,undefined,0);return}
 confirmAction('Vote to restart?','All managers must vote yes. When everyone agrees, the same room and settings return to the lobby. You can withdraw your vote before then.','Vote yes',()=>send('restartVote',undefined,undefined,1))
}
function transferHost(){
 if(!isHost()||!online||!roomIsOnline())return
 const candidates=state.teams.map((t,i)=>({t,i})).filter(({i})=>i!==mySeat()&&(i===0?connected[0]||online:connected[i]))
 if(!candidates.length)return notice('No other connected manager.')
 popup('Transfer host privileges',`<p>The selected manager controls formation, start, next quiz round, moderation and rematches. Your team stays the same.</p><p>In browser-hosted peer rooms, the original hosting tab must stay open.</p><form id="transferHostForm"><label for="hostTarget">New host</label><select id="hostTarget">${candidates.map(({t,i})=>'<option value="'+i+'">'+esc(t.name)+'</option>').join('')}</select><button class="yellow" type="submit">Transfer host</button></form>`)
 $('#transferHostForm').onsubmit=e=>{e.preventDefault();const seat=Number($('#hostTarget').value);modal.close();send('transferHost',seat)}
}
function notice(msg){$('#toast').textContent=msg;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),3200)}
function customButton(i,disabled=false){
 return `<button class="customBid" data-act="custom" data-i="${i}" aria-label="Custom bid for ${esc(state.teams[i].name)}" ${disabled?'disabled':''}>${icon('edit')}Custom bid</button>`
}
function editMoney(budget,i,slot){
 const team=state.teams[i],min=budget?MIN_BUDGET:state.bid+1,max=budget?999:team.max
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
function clueLimit(){
 return state.mystery?0:state.sold?3:unlockedHints(state.bid,state.settings?.mode,livePrice(),state.hintPrices||hintPrices(state.budget,state.settings))
}
function clueRequirement(i){
 const [low,high]=state.hintPrices||hintPrices(state.budget,state.settings)
 return state.settings?.mode==='reverse'?'≤ €'+(i===1?high:low)+'M':'€'+(i===1?low:high)+'M bid'
}
function clues(hints,host){
 if(state.mystery)return '<div class="mysteryRule"><span>?</span><div><strong>Mystery card</strong><p>No hints until this player is signed.</p></div></div>'
 const titles=['Hard','Football','Decisive']
 const cards=titles.map((title,i)=>{
  if(i<hints.length)return `<div class="hint"><div class="bulb">${icon(['bulb','pitch','cup'][i])}</div><div><label>Hint ${i+1} · ${title}</label><p>${esc(hints[i])}</p></div></div>`
  return `<div class="covered lockedHint">${icon(i===1?'pitch':'cup')}<span>Hint ${i+1} · ${title}</span><b>${clueRequirement(i)}</b></div>`
 }).join('')
 return '<div class="hints" aria-live="polite">'+cards+'</div>'
}
function ownsTeam(i){
 return !isSpectator()&&(role===-1?(!state.duel||!state.linked||i===0):role===i)
}
function duelControls(){
 const {turn,teams,sold,bid,passed,done,linked}=state
 if(done)return isHost()?'<button class="yellow wide" data-act="reset">Play again</button>':'<p class="wait">Auction complete</p>'
 if(sold)return isSpectator()?'<p class="wait">Watching · waiting for the next player</p>':'<button class="yellow wide" data-act="next">'+icon('next')+'Next player</button>'
 if(turn===null)return '<p class="wait">Waiting for a manager…</p>'
 const team=esc(teams[turn].name),forced=state.forcedBuy===true
 const passes=Array.isArray(passed)?passed:passed==null?[]:[passed]
 const uncontested=!bid&&!teams.some((t,i)=>i!==turn&&t.open&&!passes.includes(i))
 const mine=ownsTeam(turn)&&(!roomIsOnline()||online)
 const message=mine?(linked?'Your turn · '+team:team+' to bid'):'Waiting for '+team
 const remaining=teams[turn].passesLeft
 const canPass=!forced||remaining>0&&state.canForcedRedraw
 const note=forced
  ?'Only '+team+' can sign this player. '+(!state.canForcedRedraw?'No replacement is available — sign for €1M.':remaining>0?'Sign for €1M or use a forced-buy pass to draw another player in this position.':'No forced-buy passes left — sign for €1M.')
  :!teams[turn].naturalOpen?'Choose an open slot using your wildcard. Passing is free.':bid?'Pass to withdraw from this lot. '+esc(teams[state.lead].name)+' leads at €'+bid+'M.':uncontested?'Sign for €1M or pass to draw another player.':passes.length?passes.length+' passed. If everyone passes, a new player is drawn.':'Open at €1M or set a higher bid. If everyone passes, a new player is drawn.'
 return `<div class="duel t${turn}" style="${teamKitStyle(turn)}"><div role="status">${message}</div>
 <div class="offers classicOffers"><div class="bidActions ${uncontested||!teams[turn].naturalOpen?'single':''}"><button class="yellow" data-act="bid" data-i="${turn}" ${mine?'':'disabled'}>${!teams[turn].naturalOpen?'Wildcard bid':(uncontested?'Sign for':bid?'Raise to':'Bid')+' €'+(bid+1)+'M'}</button>
 ${uncontested||!teams[turn].naturalOpen?'':customButton(turn,!mine||teams[turn].max<=bid+1)}</div>${teams[turn].wildcardTargets?.length&&teams[turn].naturalOpen?`<button class="plain wildcardBtn" data-act="wildcard" data-i="${turn}" ${mine?'':'disabled'}>Use wildcard</button>`:''}
 <button class="pass${forced?' forcedPass':''}" data-act="pass" data-i="${turn}" ${mine&&canPass?'':'disabled'}>${forced?'Pass player · '+remaining+' left':'Pass'}</button></div><p>${note}</p></div>`
}
let clockOffset=0
function livePrice(){const r=state?.reverse;return r?Math.max(1,r.opening-r.step*Math.max(0,Math.floor(((state.pausedAt??(Date.now()+clockOffset))-r.startedAt)/r.interval))):1}
function clockMarkup(){
 return state.deadline&&!state.sold?`<div class="auctionClock">${icon(state.paused?'pause':'clock')} <span data-countdown>—</span><small>${state.settings.mode==='reverse'?'Until automatic signing':'Time left to act'}</small></div>`:''
}
function updateClock(){
 if(!state||screen!=='auction')return
 if(state.phase==='market'){
  const seconds=Math.max(0,Math.ceil(((state.marketDeadline||0)-(Date.now()+clockOffset))/1000)),total=state.marketSeconds||MARKET_SECONDS
  const clock=$('#marketClock'),fill=$('#marketClockFill'),track=$('#marketClockTrack')
  if(clock)clock.textContent=seconds+'s';if(fill)fill.style.width=(Math.min(1,seconds/total)*100)+'%'
  if(track){track.setAttribute('aria-valuenow',seconds);track.classList.toggle('critical',seconds<=5)}
  return
 }
 if(state.sold)return
 const t=$('[data-countdown]'),seconds=Math.max(0,Math.ceil((state.deadline-(state.pausedAt??(Date.now()+clockOffset)))/1000));if(t)t.textContent=seconds+'s'
 $('.auctionClock')?.classList.toggle?.('critical',!state.paused&&!!state.deadline&&seconds>0&&seconds<=5)
 const price=$('[data-live-price]');if(price)price.textContent='€'+livePrice()+'M'
 if(state.settings?.mode==='reverse'){updateSquadStatus();updateTheatreStatus()}
 refreshReactionButtons()
 document.querySelectorAll('[data-claim]').forEach(b=>{const team=state.teams[Number(b.dataset.i)];b.disabled=state.paused||!ownsTeam(Number(b.dataset.i))||roomIsOnline()&&!online||!team.open||team.max<livePrice();b.textContent=(team.naturalOpen?'Claim':'Wildcard claim')+' · €'+livePrice()+'M'})
}
if(typeof setInterval==='function')setInterval(updateClock,200)
function reverseControls(){
 if(isSpectator()&&!state.sold)return '<p class="wait">Watching · first manager to claim wins</p>'
 if(state.sold)return duelControls()
 return '<div class="reverseControls"><div class="reverseHeadline">First manager to claim wins</div><p>Price falls every 2 seconds. Keep €1M for each other open slot.</p>'+state.teams.map((t,i)=>ownsTeam(i)?`<div class="reverseRow"><span>${esc(t.name)} · €${t.max}M max</span><button class="yellow" data-claim data-act="claim" data-i="${i}" ${!t.open||t.max<livePrice()?'disabled':''}>Claim · €${livePrice()}M</button>${t.naturalOpen&&t.wildcardTargets?.length?`<button class="plain wildcardBtn" data-act="wildcard" data-i="${i}">Use wildcard</button>`:''}</div>`:'').join('')+'</div>'
}
function chooseWildcard(i){
 const t=state.teams[i],rev=state.rev
 if(!ownsTeam(i)||!t.wildcardTargets?.length)return notice('No wildcard slot is available for this lot.')
 const reverse=state.settings?.mode==='reverse',min=state.bid+1
 const uncontested=!state.bid&&!state.teams.some((team,j)=>j!==i&&team.open&&!state.passed.includes(j))
 const max=uncontested?1:t.max
 if(reverse&&t.max<livePrice())return notice('Wait for the price to fall within your budget.')
 if(!reverse&&max<min)return notice('You cannot afford another bid.')
 popup('Use wildcard',`<p>Place this ${names[state.pos].toLowerCase()} into a different vacant slot. Your wildcard is only used if you win the player. The positional penalty below reduces the final XI score, not the original player rating.</p><form id="wildForm"><label for="wildSlot">Lineup position</label><select id="wildSlot">${t.wildcardTargets.map(p=>`<option value="${p}">${names[p]} · −${positionPenalty(state.pos,p)} OVR</option>`).join('')}</select>${reverse?'':`<label for="wildAmount">Total bid (€M)</label><div class="amountField"><span>€</span><input id="wildAmount" type="number" required min="${min}" max="${max}" step="1" value="${min}"><span>M</span></div>`}<p>One wildcard per manager. If you lose the auction, you keep it.</p><button class="yellow" type="submit">${reverse?'Claim at current price':'Place wildcard bid'}</button></form>`)
 $('#wildForm').onsubmit=e=>{e.preventDefault();if(state.rev!==rev){modal.close();return notice('The lot changed. Try again.')}const slot=$('#wildSlot').value,price=reverse?livePrice():Number($('#wildAmount').value);if(!reverse&&(!Number.isSafeInteger(price)||price<min||price>max))return notice('Choose a valid bid.');if(reverse&&price>t.max)return notice('Wait for a lower price.');modal.close();send(reverse?'claim':'bid',i,slot,price)}
}
function marketSeat(){return role===-1?(state.linked?0:state.marketTurn):role}
function availableUpgrades(seat){
 const team=state.teams[seat];if(!team)return []
 const cash=Math.min(state.marketAllowance?.[seat]||0,team.money)
 return team.players.flatMap(give=>(state.marketCandidates||[]).filter(want=>isFreeAgentUpgrade(give,want,cash)).map(want=>({give,want,fee:want.price})))
}
function marketOffer(target){
 const seat=marketSeat(),t=state.teams[seat],rev=state.rev,moves=availableUpgrades(seat).filter(m=>m.want.name===target)
 if(seat!==state.marketTurn||!moves.length)return notice('No affordable replacement is available on your turn.')
 const want=moves[0].want,cash=Math.min(state.marketAllowance[seat],t.money)
 popup('Sign '+want.name,`<p>Sign this free agent for €${want.price}M and release one player in the same position. You will not receive a refund.</p><form id="freeAgentForm"><label for="freeAgentGive">Player to release</label><select id="freeAgentGive">${moves.map(m=>`<option value="${esc(m.give.name)}">${esc(m.give.name)} · ${effectiveRating(m.give)} effective OVR · ${m.give.pos}</option>`).join('')}</select><div id="freeAgentSummary" class="stealSummary"></div><button type="submit" class="yellow wide">Confirm signing · €${want.price}M</button></form>`)
 const summary=()=>{const m=moves.find(m=>m.give.name===$('#freeAgentGive').value);$('#freeAgentSummary').textContent=m?'+ '+(effectiveRating(want)-effectiveRating(m.give))+' XI points · €'+(cash-want.price)+'M remaining':''}
 $('#freeAgentGive').onchange=summary;summary()
 $('#freeAgentForm').onsubmit=e=>{e.preventDefault();if(state.rev!==rev){modal.close();return notice('The market changed. Choose a free agent again.')}const give=$('#freeAgentGive').value;if(!moves.some(m=>m.give.name===give))return notice('Choose an affordable upgrade.');modal.close();send('marketSign',seat,JSON.stringify({give,want:want.name}))}
}
function marketSummaryMarkup(s){
 const signings=(s.marketSignings||[]).map(o=>`<div class="tradeCard"><small>${esc(s.teams[o.seat].name)} · ${esc(o.pos)}</small><strong>${esc(o.want)} signed</strong><p>Released ${esc(o.give)} · €${o.cash}M · +${o.gain} XI points</p></div>`)
 // Retained only for completed legacy rooms; no new steals are possible.
 const legacy=(s.trades||[]).map(o=>`<div class="tradeCard"><small>${esc(s.teams[o.from].name)} · Previous transfer</small><strong>${esc(o.give)} ↔ ${esc(o.want)}</strong><p>€${o.cash}M fee</p></div>`)
 return [...signings,...legacy].join('')||'<p class="wait">No free-agent signings were made.</p>'
}
function marketCenter(){
 const seat=marketSeat(),turn=state.marketTurn,mine=seat===turn&&!isSpectator(),team=state.teams[turn]
 const cash=team?Math.min(state.marketAllowance[turn],team.money):0
 const options=mine?availableUpgrades(seat):[],candidates=(state.marketCandidates||[]).slice().sort((a,b)=>b.rating-a.rating||a.name.localeCompare(b.name))
 return `<section class="lot marketPanel freeAgentMarket"><div class="marketHeading"><h2>Free Agent Market</h2><p>One optional signing per manager. Pay the listed price to upgrade your own XI. No opponent loses a player.</p></div><div class="marketTurn"><small>${mine?'Your turn':'Current manager'}</small><strong>${esc(team?.name||'Free Agent Market')}</strong><span>€${cash}M available</span></div><div class="marketTimer"><div><span>Time to sign or pass</span><strong id="marketClock">${Math.max(0,Math.ceil(((state.marketDeadline||0)-state.serverNow)/1000))}s</strong></div><div id="marketClockTrack" class="marketClockTrack" role="progressbar" aria-label="Market turn time remaining" aria-valuemin="0" aria-valuemax="${state.marketSeconds||MARKET_SECONDS}" aria-valuenow="${Math.max(0,Math.ceil(((state.marketDeadline||0)-state.serverNow)/1000))}"><i id="marketClockFill"></i></div><small>Automatically passes when time runs out.</small></div><div class="freeAgentList">${candidates.map(p=>{
  const canSign=mine&&options.some(m=>m.want.name===p.name),status=mine?(p.price>cash?'Above budget':canSign?'Choose replacement':'No eligible upgrade'):''
  return `<article class="freeAgentCard${canSign?' affordable':''}"><div class="agentRating"><strong>${p.rating}</strong><small>${esc(p.pos)}</small></div><div class="agentIdentity"><strong>${esc(p.name)}</strong><span>€${p.price}M</span></div>${mine?`<button class="${canSign?'yellow':'plain'} agentAction" data-act="marketOffer" data-player="${esc(p.name)}" ${canSign&&online?'':'disabled'}>${esc(status)}</button>`:''}</article>`
 }).join('')}</div>${mine?'<button class="plain wide marketPass" data-act="marketPass">Keep my XI · pass turn</button>':'<p class="wait">Only the current manager can sign a free agent.</p>'}<details class="marketRules"><summary>How prices work</summary><p>Premium fees use the original starting budget: 80 OVR = 10%, 90 = 25%, 95 = 45%, 98 = 60% and 99 = 65%. Prices between tiers are interpolated. Your released player earns no refund.</p></details><h3>Completed signings</h3>${marketSummaryMarkup(state)}</section>`
}
function simulationButton(){return isHost()?`<button class="simLaunch wide" data-act="simulate">${state.teams.length>2?'Simulate mini-league':'Simulate match'} →</button>`:'<p class="wait">The host can simulate the final squads.</p>'}
const powerLabels={scout:['Private scout','Reveal every remaining clue on one eligible lot privately and receive a 3% starting-budget bonus.'],budget:['Budget boost','Add 5% of your starting budget immediately.'],refund:['Signing cashback','Refund the full fee of one previous signing, up to 7% of your starting budget.'],shield:['Transfer shield (retired)','Previously used to protect a signed player; free agents cannot take anyone from your team.']}
function powerMarkup(){
 const p=state.power;if(!p)return ''
 const [title,description]=powerLabels[p.kind]||['Power card','One use per auction.']
 return `<div class="privatePower"><div class="powerTitle"><span>Private power card</span><small>${p.used?'Used':'1 use'}</small></div><strong>${title}</strong><p>${description}${p.bonus?' +€'+p.bonus+'M.':p.cashbackCap?' Maximum €'+p.cashbackCap+'M.':''}</p>${p.hint?'<div class="privateClue"><small>Your private clues</small><strong>'+esc(p.hint)+'</strong></div>':''}${p.protected?'<p>Protected: '+esc(p.protected)+'</p>':''}${!p.used?'<button class="plain powerUse" data-act="usePower" '+(!p.available||!online?'disabled':'')+'>Use power card</button>':''}</div>`
}
function usePower(){
 const p=state.power,seat=role<0?0:role
 if(!p?.available||p.used)return
 if(p.kind==='scout'||p.kind==='budget'){confirmAction(powerLabels[p.kind][0]+'?',powerLabels[p.kind][1]+' This uses your only card.','Use card',()=>send('power',seat,undefined,state.lot));return}
 const players=state.teams[seat].players
 if(!players.length)return notice('Sign a player first.')
 const title=powerLabels[p.kind][0]
 popup(title,`<p>${powerLabels[p.kind][1]} This uses your only card.</p><form id="powerForm"><label for="powerPlayer">Choose a signed player</label><select id="powerPlayer">${players.map(x=>'<option value="'+esc(x.name)+'">'+esc(x.name)+' · '+x.pos+' · €'+x.price+'M</option>').join('')}</select><button class="yellow" type="submit">Use card</button></form>`)
 $('#powerForm').onsubmit=e=>{e.preventDefault();const name=$('#powerPlayer').value;modal.close();send('power',seat,name)}
}
// A sold lot is animated only when a new signing arrives, not on sync packets.
let recentSale=null,auctionVisual=null,kickoffTimer
function auctionSaleFeedback(win){
 if(!win)return ''
 const linked=state.linked,me=mySeat(),own=!isSpectator()&&linked&&(state.duel||role>=0)&&win.seat===me
 const title=own?'Player signed!':state.teams[win.seat].name+' signed the player'
 return roundFeedback(own?'correct':linked&&state.duel?'incorrect':'neutral',title,win.name+' · '+win.rating+' OVR'+(effectiveRating(win)!==win.rating?' → '+effectiveRating(win)+' effective OVR':'')+' · €'+win.price+'M')
}
function saleCard(win,animate=false){
 if(!win)return ''
 return `<div class="saleCard ${animate?'saleFlip':''} t${win.seat}" style="${teamKitStyle(win.seat)}" aria-label="${esc(win.name)} · ${win.rating} overall · sold for €${win.price}M"><div class="saleCardInner"><div class="saleFace saleFront" aria-hidden="true"><span>?</span></div><div class="saleFace saleBack"><div class="saleCardMeta"><span>SOLD</span><b>${win.rating} <small>OVR</small></b></div><strong>${esc(win.name)}</strong><div class="saleCardFoot"><span>${esc(state.teams[win.seat].name)}</span><b>€${win.price}M</b></div></div></div></div>`
}
function finalSigning(){return state.sold&&state.done&&recentSale?saleCard(recentSale,true):''}
const reactionLabels={fire:'Fire',clap:'Applause',goal:'Goal',shock:'Surprised',save:'Great save'}
function reactionSeat(){return role>=0?role:state?.linked?0:state?.turn??0}
function currentReaction(i){return state?.reactions?.find(r=>r.seat===i&&r.lot===state.lot)}
function reactionAge(r){return Math.max(0,Date.now()+clockOffset-r.at)}
function displayReaction(i){
 const previous=currentReaction(i),sticker=state?.phase==='auction'&&state.chat?.messages?.findLast(m=>m.seat===i&&m.reaction&&Object.hasOwn(roomEmojis,m.text))
 if(sticker&&(!previous||sticker.at>=previous.at))return {id:'chat-'+sticker.id,kind:sticker.text,at:sticker.at,sticker:true}
 return previous
}
function reactionBubble(i){
 const r=displayReaction(i),emoji=r&&(r.sticker?chatSticker(r.kind):reactionChoices[r.kind]),label=r&&(r.sticker?roomEmojis[r.kind][0]:reactionLabels[r.kind])
 if(!emoji||reactionAge(r)>=3600)return ''
 return `<span class="reactionBubble" style="animation-delay:-${Math.round(reactionAge(r))}ms" aria-label="${esc(state.teams[i].name)}: ${esc(label)}">${emoji}</span>`
}
let sentReactionAt=0
function reactionEnabled(){
 const r=currentReaction(reactionSeat())
 return !isSpectator()&&!!state?.duel&&state.phase==='auction'&&!state.sold&&!state.paused&&(online||(!state.linked&&role<0))&&(!r||reactionAge(r)>=1800)&&Date.now()-sentReactionAt>=1800
}
function reactionsDock(){
 if(roomIsOnline()||!state.duel||state.sold||state.paused||state.phase!=='auction')return ''
 return `<div class="reactionDock"><span>React</span><div class="reactionButtons">${Object.entries(reactionChoices).map(([key,emoji])=>`<button type="button" data-act="react" data-reaction="${key}" aria-label="React: ${reactionLabels[key]}" title="${reactionLabels[key]}" ${reactionEnabled()?'':'disabled'}>${emoji}</button>`).join('')}</div></div>`
}
function refreshReactionButtons(){document.querySelectorAll('[data-reaction]').forEach(b=>{b.disabled=!reactionEnabled()})}
function refreshReactions(){
 document.querySelectorAll('[data-reaction-seat]').forEach(el=>{
  const i=Number(el.dataset.reactionSeat),r=displayReaction(i),key=r?String(r.id):''
  if(el.dataset.reactionId===key)return
  el.dataset.reactionId=key;el.innerHTML=reactionBubble(i)
 })
 refreshReactionButtons()
}
function sendReaction(kind){
 if(!reactionEnabled()||!Object.hasOwn(reactionChoices,kind))return
 sentReactionAt=Date.now();refreshReactionButtons()
 send('react',reactionSeat(),kind,state.lot)
}
function showKickoff(label='Kick-off'){
 const el=$('#kickoffTransition')
 if(!el||typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches)return
 clearTimeout(kickoffTimer);const title=el.querySelector?.('strong');if(title)title.textContent=label;el.hidden=false
 kickoffTimer=setTimeout(()=>{el.hidden=true},850)
}
function pauseControl(){
 return isHost()&&!state.done&&state.phase==='auction'?`<button class="pauseAuction" data-act="auctionPause" ${roomIsOnline()&&!online?'disabled':''}>${icon(state.paused?'play':'pause')}<span>${state.paused?'Resume':'Pause'}</span></button>`:''
}
function biddingBudget(){
 if(isSpectator())return ''
 const seat=state.linked?mySeat():state.duel?(state.turn??state.lead):null,team=state.teams[seat]
 return team?`<div class="bidBudget"><span>${state.linked?'Your budget':esc(team.name)+' budget'}</span><strong>€${team.money}M</strong></div>`:''
}
function pausedAuctionControls(){
 return `<div class="pausedAuction" role="status"><strong>${icon('pause')} Auction paused</strong><p>${isHost()?'Bidding and countdowns are frozen.':'Waiting for the host to resume.'}</p>${isHost()?'<button class="yellow wide" data-act="auctionPause">Resume auction</button>':''}</div>`
}
function center(){
 if(state.phase==='market')return marketCenter()
 let {teams,sold,lot,pos,hints,bid,lead,log,done}=state,win=log.at(-1),host=isHost()
 const reverse=state.settings?.mode==='reverse'
 const best=Math.max(...teams.map(t=>t.score)),winners=teams.filter(t=>t.score===best)
 let result=done?`<div class="result">${icon('cup')}<strong>${winners.length===1?esc(winners[0].name)+' wins!':winners.length===teams.length?'A draw!':'Draw: '+winners.map(t=>esc(t.name)).join(' &amp; ')}</strong><div>${teams.map((t,i)=>`<p class="t${i}">${esc(t.name)} <b>${t.score} pts</b></p>`).join('')}</div></div>`:''
 if(state.phase==='results'&&state.settings?.market)return `<section class="lot marketPanel finalMarket"><div class="marketHeading"><span class="eyebrow">Final standings</span><h2>Full-time</h2></div>${finalSigning()}${result}<h3>Free-agent summary</h3>${marketSummaryMarkup(state)}${simulationButton()}${host?'<button class="yellow wide" data-act="reset">Play again</button>':'<p class="wait">Auction complete</p>'}</section>`
 return `<section class="lot auctionLot"><div class="photo ${sold?'revealed':'unrevealedLot'}"><span class="number">Lot ${String(lot).padStart(2,'0')} <em>/ ${teams.length*draftSize(state.formation)}</em></span>
 ${pauseControl()}${host&&!sold&&!state.duel&&!state.paused?`<button class="skip" data-act="skip" ${bid?'disabled':''} title="Draw a different player in this position">Skip ${icon('next')}</button>`:''}
 ${sold?saleCard(win,!!recentSale):'' }
 <div class="position">${sold?'':'<span class="positionLabel">Current position</span>'}${names[pos]}${sold&&win.wildcard?' · Wildcard → '+win.pos:''}</div><div class="lotProgress" aria-hidden="true"><span style="width:${100*(lot-1+Number(sold))/(teams.length*draftSize(state.formation))}%"></span></div></div>
 <div class="deck">${sold?auctionSaleFeedback(win):''}${done?result+simulationButton():clues(hints,host||state.duel)}
 <div class="auctionActions"><div class="bidSummary"><div class="value"><div><label>${sold?'Sold to '+esc(teams[lead].name):reverse?'Current asking price':bid?'Current bid':'Opening bid'}</label><strong ${reverse&&!sold?'data-live-price':''}>€${reverse&&!sold?livePrice():bid||1}M</strong>${bid&&!sold?`<span class="t${lead}" style="${teamKitStyle(lead)}">${esc(teams[lead].name)} leads</span>`:''}</div></div>
 ${biddingBudget()}</div>${clockMarkup()}
 ${!state.paused&&!sold&&!state.duel&&!isSpectator()?`<div class="offers">${host?teams.map(offer).join(''):offer(teams[role],role)}</div>`:''}
 ${state.paused?pausedAuctionControls():state.duel?(reverse?reverseControls():duelControls()):host?`<div class="sell"><button class="square" title="${sold?'Reverse sale':'Undo last bid'}" aria-label="${sold?'Reverse sale':'Undo last bid'}" data-act="undo" ${bid?'':'disabled'}>${icon('undo')}</button><button class="yellow" data-act="${done?'reset':sold?'next':'sell'}" ${bid?'':'disabled'}>${icon(done?'cup':sold?'next':'gavel')}${done?'Play again':sold?'Next player':'Sell player'}</button></div>`:`<p class="wait">${done?'Auction complete':online?'Waiting for the auctioneer':'Reconnecting…'}</p>`}
 </div>${!done?powerMarkup():''}${reactionsDock()}</div></section>`
}
function render(s){
 if(typeof rememberRevealed==='function')rememberRevealed(s)
 const priorScreen=screen,fromLobby=screen==='lobby'&&['auction','quiz','journey'].includes(s.phase)
 const sameGame=state&&state.rev===s.rev&&state.phase===s.phase
 const chatOnly=sameGame&&chatSequence(state)!==chatSequence(s)
 const reactionOnly=screen==='auction'&&auctionVisual?.code===code&&sameGame&&(state.reactionSeq||0)!==(s.reactionSeq||0)
 const previousState=state,previousSimulation=state?.simulation;state=s;clockOffset=(s.serverNow||Date.now())-Date.now()
 if(chatOnly||reactionOnly){if(screen==='auction')refreshReactions();syncRoomChat();return}
 theatreRemember(s,previousState,priorScreen);if(!theatreAvailable(s))disposeTheatre()
 recentSale=screen==='auction'&&auctionVisual?.code===code&&s.log?.length>auctionVisual.count?s.log.at(-1):null
 auctionVisual={code,count:s.log?.length||0}
 if(priorScreen==='lobby'&&s.phase!=='lobby')disposeLobbyDuel()
 if(fromLobby)showKickoff()
 if(s.phase==='lobby'){renderLobby();return}
 if(s.phase==='quiz'){if(s.quiz.phase==='finished'){if(priorScreen==='quiz')showKickoff('Full-time');renderGameResults();return}renderQuiz();return}
 if(s.phase==='journey'){if(s.journey.phase==='finished'){if(priorScreen==='journey')showKickoff('Full-time');renderGameResults();return}renderJourney();return}
 if(s.phase==='simulation'){if(priorScreen==='results'){if(!previousSimulation)showKickoff('Match simulation');else{renderGameResults();return}}renderSimulation();return}
 if(s.done&&s.phase!=='market'){if(priorScreen==='auction')showKickoff('Full-time');renderGameResults();return}
 screen='auction';document.body?.setAttribute?.('data-game-theme','auction');$('#entry').hidden=true;$('#auction').hidden=false
 $('#editBudget').hidden=!isHost()||s.started||s.settings?.mode==='reverse'
 $('#code').textContent=code
 $('#invite').hidden=!isHost();syncHeader()
 $('#role').className=s.lobbyEnabled?'auctionMeta':''
 $('#role').innerHTML=s.lobbyEnabled?'<span class="metaHost">'+(isSpectator()?'Spectator':isHost()?'Host · '+esc(s.teams[mySeat()].name):esc(s.teams[mySeat()].name))+'</span><span class="metaFormation">'+(s.settings?.format==='quick'?'Quick Draft · ': '')+s.formation+'</span><span>'+icon('users')+s.teams.length+' managers</span><span>'+icon('gavel')+(s.settings?.mode==='reverse'?'Reverse auction':'Classic auction')+'</span>':role===-1?`<button class="mode" data-act="mode" title="Switch game mode">${icon(s.duel?'users':'gavel')}${s.duel?(s.teams.length===2?'1v1':s.teams.length+' players'):'Auctioneer'} ▾</button>`:icon('users')+(isSpectator()?'Spectator':esc(s.teams[role]?.name||'Manager'))
 $('#invite').innerHTML=icon('invite')+(s.duel&&!s.started&&!s.linked?'Host / invite':s.teams.length===2&&s.duel?'Invite friend':'Invite friends')
 $('.join').hidden=role!==-1||s.lobbyEnabled
 const rail=$('#squadRail'),newSquadRoom=squadViewRoom!==code||priorScreen!=='auction'
 if(newSquadRoom){squadViewRoom=code;squadViews={};squadRailOffset=0}
 else squadRailOffset=Number(rail?.scrollLeft)||0
 theatreViewSwitch();renderAuctionArena()
 const newRail=$('#squadRail');if(newRail){newRail.scrollLeft=squadRailOffset;}
 refreshReactions()
 $('#bottom').innerHTML=`<button data-act="history">${icon('clock')}Auction history <small>${s.log.length}</small></button>`
}
function hostSetup(){
 if(state.lobbyEnabled||!state.duel||state.started||state.linked){invite();return}
 popup('Host room',`<p>Choose the total number of managers (including you) and the starting budget per manager.</p>
 <form id="hostForm"><label for="playerCount">Players</label>
 <select id="playerCount" name="players">${[2,3,4].map(n=>`<option value="${n}" ${state.teams.length===n?'selected':''}>${n} players · invite ${n-1}</option>`).join('')}</select>
 <label for="hostBudget">Budget per team · € millions</label>
 <div class="amountField"><span>€</span><input id="hostBudget" name="budget" required type="number" inputmode="numeric" min="30" max="999" step="1" value="${state.budget}"><span>M</span></div>
 <button class="yellow" id="hostSubmit" type="submit">Save &amp; invite</button></form>`)
 $('#hostForm').onsubmit=async e=>{
  e.preventDefault()
  const count=Number($('#playerCount').value),budget=$('#hostBudget').valueAsNumber
  if(![2,3,4].includes(count)||!Number.isSafeInteger(budget)||budget<MIN_BUDGET||budget>999)return notice('Choose 2–4 players and a whole budget from €30M to €999M.')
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
 popup(all?'Auction history':esc(state.teams[i].name),`<p>${all?rows.length+' of '+state.teams.length*draftSize(state.formation)+' players sold':rows.length+' / '+draftSize(state.formation)+' players · '+state.teams[i].score+' effective XI points · €'+state.teams[i].money+'M left'}</p>`+
 (rows.length?rows.slice().reverse().map(p=>`<div class="item t${p.seat}"><b>${p.pos}${p.wildcard?' ★':''}</b><div>${esc(p.name)}<small>${esc(state.teams[p.seat].name)} · ${p.rating} OVR</small></div>€${p.price}M</div>`).join(''):'<p>Signings will appear here after the first sale.</p>'))
}
function playerInfo(i,name){
 const t=state.teams[i],p=t?.players.find(p=>p.name===name)
 if(!p)return notice('This player is no longer in that squad.')
 const info=teamInfo(t,p),links=t.players.filter(q=>q.name!==p.name).map(q=>({q,...sharedChemistry(info,teamInfo(t,q))})).filter(x=>x.clubs.length||x.nation)
 popup(esc(p.name),`<div class="playerProfile t${i}" style="${teamKitStyle(i)}"><div class="profileHero"><div class="profileCrest">${crest(i)}</div><div><small>${esc(t.name)} · ${esc(info.nation||'Nationality not recorded')}</small><strong>${p.rating} <span>OVR</span></strong>${info.tier?'<span class="playerTier '+(info.tier==='legend'?'legendTier':'')+'">'+esc(info.tier[0].toUpperCase()+info.tier.slice(1))+'</span>':''}</div></div>
 <div class="profileStats"><div><small>Signing fee</small><b>€${p.price}M</b></div><div><small>Assigned position</small><b>${esc(p.pos)}</b></div><div><small>Position fit</small><b>${info.penalty?'−'+info.penalty+' OVR':'Natural'}</b></div></div>
 ${info.penalty?`<p class="fitHint">Natural position: ${esc(info.naturalPos)}. Effective rating in this slot: ${Math.max(35,p.rating-info.penalty)}.</p>`:''}
 <h3>Known clubs</h3><div class="profileClubs">${info.clubs.length?info.clubs.map(c=>'<span>'+esc(c)+'</span>').join(''):'<p>No club records available.</p>'}</div>
 <h3>Chemistry links · ${links.length}</h3>${links.length?links.map(({q,clubs,nation})=>`<div class="profileLink"><b>${esc(q.name)}</b><small>${esc([...clubs,nation?'National team: '+nation:''].filter(Boolean).join(' · '))}</small></div>`).join(''):'<p>No known club or national-team links with signed players yet.</p>'}<small>Historical links use selected club records; players need not have been teammates at the same time.</small></div>`)
}
function kitPicker(i){
 if(!ownsTeam(i))return
 popup('Kit color',`<div class="kitChoices">${kitPalette.map(([name,color],k)=>`<button class="kitOption" data-act="kitColor" data-i="${i}" data-kit="${k}" aria-pressed="${(state.teams[i].kit??i)===k}"><i style="background:${color}"></i><span>${name}</span></button>`).join('')}</div>`)
}
function toggleSquadView(i,mode){
 if(!state?.teams[i]||!['pitch','list'].includes(mode)||(typeof isTheatreView==='function'&&isTheatreView()))return
 squadViews[i]=mode
 const card=document.querySelector('[data-team-seat="'+i+'"]')
 const pitch=card?.querySelector?.('[data-squad-pitch]'),list=card?.querySelector?.('[data-squad-list]')
 if(pitch)pitch.hidden=mode==='list';if(list)list.hidden=mode==='pitch'
 card?.querySelectorAll?.('[data-act="squadView"]')?.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===mode)))
}
function jumpSquad(i){
 const rail=$('#squadRail'),card=rail?.querySelector?.('[data-team-seat="'+i+'"]')
 if(!card)return
 const left=card.offsetLeft
 if(typeof rail.scrollTo==='function')rail.scrollTo({left,behavior:typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})
 else rail.scrollLeft=left
}
function squadRailMarkup(){
 const order=state.teams.map((_,i)=>i),me=state.linked&&!isSpectator()?mySeat():null
 if(me!=null&&order.includes(me)){order.splice(order.indexOf(me),1);order.unshift(me)}
 return `<div class="squadNavigation" aria-label="Browse squads">${order.map(i=>{const t=state.teams[i];return `<button class="t${i}" style="${teamKitStyle(i)}" data-act="jumpSquad" data-i="${i}" aria-label="View ${esc(t.name)}"><b>${esc(t.name)}${me===i?' · You':''}</b><span>€${t.money}M · ${t.players.length}/${draftSize(state.formation)}</span></button>`}).join('')}</div><div id="squadRail" class="squadRail" aria-label="Squads">${order.map((i,n)=>side(state.teams[i],i,n)).join('')}</div>`
}
function updateSquadStatus(){
 document.querySelectorAll('[data-team-seat]').forEach(el=>{
  const i=Number(el.dataset.teamSeat),status=teamAuctionStatus(i)
  el.classList.toggle('current',activeManager(i));el.classList.toggle('ineligibleSquad',status.dim)
  const label=el.querySelector('[data-team-status]')
  if(label){label.classList.toggle('notEligible',status.dim);label.title=status.text;const span=label.querySelector('span');if(span)span.textContent=status.text}
 })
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
// One room menu, shared by every game. Restarting a multiplayer room is host-only.
let headerScreen='',ballFrame=0,headerBallStart=null
function closeRoomMenu(){
 const menu=$('#roomMenu'),toggle=$('#roomMenuButton')
 if(menu)menu.hidden=true
 toggle?.setAttribute?.('aria-expanded','false')
}
function syncHeader(){
 syncRoomChat()
 const field=$('#headerPlayfield'),menu=$('#roomMenu'),restart=$('#menuRestart'),leaveItem=$('#menuLeave')
 const home=screen==='home',inRoom=['lobby','auction','quiz','journey','results','simulation'].includes(screen)
 const entering=headerScreen!==screen
 if(entering){closeRoomMenu();headerScreen=screen;if(!['quiz','journey','results'].includes(screen)&&typeof resetQuizSoundRound==='function')resetQuizSoundRound()}
 if(field){field.hidden=!home;if(home)bindHeaderBall(field,entering);else if(ballFrame&&typeof cancelAnimationFrame==='function'){cancelAnimationFrame(ballFrame);ballFrame=0}}
 if(!menu||!restart||!leaveItem)return
 restart.hidden=!home&&!inRoom
 restart.disabled=inRoom&&(isSpectator()||(!roomIsOnline()&&!isHost())||roomIsOnline()&&!online)
 const count=state?.restartVotes?.filter(Boolean).length||0,voted=state?.restartVotes?.[mySeat()]
 const note=$('#restartNote');if(note)note.textContent=inRoom&&roomIsOnline()?count+' / '+state.teams.length:restart.disabled?'Host only':''
 const pauseItem=$('#menuAuctionPause');if(pauseItem){pauseItem.hidden=screen!=='auction'||state?.phase!=='auction'||!isHost()||state.done;pauseItem.disabled=roomIsOnline()&&!online;pauseItem.innerHTML=icon(state?.paused?'play':'pause')+' <span>'+(state?.paused?'Resume auction':'Pause auction')+'</span>'}
 const transfer=$('#menuTransferHost');if(transfer){transfer.hidden=!inRoom||!roomIsOnline()||!isHost();transfer.disabled=!online}
 const inviteItem=$('#menuInvite');if(inviteItem)inviteItem.hidden=!inRoom||!roomIsOnline()
 const info=$('#roomPresence');if(info){info.hidden=!inRoom||!roomIsOnline();info.textContent=(!inRoom||!state?'':!online?'Reconnecting…':isSpectator()?'Watching':isHost()?'Host':(state.teams[state.hostSeat||0]?.name||'Manager')+' hosting')+(spectatorCount?' · '+spectatorCount+' watching':'')+(count?' · Restart '+count+'/'+state.teams.length:'');info.classList.toggle?.('offline',!online)}
 const label=restart.querySelector?.('span');if(label)label.textContent=home?'Restart warm-up':inRoom&&roomIsOnline()?(voted?'Withdraw restart vote':'Vote to restart'):'Restart game'
 leaveItem.hidden=home
 const leaveLabel=leaveItem.querySelector?.('span');if(leaveLabel)leaveLabel.textContent=inRoom&&!state?.solo?'Leave room':'Back to home'
}
function bindHeaderBall(field,entering=false){
 const ball=$('#headerKick')
 if(!ball?.addEventListener)return
 if(ball.dataset.bound){if(entering)headerBallStart?.();return}
 ball.dataset.bound='1'
 let vx=0,vy=0,x=0,y=0,spin=0,last=0,enteringDrop=false,grounded=false
 function bounds(){return [Math.max(0,field.clientWidth-ball.offsetWidth),Math.max(0,field.clientHeight-ball.offsetHeight-2)]}
 function draw(){ball.style.left=x+'px';ball.style.top=y+'px';ball.style.transform='rotate('+spin+'deg)'}
 const reduced=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches
 function stop(){if(ballFrame&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(ballFrame);ballFrame=0}
 function settle(){
  const [w,h]=bounds();x=Math.max(0,Math.min(w,x));y=h;vx=vy=0;grounded=true;enteringDrop=false;stop();draw()
 }
 function step(dt,w,h){
  if(Math.abs(vx)>0.1){
   x+=vx*dt
   if(x<0||x>w){x=Math.max(0,Math.min(w,x));vx=w===0?0:(x===0?1:-1)*Math.abs(vx)*.72}
   vx*=Math.exp(-(grounded?3.8:.35)*dt)
  }
  if(!grounded){
   vy+=1800*dt;y+=vy*dt
   if(enteringDrop&&y>=0)enteringDrop=false
   if(!enteringDrop&&y<0){y=0;vy=Math.abs(vy)*.52}
   if(y>=h){
    y=h;enteringDrop=false
    if(vy<65||h===0){vy=0;grounded=true}
    else{vy=-Math.abs(vy)*.64;vx*=.87}
   }
  }else y=h
  // Roll proportional to travel and let the ball spin in the air.
  spin=(spin+vx*dt*180/(Math.PI*Math.max(1,ball.offsetWidth/2))+(enteringDrop?70*dt:0))%360
 }
 function move(t){
  ballFrame=0
  if(screen!=='home'||!field.isConnected)return
  if(reduced()){settle();return}
  const [w,h]=bounds()
  let remaining=Math.min(40,Math.max(0,t-last))/1000;last=t
  while(remaining>0){const dt=Math.min(.008,remaining);step(dt,w,h);remaining-=dt}
  if(grounded&&Math.abs(vx)<8){settle();return}
  draw();ballFrame=requestAnimationFrame(move)
 }
 function startDrop(){
  stop()
  const [w,h]=bounds();x=w/2;y=h;spin=0;vx=vy=0;grounded=true;enteringDrop=false
  if(reduced()||typeof requestAnimationFrame!=='function'){draw();return}
  grounded=false;enteringDrop=true;y=-(ball.offsetHeight||32);last=performance.now();draw();ballFrame=requestAnimationFrame(move)
 }
 headerBallStart=startDrop
 ball.addEventListener('click',e=>{
  if(screen!=='home')return
  stop()
  const f=field.getBoundingClientRect(),[w,h]=bounds()
  x=Math.max(0,Math.min(w,x));y=Math.max(0,Math.min(h,y))
  const dx=e.detail===0||!Number.isFinite(e.clientX)?0:e.clientX-(f.left+x+ball.offsetWidth/2)
  const direction=Math.abs(dx)>3?-Math.sign(dx):(x<w/2?1:-1)
  vx=direction*480;vy=-340;grounded=false;enteringDrop=false
  if(reduced()||typeof requestAnimationFrame!=='function'){x+=vx*.12;settle();return}
  last=performance.now();draw();ballFrame=requestAnimationFrame(move)
 })
 if(typeof ResizeObserver==='function')new ResizeObserver(()=>{
  if(!field.hidden&&ball.style.left){
   const [w,h]=bounds();x=Math.max(0,Math.min(w,x));y=grounded?h:enteringDrop?Math.min(h,y):Math.max(0,Math.min(h,y));draw()
  }
 }).observe(field)
 if(entering)startDrop()
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#roomMenu')?.hidden){closeRoomMenu();$('#roomMenuButton')?.focus?.()}})
document.addEventListener('click',e=>{
 if(!e.target.closest('#roomMenu,#roomMenuButton'))closeRoomMenu()
 const b=e.target.closest('button[data-act]');if(!b)return
 // Room-wide actions (such as Next player) have no manager index.
 // Omitting seat keeps JSON from serializing Number(undefined) as null.
 const a=b.dataset.act,i=b.dataset.i===undefined?undefined:Number(b.dataset.i)
 switch(a){
 case 'auctionPause':closeRoomMenu();if(isHost()&&state?.phase==='auction')send(state.paused?'resume':'pause');break
 case 'roomMenu':{const menu=$('#roomMenu');menu.hidden=!menu.hidden;b.setAttribute('aria-expanded',String(!menu.hidden));break}
 case 'menuRestart':{closeRoomMenu();if(screen==='home'){document.querySelector('#trainingReset')?.click();break}if(roomIsOnline()){voteRestart();break}if(!isHost()||!state)break;confirmAction('Restart this game?',state.solo?'Scores will be cleared and a new solo game will start.':['higher-lower','career-journey'].includes(state.gameMode)?'Scores will be cleared and everyone will return to the lobby.':'This clears the current auction and lineups. Managers keep their seats.','Restart game',()=>send('reset'));break}
 case 'menuTransferHost':closeRoomMenu();transferHost();break
 case 'menuInvite':closeRoomMenu();copy(code);break
 case 'menuLeave':{closeRoomMenu();if(['lobby','auction','quiz','journey','results','simulation'].includes(screen)){confirmAction(state?.solo?'End solo game?':'Leave this room?',state?.solo?'Return to the homepage. Your current score will be lost.':role===-1?'Closing the original room may disconnect your friends.':'You can rejoin with the same room code while the room is open.',state?.solo?'Back to home':'Leave room',leave)}else{transportCancel();homeScreen()}break}

 case 'react':sendReaction(b.dataset.reaction);break
 case 'usePower':usePower();break
 case 'simulate':send('simulate');break
 case 'shareQuiz':openQuizShare();break
 case 'viewResults':renderGameResults();break
 case 'viewSimulation':renderSimulation();break
 case 'rematch':if(isHost())confirmAction('Rematch in this room?','Keep the same managers, room code, starting budget and settings. Ready up again in the lobby.','Start rematch',()=>send('reset'));break
 case 'custom':if(!state.teams[i].naturalOpen&&state.teams[i].wildcardTargets?.length)chooseWildcard(i,'custom');else editMoney(false,i);break
 case 'bid':if(!state.teams[i].naturalOpen&&state.teams[i].wildcardTargets?.length)chooseWildcard(i);else send('bid',i,undefined,state.bid+1);break
 case 'claim':if(!state.teams[i].naturalOpen)chooseWildcard(i);else send('claim',i,undefined,livePrice());break
 case 'wildcard':chooseWildcard(i);break
 case 'marketOffer':marketOffer(b.dataset.player);break
 case 'marketPass':confirmAction('Pass your free-agent turn?','You will keep your current XI and cannot sign a free agent later.','Pass turn',()=>send('marketPass',marketSeat()));break
 case 'setBudget':editMoney(true);break
 case 'mode':{
  const target=state.duel?'Auctioneer':'1v1'
  const explanation=state.duel?'Run the auction for two other managers. You control bids and sales.':'Play against one friend. Take turns bidding or passing. The game handles sales.'
  confirmAction('Switch to '+target+'?',explanation+' This starts a fresh auction with €'+state.budget+'M per team.','Switch to '+target,()=>send('mode'))
  break
 }
 case 'help':popup('How to play',`<p><b>2–4 managers.</b> Host a room, select its size and budget, then invite your friends. Once everyone joins, the host chooses a formation and starts the auction. The owner manages the first team and guests take the remaining seats. The first clue is visible; additional clues unlock as the price changes.</p>
 <p><b>Automatic sales.</b> Take turns bidding or passing. Passing withdraws you from the current lot. When no other manager can or will raise, the highest bidder signs the player. If everyone passes before a bid, draw a replacement. If only one manager can sign a player, they sign for €1M or spend a forced-buy pass to draw another player in that position. If you can’t afford a raise, the other team wins the bid.</p>
 <p><b>Auctioneer mode.</b> Tap the mode beside Auction room to switch. A third person runs the auction for two managers and controls sales.</p>
 <p><b>Build your XI.</b> Every manager uses the same formation chosen in the lobby. Sign all 11 positions in Classic XI, or five in Quick Draft; wide midfield slots use the winger pool. Final XI points use position-adjusted ratings; wildcards keep their original rating but lose points for unsuitable positions.</p>
 <p><b>Starting budget.</b> The room owner can use Edit budget before the first bid or pass. Choose €30M–€999M per manager. Hint thresholds automatically scale to 5% and 10% for budgets of €200M or more. In Classic Auction, the host selects 0–3 forced-buy passes per manager (default 3). Ordinary bidding passes are unlimited. Only skipping a player you alone can sign spends a forced-buy pass. On a timer expiry, a forced purchase signs for €1M without spending a pass.</p>
 <p><b>Rotating player hints.</b> Three clues are drawn from each player’s larger clue bank for the game. Start with one clue. By default, hint two unlocks at €5M and hint three at €10M. Budget-scaled hints use 5% and 10% of the starting budget (rounded to whole millions).${REVERSE_AUCTION_ENABLED||state?.settings?.mode==='reverse'?' In reverse auction, they unlock as the price falls through the higher and lower thresholds.':''} The sale uncovers all three. Mystery lots hide every hint until the sale.</p>
 <p><b>Pause.</b> The host can freeze the auction, including timed bidding, and resume for everyone.</p>
 <p><b>Bidding.</b> Raise by €1M or tap Custom bid and enter the full price in millions. Enter 15 to bid €15M. Each other open spot needs €1M in reserve.</p>
 <p><b>Auctioneer controls.</b> Skip draws another player before bidding. Undo takes back a bid or reverses the latest sale before the next lot. Sell player locks the price and reveals the signing.</p>
 <p><b>Room controls.</b> Use the menu to vote to restart, transfer host privileges, or share the room code. Spectators join using Watch game and cannot bid, vote or guess. Refreshing restores your seat while the room is available.</p><p><b>Optional rules.</b> The host can choose Mystery cards, wildcards, a bidding timer, a post-auction Free Agent Market with one paid same-position upgrade per manager, era/league/legend filters and a shared random formation.${REVERSE_AUCTION_ENABLED||state?.settings?.mode==='reverse'?' Reverse auction starts high and drops until a manager claims. If a reverse timer is enabled, the player is signed for €1M after the floor countdown expires.':''}</p><p><b>Highest XI total wins.</b> Ratings are our estimates of peak ability. Equal totals mean a draw. Tap a signed player to inspect their position fit, clubs and chemistry links. Switch between pitch and list views.</p>`);break
 case 'name':rename(i);break
 case 'history':list();break
 case 'roster':list(i);break
 case 'playerInfo':playerInfo(i,b.dataset.player);break
 case 'kitPicker':kitPicker(i);break
 case 'kitColor':if(ownsTeam(i)){modal.close();send('kit',i,undefined,Number(b.dataset.kit))}break
 case 'auctionView':chooseAuctionView(b.dataset.view);break
 case 'theatreSquad':selectTheatreSquad(i);break
 case 'squadView':toggleSquadView(i,b.dataset.view);break
 case 'jumpSquad':jumpSquad(i);break
 case 'close':modal.close();break
 case 'reset':confirmAction('New auction?','This clears all lineups and restores €'+state.budget+'M per team. Managers keep their seats; hosted rooms return to the lobby.','Start new auction',()=>send('reset'));break
 case 'undo':if(state.sold)confirmAction('Reverse this sale?','Refund the fee and return to the last bid. The player’s identity has already been shown.','Reverse sale',()=>send('undo'));else send('undo');break
 case 'invite':if(isHost())hostSetup();else confirmAction('Leave room?','You can rejoin using the same code while the host is online.','Leave room',leave);break
 case 'copy':if($('#code').textContent==='—'){joinBox();break}if(isHost())hostSetup();else copy(code);break
 case 'join':joinBox();break
 case 'home':confirmAction('Leave this room?','This closes your current view. If you are hosting a peer room, the other managers will disconnect.','Return to home',leave);break
 default:send(a,i)
 }
})
