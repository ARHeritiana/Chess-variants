/* End-to-end test of "Other device" play: two tabs of the app talk through the BroadcastChannel stand-in for the network.
   Run: node tools/app-tests/lan-e2e.js [screenshot dir]   (needs Playwright with Chromium) */
const {chromium}=require('playwright-core'),http=require('http'),fs=require('fs'),path=require('path');
const SP=process.argv[2]||null,WWW=path.join(__dirname,'../../app/src/main/assets/www');
const MIME={'.html':'text/html','.js':'application/javascript','.css':'text/css','.wasm':'application/wasm','.woff2':'font/woff2','.json':'application/json'};
const srv=http.createServer((q,r)=>{const f=path.join(WWW,path.normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^([/\\])+/,''));
 if(!f.startsWith(WWW)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}
 r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)});
const ok=(c,m)=>{if(!c){console.error('FAIL: '+m);process.exitCode=1}else console.log('ok  '+m)};
(async()=>{
 await new Promise(r=>srv.listen(8766,r));
 const b=await chromium.launch({channel:'chrome'});const ctx=await b.newContext({bypassCSP:true,viewport:{width:400,height:860}});
 const errs=[];
 const A=await ctx.newPage(),B=await ctx.newPage();
 for(const [n,p] of[['A',A],['B',B]]){p.on('pageerror',e=>errs.push(n+': '+e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon\.ico/.test(m.location().url))errs.push(n+' console: '+m.text())})}
 await A.goto('http://localhost:8766/index.html');await B.goto('http://localhost:8766/index.html');
 await A.waitForTimeout(600);
 const ev=(p,x)=>p.evaluate(x);
 // A hosts, B joins
 await ev(A,"openMenu('new')");await A.evaluate(()=>document.querySelector('#e_n').click());await A.evaluate(()=>document.querySelector('#lan_h').click());
 await ev(B,"openMenu('new')");await B.evaluate(()=>document.querySelector('#e_n').click());await B.evaluate(()=>document.querySelector('#lan_j').click());
 await B.waitForSelector('#lanfound button',{timeout:3000});
 await A.waitForTimeout(900);await B.waitForTimeout(900);if(SP)await A.screenshot({path:SP+'/host-wait.png'});
 if(SP)await B.screenshot({path:SP+'/join-list.png'});
 await B.click('#lanfound button');
 await A.waitForFunction("LAN.st==='connected'");await B.waitForFunction("LAN.st==='connected'");
 console.log('connected. A peer:',await ev(A,'LAN.peer'),'| B ng:',await ev(B,"document.getElementById('ng').textContent+' disabled='+document.getElementById('ng').disabled"));
 if(SP)await B.screenshot({path:SP+'/join-connected.png'});
 // host picks Cylinder, white, 5|0
 await A.evaluate(()=>document.querySelector('#m_cyl').click());await A.evaluate(()=>document.querySelector('#c_w').click());await A.click('.pre[data-m="5"]');
 if(SP)await A.screenshot({path:SP+'/host-connected.png'});
 await A.click('#ng');
 await B.waitForFunction("net&&mode==='cyl'");
 console.log('game: A hw',await ev(A,'hw'),'B hw',await ev(B,'hw'),'B tc',await ev(B,'TCS[tc]'),'B menu open',await ev(B,"document.getElementById('menu').classList.contains('open')"));
 /* the game's board is on another tab, so a move is made as the board would make it */
 const mv=(p,m)=>p.evaluate(m=>playMove(moves.find(x=>x.fx===m[0]&&x.fy===m[1]&&x.tx===m[2]&&x.ty===m[3])),m);
 // play on A: e2-e4
 const tap=async(p,x,y)=>{const r=await p.evaluate(([x,y])=>{const R=cv.getBoundingClientRect(),k=R.width/560,f=flipped(),dx=f?7-x:x,dy=f?7-y:y;return[R.left+(28+(dx+.5)*66)*k,R.top+(28+(dy+.5)*66)*k]},[x,y]);await p.mouse.click(r[0],r[1])};
 await A.waitForTimeout(300);await mv(A,[4,6,4,4]);
 await B.waitForFunction('mlog.length===1');
 // B (black, board flipped) taps e7-e5
 await mv(B,[4,1,4,3]);
 await A.waitForFunction('mlog.length===2');
 // illegal-turn check: A tries to move a black piece programmatically -> canPlay false for B on A's turn
 const line=[[6,7,5,5],[1,0,2,2],[5,7,2,4],[6,0,5,2]];
 for(const [i,m] of line.entries()){const p=i%2?B:A,q=i%2?A:B;await p.evaluate(m=>playMove(moves.find(x=>x.fx===m[0]&&x.fy===m[1]&&x.tx===m[2]&&x.ty===m[3])),m);await q.waitForFunction(`mlog.length===${3+i}`)}
 ok(await ev(A,'fen()')===await ev(B,'fen()'),'both boards agree after 6 plies');
 ok(!await ev(B,'canPlay()')&&await ev(A,'canPlay()'),'only the side to move can play');
 console.log('clocks A',await ev(A,'clk'),'B',await ev(B,'clk'));
 await A.waitForTimeout(400);
 if(SP)await A.screenshot({path:SP+'/host-game.png'});
 // draw offer A -> B, B declines
 await ev(A,"openMenu('game')");await A.evaluate(()=>document.querySelector('#ag').click());
 await B.waitForSelector('#lanbar:not([hidden])');console.log('B bar:',await ev(B,"document.querySelector('#lanbar span').textContent"));
 if(SP)await B.screenshot({path:SP+'/guest-offer.png'});
 await B.click('#lanb2');await A.waitForFunction("/declined/.test(document.querySelector('#lanbar span').textContent)");console.log('A saw decline');
 // undo/hint disabled
 console.log('undo/hint disabled on A:',await ev(A,"[ub.disabled,document.getElementById('ht').disabled]"));
 // resync: B asks for sync, nothing should change
 await ev(B,"lanSend({t:'sync?'})");await B.waitForTimeout(300);console.log('after sync? B plies',await ev(B,'mlog.length'));
 // guest-ahead resync: drop A's knowledge of B's next move: B moves while link "down"
 await ev(A,"window.__drop=true");
 // A to move now (ply 6) — let A move, then B moves while A ignores messages
 await ev(A,"playMove(moves.find(x=>x.fx===3&&x.fy===6&&x.tx===3&&x.ty===5))");await B.waitForFunction('mlog.length===7');
 await ev(A,"window.__lanEvtOrig=lanEvt;lanEvt=function(t,d){if(t==='msg'&&window.__drop)return;return __lanEvtOrig(t,d)}");
 await ev(B,"playMove(moves.find(x=>x.fx===3&&x.fy===1&&x.tx===3&&x.ty===2))");await B.waitForTimeout(300);
 console.log('A plies (missed one):',await ev(A,'mlog.length'),'B plies:',await ev(B,'mlog.length'));
 await ev(A,"window.__drop=false;lanSend(lanSyncMsg())");await A.waitForFunction('mlog.length===8',null,{timeout:3000});
 ok(await ev(A,'fen()')===await ev(B,'fen()'),'a move the host missed is re-sent on resync');
 // B resigns
 await B.click('#rs');await B.waitForTimeout(600);await B.click('#rs');
 await A.waitForFunction('over');console.log('A result:',await ev(A,"document.getElementById('st').textContent"),'| B:',await ev(B,"document.getElementById('st').textContent"));
 // rematch: A asks, B accepts -> colours swap
 await ev(A,'endDlg(false)');await ev(B,'endDlg(false)');await A.evaluate(()=>document.querySelector('#rm').click());await B.waitForSelector('#lanbar:not([hidden]) #lanb1:not([hidden])');await B.click('#lanb1');
 await A.waitForFunction('!over&&mlog.length===0');await B.waitForFunction('!over&&mlog.length===0&&net');
 ok(!await ev(A,'hw')&&await ev(B,'hw')&&await ev(A,'net.gid')===await ev(B,'net.gid'),'rematch swaps colours');
 // B (white now) moves, then A flags? check saved game records net
 await ev(B,"playMove(moves.find(x=>x.fx===3&&x.fy===6&&x.tx===3&&x.ty===4))");await A.waitForFunction('mlog.length===1');
 ok(await ev(A,"JSON.parse(localStorage.cos_game).o")==='n','network game is saved for resuming');
 {/* a separate browser profile, seeded with the saved game, so the restored copy cannot reach the live game */
  const saved=await ev(A,'localStorage.cos_game'),ctx2=await b.newContext({bypassCSP:true});await ctx2.addInitScript(v=>{if(!sessionStorage.seeded){localStorage.setItem('cos_game',v);sessionStorage.seeded=1}},saved);
  const C=await ctx2.newPage();await C.goto('http://localhost:8766/index.html');await C.waitForTimeout(500);
  ok(await ev(C,"!!net&&mlog.length===1&&!!LAN.role&&!document.getElementById('lanbar').hidden"),'a restarted app restores the network game and reconnects');await ctx2.close()}
 // B leaves
 await ev(B,"openMenu('new')");await B.evaluate(()=>document.querySelector('#lanx').click());
 await A.waitForFunction("!net");console.log('A after leave: vsAI',await ev(A,'vsAI'),'bar:',await ev(A,"document.querySelector('#lanbar span').textContent"),'LAN.st',await ev(A,'LAN.st'));
 if(SP)await A.screenshot({path:SP+'/host-left.png'});
 // archive has an entry with the peer name
 console.log('archive:',await ev(A,"histRead().slice(0,2).map(r=>r.opp+' '+r.res+' '+r.you)"));
 ok(!errs.length,'no page errors '+errs.join(' | '));
 await b.close();srv.close();
})().catch(e=>{console.error('FAIL',e);process.exit(1)});
