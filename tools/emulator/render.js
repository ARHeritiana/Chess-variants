// Temporary: puts the installed app into a few states over the WebView's debugging port, takes a picture of each and
// lists what does not fit the screen. Pictures go to the run's log, never into the repository.
const {execSync}=require('child_process'),fs=require('fs');
const sh=(c,o)=>execSync(c,o||{encoding:'utf8'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
fs.mkdirSync('out',{recursive:true});
let ws,id=0;const wait=new Map();
async function attach(){
 let pid='';for(let i=0;i<60&&!pid;i++){try{pid=sh('adb shell pidof app.chessonsurfaces').trim()}catch(e){}await sleep(1000)}
 if(!pid)throw new Error('the app is not running');
 await sleep(4000);
 sh(`adb forward tcp:9222 localabstract:webview_devtools_remote_${pid}`);
 let page;for(let i=0;i<30&&!page;i++){try{page=(await(await fetch('http://127.0.0.1:9222/json')).json()).find(p=>p.type==='page')}catch(e){}await sleep(1000)}
 ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});
 ws.onclose=()=>{console.log('!! the debugger connection closed');for(const f of wait.values())f(null);wait.clear()};
 ws.onmessage=m=>{const d=JSON.parse(m.data);if(wait.has(d.id)){wait.get(d.id)(d);wait.delete(d.id)}};
}
const send=(method,params)=>new Promise(res=>{wait.set(++id,res);ws.send(JSON.stringify({id,method,params}))});
const ev=async x=>{const r=await send('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});
 if(!r){await attach();throw new Error('the page went away')}
 if(r.result.exceptionDetails)throw new Error(r.result.exceptionDetails.exception&&r.result.exceptionDetails.exception.description||JSON.stringify(r.result.exceptionDetails));return r.result.result.value};
const AUDIT=`(()=>{const W=document.documentElement.clientWidth,out=[];
 const tag=e=>e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(typeof e.className==='string'&&e.className.trim()?'.'+e.className.trim().split(/\\s+/).join('.'):'')+' "'+(e.textContent||'').trim().replace(/\\s+/g,' ').slice(0,40)+'"';
 for(const e of document.querySelectorAll('body *')){
  const r=e.getBoundingClientRect(),s=getComputedStyle(e);
  if(!r.width||!r.height||s.visibility==='hidden'||e.closest('[hidden],canvas,svg,#ml'))continue;
  if(r.top>innerHeight*3||(e.checkVisibility&&!e.checkVisibility()))continue;
  if(r.right>W+1||r.left<-1)out.push('off screen: '+tag(e)+' '+Math.round(r.left)+'..'+Math.round(r.right)+' of '+W);
  const p=e.parentElement;
  if(p&&p!==document.body&&s.position!=='absolute'&&s.position!=='fixed'){const q=p.getBoundingClientRect(),ps=getComputedStyle(p);
   if(ps.overflowX==='visible'&&(r.right>q.right+1||r.left<q.left-1))out.push('spills: '+tag(e)+' out of '+tag(p))}
  if((s.textOverflow==='ellipsis')&&e.scrollWidth>e.clientWidth+1)out.push('cut: '+tag(e)+' '+e.clientWidth+' of '+e.scrollWidth);
  if(e.tagName==='BUTTON'){const tops=[];const w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);let n;
   while((n=w.nextNode())){if(!n.textContent.trim())continue;const g=document.createRange();g.selectNodeContents(n);for(const q of g.getClientRects())if(!tops.some(t=>Math.abs(t-q.top)<6))tops.push(q.top)}
   if(tops.length>=3)out.push('three lines: '+tag(e))}
 }
 return W+'px wide\\n  '+[...new Set(out)].join('\\n  ')})()`;
async function shot(name){
 await sleep(1200);
 sh(`adb exec-out screencap -p > out/${name}.png`,{shell:'/bin/bash'});
 console.log('== '+name+': '+await ev(AUDIT));
 const b=sh(`convert out/${name}.png -resize 393x -quality 72 jpg:- | base64 -w0`,{encoding:'utf8',maxBuffer:1<<26});
 for(let i=0,n=0;i<b.length;i+=8000,n++)console.log('@@'+name+' '+n+' '+b.slice(i,i+8000));
}
async function fresh(theme,lang){
 await ev(`localStorage.setItem('cos_look3','1');localStorage.setItem('cos_theme','${theme}');localStorage.setItem('cos_lang','${lang}');localStorage.setItem('cos_rvq','0');localStorage.setItem('cos_rvadv','1');localStorage.removeItem('cos_save');localStorage.setItem('cos_updauto','0');1`);
 await ev(`setTimeout(()=>location.reload(),50);1`);await sleep(5000);
}
const step=async(name,code,ms)=>{try{if(code){const r=await ev(code);if(r&&r!==1)console.log('state '+name+': '+r)}await sleep(ms||500);await shot(name)}catch(e){console.log('!! '+name+': '+e.message.split('\n')[0])}};
const until=async(x,ms)=>{const t=Date.now();while(Date.now()-t<ms){if(await ev(x))return true;await sleep(1500)}console.log('!! timed out: '+x);return false};
/* a long game with mistakes in it: each side takes what it can, else makes a seeded choice; stops in the endgame */
const game=`(()=>{sM='flat';sO=BotBrain.id('all',1500);sS='w';sT=0;startNew();vsAI=false;newGame();
 const open='e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3 d7d6 b1d2 a7a6'.split(' ');
 let seed=7;const rnd=n=>(seed=(seed*1103515245+12345)&0x7fffffff)%n;
 const V={p:1,n:3,b:3,r:5,q:9,k:0};
 const play=m=>doMove(m);
 for(const q of open){const f=q.charCodeAt(0)-97,r=8-q[1],g=q.charCodeAt(2)-97,h=8-q[3];play(legal(s).find(m=>m.fx===f&&m.fy===r&&m.tx===g&&m.ty===h))}
 for(let i=0;i<60&&!over;i++){
  const L=legal(s),gain=m=>{const q=captured(s,m),p=s.b[m.fy*8+m.fx];if(!q)return 0;const X=apply(s,m),back=legal(X).some(x=>x.tx===m.tx&&x.ty===m.ty);return V[q.toLowerCase()]-(back?V[p.toLowerCase()]:0)+.5};
  const safe=m=>{const X=apply(s,m),p=V[s.b[m.fy*8+m.fx].toLowerCase()];return !legal(X).some(x=>x.tx===m.tx&&x.ty===m.ty)||p<=1};
  const good=L.filter(m=>gain(m)>0).sort((a,b)=>gain(b)-gain(a));
  let pick=good.length&&rnd(5)?good[0]:null;
  if(!pick){const c=L.filter(safe);pick=(c.length?c:L)[rnd((c.length||L.length))]}
  if(i%13===12){const c=L.filter(m=>!safe(m)&&s.b[m.fy*8+m.fx].toLowerCase()!=='k');if(c.length)pick=c[rnd(c.length)]}
  play(pick);
 }
 vsAI=true;renderList();draw();return 'moves '+sans.length+' over '+over;})()`;
const mid=`sM='flat';sO=BotBrain.id('all',1500);sS='w';sT=1;startNew();vsAI=false;newGame();
 for(const q of'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 b2b4 c5b4 c2c3 b4a5 d2d4 e5d4'.split(' ')){
  const f=q.charCodeAt(0)-97,r=8-q[1],g=q.charCodeAt(2)-97,h=8-q[3];doMove(legal(s).find(m=>m.fx===f&&m.fy===r&&m.tx===g&&m.ty===h))}
 vsAI=true;renderList();sel=[5,5];draw();1`;
const review=async(tag)=>{
 await ev(`if(sans.length%2)undo();openReview();1`);
 if(!await until('RV.on&&!!RV.data',240000))return;
 await step('sum-'+tag,`rvStage('sum');document.getElementById('rv').scrollTop=0;window.scrollTo(0,0);1`,3000);
 await step('phases-'+tag,`document.getElementById('rvPh').scrollIntoView({block:'start'});JSON.stringify(Phases.divide(RV.POS))`,1000);
 await step('walk-'+tag,`window.scrollTo(0,0);document.getElementById('rv').scrollTop=0;document.getElementById('rvGo').click();viewTo(Math.min(25,RV.POS.length-1));1`,5000);
 await ev(`closeReview();1`);
};
const games=`(async()=>{const g=(w,b,m)=>'[Event "x"]\\n[White "'+w+'"]\\n[Black "'+b+'"]\\n\\n'+m+' 1-0\\n\\n';
 await GDB.add(GDB.fromPGN(g('Rakoto','dina_m','1. e4 e5')+g('dina_m','Rakoto','1. d4 d5')+g('hery','Rakoto','1. c4 c5')+g('dina_m','hery','1. Nf3 d5'),{src:'pgn'}).recs);
 Players.follow(['dina_m','hery','Rakoto']);MG.show('players');return 'ok'})()`;
const tabTo=t=>`closeMenu&&document.getElementById('menu').classList.contains('open')&&closeMenu();NAV.show('${t}');document.getElementById('page').scrollTop=0;1`;
const hold=sel=>`(()=>{const e=document.querySelector('${sel}');if(!e)return 'no '+'${sel}';e.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));return 'ok'})()`;
const night=async v=>{sh('adb shell cmd uimode night '+v);await sleep(4000);await attach()};
const playTab=`sO='h';sM='flat';sT=1;sMin=10;sInc=0;NAV.show('new');stg();document.getElementById('page').scrollTop=0;1`;

const ITEMS=`(()=>JSON.stringify([...document.querySelectorAll('summary,select,#bsw')].filter(e=>e.checkVisibility()).map(e=>{
 const r=e.getBoundingClientRect(),g=document.createRange();let t=null;
 if(e.tagName!=='SELECT'){const w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);let n;while((n=w.nextNode())){if(!n.textContent.trim())continue;g.selectNodeContents(n);const q=g.getBoundingClientRect();if(!t)t={l:q.left,t:q.top,b:q.bottom};else{t.l=Math.min(t.l,q.left);t.t=Math.min(t.t,q.top);t.b=Math.max(t.b,q.bottom)}}}
 const name=(e.id?'#'+e.id+' ':'')+e.tagName.toLowerCase()+' '+(e.tagName==='SELECT'?e.options[e.selectedIndex].text:e.textContent.trim()).replace(/\\s+/g,' ').slice(0,34);
 const marker=e.tagName==='SUMMARY'?getComputedStyle(e,'::after').display!=='none'&&getComputedStyle(e,'::after').content!=='none':true;
 /* only what is really in view: not under a sheet, the side menu or the tabs */
 const top=[[r.left+4,r.top+3],[r.right-12,r.top+r.height/2],[r.right-12,r.bottom-3]].every(p=>{const x=document.elementFromPoint(p[0],p[1]);return x&&(x===e||e.contains(x)||x.contains(e))});
 return{name,marker,top,x:r.left,y:r.top,w:r.width,h:r.height,tl:t&&t.l,cy:t?(t.t+t.b)/2:r.top+r.height/2}}).filter(i=>i.marker&&i.top&&i.w>0)))()`;
const HIDE=`(()=>{const s=document.createElement('style');s.id='noarrows';s.textContent='summary::after{visibility:hidden!important;transition:none!important}html[data-theme] body select:not([multiple]),html[data-theme] body #mg select:not([multiple]){background-image:none!important}#bsw i{visibility:hidden!important}';document.head.appendChild(s)})();1`;
const grab=async f=>{const s=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(f,Buffer.from(s.result.data,'base64'))};
/* the arrow's pixels are the ones that change when the arrows are hidden */
async function measure(tag){
 try{await sleep(900);
 const items=JSON.parse(await ev(ITEMS));if(!items.length){console.log('MEASURE '+tag+': nothing');return}
 await grab('out/a.png');await ev(HIDE);await sleep(700);await grab('out/b.png');await ev(`document.getElementById('noarrows').remove();1`);
 const dpr=+sh('identify -format %w out/a.png')/await ev('innerWidth');
 sh(`convert out/a.png out/b.png -compose difference -composite -threshold 8% -depth 8 out/d.png`);
 for(const i of items){
  const bx=Math.round((i.x+i.w-48)*dpr),bw=Math.round(60*dpr),by=Math.round((i.y+2)*dpr),bh=Math.round((i.h-4)*dpr);
  const out=execSync(`convert out/d.png -crop ${bw}x${bh}+${bx}+${by} +repage txt:-`,{encoding:'utf8',maxBuffer:1<<26});
  const xs=[],ys=[];for(const l of out.split('\n')){const m=l.match(/^(\d+),(\d+): .*(#FFFFFF|white)/i);if(m){xs.push(+m[1]);ys.push(+m[2])}}
  if(!xs.length){console.log('MEASURE '+tag+' | '+i.name+' | no arrow found');continue}
  const dy=(by+(Math.min(...ys)+Math.max(...ys)+1)/2)/dpr-i.cy,right=(i.x+i.w)-(bx+Math.max(...xs)+1)/dpr,wide=(Math.max(...xs)-Math.min(...xs)+1)/dpr,left=i.tl==null?null:i.tl-i.x;
  console.log('MEASURE '+tag+' | '+i.name+' | off centre '+dy.toFixed(1)+' | from right '+right.toFixed(1)+' | arrow wide '+wide.toFixed(1)+(left==null?'':' | words from left '+left.toFixed(1))+(Math.abs(dy)>1.5?'  <-- LOW/HIGH':''))}
 }catch(e){console.log('!! measure '+tag+': '+e.message.split('\n')[0])}}
const many=`(async()=>{const g=(w,b,m,d)=>'[Event "x"]\\n[White "'+w+'"]\\n[Black "'+b+'"]\\n[Date "'+d+'"]\\n\\n'+m+' 1-0\\n\\n';
 await GDB.add(GDB.fromPGN(g('Rakoto','dina_m','1. e4 e5','2026.12.01')+g('dina_m','Rakoto','1. d4 d5','2026.11.02')+g('hery','Rakoto','1. c4 c5','2026.10.03')+g('dina_m','hery','1. Nf3 d5','2026.09.04'),{src:'pgn'}).recs);
 Players.follow(['dina_m','hery']);MG.show('list');return 'ok'})()`;
const openAll=`document.querySelectorAll('#mg details').forEach(d=>d.open=true);document.getElementById('mg').scrollTop=0;1`;
const mgTab=t=>`document.querySelector('#mg [data-t="${t}"]').click();1`;
(async()=>{
 await attach();await night('no');
 for(const[t,p]of[['club','c'],['walnut','w'],['scoresheet','s']]){
  await fresh(t,'en');
  await ev(many);await sleep(1500);
  await ev(openAll);await step(p+'-mg-games',`1`,600);await measure(p+' games');
  if(p==='c'){await ev(`(()=>{const s=document.createElement('style');s.id='old';s.textContent='#mg .mgfold>summary::after{width:8px!important;height:8px!important;margin:0 2px 2px 0!important;background:none!important;-webkit-mask:none!important;mask:none!important;border-right:2px solid #888!important;border-bottom:2px solid #888!important;transform:rotate(-135deg)!important}';document.head.appendChild(s)})();1`);await measure('c games WITH THE OLD ARROW');await ev(`document.getElementById('old').remove();1`)}
  await ev(mgTab('players'));await sleep(800);await ev(openAll);await step(p+'-mg-players',`1`,600);await measure(p+' players');
  await ev(mgTab('stats'));await sleep(800);await ev(openAll);await sleep(400);await measure(p+' stats');
  await ev(mgTab('imp'));await sleep(800);await measure(p+' import');
  await ev(`MG.hide();1`);await ev(`histWrite(Array.from({length:8},(_, i)=>({id:Date.now()-i*36e5,res:'1-0',you:'w',opp:'Soa 2000',n:40,mode:'flat',pgn:'1. e4 e5 *',g:{o:'h'}})));histRender();1`);await ev(tabTo('lib'));await ev(`document.querySelector('#hl details.hold').scrollIntoView({block:'center'});1`);await sleep(600);await measure(p+' games tab');
  await ev(tabTo('learn'));await sleep(600);await measure(p+' learn');await ev(`document.getElementById('page').scrollTop=9999;1`);await sleep(500);await step(p+'-learn-end',`1`,400);await measure(p+' learn end');
  await ev(`sO='s2000';vsAI=true;NAV.show('new');stg();document.getElementById('tcsF').scrollIntoView({block:'center'});1`);await measure(p+' play');
  await ev(tabTo('set'));await sleep(600);await measure(p+' settings');
  for(const k of['analysis','voice','moves']){await ev(`NAV.show('set');document.querySelector('[data-k=${k}]>summary').click();1`);await sleep(900);await measure(p+' settings '+k);await ev(`document.getElementById('pgBk').click();1`);await sleep(900)}
  await ev(`document.getElementById('bsw').click();1`);await sleep(800);await measure(p+' side menu');await ev(`document.getElementById('vdX').click();1`);await sleep(500);
 }
 console.log('DONE');process.exit(0);
})().catch(e=>{console.error('RENDER FAILED',e.message);process.exit(1)});
