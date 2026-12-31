/* Import and saved games in a simulated page (jsdom): pasted text of many kinds, then sequences of actions through the
   app's own buttons (import during a game, a review, a lesson...; open, copy, delete, restart). Layout is not checked.
   Run: node tools/app-tests/import.js   (needs jsdom: npm i jsdom, or NODE_PATH pointing at it) */
const fs=require('fs'),path=require('path');
const {JSDOM,VirtualConsole,ResourceLoader}=require('jsdom');
const WWW=path.join(__dirname,'../../app/src/main/assets/www');
let n=0,bad=0;const ok=(c,m)=>{n++;if(!c){bad++;console.error('FAIL: '+m)}else if(process.env.V)console.log('ok  '+m)};
const errs=[];
const html=fs.readFileSync(WWW+'/index.html','utf8');
class Disk extends ResourceLoader{fetch(url){const f=path.join(WWW,decodeURIComponent(new URL(url).pathname));if(!f.startsWith(WWW)||!fs.existsSync(f))return Promise.reject(new Error('404 '+url));return Promise.resolve(fs.readFileSync(f))}}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
let clip='';
async function boot(store){
 const vc=new VirtualConsole();vc.on('jsdomError',e=>errs.push(String(e.message||e)));vc.on('error',e=>{if(!/WASM engine disabled/.test(String(e)))errs.push(String(e))});
 const dom=new JSDOM(html,{url:'http://localhost/index.html',runScripts:'dangerously',resources:new Disk(),pretendToBeVisual:true,virtualConsole:vc,
  beforeParse(w){
   const noop=new Proxy(function(){},{get:(t,k)=>k==='measureText'?()=>({width:10}):k==='createLinearGradient'||k==='createRadialGradient'||k==='createPattern'?()=>({addColorStop(){}}):k==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):noop,set:()=>true,apply:()=>noop});
   w.HTMLCanvasElement.prototype.getContext=function(){return noop};
   w.HTMLCanvasElement.prototype.toDataURL=()=>'data:,';
   w.Image=class{set src(v){setTimeout(()=>this.onload&&this.onload(),0)}};
   w.matchMedia=()=>({matches:false,addEventListener(){},addListener(){}});
   w.AudioContext=undefined;w.fetch=()=>Promise.reject(new Error('offline'));
   w.Element.prototype.setPointerCapture=()=>{};w.Element.prototype.scrollIntoView=()=>{};
   /* the Android bridge: a clipboard, and silence for the rest */
   const bridge={paste:()=>clip,copy:t=>{clip=t},appVersion:()=>'2.10',systemDark:()=>false,lanName:()=>'Test'};
   w.NativeApp=new Proxy(bridge,{get:(t,k)=>k in t?t[k]:()=>{}});
   for(const k in store||{})w.localStorage.setItem(k,store[k]);
  }});
 const w=dom.window,ev=x=>w.eval(x);
 const until=async(x,ms=20000)=>{const t=Date.now();while(!ev(x)){if(Date.now()-t>ms)throw new Error('timeout: '+x);await wait(20)}};
 await until("typeof NAV==='object'&&typeof openSaved==='function'&&!!s");
 await wait(500);/* the menu ignores clicks in the first 400 ms (the end of a swipe) */
 const $=id=>w.document.getElementById(id);
 /* a variable of the page, by value */
 const val=x=>{const r=ev('JSON.stringify('+x+')');return r===undefined?undefined:JSON.parse(r)};
 const load=text=>{$('imp').value=text;$('impGo').click()};
 const msg=()=>$('impMsg').textContent;
 const list=()=>val('histRead()');
 const rows=()=>[...w.document.querySelectorAll('#hl .hr')];
 /* a row's own button, or else the item of the menu that its \u22ef opens */
 const MENU={o:/^Open on the board/,c:/^Copy PGN/,d:/^(Delete|Tap again)/};
 const btn=(i,a)=>{const own=rows()[i].querySelector('button[data-a="'+a+'"]');if(own)return own;
  if(!ev('Hold.on'))rows()[i].querySelector('.hmore').click();
  return[...w.document.querySelectorAll('#hold button[data-n]')].find(b=>MENU[a].test(b.textContent))};
 const play=u=>ev(`doMove(moves.find(m=>sq(m.fx,m.fy)+sq(m.tx,m.ty)==='${u}'))`);
 const state=()=>val('({mode,sans,fen:fen(),vsAI,over,PNAMES:PNAMES&&[PNAMES.wn,PNAMES.bn],curArchId})');
 const snapshot=()=>{const o={};for(let i=0;i<w.localStorage.length;i++){const k=w.localStorage.key(i);o[k]=w.localStorage.getItem(k)}return o};
 return{dom,w,ev,val,until,$,load,msg,list,rows,btn,play,state,snapshot};
}
/* starts from an empty board on the given surface, two players, nothing saved */
const reset=(a,m='flat')=>a.ev(`leaveScreens();localStorage.removeItem('cos_hist');localStorage.removeItem('cos_game');setWorld('${m}');mode='${m}';vsAI=false;tc=0;newGame();histAll=false;histRender();document.getElementById('imp').value='';setMsg('')`);

(async()=>{
 const a=await boot();a.ev("NAV.hide()");

 /* ── text that must load ── */
 const lichess=`[Event "Rated blitz game"]
[Site "https://lichess.org/abcd1234"]
[Date "2026.12.01"]
[White "ARHeritiana"]
[Black "Reaper198"]
[Result "0-1"]
[WhiteElo "1500"]
[BlackElo "1623"]
[Variant "Standard"]
[ECO "C50"]
[Termination "Normal"]

1. e4 { [%eval 0.2] [%clk 0:03:00] } 1... e5 { [%clk 0:03:00] } 2. Nf3?! $6 (2. Bc4 Nc6 (2... Nf6 3. d3) 3. Qh5 g6) 2... Nc6 ; a comment (with a paren
3. Bc4 Bc5 4. O-O Nf6!? 5. d3 d6 { Black resigns. } 0-1`;
 const chesscom=`[Event "Live Chess"]\r\n[Site "Chess.com"]\r\n[Date "2026.12.02"]\r\n[Round "?"]\r\n[White "alice"]\r\n[Black "bob"]\r\n[Result "1-0"]\r\n[CurrentPosition "r1bqkb1r/pppp1Qpp/2n2n2/4p3/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 4"]\r\n[Link "https://www.chess.com/game/live/1"]\r\n\r\n1. e4 {[%clk 0:09:59.9]} 1... e5 {[%clk 0:09:58]} 2. Bc4 {[%clk 0:09:50]} 2... Nc6 {[%clk 0:09:40]} 3. Qh5 {[%clk 0:09:30]} 3... Nf6 {[%clk 0:09:20]} 4. Qxf7# {[%clk 0:09:10]} 1-0\r\n`;
 const good=[
  ['Lichess export',lichess,10],['chess.com export',chesscom,7],
  ['no move numbers','e4 e5 Nf3 Nc6',4],['numbers glued and spaced','1.e4 e5 2 . Nf3 Nc6 3.Bb5 a6',6],
  ['coordinates and long form','1. e2e4 e7-e5 2. Ng1-f3 b8c6 3. f1c4 g8f6 4. e1g1 *',7],['castling as king takes rook','1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. e1h1',7],
  ['zeros for castling','1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. 0-0 Nf6',8],['more disambiguation than needed','1. e4 e5 2. Ngf3 N8c6',4],
  ['en passant, capture without x','1. e4 a6 2. e5 d5 3. ed6 e.p. cd6',6],['en passant with suffix','1. e4 a6 2. e5 d5 3. exd6e.p. *',5],
  ['lower-case pieces','1. e4 e5 2. nf3 nc6 3. bb5',5],['figurines','1. e4 e5 2. ♘f3 ♞c6',4],
  ['words before the moves','Here is my game from today: 1. e4 e5 2. Qh5',3],['words after the result','1. e4 e5 1-0 good game!',2],
  ['bracket and quotes in a tag','[Event "Cup [final] \\"A\\""]\n[White "A"]\n\n1. e4 e5 *',2],['curly quotes','[White “Jean”]\n[Black “Rakoto”]\n\n1. d4 d5',2],
  ['odd spaces and dashes','\uFEFF1.\u00a0e4\u00a0e5 2. Nf3 Nc6 3. Bc4 Bc5 4. O–O ½–½',7],['one-line tags and moves','[White "A"] [Black "B"] 1. e4 e5 1/2-1/2',2],
  ['draw offer and annotations','1. e4 (=) e5 ± 2. Nf3 TN Nc6 +=',4],
  ['mate in the moves, no result tag','1. f3 e5 2. g4 Qh4',4],
  ['promotion','[SetUp "1"]\n[FEN "8/4P2k/8/8/8/8/4p2K/8 w - - 0 1"]\n\n1. e8=N e1=Q',2],['promotion, other spellings','[FEN "8/4P2k/8/8/8/8/4p2K/8 w - - 0 1"]\n\n1. e8(R) e1B',2],
  ['bounce bishop','[Variant "Bounce · sides"]\n\n1. e4 e5 2. Bc4 Bc5',4],['cylinder, plain name','[Variant "cylinder"]\n\n1. h4 e5 2. a3 d5',4],
  ['from a position, black to move','[Variant "From Position"]\n[FEN "r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 7"]\n\n7... O-O-O 8. O-O',2],
 ];
 for(const [name,text,plies] of good){
  reset(a);a.load(text);
  const st=a.state(),h=a.list();
  ok(st.sans.length===plies&&h.length===1&&h[0].n===plies&&a.msg()==='',name+': '+st.sans.length+' plies, '+h.length+' saved, "'+a.msg()+'"');
  ok(a.$('imp').value===''&&!a.$('menu').classList.contains('open'),name+': box cleared, menu closed');
 }
 reset(a);a.load(lichess);
 ok(a.state().PNAMES.join()==='ARHeritiana,Reaper198','Lichess names beside the board');
 ok(a.list()[0].opp==='ARHeritiana – Reaper198'&&a.list()[0].res==='0-1','Lichess game saved with names and result');
 ok(a.val('viewI')===0&&a.val('over')===true,'an imported game opens at its start position, finished');
 reset(a);a.load(chesscom);ok(/#$/.test(a.state().sans[6])&&a.list()[0].res==='1-0'&&a.list().length===1,'chess.com mate: one saved record');
 reset(a);a.load('1. f3 e5 2. g4 Qh4');ok(a.list()[0].res==='0-1','a mate with no result tag is saved as won by Black');
 reset(a);a.load('1. e4 e5 2. Nf3');ok(a.list()[0].res==='*'&&!a.val('over')&&/Unfinished/.test(a.rows()[0].textContent),'a game without a result is saved as Unfinished');

 /* ── text that must be refused, with the board and the list untouched ── */
 const no=[['nothing','   ',/Paste a PGN/],['a sentence','hello there',/not a PGN or a FEN/],['a link','https://lichess.org/abcdefgh',/link/],
  ['half a FEN','rnbqkbnr/pppppppp/8/8',/FEN is not complete/],['FEN without kings','8/8/8/8/8/8/8/8 w - - 0 1',/FEN is not complete/],
  ['FEN, side not to move in check','4k3/8/8/8/8/8/4R3/4K3 w - - 0 1',/not possible/],['FEN with ten queens','qqqqkqqq/qqqqqqqq/q7/8/8/8/8/4K3 w - - 0 1',/too many pieces/i],
  ['another variant','[Variant "Atomic"]\n\n1. e4',/not supported/],['an illegal move','1. e4 e5 2. Ke3',/move 2 for White \("Ke3"\)/],
  ['an ambiguous move','[FEN "4k3/8/8/8/8/8/8/1N2KN2 w - - 0 1"]\n\n1. Nd2',/two different pieces/],
  ['an open comment','1. e4 {no end',/never closed/],['an open variation','1. e4 e5 (2. d4 2. Nf3',/never closed/],
  ['a null move','1. e4 -- 2. d4',/Could not read move 1 for Black/],['tags without moves','[Event "x"]\n\n*',/No moves/],['a bad FEN tag','[FEN "junk"]\n\n1. e4',/starting position/]];
 for(const [name,text,re] of no){
  reset(a);a.play('e2e4');const before=JSON.stringify([a.state(),a.list()]);
  a.load(text);
  ok(re.test(a.msg())&&JSON.stringify([a.state(),a.list()])===before,name+': "'+a.msg()+'"');
  ok(a.$('imp').value===text,name+': the text stays in the box');
 }

 /* ── positions ── */
 const fens=[['full','r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3','w'],['board only','rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR','w'],
  ['with a label and quotes','FEN: "4k3/8/8/8/8/8/4P3/4K3 b - - 0 40"','b'],['bad en passant square ignored','4k3/8/8/8/8/8/8/R3K3 w Q e6 0 1','w']];
 for(const [name,text,t] of fens){reset(a);a.load(text);ok(a.msg()===''&&a.val('s.t')===t&&a.val('sans.length')===0&&a.val('s.ep')===null,'FEN '+name+': "'+a.msg()+'"')}
 reset(a,'cyl');a.load('4k3/8/8/8/8/8/4P3/4K3 w - - 0 1');ok(a.state().mode==='cyl','a FEN opens on the board you are playing');
 reset(a);a.load('4k3/8/8/8/8/8/4P3/4K3 w - - 0 1');a.load(a.ev('pgn()'));ok(a.msg()===''&&a.val('fen()').startsWith('4k3/8/8/8/8/8/4P3/4K3 w'),'the PGN of a game from a position comes back');

 /* ── the app's own PGN reads back, on every surface ── */
 let seed=5;const rnd=k=>(seed=(seed*1103515245+12345)&0x7fffffff)%k;
 let mism=0,games=0,plies=0;
 for(const m of['flat','cyl','bs','ba'])for(let g=0;g<12;g++){
  reset(a,m);
  for(let i=0;i<90&&!a.val('over');i++){
   const promo=a.val('moves.findIndex(x=>s.b[x.fy*8+x.fx].toLowerCase()===\'p\'&&(x.ty===0||x.ty===7))');
   const k=promo>=0?promo:rnd(a.val('moves.length'));
   a.ev(`doMove(${promo>=0?`{...moves[${k}],pr:'${'qrbn'[rnd(4)]}'}`:`moves[${k}]`})`);
  }
  const want=a.val('[sans,fen(),mode]'),text=a.ev('pgn()');
  reset(a,m);a.load(text);games++;plies+=want[0].length;
  const got=a.val('[sans,fen(),mode]');
  if(JSON.stringify(want)!==JSON.stringify(got)){mism++;console.log('round trip differs',m,a.msg(),text)}
 }
 ok(mism===0,'own PGN round trip: '+games+' random games, '+plies+' plies, '+mism+' differ');

 /* ── several games in one paste ── */
 reset(a);a.play('d2d4');
 const two='[White "A"]\n[Black "B"]\n[Result "1-0"]\n\n1. e4 e5 1-0\n\n[White "C"]\n[Black "D"]\n[Result "0-1"]\n\n1. d4 d5 0-1\n';
 a.load(two+'\n[White "E"]\n\n1. e4 Ke3 *');
 ok(a.list().length===2&&a.list()[0].opp==='A – B'&&a.list()[1].opp==='C – D','two good games saved, in the order pasted');
 ok(/Added 2 games/.test(a.msg())&&/1 could not be read \(game 3: /.test(a.msg()),'the report names the bad one: '+a.msg());
 ok(a.state().sans.join()==='d4'&&a.val('curArchId')===null,'the game on the board is left alone');
 a.load(two);ok(a.list().length===2&&/2 were already there/.test(a.msg()),'pasted again: nothing is duplicated');
 reset(a);a.load('1. e4 e5 1-0 1. d4 d5 0-1 1. c4 *');ok(a.list().length===3,'bare games one after another: '+a.list().length);
 reset(a);a.load('1. e4 e5 2. Nf3 1. d4 d5');ok(a.list().length===2,'a move 1 again starts the next game');

 /* ── a game in progress is kept, nothing asks to replace ── */
 reset(a);a.ev("openMenu('new')");a.ev("sO='b1';sS='w';stg()");a.$('ng').click();
 a.play('e2e4');await a.until('sans.length===2&&!busy');
 const mine=a.state();
 a.ev("openMenu('lib')");a.load(lichess);
 ok(!a.$('impGo').classList.contains('armed')&&a.$('impGo').textContent==='Load','no "replace" question');
 ok(a.list().length===2&&a.list()[1].res==='*'&&a.list()[1].n===2&&a.list()[1].you==='w','the game in progress is kept as Unfinished');
 ok(/kept in Saved games/.test(a.$('toast').textContent),'and the player is told');
 ok(a.state().sans.length===10,'the imported game is on the board');
 await wait(200);ok(a.state().sans.length===10&&!a.val('busy'),'the computer does not move in the imported game');
 ok(a.rows()[1].querySelector('[data-a="r"]')===null&&/Unfinished/.test(a.rows()[1].textContent),'unfinished computer game: Open, no Review');
 a.ev("openMenu('lib')");a.btn(1,'o').click();
 let st=a.state();
 ok(st.vsAI&&st.sans.join()===mine.sans.join()&&st.fen===mine.fen&&!st.over,'Open continues it against the computer');
 ok(a.list().length===2,'opening adds nothing');
 a.play(a.val('(m=>sq(m.fx,m.fy)+sq(m.tx,m.ty))(moves[0])'));await a.until('sans.length===4&&!busy');
 a.ev("openMenu('lib')");a.load('1. c4 *');
 ok(a.list().length===3&&a.list()[1].res==='*'&&a.list()[1].n===4,'set aside again: the same record, two moves longer ('+a.list().map(r=>r.n)+')');
 a.ev("openMenu('lib')");a.btn(1,'o').click();a.ev("end('White resigns — Black wins')");
 ok(a.list().length===3&&a.list()[0].res==='0-1'&&a.list()[0].n===4&&!a.list().some(r=>r.res==='*'&&r.n===4),'finishing it completes that record');

 /* ── the same game twice ── */
 reset(a);a.load(lichess);a.load(lichess);ok(a.list().length===1&&/already/.test(a.$('toast').textContent),'twice in a row: saved once');
 reset(a);a.load('1. e4 e5 2. Nf3');a.load('1. e4 e5 2. Nf3');ok(a.list().length===1,'an unfinished game twice: saved once ('+a.list().length+')');
 ok(a.list()[0].pgn==='1. e4 e5 2. Nf3','and keeps its own text');

 /* ── Paste, PGN, Delete, the sheet ── */
 reset(a);clip=chesscom;a.ev("openMenu('lib')");a.$('impPaste').click();await wait(30);
 ok(a.$('imp').value.includes('Qxf7#')&&/Pasted/.test(a.msg()),'Paste reads the clipboard through the app');
 a.$('impGo').click();ok(a.list().length===1,'then Load');
 clip='';a.ev("openMenu('lib')");a.$('impPaste').click();await wait(30);ok(/Nothing to paste/.test(a.msg()),'Paste with an empty clipboard says so');
 a.btn(0,'c').click();await wait(20);ok(clip.includes('[White "alice"]'),'PGN copies the game');
 a.$('impPaste').click();await wait(30);a.$('impGo').click();ok(a.list().length===1,'copy, paste, load: still one');
 a.ev("openMenu('lib');closeMenu();openMenu('lib')");ok(a.rows().length===1,'close and reopen the sheet');
 a.btn(0,'d').click();ok(a.list().length===1&&/Tap again/.test(a.btn(0,'d').textContent),'Delete asks first');
 await wait(500);a.btn(0,'d').click();ok(a.list().length===0&&/No saved Standard games/.test(a.$('hl').textContent),'second tap deletes');
 a.ev("openMenu('lib')");a.load(lichess);ok(a.list().length===1,'the deleted game can be imported again');
 {const e=new a.w.KeyboardEvent('keydown',{key:'f',bubbles:true});const f=a.val('mf');a.$('imp').dispatchEvent(e);ok(a.val('mf')===f,'typing f in the box does not flip the board')}

 /* ── during a review, a what-if line, the analysis ── */
 reset(a,'cyl');a.ev('RV.q=0');
 a.load('[Variant "Cylinder"]\n\n1. f3 e5 2. g4 Qh4');a.ev("openMenu('lib')");a.btn(0,'r').click();
 await a.until('RV.on&&!!RV.data',120000);
 a.ev("openMenu('lib')");a.load('[Variant "Cylinder"]\n\n1. h4 e5 2. a3 d5 *');
 ok(!a.val('RV.on')&&a.$('rv').hidden&&!a.w.document.body.classList.contains('rvm'),'import during a review closes it');
 ok(a.state().sans.join()==='h4,e5,a3,d5'&&/to move/.test(a.$('st').textContent),'and shows the new game: '+a.$('st').textContent);
 ok(a.list().find(r=>r.n===4&&r.res!=='*').rv,'the finished game kept its analysis');
 a.ev('openReview()');ok(a.val('RV.on'),'review of the imported game starts');
 a.ev("openMenu('lib')");a.load('[Variant "Cylinder"]\n\n1. a4 *');/* while it is still analysing */
 ok(!a.val('RV.on')&&a.state().sans.join()==='a4','import during the analysis stops it');
 await wait(300);ok(a.state().sans.join()==='a4'&&a.$('rv').hidden,'nothing comes back afterwards');
 a.ev("openMenu('lib')");a.btn(a.list().findIndex(r=>r.res==='0-1'),'r').click();await a.until('RV.on&&!!RV.data',60000);
 a.ev("viewTo(1);rvStage('walk')");
 a.ev("(()=>{const P=RV.POS[1],m=legal(P).find(m=>sq(m.fx,m.fy)==='b8');if(typeof rvPlay==='function')rvPlay(m)})()");
 a.ev("openMenu('lib')");a.btn(0,'o').click();
 ok(!a.val('RV.on')&&a.val('!RV.x'),'Open during a review (with a line) closes it');

 /* ── other screens that borrow the board ── */
 for(const [name,openIt,isOn] of[['a lesson',"lnOpen('lesson',0)",'LN.on'],['a puzzle',"pzOpen('flat')",'PZ.on'],['the opening explorer',"document.getElementById('xpOpen').click()",'!!BX']]){
  reset(a);a.play('e2e4');a.ev(openIt);await a.until(isOn);await wait(100);
  a.ev("openMenu('lib')");a.load(lichess);
  ok(!a.val(isOn)&&a.state().sans.length===10,'import during '+name);
  ok(a.list().length===2&&a.list().some(r=>r.res==='*'&&r.n===1),'during '+name+': the game in progress is kept, not the borrowed board');
 }
 /* a promotion waiting to be chosen */
 reset(a);a.load('4k3/P7/8/8/8/8/8/4K3 w - - 0 1');a.ev("askPromo(moves.find(m=>m.fx===0&&m.fy===1))");a.ev("openMenu('lib')");a.load('1. e4 *');
 ok(a.val('pend')===null&&a.$('pk').style.display==='none','import while the promotion picker is open');

 /* ── switching boards ── */
 reset(a);a.load('[Variant "Cylinder"]\n\n1. h4 e5 *');
 ok(a.val('sM')==='cyl'&&a.rows().length===1,'a Cylinder game moves you to the Cylinder board, and is in the list');
 a.ev("setWorld('flat')");ok(a.rows().length===0&&/other boards too \(1\)/.test(a.$('hl').textContent),'Classical list hides it behind the switch');
 a.w.document.querySelector('#hl .hall').click();ok(a.rows().length===1,'and shows it');
 a.ev("openMenu('lib')");a.btn(0,'o').click();ok(a.state().mode==='cyl'&&a.state().sans.join()==='h4,e5','Open from the other board');

 /* ── a game on two devices is the one thing that asks ── */
 reset(a);a.play('e2e4');a.ev("net={gid:'x',role:'host',peer:'P',host:'',port:0};openMenu('lib')");a.load('1. d4 *');
 ok(a.$('impGo').textContent.includes('Leave network game?')&&a.state().sans.join()==='e4','a live network game asks before it is left');
 await wait(500);a.$('impGo').click();ok(a.state().sans.join()==='d4'&&a.val('net')===null,'second tap loads');

 /* ── many games, long games, full storage ── */
 reset(a);{let t='';for(let i=0;i<120;i++)t+=`[White "P${i}"]\n\n1. e4 e5 1-0\n\n`;a.load(t);ok(a.list().length===120&&a.rows().length===5,'no limit of 40, the latest five in view: '+a.list().length+' / '+a.rows().length);
  const old=a.w.document.querySelector('#hl details.hold');ok(/115 older games/.test(old.querySelector('summary').textContent),'the older ones are folded away');
  old.open=true;await wait(60);ok(a.rows().length===105,'opened, a hundred more are drawn',a.rows().length);
  old.querySelector('.hall').click();ok(a.rows().length===120,'and the rest on request',a.rows().length)}
 a.ev("histWrite(histRead())");ok(a.list().length===120,'saving again keeps them all');
 {let t='';for(let i=0;i<240;i++){const k=i*2+1;t+=`${k}. Nf3 Nf6 ${k+1}. Ng1 Ng8 `}reset(a);const t0=Date.now();a.load(t);ok(a.state().sans.length===960&&Date.now()-t0<20000,'a 960-ply game loads ('+(Date.now()-t0)+' ms)')}
 reset(a);a.play('e2e4');
 a.ev("window.__set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='cos_hist')throw new Error('QuotaExceededError');return __set.call(this,k,v)}");
 a.ev("openMenu('lib')");a.load(lichess);
 ok(/no room/i.test(a.msg())&&a.state().sans.join()==='e4','full storage: the game in progress is not given up: '+a.msg());
 a.ev('Storage.prototype.setItem=__set');

 /* ── an imported game that is played on keeps its import ── */
 reset(a);a.load('1. e4 e5 2. Nf3');a.ev('viewTo(sans.length)');a.play('b8c6');
 a.ev("openMenu('lib')");a.load('1. c4 *');
 ok(a.list().length===3&&a.list().some(r=>r.pgn==='1. e4 e5 2. Nf3'&&r.n===3)&&a.list().some(r=>r.n===4&&!r.imp),'the import stays, the line played on is added ('+a.list().map(r=>r.n)+')');
 a.ev("openMenu('lib')");a.btn(a.list().findIndex(r=>r.pgn==='1. e4 e5 2. Nf3'),'o').click();
 ok(a.state().sans.length===3,'Open on the import shows the import');

 /* ── restart ── */
 reset(a);a.ev("openMenu('new')");a.ev("sO='h';stg()");a.$('ng').click();a.play('e2e4');a.play('e7e5');a.play('g1f3');
 a.ev("openMenu('lib')");a.load('1. c4 *');a.ev("openMenu('lib')");a.btn(a.list().findIndex(r=>!r.imp),'o').click();a.play('b8c6');
 const store=a.snapshot(),was=a.state();a.dom.window.close();
 const b=await boot(store);b.ev("NAV.hide()");
 ok(b.state().sans.join()===was.sans.join()&&b.val('curArchId')===was.curArchId,'after a restart the game is still tied to its saved record');
 b.ev("openMenu('lib')");b.load('1. d4 *');
 ok(b.list().length===3&&b.list().find(r=>r.id===was.curArchId).n===4,'so setting it aside updates that record ('+b.list().map(r=>r.n)+')');
 ok(b.rows().length===3,'list after restart');
 /* a list saved by version 2.10 still opens */
 const c=await boot({cos_hist:JSON.stringify([{id:1766000000000,pgn:'[Event "Chess Variants"]\n[White "You"]\n[Black "Maia 1500"]\n[Result "1-0"]\n\n1. e4 e5 1-0',res:'1-0',txt:'Black resigns — White wins',n:2,opp:'Maia 1500',mode:'flat',you:'w'},null,{id:2}])});
 c.ev("NAV.hide();openMenu('lib')");ok(c.rows().length===1,'old list, broken entries skipped');
 c.btn(0,'o').click();ok(c.$('rt').textContent==='Black resigns — White wins','an old saved game opens with its own result text');

 ok(errs.length===0,'no errors in the page: '+[...new Set(errs)].join(' | '));
 console.log((bad?bad+' FAILED of ':'all ')+n+' import checks'+(bad?'':' passed'));
 process.exit(bad?1:0);
})().catch(e=>{console.error(e);console.log([...new Set(errs)]);process.exit(1)});
