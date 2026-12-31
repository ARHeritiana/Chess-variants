/* Navigation (start.js) in a simulated page (jsdom): the five tabs, the board button, the board screen and its back
   arrow, and going back to the tab a puzzle, lesson or review was opened from. Layout is not checked.
   Run: node tools/app-tests/nav-ui.js   (needs jsdom, or NODE_PATH pointing at it) */
const fs=require('fs'),path=require('path');
const {JSDOM,VirtualConsole,ResourceLoader}=require('jsdom');
const WWW=path.join(__dirname,'../../app/src/main/assets/www');
let n=0,bad=0;const ok=(c,m,got)=>{n++;if(!c){bad++;console.error('FAIL: '+m+(got===undefined?'':'  → '+JSON.stringify(got)))}else console.log('ok  '+m)};
const errs=[],html=fs.readFileSync(WWW+'/index.html','utf8');
class Disk extends ResourceLoader{fetch(url){const f=path.join(WWW,decodeURIComponent(new URL(url).pathname));if(!f.startsWith(WWW)||!fs.existsSync(f))return Promise.reject(new Error('404 '+url));return Promise.resolve(fs.readFileSync(f))}}
const wait=ms=>new Promise(r=>setTimeout(r,ms));

(async()=>{
 const vc=new VirtualConsole();vc.on('jsdomError',e=>errs.push(String(e.message||e)));vc.on('error',e=>{if(!/WASM engine disabled/.test(String(e)))errs.push(String(e))});
 const dom=new JSDOM(html,{url:'http://localhost/index.html',runScripts:'dangerously',resources:new Disk(),pretendToBeVisual:true,virtualConsole:vc,
  beforeParse(w){
   const noop=new Proxy(function(){},{get:(t,k)=>k==='measureText'?()=>({width:10}):k==='createLinearGradient'||k==='createRadialGradient'||k==='createPattern'?()=>({addColorStop(){}}):k==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):noop,set:()=>true,apply:()=>noop});
   w.HTMLCanvasElement.prototype.getContext=function(){return noop};w.HTMLCanvasElement.prototype.toDataURL=()=>'data:,';
   /* the board as a 560-pixel square at the top left, so that taps land on squares */
   w.HTMLCanvasElement.prototype.getBoundingClientRect=()=>({left:0,top:0,width:560,height:560,right:560,bottom:560});
   w.Image=class{set src(v){setTimeout(()=>this.onload&&this.onload(),0)}};
   w.matchMedia=()=>({matches:false,addEventListener(){},addListener(){}});
   w.AudioContext=undefined;w.fetch=()=>Promise.reject(new Error('offline'));w.scrollTo=()=>{};
   w.Element.prototype.setPointerCapture=()=>{};w.Element.prototype.scrollIntoView=()=>{};
  }});
 const w=dom.window,ev=x=>w.eval(x);
 const until=async(x,ms=20000)=>{const t=Date.now();while(!ev(x)){if(Date.now()-t>ms)throw new Error('timeout: '+x);await wait(20)}};
 await until("typeof NAV==='object'&&!!s");
 await wait(500);
 const $=q=>w.document.querySelector(q),click=q=>$(q).click(),shown=q=>!!$(q)&&!$(q).closest('[hidden]');
 const at=()=>ev('NAV.on')?ev('NAV.tab'):'board',tab=t=>click('#tabs [data-t="'+t+'"]'),back=()=>ev('window.__back()');

 ok(at()==='new'&&shown('#tabs')&&!shown('#cont'),'the app opens on Play, with the tabs, and nothing to continue',at());
 ok(back()===false,'Back on Play leaves the app');
 for(const t of['pz','learn','lib','set']){tab(t);ok(at()===t&&shown('#p_'+t)&&!shown('#p_new')&&$('#tabs [data-t="'+t+'"]').getAttribute('aria-current')==='page','the '+t+' tab')}
 ok(back()===true&&at()==='new','Back on another tab goes to Play',at());

 /* the side menu of variants */
 const vd=()=>w.document.querySelectorAll('#vd [data-w]');
 click('#bsw');ok(shown('#vd')&&vd().length===ev('Object.keys(MODES).length'),'the button lists every game in a side menu',vd().length);
 ok(back()===true&&!shown('#vd')&&at()==='new','Back closes it');
 click('#bsw');click('#vd [data-w="cyl"]');
 ok(ev('sM')==='cyl'&&/Cylinder/.test($('#bsw').textContent)&&!shown('#vd'),'a variant is picked');
 click('#bsw');ok($('#vd .on').dataset.w==='cyl','and marked');click('#vsc');ok(!shown('#vd'),'a tap beside the menu closes it');
 tab('lib');ok(!shown('#mgOpen'),'a variant has no players or stats');
 click('#bsw');click('#vd [data-w="flat"]');ok(ev('sM')==='flat'&&shown('#mgOpen'),'Classical has them');

 /* a game: Start, back arrow, Continue */
 tab('new');ev("sO='h';stg()");click('#ng');await wait(50);
 ok(at()==='board'&&!shown('#tabs'),'Start game shows the board, without the tabs',at());
 ev("doMove(moves.find(m=>sq(m.fx,m.fy)+sq(m.tx,m.ty)==='e2e4'))");await wait(50);
 click('#mn');ok($('#menu').classList.contains('open')&&shown('#p_game')&&at()==='board','the ⋯ button opens this game’s actions');
 ok(back()===true&&!$('#menu').classList.contains('open')&&at()==='board','Back closes them');
 click('#bk');ok(at()==='new'&&shown('#cont')&&/Continue your game/.test($('#cont').textContent),'the back arrow returns to Play, which offers the game again',$('#cont').textContent);
 click('#cont');ok(at()==='board'&&ev('sans.length')===1,'Continue goes back to it');
 back();ok(at()==='new','Back on the board goes to the tabs');

 /* full screens go back to the tab they came from */
 tab('learn');click('#lnL button');await wait(50);
 ok(at()==='board'&&ev('LN.on'),'a lesson takes the board');
 click('#bk');await wait(20);ok(!ev('LN.on')&&at()==='learn','and closes back to Learn',at());
 tab('learn');click('#opOpen');await wait(50);
 ok(at()==='board'&&ev('OPG.on'),'the opening pages take the board');
 back();await wait(20);ok(!ev('OPG.on')&&at()==='learn','and close back to Learn',at());
 tab('pz');click('#pzOpen');await until('PZ.on&&!!PZ.cur');
 ok(at()==='board','a puzzle takes the board');
 click('#bk');await wait(20);ok(!ev('PZ.on')&&at()==='pz','and closes back to Puzzles',at());

 /* saved games: a tap reviews, ⋯ has the rest */
 ev("window.__ng=1");tab('lib');ev(`importGame('[White "a"]\\n[Black "b"]\\n\\n1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0')`);await wait(300);
 ev('NAV.show("lib")');
 const row=$('#hl .hr');
 ok(!!row&&row.querySelector('.hm').dataset.a==='r'&&!row.querySelector('.hx'),'a saved game is one button, with the rest in its menu');
 row.querySelector('.hmore').click();const acts=()=>[...w.document.querySelectorAll('#hold button[data-n]')].map(b=>b.textContent).join(' · ');ok(/Open on the board.*Copy PGN.*Delete/.test(acts()),'⋯ opens the game’s menu: Open, Copy and Delete',acts());ev('Hold.close()');
 row.querySelector('.hm').click();await until('RV.on',20000);
 ok(at()==='board','its review takes the board');
 ev("window.__back()");await wait(50);
 ok(!ev('RV.on')&&at()==='lib','and closes back to Games',at());

 /* My games from its tab */
 click('#mgOpen');await wait(50);ok(ev('MG.on')&&!!$('#mgTabs [data-t="stats"]'),'My games opens, with My stats among its tabs');
 click('#mgX');await wait(20);ok(!ev('MG.on')&&at()==='lib','and closes back to Games',at());

 /* a full screen opened from the board comes back to the board */
 tab('new');click('#cont');click('#mn');click('#rvg');await until('RV.on');
 $('#rvX').click();await wait(20);ok(!ev('RV.on')&&at()==='board','a review opened from the board closes back to it',at());

 /* Fischer random: picked in the side menu, its start position chosen on the Play tab */
 click('#bk');await wait(20);tab('new');click('#bsw');click('#vd [data-w="frc"]');
 ok(ev('sM')==='frc'&&shown('#f960box')&&$('#g_m').style.display==='none'&&$('#g_s').style.display!=='none','Fischer random shows the start position, with Stockfish but no Maia');
 $('#f960n').value='284';$('#f960n').dispatchEvent(new w.Event('input'));
 ok(ev('sN')===284&&/Position 284/.test($('#f960c').textContent),'a start number is taken',$('#f960c').textContent);
 tab('learn');ok($('#xpOpen').parentNode.hidden,'no opening tools under Fischer random');
 tab('pz');ok($('#pzOpen').disabled,'and no puzzle set');
 tab('new');click('#ng');await wait(50);if(ev('NAV.on'))click('#ng');await wait(50);
 ok(at()==='board'&&ev('mode')==='frc'&&ev('f960Number(s.b)')===284&&/number 284/.test($('#info').textContent),'the game starts from it',[at(),ev('mode')]);

 ok(!errs.length,'no page errors',errs.slice(0,3));
 console.log(bad?bad+' of '+n+' checks failed':n+' checks passed');process.exit(bad?1:0);
})().catch(e=>{console.error(e);console.error(errs.slice(0,5));process.exit(1)});
