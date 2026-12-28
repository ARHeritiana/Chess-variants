// Fischer random (Chess960): start positions, castling, the published perft positions on the app's rules and on the
// built-in engine, FEN / PGN round trips and a saved game. usage: node tools/app-tests/frc.js [perft depth, default 3]
const vm=require('vm'),fs=require('fs'),assert=require('assert');
const W=require('path').join(__dirname,'../../app/src/main/assets/www/js/');
const store={};
const ls={getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
function stub(){const f=function(){};return new Proxy(f,{get:(t,k)=>k===Symbol.toPrimitive?()=>'':k==='length'?0:stub(),set:()=>true,apply:()=>stub(),construct:()=>stub(),has:()=>true})}
function app(){
 const doc=stub();doc.getElementById=()=>stub();doc.querySelectorAll=()=>[];doc.querySelector=()=>stub();doc.createElement=()=>stub();doc.addEventListener=()=>{};doc.documentElement=stub();doc.fonts=undefined;
 const c=vm.createContext({Pieces:{url:()=>'',img:()=>null,use(){},svgOf(){}},document:doc,localStorage:ls,performance:{now:()=>Date.now()},navigator:{},setInterval:()=>0,setTimeout:()=>0,clearTimeout(){},requestAnimationFrame:()=>0,console,getComputedStyle:()=>({getPropertyValue:()=>''}),addEventListener(){},matchMedia:()=>({matches:false,addEventListener(){}}),fetch:()=>Promise.reject(new Error('x')),Worker:function(){throw new Error('no')}});
 c.window=c;c.globalThis=c;
 for(const f of['i18n.js','theme.js','maia.js','maia-proxy.js','sf.js','engine.js','engine-proxy.js','app.js','games.js'])vm.runInContext(fs.readFileSync(W+f,'utf8'),c,{filename:f});
 return c;
}
const c=app(),ev=x=>vm.runInContext(x,c),J=x=>JSON.parse(ev('JSON.stringify('+x+')'));
const DEPTH=+process.argv[2]||3;

/* ── the 960 start positions ── */
const ranks=J('[...Array(960).keys()].map(f960Rank)');
assert.strictEqual(ranks[518],'RNBQKBNR');assert.strictEqual(ranks[0],'BBQNNRKR');assert.strictEqual(ranks[959],'RKRNNQBB');
assert.strictEqual(new Set(ranks).size,960);
for(const r of ranks){
 assert.strictEqual([...r].sort().join(''),'BBKNNQRR');
 assert.ok((r.indexOf('B')+r.lastIndexOf('B'))%2===1,'bishops on opposite colours: '+r);
 assert.ok(r.indexOf('R')<r.indexOf('K')&&r.indexOf('K')<r.lastIndexOf('R'),'king between the rooks: '+r);
}
for(const n of[0,1,284,518,959]){
 assert.strictEqual(ev(`f960Number(parseFEN(f960FEN(${n}),true).s.b)`),n);
 assert.strictEqual(ev(`castleField(parseFEN(f960FEN(${n}),true).s)`),'KQkq');
}
console.log('960 start positions: ok');

/* ── perft: positions and counts from chessprogramming.org/Chess960_Perft_Results ── */
const PERFT=[
 ['bqnb1rkr/pp3ppp/3ppn2/2p5/5P2/P2P4/NPP1P1PP/BQ1BNRKR w HFhf - 2 9',21,528,12189,326672],
 ['2nnrbkr/p1qppppp/8/1ppb4/6PP/3PP3/PPP2P2/BQNNRBKR w HEhe - 1 9',21,807,18002,667366],
 ['b1q1rrkb/pppppppp/3nn3/8/P7/1PPP4/4PPPP/BQNNRKRB w GE - 1 9',20,479,10471,273318],
 ['qbbnnrkr/2pp2pp/p7/1p2pp2/8/P3PP2/1PPP1KPP/QBBNNR1R w hf - 0 9',22,593,13440,382958],
 ['1nbbnrkr/p1p1ppp1/3p4/1p3P1p/3Pq2P/8/PPP1P1P1/QNBBNRKR w HFhf - 0 9',28,1120,31058,1171749],
 ['qnbnr1kr/ppp1b1pp/4p3/3p1p2/8/2NPP3/PPP1BPPP/QNB1R1KR w HEhe - 1 9',29,899,26578,824055],
 ['q1bnrkr1/ppppp2p/2n2p2/4b1p1/2NP4/8/PPP1PPPP/QNB1RRKB w ge - 1 9',30,860,24566,732757],
 ['qnr1bkrb/pppp2pp/3np3/5p2/8/P2P2P1/NPP1PP1P/QN1RBKRB w GDg - 3 9',33,823,26895,713420],
 ['qb1nrkbr/1pppp1p1/1n3p2/p1B4p/8/3P1P1P/PPP1P1P1/QBNNRK1R w HEhe - 0 9',31,855,25620,735703],
 ['1qnrkbbr/1pppppp1/p1n4p/8/P7/1P1N1P2/2PPP1PP/QN1RKBBR w HDhd - 0 9',37,883,32187,815535],
 ['bnqbnr1r/p1p1ppkp/3p4/1p4p1/P7/3NP2P/1PPP1PP1/BNQB1RKR w HF - 0 9',26,889,24353,832956],
 ['bnqnrbkr/1pp2pp1/p7/3pP2p/4P1P1/8/PPPP3P/BNQNRBKR w HEhe d6 0 9',31,984,28677,962591],
 ['n1bb1rkr/qpnppppp/2p5/p7/P1P5/5P2/1P1PPRPP/NQBBN1KR w Hhf - 1 9',27,697,18724,505089],
 ['nq1bbrkr/pp2nppp/2pp4/4p3/1PP1P3/1B6/P2P1PPP/NQN1BRKR w HFhf - 2 9',21,504,11812,302230],
];
ev(`var P2=(s,d)=>{if(!d)return 1;const L=legal(s);if(d===1)return L.reduce((n,m)=>n+(isPromo(s,m)?4:1),0);let n=0;for(const m of L)for(const pr of isPromo(s,m)?['q','r','b','n']:[undefined])n+=P2(apply(s,pr?{...m,pr}:m),d-1);return n};
 var isPromo=(s,m)=>(s.b[m.fy*8+m.fx]==='P'&&m.ty===0)||(s.b[m.fy*8+m.fx]==='p'&&m.ty===7);`);
for(const[fen,...want]of PERFT){
 ev(`var PS=parseFEN('${fen}',true).s;mode='frc';Eng.setMode('frc')`);
 assert.strictEqual(ev('SF.toFen(PS,0).split(" ")[2]').length,fen.split(' ')[2].length,'rights kept: '+fen);
 for(let d=1;d<=DEPTH;d++){
  assert.strictEqual(ev(`P2(PS,${d})`),want[d-1],'app rules, depth '+d+': '+fen);
  assert.strictEqual(ev(`Eng.perft(PS,${d})`),want[d-1],'built-in engine, depth '+d+': '+fen);
 }
}
console.log('perft to depth '+DEPTH+' on '+PERFT.length+' published positions, app rules and built-in engine: ok');
/* the ordinary board counts as it did */
ev(`mode='flat';Eng.setMode('flat')`);
ev(`var KP=parseFEN('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1').s`);
assert.strictEqual(ev('P2(KP,3)'),97862);assert.strictEqual(ev('Eng.perft(KP,3)'),97862);
console.log('ordinary board perft: ok');

/* ── castling: the move, its notation, FEN and PGN ── */
/* king on b1, rooks on a1 and c1: the king stands next to both */
ev(`vsAI=false;mode='frc';newGame('rk5r/pppppppp/8/8/8/8/PPPPPPPP/RKR5 w KQkq - 0 1')`);
const find=(a,b)=>`moves.find(m=>sq(m.fx,m.fy)==='${a}'&&sq(m.tx,m.ty)==='${b}')`;
assert.strictEqual(ev(`${find('b1','c1')}.k`),'c','O-O is written king takes rook');
assert.strictEqual(ev(`san(s,${find('b1','c1')},moves)`),'O-O');
ev(`doMove(${find('b1','c1')})`);
assert.strictEqual(ev('fen().split(" ")[0]'),'rk5r/pppppppp/8/8/8/8/PPPPPPPP/R4RK1');
assert.strictEqual(ev('fen().split(" ")[2]'),'kq');assert.strictEqual(ev('caps.length'),0,'castling captures nothing');
assert.strictEqual(ev('s.hm'),1);
ev(`doMove(${find('b8','a8')})`);
assert.strictEqual(ev('sans[1]'),'O-O-O');
assert.strictEqual(ev('fen().split(" ")[0]'),'2kr3r/pppppppp/8/8/8/8/PPPPPPPP/R4RK1');
const pgnText=ev('pgn()');
assert.ok(pgnText.includes('[Variant "Chess960"]')&&pgnText.includes('[SetUp "1"]')&&pgnText.includes('1. O-O O-O-O'),pgnText);
/* a tap on the square the king lands on castles too */
ev(`newGame('5k2/8/8/8/8/8/8/1R2K1R1 w KQ - 0 1')`);
assert.strictEqual(ev(`pickMove(moves,[4,7],{x:2,y:7}).tx`),1,'tap on c1 castles with the b1 rook');
assert.strictEqual(ev(`pickMove(moves,[4,7],{x:6,y:7}).k`),'c');
assert.strictEqual(ev(`pickMove(moves,[4,7],{x:3,y:7}).k`),undefined,'an ordinary king step stays one');
/* X-FEN: an inner castling rook keeps its file letter */
assert.strictEqual(ev(`castleField(parseFEN('4k3/8/8/8/8/8/8/1K2R2R w E - 0 1',true).s)`),'E');
assert.strictEqual(ev(`castleField(parseFEN('4k3/8/8/8/8/8/8/1K2R2R w K - 0 1',true).s)`),'K');
/* a FEN read for the ordinary board still allows castling from the usual squares only */
assert.strictEqual(ev(`parseFEN('rkr5/8/8/8/8/8/8/RKR5 w KQkq - 0 1').s.c`),'');
console.log('castling, notation and FEN: ok');

/* a PGN as Lichess writes it, and as python-chess does (rook files) */
for(const fen of['nrbqkrbn/pppppppp/8/8/8/8/PPPPPPPP/NRBQKRBN w KQkq - 0 1','nrbqkrbn/pppppppp/8/8/8/8/PPPPPPPP/NRBQKRBN w FBfb - 0 1']){
 const r=J(`readGame(pgnGames(${JSON.stringify(`[Variant "Chess960"]\n[SetUp "1"]\n[FEN "${fen}"]\n\n1. f3 f6 2. Bf2 Bf7 3. O-O O-O *`)})[0])`);
 assert.ok(!r.err,r.err);assert.strictEqual(r.mode,'frc');assert.strictEqual(r.list.length,6);
 assert.strictEqual(r.list[4].tx,5,'castled with the f1 rook');
}
/* without a FEN tag it is the usual start, number 518 */
assert.strictEqual(J(`readGame(pgnGames('[Variant "Chess960"]\\n\\n1. e4 e5 *')[0])`).mode,'frc');
assert.ok(J(`readGame(pgnGames('[Variant "Atomic"]\\n\\n1. e4 *')[0])`).err);
const round=J(`readGame(pgnGames(${JSON.stringify(pgnText)})[0])`);
assert.ok(!round.err&&round.list.length===2,JSON.stringify(round));
console.log('PGN import and export: ok');

/* ── the chosen number, and a game in progress surviving a restart ── */
ev(`sN=284;mode='frc';newGame()`);assert.strictEqual(ev('f960Number(s.b)'),284);
ev(`sN=null;newGame('rkr5/pppppppp/8/8/8/8/PPPPPPPP/RKR5 w KQkq - 0 1')`);ev(`doMove(${find('b1','c1')})`);
const before=J('[fen(),sans,startFen]'),c2=app();
assert.deepStrictEqual(JSON.parse(vm.runInContext('JSON.stringify([fen(),sans,startFen])',c2)),before);
assert.strictEqual(vm.runInContext('mode',c2),'frc');
/* Maia has no Fischer random, Stockfish does */
assert.deepStrictEqual(J(`[oppBanned('frc','m1500'),oppBanned('frc','s1500'),oppBanned('cyl','s1500'),oppBanned('flat','m1500')]`),[true,false,true,false]);
console.log('chosen start number and saved game: ok');
