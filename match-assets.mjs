import {readFileSync as read} from 'node:fs';
export function matchViewSource(){
 const engine=read('match-engine.bundle.js','utf8'),template=read('match-view.html','utf8');
 if(engine.toLowerCase().includes('</script'))throw Error('Unexpected match-engine script terminator');
 const document=template.replace('/*MATCH_ENGINE*/',()=>engine);
 // Embed as a JS string safely inside the parent script; no literal HTML closing tags.
 return 'const matchViewDocument='+JSON.stringify(document).replaceAll('<','\\u003c')+';\n';
}
