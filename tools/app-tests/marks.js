/* Checks Game review's special labels (marks.js and the labelling in review.js): "Forced" on every board, and the optional
   "Great" and "Brilliant". The app's own rules and built-in engine, outside a browser. node tools/app-tests/marks.js  (exits 1 on a failure) */
const vm=require('vm'),fs=require('fs');
const W=require('path').join(__dirname,'../../app/src/main/assets/www/js/');
const store={},ls={getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
function stub(){const f=function(){};return new Proxy(f,{get:(t,k)=>k===Symbol.toPrimitive?()=>0:k==='length'?0:stub(),set:()=>true,apply:()=>stub(),construct:()=>stub(),has:()=>true})}
const doc=stub();doc.getElementById=()=>stub();doc.querySelectorAll=()=>[];doc.querySelector=()=>stub();doc.createElement=()=>stub();doc.addEventListener=()=>{};doc.documentElement=stub();doc.fonts=undefined;doc.body=stub();
const c=vm.createContext({Pieces:{url:()=>'',img:()=>null,use(){},svgOf(){}},document:doc,localStorage:ls,performance:{now:()=>Date.now()},navigator:{},setInterval:()=>0,setTimeout:()=>0,clearTimeout(){},requestAnimationFrame:()=>0,console,getComputedStyle:()=>({getPropertyValue:()=>''}),addEventListener(){},Date,Math,JSON,Promise,Map,Set,WeakMap,Array,Object,String,Number,Float32Array,Int8Array,Int16Array,Uint16Array,Int32Array,Uint32Array,TextDecoder,RegExp,fetch:()=>Promise.reject(new Error('x')),Worker:function(){throw new Error('no')}});
c.window=c;c.globalThis=c;
for(const f of['i18n.js','fr-explain.js','theme.js','maia.js','maia-proxy.js','sf.js','engine.js','engine-proxy.js','app.js','games.js','explain.js','marks.js','phases.js','review.js'])
 vm.runInContext(fs.readFileSync(W+f,'utf8'),c,{filename:f});
const ev=x=>vm.runInContext(x,c);let bad=0;
const ok=(name,v,got)=>{console.log((v?'ok   ':'FAIL ')+name+(v||got===undefined?'':'  → '+JSON.stringify(got)));if(!v)bad++};
ev(`var P0=f=>parseFEN(f).s;
function uci(P,u){const m=legal(P).find(m=>sq(m.fx,m.fy)+sq(m.tx,m.ty)===u.slice(0,4));if(!m)throw new Error('illegal '+u+' '+mode);return u[4]?{...m,pr:u[4]}:m}
function on(md,f){mode=md;Eng.setMode(md);return f()}`);
const q=JSON.stringify,forced=(md,fen)=>ev(`on(${q(md)},()=>Marks.forced(P0(${q(fen)})))`),
 sac=(md,fen,u)=>ev(`on(${q(md)},()=>{const P=P0(${q(fen)});return Marks.sacrifice(P,uci(P,${q(u)}))})`);

/* ───── forced: only one legal move, by each board's own rules ───── */
ok('classical: the only move out of check',forced('flat','7k/6Q1/8/8/8/8/8/K7 b - - 0 1'));
ok('three moves are a choice',!forced('flat','7k/8/8/8/8/8/8/K7 w - - 0 1'));
ok('a lone pawn promotion is a choice of four pieces',!forced('flat','8/1P6/8/8/8/7k/2q5/K7 w - - 0 1')&&ev(`on('flat',()=>legal(P0('8/1P6/8/8/8/7k/2q5/K7 w - - 0 1')).length)`)===1,ev(`on('flat',()=>legal(P0('8/1P6/8/8/8/7k/2q5/K7 w - - 0 1')).map(m=>sq(m.fx,m.fy)+sq(m.tx,m.ty)))`));
/* the cylinder's seam takes away a flight square that the classical board has */
const seam='7k/8/8/8/8/8/1r6/K7 w - - 0 1';
ok('classical and cylinder differ: each uses its own moves',ev(`on('flat',()=>legal(P0('${seam}')).length)`)===1&&forced('flat',seam)&&!forced('cyl','k7/8/8/8/8/8/8/K7 w - - 0 1'));
for(const md of['cyl','bs','ba']){
 const r=ev(`on(${q(md)},()=>{let seed=7,P,out={one:0,wrong:0};const rnd=()=>(seed=(seed*1103515245+12345)&0x7fffffff)/0x7fffffff;
  for(let g=0;g<60;g++){P=P0(START);for(let i=0;i<120;i++){const L=legal(P);if(!L.length)break;const f=Marks.forced(P);if(f)out.one++;if(f!==(Marks.choices(P).length===1))out.wrong++;P=apply(P,L[rnd()*L.length|0])}}return out})`);
 ok(md+': forced exactly when the board has one legal move ('+r.one+' seen in random games)',r.one>0&&!r.wrong,r);
}

/* ───── sacrifices ───── */
ok('bishop given on h7 is a sacrifice',sac('flat','r1bq1rk1/pppn1ppp/4p3/3pP3/3P4/3B1N2/PPP2PPP/R2QK2R w KQ - 0 1','d3h7'));
ok('knight takes a defended pawn: a sacrifice',sac('flat','4k3/8/3p4/4p3/8/5N2/8/4K3 w - - 0 1','f3e5'));
ok('rook for a bishop (the exchange) counts',sac('flat','4k3/2p5/3b4/8/8/8/3R4/4K3 w - - 0 1','d2d6'));
ok('a knight for two pawns counts (Morphy, Opera game)',sac('flat','rn2kb1r/p3qppp/2p2n2/1p2p1B1/2B1P3/1QN5/PPP2PPP/R3K2R w KQkq - 0 10','c3b5'));
ok('a queen left to be taken counts',sac('flat','4k3/8/5n2/8/8/8/3Q4/4K3 w - - 0 1','d2d5'));
ok('not: a simple recapture',!sac('flat','4k3/2p5/3N4/8/8/8/3R4/4K3 b - - 0 1','c7d6'));
ok('not: an even trade, piece for piece',!sac('flat','4k3/2p5/3n4/8/4N3/8/8/4K3 w - - 0 1','e4d6'));
ok('not: taking a free piece',!sac('flat','4k3/8/3b4/8/8/8/3R4/4K3 w - - 0 1','d2d6'));
ok('not: a knight taken back at once by a piece of the same worth, a pawn down',!sac('flat','r6k/1pp3pp/1pnp2n1/5r2/1PB2P1q/P3PQ1P/1BP5/R4RK1 b - - 2 1','c6e5'));
ok('a queen given when every other move gets mated (Anderssen, Evergreen game)',sac('flat','1r2k1r1/pbppnp1p/1b3P2/8/Q7/B1PB1q2/P4PPP/3R2K1 w - - 0 21','a4d7'));
ok('not: a pawn offered (the Queen’s Gambit)',!sac('flat','rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w KQkq - 0 2','c2c4'));
ok('not: a move that loses nothing',!sac('flat','rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1','g1f3'));
/* the queen on a1 is trapped: every move loses it, so nothing is given up by choice */
ok('not: material that was lost whatever was played',!sac('flat','4k3/8/8/8/8/1pp5/PP6/Q1b1K3 w - - 0 1','e1f2')===true);
ok('cylinder: a knight offered across the seam',sac('cyl','4k3/8/8/8/r1P5/8/6N1/4K3 w - - 0 1','g2h4'));
ok('the same move is safe on the classical board',!sac('flat','4k3/8/8/8/r1P5/8/6N1/4K3 w - - 0 1','g2h4'));
ok('bounce: a knight offered to a bishop off the wall',sac('bs','4k3/8/8/5b2/8/8/8/K3N3 w - - 0 1','e1g2'));

/* ───── counts, accuracy and the labels in the review's data ───── */
/* Qg7+ leaves Black one move, the capture */
const set=(fen,moves,o)=>ev(`(()=>{mode='flat';const P=[P0(${q(fen)})],M=[];for(const u of ${q(moves)}){const m=uci(P[P.length-1],u);M.push(m);P.push(apply(P[P.length-1],m))}
 RV.POS=P;RV.MV=M;RV.top=${!!o.top};return rvFinish(${q(o.d)},'sf')})()`);
const F='6k1/8/8/8/8/8/6Q1/K7 w - - 0 1',d0={ev:[90,50,10],best:[null,null,null],ex:[{},{},{}],tg:['great',null]};
let d=set(F,['g2g7','g8g7'],{top:false,d:d0});
ok('the only legal reply is Forced, not Best, and gives nothing away',d.tag[1]==='forced'&&d.cls[1]===0&&d.loss[1]===0&&d.acc[1]>99.9,d);
ok('it is counted as Forced only',d.tcnt[1].forced===1&&d.cnt[1].every(n=>n===0),d.cnt);
ok('option off: no great label, the move keeps its grade',d.tag[0]===null&&d.cls[0]===5&&d.tcnt[0].great===0&&d.cnt[0][5]===1,d);
d=set(F,['g2g7','g8g7'],{top:true,d:d0});
ok('option on: the stored label shows, counts as its own line, and the move counts as perfect',d.tag[0]==='great'&&d.cls[0]===0&&d.loss[0]===0&&d.tcnt[0].great===1&&d.cnt[0].every(n=>n===0)&&d.acc[0]>99.9,d);
ok('each move is counted once',[0,1].every(s=>d.cnt[s].reduce((a,b)=>a+b,0)+Object.values(d.tcnt[s]).reduce((a,b)=>a+b,0)===d.nm[s]));

/* ───── which moves get a label, with each engine ───── */
ev(`var calls=[];SF.init=async()=>{};
SF.search=async(fen,o)=>{calls.push(o.searchmoves?'others':'all');return o.searchmoves?{best:o.searchmoves[0],cp:OTHER,mate:null}:{best:TOP,cp:300,mate:null}};
var OTHER=-300,TOP='d5c7';
var run=async(eg,fen,u,e0ev,best,prev)=>{mode='flat';calls=[];RV.q=1;const P=P0(fen),m=uci(P,u),e0={ev:e0ev,best:best?uci(P,best):m,ex:{}},e1={ev:e0ev,best:null,ex:{}};
 /* prev: the square the opponent has just moved to, as 'd4' */
 return rvTagOne(eg,P,0,m,e0,e1,prev?{tx:'abcdefgh'.indexOf(prev[0]),ty:8-prev[1]}:null)}`);
const fork='r3k3/8/8/3N4/8/8/8/4K3 w q - 0 1',bxh7='r1bq1rk1/pppn1ppp/4p3/3pP3/3P4/3B1N2/PPP2PPP/R2QK2R w KQ - 0 1';
const run=(...a)=>ev(`run(${a.map(q).join()})`),calls=()=>ev('calls.join()');
(async()=>{
 ok('Stockfish: the one good move is Great',await run('sf',fork,'d5c7',75)==='great'&&calls()==='others',calls());
 ev('OTHER=300');ok('Stockfish: not Great when another move is as good',await run('sf',fork,'d5c7',75)===null);
 ev('OTHER=-300');ok('Stockfish: a sacrifice that is the only good move is Brilliant',await run('sf',bxh7,'d3h7',75)==='brilliant'&&calls()==='others',calls());
 ev('OTHER=300');ok('Stockfish: not Brilliant when another move is as good',await run('sf',bxh7,'d3h7',75)===null);
 ev('OTHER=900');ok('Stockfish: not Brilliant when already winning without it',await run('sf',bxh7,'d3h7',99)===null);
 ev('OTHER=-900');ok('Stockfish: nothing in a bad position, however much worse the rest is',await run('sf',bxh7,'d3h7',30)===null&&await run('sf',fork,'d5c7',30)===null);
 ev('OTHER=150');ok('Stockfish: not Great when another move is still clearly ahead',await run('sf',fork,'d5c7',90)===null);
 ok('Stockfish: a sacrifice can still be Brilliant then',await run('sf',bxh7,'d3h7',90)==='brilliant');
 /* taking the queen is the only good move */
 ev('OTHER=-300');const take='4k3/8/8/8/3q4/8/8/3RK2R w K - 0 1';
 ok('Stockfish: taking a piece that has been standing there can be Great',await run('sf',take,'d1d4',75,null,'e8')==='great');
 ok('Stockfish: taking back on the square just moved to is not Great',await run('sf',take,'d1d4',75,null,'d4')===null&&calls()==='');
 ok('Stockfish: a mate on the move is not Great',await run('sf','6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1','a1a8',100)===null&&calls()==='');
 ev('OTHER=-300');
 ok('a move the engine did not choose gets nothing',await run('sf',bxh7,'d3h7',75,'e1g1')===null&&await run('sf',fork,'d5c7',75,'e1e2')===null);
 ok('few moves: not Great',await run('sf','7k/8/8/8/8/8/8/K7 w - - 0 1','a1b1',50)===null&&calls()==='');
 ev(`TOP='d5c7'`);ok('Maia review: Stockfish judges, great',await run('mj',fork,'d5c7',40,'e1e2')==='great'&&calls()==='all,others',calls());
 ev(`TOP='e1e2'`);ok('Maia review: nothing when Stockfish prefers another move',await run('mj',fork,'d5c7',75)===null);
 ev(`TOP='d3h7'`);ok('Maia review: brilliant',await run('mj',bxh7,'d3h7',40,'e1g1')==='brilliant');

 /* the built-in engine itself, on each board: the only move that saves the queen or wins one */
 for(const md of['flat','cyl','bs','ba']){
  const r=await ev(`(async()=>{mode='${md}';Eng.setMode('${md}');RV.q=1;const P=P0('4k3/8/8/8/3q4/8/8/3RK2R w K - 0 1'),m=uci(P,'d1d4'),e={ev:90,best:m,ex:{}};return rvTagOne('bi',P,0,m,e,{ev:90,best:null,ex:{}})})()`);
  ok(md+' built-in: the only move that wins the queen is Great',r==='great',r);
  const s=await ev(`(async()=>{mode='${md}';Eng.setMode('${md}');const P=P0(START),m=uci(P,'e2e4'),e={ev:55,best:m,ex:{}};return rvTagOne('bi',P,0,m,e,{ev:55,best:null,ex:{}})})()`);
  ok(md+' built-in: an opening move gets no label',s===null,s);
 }
 console.log(bad?bad+' FAILED':'all passed');process.exit(bad?1:0);
})();
