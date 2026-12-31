/* The board editor and analysis board (editor.js) in a simulated page (jsdom): positions that are refused and why,
   castling, en passant, FEN, touching the board, and playing from a position without losing the game in progress.
   Run: node tools/app-tests/editor.js   (needs jsdom, or NODE_PATH pointing at it) */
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
 const until=async(x,ms=30000)=>{const t=Date.now();while(!ev(x)){if(Date.now()-t>ms)throw new Error('timeout: '+x);await wait(20)}};
 await until("typeof NAV==='object'&&!!s&&typeof BE==='object'");
 await wait(500);
 const $=q=>w.document.querySelector(q),click=q=>$(q).click(),back=()=>ev('window.__back()');
 const press=(el,t,x,y)=>el.dispatchEvent(Object.assign(new w.MouseEvent(t,{clientX:x,clientY:y,bubbles:true,cancelable:true,button:0}),{pointerId:1,pointerType:'mouse'}));
 /* the middle of a square, on the board as drawn */
 const at=sq=>{const f='abcdefgh'.indexOf(sq[0]),r=8-+sq[1],fl=ev('flipped()'),P=ev('P'),C=ev('C'),cy=ev('CY');
  return[P+((fl?7-f:f)+.5)*C,P+((fl?7-r:r)+.5)*C-cy]};
 const tap=sq=>{const [x,y]=at(sq),cv=$('#cv');press(cv,'pointerdown',x,y);press(cv,'pointerup',x,y)};
 const drag=(a,z)=>{const cv=$('#cv'),p=at(a),q=z?at(z):[700,700];press(cv,'pointerdown',...p);press(cv,'pointermove',...q);press(cv,'pointerup',...q)};
 const tool=t=>{const b=$('#beBot button[data-t="'+t+'"], #beTop button[data-t="'+t+'"]');press(b,'pointerdown',0,0);press(b,'pointerup',0,0)};
 const fen=()=>ev('beFen()'),msg=()=>$('#beMsg').textContent,load=f=>ev('beApplyFen('+JSON.stringify(f)+')');
 const items=()=>[...w.document.querySelectorAll('#hold [data-n] span')].map(x=>x.textContent);
 const item=t=>[...w.document.querySelectorAll('#hold [data-n]')].find(b=>b.textContent.startsWith(t));

 /* a game in progress, which the editor must leave alone */
 ev("sM=mode='flat';vsAI=false;newGame();doMove(moves.find(m=>m.fx===4&&m.fy===6&&m.ty===4))");
 const game=ev('fen()');
 ev('NAV.show("lib")');
 ok(!!$('#beOpen')&&!$('#beOpen').disabled,'the Games tab offers the board editor');
 click('#beOpen');await wait(100);
 ok(ev('BE.on')&&!$('#be').hidden&&!$('#beTop').hidden&&!$('#beBot').hidden&&ev('!NAV.on'),'it opens on the board screen');
 ok(fen()==='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1','from the starting position',fen());
 ok($('#beTop').children.length===8&&$('#beBot').children.length===8&&$('#beBot button[data-t="P"]')&&$('#beTop button[data-t="p"]'),'with the pieces above and below, Black’s at the top');
 ok(msg()==='White to play','and says whose turn it is',msg());
 click('#beFlip');ok(!!$('#beTop button[data-t="P"]'),'turning the board swaps the two rows');click('#beFlip');

 /* touching the board */
 drag('e2','e4');ok(/4P3/.test(fen()),'a piece is dragged to another square',fen());
 drag('d1',null);ok(!/Q/.test(fen().split(' ')[0]),'and off the board to remove it',fen());
 tool('Q');tap('d1');ok(/RNBQKBNR/.test(fen()),'a piece picked from the row is put down by a tap',fen());
 tap('d1');ok(!/Q/.test(fen().split(' ')[0]),'and a second tap takes it off');
 tool('erase');tap('a1');ok(fen().split(' ')[2]==='Kkq','the bin removes a piece, and the castling that needed it goes',fen());
 tool('move');

 /* what cannot be */
 const refused=(f,re,what)=>{load(f);ok(re.test(msg())&&$('#beAn').disabled&&$('#beMsg').classList.contains('bad'),what,msg())};
 refused('8/8/8/8/8/8/8/4K3 w - - 0 1',/Black has no king/,'no black king');
 refused('4k3/8/8/8/8/8/8/3KK3 w - - 0 1',/more than one king/,'two white kings');
 refused('4k3/8/8/8/8/8/8/P3K3 w - - 0 1',/first or last rank/,'a pawn on the first rank');
 refused('4k3/8/8/8/8/P7/PPPPPPPP/4K3 w - - 0 1',/more than 8 pawns/,'nine pawns');
 refused('4k3/8/8/8/8/8/PPPPPPPP/QQ2K3 w - - 0 1',/promoted/,'two queens with all eight pawns');
 refused('4k3/8/8/8/8/8/PPPPPPPP/B1B1K3 w - - 0 1',/promoted/,'two bishops on one colour with all eight pawns');
 refused('8/8/8/3kK3/8/8/8/8 w - - 0 1',/next to each other/,'kings side by side');
 refused('4k3/8/8/8/8/8/8/K3R3 w - - 0 1',/Black is in check/,'the side not to move in check');
 refused('4k3/8/3N1N2/8/8/8/8/K7 b - - 0 1',/double check/,'two knights both giving check');
 ok(load('not a fen')===false,'text that is not a FEN is turned down');
 load('4k3/8/8/8/8/8/PPPPPPP1/QQ2K3 w - - 0 1');ok(msg()==='White to play','two queens with a pawn missing are fine',msg());

 /* castling, en passant, side to move */
 load('r3k2r/8/8/3pP3/8/8/8/R3K2R w KQkq d6 0 9');
 ok(fen()==='r3k2r/8/8/3pP3/8/8/8/R3K2R w KQkq d6 0 9','a full FEN is kept as written',fen());
 click('#beFil');
 const q=s=>$('#beSheet '+s);
 ok(q('[data-cr="K"]').classList.contains('on')&&q('[data-ep]').textContent==='d6','the Filters sheet shows castling and en passant');
 q('[data-cr="K"]').click();ok(fen().split(' ')[2]==='Qkq','a castling right is switched off',fen());
 q('[data-ep]').click();ok(fen().split(' ')[3]==='-','and en passant',fen());
 q('[data-turn="b"]').click();ok(fen().split(' ')[1]==='b'&&!q('[data-ep]')&&msg()==='Black to play','Black to play',fen());
 ok(back()===true&&!$('#beSheet')&&ev('BE.on'),'Back closes the sheet first');
 load('4k3/8/8/8/8/8/8/4K3');click('#beFil');ok([...w.document.querySelectorAll('#beSheet [data-cr]')].every(b=>b.disabled),'no castling without king and rook at home');back();
 load('4k3/8/8/8/8/8/8/4K2R w K - 0 1');tool('erase');tap('h1');tool('R');tap('h1');
 ok(fen().split(' ')[2]==='K','a rook put back gets its castling back',fen());

 /* the menu */
 load('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
 ok(msg()==='Stalemate. Draw.'&&!$('#beAn').disabled,'a stalemate is legal, and said',msg());
 click('#beMenu');ok(!items().some(t=>/Play/.test(t))&&items().includes('Clear board'),'but cannot be played from',items());
 item('Clear board').click();ok(fen().startsWith('8/8/8/8/8/8/8/8 '),'Clear board');
 click('#beMenu');item('Starting position').click();ok(fen().startsWith('rnbqkbnr/'),'Starting position');

 /* analysis */
 load('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 30');
 click('#beAn');await wait(100);
 ok(ev('BE.view')==='an'&&!$('#an').hidden&&!$('#anTop').hidden&&$('#be').hidden,'Analysis board opens');
 await until("$be('anScore').textContent!==''",60000);
 await until("/#1/.test($be('anLines').textContent)",60000);
 ok(/Rd8#/.test($('#anLines').textContent),'the engine finds the mate',$('#anLines').textContent);
 click('#anLines button[data-u]');await wait(50);
 ok(/Rd8#/.test($('#ml').textContent)&&/Checkmate\. White wins/.test($('#anInfo').textContent),'a tap on a line plays its move',$('#ml').textContent);
 click('#vp');ok(ev('BA.k')===0,'and the arrows step back');
 tap('d1');tap('d3');ok(ev('BA.k')===1&&/Rd3/.test($('#ml').textContent),'moves can be tried on the board',$('#ml').textContent);
 ok(back()===true&&ev('BE.view')==='edit'&&fen()==='6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 30','Back returns to the editor, the position as it was',fen());
 ok(back()===true&&!ev('BE.on')&&ev('BX')===null,'Back again closes it');
 ok(ev('fen()')===game&&ev('mode')==='flat','the game in progress is untouched',ev('fen()'));

 /* from the board's own menu, then play from the position */
 click('#beHere');await wait(50);ok(ev('BE.on')&&fen().split(' ')[0]===game.split(' ')[0],'the board’s menu edits the position on it',fen());
 load('4k3/8/8/8/8/8/4P3/4K3 w - - 0 1');
 click('#beMenu');item('Play over the board').click();await wait(200);
 ok(!ev('BE.on')&&ev('!vsAI')&&ev('fen()')==='4k3/8/8/8/8/8/4P3/4K3 w - - 0 1','a game for two starts from it',ev('fen()'));
 ok(ev('histRead().length')>=1&&/1\. e4/.test(ev('histRead()[0].pgn')),'the game that was in progress is kept in Saved games');
 ev('NAV.show("lib")');click('#beOpen');await wait(50);
 click('#beMenu');item('Play against computer').click();item('Play Black').click();await wait(200);
 ok(ev('vsAI')&&ev('hw')===false&&ev('!NAV.on'),'or against the computer, with the colour chosen, staying on the board',[ev('vsAI'),ev('hw'),ev('NAV.on')]);

 /* the other boards */
 ev("vsAI=false;newGame();NAV.show('new');setWorld('cyl');NAV.show('lib')");click('#beOpen');await wait(50);
 ok(ev('BE.m')==='cyl'&&/^Cylinder · /.test(msg()),'the editor follows the board chosen',msg());
 load('4k3/8/8/8/7q/8/8/1K6 w - - 0 1');click('#beAn');await until("$be('anLines').querySelector('button[data-u]')!==null",60000);
 ok(/Built-in/.test($('#anInfo').textContent),'Cylinder is analysed by the built-in engine',$('#anInfo').textContent);
 back();back();
 ev("setWorld('flat');NAV.show('new');sM=mode='frc';NAV.show('lib')");ev("openEditor(null,'frc')");await wait(50);
 load('nrk5/8/8/8/8/8/8/1RK4R w KQkq - 0 1');
 ok(fen().split(' ')[2]==='KQq','Fischer random: castling follows the king and rooks where they stand',fen());
 back();

 ok(!errs.length,'no script errors',errs.slice(0,5));
 console.log(bad?bad+' of '+n+' checks FAILED':n+' checks passed');process.exit(bad?1:0);
})().catch(e=>{console.error(e,errs.slice(0,5));process.exit(1)});
