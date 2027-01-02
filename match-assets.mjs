import {readFileSync as read} from 'node:fs';
export function matchViewSource(){
 const engine=read('match-engine.bundle.js','utf8'),template=read('match-view.html','utf8');
 if(engine.toLowerCase().includes('</script'))throw Error('Unexpected match-engine script terminator');
 const document=template.replace('/*MATCH_ENGINE*/',()=>engine);
 // Embed as a JS string safely inside the parent script; no literal HTML closing tags.
 return 'const matchViewDocument='+JSON.stringify(document).replaceAll('<','\\u003c')+';\n';
}

// Older already-created rooms have v3 fixture seeds rather than stored results.
// Only their compatibility worker needs the historical engine. The animated
// document is still available via matchViewSource() to the archived QA preview.
export function legacyMatchSource(){
 const source=read('match-engine.bundle.js','utf8')+'\n'+read('legacy-headless-worker.js','utf8')
 return 'const legacyMatchWorkerSource='+JSON.stringify(source).replaceAll('<','\\u003c')+';\n'
}
