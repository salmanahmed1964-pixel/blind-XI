import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {createRequire} from 'node:module'
import {mkdir,writeFile,mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {chromium} from 'playwright'

const require=createRequire(import.meta.url)
const port=4178
const base='http://127.0.0.1:'+port
const stateDir=await mkdtemp(join(tmpdir(),'blindxi-qa-'))
const results=[]
const server=spawn(process.execPath,['node_modules/wrangler/bin/wrangler.js','dev','--local','--ip','127.0.0.1','--port',String(port),'--persist-to',stateDir],{
 env:{...process.env,CLOUDFLARE_SEND_METRICS:'false',WRANGLER_LOG:'error'},stdio:['ignore','pipe','pipe']
})
let serverLog=''
for(const stream of [server.stdout,server.stderr])stream.on('data',chunk=>{serverLog=(serverLog+chunk).slice(-12000)})
let browser
try{
 let ready=false
 for(let i=0;i<120;i++){
  if(server.exitCode!==null)break
  try{const response=await fetch(base,{signal:AbortSignal.timeout(1500)});if(response.ok){ready=true;break}}catch{}
  await delay(500)
 }
 assert.ok(ready,'Local PartyServer failed to start:\n'+serverLog)
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']})
 const tags=['wcag2a','wcag2aa','wcag21a','wcag21aa']
 async function audit(page,name){
  await page.evaluate(()=>document.fonts.ready)
  await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')})
  const result=await page.evaluate(async tags=>window.axe.run(document,{runOnly:{type:'tag',values:tags}}),tags)
  results.push({name,passes:result.passes.length,violations:result.violations,incomplete:result.incomplete})
  console.log(name+': '+result.violations.length+' violations, '+result.passes.length+' rules passed')
  for(const v of result.violations)console.log('  '+v.impact+' '+v.id+': '+v.nodes.map(n=>n.target.join(' ')).join(', '))
 }
 async function home(page){
  await page.goto(base,{waitUntil:'domcontentloaded'})
  await page.locator('#hostChoice').waitFor()
 }
 async function hostSetup(page){
  await home(page)
  await page.locator('#hostChoice').click()
  await page.locator('#auctionMode').click()
  await page.locator('#createRoom').waitFor()
 }
 for(const [device,viewport] of [['desktop',{width:1440,height:900}],['mobile',{width:390,height:844}]]){
  const context=await browser.newContext({viewport,isMobile:device==='mobile',hasTouch:device==='mobile',reducedMotion:'reduce'})
  try{
   const page=await context.newPage()
   let phaserRequests=0
   page.on('request',request=>{if(new URL(request.url()).pathname==='/phaser.min.js')phaserRequests++})
   await home(page)
   await audit(page,device+' / home')
   await page.waitForFunction(()=>Number.isFinite(window.blindXIPerformance?.snapshot()?.FCP?.value))
   const vitals=await page.evaluate(()=>window.blindXIPerformance.snapshot())
   assert.ok(vitals.FCP&&Number.isFinite(vitals.FCP.value),'FCP must be measured')
   assert.equal(phaserRequests,0,'Phaser must not load before warm-up interaction')
   if(device==='desktop'){
    await page.locator('#trainingStart').click()
    await page.locator('#trainingLoading').waitFor({state:'hidden',timeout:30000})
    assert.equal(phaserRequests,1,'Starting warm-up must load Phaser on demand')
    await page.locator('[data-training-target="0"]').click()
    await page.waitForFunction(()=>document.getElementById('trainingCounter').textContent.startsWith('1 / 5'),{},{timeout:15000})
    await audit(page,device+' / penalty warm-up')
   }
   await page.locator('#joinChoice').click()
   await audit(page,device+' / join')
   await page.locator('#backHome').click()
   await page.locator('#hostChoice').click()
   await page.locator('#journeyMode').click()
   await page.locator('#createQuiz').waitFor()
   await audit(page,device+' / career setup')
   await hostSetup(page)
   await audit(page,device+' / auction setup')
   await page.locator('#openAdvanced').click()
   await page.locator('#advancedRules[open]').waitFor()
   await audit(page,device+' / advanced settings')
   await page.locator('#doneAdvanced').click()
   await home(page)
   await page.locator('#soloChoice').click()
   await page.locator('#higherMode').click()
   await page.locator('.quizWrap').waitFor()
   await audit(page,device+' / higher or lower')
   await home(page)
   await page.locator('#soloChoice').click()
   await page.locator('#journeyMode').click()
   await page.locator('#journeyAnswer').waitFor()
   await audit(page,device+' / career journey')
   await hostSetup(page)
   if(device==='mobile')await page.locator('input[name="draftFormat"][value="quick"]').check()
   await page.locator('#createSubmit').click()
   await page.locator('.lobbyCode strong').waitFor()
   await audit(page,device+' / '+(device==='mobile'?'5v5':'11v11')+' lobby')
   const code=await page.locator('.lobbyCode strong').innerText()
   const guestContext=await browser.newContext({viewport,reducedMotion:'reduce'})
   try{
    const guest=await guestContext.newPage()
    await home(guest)
    await guest.locator('#joinChoice').click()
    await guest.locator('#roomInput').fill(code)
    await guest.locator('#joinSubmit').click()
    await guest.locator('#readyToggle').waitFor()
    await guest.locator('#readyToggle').click()
    await page.locator('#readyToggle').click()
    await page.locator('#startRound').click()
    await page.locator('#auction').waitFor({state:'visible'})
    await audit(page,device+' / '+(device==='mobile'?'5v5':'11v11')+' auction')
   }finally{await guestContext.close()}
  }finally{await context.close()}
 }
}finally{
 if(browser)await browser.close()
 server.kill('SIGTERM')
 await Promise.race([new Promise(resolve=>server.once('exit',resolve)),delay(3000)])
 await rm(stateDir,{recursive:true,force:true}).catch(()=>{})
 await mkdir('quality-reports',{recursive:true})
 await writeFile('quality-reports/axe.json',JSON.stringify(results,null,2))
}
const important=results.flatMap(r=>r.violations.filter(v=>v.impact==='serious'||v.impact==='critical').map(v=>r.name+': '+v.id))
assert.equal(important.length,0,'Serious or critical accessibility issues:\n'+important.join('\n'))
console.log('Accessibility checks passed. Review quality-reports/axe.json for remaining findings and manual checks.')
