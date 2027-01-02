// Archived HD 2D viewer. Used only by qa.mjs, not production clients.
function renderHDMatch(m){
 const key=JSON.stringify([code,m.engine,m.fixtures.map(f=>[f.a,f.b,f.seed])]);
 const current=$('#hdMatchFrame');
 if(screen==='simulation'&&current?.dataset?.matchKey===key&&current.isConnected)return;
 showEntry('<div class="hdMatchShell"><iframe id="hdMatchFrame" title="Blind XI match centre" sandbox="allow-scripts" referrerpolicy="no-referrer" style="width:100%;height:1080px;border:0;display:block" scrolling="no"></iframe><div class="hdMatchActions"><button class="backAction" data-act="viewResults">← View auction results</button>'+(isHost()?'<button class="yellow flowSubmit" data-act="rematch">Rematch · same room →</button>':'<p class="wait">Waiting for the host to restart.</p>')+'</div></div>','simulation');
 const frame=$('#hdMatchFrame');
 if(!frame?.dataset)return;
 frame.dataset.matchKey=key;
 frame.onload=()=>frame.contentWindow?.postMessage({type:'blindxi-match-init',simulation:m},'*');
 frame.srcdoc=matchViewDocument;
}
if(typeof window!=='undefined')window.addEventListener?.('message',event=>{
 const frame=$('#hdMatchFrame');
 if(screen!=='simulation'||!frame?.contentWindow||event.source!==frame.contentWindow||event.data?.type!=='blindxi-match-height')return;
 const h=Number(event.data.height);
 if(Number.isFinite(h)&&h>0)frame.style.height=Math.max(500,Math.min(12000,Math.ceil(h)))+'px';
});
