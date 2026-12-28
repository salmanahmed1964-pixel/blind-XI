import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import vm from 'node:vm'
const source=read('warmup-phaser.js','utf8'),lobby=read('lobby.js','utf8'),warm=read('warmup.js','utf8')
const context=vm.createContext({})
vm.runInContext(source+'\nglobalThis.test={trainingMarkup,trainingTargets,trainingCrossbarPlan,trainingPowerAt,trainingShotPoint,trainingPenaltyPlan,lobbyDuelPlan,lobbyDuelTargets}',context)
const {trainingMarkup,trainingTargets,trainingCrossbarPlan,trainingPowerAt,trainingShotPoint,trainingPenaltyPlan,lobbyDuelPlan,lobbyDuelTargets}=context.test
const html=trainingMarkup(),targets=[...html.matchAll(/<button[^>]+data-training-target="\d"[^>]*>(.*?)<\/button>/gs)]
assert.equal(targets.length,5)
for(const target of targets){assert.equal(target[1],'<i></i>');assert.match(target[0],/aria-label="Shoot /)}
assert.match(html,/--sweet-start:44%;--sweet-width:20%/)
for(const value of [.44,.50,.54,.60,.64])assert.equal(trainingCrossbarPlan(value).hit,true)
for(const value of [0,.43,.65,1])assert.equal(trainingCrossbarPlan(value).hit,false)
assert.equal(trainingPowerAt(0),0);assert.equal(trainingPowerAt(1000),1);assert.equal(trainingPowerAt(2000),0)
assert.equal(trainingShotPoint(trainingCrossbarPlan(.54),1).y,121)
assert.equal(trainingShotPoint(trainingCrossbarPlan(.54),0).y,426)
assert.equal(trainingPenaltyPlan(0,400,()=>.99).hit,true)
assert.ok(lobby.indexOf('lobbyShootout()}')<lobby.indexOf('class="lobbyStats"'))
assert.ok(lobby.indexOf('lobbyShootout()}')<lobby.indexOf('class="lobbyGrid"'))
assert.equal((lobby.match(/\$\{lobbyShootout\(\)\}/g)||[]).length,1)
assert.match(read('controls.js','utf8'),/document\.querySelector\('#trainingReset'\)\?\.click\(\)/);assert.match(warm,/lobbyWarmup/);assert.match(warm,/Waiting for another manager/)
for(let shot=0;shot<3;shot++)for(let dive=0;dive<3;dive++){
 const goal=shot!==dive,plan=lobbyDuelPlan({shot,dive,goal})
 assert.equal(plan.kind,goal?'goal':'save')
 assert.equal(plan.x,lobbyDuelTargets[shot].x)
 assert.equal(plan.guessed,dive-1)
 assert.equal(plan.hit,goal)
 assert.equal(trainingShotPoint(plan,1).x,plan.x)
}
assert.match(warm,/createTrainingGame\(Phaser,mount.parent/)
assert.match(warm,/scene.fire\(lobbyDuelPlan\(shot\)\)/)
console.log('PASS: unnumbered accessible penalty targets, 20% crossbar target and slower marker, ballistic endpoints, prominent lobby shootout')
