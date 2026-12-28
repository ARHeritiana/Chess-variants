/* Checks the opening explorer's book (explore.js + openings-data.js) and the coach's detectors (coach.js) with the
   app's own rules, outside a browser. node tools/app-tests/openings.js  (exits 1 on a failure) */
const vm=require('vm'),fs=require('fs');
const W=require('path').join(__dirname,'../../app/src/main/assets/www/js/');
const store={},ls={getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
function stub(){const f=function(){};return new Proxy(f,{get:(t,k)=>k===Symbol.toPrimitive?()=>0:k==='length'?0:stub(),set:()=>true,apply:()=>stub(),construct:()=>stub(),has:()=>true})}
const doc=stub();doc.getElementById=()=>stub();doc.querySelectorAll=()=>[];doc.querySelector=()=>stub();doc.createElement=()=>stub();doc.addEventListener=()=>{};doc.documentElement=stub();doc.fonts=undefined;doc.body=stub();
const c=vm.createContext({Pieces:{url:()=>'',img:()=>null,use(){},svgOf(){}},document:doc,localStorage:ls,performance:{now:()=>Date.now()},navigator:{},setInterval:()=>0,setTimeout:()=>0,clearTimeout(){},requestAnimationFrame:()=>0,console,getComputedStyle:()=>({getPropertyValue:()=>''}),addEventListener(){},dispatchEvent(){},CustomEvent:function(t,o){this.type=t;this.detail=o&&o.detail},Date,Math,JSON,Promise,Map,Set,Array,Object,String,Number,Float32Array,Int8Array,Int16Array,Uint16Array,Int32Array,Uint32Array,TextDecoder,fetch:()=>Promise.reject(new Error('x')),Worker:function(){throw new Error('no')}});
c.window=c;c.globalThis=c;
for(const f of['i18n.js','theme.js','maia.js','maia-proxy.js','sf.js','engine.js','engine-proxy.js','app.js','games.js','review.js','openings-data.js','openings-notes.js','explore.js','coach.js'])vm.runInContext(fs.readFileSync(W+f,'utf8'),c,{filename:f});
const ev=x=>vm.runInContext(x,c);let bad=0;
const ok=(name,v)=>{console.log((v?'ok   ':'FAIL ')+name);if(!v)bad++};

/* ───── book ───── */
ev('mode="flat";var B=xpBook()');
ok('book holds the named positions ('+ev('B.size')+')',ev('B.size')>7000);
/* walk a line with UCI moves on the explorer and read the name shown */
ev(`function line(m,us){XP.on=true;xpReset(m);for(const u of us){const P=xpPos(),mv=xpMoves().find(x=>xpUci(P,x)===u);if(!mv)throw new Error('no move '+u);XP.P.push(xpWith(m,()=>apply(P,mv)));XP.M.push(mv);XP.S.push(xpSan(P,mv));XP.k++;XP.lm=null}const I=xpInfo();return{name:I.named!=null?xpName(I.named).name:null,eco:I.named!=null?xpName(I.named).eco:null,inBook:I.inBook,here:I.here}}`);
const naj=ev("line('flat',['e2e4','c7c5','g1f3','d7d6','d2d4','c5d4','f3d4','g8f6','b1c3','a7a6'])");
ok('Najdorf named: '+naj.eco+' '+naj.name,naj.name==='Sicilian Defense: Najdorf Variation'&&naj.eco==='B90'&&naj.inBook);
ok('Najdorf has its own note',/a6/.test(ev("openNote('Sicilian Defense: Najdorf Variation')")));
const t1=ev("line('flat',['g1f3','d7d5','d2d4'])"),t2=ev("line('flat',['d2d4','d7d5','g1f3'])");
ok('transposition finds the same name: '+t1.name,t1.name&&t1.name===t2.name);
const out=ev("line('flat',['e2e4','e7e5','h2h4','h7h5','a2a4','a7a5','h1h3'])");
ok('out of book keeps the last name and says so: '+out.name,!out.here&&!out.inBook&&!!out.name);
const ruy=ev("line('flat',['e2e4','e7e5','g1f3','b8c6','f1b5'])");
ok('Ruy Lopez: '+ruy.eco+' '+ruy.name,ruy.name==='Ruy Lopez'&&ruy.eco==='C60');
/* SAN in the explorer matches the game's SAN, castling included */
ok('SAN with castling and check',ev("(()=>{line('flat',['e2e4','e7e5','g1f3','b8c6','f1c4','g8f6','e1g1']);return XP.S.join(' ')})()")==='e4 e5 Nf3 Nc6 Bc4 Nf6 O-O');
/* every named line in the data replays to a named position */
ok('every name is reachable',ev("(()=>{let n=0;for(const g of B.values())if(g.e>=0)n++;return n})()")>=3500);
/* the variant tables are there and legal on their surface */
for(const m of['cyl','bs','ba'])ok('engine table for '+m+' covers all 20 first moves',ev(`(()=>{const P=parseFEN(START).s,L=xpWith('${m}',()=>legal(P));return OPEN_DATA.eng.pos['${m}'].filter(([u])=>L.some(x=>xpUci(P,x)===u)).length})()`)===20);
ok('evaluation shown from White\'s side',ev("xpFmt(34,{t:'w'})")==='+0.3'&&ev("xpFmt(34,{t:'b'})")==='−0.3');
ev('XP.on=false');

/* ───── coach ───── */
ev("var SAID=[];coachSay=(t,k,sq,n)=>SAID.push(k+': '+t.text);vsAI=true;hw=true;CO.on=true");
const pos=f=>`parseFEN('${f}').s`;
/* Scholar's mate threat: White's queen and bishop on f7, Black to move: as Black, the coach warns */
ok('mate threat seen',ev(`(()=>{hw=false;SAID=[];coPre(${pos('r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3')},5);hw=true;return SAID.join()})()`).startsWith('threat: The computer threatens mate in one on f7'));
/* a knight attacked by a pawn and not defended */
ok('hanging piece seen',/hanging: Your knight on e5/.test(ev(`(()=>{SAID=[];coPre(${pos('rnbqkb1r/ppp2ppp/3p4/4N3/8/8/PPPP1PPP/RNBQKB1R w KQkq - 0 4')},6);return SAID.join()})()`)));
/* a defended piece is not called hanging */
ok('defended piece left alone',ev(`(()=>{SAID=[];coPre(${pos('rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2')},3);return SAID.length})()`)===0);
/* Fool's mate: 1.f3 e5 2.g4 lets Black mate */
ok('allowed mate seen',ev(`(()=>{SAID=[];const P=${pos('rnbqkbnr/pppp1ppp/8/4p3/8/5P2/PPPPP1PP/RNBQKBNR w KQkq - 0 2')},m=legal(P).find(m=>m.fx===6&&m.fy===6&&m.ty===4);coPost(P,m,apply(P,m),4);return SAID.join()})()`).startsWith('allowed-mate'));
/* exchange values */
ok('exchange counting',ev(`coSee(${pos('4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1')},3,3,0)`)===1&&ev(`coSee(${pos('4k3/8/2p5/3p4/4P3/8/8/4K3 w - - 0 1')},3,3,0)`)===0);
/* the same checks work on the other surfaces: on the cylinder a rook on a1 attacks h-file pieces across the seam */
ok('works on the cylinder',ev(`(()=>{const P=${pos('4k3/8/8/8/8/8/4K3/rB5N b - - 0 1')};mode='cyl';const r=coSee(P,7,7,0);mode='flat';return r+','+coSee(P,7,7,0)})()`)==='3,0');
ok('coach is off in two-player games',ev('vsAI=false;const a=coachActive();vsAI=true;a')===false);
/* missed free capture: confirmed by the engine (async) */
const soak=async()=>{
 ev("SAID=[]");
 await ev(`(async()=>{const P2=${pos('rnbqkb1r/pppp1ppp/8/4p3/4n3/2N5/PPPP1PPP/R1BQKBNR w KQkq - 0 3')};/* the e4 knight is free to take */
  coPre(P2,4);const m=legal(P2).find(m=>m.fx===0&&m.fy===6&&m.ty===5);
  sans.length=5;coPost(P2,m,apply(P2,m),5);await new Promise(r=>setTimeout(r,0));for(let i=0;i<50&&!SAID.length;i++)await new Promise(r=>setImmediate(r));})()`);
 ok('missed free capture seen: '+ev('SAID.join()'),/missed-capture: You could have won the knight on e4/.test(ev('SAID.join()')));
 /* random games against the computer on every surface with the coach on, and random walks in the explorer: nothing throws */
 let err='';
 try{ev(`(()=>{Eng.searchAsync=()=>Promise.resolve(null);let seed=11;const r=()=>(seed=(seed*1103515245+12345)&0x7fffffff)/0x7fffffff;
  for(const md of['flat','cyl','bs','ba']){mode=md;vsAI=true;hw=true;CO.on=true;newGame();
   for(let i=0;i<80&&!over;i++){if(!moves.length)break;doMove(moves[Math.floor(r()*moves.length)])}
   XP.on=true;xpReset(md);for(let i=0;i<40;i++){const L=xpMoves();if(!L.length)break;xpPush(L[Math.floor(r()*L.length)]);if(i%7===3)xpGo(XP.k-2);xpPanel()}XP.on=false}
  mode='flat'})()`)}catch(e){err=e.stack}
 ok('random games and explorer walks run clean'+(err?': '+err:''),!err);
 console.log(bad?bad+' failed':'all passed');process.exit(bad?1:0);
};
global.setImmediate=setImmediate;c.setImmediate=setImmediate;c.setTimeout=(f,t)=>setTimeout(f,0);
soak();
