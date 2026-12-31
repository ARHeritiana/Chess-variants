/* Checks Game review's split into phases (phases.js): where the middlegame and endgame begin, the figures per phase and
   the list of what went wrong. node tools/app-tests/phases.js  (exits 1 on a failure) */
const path=require('path');
const Phases=require(path.join(__dirname,'../../app/src/main/assets/www/js/phases.js'));
let bad=0;const ok=(name,v,got)=>{console.log((v?'ok   ':'FAIL ')+name+(v||got===undefined?'':'  → '+JSON.stringify(got)));if(!v)bad++};
const P=fen=>{const[p,t]=fen.split(' '),b=[];for(const r of p.split('/'))for(const c of r){if(/\d/.test(c))for(let i=0;i<+c;i++)b.push(null);else b.push(c)}return{b,t:t||'w'}};

const START=P('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w');
/* 1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5: developed, but both back ranks still hold four pieces */
const ITAL=P('r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w');
/* queens and a rook pair off: ten pieces -> middlegame by material */
const TEN=P('r1b1kb1r/pppppppp/2n5/8/8/2N5/PPPPPPPP/R1B1KB1R w');
/* a back rank with only three pieces */
const SPARSE=P('r1bq1rk1/pppp1ppp/2n2n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R4RK1 w');
/* two rooks and two knights each side... six pieces or fewer -> endgame */
const END=P('4rrk1/pppp1ppp/2n5/8/8/2N5/PPPP1PPP/4RRK1 w');
const KP=P('4k3/pppp4/8/8/8/8/4PPPP/4K3 w');

ok('start position: nothing has begun',JSON.stringify(Phases.divide([START,ITAL]))==='{"mid":null,"end":null}',Phases.divide([START,ITAL]));
ok('the start and the Italian are not mixed up',Phases.mixedness(START.b)<=150&&Phases.mixedness(ITAL.b)<=150,[Phases.mixedness(START.b),Phases.mixedness(ITAL.b)]);
ok('a sparse back rank starts the middlegame',Phases.backrankSparse(SPARSE.b)&&Phases.divide([START,SPARSE]).mid===1);
ok('ten pieces start the middlegame',Phases.majorsAndMinors(TEN.b)===10&&Phases.divide([START,ITAL,TEN]).mid===2,Phases.majorsAndMinors(TEN.b));
ok('six pieces start the endgame',Phases.majorsAndMinors(END.b)===6&&Phases.divide([START,SPARSE,END]).end===2);
ok('middlegame and endgame at once: no middlegame moves',JSON.stringify(Phases.divide([START,KP]))==='{"mid":1,"end":1}',Phases.divide([START,KP]));
ok('phase of a move is that of the position it is played from',[0,1,2,3].map(j=>Phases.phaseOf(j,{mid:1,end:3})).join()==='0,1,1,2');

/* a game of six moves: opening (2), middlegame (2), endgame (2) */
const states=[START,ITAL,SPARSE,SPARSE,END,END,END].map((s,i)=>({b:s.b,t:i%2?'b':'w'}));
const why={2:[{side:'allow',kind:'leave'},{side:'miss',kind:'free'}],3:[],4:[{side:'allow',kind:'mate'}]};
const R=Phases.report({states,cls:[0,3,5,5,4,5],loss:[0,7,30,25,15,40],tag:[null,null,null,null,null,'forced'],why:j=>why[j]});
const [w,b]=R.side;
ok('division',R.div.mid===2&&R.div.end===4,R.div);
ok('moves per phase',w.ph.map(p=>p.n).join()==='1,1,1'&&b.ph.map(p=>p.n).join()==='1,1,1',[w.ph,b.ph]);
ok('a clean phase is 100%',Math.round(w.ph[0].acc)===100);
ok('accuracy falls with the win chance given away',b.ph[0].acc<80&&w.ph[1].acc<30,[b.ph[0].acc,w.ph[1].acc]);
ok('grades are counted',b.ph[0].inacc===1&&w.ph[1].blun===1&&w.ph[2].mist===1);
ok('findings become entries',w.ev.filter(e=>e.j===2).map(e=>e.k).join()==='hung,misspiece',w.ev);
ok('a blunder after the opponent\'s blunder, unexplained, is a mistake not punished',b.ev.filter(e=>e.j===3).map(e=>e.k).join()==='chance',b.ev);
ok('allowed mate, and the opponent\'s slip left unpunished',w.ev.filter(e=>e.j===4).map(e=>e.k).join()==='mated,chance',w.ev);
ok('a forced move is never an entry',!b.ev.some(e=>e.j===5));
const plain=Phases.report({states,cls:[0,0,4,0,0,0],loss:[0,0,15,0,0,0],tag:[],why:null});
ok('without reasons a mistake is listed as such',plain.side[0].ev.map(e=>e.k).join()==='mistake');
ok('every kind has a label',['mated','missmate','hung','tactic','misspiece','misstactic','chance','pawn','stalemate','blunder','mistake'].every(k=>Phases.KINDS.some(x=>x[0]===k)));
ok('best and worst phase need four moves in two phases',Phases.extremes(w)===null&&JSON.stringify(Phases.extremes({ph:[{n:10,acc:92},{n:10,acc:60},{n:2,acc:10}]}))==='{"best":0,"worst":1}');

/* ───── the section in Game review, with the app's own rules and review.js (outside a browser) ───── */
const vm=require('vm'),fs=require('fs');
const W=path.join(__dirname,'../../app/src/main/assets/www/js/');
const store={},ls={getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
function stub(){const f=function(){};return new Proxy(f,{get:(t,k)=>k===Symbol.toPrimitive?()=>0:k==='length'?0:stub(),set:()=>true,apply:()=>stub(),construct:()=>stub(),has:()=>true})}
const box={innerHTML:''},base=stub(),own={getElementById:i=>i==='rvPh'?box:stub(),querySelectorAll:()=>[],fonts:undefined};
/* a stand-in page: everything does nothing, except the box the section is written into */
const doc=new Proxy(function(){},{get:(t,k)=>k in own?own[k]:base[k],set:()=>true});
const c=vm.createContext({Pieces:{url:()=>'',img:()=>null,use(){},svgOf(){}},document:doc,localStorage:ls,performance:{now:()=>Date.now()},navigator:{},setInterval:()=>0,setTimeout:()=>0,clearTimeout(){},requestAnimationFrame:()=>0,console,getComputedStyle:()=>({getPropertyValue:()=>''}),addEventListener(){},Date,Math,JSON,Promise,Map,Set,WeakMap,Array,Object,String,Number,Float32Array,Int8Array,Int16Array,Uint16Array,Int32Array,Uint32Array,TextDecoder,RegExp,fetch:()=>Promise.reject(new Error('x')),Worker:function(){throw new Error('no')}});
c.window=c;c.globalThis=c;
for(const f of['i18n.js','fr-explain.js','theme.js','maia.js','maia-proxy.js','sf.js','engine.js','engine-proxy.js','app.js','games.js','explain.js','marks.js','phases.js','review.js'])
 vm.runInContext(fs.readFileSync(W+f,'utf8'),c,{filename:f});
/* 1.e4 e5 2.Nf3 Nc6 3.Bc4 h6 4.Ng5?? hxg5 — the knight is simply taken */
const html=vm.runInContext(`(()=>{mode='flat';vsAI=true;hw=true;
 let P=parseFEN(START).s;const POS=[P],MV=[],S=[];
 for(const u of'e2e4 e7e5 g1f3 b8c6 f1c4 h7h6 f3g5 h6g5'.split(' ')){const L=legal(P),m=L.find(m=>sq(m.fx,m.fy)+sq(m.tx,m.ty)===u);S.push(san(P,m,L));MV.push(m);P=apply(P,m);POS.push(P)}
 sans.length=0;sans.push(...S);startPly=0;RV.POS=POS;RV.MV=MV;RV.eng='sf';
 const cp=[30,30,30,30,30,30,30,-280,-280],pv=[['e2e4'],['e7e5'],['g1f3'],['b8c6'],['f1c4'],['g8f6'],['b1c3','g8f6'],['h6g5','d2d3'],['d2d3']];
 const d={ev:cp.map(v=>SF.winPct({cp:v})),best:pv.map(p=>SF.fromUci(p[0])),ex:cp.map((v,i)=>({cp:v,mate:null,pv:pv[i]}))};
 RV.data=rvFinish(d,'sf');rvPhases();return document.getElementById('rvPh').innerHTML})()`,c);
ok('the section names the phase and both sides',/By phase/.test(html)&&/Opening/.test(html)&&/You/.test(html)&&/Opponent/.test(html),html);
ok('no middlegame yet, so only the opening is shown',!/Middlegame|Endgame/.test(html));
ok('the blunder that hung the knight stands under its phase, with a button to the move',/<div class="ph-ev"><button class="km" data-p="7"[^>]*><b[^>]*>\?\?<\/b> 4\. Ng5</.test(html),html);
ok('one row per phase, with both accuracies',(html.match(/class="ph-r"/g)||[]).length===1&&(html.match(/%<\/b>/g)||[]).length===2,html);
/* Lichess's cap: what happens beyond 10 pawns costs nothing */
const at=cp=>50+50*(2/(1+Math.exp(-0.00368208*cp))-1),far=[at(3000),at(1000),at(1000)],lost=[far[0]-far[1],0];
ok('a drop from +30 to +10 pawns is free in the capped accuracy',Phases.gameScore(far,lost,true)([0])===100,Phases.gameScore(far,lost,true)([0]));
ok('and still counts where the win chance is not Lichess\u2019s',Phases.gameScore(far,lost)([0])<100);
const down=[at(1500),at(200)],fell=[down[0]-down[1]];
ok('a drop from beyond the cap is measured from it',Math.abs(Phases.gameScore(down,fell,true)([0])-Phases.gameScore([at(1000),down[1]],[at(1000)-down[1]],true)([0]))<1e-9);
process.exit(bad?1:0);
