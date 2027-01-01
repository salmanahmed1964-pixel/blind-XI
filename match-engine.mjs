import {Player,Position,Team,RealTimeEngine} from '@bleckert/football-simulator';
// Football Simulator 2.0.0, (c) Tobias Bleckert, MIT. The presentation adapter
// converts the prototype's adjustable sample squads to the engine's 1-20 inputs.
const attrs='aggression anticipation bravery composure concentration decisions determination flair leadership offTheBall positioning teamwork vision workRate acceleration agility balance jumpingReach naturalFitness pace stamina strength corners crossing dribbling finishing firstTouch freeKickTaking heading longShots longThrows marking passing penaltyTaking tackling technique aerialReach commandOfArea communication eccentricity handling oneOnOnes reflexes rushingOut tendencyToPunch throwing'.split(' ');
const skills={GK:['aerialReach','commandOfArea','handling','oneOnOnes','reflexes','communication','positioning','concentration','throwing','rushingOut'],DEF:['marking','tackling','positioning','strength','anticipation','concentration','heading','bravery','jumpingReach'],MID:['passing','firstTouch','vision','decisions','technique','teamwork','composure','workRate','longShots','anticipation'],WING:['acceleration','pace','dribbling','crossing','flair','technique','offTheBall','agility','firstTouch'],ST:['finishing','offTheBall','composure','heading','anticipation','penaltyTaking','strength','firstTouch','longShots']};
const roles={'4-3-3':['GK','LB','LCB','RCB','RB','LCM','CM','RCM','LW','ST','RW'],'4-2-3-1':['GK','LB','LCB','RCB','RB','LDM','RDM','LCOM','COM','RCOM','ST'],'4-2-4':['GK','LB','LCB','RCB','RB','LCM','RCM','LW','LF','RF','RW'],'4-5-1':['GK','LB','LCB','RCB','RB','LM','LCM','CM','RCM','RM','ST'],'4-4-2':['GK','LB','LCB','RCB','RB','LM','LCM','RCM','RM','LF','RF'],'3-5-2':['GK','LCB','CB','RCB','LWB','LCM','DM','RCM','RWB','LF','RF'],'3-4-3':['GK','LCB','CB','RCB','LM','LCM','RCM','RM','LW','ST','RW'],'5-3-2':['GK','LWB','LCB','CB','RCB','RWB','LCM','CM','RCM','LF','RF'],'2-1-1':['GK','LCB','RCB','CM','ST']};
const names=[['M. Silva','T. Reid','L. Costa','A. Diallo','J. Park','D. Mendes','I. Romero','N. Ellis','R. Vale','S. Noor','C. Vega'],['J. Laurent','M. Sato','A. Yusuf','D. Klein','P. Cruz','L. Andre','V. Silva','T. Marin','N. Okafor','E. Santos','K. Bello'],['A. Knox','J. Ko','N. Alves','T. Neri','R. Diaz','S. Park','L. Musa','A. Das','P. Walsh','R. Vega','H. Lima'],['K. Ito','L. Nunez','B. Hill','J. Khan','E. Rossi','A. Gomes','F. Beck','R. Rao','M. Finn','N. Ali','S. Cruz']];
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const family=r=>r==='GK'?'GK':['LB','RB','LCB','RCB','CB','LWB','RWB'].includes(r)?'DEF':['LW','RW','LM','RM'].includes(r)?'WING':['LF','RF','CF','ST'].includes(r)?'ST':'MID';
function rng(seed){let x=(seed>>>0)||1;return()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return(x>>>0)/4294967296}}
// Local tactical extension of the existing simulator. All choices are consumed by
// its physics/event loop; scores are not adjusted afterwards.
const styleByShape={
 '4-3-3':{style:'high_press',press:65,tempo:59,width:69,defensiveLine:57,compactness:51,focus:'wide',mentality:'balanced'},
 '4-2-3-1':{style:'possession',press:54,tempo:47,width:54,defensiveLine:51,compactness:60,focus:'central'},
 '4-2-4':{style:'direct',press:59,tempo:64,width:67,defensiveLine:53,compactness:46,focus:'wide'},
 '4-5-1':{style:'possession',press:51,tempo:44,width:60,defensiveLine:46,compactness:65,focus:'central'},
 '4-4-2':{style:'direct',press:49,tempo:60,width:60,defensiveLine:48,compactness:54,focus:'wide'},
 '3-5-2':{style:'possession',press:53,tempo:50,width:63,defensiveLine:51,compactness:61,focus:'central'},
 '3-4-3':{style:'high_press',press:63,tempo:61,width:72,defensiveLine:55,compactness:50,focus:'wide',mentality:'balanced'},
 '5-3-2':{style:'counter',press:41,tempo:60,width:51,defensiveLine:38,compactness:70,focus:'central'},
 '2-1-1':{style:'balanced',press:49,tempo:52,width:49,defensiveLine:47,compactness:53,focus:'balanced'}
};
const styleNames={high_press:'High press',possession:'Possession',direct:'Direct attack',counter:'Counterattack',balanced:'Balanced',low_block:'Low block'};
function tacticsFor(team,formation){
 const preset=styleByShape[formation]||styleByShape['4-4-2'];
 const energy=(team.mid-80)*.25+(team.chem-80)*.12;
 return {...preset,formation,press:clamp(preset.press+energy,32,74),tempo:clamp(preset.tempo+(team.atk-80)*.18,38,72),defensiveLine:clamp(preset.defensiveLine+(team.def-82)*.18,32,65)};
}
const attackingRoles=new Set(['LW','RW','LF','RF','CF','ST']);
const defensiveRoles=new Set(['LB','RB','CB','LCB','RCB','LWB','RWB']);
const roleName=p=>Position[p.role]||p.role;
const roleIs=(p,roles)=>roles.has(roleName(p));
class BlindXITacticalEngine extends RealTimeEngine {
 parseFormation(formation){
  // The upstream parser otherwise treats four outfield players as an invalid XI.
  const shape=String(formation).split('-').map(Number);
  if(shape.every(n=>Number.isInteger(n)&&n>0)&&shape.reduce((a,b)=>a+b,0)===4)return shape;
  return super.parseFormation(formation);
 }
 resetForKickoff(side){
  super.resetForKickoff(side);
  const owner=this.state.ball.owner;
  for(const p of this.state.players){
   if(p===owner)continue;
   const dir=this.attackDirection(p.side),ownX=dir>0?0:105,depth=(p.x-ownX)*dir;
   // The kickoff shape must be in the correct half, not the engine's full-field
   // open-play shape. Leave the keeper at home and outside the centre circle.
   const maxDepth=p.side===side?50:42.8,scaled=clamp(depth*.60,3,maxDepth);
   p.x=ownX+dir*scaled;p.target={x:p.x,y:p.y};p.currentIntent=this.intent('hold_shape',{...p.target});
  }
  this.lastOwnerSide=null;
 }
 updateTacticalState(){
  super.updateTacticalState();
  // Correct the upstream's eleven-player assumption in the smaller draft.
  if(this.baseTactics.home.formation!=='2-1-1')return;
  for(const side of ['home','away']){
   const base=this.baseTactics[side],players=this.playersForSide(side),other=this.oppositeSide(side),minute=this.state.time/60,diff=this.state.score[side]-this.state.score[other];
   let press=base.press,tempo=base.tempo,mentality=base.mentality;
   if(players.length<5){press-=14;tempo-=8;mentality='defensive'}
   else if(diff<0&&minute>=26){press+=10;tempo+=10;mentality='attacking'}
   else if(diff>0&&minute>=33){press-=8;tempo-=8;mentality='defensive'}
   if(players.reduce((s,p)=>s+p.stamina,0)/(players.length||1)<58){press-=8;tempo-=5}
   this.state.tactics[side]={...base,press:clamp(press,0,100),tempo:clamp(tempo,0,100),mentality};
  }
 }
 decidePlayerIntents(){
  const owner=this.state.ball.owner,side=owner?.side;
  if(side&&side!==this.lastOwnerSide){this.turnoverAt=this.state.time;this.turnoverSide=side;this.lastOwnerSide=side}
  const players=this.state.players;
  this.pressers=new Set();this.marks=new Map();
  if(owner){
   const defenders=players.filter(p=>p.side!==owner.side&&roleName(p)!=='GK');
   const dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
   // Chosen pressers challenge the carrier. The rest cover space or mark a
   // distinct opponent instead of every defender running toward the same ball.
   const pressLimit=this.tactics(this.oppositeSide(owner.side)).press>=60?2:1;
   const ranked=defenders.slice().sort((a,b)=>(dist(a,owner)-(a.attributes.workRate+a.attributes.aggression)*.04)-(dist(b,owner)-(b.attributes.workRate+b.attributes.aggression)*.04));
   for(const p of ranked.slice(0,pressLimit))if(dist(p,owner)<this.pressDistance(p,owner)+2)this.pressers.add(p.id);
   // A role-aware, goal-side marking assignment. Keep defenders near their own slot.
   const dir=this.attackDirection(this.oppositeSide(owner.side)),used=new Set();
   const threats=players.filter(p=>p.side===owner.side&&p!==owner&&roleName(p)!=='GK'&&(p.x-52.5)*dir<15);
   const backs=defenders.filter(p=>!this.pressers.has(p.id)&&roleIs(p,defensiveRoles));
   for(const p of backs){
    let target=null,cost=Infinity;
    for(const q of threats){
     if(used.has(q.id)||dist(p.target,q)>27)continue;
     const c=dist(p.target,q)+Math.abs(p.target.y-q.y)*.35+(q.x-52.5)*dir*.16;
     if(c<cost){target=q;cost=c}
    }
    if(target){used.add(target.id);this.marks.set(p.id,target)}
   }
  }
  super.decidePlayerIntents();
 }
 keeperPosition(p,ball){
  const dir=this.attackDirection(p.side),gx=dir>0?0:105,dist=Math.abs(ball.x-gx);
  const depth=clamp(2.8+dist*.045+(p.attributes.rushingOut-10)*.12,2.4,7.8);
  const lateral=clamp((ball.y-34)*(dist<22?.23:.12),-5,5);
  return this.intent('hold_shape',{x:gx+dir*depth,y:34+lateral},{duration:1.2,urgency:.58,tacticalRisk:.1});
 }
 intentForTeammateInPossession(p,owner){
  if(roleName(p)==='GK')return this.keeperPosition(p,owner);
  const base=super.intentForTeammateInPossession(p,owner);
  const dir=this.attackDirection(p.side),forward=(p.x-owner.x)*dir,distance=this.distance(p,owner),style=this.tactics(p.side).style;
  const breaking=this.turnoverSide===p.side&&this.state.time-this.turnoverAt<6&&owner.x*dir<52.5*dir+12;
  // Anticipation and off-the-ball attributes adjust when/where a real engine run is made.
  if(roleIs(p,attackingRoles)&&distance>8&&distance<45&&(breaking||base.type==='make_forward_run')){
   const quality=(p.attributes.offTheBall+p.attributes.anticipation)/40,goal=this.goalCenterAgainst(p.side);
   const opponents=this.playersAgainst(p.side).filter(q=>roleName(q)!=='GK').sort((a,b)=>(b.x-a.x)*dir);
   const offside=opponents[0]?.x??goal.x,run=breaking?9+quality*9:7+quality*6;
   // Run into a useful passing lane without all forwards converging in the centre.
   const limit=dir>0?Math.min(goal.x-5,Math.max(owner.x+4,offside+3)):Math.max(goal.x+5,Math.min(owner.x-4,offside-3));
   const x=dir>0?Math.min(p.x+dir*run,limit):Math.max(p.x+dir*run,limit);
   const lane=p.target.y<25?-1:p.target.y>43?1:0,y=clamp(p.target.y+(style==='high_press'?lane*3:0),8,60);
   if((x-p.x)*dir>1)return this.intent('make_forward_run',{x,y},{duration:2.4,urgency:clamp(.65+quality*.20+(breaking?.06:0),.65,.94),tacticalRisk:.43});
  }
  // Keep central backs as cover during attack and keep a supporting midfield outlet.
  if(roleIs(p,defensiveRoles)&&!this.isWideDefender(p)&&forward>0)return this.intent('hold_shape',{x:p.target.x-dir*3,y:p.target.y},{duration:2,urgency:.52,tacticalRisk:.1});
  return base;
 }
 intentForOutOfPossession(p,owner){
  if(roleName(p)==='GK'){
   const goal=this.goalCenterAgainst(owner.side);
   if(this.distance(p,owner)<3.5&&Math.abs(owner.x-goal.x)<12)return super.intentForOutOfPossession(p,owner);
   return this.keeperPosition(p,owner);
  }
  const dir=this.attackDirection(p.side),distance=this.distance(p,owner);
  if(this.pressers?.has(p.id))return super.intentForOutOfPossession(p,owner);
  const mark=this.marks?.get(p.id);
  if(mark){
   const quality=(p.attributes.marking+p.attributes.positioning)/40,offset=1.2+(1-quality)*2.8;
   const x=clamp(mark.x-dir*offset,Math.max(2,p.target.x-18),Math.min(103,p.target.x+18)),y=clamp(mark.y*.8+p.target.y*.2,4,64);
   return this.intent('track_runner',{x,y},{duration:2,urgency:.57+quality*.12,tacticalRisk:.16});
  }
  if(!roleIs(p,defensiveRoles)&&!roleIs(p,attackingRoles)){
   return this.intent('cover_passing_lane',{x:clamp(p.target.x*.74+owner.x*.26-dir*2,2,103),y:clamp(p.target.y*.73+owner.y*.27,4,64)},{duration:2,urgency:.54,tacticalRisk:.17});
  }
  return this.intent('hold_shape',{...p.target},{duration:2,urgency:.43,tacticalRisk:.1});
 }
 intentForLooseBall(p){
  if(roleName(p)==='GK'){
   const dir=this.attackDirection(p.side),ownX=dir>0?0:105;
   if(Math.abs(this.state.ball.x-ownX)>15||this.distance(p,this.state.ball)>10)return this.keeperPosition(p,this.state.ball);
  }
  return super.intentForLooseBall(p);
 }
 intentForSecondBall(p){
  if(roleName(p)==='GK'){
   const dir=this.attackDirection(p.side),ownX=dir>0?0:105;
   if(Math.abs(this.state.ball.x-ownX)>15||this.distance(p,this.state.ball)>10)return this.keeperPosition(p,this.state.ball);
  }
  return super.intentForSecondBall(p);
 }
 updateStamina(p){
  const before=p.stamina;super.updateStamina(p);
  // Stamina and natural fitness now influence how quickly the existing movement
  // fatigue model deteriorates; preserve the engine's normal speed floor.
  const endurance=(p.attributes.stamina+p.attributes.naturalFitness)/40;
  const multiplier=clamp(1.22-endurance*.43,.82,1.11);
  p.stamina=clamp(before-(before-p.stamina)*multiplier,35,100);
 }
}

function convert(t,role,i,member=null){let k=family(role),rating=member?member.effective:k==='GK'?(t.keeper??t.def):k==='DEF'?t.def:k==='MID'?t.mid:t.atk,a={},fitFactor=member?1:.82+.18*t.fit/100;
 const individual=rng(((t.id+1)*243977+(i+1)*92171)>>>0);
 let q=clamp((10+(rating-60)*.30)*fitFactor+(individual()-.5)*1.4,7,19.5);
 for(let key of attrs)a[key]=clamp(q-2.4+(skills[k].includes(key)?2.8:0)+(individual()-.5)*2.2,1,20);
 // All outfielders retain physical and technical basics; team strength and fit influence the role-specific attributes.
 for(let key of ['acceleration','pace','agility','stamina','naturalFitness','workRate','firstTouch','passing'])a[key]=clamp(a[key]+.85,1,20);
 if(k==='GK'){for(let key of ['finishing','dribbling','crossing','heading','longShots'])a[key]=5;}else for(let key of skills.GK.filter(v=>!['positioning','concentration'].includes(v)))a[key]=5;
 for(let key of ['teamwork','decisions','vision','composure'])a[key]=clamp(a[key]+(member?(t.chem-30)/70*1.8:(t.chem-70)/30*1.4),1,20);
 if(k==='WING'){a.pace=clamp(a.pace+2,1,20);a.acceleration=clamp(a.acceleration+1.7,1,20)}
 if(k==='MID'){a.stamina=clamp(a.stamina+1.5,1,20);a.naturalFitness=clamp(a.naturalFitness+.8,1,20)}
 if(k==='DEF'){a.marking=clamp(a.marking+1.2,1,20);a.positioning=clamp(a.positioning+1.1,1,20)}
 if(k==='ST'){a.offTheBall=clamp(a.offTheBall+1.2,1,20);a.finishing=clamp(a.finishing+1.3,1,20)}
 const height=k==='GK'?190:k==='DEF'?184:k==='ST'?182:178;
 return new Player({name:member?.name||names[t.id%4][i],number:i+1},{height,weight:k==='GK'?83:k==='DEF'?78:k==='ST'?77:72},a,Position[role]);
}
function assignedSlot(role,formation){
 if(['LCB','RCB','CB'].includes(role))return 'CB';
 if(role==='LWB')return formation==='3-5-2'?'LW':'LB';
 if(role==='RWB')return formation==='3-5-2'?'RW':'RB';
 if(role==='LM')return 'LW';if(role==='RM')return 'RW';
 if(['LF','RF','CF'].includes(role))return 'ST';
 if(['LCM','RCM','LDM','RDM','DM','COM','LCOM','RCOM'].includes(role))return 'CM';
 return role;
}
function createTeam(t,home,format){
 let formation=format==='Quick Draft'?'2-1-1':t.formation,r=roles[formation]||roles['4-3-3'],remaining=Array.isArray(t.roster)?t.roster.slice():null;
 const team=new Team(home,t.name,r.map((role,i)=>{
  if(!remaining)return convert(t,role,i);
  const at=remaining.findIndex(p=>p.pos===assignedSlot(role,formation));
  if(at<0)throw Error('Missing '+assignedSlot(role,formation)+' in '+t.name);
  return convert(t,role,i,remaining.splice(at,1)[0]);
 }));
 return {team,formation,roles:r};
}
const blank=()=>({goals:0,shots:0,target:0,xg:0,touches:0,passes:0,completed:0,saves:0,tackles:0});
const sideIndex=s=>s==='home'?0:s==='away'?1:-1;
const phaseReset=new Set(['kickoff','half_time','goal_kick','throw_in','corner','free_kick','penalty','injury_stoppage']);
const listTypes=new Set(['match_start','kickoff','half_time','full_time','goal','shot','save','miss','blocked_shot','penalty','corner','free_kick','throw_in','goal_kick','yellow_card','red_card','injury','pass','receive','interception','tackle','dribble','goalkeeper_claim','goalkeeper_punch']);
function phrase(e,t){const p=e.player||t?.name||'The players',name=t?.name||'',q=e.secondary||'the attacker';let title,detail;
 switch(e.rawType){
  case'match_start':case'kickoff':title='Kick off';detail=name?name+' get the ball moving.':'The referee gets us under way.';break;
  case'half_time':title='Half-time';detail='The teams head into the dressing room.';break;
  case'full_time':title='Full time';detail='The referee blows the final whistle.';break;
  case'goal':title='GOAL! '+p;detail=name+' find the net. '+e.score.join('–')+'!';break;
  case'shot':title='Shot by '+p;detail=p+' takes aim at goal.';break;
  case'save':title='Saved by '+p;detail=e.outcome==='goalkeeper_spill'?p+' parries the effort; the ball is still loose.':p+' denies '+q+'!';break;
  case'miss':title='Chance goes wide';detail=p+' sends the effort off target.';break;
  case'blocked_shot':title='Shot blocked';detail=p+' gets in the way of '+q+'’s effort.';break;
  case'penalty':title=e.outcome==='goal'?'Penalty scored':e.outcome?.includes('save')?'Penalty saved':e.outcome==='miss'?'Penalty missed':'Penalty';detail=p+' steps up from the spot.';break;
  case'corner':title='Corner kick';detail=name+' send the ball into the area.';break;
  case'free_kick':title='Free kick';detail=name+' restart play.';break;
  case'throw_in':title='Throw-in';detail=name+' return the ball to play.';break;
  case'goal_kick':title='Goal kick';detail=name+' build from the back.';break;
  case'pass':title='Moving the ball';detail=e.secondary?p+' looks for '+e.secondary+'.':p+' plays the ball forward.';break;
  case'receive':title='Pass received';detail=p+' brings the ball under control.';break;
  case'dribble':title='Driving forward';detail=p+' carries the ball.';break;
  case'interception':title='Interception';detail=p+' reads the pass and wins possession.';break;
  case'tackle':title='Defensive stop';detail=p+' wins the tackle.';break;
  case'goalkeeper_claim':title='Keeper claims it';detail=p+' gathers the ball.';break;
  case'goalkeeper_punch':title='Keeper punches clear';detail=p+' clears the danger.';break;
  case'yellow_card':title='Yellow card';detail=p+' goes into the referee’s book.';break;
  case'red_card':title='Red card';detail=p+' is sent off.';break;
  case'injury':title='Injury stoppage';detail=p+' needs attention.';break;
  default:title='In play';detail=name+' look to build.';
 }return {title,detail};
}
const typeMap={match_start:'kickoff',kickoff:'kickoff',half_time:'halftime',full_time:'fulltime',goal:'goal',save:'save',shot:'shot',miss:'shot',blocked_shot:'tackle',penalty:'shot',corner:'build',free_kick:'build',throw_in:'build',goal_kick:'build',yellow_card:'tackle',red_card:'tackle',injury:'build',pass:'quiet',receive:'quiet',dribble:'quiet',interception:'tackle',tackle:'tackle',goalkeeper_claim:'save',goalkeeper_punch:'save'};
// Full 0.25s engine samples; compact numeric frames reduce memory and avoid transferring class objects.
// Header fields: time, ballx, bally, owner index, restart, home score, away score, active shot.
export const HEADER=8;
export function runMatch(a,b,seed,format='Classic XI',onProgress=()=>{}){
 const squads=[a,b],home=createTeam(a,true,format),away=createTeam(b,false,format);
 const matchLengthSeconds=(format==='Quick Draft'?40:90)*60,eng=new BlindXITacticalEngine(home.team,away.team,{random:rng(seed),matchLengthSeconds,tickSeconds:.25,homeTactics:tacticsFor(a,home.formation),awayTactics:tacticsFor(b,away.formation)});
 eng.state.bench.home=[];eng.state.bench.away=[];
 const initial=eng.start();let roster=initial.players.map(p=>({id:p.id,name:p.playerName,number:p.playerNumber,role:p.roleName,side:sideIndex(p.teamSide),index:p.playerNumber-1}));
 const ids=new Map(roster.map((p,i)=>[p.id,i])),stride=HEADER+roster.length*3;let data=new Float32Array((Math.ceil((matchLengthSeconds+400)/.25)+16)*stride),count=0;
 function frame(s){if((count+1)*stride>data.length){let t=new Float32Array(data.length*2);t.set(data);data=t}
 let o=count++*stride;data[o]=s.time;data[o+1]=s.ball.x;data[o+2]=s.ball.y;data[o+3]=ids.get(s.ball.ownerId)??-1;data[o+4]=phaseReset.has(s.phase)?1:0;data[o+5]=s.score.home;data[o+6]=s.score.away;data[o+7]=s.activeShot?1:0;
 for(let i=0;i<roster.length;i++){let p=o+HEADER+i*3;data[p]=-999;data[p+1]=-999;data[p+2]=0}
 for(let p of s.players){let i=ids.get(p.id);if(i===undefined)continue;let k=o+HEADER+i*3;data[k]=p.x;data[k+1]=p.y;data[k+2]=p.redCard?0:1}
 }
 const stats=[blank(),blank()],events=[],shotPairs=[],pendingShot=[null,null],pendingPass=[null,null];
 let lastTime=0,ticks=0,seq=0;frame(initial);
 const add=(raw, time=raw.time)=>{
  if(!listTypes.has(raw.type))return;
  let side=sideIndex(raw.teamSide),other=1-side,s=stats[side],opp=stats[other],quality=Number.isFinite(raw.chanceQuality)?raw.chanceQuality:0;
  const x=Number.isFinite(raw.position?.x)?raw.position.x:52.5,y=Number.isFinite(raw.position?.y)?raw.position.y:34;
  let e={id:seq++,rawType:raw.type,type:typeMap[raw.type],time,minute:time/60,side:side<0?-1:side,player:raw.player?.info.name||'',playerIndex:ids.get(raw.playerId)??-1,secondary:raw.secondaryPlayer?.info.name||'',secondaryIndex:ids.get(raw.secondaryPlayerId)??-1,position:[x,y],quality,outcome:raw.outcome||'',score:[raw.score.home,raw.score.away],stats:null};
  if(s){
   switch(raw.type){
    case'pass':s.passes++;pendingPass[side]=e;break;
    case'corner':case'throw_in':case'goal_kick':if(raw.outcome){s.passes++;pendingPass[side]=e;}break;
    case'free_kick':if(raw.outcome&&raw.outcome!=='direct_free_kick'){s.passes++;pendingPass[side]=e;}else if(raw.outcome==='direct_free_kick'){s.shots++;s.xg+=quality;pendingShot[side]=e;}break;
    case'receive':if(pendingPass[side]){s.completed++;pendingPass[side]=null;}break;
    case'interception':case'tackle':s.tackles++;pendingPass[other]=null;break;
    case'shot':s.shots++;s.xg+=quality;pendingShot[side]=e;break;
    case'penalty':if(['goal','miss','save','save_rebound'].includes(e.outcome)){s.shots++;s.xg+=quality;pendingShot[side]=e;if(e.outcome.includes('save')){s.target++;opp.saves++;shotPairs.push({shot:e,outcome:{...e,rawType:'save',type:'save',side:other,player:e.secondary,playerIndex:e.secondaryIndex,position: e.position},attackSide:side});pendingShot[side]=null}else if(e.outcome==='miss'){shotPairs.push({shot:e,outcome:{...e,rawType:'miss',type:'shot'},attackSide:side});pendingShot[side]=null}}break;
    case'goal':s.goals=e.score[side];s.target++;if(!pendingShot[side]){s.shots++;s.xg+=quality;}shotPairs.push({shot:pendingShot[side]||e,outcome:e,attackSide:side});pendingShot[side]=null;break;
    case'save':opp.target++;s.saves++;if(!pendingShot[other]){opp.shots++;opp.xg+=quality;}shotPairs.push({shot:pendingShot[other]||e,outcome:e,attackSide:other});pendingShot[other]=null;break;
    case'blocked_shot':shotPairs.push({shot:pendingShot[other]||e,outcome:e,attackSide:other});pendingShot[other]=null;break;
    case'miss':shotPairs.push({shot:pendingShot[side]||e,outcome:e,attackSide:side});pendingShot[side]=null;break;
    case'goalkeeper_claim':case'goalkeeper_punch':pendingPass[other]=null;break;
   }
  }
  // The simulator can emit separate kickoff events on a goal's tick.
  e.stats=stats.map(v=>({...v}));Object.assign(e,phrase(e,squads[side]));events.push(e);
 };
 for(let e of initial.events||[])add(e);
 while(eng.state.period!=='ended'){
  const r=eng.tick(),s=r.snapshot,dt=Math.max(0,s.time-lastTime);lastTime=s.time;
  let i=sideIndex(s.possession?.teamSide);if(i>=0)stats[i].touches+=dt;
  for(const e of r.events)add(e);
  frame(s);eng.snapshots.length=0;eng.snapshots.push(s);
  if(++ticks%1800===0)onProgress(Math.min(99,Math.round(s.time/matchLengthSeconds*100)));
  if(ticks>40000)throw new Error('The engine did not finish the match.');
 }
 const score=[eng.state.score.home,eng.state.score.away];
 const fitnessEnd=['home','away'].map(side=>{const ps=eng.state.players.filter(p=>p.side===side);return Math.round(ps.reduce((sum,p)=>sum+p.stamina,0)/(ps.length||1))});
 stats.forEach((s,i)=>{s.goals=score[i];s.target=Math.max(s.goals,Math.min(s.target,s.shots));s.completed=Math.min(s.completed,s.passes)});
 // Remove stale shot pairs not connected to a real source shot; retain penalties and exact outcomes.
 const validPairs=shotPairs.filter(q=>q.outcome.time-q.shot.time<=7).map(q=>({shot:{id:q.shot.id,time:q.shot.time,side:q.attackSide,position:q.shot.position,player:q.shot.player,playerIndex:q.shot.playerIndex,rawType:q.shot.rawType,quality:q.shot.quality},outcome:q.outcome,attackSide:q.attackSide}));
 return {seed,teams:squads,format,score,stats,events,shotPairs:validPairs,roster,tacticalStyles:[styleNames[tacticsFor(a,home.formation).style],styleNames[tacticsFor(b,away.formation).style]],fitnessEnd,frames:data.slice(0,count*stride),stride,count,duration:lastTime,regulation:matchLengthSeconds,ticks};
}
