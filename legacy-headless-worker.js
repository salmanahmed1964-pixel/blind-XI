// Only used for rooms created before the results-only engine. Do not reroll
// historical matches or replace the historical engine's score with v4.
self.onmessage=({data:m})=>{
 try{
  const table=m.profiles.map(p=>({seat:p.seat,played:0,w:0,d:0,l:0,gf:0,ga:0,pts:0})),toTeam=(p,id)=>({id,name:p.name,short:'M'+(id+1),formation:p.formation,atk:p.attack,mid:p.midfield,def:p.defense,keeper:p.keeper,fit:p.positionFit,chem:p.chemistry,roster:p.roster})
  const fixtures=m.fixtures.map(f=>{
   const match=BlindXIEngine.runMatch(toTeam(m.profiles[f.a],f.a),toTeam(m.profiles[f.b],f.b),f.seed,m.format)
   const [x,y]=match.score,[sa,sb]=match.stats,total=sa.touches+sb.touches,poss=total?Math.round(sa.touches/total*100):50
   const stats=match.stats.map((s,i)=>({goals:match.score[i],shots:s.shots,onTarget:s.target,xg:Number(s.xg.toFixed(2)),saves:s.saves,possession:i===0?poss:100-poss,passes:s.passes,completed:s.completed,passAccuracy:s.passes?Math.round(s.completed/s.passes*100):0,scorers:match.events.filter(e=>e.rawType==='goal'&&e.side===i).map(e=>e.player)}))
   const events=match.events.filter(e=>['goal','yellow_card','red_card'].includes(e.rawType)).map(e=>({type:e.rawType==='yellow_card'?'yellow':e.rawType==='red_card'?'red':'goal',minute:Math.max(1,Math.ceil(e.minute)),side:e.side,player:e.player,score:e.score}))
   for(const [i,gf,ga] of [[f.a,x,y],[f.b,y,x]]){const t=table[i];t.played++;t.gf+=gf;t.ga+=ga;if(gf>ga){t.w++;t.pts+=3}else if(gf===ga){t.d++;t.pts++}else t.l++}
   return {...f,x,y,xa:stats[0].xg,xb:stats[1].xg,stats,events,reasons:['Result reconstructed from the original match engine and stored fixture seed.','Shots on target: '+stats[0].onTarget+'–'+stats[1].onTarget+'.']}
  })
  table.sort((a,b)=>b.pts-a.pts||(b.gf-b.ga)-(a.gf-a.ga)||b.gf-a.gf)
  const top=table[0],winners=table.filter(t=>t.pts===top.pts&&t.gf-t.ga===top.gf-top.ga&&t.gf===top.gf).map(t=>t.seat)
  self.postMessage({result:{...m,fixtures,table,winners,legacyResolved:true}})
 }catch(error){self.postMessage({error:String(error?.message||error)})}
}
