/* "Check for new games online" in a simulated page (jsdom), with stand-ins for Lichess and chess.com: off by default and
   silent while off; turned on, it counts what an import would add, without adding it; an import clears the count.
   Run: node tools/app-tests/newgames.js   (needs jsdom: npm i jsdom, or NODE_PATH pointing at it) */
const fs=require('fs'),path=require('path');
const {JSDOM,VirtualConsole,ResourceLoader}=require('jsdom');
const WWW=path.join(__dirname,'../../app/src/main/assets/www');
let bad=0;const ok=(c,m,got)=>{if(!c){bad++;console.error('FAIL: '+m+(got===undefined?'':'  → '+JSON.stringify(got)))}else console.log('ok  '+m)};
const errs=[],html=fs.readFileSync(WWW+'/index.html','utf8');
class Disk extends ResourceLoader{fetch(url){const f=path.join(WWW,decodeURIComponent(new URL(url).pathname));if(!f.startsWith(WWW)||!fs.existsSync(f))return Promise.reject(new Error('404 '+url));return Promise.resolve(fs.readFileSync(f))}}
const wait=ms=>new Promise(r=>setTimeout(r,ms));

/* the sites: alice on Lichess, bob on chess.com */
const now=Date.now(),H=36e5,asked=[];let offline=false;
const li=(id,at,more)=>({id,variant:'standard',speed:'blitz',status:'mate',winner:'black',createdAt:at-6e5,lastMoveAt:at,
 players:{white:{user:{name:'Zed'},rating:1500},black:{user:{name:'alice'},rating:1600}},moves:'f3 e5 g4 Qh4#',...more});
let liGames=[li('old00001',now-5*H)];
const pgn=(a,b)=>'[Event "Live Chess"]\n[White "'+a+'"]\n[Black "'+b+'"]\n[Result "0-1"]\n\n1. f3 e5 2. g4 Qh4# 0-1\n';
const cc=(n,at,rules='chess')=>({rules,url:'https://www.chess.com/game/live/'+n,time_class:'blitz',time_control:'300',end_time:Math.round(at/1000),pgn:pgn('bob','yan'+n),white:{username:'bob',result:'checkmated'},black:{username:'yan'+n,result:'win'}});
let ccGames=[cc(1,now-5*H)];
const month=new Date(now),MONTH=month.getUTCFullYear()+'/'+String(month.getUTCMonth()+1).padStart(2,'0');
function answer(url){
 if(url.includes('lichess.org'))return liGames.slice().reverse().map(g=>JSON.stringify(g)).join('\n')+'\n';
 if(url.endsWith('/archives'))return JSON.stringify({archives:['https://api.chess.com/pub/player/bob/games/2020/01','https://api.chess.com/pub/player/bob/games/'+MONTH]});
 return JSON.stringify({games:ccGames});
}

(async()=>{
 const vc=new VirtualConsole();vc.on('jsdomError',e=>errs.push(String(e.message||e)));vc.on('error',e=>{if(!/WASM engine disabled/.test(String(e)))errs.push(String(e))});
 const dom=new JSDOM(html,{url:'http://localhost/index.html',runScripts:'dangerously',resources:new Disk(),pretendToBeVisual:true,virtualConsole:vc,
  beforeParse(w){
   const noop=new Proxy(function(){},{get:(t,k)=>k==='measureText'?()=>({width:10}):k==='createLinearGradient'||k==='createRadialGradient'||k==='createPattern'?()=>({addColorStop(){}}):k==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):noop,set:()=>true,apply:()=>noop});
   w.HTMLCanvasElement.prototype.getContext=function(){return noop};w.HTMLCanvasElement.prototype.toDataURL=()=>'data:,';
   w.Image=class{set src(v){setTimeout(()=>this.onload&&this.onload(),0)}};
   w.matchMedia=()=>({matches:false,addEventListener(){},addListener(){}});
   w.AudioContext=undefined;w.TextDecoder=TextDecoder;
   w.fetch=url=>{
    if(!/lichess\.org|chess\.com/.test(url))return Promise.reject(new Error('offline'));
    asked.push(url);
    if(offline)return Promise.reject(new Error('Failed to fetch'));
    let sent=false;const value=new TextEncoder().encode(answer(url));
    return Promise.resolve({ok:true,status:200,body:{getReader:()=>({read:async()=>sent?{done:true}:(sent=true,{done:false,value})})}});
   };
   w.Element.prototype.setPointerCapture=()=>{};w.Element.prototype.scrollIntoView=()=>{};
  }});
 const w=dom.window,ev=x=>w.eval(x);
 const until=async(x,ms=20000)=>{const t=Date.now();while(!ev(x)){if(Date.now()-t>ms)throw new Error('timeout: '+x);await wait(20)}};
 await until("typeof NewGames==='object'&&typeof MG==='object'&&!!s");
 ev('rvTagOne=async()=>null');await wait(300);
 const $=q=>w.document.querySelector(q),click=q=>$(q).click();
 const row=name=>$('#mgPL [data-pl="'+name+'"] .mgnn').textContent;
 const count=()=>ev('GDB.all().length');
 /* both imported, then the clock of that import moved back, so that it is not "just now" */
 const age=()=>{for(const k of['cos_sync_li_alice','cos_sync_cc_bob']){const v=JSON.parse(w.localStorage.getItem(k));w.localStorage.setItem(k,JSON.stringify({...v,at:Date.now()-3*H}))}};
 ev('MG.show("players")');await wait(100);
 ok(!$('#mg [data-a="nc"]'),'with nobody imported from a site there is no switch');
 await ev(`Online.site('li','alice',100,()=>{},true)`);await ev(`Online.site('cc','bob',100,()=>{},false)`);
 ok(count()===2,'two players imported',count());
 age();asked.length=0;

 click('#mgTabs [data-t="list"]');click('#mgTabs [data-t="players"]');await wait(200);
 ok($('#mg [data-a="nc"]').getAttribute('aria-pressed')==='false'&&/Off/.test($('#mgNcS').textContent),'it is off unless turned on',$('#mgNcS').textContent);
 ok($('#mg [data-a="ncnow"]').disabled&&!asked.length&&!row('alice')&&!row('bob'),'and nothing is asked of any site',asked);

 /* games played since: one that counts on each site, beside what an import leaves out */
 liGames.push(li('new00001',now-H),li('var00001',now-H,{variant:'atomic'}));
 ccGames.push(cc(2,now-H),cc(3,now-H),cc(4,now-H,'chess960'));
 click('#mg [data-a="nc"]');await until('!NewGames.busy');await wait(50);
 ok($('#mg [data-a="nc"]').getAttribute('aria-pressed')==='true'&&w.localStorage.getItem('cos_newcheck')==='1','turned on, and kept');
 ok(row('alice')==='1 new'&&row('bob')==='2 new','each player says how many are new',[row('alice'),row('bob')]);
 ok(/New games found\. Checked at /.test($('#mgNcS').textContent)&&$('#mgTabs [data-t="players"]').classList.contains('mgdot'),'with the time, and a dot on the tab',$('#mgNcS').textContent);
 ok(count()===2,'looking adds no game',count());
 ok(asked.length===3&&asked.some(u=>/moves=false/.test(u)&&/since=/.test(u))&&!asked.some(u=>/2020\/01/.test(u)),'only what is needed is asked for',asked);
 const allowed=/^https:\/\/api\.chess\.com\/pub\/player\/[a-z0-9_-]{1,40}\/games\/(archives|\d{4}\/\d{2})$|^https:\/\/lichess\.org\/api\/games\/user\/[A-Za-z0-9_-]{1,40}(\?[A-Za-z0-9=&,]{0,300})?$/;
 ok(asked.every(u=>allowed.test(u)),'addresses the Android side accepts',asked);

 asked.length=0;click('#mgTabs [data-t="list"]');click('#mgTabs [data-t="players"]');await wait(200);
 ok(!asked.length&&row('bob')==='2 new','within the hour it does not ask again, and remembers',asked);

 offline=true;click('#mg [data-a="ncnow"]');await until('!NewGames.busy');await wait(50);
 ok(/Could not check/.test($('#mgNcS').textContent)&&row('bob')==='2 new','Check now without a connection says so and keeps what was known',$('#mgNcS').textContent);
 offline=false;

 click('#mg [data-pl="bob"]');
 ok($('#mg .mgnew [data-a="upd"] .mgnn').textContent==='2 new','their page says it on the button');
 /* an older game of the month that the first import did not take: only the new ones are brought */
 ccGames.unshift(cc(9,now-80*H));
 click('#mg [data-a="upd"]');await until('!Online.busy');await wait(100);
 ok(count()===4,'the button brings the new games, and no older ones',count());
 ok($('#mg .mgnew [data-a="upd"] .mgnn').textContent==='','the count is gone after the import');

 click('#mgTabs [data-t="players"]');click('#mgTabs [data-t="players"]');
 if(!$('#mg [data-a="nc"]')){ev('window.__back()')}
 click('#mg [data-a="nc"]');await wait(50);
 ok(/Off/.test($('#mgNcS').textContent)&&!row('alice')&&!$('#mgTabs [data-t="players"]').classList.contains('mgdot'),'turned off, the counts go',[row('alice'),$('#mgNcS').textContent]);
 asked.length=0;ev('NewGames.check(true)');await wait(100);
 ok(!asked.length,'and nothing is asked again');

 ok(!errs.length,'no errors in the page',errs);
 console.log(bad?bad+' checks FAILED':'all checks passed');process.exit(bad?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
