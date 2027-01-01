/* Nothing the reader looks at moves from one move to the next in a game review: the blocks under the board (the theme breakdown
   with its bars and figures, the bars over the game, the advanced analysis) keep the same place and height through a whole game,
   also on the moves where the breakdown has nothing to show (check, a one-sided position). Measured in Chrome at phone widths,
   in English and French. Run: node tools/app-tests/review-steady-ui.js (needs playwright-core and Chrome) */
const {chromium}=require('playwright-core'),http=require('http'),fs=require('fs'),path=require('path');
const WWW=path.join(__dirname,'../../app/src/main/assets/www');
const MIME={'.html':'text/html','.js':'application/javascript','.css':'text/css','.wasm':'application/wasm','.woff2':'font/woff2','.json':'application/json'};
const srv=http.createServer((q,r)=>{const f=path.join(WWW,path.normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^([/\\])+/,''));
 if(!f.startsWith(WWW)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}
 r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)});
let n=0,bad=0;const ok=(c,m,got)=>{n++;if(!c){bad++;console.error('FAIL: '+m+(got===undefined?'':'  → '+JSON.stringify(got)))}else console.log('ok  '+m)};
/* [language, width, advanced analysis, seed of the random game]: seed 3 has moves in check and one-sided positions */
const RUNS=[['en',360,1,3],['fr',320,1,3],['fr',360,0,7],['en',320,0,7]];
(async()=>{
 await new Promise(r=>srv.listen(0,r));const port=srv.address().port;
 const b=await chromium.launch({channel:'chrome'});
 for(const [lang,W,adv,seed] of RUNS){
  const tag=lang+' '+W+'px'+(adv?' +advanced':'')+' game '+seed;
  const ctx=await b.newContext({viewport:{width:W,height:780},hasTouch:true});const p=await ctx.newPage();
  const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(([lang,adv])=>{localStorage.cos_lang=lang;localStorage.cos_rvadv=adv;localStorage.cos_rvwdl='1';localStorage.cos_rvbd='on';localStorage.cos_rvarr='1'},[lang,adv]);
  await p.goto('http://localhost:'+port+'/index.html');await p.waitForTimeout(1200);
  await p.evaluate(seed=>{let x=seed;const rnd=()=>(x=(x*1103515245+12345)&0x7fffffff)/0x7fffffff;
   vsAI=false;newGame();for(let k=0;k<60&&!over;k++){const m=moves;if(!m.length)break;doMove(m[Math.floor(rnd()*m.length)])}},seed);
  await p.evaluate(()=>openReview());
  for(let i=0;i<120;i++){await p.waitForTimeout(500);if(await p.evaluate(()=>RV.data&&!document.getElementById('rvR').hidden))break}
  await p.waitForTimeout(1500);
  await p.evaluate(()=>{rvStage('walk');viewTo(0)});
  const len=await p.evaluate(()=>RV.POS.length),rows=[];
  for(let i=1;i<len;i++){
   await p.evaluate(i=>viewTo(i),i);await p.waitForTimeout(450);
   rows.push(await p.evaluate(()=>{
    const o=document.getElementById('rv').getBoundingClientRect(),res={};
    /* every block under the board, and the parts of the breakdown: [top, height] in the panel */
    const add=(name,el)=>{if(!el||el.hidden)return;[...el.children].forEach((c,k)=>{const r=c.getBoundingClientRect();res[name+'.'+k+'.'+String(c.className||c.tagName).split(' ')[0]]=[Math.round(r.top-o.top),Math.round(r.height)]})};
    /* the move card: its header is always the same height, so the first line of text under it stays put */
    const cd=document.querySelector('#rvWalk .rvc');if(cd)[...cd.children].slice(0,2).forEach((c,k)=>{const r=c.getBoundingClientRect(),q=cd.getBoundingClientRect();res['card.'+k]=[Math.round(r.top-q.top),k?0:Math.round(r.height)]});
    add('adv',document.getElementById('rvAdv'));add('bd',document.getElementById('rvBd'));
    const bd=document.getElementById('rvBd');
    if(bd&&!bd.hidden)for(const q of['.rdp','.rdp2'])add('bd'+q,bd.querySelector(q));
    return res}));
  }
  const keys=[...new Set(rows.flatMap(r=>Object.keys(r)))];
  const moved=keys.filter(k=>new Set(rows.map(r=>JSON.stringify(r[k]))).size>1);
  ok(len>30&&keys.some(k=>/^bd\.\d+\.rdp/.test(k)),tag+': the breakdown is on screen for the walk-through',[len,keys.length]);
  ok(moved.length===0,tag+': nothing under the board changes place or size from move to move ('+(len-1)+' moves)',moved.map(k=>[k,[...new Set(rows.map(r=>JSON.stringify(r[k])))].slice(0,4)]));
  ok(errs.length===0,tag+': no page errors',errs.slice(0,3));
  await ctx.close();
 }
 /* the opening explorer: its name card, move list and note keep their place and height through a line of moves (1 px: rounding) */
 for(const [lang,W] of [['en',360],['fr',320]]){
  const ctx=await b.newContext({viewport:{width:W,height:780},hasTouch:true});const p=await ctx.newPage();
  await p.addInitScript(l=>{localStorage.cos_lang=l},lang);
  await p.goto('http://localhost:'+port+'/index.html');await p.waitForTimeout(1000);
  await p.evaluate(()=>{NAV.show('learn');openExplorer()});await p.waitForTimeout(600);
  const rows=[];
  for(let k=0;k<25;k++){
   const end=await p.evaluate(()=>{const L=xpMoves();if(!L.length)return true;xpPlay(L[Math.floor(Math.random()*L.length)]);return false}).catch(()=>true);
   await p.waitForTimeout(350);
   rows.push(await p.evaluate(()=>{const o={};[...document.getElementById('xp').children].forEach((c,i)=>{if(c.hidden)return;const r=c.getBoundingClientRect();o[i+c.id]=[r.top,r.height]});return o}));
  }
  const keys=[...new Set(rows.flatMap(r=>Object.keys(r)))];
  const moved=keys.filter(k=>{const v=rows.map(r=>r[k]).filter(Boolean);return Math.max(...v.map(x=>x[0]))-Math.min(...v.map(x=>x[0]))>1.5||Math.max(...v.map(x=>x[1]))-Math.min(...v.map(x=>x[1]))>1.5});
  ok(rows.length>10&&moved.length===0,'opening explorer, '+lang+' '+W+'px: nothing in the panel changes place or size from move to move',moved);
  await ctx.close();
 }
 await b.close();srv.close();
 console.log(bad?bad+' of '+n+' failed':'all '+n+' passed');process.exit(bad?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
