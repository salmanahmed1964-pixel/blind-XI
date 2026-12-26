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
click({detail:0});assert.equal(frames.size,1);tick();assert.notEqual(x(),194)
run("screen='quiz';syncHeader()");assert.equal(field.hidden,true);assert.equal(frames.size,0)
run("screen='home';syncHeader()");assert.equal(y(),-32);assert.equal(frames.size,1,'return to home drops again')
tick();click({detail:0});assert.equal(frames.size,1,'click replaces drop with kick')
run("screen='quiz';syncHeader()");reduced=true
run("screen='home';syncHeader()");assert.equal(y(),46);assert.equal(frames.size,0)
click({detail:0});assert.notEqual(x(),194);assert.equal(frames.size,0,'reduced motion moves instantly')
console.log('PASS: header entry drop, damped floor bounce, settling, resize handling, click interruption, re-entry, and reduced motion')
