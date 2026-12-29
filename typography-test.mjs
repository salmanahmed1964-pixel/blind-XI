import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import vm from 'node:vm'

const page=read('dist/pages/index.html','utf8')
const standalone=read('dist/BlindXI.html','utf8')
const worker=read('dist/server/index.js','utf8')
for(const name of ['inter-regular','inter-bold','barlow-condensed-bold']){
 const font=read('public/fonts/'+name+'.woff2')
 assert.equal(font.subarray(0,4).toString(),'wOF2')
 assert.deepEqual(read('dist/pages/fonts/'+name+'.woff2'),font)
 assert.ok(page.includes('url(fonts/'+name+'.woff2)'))
 for(const html of [standalone,worker])assert.ok(html.includes('data:font/woff2;base64,'+font.toString('base64')))
}
for(const name of ['inter','barlow'])assert.deepEqual(read('dist/pages/fonts/'+name+'-OFL.txt'),read('public/fonts/'+name+'-OFL.txt'))
for(const html of [page,standalone,worker])assert.doesNotMatch(html,/FONT_INTER_REGULAR|FONT_INTER_BOLD|FONT_BARLOW_BOLD/)
const style=read('style.css','utf8')
assert.match(style,/\.brand\{[^}]*var\(--brand-font\)/)
assert.match(style,/\.hintThresholds\{[^}]*font-size:\.84rem/)
assert.match(style,/\.advancedBody \.ruleToggle small,\.advancedBody \.ruleSelect small\{[^}]*font-size:\.84rem/)
const nodes={}, storage=new Map()
const doc={querySelector(s){return nodes[s]??={innerHTML:'',textContent:'',style:{},classList:{add(){},remove(){},toggle(){}},querySelector(){},querySelectorAll(){return[]},showModal(){this.open=true},close(){this.open=false}}},querySelectorAll(){return[]},addEventListener(){}}
const ctx={document:doc,window:{},location:{protocol:'file:'},URLSearchParams,crypto,console,localStorage:{getItem(k){return storage.get(k)},setItem(k,v){storage.set(k,v)},removeItem(k){storage.delete(k)}},setTimeout(){},clearTimeout(){},setInterval(){},clearInterval(){}}
vm.createContext(ctx)
const run=s=>vm.runInContext(s,ctx)
run(standalone.split('<script>')[1].split('</script>')[0])
run('hostScreen(2,100)')
assert.match(nodes['#entry'].innerHTML,/<div class="hintRuleGroup">[\s\S]*?id="rule-scaledHints"[\s\S]*?id="hint2Price"[\s\S]*?id="hint3Price"[\s\S]*?<\/div><\/div><\/div>/)
function prices(a,b){assert.equal(nodes['#hint2Price'].textContent,a);assert.equal(nodes['#hint3Price'].textContent,b)}
prices('€5M','€10M')
nodes['#rule-scaledHints'].checked=true
nodes['#rule-scaledHints'].onchange({target:nodes['#rule-scaledHints']})
nodes['#setupBudget'].value='999'
nodes['#setupBudget'].oninput()
prices('€50M','€100M')
nodes['#setupBudget'].value='30'
nodes['#setupBudget'].oninput()
prices('€2M','€3M')
nodes['#setupBudget'].value=''
nodes['#setupBudget'].oninput()
prices('€5M','€10M')
// A stale input cannot change the currently available auction mode.
assert.doesNotMatch(nodes['#entry'].innerHTML,/name="auctionMode"/)
nodes['input[name="auctionMode"]:checked']={value:'reverse'}
nodes['#setupBudget'].value='999'
nodes['#createRoom'].onchange()
prices('€50M','€100M')
nodes['#rule-scaledHints'].checked=false
nodes['#createRoom'].onchange()
prices('€50M','€100M')
assert.equal(nodes['#rule-scaledHints'].disabled,true)
console.log('Typography, bundled fonts, and live hint-threshold preview passed.')
