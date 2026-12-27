import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
const source=readFileSync('controls.js','utf8')
const header=source.slice(source.indexOf("let headerScreen="),source.indexOf("document.addEventListener('keydown'",source.indexOf("let headerScreen=")))
let time=0,serial=0,reduced=false,click,resize
const frames=new Map()
const field={hidden:true,isConnected:true,clientWidth:420,clientHeight:80,getBoundingClientRect(){return {left:40,top:10,width:this.clientWidth,height:this.clientHeight}}}
const ball={dataset:{},style:{},offsetWidth:32,offsetHeight:32,addEventListener(type,fn){assert.equal(type,'click');assert.equal(click,undefined,'bind only once');click=fn},getBoundingClientRect(){return {left:40+parseFloat(this.style.left||'0'),top:10+parseFloat(this.style.top||'0'),width:32,height:32}}}
const ctx=vm.createContext({screen:'home',state:null,$:id=>({'#headerPlayfield':field,'#headerKick':ball}[id]||null),performance:{now:()=>time},requestAnimationFrame:fn=>{const id=++serial;frames.set(id,fn);return id},cancelAnimationFrame:id=>frames.delete(id),matchMedia:()=>({matches:reduced}),ResizeObserver:class{constructor(cb){resize=cb}observe(el){assert.equal(el,field)}}})
vm.runInContext(header,ctx)
const run=s=>vm.runInContext(s,ctx)
const tick=()=>{time+=16;const callbacks=[...frames.values()];frames.clear();callbacks.forEach(fn=>fn(time))}
const y=()=>parseFloat(ball.style.top),x=()=>parseFloat(ball.style.left)
run('syncHeader()');assert.equal(field.hidden,false);assert.equal(y(),-32);assert.equal(frames.size,1)
resize();assert.equal(y(),-32,'resize must not snap the falling ball into view')
const ys=[]
while(frames.size&&ys.length<150){tick();ys.push(y())}
assert.equal(frames.size,0);assert.equal(y(),46);assert.ok(ys.some(v=>v>0&&v<46))
assert.ok(ys.some((v,i)=>i>0&&ys[i-1]===46&&v<46),'ball bounced off header floor')
assert.equal(x(),194)
run('syncHeader()');assert.equal(frames.size,0,'ordinary synchronization does not re-drop')
click({detail:0});assert.equal(frames.size,1);tick();assert.notEqual(x(),194);assert.ok(y()<46,'kick launches ball upwards')
const kicked=[]
for(let i=0;frames.size&&i<240;i++){tick();kicked.push([x(),y()])}
assert.equal(frames.size,0,'friction eventually stops the kicked ball')
assert.equal(y(),46,'gravity settles the kicked ball on the floor, not in mid-air')
assert.ok(kicked.some((p,i)=>i>0&&p[1]>kicked[i-1][1]),'gravity pulls the kicked ball back down')
assert.ok(kicked.some((p,i)=>i>0&&kicked[i-1][1]===46&&p[1]<46),'kick also produces floor rebounds')
assert.ok(kicked.every(([a,b])=>a>=0&&a<=388&&b>=0&&b<=46),'ball remains inside header')
const beforeKick=x()
click({detail:1,clientX:40+beforeKick+28});tick();assert.ok(x()<beforeKick,'touch on right side kicks left')
while(frames.size)tick()
const settledX=x()
field.clientWidth=120;resize();assert.ok(x()<=88&&x()<=settledX);assert.equal(y(),46);field.clientWidth=420;resize()
click({detail:0});assert.equal(frames.size,1)
run("screen='quiz';syncHeader()");assert.equal(field.hidden,true);assert.equal(frames.size,0)
run("screen='home';syncHeader()");assert.equal(y(),-32);assert.equal(frames.size,1,'return to home drops again')
tick();click({detail:0});assert.equal(frames.size,1,'click replaces drop with kick')
run("screen='quiz';syncHeader()");reduced=true
run("screen='home';syncHeader()");assert.equal(y(),46);assert.equal(frames.size,0)
click({detail:0});assert.notEqual(x(),194);assert.equal(frames.size,0,'reduced motion moves instantly')
console.log('PASS: header entry and kick gravity, damped rebounds, boundary constraints, rolling friction, pointer direction, resize, re-entry, and reduced motion')
