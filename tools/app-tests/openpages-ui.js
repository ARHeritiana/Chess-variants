/* The coordinates drill and the opening pages in a simulated page (jsdom): open from Learn, tap squares, open an
   opening, switch between its setup and moves, go to its lesson, positions, drill and the explorer and come back.
   Layout is not checked. Run: node tools/app-tests/openpages-ui.js   (needs jsdom, or NODE_PATH pointing at it) */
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
 await until("typeof NAV==='object'&&typeof OPG==='object'&&!!s");
 await wait(500);
 const $=q=>w.document.querySelector(q),click=q=>$(q).click(),shown=q=>!!$(q)&&!$(q).closest('[hidden]');
 const row=(box,re)=>[...w.document.querySelectorAll(box+' button')].find(b=>re.test(b.textContent));
 /* tap square i (0 = a8) as seen with White at the bottom */
 const tap=(i,flip)=>{const x=flip?7-i%8:i%8,y=flip?7-(i>>3):i>>3,e=new w.MouseEvent('pointerdown',{clientX:28+(x+.5)*63,clientY:28+(y+.5)*63,button:0,bubbles:true});$('#cv').dispatchEvent(e)};

 ev("openMenu('learn')");await wait(100);
 const game0=ev('JSON.stringify(s)');

 /* ───── the drill ───── */
 ok(/Coordinates drill/.test($('#cdOpen').textContent),'the Learn tab offers the coordinates drill');
 click('#cdOpen');ok(ev('CD.on')&&shown('#cd'),'it opens');
 click('#cdGo');ok(ev('CD.run')&&/^[a-h][1-8]$/.test($('#cdSq').textContent),'a square is named',$('#cdSq').textContent);
 tap(ev('CD.target'));ok(ev('CD.score')===1,'tapping it on the board scores',ev('[CD.score,CD.miss]'));
 tap((ev('CD.target')+9)%64);ok(ev('CD.miss')===1,'another square is a miss');
 click('#cdGo');click('#cdSide [data-v="b"]');click('#cdGo');
 tap(ev('CD.target'),true);ok(ev('CD.score')===1&&ev('flipped()'),'from Black’s side too',ev('[CD.score,CD.miss]'));
 ev('window.__back()');ok(!ev('CD.on')&&!shown('#cd')&&ev('JSON.stringify(s)')===game0,'Back closes it and the game is as it was');

 /* ───── the pages ───── */
 ev("openMenu('learn')");click('#opOpen');
 ok(ev('OPG.on')&&shown('#opList')&&/After 1\.e4/.test($('#opRows').textContent),'the list of openings opens');
 const q=$('#opQ');q.value='najdorf';q.dispatchEvent(new w.Event('input'));
 ok(!!row('#opRows',/Najdorf/),'search finds the Najdorf');
 q.value='';q.dispatchEvent(new w.Event('input'));
 row('#opRows',/^Italian Game/).click();
 await until('!!OPG.setup&&typeof OPEN_GAMES!=="undefined"');await wait(50);
 const text=()=>$('#opPage').textContent;
 ok(ev('OPG.view')==='setup'&&shown('#opSee'),'a page starts on the typical setup');
 ok(/Pawn structure/.test(text())&&/Pawn breaks/.test(text())&&/Plans/.test(text())&&/Traps/.test(text()),'with structure, breaks, plans and traps',text().slice(0,300));
 ok(text().indexOf('The setup')<text().indexOf('Practise the main lines')&&!$('#opPage details').open,'the lines come last, folded away');
 ok(ev('opgPos().b.filter(Boolean).length')>20,'the board shows that position');
 click('#opSee [data-v="moves"]');ok(ev('OPG.view')==='moves'&&ev('OPG.k===OPG.own&&OPG.own>0&&OPG.own<OPG.M.length'),'or the opening’s own moves',ev('[OPG.view,OPG.k,OPG.own,OPG.M.length]'));
 ev('BX.go("p")');ok(ev('OPG.k===OPG.own-1'),'which step',ev('[OPG.k,OPG.own]'));
 click('#opSee [data-v="setup"]');

 row('#opTraps',/Fried Liver/).click();ok(ev('LN.on')&&!ev('OPG.on'),'a trap lesson opens from the page');
 click('#lnX');ok(!ev('LN.on')&&ev('OPG.on')&&ev('OPG.name')==='Italian Game','and Close comes back to it');
 await until("!!OPG.setup&&document.querySelector('#opTraps').textContent.includes('Positions from real games')");
 row('#opTraps',/Positions from real games/).click();ok(ev('PZ.on&&!!PZ.list')&&shown('#pz')&&/Position/.test($('#pzC').textContent),'its positions open in the puzzle screen');
 const r0=ev('pzRating("flat")');await until('!PZ.busy');
 ev('pzTry(pzFind(pzPos(),PZ.cur.sol[PZ.i],"flat"))');await until('!PZ.busy');
 click('#pzNext');ok(ev('PZ.list.i')===1&&ev('pzRating("flat")')===r0,'the next one follows, and the rating is not touched');
 click('#pzX');ok(!ev('PZ.on')&&ev('OPG.on')&&ev('OPG.name')==='Italian Game','Close comes back to the page');

 await until('!!OPG.setup');$('#opPage details').open=true;
 row('#opPage',/Save for White/).click();ok(/Added|longer/.test($('#opMsg').textContent),'its lines can be saved to the repertoire',$('#opMsg').textContent);
 row('#opPage',/Drill as Black/).click();ok(ev('RP.on&&!!RP.temp')&&/Opening drill/.test($('#rpT').textContent),'or drilled');
 const saved=ev('localStorage.getItem("cos_rep")');
 ev('window.__back()');ok(!ev('RP.on')&&ev('OPG.on')&&ev('OPG.name')==='Italian Game','Back comes back to the page');
 ok(ev('localStorage.getItem("cos_rep")')===saved,'and the drill saved nothing');

 /* ───── stepping through ───── */
 ev('opgShow("Sicilian Defense")');await until('!!OPG.setup&&!!OPG.game');
 const cur=()=>{const c=$('#ml .pl.cur');return c?+c.dataset.x:0},cap=()=>$('#opCap').textContent,tab=()=>$('#opSee button.on').dataset.v;
 ok(tab()==='setup'&&cur()===24&&ev('OPG.M.length')>24,'the Sicilian opens on its setup, at move 12 of a game that goes on',[tab(),cur(),ev('OPG.M.length')]);
 ok(!$('#vp').disabled&&!$('#vn').disabled&&!$('#vf').disabled,'with the arrows usable');
 ok($('#ml .opgEnd').nextElementSibling.textContent==='2.'&&$('#ml .pl.opgAt').dataset.x==='24','a bar after 1.e4 c5 and a mark on the setup’s move');
 click('#vp');ok(ev('OPG.k')===23&&tab()==='moves'&&/lichess\.org/.test(cap()),'a step back leaves the setup',[ev('OPG.k'),cap()]);
 click('#vn');ok(ev('OPG.k')===24&&tab()==='setup'&&/typical position/.test(cap()),'and forward comes back to it');
 click('#vf');click('#vn');ok(ev('OPG.k')===1&&cur()===1,'from the start, move by move');
 click('#opSee [data-v="moves"]');ok(ev('OPG.k')===2,'Opening moves goes to the end of the opening’s own moves');
 click('#vn');ok(ev('OPG.k')===3,'and the game goes on from there');
 click('#vl');ok(ev('OPG.k===OPG.M.length')&&$('#vn').disabled&&!!$('#ml .rz'),'to the end of the game, with its result');
 click('#opSee [data-v="setup"]');ok(ev('OPG.k')===24,'Typical setup goes back to move 12');
 ev('opgShow("Pterodactyl Defense")');await until('!!OPG.setup');await wait(50);
 ok(ev('OPG.at')===-1&&tab()==='setup'&&!$('#vn').hidden,'a setup off the game’s path is shown on its own');
 click('#vp');ok(tab()==='moves','and an arrow goes back to the game');
 ev('opgShow("Italian Game")');

 await until('!!OPG.setup');row('#opPage',/Open in the explorer/).click();
 ok(ev('XP.on')&&ev('XP.k')>0&&!ev('OPG.on'),'the explorer opens on the opening’s position');
 ok(!!$('#xpN .opgGo'),'and its card leads back to the page');
 click('#xpN .opgGo');ok(ev('OPG.on')&&/Italian/.test(ev('OPG.name'))&&!ev('XP.on'),'which it does',ev('OPG.name'));

 ev('opgShow("Sicilian Defense: Najdorf Variation")');await until('!!OPG.setup');
 ev('window.__back()');ok(ev('OPG.name')==='Sicilian Defense','Back goes from a variation to its opening');
 ev('window.__back()');ok(ev('OPG.on')&&!ev('OPG.name')&&shown('#opList'),'then to the list');
 ev('window.__back()');ok(!ev('OPG.on')&&!shown('#op')&&ev('JSON.stringify(s)')===game0&&ev('!document.body.classList.contains("exm")'),'then closes, leaving the game as it was');
 ok(!errs.length,'no errors on the page',errs.slice(0,5));
 console.log(bad?bad+' of '+n+' checks failed':n+' checks passed');process.exit(bad?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
