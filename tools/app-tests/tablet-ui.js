/* The screens on a tablet (1280x800 landscape and 800x1280 portrait) and the page's Content-Security-Policy, in Chrome:
   the Play bar does not cover the options, a game in progress asks "tap again" in words you can read, the result card sits
   in the page and not over the board, the White/Draw/Black bar has its place above the review board, the My games title
   row stays put, and one tap on back leaves a reviewed game. Run: node tools/app-tests/tablet-ui.js (needs playwright-core and Chrome) */
const {chromium}=require('playwright-core'),http=require('http'),fs=require('fs'),path=require('path');
const WWW=path.join(__dirname,'../../app/src/main/assets/www');
const MIME={'.html':'text/html','.js':'application/javascript','.css':'text/css','.wasm':'application/wasm','.woff2':'font/woff2','.json':'application/json'};
const srv=http.createServer((q,r)=>{if(q.url==='/favicon.ico'){r.writeHead(204);return r.end()}
 const f=path.join(WWW,path.normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^([/\\])+/,''));
 if(!f.startsWith(WWW)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}
 r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)});
let n=0,bad=0;const ok=(c,m,got)=>{n++;if(!c){bad++;console.error('FAIL: '+m+(got===undefined?'':'  → '+JSON.stringify(got)))}else console.log('ok  '+m)};
(async()=>{
 await new Promise(r=>srv.listen(0,r));const port=srv.address().port;
 const b=await chromium.launch({channel:'chrome'});
 for(const [tag,w,h] of[['landscape',1280,800],['portrait',800,1280]]){
  const ctx=await b.newContext({viewport:{width:w,height:h},hasTouch:true});const p=await ctx.newPage();
  const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(/Content Security|Refused to|violates/i.test(m.text()))errs.push(m.text())});
  const ev=x=>p.evaluate(x);
  await p.goto('http://localhost:'+port+'/index.html');await p.waitForTimeout(900);
  /* Play bar */
  const g=await ev(()=>{const a=document.getElementById('ng').getBoundingClientRect(),n=document.getElementById('tabs').getBoundingClientRect();return{w:a.width,h:a.height,bottom:a.bottom,navTop:n.top,vw:innerWidth}});
  ok(g.w>=g.vw*.8&&g.h>=48&&g.bottom<=g.navTop+1,tag+': the Play button is a bar along the bottom, above the tabs',g);
  /* a game in progress: the first tap arms the button, and its words can be read */
  await ev(()=>{vsAI=false;newGame();doMove(moves.find(x=>sq(x.fx,x.fy)+sq(x.tx,x.ty)==='e2e4'));NAV.show('play')});await p.waitForTimeout(500);
  await p.evaluate(()=>document.getElementById('ng').click());await p.waitForTimeout(100);
  const a=await ev(()=>{const e=document.getElementById('ng'),r=e.getBoundingClientRect(),c=getComputedStyle(e);return{armed:e.classList.contains('armed'),text:e.textContent.trim(),fs:parseFloat(c.fontSize),vis:r.width>0&&r.height>0}});
  ok(a.armed&&/tap again/i.test(a.text)&&a.fs>=12&&a.vis,tag+': the first tap on Play asks to tap again, in readable words',a);
  await p.waitForTimeout(600);await p.evaluate(()=>document.getElementById('ng').click());await p.waitForTimeout(300);
  ok(await ev(()=>mlog.length===0),tag+': a second tap after a short pause starts the new game');
  /* result card */
  await ev(()=>{vsAI=false;newGame();for(const u of['f2f3','e7e5','g2g4','d8h4'])doMove(moves.find(x=>sq(x.fx,x.fy)+sq(x.tx,x.ty)===u))});await p.waitForTimeout(500);
  ok(await ev(()=>over&&document.getElementById('resbg').hidden&&!document.getElementById('res').classList.contains('dlg')),tag+': the result card stays in the page, no screen-wide card over the board');
  /* open the finished game from the Games list; one tap on back is enough to leave it */
  await ev(()=>NAV.show('lib'));await p.waitForTimeout(500);
  await p.click('#hl .hm');await p.waitForTimeout(800);
  const o=await ev(()=>({rv:RV.on}));
  await p.click('#bk');await p.waitForTimeout(700);
  const back=await ev(()=>({rv:RV.on,tab:NAV.tab,dlg:!document.getElementById('resbg').hidden}));
  ok(o.rv&&!back.rv&&!back.dlg,tag+': one tap on the back arrow leaves the reviewed game',[o,back]);
  /* the W/D/L bar has a place above the review board */
  const wd=await ev(()=>{const e=document.getElementById('rvWdl');if(!e)return null;document.body.classList.add('rvm');e.hidden=false;e.innerHTML='<i class="w" style="width:40%"></i><i class="d" style="width:20%"></i><i class="b" style="width:40%"></i>';const r=e.getBoundingClientRect(),c={display:getComputedStyle(e).display};e.hidden=true;document.body.classList.remove('rvm');return{h:r.height,disp:c.display}});
  ok(wd&&wd.h>=16&&wd.disp==='flex',tag+': the White/Draw/Black bar exists and is a bar',wd);
  /* My games: the title row stays when the list is scrolled */
  await ev(async()=>{const L=[];const mv=['e2e4 e7e5 g1f3 b8c6','d2d4 d7d5 c2c4 e7e6'];for(let i=0;i<80;i++)L.push({key:'k'+i,src:'chesscom',date:Date.now()-i*86400000*5,added:Date.now(),w:'Me',b:'Opp'+(i%9),we:1500,be:1500,res:i%3?'1-0':'0-1',speed:'blitz',tc:'300',end:'',eco:'',op:'',uci:mv[i%2],n:4,you:'w'});await GDB.add(L);MG.show('list')});
  await p.waitForTimeout(800);await ev(()=>{document.getElementById('mg').scrollTop=900});await p.waitForTimeout(300);
  const m=await ev(()=>{const h=document.querySelector('#mg .mgh').getBoundingClientRect(),s=document.querySelector('#mg .mgstick').getBoundingClientRect(),d=document.querySelector('#mg .mgd').getBoundingClientRect(),row=document.querySelector('#mg .mgrow').getBoundingClientRect();return{hTop:h.top,hBottom:h.bottom,sTop:s.top,dw:d.width,dh:d.height,gap:innerWidth-d.right}});
  ok(m.hTop>=-12&&m.hTop<=12&&m.sTop>=m.hBottom-2,tag+': the My games title row stays on top and the month bar sits under it',m);
  ok(m.dw>=44&&m.dh>=44&&m.gap>=8,tag+': the delete buttons are finger-sized and away from the edge',m);
  ok(errs.length===0,tag+': no page errors or policy violations',errs.slice(0,3));
  await ctx.close();
 }
 /* phone: the Play bar leaves the last time tile free; the editor's FEN box is readable on a dark page */
 {const ctx=await b.newContext({viewport:{width:393,height:800},hasTouch:true,isMobile:true,colorScheme:'dark'});const p=await ctx.newPage();await p.goto('http://localhost:'+port+'/index.html');await p.waitForTimeout(900);
  await p.evaluate(()=>document.querySelectorAll('*').forEach(e=>{if(e.scrollHeight>e.clientHeight+20)e.scrollTop=1e5}));await p.waitForTimeout(300);
  const g=await p.evaluate(()=>{const a=document.getElementById('ng').getBoundingClientRect(),t=[...document.querySelectorAll('#tpre button')].map(e=>e.getBoundingClientRect()).filter(r=>r.width>0);return{ngTop:a.top,tilesBottom:Math.max(0,...t.map(r=>r.bottom)),n:t.length}});
  ok(g.n>0&&g.tilesBottom<=g.ngTop+1,'phone: the Play bar does not cover the last time-control tile',g);
  await p.evaluate(()=>{NAV.show('lib')});await p.click('#beOpen');await p.waitForTimeout(700);
  const f=await p.evaluate(()=>{const c=getComputedStyle(document.getElementById('beFen'));const rgb=x=>x.match(/\d+/g).map(Number);const [r,g,b]=rgb(c.color);return{color:c.color,pad:parseFloat(c.paddingLeft),lum:(r+g+b)/3}});
  ok(f.lum>150&&f.pad>=8,'phone: the FEN box has light text on the dark page and room before the first letter',f);
 /* back goes one screen back, and every tap shows it: My games -> a game's review -> back -> My games -> back -> the tab; a finished game -> Review -> back -> the board -> back -> the tab */
  {const sig=()=>p.evaluate(()=>JSON.stringify({rv:RV.on,mg:!document.getElementById('mg').hidden,nav:document.documentElement.classList.contains('nav')}));
   await p.goto('http://localhost:'+port+'/index.html');await p.waitForTimeout(800);
   await p.evaluate(async()=>{await GDB.add([{key:'z1',src:'chesscom',date:Date.now(),added:Date.now(),w:'Me',b:'Opp',we:1500,be:1500,res:'1-0',speed:'blitz',tc:'300',end:'',eco:'',op:'',uci:'e2e4 e7e5 g1f3 b8c6',n:4,you:'w'}]);NAV.show('lib');document.getElementById('mgOpen').click()});
   await p.waitForTimeout(900);await p.tap('#mg .mgo');await p.waitForTimeout(1800);
   ok(JSON.parse(await sig()).rv,'phone: a game opened from My games is in review');
   await p.tap('#bk');await p.waitForTimeout(700);let a=JSON.parse(await sig());
   ok(!a.rv&&a.mg,'phone: one tap on back leaves the review for My games',a);
   await p.tap('#mgX');await p.waitForTimeout(700);a=JSON.parse(await sig());
   ok(!a.mg&&a.nav,'phone: one more tap leaves My games for the tab',a);
   await p.evaluate(async()=>{vsAI=false;sO='h';newGame();closeMenu();for(const u of['f2f3','e7e5','g2g4','d8h4']){doMove(moves.find(x=>sq(x.fx,x.fy)+sq(x.tx,x.ty)===u));await new Promise(r=>setTimeout(r,60))}});await p.waitForTimeout(500);
   await p.tap('#rvb');await p.waitForTimeout(1500);ok(JSON.parse(await sig()).rv,'phone: Review game opens the review');
   await p.tap('#bk');await p.waitForTimeout(700);a=JSON.parse(await sig());
   ok(!a.rv&&!a.nav,'phone: the first tap lands on the finished board',a);
   await p.tap('#bk');await p.waitForTimeout(700);a=JSON.parse(await sig());
   ok(a.nav,'phone: the second tap leaves the board for the tab',a)}
  await ctx.close()}
 await b.close();srv.close();
 console.log(bad?bad+' of '+n+' FAILED':n+' checks passed');process.exit(bad?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
