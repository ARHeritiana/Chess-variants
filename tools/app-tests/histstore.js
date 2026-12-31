/* Saved games past the size of localStorage (jsdom). Run: node tools/app-tests/histstore.js (needs jsdom) */
const fs=require('fs'),path=require('path');
const {JSDOM,VirtualConsole,ResourceLoader}=require('jsdom');
const WWW=path.join(__dirname,'../../app/src/main/assets/www');
let n=0,bad=0;const ok=(c,m,got)=>{n++;if(!c){bad++;console.error('FAIL: '+m+(got===undefined?'':'  → '+JSON.stringify(got)))}else console.log('ok  '+m)};
const errs=[],html=fs.readFileSync(WWW+'/index.html','utf8');
class Disk extends ResourceLoader{fetch(url){const f=path.join(WWW,decodeURIComponent(new URL(url).pathname));if(!f.startsWith(WWW)||!fs.existsSync(f))return Promise.reject(new Error('404 '+url));return Promise.resolve(fs.readFileSync(f))}}
const wait=ms=>new Promise(r=>setTimeout(r,ms));

/* Saved games when localStorage is full: the whole list goes to IndexedDB, the newest games stay in localStorage, a restart
   brings the whole list back, and a backup carries all of it. jsdom has no IndexedDB, so a small stand-in is used. */
const CAP=400000;/* characters of localStorage this test allows */
const mk=i=>({id:1e12+i,res:'1-0',pgn:'1. e4 e5 '+'x'.repeat(2000)+' '+i,date:i,rv:i<2?{key:'k',data:'y'.repeat(300000)}:undefined});
(async()=>{
 const idb={};/* the stand-in */
 let page=0;
 const open=async(keep)=>{
  const vc=new VirtualConsole();vc.on('jsdomError',e=>errs.push(String(e.message||e)));vc.on('error',e=>{if(!/WASM engine disabled/.test(String(e)))errs.push(String(e))});
  const dom=new JSDOM(html,{url:'http://localhost/index.html',runScripts:'dangerously',resources:new Disk(),pretendToBeVisual:true,virtualConsole:vc,
  beforeParse(w){
   const noop=new Proxy(function(){},{get:(t,k)=>k==='measureText'?()=>({width:10}):()=>noop,apply:()=>noop});
   w.HTMLCanvasElement.prototype.getContext=function(){return noop};w.HTMLCanvasElement.prototype.toDataURL=()=>'data:,';
   w.Image=class{set src(v){setTimeout(()=>this.onload&&this.onload(),0)}};
   w.matchMedia=()=>({matches:false,addEventListener(){},addListener(){}});
   w.AudioContext=undefined;w.fetch=()=>Promise.reject(new Error('offline'));
   w.Element.prototype.setPointerCapture=()=>{};w.Element.prototype.scrollIntoView=()=>{};
   if(keep)for(const k in keep)w.localStorage.setItem(k,keep[k]);
   const sets=w.Storage.prototype.setItem;
   w.Storage.prototype.setItem=function(k,v){let tot=0;for(let i=0;i<this.length;i++){const kk=this.key(i);if(kk!==k)tot+=kk.length+this.getItem(kk).length}if(tot+k.length+String(v).length>CAP){const e=new Error('quota');e.name='QuotaExceededError';throw e}return sets.call(this,k,v)};
   w.indexedDB={open(name){const rq={};setTimeout(()=>{const db={createObjectStore(){},close(){},transaction(){const tx={objectStore(){return{
     put(v,k){(idb[name]=idb[name]||{})[k]=v},
     get(k){const r={};setTimeout(()=>r.onsuccess&&r.onsuccess(),0);Object.defineProperty(r,'result',{get:()=>(idb[name]||{})[k]});return r}}}};
     setTimeout(()=>tx.oncomplete&&tx.oncomplete(),5);return tx}};
     rq.result=db;if(rq.onupgradeneeded)rq.onupgradeneeded();if(rq.onsuccess)rq.onsuccess()},0);return rq}};
   w.NativeApp=new Proxy({appVersion:()=>'test',battery:()=>'{"level":90,"charging":false}',systemDark:()=>false,menuState:()=>{},paste:()=>''},{get:(t,k)=>k in t?t[k]:()=>{}});
  }});
  const w=dom.window,ev=x=>w.eval(x);
  const t0=Date.now();while(!ev("typeof histLoad==='function'&&typeof NAV==='object'")){if(Date.now()-t0>20000)throw new Error('page did not start');await wait(20)}
  await wait(300);return{dom,w,ev};
 };
 let {w,ev}=await open();
 const games=[];for(let i=0;i<300;i++)games.unshift(mk(i));/* newest first, about 600 KB: more than the 400 KB allowed */
 w.__g=games;
 ok(ev('histWrite(__g)')===true,'a list that does not fit in localStorage is still saved');
 await wait(100);
 ok(ev('histRead().length')===300,'every game can be read back at once',ev('histRead().length'));
 const lsLen=JSON.parse(w.localStorage.getItem('cos_hist')).length;
 ok(lsLen>0&&lsLen<300,'localStorage keeps only the newest games that fit ('+lsLen+')');
 ok(JSON.parse(w.localStorage.getItem('cos_hist'))[0].id===games[0].id,'and the newest one is there');
 ok(Object.keys(idb).length===1&&JSON.parse(idb.cos_hist2.list).length===300,'IndexedDB holds the whole list');
 ok(JSON.parse(ev('histRaw()')).length===300,'a backup reads the whole list (histRaw)');
 const g2=ev('histRead()');g2.unshift(mk(999));ev('(a=>{window.__r=histWrite(a)})')&&0;w.__a=g2;
 ok(ev('histWrite(__a)')===true,'adding one more game works');await wait(50);
 ok(JSON.parse(idb.cos_hist2.list).length===301,'and the mirror follows');
 /* restart */
 const keep={};for(let i=0;i<w.localStorage.length;i++){const k=w.localStorage.key(i);keep[k]=w.localStorage.getItem(k)}
 ({w,ev}=await open(keep));
 await wait(300);
 ok(ev('histRead().length')===301,'after a restart the whole list is back',ev('histRead().length'));
 /* deleting down until it fits goes back to localStorage alone */
 w.__s=ev('histRead().slice(0,40)');
 ok(ev('histWrite(__s)')===true,'a short list is written again');await wait(50);
 ok(w.localStorage.getItem('cos_hist_over')===null&&JSON.parse(w.localStorage.getItem('cos_hist')).length===40,'and localStorage alone holds it');
 ok(JSON.parse(idb.cos_hist2.list).length===40,'the mirror is brought up to date');
 /* without IndexedDB a full storage still says so */
 ({w,ev}=await open());
 ev('indexedDB=undefined');w.indexedDB=undefined;w.__g=games;
 ok(ev('histWrite(__g)')===false,'with no IndexedDB, a list that does not fit is refused as before');
 ok(errs.length===0,'no page errors',errs.slice(0,3));
 console.log(bad?bad+' of '+n+' FAILED':n+' checks passed');process.exit(bad?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
