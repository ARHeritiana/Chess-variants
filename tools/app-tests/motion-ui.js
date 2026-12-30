/* Screens move the way their arrow points (js/motion.js), in a simulated page (jsdom) with a stand-in for the browser's
   view transitions that notes which way each change moved. The pictures themselves are not drawn here.
   Run: node tools/app-tests/motion-ui.js   (needs jsdom: npm i jsdom, or NODE_PATH pointing at it) */
const fs=require('fs'),path=require('path');
const {JSDOM,VirtualConsole,ResourceLoader}=require('jsdom');
const WWW=path.join(__dirname,'../../app/src/main/assets/www');
let n=0,bad=0;const ok=(c,m,got)=>{n++;if(!c){bad++;console.error('FAIL: '+m+(got===undefined?'':'  → '+JSON.stringify(got)))}else console.log('ok  '+m)};
const errs=[],html=fs.readFileSync(WWW+'/index.html','utf8');
class Disk extends ResourceLoader{fetch(url){const f=path.join(WWW,decodeURIComponent(new URL(url).pathname));if(!f.startsWith(WWW)||!fs.existsSync(f))return Promise.reject(new Error('404 '+url));return Promise.resolve(fs.readFileSync(f))}}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const vc=new VirtualConsole();vc.on('jsdomError',e=>errs.push(String(e.message||e)));vc.on('error',e=>{if(!/WASM engine disabled/.test(String(e)))errs.push(String(e))});
 const moves=[];
 const dom=new JSDOM(html,{url:'http://localhost/index.html',runScripts:'dangerously',resources:new Disk(),pretendToBeVisual:true,virtualConsole:vc,
  beforeParse(w){
   const noop=new Proxy(function(){},{get:(t,k)=>k==='measureText'?()=>({width:10}):k==='createLinearGradient'||k==='createRadialGradient'||k==='createPattern'?()=>({addColorStop(){}}):k==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):noop,set:()=>true,apply:()=>noop});
   w.HTMLCanvasElement.prototype.getContext=function(){return noop};w.HTMLCanvasElement.prototype.toDataURL=()=>'data:,';
   w.Image=class{set src(v){setTimeout(()=>this.onload&&this.onload(),0)}};
   w.matchMedia=()=>({matches:false,addEventListener(){},addListener(){}});
   w.AudioContext=undefined;w.fetch=()=>Promise.reject(new Error('offline'));
   w.Element.prototype.setPointerCapture=()=>{};w.Element.prototype.scrollIntoView=()=>{};
  }});
 const w=dom.window,ev=x=>w.eval(x),$=q=>w.document.querySelector(q),R=w.document.documentElement;
 const until=async(f,ms=8000)=>{const t=Date.now();while(!f()){if(Date.now()-t>ms)throw new Error('timeout: '+f);await wait(20)}};
 await until(()=>ev("typeof NAV==='object'&&typeof Motion==='object'&&!!s"));
 await wait(300);
 /* the stand-in: run the change on the next turn, as a browser does, and remember which way it went */
 w.document.startViewTransition=change=>{
  const way=R.dataset.nav+(R.dataset.bar?'+bar-stays':'');let skip=false,done;const finished=new Promise(r=>done=r);
  setTimeout(async()=>{await change();moves.push(skip?'none':way);done()},0);
  return{finished,ready:finished,skipTransition(){skip=true}};
 };
 const went=async act=>{const k=moves.length;act();await wait(200);return moves.slice(k).join(' ')||'-'};
 const click=q=>()=>$(q).dispatchEvent(new w.MouseEvent('click',{bubbles:true,cancelable:true}));
 const set=()=>$('#p_set').classList.contains('one'),rising=()=>w.document.querySelectorAll('#pgb>.pane.in').length;
 let k;
 ev("NAV.show('new')");
 k=await went(click('#tabs>button[data-t=set]'));ok(k==='-'&&!$('#p_set').hidden,'changing tab is not a move to the side',k);
 k=await went(click('[data-k=board]>summary'));ok(k==='fwd+bar-stays'&&set()&&!rising(),'a settings row: its screen comes in from the right',[k,set()]);
 k=await went(click('#pgBk'));ok(k==='back+bar-stays'&&!set()&&!rising(),'the back arrow: out to the right again, the list not rising',[k,rising()]);
 await went(click('[data-k=look]>summary'));
 k=await went(()=>w.__back());ok(k==='back+bar-stays'&&!set(),'the phone’s Back moves the same way',k);
 await went(click('[data-k=look]>summary'));
 k=await went(click('#tabs>button[data-t=set]'));ok(k==='back+bar-stays'&&!set(),'so does tapping the Settings tab again',k);
 ev("startNew()");ev("NAV.show('new')");await wait(50);
 k=await went(click('#cont'));ok(k==='fwd'&&!ev('NAV.on'),'“Continue your game” opens the board from the right',k);
 k=await went(click('#bk'));ok(k==='back'&&ev('NAV.on')&&!rising(),'the board’s back arrow goes back, the tab not rising again',[k,rising()]);
 k=await went(click('#tabs>button[data-t=learn]'));ok(k==='-','the tabs still change in place',k);
 k=await went(click('#lnL button'));ok(k==='fwd','a lesson opens from the right',k);
 k=await went(click('#lnX'));ok(k==='back'&&ev('NAV.on'),'and closes back to the right',k);
 /* what lies on top of a screen closes its own way */
 ev("NAV.show('new')");click('#bsw')();await wait(30);
 k=await went(()=>w.__back());ok(k==='-'&&$('#vd').hidden,'Back closes the side menu without moving the screen',k);
 k=await went(()=>w.__back());ok(k==='-','on the Play tab Back is left to the phone',k);
 ev("animOn=false");ev("NAV.show('set')");
 k=await went(click('[data-k=board]>summary'));ok(k==='-'&&set(),'with animations off, screens simply change',k);
 ok(!errs.length,'no script errors',errs.slice(0,5));
 console.log(bad?bad+' of '+n+' failed':'all '+n+' passed');process.exit(bad?1:0);
})().catch(e=>{console.error(e.message||e);console.error(errs.slice(0,5));process.exit(1)});
