import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import vm from 'node:vm'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const src=read('dist/party/index.js','utf8').split("import {Server,routePartykitRequest}")[0]
const {doRoomAction,roomSnapshot,view}=new Function(src+';return {doRoomAction,roomSnapshot,view}')()
const keys=['A','B','C','D'].map(k=>k.repeat(26)),now=1730000000000
const browser=process.env.CHROME_PATH?await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']}):null
try{
 for(const [format,n] of [['xi',2],['quick',2],['xi',4],['quick',4]]){
  let room=null
  function move(i,type,extra={},allowError=false){
   const m={type,code:'ABCD',key:keys[i],rev:room?.g.revision,...extra}
   const res=doRoomAction(room,m,now,new Set(keys.slice(0,n)));room=res.record
   if(!allowError)assert.equal(res.response.error,undefined,res.response.error)
   return res.response
  }
  move(0,'host',{lobby:true,players:n,budget:250,options:{format,mode:'classic',passLimit:0,wildcard:true}})
  for(let i=1;i<n;i++)move(i,'join')
  for(let i=0;i<n;i++)move(i,'lobbyReady',{name:String(room.g.lobbyState.epoch),amount:1})
  move(0,'start')
  assert.equal(room.g.settings.wildcard,false)
  const opening=view(room.g,undefined,now)
  const badPosition=opening.pos==='GK'?'ST':'GK'
  assert.ok(move(opening.turn,'bid',{seat:opening.turn,amount:1,name:badPosition},true).error)
  assert.ok(opening.teams.every(t=>!t.wildcardTargets.length&&t.chemistry===0))
  for(let lot=0;lot<room.g.order.length;lot++){
   let guard=0
   while(!room.g.sold){
    const s=view(room.g,undefined,now),i=s.turn
    assert.ok(guard++<20)
    move(i,s.bid?'pass':'bid',{seat:i,...(!s.bid?{amount:1}:{})})
   }
   if(lot<room.g.order.length-1)move(0,'next')
  }
  assert.ok(move(1,'simulate',{},true).error)
  const host=move(0,'simulate'),report=host.state.simulation
  assert.equal(report.version,4);assert.equal(report.engine,'headless-2');assert.ok(host.state.teams.every((t,i)=>t.chemistry===report.profiles[i].chemistry));assert.equal(report.fixtures.length,n*(n-1)/2)
  assert.ok(move(0,'simulate',{},true).error)
  room=JSON.parse(JSON.stringify(room))
  for(let i=0;i<n;i++)assert.deepEqual(roomSnapshot(room,keys[i],now).state.simulation,report)
  // Test the exact production client script even when local Chromium is absent.
  const html=read('dist/party/public/index.html','utf8'),client=html.split('<script>')[1].split('</script>')[0]
  const nodes={},doc={querySelector(s){return nodes[s]??={innerHTML:'',style:{},value:'',classList:{add(){},remove(){},toggle(){}},setAttribute(){},querySelector(){return{focus(){}}},querySelectorAll(){return[]},showModal(){this.open=true},close(){this.open=false}}},querySelectorAll(){return[]},addEventListener(){}}
  const context=vm.createContext({document:doc,window:{},location:{origin:'https://game.test',pathname:'/',search:''},URLSearchParams,crypto,console,history:{replaceState(){}},localStorage:{getItem(){},setItem(){}},setTimeout(){},clearTimeout(){},AbortController,fetch(){throw Error('unexpected request')},snapshot:host})
  vm.runInContext(client,context)
  vm.runInContext('hostScreen()',context)
  assert.ok(nodes['#entry'].innerHTML.includes('advancedRules')&&!nodes['#entry'].innerHTML.includes('rule-wildcard'))
  vm.runInContext('role=snapshot.role;code=snapshot.code;state=snapshot.state;renderSimulation()',context)
  const teamBoard=vm.runInContext('side(state.teams[0],0,0,{pitchOnly:true})',context)
  assert.ok(teamBoard.includes('>Chemistry</small>')&&teamBoard.includes('>'+report.profiles[0].chemistry+'%</b>')&&!teamBoard.includes('>Wildcard</small>'))
  const rendered=nodes['#entry'].innerHTML
  assert.equal((rendered.match(/class="simFixture"/g)||[]).length,report.fixtures.length)
  assert.ok(rendered.includes('FULL TIME')&&rendered.includes('Match scorecard')&&rendered.includes('Player ratings')&&rendered.includes('Match events')&&rendered.includes('Weighted positional battles'))
  assert.ok(!rendered.includes('hdMatchFrame')&&!rendered.includes('hdMatchShell'))
  if(n>2)assert.ok(rendered.includes('class="lobbyPanel simTable" tabindex="0" aria-label="League table"'))
  // Browser layout and axe checks are run on CI with an installed Chromium.
  if(browser)for(const [width,height] of [[1440,900],[390,844]]){
   const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'})
   const errors=[];page.on('pageerror',e=>errors.push(e.message))
   await page.goto(pathToFileURL(resolve('dist/party/public/index.html')).href)
   await page.evaluate(({snapshot})=>{role=snapshot.role;code=snapshot.code;state=snapshot.state;renderSimulation()},{snapshot:host})
   assert.equal(await page.locator('.simFixture').count(),report.fixtures.length)
   assert.equal(await page.locator('#hdMatchFrame, .hdMatchShell').count(),0)
   assert.ok(await page.locator('.simHero h1').isVisible())
   assert.ok(await page.locator('.matchBest').first().isVisible())
   await page.locator('.matchMoments summary').first().click()
   assert.equal(await page.locator('.matchMoments').first().getAttribute('open'),'')
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'horizontal page overflow')
   await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')})
   const axe=await page.evaluate(()=>window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}))
   assert.deepEqual(axe.violations.map(v=>[v.id,v.nodes.map(n=>n.target)]),[])
   assert.deepEqual(errors,[])
   await page.close()
  }
  move(0,'reset')
  assert.ok(!room.g.simulation);assert.equal(room.g.settings.wildcard,false)
  console.log('PASS',format,n+' managers','server authority, persistence, rematch, rendered scorecards'+(browser?', desktop/mobile and axe':' (browser checks skipped)'))
 }
}finally{await browser?.close()}
