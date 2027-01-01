/* A game already analysed opens in Game review with no engine work, after the app is loaded again too: in a real browser,
   with the real Stockfish and the real database. Also: an analysis kept without the move labels shows at once and gets them
   behind, and a review by another engine or kept through a backup is not worked out twice.
   Run: node tools/app-tests/reopen-ui.js   (needs playwright-core and an installed Google Chrome, as on CI runners) */
const {chromium}=require('playwright-core'),http=require('http'),fs=require('fs'),path=require('path');
const WWW=path.join(__dirname,'../../app/src/main/assets/www');
const MIME={'.html':'text/html','.js':'application/javascript','.css':'text/css','.wasm':'application/wasm','.woff2':'font/woff2','.json':'application/json','.svg':'image/svg+xml'};
const srv=http.createServer((q,r)=>{const f=path.join(WWW,path.normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^([/\\])+/,''));
 if(!f.startsWith(WWW)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}
 r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)});
let bad=0;const ok=(c,m,got)=>{if(!c){bad++;console.error('FAIL: '+m+(got===undefined?'':' '+JSON.stringify(got)))}else console.log('ok  '+m)};
/* Morphy's Opera game (a brilliant move or two to find) and a quiet one */
const PGN=['[White "a"]\n[Black "b"]\n\n1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0',
 '[White "c"]\n[Black "d"]\n\n1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Be7 5. e3 O-O 6. Nf3 Nbd7 7. Rc1 c6 8. Bd3 dxc4 9. Bxc4 Nd5 10. Bxe7 Qxe7 11. O-O Nxc3 12. Rxc3 e5 1/2-1/2'];
(async()=>{
 await new Promise(r=>srv.listen(8771,r));
 const b=await chromium.launch({channel:'chrome'}),ctx=await b.newContext({bypassCSP:true,viewport:{width:412,height:860}}),errs=[];
 await ctx.addInitScript(()=>localStorage.setItem('cos_look3','1'));
 const p=await ctx.newPage();
 p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))errs.push(m.text())});
 const until=(x,ms=120000)=>p.waitForFunction(x,null,{timeout:ms,polling:50});
 /* every engine the review can ask is counted; searches made while a review is open are what a reopened game must not have */
 const load=async()=>{
  await p.goto('http://localhost:8771/index.html');await until("typeof MG==='object'&&typeof AN==='object'&&typeof SF==='object'&&!!s");
  await p.evaluate(async()=>{
   window.used={sf:0,maia:0,bi:0};
   const wrap=(o,k,n)=>{const f=o[k];o[k]=function(){used[n]++;return f.apply(this,arguments)}};
   wrap(SF,'search','sf');wrap(SF,'init','sf');wrap(Maia,'analyse','maia');wrap(Eng,'searchAsync','bi');
   await GDB.ready();
  });
 };
 const ids=()=>p.evaluate(()=>GDB.all().slice().sort((x,y)=>x.w<y.w?-1:1).map(g=>g.id));
 /* opens a game and says what is on the screen the moment MG.open is done, with no waiting */
 const open=async id=>p.evaluate(async id=>{
  for(const k in used)used[k]=0;
  await MG.open(id);
  return{at:!!RV.data&&!document.getElementById('rvR').hidden&&document.getElementById('rvP').hidden,late:!!RV.late,
   tags:RV.data&&RV.data.tag.filter(t=>t==='great'||t==='brilliant').length,table:document.getElementById('rvS').textContent,used:{...used}};
 },id);
 const close=()=>p.evaluate(()=>{closeReview()});
 const settled=()=>until('!!RV.data&&!RV.late');
 const none=u=>!u.sf&&!u.maia&&!u.bi;

 await load();
 /* the arrows and the theme radar work behind a review on their own: off, so that only the review is counted */
 await p.evaluate(pgn=>GDB.add(GDB.fromPGN(pgn).recs),PGN.join('\n\n'));
 await p.evaluate(()=>AN.request('t','test',GDB.all().map(g=>g.id)));
 await until('AN.progress().left===0',300000);
 let [a,c]=await ids();
 const stored=await p.evaluate(async ids=>Promise.all(ids.map(id=>GDB.getAn(id).then(x=>({pos:x.pos.length,tg:x.tg&&x.tg.length,found:x.tg&&x.tg.filter(Boolean).length,tgw:x.tgw})))),[a,c]);
 ok(stored.every(x=>x.tg===x.pos-1&&x.tgw),'"analyse all" keeps the move labels with each analysis',stored);

 await load();[a,c]=await ids();
 for(const [id,name] of[[a,'the first game'],[c,'the second game']]){
  const r=await open(id);await p.waitForTimeout(1500);const after=await p.evaluate(()=>({...used}));await close();
  ok(r.at&&!r.late&&none(r.used)&&none(after),'after the app is loaded again, '+name+' opens complete, with no engine work',{r,after});
 }

 /* an analysis made before the labels were kept */
 await p.evaluate(id=>GDB.patchAn(id,x=>{delete x.tg;delete x.tgw}),a);
 await load();
 let r=await open(a);
 ok(r.at&&r.late&&/Brilliant/.test(r.table)&&/\u2026/.test(r.table),'an older analysis is shown at once, the two label rows waiting in place',r);
 await settled();
 const filled=await p.evaluate(()=>({n:RV.data.tag.filter(t=>t==='great'||t==='brilliant').length,table:document.getElementById('rvS').textContent,stage:RV.stage,at:curView()}));
 ok(!/\u2026/.test(filled.table)&&filled.stage==='sum'&&filled.at===0&&filled.n===stored[0].found,'the labels arrive behind it, and the page stays where it was',[filled,stored[0]]);
 await close();await load();
 r=await open(a);await close();
 ok(r.at&&!r.late&&none(r.used),'and the next time nothing is left to do',r);

 /* other methods need other labels once */
 await p.evaluate(()=>{localStorage.cos_rvlab='li'});await load();
 r=await open(a);await settled();await close();await load();
 const again=await open(a);await close();
 ok(r.at&&r.late&&again.at&&!again.late&&none(again.used),'another labelling method: shown at once, worked out once, then kept',[r,again]);
 await p.evaluate(()=>{localStorage.cos_rvlab='std'});

 /* "top three" as the accuracy method */
 await p.evaluate(()=>{localStorage.cos_rvacc='top3'});await load();
 r=await open(a);await settled();await close();await load();
 const top=await open(a);await close();
 ok(r.at&&top.at&&!top.late&&none(top.used),'"top three" accuracy is worked out once, then kept',[r,top]);
 await p.evaluate(()=>{localStorage.cos_rvacc='li'});

 /* the built-in engine as the review engine (Maia is kept the same way) */
 await p.evaluate(()=>{localStorage.cos_rveng='bi';localStorage.cos_rvq='0'});await load();
 r=await open(a);await settled();await close();await load();
 const bi=await open(a);await close();
 ok(!r.at&&bi.at&&!bi.late&&none(bi.used),'a review by another engine is worked out once, then kept',[r.used,bi]);
 const kept=await p.evaluate(async id=>{const x=await GDB.getAn(id);return{rv:Object.keys(x.rv||{}),pos:x.pos.length,tg:!!x.tg}},a);
 ok(kept.rv.join()==='biq0'&&kept.tg&&kept.pos,'beside the Stockfish analysis, which stays',kept);

 ok(!errs.length,'no errors in the page',errs);
 await b.close();srv.close();
 process.exit(bad?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
