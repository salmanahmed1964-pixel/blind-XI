// Correct-answer cues are short original sound effects; audio is unlocked only by
// a user gesture and never played for a spectator or a round already on screen.
let successAudioContext=null,successAudioBuffers={},successAudioReady=Promise.resolve(),successSoundRound=null
function resetQuizSoundRound(){successSoundRound=null}
function unlockSuccessAudio(){
 const Audio=window.AudioContext||window.webkitAudioContext
 if(!Audio)return
 try{
  if(!successAudioContext){
   successAudioContext=new Audio()
   for(const kind of ['quiz','journey']){
    const bytes=Uint8Array.from(atob(quizSoundAssets[kind]),c=>c.charCodeAt(0))
    successAudioBuffers[kind]=successAudioContext.decodeAudioData(bytes.buffer).catch(()=>null)
   }
  }
  if(successAudioContext.state==='suspended'||successAudioContext.state==='interrupted')successAudioReady=successAudioContext.resume().catch(()=>{})
 }catch{}
}
// Capture the gesture before a synchronous solo answer changes the UI.
for(const event of ['pointerdown','pointerup','keydown','click'])document.addEventListener(event,unlockSuccessAudio,{capture:true,passive:true})
async function playSuccessSound(kind,round){
 const ctx=successAudioContext
 if(!ctx||document.hidden)return
 try{
  const [,buffer]=await Promise.all([successAudioReady,successAudioBuffers[kind]])
  if(!buffer||ctx.state!=='running'||round!==successSoundRound||document.hidden||!['quiz','journey','results'].includes(screen))return
  const source=ctx.createBufferSource(),gain=ctx.createGain()
  source.buffer=buffer;gain.gain.value=.85;source.connect(gain);gain.connect(ctx.destination)
  source.onended=()=>{source.disconnect();gain.disconnect()}
  source.start()
 }catch{} // Sound must never interrupt play, even if the browser blocks audio.
}
function observeQuizSuccess(kind,q){
 if(!q)return
 const key=JSON.stringify([code??'solo',kind,q.id,q.round,mySeat()])
 if(q.phase==='guess'){
  if(successSoundRound?.key!==key)successSoundRound={key,heard:false}
  return
 }
 const round=successSoundRound
 if(!round||round.key!==key||round.heard)return
 round.heard=true
 if(isSpectator())return
 const me=mySeat(),correct=kind==='quiz'
  ?(q.correct==='higher'||q.correct==='lower')&&q.guesses?.[me]===q.correct
  :q.winner===me
 if(correct)playSuccessSound(kind,round)
}
