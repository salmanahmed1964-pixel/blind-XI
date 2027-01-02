import {pool,formationLayout,prepareAnimatedMatchSimulation} from './dist/engine.mjs'
import {matchViewSource} from './match-assets.mjs'
import {readFileSync as read,writeFileSync as write,mkdirSync as mkdir} from 'node:fs'
const formation='2-1-1',order=formationLayout(formation),used=new Set();
let log=Array.from({length:3},(_,seat)=>order.map(pos=>{let p=pool.find(p=>p[0]===pos&&!used.has(p[1]));used.add(p[1]);return {seat,pos,name:p[1],rating:90-seat,price:1}})).flat();
const m=prepareAnimatedMatchSimulation({formation,teams:['Host XI','Guest XI','Third XI'],log,order:log.map(x=>x.pos)},()=>.3456);
const frameScript=read('animated-match-view.js','utf8');
mkdir('qa/dist',{recursive:true});mkdir('qa/.openai',{recursive:true});
write('qa/.openai/hosting.json',JSON.stringify({static:{directory:'dist'}}));
const script=matchViewSource()+`const $=s=>document.querySelector(s),code='TEST',isHost=()=>true;let screen='results';function showEntry(html,name){document.querySelector('#entry').innerHTML=html;screen=name;}\n`+frameScript+'\nrenderHDMatch('+JSON.stringify(m)+');';
write('qa/dist/index.html','<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Blind XI integration QA</title><style>body{margin:0;background:#0c1511;color:white;font-family:system-ui}#entry{max-width:1460px;margin:auto}.hdMatchActions{display:flex;gap:10px;justify-content:space-between;padding:10px}button{padding:10px 15px}</style></head><body><main id="entry"></main><script>'+script+'</script></body></html>');
