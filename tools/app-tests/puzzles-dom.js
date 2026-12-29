/* The puzzle screen and "My mistakes" in a simulated page (jsdom): moves are tapped on the board through the
   app's own pointer handlers. Layout is not checked here (jsdom has none): puzzles-e2e.js does that in Chromium.
   Run: node tools/app-tests/puzzles-dom.js   (needs jsdom: npm i jsdom, or NODE_PATH pointing at it) */
const fs=require('fs'),path=require('path');
const {JSDOM,VirtualConsole,ResourceLoader}=require('jsdom');
const WWW=path.join(__dirname,'../../app/src/main/assets/www');
const ok=(c,m)=>{if(!c){console.error('FAIL: '+m);process.exitCode=1}else console.log('ok  '+m)};
const errs=[];
const vc=new VirtualConsole();vc.on('jsdomError',e=>errs.push(String(e.message||e)));vc.on('error',e=>{if(!/WASM engine disabled/.test(String(e)))errs.push(String(e))});/* jsdom has no WebAssembly loader: the JS engine plays */
const html=fs.readFileSync(WWW+'/index.html','utf8');
/* the app's files from disk, as if served at http://localhost/ */
class Disk extends ResourceLoader{fetch(url,opt){const f=path.join(WWW,decodeURIComponent(new URL(url).pathname));if(!f.startsWith(WWW)||!fs.existsSync(f))return Promise.reject(new Error('404 '+url));return Promise.resolve(fs.readFileSync(f))}}
const dom=new JSDOM(html,{url:'http://localhost/index.html',runScripts:'dangerously',resources:new Disk(),pretendToBeVisual:true,virtualConsole:vc,
 beforeParse(w){
  const noop=new Proxy(function(){},{get:(t,k)=>k==='measureText'?()=>({width:10}):k==='createLinearGradient'||k==='createRadialGradient'||k==='createPattern'?()=>({addColorStop(){}}):k==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):noop,set:()=>true,apply:()=>noop});
  w.HTMLCanvasElement.prototype.getContext=function(){return noop};
  w.HTMLCanvasElement.prototype.toDataURL=()=>'data:,';
  w.Image=class{set src(v){setTimeout(()=>this.onload&&this.onload(),0)}};
  w.matchMedia=()=>({matches:false,addEventListener(){},addListener(){}});
  w.AudioContext=undefined;w.fetch=()=>Promise.reject(new Error('offline'));
  w.Element.prototype.setPointerCapture=()=>{};
 }});
const w=dom.window,ev=x=>w.eval(x),wait=ms=>new Promise(r=>setTimeout(r,ms));
const until=async(x,ms=8000)=>{const t=Date.now();while(!ev(x)){if(Date.now()-t>ms)throw new Error('timeout: '+x);await wait(20)}};
(async()=>{
 await until("typeof pzOpen==='function'&&typeof s!=='undefined'&&s");
 const cv=w.document.getElementById('cv');cv.getBoundingClientRect=()=>({left:0,top:0,width:560,height:560,right:560,bottom:560});
 const ptr=(t,x,y)=>{const e=new w.MouseEvent(t,{clientX:x,clientY:y,bubbles:true,button:0});Object.defineProperty(e,'pointerId',{value:1});Object.defineProperty(e,'pointerType',{value:'touch'});cv.dispatchEvent(e)};
 const tap=(x,y)=>{const f=ev('flipped()'),dx=f?7-x:x,dy=f?7-y:y,X=28+(dx+.5)*66,Y=28+(dy+.5)*66;ptr('pointerdown',X,Y);ptr('pointerup',X,Y)};
 const sq=u=>['abcdefgh'.indexOf(u[0]),8-+u[1]];
 const play=async u=>{const a=sq(u),c=sq(u.slice(2));tap(a[0],a[1]);tap(c[0],c[1]);if(u[4]){await until("!!document.querySelector('#pkp button')");w.document.querySelector('#pkp button[title="'+{q:'Queen',r:'Rook',b:'Bishop',n:'Knight'}[u[4]]+'"]').click()}await wait(30)};
 const click=id=>w.document.getElementById(id).click();
 const solve=async()=>{while(!ev('PZ.done')){await until('PZ.done||(!PZ.busy&&pzPos().t===PZ.side)');if(ev('PZ.done'))break;await play(ev('PZ.cur.sol[PZ.i]'))}};
 ev("localStorage.clear();vsAI=false;newGame()");await play('e2e4');const g0=ev('fen()+"|"+mode+"|"+sans.join()');
 ev("openMenu('new')");ok(/Puzzles/.test(ev("document.getElementById('pzOpen').textContent")),'menu has Puzzles');
 ok(ev("document.getElementById('pzSec').parentNode.id")==='p_pz','Puzzles has its own tab');
 click('pzOpen');await until('PZ.on&&PZ.cur&&!PZ.busy');
 ok(ev("!document.getElementById('pz').hidden&&document.body.classList.contains('pzm')&&!document.getElementById('menu').classList.contains('open')"),'puzzle panel open, menu closed');
 ok(ev('PZ.i===1&&pzPos().t===PZ.side'),'the opponent\'s first move is played, solver to move');
 ok(ev("flipped()===(PZ.side==='b')"),'solver\'s side at the bottom');
 const r0=ev('pzRating(PZ.cur.m)');
 const wrong=ev("(()=>{const P=pzPos(),w=PZ.cur.sol[PZ.i];const m=pzMoves().find(m=>pzUci(P,m)!==w&&!pzWith(PZ.cur.m,()=>{const Q=apply(P,m);return !legal(Q).length&&check(Q,Q.t==='w')}));return pzUci(P,m)})()");
 await play(wrong);
 ok(ev('PZ.failed&&PZ.bad!==null'),'wrong move marked');
 ok(ev('pzRating(PZ.cur.m)')<r0,'rating fell after a wrong move ('+r0+' -> '+ev('pzRating(PZ.cur.m)')+')');
 await until('!PZ.busy&&PZ.bad===null');ok(ev('PZ.k===PZ.P.length-1&&pzPos().t===PZ.side'),'wrong move taken back');
 click('pzHint');ok(ev('!!PZ.mark&&!PZ.arrow'),'first hint marks the piece');
 click('pzHint');ok(ev('!!PZ.arrow&&!PZ.mark'),'second hint draws the arrow');
 ok(ev("document.getElementById('pzHint').disabled"),'no third hint');
 await solve();ok(ev('PZ.done'),'puzzle solved by tapping');
 ok(ev('pzRating(PZ.cur.m)')<r0,'a failed puzzle is not rated twice');
 click('pzNext');await until('PZ.cur&&!PZ.busy&&!PZ.done');
 const r1=ev('pzRating(PZ.cur.m)'),pm=ev('PZ.cur.m');await solve();
 ok(ev('pzRating("'+pm+'")')>r1,'rating rose after a clean solve ('+r1+' -> '+ev('pzRating("'+pm+'")')+')');
 ok(/Solved/.test(ev("document.getElementById('pzC').textContent")),'card says solved');
 click('pzNext');await until('PZ.cur&&!PZ.busy');
 click('pzSol');await until('PZ.done&&!PZ.solving',20000);ok(ev('PZ.i===PZ.cur.sol.length'),'Solution plays the whole line');
 click('pzRetry');await until('PZ.cur&&!PZ.busy&&!PZ.done');ok(ev('PZ.i===1&&PZ.k===1'),'Retry starts the puzzle again');
 /* the set list only offers the surface picked for Play (and My mistakes): each variant is picked first */
 const sets=()=>ev("[...document.querySelectorAll('.pzo')].map(b=>b.dataset.k).join()");
 for(const k of['cyl','bs','ba','flat']){
  if(ev('PZ.on'))click('pzX');
  ev("setWorld('"+k+"')");ev("openMenu('new')");click('pzOpen');await until('PZ.on&&PZ.cur&&!PZ.busy');
  ok(ev('PZ.cur.m')===k&&ev('mode')==='flat',k+' puzzle loaded, the game\'s surface untouched');
  click('pzSet');ok(ev("!document.getElementById('pzL').hidden&&document.getElementById('pzA').hidden"),'set list replaces the buttons');
  ok(sets()===(k==='flat'?'flat,you,mine':k+',mine'),k+' offers its own puzzles (and For you on Classical) and My mistakes ('+sets()+')');
  w.document.querySelector('.pzo[data-k="'+k+'"]').click();await until('PZ.cur&&!PZ.busy');
  await solve();ok(ev('PZ.done'),k+' puzzle solved by tapping');
 }
 // For you: themed Classical puzzles, loaded on first use
 click('pzX');ev("setWorld('flat');openMenu('new')");click('pzYouGo');await until('PZ.on&&PZ.cur&&PZ.cur.theme&&!PZ.busy');
 ok(ev("PZ.cur.m==='flat'&&/For you/.test(document.getElementById('pzC').textContent)"),'a For you puzzle, named by its theme ('+ev('PZ.cur.theme')+')');
 await solve();ok(ev('PZ.done'),'For you puzzle solved by tapping');
 click('pzFlip');ok(ev("flipped()===(PZ.side==='w')"),'Flip board');
 ok(ev('w=__back()')&&!ev('PZ.on'),'Back closes the puzzles');
 ok(ev('fen()+"|"+mode+"|"+sans.join()')===g0,'the game in progress is unchanged');
 // My mistakes from a reviewed game (built-in engine review on Cylinder, fast quality)
 ev("mode='cyl';vsAI=false;newGame()");
 for(const u of['f2f3','e7e5','g2g4','d8h4'])await play(u);
 ev("RV.q=0;openReview()");await until('RV.data',90000);
 ev("setWorld('cyl')");/* My mistakes lists the picked surface's */
 const n=ev('pzMine().length');ok(n>=1,'mistakes saved from the review ('+n+': '+ev("pzMine().map(x=>x.ps+' '+['','','','?!','?','??'][x.g]).join(', ')")+')');
 ev("RV.on&&closeReview();openReview()");await until('RV.data');ok(ev('pzMine().length')===n,'reviewing again adds no duplicates');
 ev('closeReview()');
 ev("openMenu('new')");ok(/saved|due/.test(ev("document.getElementById('pzMineGo').textContent")),'menu shows the saved mistakes: '+ev("document.getElementById('pzMineGo').textContent"));
 click('pzMineGo');await until('PZ.on');await wait(50);
 ok(/Nothing due/.test(ev("document.getElementById('pzC').textContent")),'new mistakes wait before they come back');
 click('pzNext');await until('PZ.cur&&PZ.cur.mine');
 ok(ev('PZ.cur.m')==='cyl'&&ev('pzPos().t===PZ.side'),'a mistake loads on its own surface, you to move');
 await play(ev('PZ.cur.sol[0]'));await until('PZ.done');
 ok(ev('pzMine().find(x=>x.id===PZ.cur.id).due')>Date.now()+12*36e5,'a solved mistake is scheduled for later');
 ev("(()=>{const a=pzMine();a.forEach(x=>x.due=0);pzMineW(a)})()");click('pzNext');await until('PZ.cur&&PZ.cur.mine');
 ok(true,'a due mistake is offered');
 const alt=ev("(()=>{const P=pzPos();return pzMoves().map(m=>pzUci(P,m)).find(u=>u!==PZ.cur.sol[0])})()");
 await play(alt);await until('!PZ.busy',15000);
 ok(ev('PZ.done')||ev('PZ.failed'),'another move is checked by the engine: '+(ev('PZ.done')?'accepted as just as good':'not good enough'));
 click('pzX');
 if(ev("typeof lnOpen==='function'")){/* a lesson and the puzzles never show at once (learn.js) */
  const g1=ev("fen()+'|'+mode+'|'+sans.join()");click('pzOpen');await until('PZ.on&&PZ.cur&&!PZ.busy');
  ev("lnOpen('lesson',0)");ok(ev("LN.on&&!PZ.on&&document.getElementById('pz').hidden&&!document.body.classList.contains('pzm')"),'opening a lesson closes the puzzles');
  click('pzOpen');await until('PZ.on&&PZ.cur&&!PZ.busy');ok(ev("PZ.on&&!LN.on&&!document.body.classList.contains('lnm')"),'opening the puzzles closes the lesson');
  if(ev("typeof openExplorer==='function'")){
   click('xpOpen');ok(ev("!!BX&&!PZ.on&&document.getElementById('pz').hidden"),'opening the explorer closes the puzzles');
   click('pzOpen');await until('PZ.on&&PZ.cur&&!PZ.busy');ok(ev("PZ.on&&!BX&&!document.body.classList.contains('exm')"),'opening the puzzles closes the explorer');
  }
  click('pzX');ok(ev("fen()+'|'+mode+'|'+sans.join()")===g1,'the game is still unchanged');
 }
 ok(!errs.length,'no page errors'+(errs.length?': '+errs.join(' | '):''));
 w.close();process.exit(process.exitCode||0);
})().catch(e=>{console.error('FAIL',e.message);console.error(errs.join('\n'));process.exit(1)});
