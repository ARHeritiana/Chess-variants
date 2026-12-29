// Temporary: puts the installed app into a few states over the WebView's debugging port, takes a picture of each and
// lists what does not fit the screen. Pictures go to the run's files, never into the repository.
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
 ws.onclose=()=>{console.log('!! the debugger connection closed');try{console.log(sh('adb logcat -d -t 300 | grep -iE "chessonsurfaces|chromium|AndroidRuntime|lowmemory|crash" | tail -40'))}catch(e){}for(const f of wait.values())f(null);wait.clear()};
 ws.onmessage=m=>{const d=JSON.parse(m.data);if(wait.has(d.id)){wait.get(d.id)(d);wait.delete(d.id)}};
}
const send=(method,params)=>new Promise(res=>{wait.set(++id,res);ws.send(JSON.stringify({id,method,params}))});
const ev=async x=>{const r=await send('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});
 if(!r){await attach();throw new Error('the page went away')}
 if(r.result.exceptionDetails)throw new Error(r.result.exceptionDetails.exception&&r.result.exceptionDetails.exception.description||JSON.stringify(r.result.exceptionDetails));return r.result.result.value};
/* what does not fit: off the screen, out of its box, cut short, or a button's words on three lines or more */
const AUDIT=`(()=>{const W=document.documentElement.clientWidth,out=[];
 const tag=e=>e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(typeof e.className==='string'&&e.className.trim()?'.'+e.className.trim().split(/\\s+/).join('.'):'')+' "'+(e.textContent||'').trim().replace(/\\s+/g,' ').slice(0,40)+'"';
 for(const e of document.querySelectorAll('body *')){
  const r=e.getBoundingClientRect(),s=getComputedStyle(e);
  if(!r.width||!r.height||s.visibility==='hidden'||e.closest('[hidden],canvas,svg,#ml,.amb'))continue;
  if(r.top>innerHeight*3||(e.checkVisibility&&!e.checkVisibility()))continue;
  if(r.right>W+1||r.left<-1)out.push('off screen: '+tag(e)+' '+Math.round(r.left)+'..'+Math.round(r.right)+' of '+W);
  const p=e.parentElement;
  if(p&&p!==document.body&&s.position!=='absolute'&&s.position!=='fixed'){const q=p.getBoundingClientRect(),ps=getComputedStyle(p);
   if(ps.overflowX==='visible'&&(r.right>q.right+1||r.left<q.left-1))out.push('spills: '+tag(e)+' out of '+tag(p))}
  if((s.textOverflow==='ellipsis'||e.classList.contains('cps'))&&e.scrollWidth>e.clientWidth+1)out.push('cut: '+tag(e)+' '+e.clientWidth+' of '+e.scrollWidth);
  if(e.tagName==='BUTTON'){const tops=[];const w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);let n;
   while((n=w.nextNode())){if(!n.textContent.trim())continue;const g=document.createRange();g.selectNodeContents(n);for(const q of g.getClientRects())if(!tops.some(t=>Math.abs(t-q.top)<6))tops.push(q.top)}
   if(tops.length>=3)out.push('three lines: '+tag(e))}
 }
 return W+'px wide\\n  '+[...new Set(out)].join('\\n  ')})()`;
async function shot(name){
 await sleep(1200);
 sh(`adb exec-out screencap -p > out/${name}.png`,{shell:'/bin/bash'});
 console.log('== '+name+': '+await ev(AUDIT));
 /* the run's files can't be fetched from where these are looked at, its log can */
 if(PICK.test(name)){const b=sh(`convert out/${name}.png -resize 393x -quality 72 jpg:- | base64 -w0`,{encoding:'utf8',maxBuffer:1<<26});
  for(let i=0,n=0;i<b.length;i+=8000,n++)console.log('@@'+name+' '+n+' '+b.slice(i,i+8000))}
}
async function fresh(theme,lang){
 await ev(`localStorage.setItem('cos_look2','1');localStorage.setItem('cos_look3','1');localStorage.setItem('cos_theme','${theme}');localStorage.setItem('cos_lang','${lang}');localStorage.removeItem('cos_save');1`);
 await ev(`setTimeout(()=>location.reload(),50);1`);await sleep(5000);
}
const step=async(name,code,ms)=>{try{if(code){const r=await ev(code);if(typeof r==='string'&&/,/.test(r))console.log('state '+name+': '+r)}await sleep(ms||500);await shot(name)}catch(e){console.log('!! '+name+': '+e.message.split('\n')[0])}};
const tab=t=>`document.querySelector('#tabs [data-t="${t}"]').click();1`;
/* the end of a game like the one reported: most pieces taken, White mates */
const mate=opp=>`sM='flat';sO=${opp};sS='w';sT=1;startNew();vsAI=false;newGame('7k/pp4pp/8/8/P2p4/5B2/7P/2Q4K w - - 0 1');
 {const mv=(a,b,c,d)=>doMove(legal(s).find(m=>m.fx===a&&m.fy===b&&m.tx===c&&m.ty===d));mv(7,6,7,5);mv(3,4,3,5);
 vsAI=sO!=='h';caps=[...'qrrbbnnppp',...'RNBNPPPPPP'];mv(2,7,2,0)}
 [over,bot,vsAI,document.getElementById('botNext').hidden].join()`;
const PICK=/./;
/* a game under way against a bot, White to move with a knight picked up */
const mid=`sM='flat';sO=BotBrain.id('all',1500);sS='w';sT=1;startNew();vsAI=false;newGame();
 for(const q of'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 b2b4 c5b4 c2c3 b4a5 d2d4 e5d4'.split(' ')){
  const f=q.charCodeAt(0)-97,r=8-q[1],g=q.charCodeAt(2)-97,h=8-q[3];doMove(legal(s).find(m=>m.fx===f&&m.fy===r&&m.tx===g&&m.ty===h))}
 vsAI=true;renderList();sel=[5,5];draw();[over,bot,sans.length].join()`;
(async()=>{
 await attach();
 await fresh('club','en');await step('mid-en',mid,2500);await step('over-en',mate(`BotBrain.id('all',2000)`),2500);await step('play-en',tab('new'));
 sh('adb shell cmd uimode night yes');await sleep(4000);await attach();
 await fresh('club','fr');await step('mid-fr-dark',mid,2500);
 console.log('DONE');process.exit(0);
})().catch(e=>{console.error('RENDER FAILED',e.message);process.exit(1)});
