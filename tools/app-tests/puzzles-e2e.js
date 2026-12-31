/* End-to-end test of the puzzle screen and "My mistakes" in Chromium.
   Run: node tools/app-tests/puzzles-e2e.js [screenshot dir]   (needs Playwright with Chromium; screenshots stay local, never commit them) */
const {chromium}=require('playwright-core'),http=require('http'),fs=require('fs'),path=require('path');
const SP=process.argv[2]||null,WWW=path.join(__dirname,'../../app/src/main/assets/www');
const MIME={'.html':'text/html','.js':'application/javascript','.css':'text/css','.wasm':'application/wasm','.woff2':'font/woff2','.json':'application/json'};
const srv=http.createServer((q,r)=>{if(q.url==='/favicon.ico'){r.writeHead(204);return r.end()}const f=path.join(WWW,path.normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^([/\\])+/,''));
 if(!f.startsWith(WWW)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}
 r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)});
const ok=(c,m)=>{if(!c){console.error('FAIL: '+m);process.exitCode=1}else console.log('ok  '+m)};
(async()=>{
 await new Promise(r=>srv.listen(8767,r));
 const b=await chromium.launch({channel:'chrome'});
 const errs=[];
 for(const vp of[{width:360,height:740},{width:412,height:915},{width:1280,height:800}]){
  const ctx=await b.newContext({bypassCSP:true,viewport:vp,deviceScaleFactor:2});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text())});
  await p.goto('http://localhost:8767/index.html');await p.waitForTimeout(500);
  const ev=x=>p.evaluate(x),tag=vp.width+'x'+vp.height;
  const tap=async(x,y)=>{const r=await p.evaluate(([x,y])=>{const R=cv.getBoundingClientRect(),k=R.width/560,f=flipped(),dx=f?7-x:x,dy=f?7-y:y;return[R.left+(28+(dx+.5)*66)*k,R.top+(28+(dy+.5)*66)*k]},[x,y]);await p.mouse.click(r[0],r[1])};
  const sq=u=>['abcdefgh'.indexOf(u[0]),8-+u[1]];
  const play=async u=>{const a=sq(u),c=sq(u.slice(2));await tap(a[0],a[1]);await tap(c[0],c[1]);if(u[4]){await p.waitForSelector('#pkp button');await p.click('#pkp button[title="'+{q:'Queen',r:'Rook',b:'Bishop',n:'Knight'}[u[4]]+'"]')}};
  const noOverflow=async w=>{const o=await ev('document.documentElement.scrollWidth-window.innerWidth');ok(o<=0,tag+' no horizontal overflow '+w+' ('+o+')')};
  /* the game's own board sits on another tab, so its moves are made directly */
  const playG=u=>ev('(()=>{const m=moves.find(x=>sq(x.fx,x.fy)+sq(x.tx,x.ty)==="'+u+'");doMove(m)})()');
  // the game in progress before the puzzles
  await ev('vsAI=false;newGame()');await playG('e2e4');const g0=await ev('fen()+"|"+mode');
  await ev("openMenu('new')");await p.evaluate(()=>document.querySelector('#pzOpen').click());
  await p.waitForFunction('PZ.on&&PZ.cur&&!PZ.busy',null,{timeout:5000});
  ok(await ev("!document.getElementById('pz').hidden&&document.body.classList.contains('pzm')"),tag+' puzzle panel open');
  await noOverflow('on the puzzle screen');
  if(SP)await p.screenshot({path:SP+'/'+tag+'-puzzle.png'});
  // a wrong move first: rating falls, the move is taken back
  const r0=await ev("pzRating(PZ.cur.m)");
  const wrong=await ev("(()=>{const L=pzMoves(),w=PZ.cur.sol[PZ.i];const m=L.find(m=>pzUci(pzPos(),m)!==w&&!pzWith(PZ.cur.m,()=>{const Q=apply(pzPos(),m);return !legal(Q).length&&check(Q,Q.t==='w')}));return m?pzUci(pzPos(),m):null})()");
  await play(wrong);await p.waitForTimeout(150);
  ok(await ev('PZ.failed&&PZ.bad!==null'),tag+' wrong move marked');
  ok(await ev('pzRating(PZ.cur.m)')<r0,tag+' rating fell after a wrong move ('+r0+' -> '+await ev('pzRating(PZ.cur.m)')+')');
  await p.waitForFunction('!PZ.busy&&PZ.bad===null',null,{timeout:3000});
  ok(await ev('PZ.k===PZ.P.length-1&&pzPos().t===PZ.side'),tag+' wrong move taken back');
  // hint, then the solution played by hand
  await p.click('#pzHint');ok(await ev('!!PZ.mark'),tag+' first hint marks the piece');
  await p.click('#pzHint');ok(await ev('!!PZ.arrow'),tag+' second hint draws the arrow');
  if(SP)await p.screenshot({path:SP+'/'+tag+'-hint.png'});
  while(await ev('!PZ.done')){await p.waitForFunction('PZ.done||(!PZ.busy&&pzPos().t===PZ.side)',null,{timeout:5000});if(await ev('PZ.done'))break;await play(await ev('PZ.cur.sol[PZ.i]'));await p.waitForTimeout(80)}
  ok(await ev('PZ.done'),tag+' puzzle solved');
  // the next one, solved cleanly: rating goes up
  await p.click('#pzNext');await p.waitForFunction('PZ.cur&&!PZ.busy&&!PZ.done',null,{timeout:5000});
  const r1=await ev('pzRating(PZ.cur.m)'),pm=await ev('PZ.cur.m');
  while(await ev('!PZ.done')){await p.waitForFunction('PZ.done||(!PZ.busy&&pzPos().t===PZ.side)',null,{timeout:5000});if(await ev('PZ.done'))break;await play(await ev('PZ.cur.sol[PZ.i]'));await p.waitForTimeout(80)}
  ok(await ev('pzRating("'+pm+'")')>r1,tag+' rating rose after a clean solve ('+r1+' -> '+await ev('pzRating("'+pm+'")')+')');
  if(SP)await p.screenshot({path:SP+'/'+tag+'-solved.png'});
  // show the solution of the next
  await p.click('#pzNext');await p.waitForFunction('PZ.cur&&!PZ.busy',null,{timeout:5000});
  await p.click('#pzSol');await p.waitForFunction('PZ.done&&!PZ.solving',null,{timeout:15000});
  ok(await ev('PZ.i===PZ.cur.sol.length'),tag+' solution plays the whole line');
  await p.click('#pzRetry');await p.waitForFunction('PZ.cur&&!PZ.busy&&!PZ.done',null,{timeout:5000});ok(await ev('PZ.i===1'),tag+' retry starts the puzzle again');
  // each surface's set
  for(const k of['cyl','bs','ba','flat']){
   await ev("sM='"+k+"'");/* the set list shows the sets of the surface picked in the menu */
   await p.click('#pzSet');ok(await ev("!document.getElementById('pzL').hidden"),tag+' set list open');
   if(SP&&k==='cyl')await p.screenshot({path:SP+'/'+tag+'-sets.png'});
   await noOverflow('with the set list');
   await p.click('.pzo[data-k="'+k+'"]');await p.waitForFunction('PZ.cur&&!PZ.busy',null,{timeout:5000});
   ok(await ev('PZ.cur.m')===k&&await ev('mode')==='flat',tag+' '+k+' puzzle loaded, game surface untouched');
  }
  await p.click('#pzFlip');ok(await ev('flipped()')===await ev("PZ.side==='w'"),tag+' flip board');
  await p.evaluate(()=>document.querySelector('#pzX').click());await p.waitForFunction('!PZ.on',null,{timeout:3000});
  ok(await ev('fen()+"|"+mode')===g0&&await ev("!document.body.classList.contains('pzm')"),tag+' closing returns to the same game');
  // My mistakes: a reviewed game with a blunder (built-in engine review, Cylinder so it stays offline and fast)
  await ev("localStorage.removeItem('cos_pzmine');mode='cyl';vsAI=false;newGame()");
  for(const u of['f2f3','e7e5','g2g4','d8h4']){await playG(u);await p.waitForTimeout(60)}
  await ev("RV.q=0;openReview()");await p.waitForFunction('RV.data',null,{timeout:60000});
  const n=await ev('pzMine().length');ok(n>=1,tag+' mistakes saved from the review ('+n+')');
  await ev('closeReview();endDlg(false)');
  await ev("sM='cyl';openMenu('new')");ok(/due|saved/.test(await ev("document.getElementById('pzMineGo').textContent")),tag+' menu shows the saved mistakes');
  await p.evaluate(()=>document.querySelector('#pzMineGo').click());await p.waitForFunction('PZ.on',null);await p.waitForTimeout(200);
  ok(/Nothing due/.test(await ev("document.getElementById('pzC').textContent")),tag+' new mistakes wait before they come back');
  if(SP)await p.screenshot({path:SP+'/'+tag+'-mine-wait.png'});
  await p.click('#pzNext');await p.waitForFunction('PZ.cur&&PZ.cur.mine',null,{timeout:3000});
  ok(await ev('PZ.cur.m')==='cyl'&&await ev('pzPos().t')===await ev('PZ.side'),tag+' mistake loads on its own surface');
  if(SP)await p.screenshot({path:SP+'/'+tag+'-mine.png'});
  await play(await ev('PZ.cur.sol[0]'));await p.waitForFunction('PZ.done',null,{timeout:5000});
  ok(await ev('pzMine()[0].iv')>=1&&await ev('pzMine()[0].due')>Date.now()+12*36e5,tag+' solved mistake scheduled for later');
  await noOverflow('on My mistakes');
  await p.evaluate(()=>document.querySelector('#pzX').click());
  await ctx.close();
 }
 ok(!errs.length,'no page errors'+(errs.length?': '+errs.join(' | '):''));
 await b.close();srv.close();
})().catch(e=>{console.error(e);process.exit(1)});
