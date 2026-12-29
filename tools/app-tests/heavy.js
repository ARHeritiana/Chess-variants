/* The question before a heavy download (heavy.js), in a simulated page (jsdom) with a stand-in for the Android app:
   the live voice, a large app update, the whole app when the small update cannot be used, and a large game import
   each wait for a yes and show their size; Cancel and Back download nothing. In English and in French.
   Run: node tools/app-tests/heavy.js   (needs jsdom, or NODE_PATH pointing at it) */
const fs=require('fs'),path=require('path');
const {JSDOM,VirtualConsole,ResourceLoader}=require('jsdom');
const WWW=path.join(__dirname,'../../app/src/main/assets/www');
let n=0,bad=0;const ok=(c,m,got)=>{n++;if(!c){bad++;console.error('FAIL: '+m+(got===undefined?'':'  → '+JSON.stringify(got)))}else console.log('ok  '+m)};
const errs=[],html=fs.readFileSync(WWW+'/index.html','utf8');
class Disk extends ResourceLoader{fetch(url){const f=path.join(WWW,decodeURIComponent(new URL(url).pathname));if(!f.startsWith(WWW)||!fs.existsSync(f))return Promise.reject(new Error('404 '+url));return Promise.resolve(fs.readFileSync(f))}}
const wait=ms=>new Promise(r=>setTimeout(r,ms));

async function app(lang){
 const calls=[];
 const vc=new VirtualConsole();vc.on('jsdomError',e=>errs.push(String(e.message||e)));vc.on('error',e=>{if(!/WASM engine disabled/.test(String(e)))errs.push(String(e))});
 const dom=new JSDOM(html,{url:'http://localhost/index.html',runScripts:'dangerously',resources:new Disk(),pretendToBeVisual:true,virtualConsole:vc,
  beforeParse(w){
   const noop=new Proxy(function(){},{get:(t,k)=>k==='measureText'?()=>({width:10}):k==='createLinearGradient'||k==='createRadialGradient'||k==='createPattern'?()=>({addColorStop(){}}):k==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):noop,set:()=>true,apply:()=>noop});
   w.HTMLCanvasElement.prototype.getContext=function(){return noop};w.HTMLCanvasElement.prototype.toDataURL=()=>'data:,';
   w.Image=class{set src(v){setTimeout(()=>this.onload&&this.onload(),0)}};
   w.matchMedia=()=>({matches:false,addEventListener(){},addListener(){}});
   w.AudioContext=undefined;w.fetch=()=>Promise.reject(new Error('offline'));w.scrollTo=()=>{};
   w.Element.prototype.setPointerCapture=()=>{};w.Element.prototype.scrollIntoView=()=>{};
   if(lang)w.localStorage.setItem('cos_lang',lang);
   w.localStorage.setItem('cos_updauto','0');
   const bridge={appVersion:()=>'{"name":"2.15","code":18}',systemDark:()=>false,paste:()=>'',battery:()=>'{}',lanName:()=>'t',
    updCheck(){},updDownload:()=>calls.push('update'),updInstall:()=>calls.push('install'),componentCheck(){},
    liveState(){},liveDownload:()=>calls.push('voice'),liveCancel(){},liveSpeak(){},livePrepare(){},liveStop(){},
    netGet:(id,url)=>calls.push('import '+url),netNext(){},netStop(){}};
   w.NativeApp=new Proxy(bridge,{get:(t,k)=>k in t?t[k]:()=>{}});
  }});
 const w=dom.window,ev=x=>w.eval(x);
 const until=async(x,ms=20000)=>{const t=Date.now();while(!ev(x)){if(Date.now()-t>ms)throw new Error('timeout: '+x);await wait(20)}};
 await until("typeof Heavy==='object'&&typeof NAV==='object'&&!!s");
 await wait(500);
 const $=q=>w.document.querySelector(q),click=q=>$(q).click();
 return{w,ev,$,click,calls,until};
}

(async()=>{
 const {w,ev,$,click,calls}=await app();
 const asked=()=>!!$('#heavy'),said=()=>asked()?$('#hvT').textContent+' '+$('#hvD').textContent:'';
 const took=()=>calls.splice(0).join();

 /* the live voice */
 ev("window.__voice('live',JSON.stringify({st:'none',why:'',done:0,total:0,size:0}))");
 ev("openMenu('set')");
 click('#vlb');await wait(20);
 ok(asked()&&/80 MB/.test(said())&&/140 MB/.test(said())&&took()==='','the live voice asks first, with its size',said());
 click('#hvNo');await wait(20);ok(!asked()&&took()==='','Cancel downloads nothing');
 click('#vlb');await wait(20);ok(ev('window.__back()')===true&&!asked()&&took()==='','Back closes the question and downloads nothing');
 click('#vlb');await wait(20);click('#hvGo');await wait(20);ok(!asked()&&took()==='voice','Download starts it');

 /* app updates */
 const upd=(t,d)=>ev('window.__upd('+JSON.stringify(t)+','+JSON.stringify(JSON.stringify(d))+')');
 upd('available',{name:'2.16',code:19,size:400000,full:11000000,delta:true,notes:''});
 click('#updc');await wait(20);ok(!asked()&&took()==='update','a small update starts at once: its size is on the button');
 upd('heavy',{size:11000000});await wait(20);
 ok(asked()&&/10\.5 MB/.test(said())&&/whole app/.test(said())&&took()==='','the whole app, when the small update cannot be used, is asked about',said());
 click('#hvNo');await wait(20);ok(took()===''&&/10\.5 MB/.test($('#updc').textContent),'and the button still offers it, with its size',$('#updc').textContent);
 click('#updc');await wait(20);ok(asked()&&took()==='','tapping it asks again');click('#hvGo');await wait(20);ok(took()==='update','Download fetches it');
 upd('error',{why:'The connection timed out.'});
 upd('none',{});upd('available',{name:'2.16',code:19,size:12*1048576,full:12*1048576,delta:false,notes:''});
 click('#updb1');await wait(20);ok(asked()&&/12\.0 MB/.test(said())&&took()==='','the banner’s Update button asks too for a heavy one',said());
 click('#hvNo');

 /* game imports: only 2000 games or every game */
 ev("MG.show('imp')");await wait(50);
 const imp=async(max)=>{$('#mg_li').value='somebody';$('#mg_lin').value=max;click('#mg [data-a="li"]');await wait(30)};
 await imp('0');ok(asked()&&/every game/.test(said())&&/3 MB/.test(said())&&took()==='','every game is asked about first',said());
 click('#hvNo');await wait(20);ok(took()==='','Cancel imports nothing');
 await imp('500');ok(!asked()&&/^import .*max=500/.test(took()),'500 games start at once');
 ev('Online.stop()');await wait(50);
 await imp('2000');ok(asked()&&/2000/.test(said())&&took()==='','2000 games are asked about');
 click('#hvGo');await wait(30);ok(/^import .*max=2000/.test(took()),'Import starts it');
 ev('Online.stop()');await wait(50);
 ev("localStorage.setItem('cos_sync_li_somebody',JSON.stringify({at:Date.now(),max:0}))");
 await imp('0');ok(!asked()&&/since=/.test(took()),'nothing to ask when only the new games are fetched');
 ev('Online.stop()');await wait(50);

 /* French */
 const F=await app('fr');
 F.ev("window.__upd('available',JSON.stringify({name:'2.16',code:19,size:12*1048576,full:12*1048576,delta:false,notes:''}))");
 F.ev("openMenu('set')");F.click('#updc');await wait(30);
 const t=F.$('#hvT').textContent+' | '+F.$('#hvD').textContent+' | '+F.$('#hvNo').textContent+' | '+F.$('#hvGo').textContent;
 ok(/^Télécharger la version 2\.16 \?/.test(t)&&/12,0 Mo/.test(t)&&/Annuler \| Télécharger$/.test(t),'the question is in French, with Mo',t);

 ok(!errs.length,'no page errors',errs);
 console.log(bad?bad+' of '+n+' FAILED':n+' checks passed');process.exit(bad?1:0);
})().catch(e=>{console.error('FAIL',e.message);console.error(errs.join('\n'));process.exit(1)});
