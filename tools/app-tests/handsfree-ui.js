/* Speak a move without looking, in a simulated page (jsdom) with a stand-in for the Android listening engine and the
   phone voice: a clear move is played at once and said aloud, what is unclear is asked again by voice, and the game can
   be taken back and the listening stopped by voice. Nothing is really heard or spoken.
   Run: node tools/app-tests/handsfree-ui.js   (needs jsdom: npm i jsdom, or NODE_PATH pointing at it) */
const fs=require('fs'),path=require('path');
const {JSDOM,VirtualConsole,ResourceLoader}=require('jsdom');
const WWW=path.join(__dirname,'../../app/src/main/assets/www');
let n=0,bad=0;const ok=(c,m,got)=>{n++;if(!c){bad++;console.error('FAIL: '+m+(got===undefined?'':'  → '+JSON.stringify(got)))}else console.log('ok  '+m)};
const errs=[],html=fs.readFileSync(WWW+'/index.html','utf8');
class Disk extends ResourceLoader{fetch(url){const f=path.join(WWW,decodeURIComponent(new URL(url).pathname));if(!f.startsWith(WWW)||!fs.existsSync(f))return Promise.reject(new Error('404 '+url));return Promise.resolve(fs.readFileSync(f))}}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const vc=new VirtualConsole();vc.on('jsdomError',e=>errs.push(String(e.message||e)));vc.on('error',e=>{if(!/WASM engine disabled/.test(String(e)))errs.push(String(e))});
 const said=[],listens=[];
 const dom=new JSDOM(html,{url:'http://localhost/index.html',runScripts:'dangerously',resources:new Disk(),pretendToBeVisual:true,virtualConsole:vc,
  beforeParse(w){
   const noop=new Proxy(function(){},{get:(t,k)=>k==='measureText'?()=>({width:10}):k==='createLinearGradient'||k==='createRadialGradient'||k==='createPattern'?()=>({addColorStop(){}}):k==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):noop,set:()=>true,apply:()=>noop});
   w.HTMLCanvasElement.prototype.getContext=function(){return noop};w.HTMLCanvasElement.prototype.toDataURL=()=>'data:,';
   w.Image=class{set src(v){setTimeout(()=>this.onload&&this.onload(),0)}};
   w.matchMedia=()=>({matches:false,addEventListener(){},addListener(){}});
   w.AudioContext=undefined;w.fetch=()=>Promise.reject(new Error('offline'));
   w.Element.prototype.setPointerCapture=()=>{};w.Element.prototype.scrollIntoView=()=>{};
   const bridge={systemDark:()=>false,appVersion:()=>'test',menuState:()=>{},paste:()=>'',
    listenState:()=>setTimeout(()=>w.__listen('state',JSON.stringify({st:'ready',size:1,download:1,disk:1,done:0,total:0,why:''})),5),
    listenStart:(id,g)=>listens.push({id,g:JSON.parse(g)}),listenStop:()=>{},
    ttsSpeakAt:t=>{said.push(t);setTimeout(()=>w.__voice('spoken','{}'),30)},ttsStop:()=>{},ttsLanguage:()=>{}};
   w.NativeApp=new Proxy(bridge,{get:(t,k)=>k in t?t[k]:k==='liveSpeak'||k==='liveState'?undefined:()=>{}});
  }});
 const w=dom.window,ev=x=>w.eval(x),$=q=>w.document.querySelector(q);
 const until=async(f,ms=8000)=>{const t=Date.now();while(!f()){if(Date.now()-t>ms)throw new Error('timeout: '+f+' said '+JSON.stringify(said));await wait(20)}};
 await until(()=>ev("typeof NAV==='object'&&typeof Voice==='object'&&!!s&&!!document.getElementById('lsb')"));
 await wait(300);
 ev("sO='h';sM='flat';sT=0;startNew()");
 /* each answer goes to the listen that is waiting */
 let used=0;
 const hear=async text=>{await until(()=>listens.length>used);used=listens.length;const l=listens[used-1];w.__listen('result',JSON.stringify({id:l.id,texts:text?[text]:[]}));await wait(60)};
 const moves=()=>ev('sans.join(" ")');
 $('#lsb').click();
 await until(()=>listens.length===1);
 ok(said[0]==='Your move.'&&listens[0].g.includes('knight f three')&&listens[0].g.includes('take back'),'one tap starts it: a spoken cue, then it listens',said);
 await hear('e two e four');
 ok(moves()==='e4','a move heard clearly is played with no tap',moves());
 await until(()=>said.some(x=>/e4/.test(x)));ok(true,'and said aloud, with the spoken commentary off');
 await hear('e seven e five');ok(moves()==='e4 e5','it goes on listening for the next move',moves());
 await hear('[unk] knight f three');
 ok(moves()==='e4 e5'&&said[said.length-1]==='Say that again.','what is not clear is not played, and is asked again aloud',[moves(),said.slice(-1)]);
 await hear('');ok(said.filter(x=>x==='Say that again.').length===1,'silence is waited out quietly');
 await hear('take back');ok(moves()==='e4'&&/Taken back/.test(said[said.length-1]),'“take back” takes the move back',[moves(),said.slice(-1)]);
 await hear('e seven e five');
 ev("s.b.length");ev("newGame('7k/8/8/8/8/8/8/1N2KN2 w - - 0 1')");await wait(400);used=listens.length-1;
 await until(()=>listens[listens.length-1].g.includes('knight b d two'));used=listens.length-1;
 await hear('knight d two');
 ok(/^Which one: b1 or f1\?$|^Which one: f1 or b1\?$/.test(said[said.length-1])&&ev('sans.length')===0,'two pieces can go there: it asks which',said.slice(-1));
 await hear('f');ok(moves()==='Nfd2','and the file answers',moves());
 ev("newGame('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2')");await wait(400);used=listens.length-1;
 await until(()=>listens[listens.length-1].g.includes('bishop e two'));used=listens.length-1;
 await hear('bishop a two');
 ok(said[said.length-1]==='Did you mean f1 to e2? Say yes, or another move.'&&ev('sans.length')===0,'an “e” heard as “a” is asked about, not played',said.slice(-1));
 await until(()=>listens[listens.length-1].g.includes('yes'));
 await hear('yes');ok(moves()==='Be2','and “yes” plays it',moves());
 await hear('stop listening');await wait(500);
 const after=listens.length;await wait(600);
 ok($('#lsb').getAttribute('aria-pressed')==='false'&&listens.length===after&&said[said.length-1]==='Stopped listening.','“stop listening” stops it',said.slice(-1));
 ok(!errs.length,'no script errors',errs.slice(0,5));
 console.log(bad?bad+' of '+n+' failed':'all '+n+' passed');process.exit(bad?1:0);
})().catch(e=>{console.error(e.message||e);console.error(errs.slice(0,5));process.exit(1)});
