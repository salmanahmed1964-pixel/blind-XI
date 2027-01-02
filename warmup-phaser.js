// Shared Phaser 4 pitch for solo training and the networked lobby shootout.
// All art is original procedural artwork; no external sprites or footage.
const trainingWidth=800,trainingHeight=520,trainingBar=121,trainingGround=293
const trainingTargets=[
 {x:222,y:162,label:'Top left'},{x:578,y:162,label:'Top right'},
 {x:400,y:211,label:'Centre'},{x:232,y:251,label:'Bottom left'},{x:568,y:251,label:'Bottom right'}
]
const trainingPowerMin=.44,trainingPowerMax=.64
const trainingClamp=(n,min,max)=>Math.max(min,Math.min(max,n))
const trainingLerp=(a,b,t)=>a+(b-a)*t
function trainingPowerAt(ms,period=2000){
 const t=((Math.max(0,ms)%period)/period)*2
 return t<=1?t:2-t
}
function trainingCrossbarPlan(power){
 const targetY=trainingBar+(.54-power)*120
 return {x:400,y:targetY,hit:power>=trainingPowerMin&&power<=trainingPowerMax,kind:power<trainingPowerMin?'low':power>trainingPowerMax?'high':'bar'}
}
function trainingPenaltyPlan(index,keeperX,random=Math.random){
 const target=trainingTargets[index],direction=Math.sign(target.x-400)
 const guessed=random()<.61?direction:(random()<.5?-1:1)
 const diveHigh=random()<.58
 const desired=guessed===0?400:400+guessed*143
 const diveX=trainingClamp(desired,keeperX-151,keeperX+151)
 const gloveX=diveX+guessed*34,gloveY=guessed===0?205:diveHigh?157:244
 const hit=Math.hypot((target.x-gloveX)*.9,target.y-gloveY)<53
 return {...target,hit:!hit,kind:hit?'save':'goal',diveX,gloveY,guessed,diveHigh}
}
// The server decides the duel result. Never re-roll a multiplayer shot locally.
const lobbyDuelTargets=[222,400,578].map((x,i)=>({x,y:205,label:['Left','Centre','Right'][i]}))
function lobbyDuelPlan(last){
 const target=lobbyDuelTargets[last.shot],guessed=last.dive-1
 return {...target,kind:last.goal?'goal':'save',hit:last.goal,diveX:400+guessed*143,guessed,diveHigh:true}
}
function trainingShotPoint(plan,progress){
 const t=trainingClamp(progress,0,1)
 // A single ballistic arc, projected along the depth of the pitch.
 const ground=trainingLerp(451,trainingGround,t)
 const height=25*(1-t)+(trainingGround-plan.y)*t+100*t*(1-t)
 return {x:trainingLerp(400,plan.x,t),y:ground-height,ground,scale:trainingLerp(1,.41,t)}
}
function trainingPaintField(ctx){
 const W=trainingWidth,H=trainingHeight
 const grad=(x1,y1,x2,y2,stops)=>{const g=ctx.createLinearGradient(x1,y1,x2,y2);for(const [p,c] of stops)g.addColorStop(p,c);return g}
 const polygon=(points,fill)=>{ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=fill;ctx.fill()}
 const line=(points,color,width=1)=>{ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}
 let seed=807;const rand=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296)
 ctx.fillStyle=grad(0,0,0,H,[[0,'#081513'],[.28,'#192d29'],[.52,'#142721'],[1,'#153f29']]);ctx.fillRect(0,0,W,H)
 // An abstract night stand, recessed behind the goal. Small dots suggest a crowd, never portraits.
 for(let tier=0;tier<4;tier++){
  const y=63+tier*40
  ctx.fillStyle=tier%2?'#152724':'#102420';ctx.fillRect(0,y,W,34)
  ctx.fillStyle='#263e38';ctx.fillRect(0,y+33,W,3)
  for(let i=0;i<156;i++){
   const x=rand()*W,yy=y+5+rand()*24
   ctx.fillStyle=['#85968b35','#54706b60','#d1e0ba24','#283e3b','#73847950'][Math.floor(rand()*5)]
   ctx.beginPath();ctx.ellipse(x,yy,1.9+rand()*2,1+rand()*1.3,0,0,Math.PI*2);ctx.fill()
  }
 }
 // Architectural roof and two restrained floodlight arrays.
 polygon([[0,0],[W,0],[W,15],[400,37],[0,15]],'#0b1917')
 for(const x of [78,722]){
  const glow=ctx.createRadialGradient(x,38,4,x,38,145);glow.addColorStop(0,'#e1f9da66');glow.addColorStop(.27,'#b9e8cf25');glow.addColorStop(1,'#d3ffe000');ctx.fillStyle=glow;ctx.fillRect(x-145,0,290,184)
  ctx.fillStyle='#263936';ctx.fillRect(x-39,18,78,20)
  for(let i=0;i<7;i++)for(let r=0;r<2;r++){ctx.fillStyle=r?'#d7ead2':'#f1f9e6';ctx.fillRect(x-34+i*10,22+r*7,7,4)}
 }
 ctx.fillStyle='#102721';ctx.fillRect(0,220,W,29)
 ctx.fillStyle='#58756a70';ctx.fillRect(0,222,W,1)
 // Perspective grass stripes. Depth bands gradually widen toward the camera.
 const pitch=grad(0,245,0,H,[[0,'#1e4834'],[.5,'#21613b'],[1,'#163e2a']])
 ctx.fillStyle=pitch;ctx.fillRect(0,246,W,H-246)
 for(let i=-5;i<6;i++){
  const topX=400+i*88,bottomX=400+i*197
  polygon([[topX,246],[topX+44,246],[bottomX+98,H],[bottomX,H]],'rgba(172,225,144,.045)')
 }
 for(let i=0;i<3300;i++){
  const y=247+rand()*(H-247),x=rand()*W
  ctx.fillStyle=rand()>.55?'#a0d79b12':'#041a0e12';ctx.fillRect(x,y,1+rand()*1.5,.7+rand()*(y-247)/200)
 }
 line([[0,293],[W,293]],'#c5e6bb62',2)
 line([[126,294],[38,466],[762,466],[674,294]],'#d3e5c16c',2)
 line([[250,294],[217,357],[583,357],[550,294]],'#d3e5c15c',1.8)
 ctx.beginPath();ctx.ellipse(400,466,116,64,0,Math.PI*.04,Math.PI*.96);ctx.strokeStyle='#d3e5c15c';ctx.lineWidth=2;ctx.stroke()
 ctx.fillStyle='#e1edd0a0';ctx.beginPath();ctx.ellipse(400,452,7,3.4,0,0,Math.PI*2);ctx.fill()
 // Net depth / mesh. The front frame is painted as a separate layer in the Scene.
 const left=164,right=636,top=trainingBar,bottom=trainingGround
 const bl=193,br=607,bt=top+22,bb=bottom-17
 polygon([[left,top],[right,top],[br,bt],[bl,bt]],'#344d417a')
 polygon([[left,top],[bl,bt],[bl,bb],[left,bottom]],'#1a2b23b0')
 polygon([[right,top],[br,bt],[br,bb],[right,bottom]],'#1a2b23b0')
 ctx.fillStyle=grad(0,bt,0,bb,[[0,'#0a211baa'],[1,'#17502c99']]);ctx.fillRect(bl,bt,br-bl,bb-bt)
 ctx.save();ctx.beginPath();ctx.rect(bl,bt,br-bl,bb-bt);ctx.clip()
 for(let x=bl;x<=br;x+=22)line([[x,bt],[x,bb]],'#d0e6d34d',.8)
 for(let y=bt;y<=bb;y+=17)line([[bl,y],[br,y]],'#d0e6d34d',.8)
 ctx.restore()
 for(let f=0;f<=1.001;f+=.125){
  line([[left,trainingLerp(top,bottom,f)],[bl,trainingLerp(bt,bb,f)]],'#d4ead349',.8)
  line([[right,trainingLerp(top,bottom,f)],[br,trainingLerp(bt,bb,f)]],'#d4ead349',.8)
 }
 for(let f=0;f<=1.001;f+=.07)line([[trainingLerp(left,right,f),top],[trainingLerp(bl,br,f),bt]],'#d4ead349',.8)
 // Light falloff subtly frames the goal, maintaining contrast around the controls.
 const vignette=ctx.createRadialGradient(400,260,150,400,260,510);vignette.addColorStop(0,'#00000000');vignette.addColorStop(1,'#020b0966');ctx.fillStyle=vignette;ctx.fillRect(0,0,W,H)
}
function trainingPaintBall(ctx){
 const c=64,r=57
 ctx.clearRect(0,0,128,128);ctx.save();ctx.beginPath();ctx.arc(c,c,r,0,Math.PI*2);ctx.clip()
 const g=ctx.createRadialGradient(42,32,5,69,70,70);g.addColorStop(0,'#fffef4');g.addColorStop(.48,'#e7f0e4');g.addColorStop(1,'#a0b5a8');ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
 function pent(x,y,size,a){ctx.beginPath();for(let i=0;i<5;i++){const th=a+i*Math.PI*2/5;const px=x+Math.cos(th)*size,py=y+Math.sin(th)*size;i?ctx.lineTo(px,py):ctx.moveTo(px,py)}ctx.closePath()}
 const patches=[[58,57,22,-Math.PI/2],[109,24,20,-.66],[14,17,23,.4],[15,109,23,.6],[115,101,22,-.3]]
 ctx.strokeStyle='#71887e';ctx.lineWidth=2.4
 for(const [x,y] of patches.slice(1)){ctx.beginPath();ctx.moveTo(58,57);ctx.lineTo(x,y);ctx.stroke()}
 for(const [x,y,s,a] of patches){pent(x,y,s,a);ctx.fillStyle='#142623';ctx.fill();ctx.strokeStyle='#34433d';ctx.stroke()}
 ctx.restore();ctx.beginPath();ctx.arc(c,c,r-1,0,Math.PI*2);ctx.strokeStyle='#ebf6e5';ctx.lineWidth=2;ctx.stroke()
}
function trainingDrawKeeper(g,x,y,angle,stretch){
 g.clear();const c=Math.cos(angle),s=Math.sin(angle),point=(a,b)=>[x+a*c-b*s,y+a*s+b*c]
 const limb=(a,b,width,color)=>{const p=point(...a),q=point(...b);g.lineStyle(width,color,1);g.lineBetween(...p,...q);g.fillStyle(color,1);g.fillCircle(...p,width/2);g.fillCircle(...q,width/2)}
 const shape=(pts,color)=>{g.fillStyle(color,1);g.beginPath();pts.forEach((p,i)=>{const q=point(...p);i?g.lineTo(...q):g.moveTo(...q)});g.closePath();g.fillPath()}
 const circle=(a,b,r,col)=>{g.fillStyle(col,1);g.fillCircle(...point(a,b),r)}
 // Socks, shorts, gloves and boots; articulated silhouette with no real player likeness.
 limb([-11,17],[-17,36],14,0x31504b);limb([11,17],[17,36],14,0x31504b)
 limb([-17,36],[-24,48],11,0xadc4bb);limb([17,36],[24,48],11,0xadc4bb)
 limb([-24,48],[-28,57],10,0xd8eadd);limb([24,48],[28,57],10,0xd8eadd)
 limb([-28,57],[-35,59],8,0x101d1b);limb([28,57],[35,59],8,0x101d1b)
 const arm=stretch?39:30
 limb([-16,-16],[-arm,-1-stretch*11],12,0xe2ad49);limb([16,-16],[arm,-1-stretch*11],12,0xe2ad49)
 limb([-arm,-1-stretch*11],[-arm-7,-7-stretch*16],11,0xf1f3df);limb([arm,-1-stretch*11],[arm+7,-7-stretch*16],11,0xf1f3df)
 shape([[-17,-22],[17,-22],[19,10],[12,20],[-12,20],[-19,10]],0xe5b956)
 shape([[-17,-22],[-8,-20],[-9,20],[-12,20],[-19,10]],0xb88737)
 shape([[11,-21],[17,-22],[19,10],[12,20],[9,20]],0xfbe18a)
 shape([[-14,16],[14,16],[16,29],[-16,29]],0x173331)
 circle(0,-28,7,0xd7ad85);circle(0,-40,12,0xe4ba90);circle(0,-45,9,0x383527)
 g.lineStyle(1.5,0xffedbb,.9);const a=point(-6,-15),b=point(6,-15);g.lineBetween(...a,...b)
}
function createTrainingGame(Phaser,parent,controls){
 const W=trainingWidth,H=trainingHeight
 class TrainingScene extends Phaser.Scene{
  constructor(){super('training')}
  create(){
   const field=this.textures.createCanvas('training-field',W,H);trainingPaintField(field.context);field.refresh()
   const ball=this.textures.createCanvas('training-ball',128,128);trainingPaintBall(ball.context);ball.refresh()
   this.add.image(0,0,'training-field').setOrigin(0)
   this.frame=this.add.graphics().setDepth(2)
   this.keeperShadow=this.add.ellipse(400,trainingGround,99,13,0x071b10,.45)
   this.keeper=this.add.graphics().setDepth(3)
   this.shadow=this.add.ellipse(400,452,53,13,0x04140b,.46).setDepth(4)
   this.trail=this.add.graphics().setDepth(4)
   this.ball=this.add.image(400,426,'training-ball').setDisplaySize(62,62).setDepth(5)
   this.effects=this.add.graphics().setDepth(6)
   this.mode=controls.mode();this.plan=null;this.clock=0;this.readyClock=0;this.finished=false;this.keeperX=400;this.particles=[]
   this.drawFrame(false);this.resetBall();controls.ready(this)
  }
  drawFrame(hit=false){
   const g=this.frame;g.clear()
   if(this.mode==='crossbar'){
    g.lineStyle(hit?23:15,0xc8f76a,hit?.25:.12);g.lineBetween(163,trainingBar,637,trainingBar)
   }
   g.lineStyle(10,0x172925,.8);g.lineBetween(164,trainingBar+4,164,trainingGround+2);g.lineBetween(636,trainingBar+4,636,trainingGround+2);g.lineBetween(164,trainingBar+4,636,trainingBar+4)
   g.lineStyle(8,hit?0xe4ff9c:0xe5f0df,1);g.lineBetween(164,trainingGround,164,trainingBar);g.lineBetween(164,trainingBar,636,trainingBar);g.lineBetween(636,trainingBar,636,trainingGround)
   g.lineStyle(2,0xffffff,.7);g.lineBetween(162,trainingBar-2,638,trainingBar-2)
   if(this.mode==='crossbar'){g.lineStyle(3,0xc8f76a,1);g.lineBetween(169,trainingBar,631,trainingBar)}
  }
  resetBall(){
   this.plan=null;this.clock=0;this.finished=false;this.trail.clear();this.effects.clear();this.particles=[]
   this.ball.setPosition(400,426).setDisplaySize(62,62).setAngle(0).setAlpha(1);this.shadow.setPosition(400,452).setScale(1).setAlpha(.46)
   this.drawFrame(false);this.keeper.setVisible(this.mode==='penalty');this.keeperShadow.setVisible(this.mode==='penalty')
   this.keeperX=400;this.readyClock=0;trainingDrawKeeper(this.keeper,400,232,0,0)
  }
  switchMode(mode){this.mode=mode;this.resetBall()}
  fire(plan){
   if(this.plan)return
   this.plan=plan;this.clock=0;this.finished=false;this.startKeeper=this.keeperX;this.trail.clear();this.effects.clear()
   if(controls.reduced){this.ball.setPosition(plan.x,plan.y).setDisplaySize(25,25);this.shadow.setPosition(plan.x,trainingGround);if(this.mode==='penalty'){this.keeperX=plan.diveX;this.keeperShadow.x=plan.diveX;trainingDrawKeeper(this.keeper,plan.diveX,222,plan.guessed*.98,1)}this.resolve(plan);return}
  }
  resolve(plan){
   if(this.finished)return
   this.finished=true
   this.drawFrame(plan.kind==='bar')
   controls.result(plan)
  }
  celebrate(){
   if(controls.reduced)return
   this.particles=Array.from({length:62},(_,i)=>({x:400,y:trainingBar+30,vx:(Math.random()-.5)*660,vy:-80-Math.random()*360,r:Math.random()*6+2,col:[0xc8f76a,0xf7e8ac,0x72d6b0,0xf0f6e5][i%4],life:1.5+Math.random(),angle:Math.random()*6}))
  }
  update(_time,delta){
   const dt=Math.min(delta,50)
   if(this.mode==='crossbar'&&!this.plan&&!controls.complete())controls.power(trainingPowerAt(this.readyClock,controls.reduced?2500:2000))
   if(!this.plan){if(!controls.complete())this.readyClock+=dt
    if(this.mode==='penalty'&&!controls.reduced&&!controls.duel){this.keeperX=400+Math.sin(this.readyClock/510)*49;trainingDrawKeeper(this.keeper,this.keeperX,232+Math.sin(this.readyClock/180)*2,0,0);this.keeperShadow.x=this.keeperX}
   }else if(!controls.reduced){
    this.clock+=dt
    const p=this.plan,flight=640,t=trainingClamp(this.clock/flight,0,1),point=trainingShotPoint(p,t)
    if(this.mode==='penalty'){
     const dive=trainingClamp((this.clock-115)/460,0,1),ease=1-Math.pow(1-dive,2)
     const x=trainingLerp(this.startKeeper,p.diveX,ease),y=trainingLerp(232,p.guessed===0?222:p.diveHigh?200:248,ease)
     this.keeperX=x;this.keeperShadow.x=x;trainingDrawKeeper(this.keeper,x,y,p.guessed*ease*.98,ease)
    }
    if(t<1){
     this.ball.setPosition(point.x,point.y).setDisplaySize(62*point.scale,62*point.scale).setAngle(t*570)
     this.shadow.setPosition(point.x,point.ground).setScale(point.scale).setAlpha(.35)
     this.trail.clear();for(let k=1;k<=7;k++){const q=trainingShotPoint(p,Math.max(0,t-k*.025));this.trail.fillStyle(0xe2f4cd,(8-k)*.014);this.trail.fillCircle(q.x,q.y,18*q.scale)}
    }else{
     this.resolve(p)
     const u=trainingClamp((this.clock-flight)/480,0,1)
     if(p.kind==='bar'||p.kind==='save'){
      // Reflect the shot off the bar or gloves, with decreasing bounce height.
      const bounceY=p.y+(trainingGround-p.y)*u+Math.sin(Math.PI*u)*-37
      this.ball.setPosition(trainingLerp(p.x,p.x+(p.kind==='save'?-p.guessed*98:45),u),bounceY).setDisplaySize(25+17*u,25+17*u).setAngle(570-u*370)
     }else if(p.kind==='goal'||p.kind==='low'){
      this.ball.setPosition(p.x+Math.sin(u*Math.PI)*8,trainingLerp(p.y,trainingGround-12,u)).setDisplaySize(25,25).setAngle(570+u*170)
     }else{this.ball.setPosition(p.x,trainingLerp(p.y,-26,u)).setDisplaySize(25-8*u,25-8*u).setAlpha(1-u)}
     this.shadow.setPosition(this.ball.x,trainingGround+Math.max(0,(this.ball.y-trainingGround)*.4)).setAlpha(.28)
     this.trail.clear()
    }
   }
   if(this.particles.length){
    this.effects.clear()
    for(const p of this.particles){p.x+=p.vx*dt/1000;p.y+=p.vy*dt/1000;p.vy+=340*dt/1000;p.angle+=dt*.008;p.life-=dt/1000;if(p.life>0&&p.y<H+20){this.effects.fillStyle(p.col,Math.min(1,p.life));this.effects.fillRect(p.x,p.y,Math.max(2,Math.abs(Math.cos(p.angle))*p.r*1.6),p.r)}}
    this.particles=this.particles.filter(p=>p.life>0&&p.y<H+20)
   }
  }
 }
 return new Phaser.Game({type:Phaser.AUTO,backgroundColor:'#10241e',width:W,height:H,parent,scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH,expandParent:false},render:{antialias:true},fps:{limit:60},audio:{noAudio:true},input:{keyboard:false,mouse:false,touch:false},autoFocus:false,banner:false,scene:[TrainingScene]})
}

let liveTrainingDisposer=null,warmupPhaserPromise=null
function disposeWarmup(){liveTrainingDisposer?.();liveTrainingDisposer=null}
function loadWarmupPhaser(){
 if(window.Phaser)return Promise.resolve(window.Phaser)
 if(warmupPhaserPromise)return warmupPhaserPromise
 warmupPhaserPromise=new Promise((resolve,reject)=>{
  const script=document.createElement('script'),embedded=document.getElementById('warmupPhaserSource')
  const done=()=>window.Phaser?resolve(window.Phaser):reject(new Error('Phaser did not load'))
  if(embedded){script.text=embedded.textContent;document.head.append(script);done()}
  else{script.src='phaser.min.js';script.onload=done;script.onerror=()=>reject(new Error('Could not load the training engine'));document.head.append(script)}
 }).catch(e=>{warmupPhaserPromise=null;throw e})
 return warmupPhaserPromise
}
function trainingMarkup(){
 const targets=trainingTargets.map((p,i)=>`<button type="button" class="trainingTarget" style="--tx:${p.x/trainingWidth*100}%;--ty:${p.y/trainingHeight*100}%" data-training-target="${i}" aria-label="Shoot ${p.label.toLowerCase()}" title="${p.label}" aria-keyshortcuts="${i+1}" disabled><i></i></button>`).join('')
 return `<div class="warmupStack trainingStack" id="trainingStack">
 <div class="warmTabs trainingTabs" role="group" aria-label="Warm-up games"><button type="button" data-training-mode="penalty" aria-pressed="true"><span class="trainingTabIcon" aria-hidden="true">◎</span> Penalty</button><button type="button" data-training-mode="crossbar" aria-pressed="false"><span class="trainingTabIcon barIcon" aria-hidden="true"></span> Crossbar</button></div>
 <article class="trainingCard" id="trainingCard">
 <div class="trainingHead"><div><div class="trainingKicker"><i></i> Warm-up</div><h2 id="trainingTitle">Penalty challenge</h2></div><div class="trainingScore"><strong id="trainingScore">0<span>/5</span></strong><small id="trainingScoreLabel">Goals</small></div></div>
 <div class="trainingStage" id="trainingStage"><div id="trainingCanvas" class="trainingCanvas" aria-hidden="true"></div>
 <div id="trainingLoading" class="trainingLoading"><span class="trainingBootBall" aria-hidden="true">⚽</span><button type="button" class="yellow" id="trainingStart">Start warm-up</button><span id="trainingBootStatus" role="status"></span></div>
 <div class="trainingTargets" id="trainingTargets">${targets}</div>
 
 <div class="trainingOutcome" id="trainingOutcome" hidden aria-hidden="true"><b></b><span></span></div>
 </div>
 <div class="trainingControls">
 <div class="trainingGuide" id="trainingGuide"><span id="trainingGuideTitle">Pick your spot.</span><small id="trainingGuideDetail">Watch the keeper, then tap a target.</small></div>
 <div class="trainingPower" id="trainingPower" hidden><div class="trainingPowerTop"><span>Shot power</span><b id="trainingPowerValue">0%</b></div><div class="trainingMeter" aria-label="Power meter, aim for the green zone"><div class="trainingSweet" style="--sweet-start:${trainingPowerMin*100}%;--sweet-width:${(trainingPowerMax-trainingPowerMin)*100}%"></div><div class="trainingMarker" id="trainingMarker"></div></div></div>
 <button type="button" class="yellow trainingShoot" id="trainingShoot" disabled hidden>Shoot <span aria-hidden="true">↗</span></button>
 </div>
 <div class="trainingFoot"><div class="trainingAttempts" id="trainingAttempts" aria-label="Shot results">${'<span class="trainingAttempt" aria-label="Not taken">·</span>'.repeat(5)}</div><span class="trainingCounter" id="trainingCounter">0 / 5 shots</span><button class="trainingReset" id="trainingReset" type="button" aria-label="Restart warm-up"><span aria-hidden="true">↻</span> Restart</button></div>
 <p class="trainingSR" id="trainingStatus" role="status" aria-live="polite"></p>
 </article></div>`
}
function bindTraining(){
 if(typeof document.getElementById!=='function')return
 const root=document.getElementById('trainingStack');if(!root)return
 const pick=id=>document.getElementById(id),targets=[...root.querySelectorAll('[data-training-target]')],tabs=[...root.querySelectorAll('[data-training-mode]')]
 const stage=pick('trainingStage'),loading=pick('trainingLoading'),score=pick('trainingScore'),counter=pick('trainingCounter'),guide=pick('trainingGuideTitle'),guideDetail=pick('trainingGuideDetail'),status=pick('trainingStatus'),outcome=pick('trainingOutcome'),powerBox=pick('trainingPower'),shoot=pick('trainingShoot'),marker=pick('trainingMarker'),powerValue=pick('trainingPowerValue'),title=pick('trainingTitle'),label=pick('trainingScoreLabel'),attempts=[...pick('trainingAttempts').children]
 const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches
 let active='penalty',game=null,scene=null,closed=false,ready=false,starting=false,power=0,timer=0,generation=0
 const scores={penalty:[],crossbar:[]};let busy=false,shotResolved=false
 const get=()=>scores[active]
 function prompt(){
  if(get().length===5){guide.textContent=get().every(Boolean)?'Perfect round!':'Round complete';guideDetail.textContent='Restart for another five shots.';return}
  guide.textContent=active==='penalty'?'Pick your spot.':'Time your shot.'
  guideDetail.textContent=active==='penalty'?'Watch the keeper, then tap a target.':'Shoot when the marker reaches the green zone.'
 }
 function update(){
  const shots=get(),hits=shots.filter(Boolean).length,complete=shots.length===5
  tabs.forEach(t=>{t.disabled=busy&&!shotResolved})
  score.innerHTML=hits+'<span>/5</span>';counter.textContent=shots.length+' / 5 shots'
  attempts.forEach((a,i)=>{const done=i<shots.length;a.className='trainingAttempt'+(done?(shots[i]?' won':' lost'):i===shots.length?' current':'');a.textContent=done?(shots[i]?'✓':'×'):'·';a.setAttribute('aria-label',done?'Shot '+(i+1)+': '+(shots[i]?'hit':'miss'):'Shot '+(i+1)+': not taken')})
  targets.forEach(b=>{b.disabled=!ready||busy||complete||active!=='penalty'})
  shoot.disabled=!ready||busy||complete||active!=='crossbar'
  stage.classList.toggle('trainingBusy',busy||complete)
 }
 function clearOutcome(){outcome.hidden=true;outcome.classList.remove('success','miss','perfect')}
 function cancel(){generation++;clearTimeout(timer);timer=0;busy=false;shotResolved=false}
 function switchMode(next){
  if(active===next)return
  // A shot has one authoritative result. Do not let a tab switch discard a kick already in flight.
  if(busy&&!shotResolved){status.textContent='Wait for the shot to finish.';return}
  cancel();active=next;clearOutcome();root.dataset.mode=active
  tabs.forEach(t=>t.setAttribute('aria-pressed',String(t.dataset.trainingMode===active)))
  title.textContent=active==='penalty'?'Penalty challenge':'Crossbar challenge';label.textContent=active==='penalty'?'Goals':'Hits'
  pick('trainingTargets').hidden=active!=='penalty';powerBox.hidden=active!=='crossbar';shoot.hidden=active!=='crossbar'
  if(active==='crossbar')setPower(0)
  scene?.switchMode(active);prompt();update()
 }
 function setPower(n){power=n;marker.style.left=n*100+'%';powerValue.textContent=Math.round(n*100)+'%';powerBox.classList.toggle('onTarget',n>=trainingPowerMin&&n<=trainingPowerMax)}
 function takeShot(index){
  if(!ready||busy||get().length>=5||!scene)return
  busy=true;shotResolved=false;clearOutcome();update();const plan=active==='penalty'?trainingPenaltyPlan(index,scene.keeperX):trainingCrossbarPlan(power)
  guide.textContent='Shot taken';guideDetail.textContent='';status.textContent='Shot taken';scene.fire(plan)
 }
 function result(plan){
  if(closed||!busy||shotResolved)return
  shotResolved=true;const shots=get();shots.push(plan.hit);const perfect=shots.length===5&&shots.every(Boolean)
  const text=plan.kind==='goal'?'GOAL!':plan.kind==='save'?'SAVED':plan.kind==='bar'?'CROSSBAR!':plan.kind==='high'?'TOO HIGH':'TOO LOW'
  outcome.hidden=false;outcome.classList.toggle('success',plan.hit);outcome.classList.toggle('miss',!plan.hit);outcome.classList.toggle('perfect',perfect)
  outcome.querySelector('b').textContent=perfect?'PERFECT 5/5':text
  outcome.querySelector('span').textContent=perfect?'WHAT A ROUND':shots.length===5?'FINAL SHOT':plan.hit?'ON TARGET':plan.kind==='save'?'KEEPER READ THE SHOT':'ADJUST YOUR TIMING'
  status.textContent=(perfect?'Perfect round, five out of five!':text+' · '+shots.filter(Boolean).length+' out of five')+(shots.length===5?' · Round complete.':'')
  guide.textContent=perfect?'Perfect round!':text;guideDetail.textContent=shots.length===5?'Restart for another five shots.':plan.hit?'Excellent finish.':'Pick your next shot.'
  if(perfect)scene.celebrate()
  update();const turn=generation
  timer=setTimeout(()=>{if(closed||turn!==generation)return;busy=false;if(shots.length<5){clearOutcome();scene.resetBall()}prompt();update()},reduced?120:1050)
 }
 targets.forEach(b=>b.addEventListener('click',()=>takeShot(Number(b.dataset.trainingTarget))))
 shoot.addEventListener('click',()=>takeShot(0));tabs.forEach(t=>t.addEventListener('click',()=>{switchMode(t.dataset.trainingMode);startTraining()}))
 pick('trainingReset').addEventListener('click',()=>{cancel();scores[active]=[];clearOutcome();scene?.resetBall();setPower(0);status.textContent='New round.';prompt();update()})
 // Numeric keys operate when focus is within the warm-up. Native buttons already support Enter/Space.
 const key=e=>{if(e.altKey||e.ctrlKey||e.metaKey||e.repeat||!root.contains(document.activeElement)||active!=='penalty')return;const i=Number(e.key)-1;if(Number.isInteger(i)&&i>=0&&i<5){e.preventDefault();takeShot(i)}}
 root.addEventListener('keydown',key)
 const dispose=()=>{closed=true;cancel();root.removeEventListener('keydown',key);if(game)game.destroy(true);game=null;scene=null}
 liveTrainingDisposer=dispose
 root.dataset.mode=active
 update()
 // Phaser is large and expensive to initialize on mobile. Keep the warm-up
 // available, but only download and run the game when a visitor chooses it.
 const start=pick('trainingStart'),bootStatus=pick('trainingBootStatus')
 function startTraining(){
  if(starting||ready||closed)return
  starting=true;start.disabled=true;bootStatus.textContent='Preparing the pitch…'
  loadWarmupPhaser().then(Phaser=>{
   if(closed||!root.isConnected)return
   game=createTrainingGame(Phaser,pick('trainingCanvas'),{mode:()=>active,reduced,complete:()=>get().length>=5,power:setPower,result,ready:s=>{
    if(closed)return
    const hadFocus=document.activeElement===start
    scene=s;ready=true;loading.hidden=true;update()
    if(hadFocus)(active==='penalty'?targets[0]:shoot)?.focus()
   }})
  }).catch(e=>{if(closed)return;starting=false;start.disabled=false;start.textContent='Retry warm-up';bootStatus.textContent='The pitch could not load. Try again.';status.textContent='The warm-up could not load.';console.error(e)})
 }
 start.addEventListener('click',startTraining)
}
