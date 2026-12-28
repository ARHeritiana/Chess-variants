/* The language buttons (Settings > Appearance), tapped in a simulated page (jsdom) with a stand-in for the Android app
   that starts the page again as MainActivity does: the storage stays, everything else is new. Checks that each button
   changes the language there and then, that Settings stays in front, and that the game in progress is kept.
   Run: node tools/app-tests/language.js   (needs jsdom, or NODE_PATH pointing at it) */
const fs=require('fs'),path=require('path');
const {JSDOM,VirtualConsole,ResourceLoader}=require('jsdom');
const ROOT=path.join(__dirname,'../..'),WWW=ROOT+'/app/src/main/assets/www';
let n=0,bad=0;const ok=(c,m,got)=>{n++;if(!c){bad++;console.error('FAIL: '+m+(got===undefined?'':'  → '+JSON.stringify(got)))}else console.log('ok  '+m)};
const errs=[],html=fs.readFileSync(WWW+'/index.html','utf8');
class Disk extends ResourceLoader{fetch(url){const f=path.join(WWW,decodeURIComponent(new URL(url).pathname));if(!f.startsWith(WWW)||!fs.existsSync(f))return Promise.reject(new Error('404 '+url));return Promise.resolve(fs.readFileSync(f))}}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
let store={},reloads=0,phone='en-US';

async function open(){
 const vc=new VirtualConsole();vc.on('jsdomError',e=>errs.push(String(e.message||e)));vc.on('error',e=>{if(!/WASM engine disabled/.test(String(e)))errs.push(String(e))});
 const dom=new JSDOM(html,{url:'http://localhost/index.html',runScripts:'dangerously',resources:new Disk(),pretendToBeVisual:true,virtualConsole:vc,
  beforeParse(w){
   const noop=new Proxy(function(){},{get:(t,k)=>k==='measureText'?()=>({width:10}):k==='createLinearGradient'||k==='createRadialGradient'||k==='createPattern'?()=>({addColorStop(){}}):k==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):noop,set:()=>true,apply:()=>noop});
   w.HTMLCanvasElement.prototype.getContext=function(){return noop};w.HTMLCanvasElement.prototype.toDataURL=()=>'data:,';
   w.HTMLCanvasElement.prototype.getBoundingClientRect=()=>({left:0,top:0,width:560,height:560,right:560,bottom:560});
   w.Image=class{set src(v){setTimeout(()=>this.onload&&this.onload(),0)}};
   w.matchMedia=()=>({matches:false,addEventListener(){},addListener(){}});
   w.AudioContext=undefined;w.fetch=()=>Promise.reject(new Error('offline'));w.scrollTo=()=>{};
   w.Element.prototype.setPointerCapture=()=>{};w.Element.prototype.scrollIntoView=()=>{};
   Object.defineProperty(w.navigator,'language',{get:()=>phone});Object.defineProperty(w.navigator,'languages',{get:()=>[phone]});
   for(const[k,v] of Object.entries(store))w.localStorage.setItem(k,v);
   const bridge={appVersion:()=>'{"name":"2.16","code":19}',systemDark:()=>false,paste:()=>'',battery:()=>'{}',lanName:()=>'t',
    reload:()=>{reloads++}};
   w.NativeApp=new Proxy(bridge,{get:(t,k)=>k in t?t[k]:()=>{}});
  }});
 const w=dom.window,ev=x=>w.eval(x);
 const t0=Date.now();while(!(()=>{try{return ev("typeof NAV==='object'&&!!s")}catch(e){return false}})()){if(Date.now()-t0>20000)throw new Error('the app did not start');await wait(30)}
 await wait(400);
 const $=q=>w.document.querySelector(q);
 /* a finger: the events a phone's WebView sends for a tap */
 const tap=async q=>{const e=typeof q==='string'?$(q):q;if(!e||e.closest('[hidden]')||e.disabled)throw new Error('cannot tap '+q);
  for(const t of['pointerdown','mousedown','pointerup','mouseup'])e.dispatchEvent(new w.MouseEvent(t,{bubbles:true}));e.click();await wait(60)};
 const keep=()=>{store={};for(let i=0;i<w.localStorage.length;i++){const k=w.localStorage.key(i);store[k]=w.localStorage.getItem(k)}};
 return{w,ev,$,tap,keep};
}

(async()=>{
 let a=await open();
 const sq=(x,y)=>{const c=a.$('#cv'),p=(t,X,Y)=>{const e=new a.w.MouseEvent(t,{clientX:X,clientY:Y,bubbles:true,button:0});Object.defineProperty(e,'pointerId',{value:1});Object.defineProperty(e,'pointerType',{value:'touch'});c.dispatchEvent(e)};p('pointerdown',28+(x+.5)*66,28+(y+.5)*66);p('pointerup',28+(x+.5)*66,28+(y+.5)*66)};
 a.ev('vsAI=false;newGame();NAV.hide()');sq(4,6);sq(4,4);await wait(100);
 ok(a.ev('sans.join()')==='e4','a game is in progress',a.ev('sans.join()'));
 a.ev("NAV.show('new')");

 const choose=async(v)=>{
  if(a.ev('NAV.tab')!=='set')await a.tap('#tabs [data-t="set"]');
  if(!a.$('#p_set details[data-k="look"]').open)await a.tap('#p_set details[data-k="look"]>summary');
  const before=reloads;await a.tap('#lg [data-v="'+v+'"]');
  ok(reloads===before+1,'tapping '+v+' asks the app to start the page again');
  a.keep();a=await open();
 };
 const state=()=>({lang:a.ev('I18N.lang'),tab:a.ev('NAV.tab'),on:a.$('#lg .on').dataset.v,settings:a.$('#tabs [data-t="set"]').textContent.trim()});

 await choose('fr');let s=state();
 ok(s.lang==='fr'&&s.settings==='Réglages'&&s.on==='fr','Français: the app is in French',s);
 ok(s.tab==='set','and Settings is still in front',s.tab);
 ok(a.ev('sans.join()')==='e4','the game in progress is kept',a.ev('sans.join()'));
 await choose('en');s=state();ok(s.lang==='en'&&s.settings==='Settings'&&s.on==='en','English: back to English',s);
 await choose('auto');s=state();ok(s.lang==='en'&&s.on==='auto','Auto on an English phone',s);
 a.keep();a=await open();ok(a.ev('NAV.tab')==='new','the next start is on Play as usual',a.ev('NAV.tab'));

 /* a French phone: French from the start, and English can be picked */
 store={};phone='fr-FR';a=await open();ok(a.ev('I18N.lang')==='fr','a French phone starts in French');
 await choose('en');s=state();ok(s.lang==='en'&&s.settings==='Settings'&&s.on==='en','a French phone can pick English',s);

 /* the app's WebView must let its own page load: refusing every address also refused the page's own reload */
 const java=fs.readFileSync(ROOT+'/app/src/main/java/app/chessonsurfaces/MainActivity.java','utf8');
 ok(/shouldOverrideUrlLoading\(WebView v, String url\) \{ return !LanLink\.ownPage\(HOST, url\); \}/.test(java),'the WebView lets the app’s own page load');
 ok(/@JavascriptInterface public void reload\(\)/.test(java),'the app has the reload the page asks for');

 ok(!errs.length,'no page errors',errs);
 console.log(bad?bad+' of '+n+' FAILED':n+' checks passed');process.exit(bad?1:0);
})().catch(e=>{console.error('FAIL',e.message);console.error(errs.join('\n'));process.exit(1)});
