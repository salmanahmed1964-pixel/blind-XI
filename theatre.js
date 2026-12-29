// Presentation-only auction theatre. No auction commands or hidden player data
// originate here: everything displayed comes from the existing public room view.
let auctionViewPreference=(()=>{try{return localStorage.getItem('blindxi-auction-view')==='classic'?'classic':'theatre'}catch{return 'theatre'}})()
let theatreMemory=null,theatreAnimation='',theatreSquadSeat=null,theatrePitchOffset=0,theatreResetRail=false,theatreSceneMount=null
const theatreReduced=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches
function theatreAvailable(s=state){return !!s&&s.phase==='auction'&&!s.done}
function isTheatreView(){return theatreAvailable()&&auctionViewPreference==='theatre'}
function theatrePassed(s,i){return (Array.isArray(s.passed)?s.passed:s.passed==null?[]:[s.passed]).includes(i)}
function saleDialogue(s,win){
 const team=s.teams[win.seat],budget=team.budgetStart||s.budget||100,ratio=win.price/budget
 const announcement='Sold to '+team.name+' for €'+win.price+'M! '
 if(win.rating>=92&&ratio<=.05)return announcement+'Someone call the transfer police.'
 if(team.money<=budget*.12&&team.players.length<draftSize(s.formation))return announcement+'Financial fair play would like a word.'
 if(ratio>=.20)return announcement+'That’s a serious investment!'
 return announcement+['A deal is a deal.','Welcome to the squad!','Signed and sealed.'][Math.max(0,s.lot-1)%3]
}
function theatreRemember(s,previous,priorScreen){
 if(!theatreAvailable(s)){theatreMemory=null;theatreAnimation='';return}
 const key=String(code)+':'+s.lot+':'+s.log.length
 const old=theatreMemory,changedRoom=!old||old.room!==code||priorScreen!=='auction'||s.lot<old.lot
 const changedLot=changedRoom||old.lot!==s.lot||(!s.sold&&old.sold)||(!s.sold&&!s.bid&&old.firstHint!==s.hints[0])
 const win=s.sold?s.log.at(-1):null
 const bids=changedLot?{}:{...old.bids}
 if(s.bid&&Number.isInteger(s.lead))bids[s.lead]=s.bid
 const passes=Array.isArray(s.passed)?s.passed.length:Number(s.passed!=null),raises=changedLot?Number(!!s.bid):(old.raises||0)+Number(s.bid>old.bid)
 let event='',message
 if(s.paused){message='We’ll be back shortly. The auction is paused.';if(!old?.paused)event='pause'}
 else if(win){message=saleDialogue(s,win);if(changedLot||!old.sold)event='sold'}
 else if(changedLot){message=!changedRoom&&s.lot===old.lot&&!old.sold?'Tough crowd today. Here’s another '+(names[s.pos]||s.pos).toLowerCase()+'.':'Next lot: '+(names[s.pos]||s.pos)+'. Let’s begin.';event='lot'}
 else if(s.hints.length>old.hints){message=raises>=3&&s.bid>=Math.max(5,Math.round(s.budget*.07))?'Things are getting interesting! Another clue is in.':'Another clue is in. Read it carefully.';event='hint'}
 else if(s.bid>old.bid&&s.lead!=null){message='€'+s.bid+'M from '+s.teams[s.lead].name+'. '+(raises>=3&&s.lead!==old.lead?'Things are getting interesting!':s.bid>=s.budget*.20?'That’s a serious investment.':'Who’s going higher?');event='bid'}
 else if(passes>=(s.teams.length>2?2:1)&&passes>(old.passes||0)){message='Tough crowd today. Anyone interested?'}
 else if(old.paused){message='We’re back. Let the bidding continue.';event='resume'}
 else if(s.settings?.mode==='reverse'){message='The price is falling. Who will claim the player?'}
 else if(s.turn!=null&&s.forcedBuy){message=s.teams[s.turn].name+' has the only available position.'}
 else if(s.turn!=null&&s.bid){message='Do I hear €'+(s.bid+1)+'M?'}
 else if(s.turn!=null){message='Who will open at €1M?'}
 else message='Make your next move.'
 // Sync-only rerenders preserve the announcement, but never replay motion.
 const unchanged=!changedLot&&old.rev===s.rev&&old.paused===!!s.paused
 if(unchanged)message=old.message
 theatreAnimation=unchanged?'':event
 theatreMemory={key,room:code,lot:s.lot,sold:!!s.sold,bid:s.bid,hints:s.hints.length,firstHint:s.hints[0],lead:s.lead,rev:s.rev,paused:!!s.paused,bids,message,raises,passes}
 if(changedRoom){theatreSquadSeat=s.linked&&!isSpectator()?mySeat():0;theatrePitchOffset=0;theatreResetRail=true}
 if(!s.teams[theatreSquadSeat])theatreSquadSeat=0
}
function theatreViewSwitch(){
 const root=$('#auctionViewSwitch');if(!root)return
 root.hidden=!theatreAvailable()
 root.innerHTML=theatreAvailable()?'<button type="button" data-act="auctionView" data-view="theatre" aria-pressed="'+isTheatreView()+'">Theatre</button><button type="button" data-act="auctionView" data-view="classic" aria-pressed="'+(!isTheatreView())+'">Classic</button>':''
 $('#auction')?.classList?.toggle?.('theatreMode',isTheatreView())
}
function chooseAuctionView(view){
 if(!theatreAvailable()||!['classic','theatre'].includes(view)||auctionViewPreference===view)return
 auctionViewPreference=view;try{localStorage.setItem('blindxi-auction-view',view)}catch{}
 theatreAnimation='';renderAuctionArena();theatreViewSwitch()
}
function theatreCard(){
 const s=state,win=s.sold?s.log.at(-1):null
 return `<div class="theatrePlayerCard ${win?'is-sold':''} ${theatreAnimation==='sold'?'cardFlip':''}" ${win?'style="'+teamKitStyle(win.seat)+'"':''}><div class="theatreCardTop"><strong>${win?win.rating:'?'}</strong><span>${esc(win?.pos||s.pos)}</span></div><div class="theatrePlayerSilhouette" aria-hidden="true"><i></i><b></b></div><div class="theatreCardBottom">${win?`<strong>${esc(win.name)}</strong><span>${esc(s.teams[win.seat].name)} · €${win.price}M</span>`:'<strong>UNKNOWN</strong><span>Identity hidden</span>'}</div></div>`
}
function theatreHints(){
 const s=state
 if(s.mystery&&!s.sold)return '<div class="theatreMystery"><strong>Mystery card</strong><p>No hints until the signing is complete.</p></div>'
 return `<div class="theatreHints" aria-label="Player clues">${[0,1,2].map(i=>i<s.hints.length?`<div class="theatreHint ${theatreAnimation==='hint'&&i===s.hints.length-1?'newHint':''}"><span>HINT ${i+1}</span><strong>${esc(s.hints[i])}</strong></div>`:`<div class="theatreHint locked"><span>HINT ${i+1}</span><strong>Locked · ${esc(clueRequirement(i))}</strong></div>`).join('')}</div>`
}
function theatreSeat(i){
 const s=state,t=s.teams[i],status=teamAuctionStatus(i),passed=theatrePassed(s,i),lead=s.lead===i&&s.bid>0,sold=s.sold&&lead
 const active=activeManager(i),amount=theatreMemory?.bids[i],raise=lead&&!s.paused||sold
 const name=state.linked&&mySeat()===i?t.name+' (you)':t.name
 return `<div class="theatreSeat t${i} ${active?'is-active':''} ${status.dim?'is-dim':''} ${lead?'is-leading':''} ${sold?'is-winner':''} ${['bid','hint'].includes(theatreAnimation)&&lead?'just-raised':''} ${theatreAnimation==='sold'&&sold?'just-won':''}" style="${teamKitStyle(i)}" data-theatre-seat="${i}">
 <button type="button" class="seatInspect" data-act="theatreSquad" data-i="${i}" title="View ${esc(t.name)}’s squad" aria-label="View ${esc(t.name)}’s squad" aria-controls="theatreSquads">
 <div class="managerArt"><div class="seatSpotlight"></div><div class="managerFigure"><canvas class="managerCanvas" width="480" height="328" data-manager-art="${i}" data-raised="${raise?'yes':'no'}" data-won="${sold?'yes':'no'}" aria-hidden="true"></canvas>${sold||passed&&!s.sold||amount?`<div class="theatrePaddle ${raise?'raised':''} ${passed&&!s.sold?'passed':''}">${sold?'WON':passed&&!s.sold?'PASS':'€'+amount+'M'}</div>`:''}</div><span class="seatReaction" data-reaction-seat="${i}" aria-live="polite">${reactionBubble(i)}</span></div>
 <div class="managerDesk"><div class="deskName">${crest(i)}<strong>${esc(name)}</strong></div><div class="deskStats"><b>€${t.money}M</b><span>${t.players.length}/${draftSize(s.formation)} signed</span></div><span class="deskStatus" data-theatre-status>${sold?'Signed player':esc(status.text)}</span></div></button></div>`
}
function theatreTeamOrder(){
 const order=state.teams.map((_,i)=>i),me=state.linked&&!isSpectator()?mySeat():null
 if(me!=null&&order.includes(me)){order.splice(order.indexOf(me),1);order.unshift(me)}
 return order
}
function theatreSquadMarkup(){
 const order=theatreTeamOrder()
 return `<section class="theatreSquads" id="theatreSquads" aria-label="All starting squads"><div class="theatrePitchRail" id="theatrePitchRail" style="--seats:${order.length}">${order.map((i,n)=>side(state.teams[i],i,n,{pitchOnly:true})).join('')}</div></section>`
}
function theatreControls(){
 const s=state,host=isHost(),win=s.sold?s.log.at(-1):null,reverse=s.settings?.mode==='reverse'
 return `<div class="theatreActions auctionLot"><div class="theatreValue"><div><span>${win?'Sold for':reverse?'Asking price':s.bid?'Current bid':'Opening bid'}</span><strong ${reverse&&!s.sold?'data-live-price':''}>€${win?win.price:reverse?livePrice():s.bid||1}M</strong></div><div class="theatreValueContext">${win?'<b>Signed by '+esc(s.teams[win.seat].name)+'</b>':s.bid&&s.lead!=null?'<b style="'+teamKitStyle(s.lead)+'">'+esc(s.teams[s.lead].name)+' leads</b>':''}${clockMarkup()}</div>${biddingBudget()}</div>
 ${!s.paused&&!s.sold&&!s.duel&&!isSpectator()?'<div class="offers">'+(host?s.teams.map(offer).join(''):offer(s.teams[role],role))+'</div>':''}
 ${s.paused?pausedAuctionControls():s.duel?(reverse?reverseControls():duelControls()):host?`<div class="sell"><button class="square" aria-label="${s.sold?'Reverse sale':'Undo last bid'}" data-act="undo" ${s.bid?'':'disabled'}>${icon('undo')}</button><button class="yellow" data-act="${s.sold?'next':'sell'}" ${s.bid?'':'disabled'}>${icon(s.sold?'next':'gavel')}${s.sold?'Next player':'Sell player'}</button></div>`:'<p class="wait">Waiting for the auctioneer</p>'}
 </div>`
}
function theatreMarkup(){
 const s=state,win=s.sold?s.log.at(-1):null,reverse=s.settings?.mode==='reverse',message=theatreMemory?.message||'The auction is open.'
 return `<section class="theatreHall ${s.sold?'has-sale':''} ${theatreAnimation==='sold'?'saleEvent':''} ${s.paused?'hallPaused':''} ${theatreAnimation==='lot'?'newLot':''}" aria-label="Auction theatre">
 <div class="theatreBackdrop" id="theatreBackdrop" aria-hidden="true"></div><div class="theatreHallTop"><div class="theatreLotNo"><i></i> LOT ${String(s.lot).padStart(2,'0')} <span>/ ${s.teams.length*draftSize(s.formation)}</span></div><div class="theatreHallMode">${s.settings?.format==='quick'?'QUICK DRAFT · ':''}${reverse?'REVERSE':'CLASSIC'} AUCTION</div><div class="theatreStageControls">${pauseControl()}${isHost()&&!s.sold&&!s.duel&&!s.paused?`<button class="plain" data-act="skip" ${s.bid?'disabled':''}>Skip</button>`:''}</div></div>
 <div class="theatreStage"><div class="theatreLED">
 <div class="theatreLEDHead"><div><span>${win?'PLAYER REVEAL':'CURRENT POSITION'}</span><h2>${esc(names[s.pos]||s.pos)}</h2></div><span class="theatreLEDStatus ${win?'sold':''}">${win?'SOLD':s.paused?'PAUSED':'BIDDING'}</span></div>
 <div class="theatreBoard">${theatreCard()}${theatreHints()}</div></div>
 <div class="auctioneerZone"><div class="auctioneerArt"><div class="auctioneerMascot" data-pose="${s.sold?'sold':s.paused?'paused':'idle'}" data-event="${esc(theatreAnimation)}" aria-hidden="true"></div><div class="auctioneerPodium"><b>XI</b></div></div><div class="auctioneerSpeech ${theatreAnimation?'speechPop':''}" role="status">${esc(message)}</div></div></div>
 <div class="theatreStageLip"><i></i><div><span></span><span></span><span></span></div><i></i></div>
 </section><div class="theatreSide"><div class="theatreDockAnchor">${theatreControls()}</div><div class="theatreExtras">${powerMarkup()}${reactionsDock()}</div></div><section class="theatreSeatsSection" aria-label="Managers"><div class="theatreSeats" style="--seats:${s.teams.length}">${theatreTeamOrder().map(i=>theatreSeat(i)).join('')}</div></section>${theatreSquadMarkup()}`
}
function selectTheatreSquad(i){
 if(!isTheatreView()||!state.teams[i])return
 theatreSquadSeat=i
 const card=document.querySelector('#theatreSquads [data-team-seat="'+i+'"]')
 if(!card)return
 card.focus?.({preventScroll:true})
 card.scrollIntoView?.({behavior:theatreReduced()?'auto':'smooth',block:'nearest',inline:'start'})
}
function updateTheatreStatus(){
 if(!isTheatreView()||!state)return
 document.querySelectorAll('[data-theatre-seat]').forEach(el=>{const i=Number(el.dataset.theatreSeat),status=teamAuctionStatus(i);el.classList.toggle('is-active',activeManager(i));el.classList.toggle('is-dim',status.dim);if(!state.sold)el.querySelector('[data-theatre-status]').textContent=status.text})
}
// Original, procedural 2.5D artwork. Canvas drawings are independent of bidding.
function theatreRound(ctx,x,y,w,h,r,fill,stroke){
 ctx.beginPath();ctx.roundRect(x,y,w,h,r);if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1.2;ctx.stroke()}
}
function theatreEllipse(ctx,x,y,rx,ry,color){ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=color;ctx.fill()}
function theatreGradient(ctx,x0,y0,x1,y1,stops){const g=ctx.createLinearGradient(x0,y0,x1,y1);stops.forEach(([p,c])=>g.addColorStop(p,c));return g}
function theatreLimb(ctx,a,b,width,color){ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.lineWidth=width;ctx.strokeStyle=color;ctx.lineCap='round';ctx.stroke()}
function theatreManagerArt(canvas,i,raised,won=false){
 const ctx=canvas.getContext?.('2d');if(!ctx)return
 ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,240,164)
 const skin=['#d7a67c','#a66f50','#e8bd95','#8e5b45'][i%4],skinLight=['#f1c8a0','#c88e69','#f5d0ab','#b58062'][i%4],hair=['#30312c','#222723','#5a4235','#202624'][i%4],kit=kitPalette[state.teams[i].kit]||kitPalette[i]
 const [,team,light,shade]=kit
 theatreEllipse(ctx,120,156,80,8,'#0005')
 // Soft upholstered chair with contrasting stitched edges.
 theatreRound(ctx,46,72,148,85,22,theatreGradient(ctx,48,72,194,155,[[0,'#394840'],[.46,'#1a2823'],[1,'#101a17']]),'#60766a')
 theatreRound(ctx,56,81,128,68,13,'#24352d','#3d5146');theatreRound(ctx,37,124,20,30,7,'#121e19','#3c4e43');theatreRound(ctx,183,124,20,30,7,'#121e19','#3c4e43')
 // Blazer, collar and team-coloured jersey under the jacket.
 const body=theatreGradient(ctx,70,80,169,158,[[0,light],[.34,team],[1,shade]])
 ctx.beginPath();ctx.moveTo(83,86);ctx.quadraticCurveTo(120,72,158,86);ctx.quadraticCurveTo(180,93,181,151);ctx.lineTo(60,151);ctx.quadraticCurveTo(62,93,83,86);ctx.fillStyle=body;ctx.fill()
 ctx.fillStyle='#182820';ctx.beginPath();ctx.moveTo(98,84);ctx.lineTo(120,112);ctx.lineTo(141,84);ctx.lineTo(135,152);ctx.lineTo(105,152);ctx.closePath();ctx.fill()
 ctx.fillStyle='#e4eee5';ctx.beginPath();ctx.moveTo(109,87);ctx.lineTo(120,104);ctx.lineTo(131,87);ctx.lineTo(129,120);ctx.lineTo(111,120);ctx.closePath();ctx.fill()
 theatreRound(ctx,111,70,18,22,5,skin)
 // Sleeves and hands. The active bidder's right arm lifts the paddle.
 theatreLimb(ctx,[78,100],[67,137],21,shade);theatreLimb(ctx,[67,137],[94,145],18,team);theatreEllipse(ctx,97,145,10,8,skinLight)
 const elbow=raised?[177,104]:[177,139],hand=raised?[192,65]:[165,145]
 theatreLimb(ctx,[158,100],elbow,21,shade);theatreLimb(ctx,elbow,hand,18,team);theatreEllipse(ctx,...hand,10,10,skinLight)
 ctx.lineWidth=3;ctx.strokeStyle='#917b5e';ctx.lineCap='round';ctx.beginPath();ctx.moveTo(hand[0],hand[1]+7);ctx.lineTo(hand[0],hand[1]-30);ctx.stroke()
 // Differentiated faces and silhouettes — fictional characters, not real people.
 theatreEllipse(ctx,84,50,9,12,skin);theatreEllipse(ctx,156,50,9,12,skin)
 const face=theatreGradient(ctx,85,24,155,88,[[0,skinLight],[.62,skin],[1,'#765443']])
 theatreEllipse(ctx,120,49,36,39,face)
 ctx.beginPath();ctx.moveTo(84,43);ctx.bezierCurveTo(77,6,96,5,117,7);ctx.bezierCurveTo(143,1,166,17,156,45);ctx.lineTo(145,31);ctx.quadraticCurveTo(130,38,113,23);ctx.quadraticCurveTo(103,40,84,43);ctx.fillStyle=hair;ctx.fill()
 if(i===1){ctx.fillStyle=hair;theatreEllipse(ctx,120,12,34,9,hair)}
 if(i===2){ctx.fillStyle=hair;ctx.beginPath();ctx.moveTo(87,64);ctx.quadraticCurveTo(120,100,154,64);ctx.quadraticCurveTo(146,89,120,90);ctx.quadraticCurveTo(91,89,87,64);ctx.fill()}
 if(won){for(const x of [106,134]){ctx.beginPath();ctx.moveTo(x-5,51);ctx.quadraticCurveTo(x,43,x+5,51);ctx.strokeStyle='#19201f';ctx.lineWidth=2.5;ctx.stroke()}}else{theatreEllipse(ctx,106,49,3.8,4.5,'#19201f');theatreEllipse(ctx,134,49,3.8,4.5,'#19201f');theatreEllipse(ctx,105,48,1.1,1.1,'#fff');theatreEllipse(ctx,133,48,1.1,1.1,'#fff')}
 if(i===3){theatreRound(ctx,96,42,20,14,5,'#1c292122','#212f29');theatreRound(ctx,124,42,20,14,5,'#1c292122','#212f29');theatreLimb(ctx,[116,48],[124,48],2,'#212f29')}
 theatreLimb(ctx,[119,53],[117,60],2.2,'#7b584c');ctx.beginPath();ctx.moveTo(111,69);if(won){ctx.quadraticCurveTo(120,84,129,69);ctx.closePath();ctx.fillStyle='#684535';ctx.fill();ctx.beginPath();ctx.moveTo(114,70);ctx.lineTo(126,70);ctx.strokeStyle='#f8e9d7';ctx.lineWidth=2.4;ctx.stroke()}else{ctx.quadraticCurveTo(120,76,129,69);ctx.strokeStyle='#684535';ctx.lineWidth=2.2;ctx.stroke()}
 // Small contrasting lapel badge.
 theatreEllipse(ctx,145,111,4.5,5.5,'#f1f4e7')
}
function disposeTheatre(){
 const m=theatreSceneMount;theatreSceneMount=null
 if(m){m.closed=true;m.game?.destroy(true)}
}
function createTheatreBackdrop(Phaser,parent){
 class Hall extends Phaser.Scene{
  constructor(){super('auction-hall')}
  create(){this.paint=this.add.graphics();this.glow=this.add.graphics();this.redraw();this.scale.on('resize',()=>this.redraw());this.timeSum=0}
  redraw(){const g=this.paint,w=this.scale.width,h=this.scale.height;g.clear()
   g.fillGradientStyle(0x0c1414,0x13201d,0x182522,0x0d1514,1);g.fillRect(0,0,w,h)
   // The proscenium, suspended lighting truss and side walls.
   for(let i=0;i<9;i++){const x=w*i/8;g.lineStyle(1,0x52665a,.13);g.lineBetween(x,0,w*.5+(x-w*.5)*.74,h*.66)}
   g.fillStyle(0x1e3029,1);g.fillRect(0,0,w,h*.065);g.fillStyle(0x769581,.3);g.fillRect(0,h*.061,w,2)
   for(let i=0;i<5;i++){const x=w*(.1+i*.2);g.fillStyle(0x202b26,1);g.fillRoundedRect(x-17,h*.035,34,15,3);g.fillStyle(0xd9edc9,.24);g.fillRoundedRect(x-12,h*.035+7,24,5,2)}
   g.fillStyle(0x21382b,.85);g.fillPoints([new Phaser.Math.Vector2(0,h*.58),new Phaser.Math.Vector2(w,h*.58),new Phaser.Math.Vector2(w,h),new Phaser.Math.Vector2(0,h)],true)
   g.lineStyle(1,0xb4cfab,.055);for(let i=0;i<11;i++)g.lineBetween(w*.5+(i-5)*w*.063,h*.61,w*.5+(i-5)*w*.15,h)
   for(let i=0;i<5;i++){const y=h*(.64+.34*(i/4)**1.7);g.lineBetween(0,y,w,y)}
   g.fillStyle(0x000000,.15);g.fillRect(0,h*.78,w,h*.22)
  }
  update(_time,delta){if(!this.glow)return;this.timeSum+=delta;const t=theatreReduced()?0:this.timeSum/4200,w=this.scale.width,h=this.scale.height,g=this.glow;g.clear()
   for(const [x,dir] of [[w*.11,1],[w*.89,-1]]){const target=x+dir*w*(.18+.055*Math.sin(t));g.fillStyle(0xc3eeac,.022);g.fillTriangle(x,12,target- w*.14,h*.59,target+w*.14,h*.59);g.fillStyle(0xc7f36c,.016);g.fillTriangle(x,12,target-w*.085,h*.59,target+w*.085,h*.59)}
  }
 }
 return new Phaser.Game({type:Phaser.AUTO,parent,width:parent.clientWidth||900,height:parent.clientHeight||500,scale:{mode:Phaser.Scale.RESIZE},backgroundColor:'#13221d',render:{antialias:true,transparent:false},audio:{noAudio:true},input:{keyboard:false,mouse:false,touch:false},fps:{limit:30},banner:false,scene:[Hall]})
}
function bindTheatre(){
 document.querySelectorAll('[data-manager-art]').forEach(c=>theatreManagerArt(c,Number(c.dataset.managerArt),c.dataset.raised==='yes',c.dataset.won==='yes'))
 const parent=$('#theatreBackdrop');if(!parent||!parent.isConnected){disposeTheatre();return}
 if(theatreSceneMount){parent.replaceWith(theatreSceneMount.parent);requestAnimationFrame(()=>theatreSceneMount?.game?.scale?.refresh());return}
 const m={parent,game:null,closed:false};theatreSceneMount=m
 loadWarmupPhaser().then(Phaser=>{if(!m.closed&&m.parent.isConnected)m.game=createTheatreBackdrop(Phaser,m.parent)}).catch(()=>{})
}
function renderAuctionArena(){
 const arena=$('#arena'),theatre=isTheatreView(),oldPitchRail=$('#theatrePitchRail')
 if(oldPitchRail&&!theatreResetRail&&theatreMemory?.room===code)theatrePitchOffset=Number(oldPitchRail.scrollLeft)||0
 arena.className=theatre?'theatreArena players'+state.teams.length:'squadArena players'+state.teams.length+(state.teams.length>2?' multiplayer':'')
 if(!theatre)disposeTheatre()
 arena.innerHTML=theatre?theatreMarkup():center()+squadRailMarkup()
 if(theatre){bindTheatre();const rail=$('#theatrePitchRail');if(rail)rail.scrollLeft=theatrePitchOffset;theatreResetRail=false}
 refreshReactions();bindAuctionDock()
}

// Keep a single live control surface and reserve exactly its measured height.
let auctionDockCleanup=null
function bindAuctionDock(){
 auctionDockCleanup?.();auctionDockCleanup=null
 const arena=$('#arena'),auction=$('#auction'),dock=arena?.querySelector?.('.theatreActions,.auctionActions')
 if(!dock||state?.phase!=='auction'||state.done){auction?.style?.removeProperty?.('--auction-dock-height');return}
 if(typeof window==='undefined'||!window.addEventListener||!dock.getBoundingClientRect)return
 const anchor=dock.closest('.theatreDockAnchor'),mobile=window.matchMedia('(max-width: 860px)')
 let normalHeight=0
 const measure=()=>{
  if(!dock.isConnected||screen!=='auction')return
  if(anchor){
   if(!mobile.matches&&!dock.classList.contains('floatingAuctionDock'))normalHeight=dock.offsetHeight
   const fixed=!mobile.matches&&anchor.getBoundingClientRect().top<70
   if(fixed&&normalHeight)anchor.style.minHeight=normalHeight+'px';else anchor.style.minHeight=''
   dock.classList.toggle('floatingAuctionDock',fixed)
  }
  const floating=mobile.matches||dock.classList.contains('floatingAuctionDock')
  auction.style.setProperty('--auction-dock-height',floating?Math.ceil(dock.getBoundingClientRect().height+16)+'px':'0px')
  auction.classList.toggle('hasAuctionDock',floating)
 }
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(measure):null
 observer?.observe(dock);window.addEventListener('scroll',measure,{passive:true});window.addEventListener('resize',measure)
 measure()
 auctionDockCleanup=()=>{observer?.disconnect();window.removeEventListener('scroll',measure);window.removeEventListener('resize',measure);auction.classList.remove('hasAuctionDock');auction.style.removeProperty('--auction-dock-height')}
}
