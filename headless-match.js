// Blind XI results-only engine, v4 / headless-2. Original implementation: no code copied
// from Python/GPL/AGPL match engines. Source-derived constants are in
// match-calibration.json; run offline calibration checks before changing them.
const hmClamp=(n,min,max)=>Math.max(min,Math.min(max,n))
const hmRound=(n,p=2)=>Number(n.toFixed(p))
function hmRng(seed){let x=(seed>>>0)||1;return()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return(x>>>0)/4294967296}}
const hmRoles={GK:0,CB:.28,LB:.55,RB:.55,LWB:.75,RWB:.75,CM:1.5,CDM:.9,CAM:2.2,LW:3.1,RW:3.1,ST:4.6}
function hmWeight(player,k){return (hmRoles[player.pos]??1.1)*Math.max(.25,1+(player.effective-85)*k)}
function hmPick(rng,list,weight){
 if(!list.length)return null
 const weights=list.map(p=>Math.max(0,weight(p))),sum=weights.reduce((a,b)=>a+b,0)
 if(!sum)return list[Math.floor(rng()*list.length)]
 let v=rng()*sum;for(let i=0;i<list.length;i++){v-=weights[i];if(v<0)return list[i]}return list.at(-1)
}
function hmTeam(profile){
 return {profile,players:profile.roster.map(p=>({...p,effective:hmClamp(p.effective??p.rating,35,99),goals:0,assists:0,shots:0,onTarget:0,xg:0,passes:0,completed:0,tackles:0,saves:0,fouls:0,yellow:0,red:0})),stats:{possession:0,shots:0,onTarget:0,xg:0,goals:0,saves:0,passes:0,completed:0,tackles:0,fouls:0,yellow:0,red:0,corners:0,penalties:0,scorers:[]},seconds:0}
}
function hmActive(team){return team.players.filter(p=>!p.red)}
function hmOutfield(team){const active=hmActive(team);return active.filter(p=>p.pos!=='GK')}
function hmKeeper(team){return hmActive(team).find(p=>p.pos==='GK')||hmActive(team).reduce((a,b)=>!a||b.effective>a.effective?b:a,null)}
function hmStrength(team){
 const p=team.profile,missing=team.stats.red,loss=missing*(p.roster.length===5?8:4.5)
 return {attack:p.attack-loss,midfield:p.midfield-loss,defense:p.defense-loss,keeper:hmKeeper(team)?.pos==='GK'?p.keeper:Math.max(45,(hmKeeper(team)?.effective||50)-28),chemistry:p.chemistry,front:p.front,mid:p.mid,back:p.back}
}
function hmMinute(t,duration){return Math.min(duration,Math.floor(t/60)+1)}
// Pre-match (and live, after dismissals) weighted positional battles.
// Chemistry 0..100 is rescaled to rating-equivalent points (0..40), giving
// its 20% weight meaningful influence without guaranteeing a result.
// Weights sum to 100; these are model contributions, not win probabilities.
const hmBattleWeights=[['attack','Attack vs defence',30],['midfield','Midfield vs midfield',25],['defense','Defence vs attack',15],['keeper','Goalkeeper vs goalkeeper',10],['chemistry','Historical chemistry',20]]
function hmBattleEdges(a,b){return [a.attack-b.defense,a.midfield-b.midfield,a.defense-b.attack,a.keeper-b.keeper,(a.chemistry-b.chemistry)*.4]}
function hmBattleScore(a,b){const e=hmBattleEdges(a,b);return e[0]*.30+e[1]*.25+e[2]*.15+e[3]*.10+e[4]*.20}
function hmBattle(a,b){
 const values=hmBattleEdges(a,b),score=hmBattleScore(a,b)
 return {score:hmRound(score,2),components:hmBattleWeights.map(([key,label,weight],i)=>({key,label,weight,edge:hmRound(values[i],2),contribution:hmRound(values[i]*weight/100,2)}))}
}
function headlessFixture(A,B,seed,format='Classic XI'){
 const rng=hmRng(seed),quick=format==='Quick Draft',duration=quick?40:90,teams=[hmTeam(A),hmTeam(B)],events=[],score=[0,0]
 // OpenFootball training mean ~2.885 goals/game; StatsBomb event sample:
 // 12.33 shots/team, 39.8% target, 1.46 xG/team, 84.5% completed passes.
 // Quick Draft is an original small-sided ruleset. Use futsal knockout goal
 // totals only as a coarse comparator, not as 11v11 event-data calibration.
 const cfg=quick?{seconds:15,passes:3.1,shot:.185,box:.76,boxXg:.197,outXg:.055,target:.47,foul:.12,corner:.065,penalty:.021,pass:.80,yellow:.12}
 :{seconds:45,passes:9.1,shot:.199,box:.637,boxXg:.147,outXg:.041,target:.398,foul:.214,corner:.135,penalty:.014,pass:.845,yellow:.115}
 const add=(type,time,side,player,extra={})=>events.push({type,minute:hmMinute(time,duration),side,player:player?.name||'',...extra})
 const playEvent=(start,len)=>{
  const strengths=teams.map(hmStrength),[a,b]=strengths,second=start>=duration*30
  // No permanent home advantage in a neutral auction. Rating, possession
  // control, shape, dismissals and match state determine opportunities.
  const control=hmClamp(.5+(a.midfield-b.midfield)*(quick?.0055:.007)+(a.chemistry-b.chemistry)*(quick?.0021:.0024)+(a.mid-b.mid)*.022+(score[0]<score[1]&&second?.012:score[1]<score[0]&&second?-.012:0)+(teams[1].stats.red-teams[0].stats.red)*.018,.24,.76)
  const side=rng()<control?0:1,other=1-side,T=teams[side],D=teams[other],S=strengths[side],O=strengths[other],st=T.stats,ds=D.stats
  T.seconds+=len
  const out=hmOutfield(T),defenders=hmOutfield(D),late=start/(duration*60),fatigue=late*(quick?.017:.023)
  if(!out.length)return
  const passer=()=>hmPick(rng,out,p=>(p.pos==='CM'?2.5:['CB','LB','RB'].includes(p.pos)?1.65:1.1)*Math.max(.25,1+(p.effective-85)*.04))
  let lastPasser=null,completed=0
  const attempts=Math.max(1,Math.round(cfg.passes*(.48+rng()*1.04)*(1+(S.midfield-O.midfield)*.006)))
  const passP=hmClamp(cfg.pass+(S.midfield-O.midfield)*.003+(S.chemistry-O.chemistry)*.0011-fatigue+.011,.55,.95)
  for(let i=0;i<attempts;i++){
   const p=passer();if(!p)break;p.passes++;st.passes++
   const q=hmClamp(passP+(p.effective-(T.profile.midfield||85))*.0028,.48,.97)
   if(rng()<q){p.completed++;st.completed++;completed++;lastPasser=p}
  }
  const time=start+rng()*len
  let penalty=false
  if(defenders.length&&rng()<hmClamp(cfg.foul+(S.attack-O.defense)*.0025+late*.012,.07,.36)){
   const defender=hmPick(rng,defenders,p=>['CB','LB','RB'].includes(p.pos)?1.8:1)
   ds.fouls++;defender.fouls++
   penalty=rng()<cfg.penalty
   if(rng()<cfg.yellow){defender.yellow++;ds.yellow++;add('yellow',time,other,defender)
    if(defender.yellow===2&&hmActive(D).length>(quick?3:7)){defender.red=1;ds.red++;add('red',time,other,defender,{reason:'Second yellow'})}
   }else if(rng()<.002&&hmActive(D).length>(quick?3:7)){defender.red=1;ds.red++;add('red',time,other,defender,{reason:'Direct red'})}
  }
  const progress=completed/attempts,battle=hmClamp(hmBattleScore(S,O),-18,18),shape=(S.front-O.back+1)*(quick?.012:.010)+(S.mid-O.mid)*.009
  // Possession progression and territory change chance frequency. The
  // expected-threat idea is used conceptually, not a copied xT model.
  const chance=hmClamp(cfg.shot*Math.exp(battle*(quick?.028:.038)+shape+(progress-cfg.pass)*.50+(score[side]<score[other]&&late>.7?.09:0)),.055,.46)
  if(!penalty&&rng()>=chance){
   if(defenders.length&&rng()<.42){const p=hmPick(rng,defenders,p=>['CB','LB','RB'].includes(p.pos)?2:1);p.tackles++;ds.tackles++}
   if(rng()<cfg.corner*.45)st.corners++
   return
  }
  const shooter=hmPick(rng,out,p=>hmWeight(p,.035));if(!shooter)return
  if(penalty)st.penalties++
  const inBox=penalty||rng()<hmClamp(cfg.box+(S.attack-O.defense)*.006+(progress-cfg.pass)*.13,.34,.88)
  // Zone-average xG is derived from StatsBomb. Vary chance quality within
  // the zone; do not let finisher quality alter the reported pre-shot xG.
  const xg=penalty?.76:hmClamp((inBox?cfg.boxXg:cfg.outXg)*(.38+rng()*1.24)*Math.exp(battle*(quick?.010:.013)+(S.attack-O.defense)*.002),.012,.68)
  const finishing=hmClamp(1+(shooter.effective-90)*.011-(O.keeper-90)*.010-fatigue*.8,.55,1.55)
  const goalP=hmClamp(xg*finishing,.008,.88)
  const shotRoll=rng(),goal=shotRoll<goalP
  const targetP=hmClamp(cfg.target+(inBox?.035:-.06)+(shooter.effective-90)*.005,.19,.83)
  const target=goal||shotRoll<Math.max(goalP,targetP)
  st.shots++;shooter.shots++;st.xg+=xg;shooter.xg+=xg
  if(target){st.onTarget++;shooter.onTarget++}
  if(goal){
   score[side]++;st.goals++;shooter.goals++;st.scorers.push(shooter.name)
   const helper=!penalty&&lastPasser&&lastPasser!==shooter&&rng()<.78?lastPasser:null
   if(helper)helper.assists++
   add('goal',time,side,shooter,{score:[...score],penalty,assist:helper?.name||null})
  }else if(target){ds.saves++;const keeper=hmKeeper(D);if(keeper)keeper.saves++}
  else if(rng()<.26)st.corners++
  if(penalty&&!goal)add('penalty-miss',time,side,shooter,{saved:target})
 }
 for(let time=0;time<duration*60;){
  const boundary=time<duration*30?duration*30:duration*60,len=Math.min(boundary-time,cfg.seconds*(.62+rng()*.76))
  playEvent(time,len);time+=len
 }
 events.sort((a,b)=>a.minute-b.minute) // same-minute events retain simulation order
 const pct=Math.round(teams[0].seconds/(duration*60)*100)
 teams.forEach((t,i)=>{const st=t.stats;st.possession=i===0?pct:100-pct;st.xg=hmRound(st.xg);st.passAccuracy=st.passes?Math.round(st.completed*100/st.passes):0})
 const [sa,sb]=teams.map(t=>t.stats)
 // Player ratings are game-derived from actual actions, not historical ratings.
 const playerStats=teams.map((t,i)=>t.players.map(p=>({name:p.name,pos:p.pos,goals:p.goals,assists:p.assists,shots:p.shots,xg:hmRound(p.xg),passes:p.passes,completed:p.completed,saves:p.saves,tackles:p.tackles,yellow:p.yellow,red:p.red,
  matchRating:hmRound(hmClamp(6.05+p.goals*1.15+p.assists*.68+p.saves*.22+p.tackles*.09+(p.passes?p.completed/p.passes-.8:0)*1.2+(score[i]>score[1-i]?.22:0)-p.yellow*.2-p.red*1.4-(p.pos==='GK'?score[1-i]*.20:0),3,10),1)})))
 const best=playerStats.flatMap((ps,i)=>ps.map(p=>({...p,side:i}))).sort((p,q)=>q.matchRating-p.matchRating||q.goals-p.goals||q.assists-p.assists||q.saves-p.saves)[0]
 const reasons=[],battles=[hmBattle(A,B),hmBattle(B,A)]
 const x=score[0],y=score[1],w=x>y?0:y>x?1:-1
 if(w<0)reasons.push('Neither side found a winning goal. '+(sa.xg===sb.xg?'Chance quality was level.':(sa.xg>sb.xg?A.name:B.name)+' created more expected goals, but the score remained level.'))
 else{
  const winner=teams[w],loser=teams[1-w],ws=winner.stats,ls=loser.stats
  reasons.push(ws.xg<ls.xg?winner.profile.name+' won despite lower xG ('+ws.xg+' vs '+ls.xg+'); finishing and goalkeeping made the difference.':winner.profile.name+' created '+ws.xg+' xG versus '+ls.xg+' and converted '+ws.goals+' chances.')
  if(ws.possession>=55)reasons.push(winner.profile.name+' controlled '+ws.possession+'% of possession, limiting the opponent’s time with the ball.')
  if(ws.saves>ls.saves)reasons.push(winner.profile.name+' made '+ws.saves+' saves against '+ls.saves+' by the opposition.')
  if(ls.red>ws.red)reasons.push(loser.profile.name+' played short-handed after '+ls.red+' dismissal'+(ls.red===1?'':'s')+'.')
  if(winner.profile.chemistry>loser.profile.chemistry)reasons.push(winner.profile.name+' had stronger historical chemistry ('+winner.profile.chemistry+'% vs '+loser.profile.chemistry+'%), improving possession and chance creation.')
  const edge=battles[w].components.map((c,i)=>({...c,relative:c.contribution-battles[1-w].components[i].contribution})).filter(c=>c.key!=='chemistry'&&c.relative>.2).sort((a,b)=>b.relative-a.relative)[0]
  if(edge)reasons.push('The strongest positional matchup advantage favoured '+winner.profile.name+': '+edge.label.toLowerCase()+'.')
 }
 if(reasons.length<3)reasons.push('Shots on target: '+sa.onTarget+'–'+sb.onTarget+'; pass completion: '+sa.passAccuracy+'%–'+sb.passAccuracy+'%.')
 return {seed,x,y,xa:sa.xg,xb:sb.xg,stats:[sa,sb],events,playerStats,bestPlayer:best,reasons,battles,minutes:duration}
}
function headlessLeague(profiles,fixtures,format){
 const table=profiles.map(p=>({seat:p.seat,played:0,w:0,d:0,l:0,gf:0,ga:0,pts:0}))
 const completed=fixtures.map(f=>{
  const A=profiles[f.a],B=profiles[f.b],r=headlessFixture(A,B,f.seed,format)
  for(const [i,gf,ga] of [[f.a,r.x,r.y],[f.b,r.y,r.x]]){const t=table[i];t.played++;t.gf+=gf;t.ga+=ga;if(gf>ga){t.w++;t.pts+=3}else if(gf===ga){t.d++;t.pts++}else t.l++}
  return {a:f.a,b:f.b,...r}
 })
 table.sort((a,b)=>b.pts-a.pts||(b.gf-b.ga)-(a.gf-a.ga)||b.gf-a.gf)
 const top=table[0],winners=table.filter(t=>t.pts===top.pts&&t.gf-t.ga===top.gf-top.ga&&t.gf===top.gf).map(t=>t.seat)
 return {version:4,engine:'headless-2',format,profiles,fixtures:completed,table,winners}
}
