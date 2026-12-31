/* The board editor and analysis board in a real browser, on tall, short and wide screens in all three looks. Measures
   rather than pictures: nothing overlaps, everything is on screen, nothing moves when the position changes, a piece can
   be dragged with the pointer, and Stockfish analyses.
   Run: node tools/app-tests/editor-ui.js   (needs playwright-core and an installed Google Chrome, as on CI runners) */
const {chromium}=require('playwright-core'),http=require('http'),fs=require('fs'),path=require('path');
const WWW=path.join(__dirname,'../../app/src/main/assets/www');
const MIME={'.html':'text/html','.js':'application/javascript','.css':'text/css','.wasm':'application/wasm','.woff2':'font/woff2','.json':'application/json','.svg':'image/svg+xml'};
const srv=http.createServer((q,r)=>{const f=path.join(WWW,path.normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^([/\\])+/,''));
 if(!f.startsWith(WWW)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}
 r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)});
let bad=0;const ok=(c,m,got)=>{if(!c){bad++;console.error('FAIL: '+m+(got===undefined?'':' '+JSON.stringify(got)))}else console.log('ok  '+m)};
/* each part's box on screen; parts that overlap, or that reach past the window */
const measure=sel=>{
 const W=document.documentElement.clientWidth,H=innerHeight,parts=[];
 for(const s of sel){const e=document.querySelector(s);if(!e||!e.offsetParent&&getComputedStyle(e).position!=='sticky'){parts.push({s,missing:true});continue}
  const r=e.getBoundingClientRect();parts.push({s,l:r.left,t:r.top,r:r.right,b:r.bottom,w:r.width,h:r.height})}
 const over=[],out=[];
 for(let i=0;i<parts.length;i++){const a=parts[i];if(a.missing)continue;
  if(a.l<-1||a.r>W+1||a.t<-1||a.b>H+1)out.push(a.s+' '+Math.round(a.t)+'-'+Math.round(a.b)+' of '+H);
  for(let j=i+1;j<parts.length;j++){const c=parts[j];if(!c.missing&&Math.min(a.r,c.r)-Math.max(a.l,c.l)>1.5&&Math.min(a.b,c.b)-Math.max(a.t,c.t)>1.5)over.push(a.s+' / '+c.s)}}
 return{parts,over,out,missing:parts.filter(p=>p.missing).map(p=>p.s),wide:document.documentElement.scrollWidth>W,
  board:Math.round((parts.find(p=>p.s==='#cv')||{}).w||0),
  cut:[...document.querySelectorAll('.betb button span, #anLines b')].filter(e=>e.offsetParent&&e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline').map(e=>e.textContent)};
};
const EDIT=['.bar','#beTop','#cv','#beBot','#beMsg','.befen','#be .betb'],ANA=['.bar','#anTop','#cv','.mv','#an'];
const where=r=>JSON.stringify(r.parts.map(p=>[p.s,Math.round(p.t),Math.round(p.h),Math.round(p.w)]));
(async()=>{
 await new Promise(r=>srv.listen(8771,r));
 const b=await chromium.launch({channel:'chrome'}),errs=[];
 for(const theme of['club','scoresheet','walnut'])for(const [width,height,lang] of[[360,640,'fr'],[412,915,'en'],[900,420,'en'],[1280,800,'fr']]){
  const ctx=await b.newContext({viewport:{width,height}});
  await ctx.addInitScript(([t,l])=>{localStorage.setItem('cos_look3','1');localStorage.setItem('cos_theme',t);localStorage.setItem('cos_lang',l)},[theme,lang]);
  const p=await ctx.newPage(),tag=theme+' '+width+'x'+height+' '+lang;
  p.on('pageerror',e=>errs.push(tag+': '+e.message));
  await p.goto('http://localhost:8771/index.html');await p.waitForTimeout(700);
  await p.evaluate(()=>{NAV.show('lib')});await p.click('#beOpen');await p.waitForTimeout(900);
  let r=await p.evaluate(measure,EDIT);
  ok(!r.missing.length&&!r.over.length&&!r.wide,tag+': the editor’s parts are all there and none overlaps',[r.missing,r.over,r.wide]);
  ok(!r.out.length,tag+': the whole editor is on the screen',r.out);
  ok(r.board>=(height<500?280:300),tag+': the board is large enough ('+r.board+'px)');
  ok(!r.cut.length,tag+': no button’s words are cut off',r.cut);
  const first=where(r);
  /* drag a queen from the row below onto e4, with the pointer */
  const from=await p.locator('#beBot button[data-t="Q"]').boundingBox(),box=await p.locator('#cv').boundingBox();
  const e4=await p.evaluate(()=>{const k=cv.getBoundingClientRect().width/S;return{x:(P+4.5*C)*k,y:(P+4.5*C-CY)*k}});
  await p.mouse.move(from.x+from.width/2,from.y+from.height/2);await p.mouse.down();
  await p.mouse.move(box.x+e4.x,box.y+e4.y,{steps:6});await p.mouse.up();await p.waitForTimeout(100);
  ok(await p.evaluate(()=>BE.b[4*8+4]==='Q'&&BE.tool==='move'),tag+': a piece is dragged from the row onto the board');
  await p.evaluate(()=>beApplyFen('8/8/8/8/8/8/PPPPPPPP/QQ2K3 w - - 0 1'));await p.waitForTimeout(200);
  r=await p.evaluate(measure,EDIT);
  ok(where(r)===first,tag+': nothing moves when the position is refused',[first,where(r)]);
  await p.click('#beFil');await p.waitForTimeout(600);
  const sheet=await p.evaluate(()=>{const h=document.querySelector('#beSheet .hs'),r=h.getBoundingClientRect();return{top:r.top,bottom:r.bottom,H:innerHeight,cut:[...h.querySelectorAll('button')].filter(x=>x.scrollWidth>x.clientWidth+1).map(x=>x.textContent)}});
  ok(sheet.top>=-1&&sheet.bottom<=sheet.H+1&&!sheet.cut.length,tag+': the Filters sheet fits',sheet);
  await p.evaluate(()=>{beSheetClose();beApplyFen('r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 4 4')});
  await p.click('#beAn');await p.waitForTimeout(600);
  const empty=where(await p.evaluate(measure,ANA));
  await p.waitForFunction(()=>/Stockfish/.test(document.getElementById('anInfo').textContent),null,{timeout:30000}).catch(()=>{});
  await p.waitForTimeout(1500);
  r=await p.evaluate(measure,ANA);
  ok(!r.missing.length&&!r.over.length&&!r.wide,tag+': the analysis board’s parts are all there and none overlaps',[r.missing,r.over,r.wide]);
  ok(!r.out.length,tag+': the whole analysis board is on the screen',r.out);
  ok(where(r)===empty,tag+': nothing moves when the engine’s lines arrive',[empty,where(r)]);
  const a=await p.evaluate(()=>({info:anInfo.textContent,first:(document.querySelector('#anLines button[data-u]')||{}).textContent||''}));
  ok(/Stockfish/.test(a.info)&&/#1/.test(a.first),tag+': Stockfish finds the mate in one',a);
  await ctx.close();
 }
 ok(!errs.length,'no script errors',errs.slice(0,5));
 await b.close();srv.close();
 console.log(bad?bad+' checks FAILED':'all checks passed');process.exit(bad?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
