// Local-only, document-lifetime diagnostics. Never collect identity, send metrics,
// read game state or store telemetry. A missing value means not measured yet.
import {onCLS,onINP,onLCP,onFCP,onTTFB} from 'web-vitals'

if(typeof window!=='undefined' && typeof document!=='undefined' &&
   typeof PerformanceObserver!=='undefined' && typeof window.performance?.getEntriesByType==='function'){
 const latest=new Map()
 const order=['LCP','INP','CLS','FCP','TTFB']
 const snapshot=()=>Object.fromEntries(order.map(name=>[name,latest.has(name)?{...latest.get(name)}:null]))
 const report=()=>{
  const values=snapshot()
  console.table(Object.entries(values).map(([metric,data])=>({metric,value:data?.value??'Not measured',unit:metric==='CLS'?'score':'ms',rating:data?.rating??'Pending'})))
  return values
 }
 const verbose=new URLSearchParams(window.location.search).get('diagnostics')==='1'
 const record=({name,value,rating})=>{
  latest.set(name,{value:Math.round(value*(name==='CLS'?10000:10))/(name==='CLS'?10000:10),rating})
  if(verbose)console.info('[Blind XI Web Vitals]',name,latest.get(name))
 }
 Object.defineProperty(window,'blindXIPerformance',{value:Object.freeze({snapshot,report}),configurable:true})
 for(const observe of [onCLS,onINP,onLCP,onFCP,onTTFB]){
  // Unsupported metrics or browser-specific observer errors must not affect play.
  try{observe(record,{reportAllChanges:true})}catch{}
 }
}
