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

const SUMS=`(()=>{const out=[];const seen=x=>{const s=getComputedStyle(x);return (s.backgroundColor!=='rgba(0, 0, 0, 0)'&&!/^(HTML|BODY)$/.test(x.tagName)&&x.id!=='page'&&x.id!=='mg'&&x.id!=='menu'&&x.id!=='vd')||s.boxShadow!=='none'||parseFloat(s.borderLeftWidth)>0};
 for(const e of document.querySelectorAll('summary')){if(e.checkVisibility&&!e.checkVisibility())continue;const r=e.getBoundingClientRect();if(!r.width)continue;
  let box=e;while(box&&box!==document.body&&!seen(box))box=box.parentElement;if(!box||box===document.body)continue;
  const s=getComputedStyle(e),q=box.getBoundingClientRect(),g=document.createRange();g.selectNodeContents(e);
  const l=Math.round(r.left+parseFloat(s.paddingLeft)-q.left),rr=Math.round(q.right-(r.right-parseFloat(s.paddingRight)));
  if(getComputedStyle(e,'::after').display!=='none'&&(l<6||rr<6))out.push('TIGHT '+e.textContent.trim().slice(0,30)+' left '+l+' right '+rr+' in '+(box.id||box.className))}
 return out.length?out.join(' | '):'folds ok'})()`;
const sums=async n=>console.log('folds '+n+': '+await ev(SUMS));
const seed=`(()=>{const now=Date.now(),a=[];for(let i=0;i<14;i++)a.push({id:now-i*36e5,res:i%3===0?'0-1':i%3===1?'1-0':'*',you:'w',opp:i%2?'Stockfish 2000':'Soa 2000',n:40+i,mode:i<12?'flat':'cyl',pgn:'1. e4 e5 *',g:{o:'h'}});histWrite(a);histRender();return 'ok'})()`;
const older=`(()=>{const d=document.querySelector('#hl details.hold');if(!d)return 'no fold';document.getElementById('page').scrollTop=0;d.scrollIntoView({block:'center'});return 'ok'})()`;
const frame=async(name,code,ms)=>{try{await ev(code);await sleep(ms||1500);
  sh(`adb exec-out screencap -p > out/${name}.png`,{shell:'/bin/bash'});
  console.log('anim '+name+': '+await ev(`document.documentElement.dataset.nav+' '+document.getAnimations().map(a=>(a.animationName||'script')+' '+((a.effect&&a.effect.pseudoElement)||(a.effect&&a.effect.target&&(a.effect.target.id||a.effect.target.className))||'')+' '+Math.round(a.currentTime)+'/'+a.effect.getComputedTiming().duration).join('; ')`));
  const b=sh(`convert out/${name}.png -resize 393x -quality 72 jpg:- | base64 -w0`,{encoding:'utf8',maxBuffer:1<<26});
  for(let i=0,n=0;i<b.length;i+=8000,n++)console.log('@@'+name+' '+n+' '+b.slice(i,i+8000));await sleep(7000)}catch(e){console.log('!! '+name+': '+e.message.split('\n')[0])}};
const click=q=>`document.querySelector('${q}').click();1`;
const rate=async r=>{await send('Animation.enable',{});await send('Animation.setPlaybackRate',{playbackRate:r})};
(async()=>{
 await attach();await night('no');
 for(const[t,p]of[['club','c'],['walnut','w'],['scoresheet','s']]){
  await fresh(t,'en');
  await ev(seed);
  await step(p+'-older',tabTo('lib')+';'+older,1200);await sums(p+' lib');
  await step(p+'-older-open',`document.querySelector('#hl details.hold>summary').click();setTimeout(()=>{${older}},400);1`,1500);await sums(p+' lib open');
  await ev(tabTo('learn'));await sleep(800);await sums(p+' learn');
  await step(p+'-play-folds',`sO='s2000';vsAI=true;NAV.show('new');stg();const x=document.getElementById('tcsF');x.scrollIntoView({block:'center'});1`,1200);await sums(p+' play');
  await ev(tabTo('set'));await sleep(500);await ev(`window.__back&&1`);await ev(click('[data-k=analysis]>summary'));await sleep(1000);await sums(p+' review settings');await ev(`document.getElementById('pgBk').click();1`);await sleep(800);
  await ev(click('[data-k=upd]>summary'));await sleep(1000);await step(p+'-upd',`1`,500);await sums(p+' updates');await ev(`document.getElementById('pgBk').click();1`);await sleep(1000);
  await rate(0.05);
  await frame(p+'-m-fwd',click('[data-k=board]>summary'));
  await frame(p+'-m-back',click('#pgBk'));
  await frame(p+'-m-drawer-close',`document.getElementById('bsw').click();setTimeout(()=>document.getElementById('vdX').click(),5600);1`,8000);
  await rate(1);await ev(`sO='h';sM='flat';startNew();1`);await sleep(1500);await ev(`NAV.show('new');1`);await sleep(1500);await rate(0.05);
  await frame(p+'-m-board-open',click('#cont'));
  await frame(p+'-m-board-back',click('#bk'));
  await rate(1);await sleep(500);await step(p+'-after-back',`1`,800);
 }
 console.log('DONE');process.exit(0);
})().catch(e=>{console.error('RENDER FAILED',e.message);process.exit(1)});
