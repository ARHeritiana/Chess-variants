/* When the engine's worker dies it is started again, a bot move that fails is said out loud, and a position is counted once
   however many times status() runs. Run: node tools/app-tests/engine-fallback.js (needs jsdom for the last part) */
const fs=require('fs'),path=require('path'),vm=require('vm');
const WWW=path.join(__dirname,'../../app/src/main/assets/www');
let n=0,bad=0;const ok=(c,m,got)=>{n++;if(!c){bad++;console.error('FAIL: '+m+(got===undefined?'':'  → '+JSON.stringify(got)))}else console.log('ok  '+m)};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 /* 1. the proxy, with a worker that fails on demand */
 let made=0,mode='die';
 class W{constructor(){made++;this.me=made;setTimeout(()=>{},0)}
  postMessage(m){if(m.cmd!=='search')return;
   setTimeout(()=>{if(mode==='die'&&this.onerror)this.onerror(new Error('boom'));else if(this.onmessage)this.onmessage({data:{id:m.id,r:{move:{fx:0,fy:0,tx:0,ty:0},from:'worker'}}})},1)}
  terminate(){}}
 const Eng={setMode(){},search(){return{move:{},from:'local'}}};
 const win={Eng,Worker:W,location:{href:'http://x/index.html'}};win.window=win;
 vm.runInNewContext(fs.readFileSync(WWW+'/js/engine-proxy.js','utf8'),Object.assign(win,{URL,Promise,setTimeout,Map}));
 let r=await Eng.searchAsync('flat',{},{});
 ok(r.from==='local','a dying worker: the search is still answered (locally)',r);
 mode='fine';
 r=await Eng.searchAsync('flat',{},{});
 ok(r.from==='worker','the next search uses a restarted worker, not the slow local one',r);
 ok(made===2,'the worker was started again ('+made+' started)');
 mode='die';let k=0;for(let i=0;i<3;i++){await Eng.searchAsync('flat',{},{});k++}
 mode='fine';made=0;r=await Eng.searchAsync('flat',{},{});
 ok(r.from==='local'&&made===0,'three failures in a row turn workers off',[r.from,made]);

 /* 2. repetition counts, in the page */
 const {JSDOM,VirtualConsole,ResourceLoader}=require('jsdom');
 const html=fs.readFileSync(WWW+'/index.html','utf8');
 class Disk extends ResourceLoader{fetch(url){const f=path.join(WWW,decodeURIComponent(new URL(url).pathname));if(!f.startsWith(WWW)||!fs.existsSync(f))return Promise.reject(new Error('404 '+url));return Promise.resolve(fs.readFileSync(f))}}
 const errs=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errs.push(String(e.message||e)));
 const dom=new JSDOM(html,{url:'http://localhost/index.html',runScripts:'dangerously',resources:new Disk(),pretendToBeVisual:true,virtualConsole:vc,
  beforeParse(w){
   const noop=new Proxy(function(){},{get:(t,k)=>k==='measureText'?()=>({width:10}):()=>noop,apply:()=>noop});
   w.HTMLCanvasElement.prototype.getContext=function(){return noop};w.HTMLCanvasElement.prototype.toDataURL=()=>'data:,';
   w.Image=class{set src(v){setTimeout(()=>this.onload&&this.onload(),0)}};
   w.matchMedia=()=>({matches:false,addEventListener(){},addListener(){}});w.AudioContext=undefined;w.fetch=()=>Promise.reject(new Error('offline'));
   w.Element.prototype.setPointerCapture=()=>{};w.Element.prototype.scrollIntoView=()=>{};
   w.NativeApp=new Proxy({appVersion:()=>'test',battery:()=>'{"level":90,"charging":false}',systemDark:()=>false,menuState:()=>{},paste:()=>''},{get:(t,k)=>k in t?t[k]:()=>{}});
  }});
 const w=dom.window,ev=x=>w.eval(x);
 const t0=Date.now();while(!ev("typeof status==='function'&&typeof hist==='object'&&!!s")){if(Date.now()-t0>20000)throw new Error('page did not start');await wait(20)}
 await wait(300);
 ev('vsAI=false;newGame&&0');
 const key=ev('posKey()');
 const before=ev('hist[posKey()]||0');
 ev('status();status();status()');
 ok(ev('hist[posKey()]||0')===before,'status() run again on the same position does not count it again',[before,ev('hist[posKey()]||0')]);
 ok(ev("typeof claimReason==='function'&&claimReason()===''"),'so no threefold claim appears out of nothing');
 /* a real repetition is still counted: knights out and back, twice */
 const play=u=>ev('(()=>{const m=moves.find(x=>sq(x.fx,x.fy)+sq(x.tx,x.ty)==="'+u+'");doMove(m)})()');
 for(const u of['g1f3','g8f6','f3g1','f6g8','g1f3','g8f6','f3g1','f6g8'])play(u);
 ok(ev('hist[posKey()]')===3&&ev('claimReason()')==='threefold repetition'&&!ev('over'),'three real repetitions can be claimed',[ev('hist[posKey()]'),ev('claimReason()')]);
 for(const u of['g1f3','g8f6','f3g1','f6g8','g1f3','g8f6','f3g1','f6g8'])play(u);
 ok(ev('hist[posKey()]')===5&&ev('over'),'five end the game as a draw',[ev('hist[posKey()]'),ev('over')]);
 ok(errs.length===0,'no page errors',errs.slice(0,3));
 console.log(bad?bad+' of '+n+' FAILED':n+' checks passed');process.exit(bad?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
