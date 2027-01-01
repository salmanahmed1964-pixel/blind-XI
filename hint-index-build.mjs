// Compile the public-source clue database offline. Hosted clients never receive
// this index; the room authority does not call an AI or external data API.
export function buildHintIndex(data,party,game){
 const output=new Function(data+'\n'+party+'\n'+game+'\n'+`
  const ids=new Map(pool.map((p,i)=>[p[1],i]))
  return Object.fromEntries(pool.map(p=>[p[1],clueOptions(p).map(c=>{
   const support=clueEvidence(p,c)
   return [c,support?[...support].map(n=>ids.get(n)):null]
  })]))
 `)()
 for(const [name,entries] of Object.entries(output)){
  const texts=entries.map(e=>e[0][2].normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim())
  const key=name.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
  if(entries.length<8||texts.some(t=>!t||t.includes(key))||new Set(texts).size!==texts.length)throw Error('Invalid or insufficient clues for '+name)
 }
 return 'const hintIndex='+JSON.stringify(output)+';\n'
}
