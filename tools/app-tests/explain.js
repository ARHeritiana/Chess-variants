/* Checks the reasons Game review gives for a bad move (explain.js) with the app's own rules, outside a browser, on all four
   surfaces, and the opening names. node tools/app-tests/explain.js  (exits 1 on a failure) */
const vm=require('vm'),fs=require('fs');
const W=require('path').join(__dirname,'../../app/src/main/assets/www/js/');
const store={},ls={getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
function stub(){const f=function(){};return new Proxy(f,{get:(t,k)=>k===Symbol.toPrimitive?()=>0:k==='length'?0:stub(),set:()=>true,apply:()=>stub(),construct:()=>stub(),has:()=>true})}
const doc=stub();doc.getElementById=()=>stub();doc.querySelectorAll=()=>[];doc.querySelector=()=>stub();doc.createElement=()=>stub();doc.addEventListener=()=>{};doc.documentElement=stub();doc.fonts=undefined;doc.body=stub();
const c=vm.createContext({Pieces:{url:()=>'',img:()=>null,use(){},svgOf(){}},document:doc,localStorage:ls,performance:{now:()=>Date.now()},navigator:{},setInterval:()=>0,setTimeout:()=>0,clearTimeout(){},requestAnimationFrame:()=>0,console,getComputedStyle:()=>({getPropertyValue:()=>''}),addEventListener(){},Date,Math,JSON,Promise,Map,Set,WeakMap,Array,Object,String,Number,Float32Array,Int8Array,Int16Array,Uint16Array,Int32Array,Uint32Array,TextDecoder,RegExp,fetch:()=>Promise.reject(new Error('x')),Worker:function(){throw new Error('no')}});
c.window=c;c.globalThis=c;
for(const f of['i18n.js','fr-explain.js','theme.js','maia.js','maia-proxy.js','sf.js','engine.js','engine-proxy.js','app.js','games.js','explain.js','review.js','openings-data.js','openings-notes.js','explore.js'])
 vm.runInContext(fs.readFileSync(W+f,'utf8'),c,{filename:f});
const ev=x=>vm.runInContext(x,c);let bad=0;
const ok=(name,v,got)=>{console.log((v?'ok   ':'FAIL ')+name+(v||got===undefined?'':'  → '+JSON.stringify(got)));if(!v)bad++};

/* moves as "e2e4"; T(mode, fen, played, best line, reply line, extra input) -> the sentences */
ev(`var P0=f=>parseFEN(f).s;
function uci(P,u){const m=legal(P).find(m=>sq(m.fx,m.fy)+sq(m.tx,m.ty)===u.slice(0,4));if(!m)throw new Error('illegal '+u);return u[4]?{...m,pr:u[4]}:m}
function line(P,us){const out=[];for(const u of us.split(' ').filter(Boolean)){const m=uci(P,u);out.push(m);P=apply(P,m)}return out}
function T(md,fen,played,best,reply,extra){mode=md;const P=P0(fen),m=uci(P,played),bl=line(P,best),rl=line(apply(P,m),reply);
 const r=Explain.why({P,m,best:bl[0],bestLine:bl,replyLine:rl,drop:600,...extra}).map(f=>Explain.text(f));mode='flat';return r}`);
const T=(md,fen,played,best,reply,extra)=>ev(`T(${[md,fen,played,best,reply,extra||{}].map(x=>JSON.stringify(x))})`);
const is=(name,got,...want)=>ok(name+': '+(got.join(' | ')||'(nothing)'),JSON.stringify(got)===JSON.stringify(want),got);

/* ───── hung and missed pieces ───── */
is('moved piece hung',T('flat','4k3/8/5p2/8/8/5N2/8/4K3 w - - 0 1','f3e5','e1d2 e8d7','f6e5'),'That just hangs the knight on e5. fxe5 takes it.');
is('another piece left hanging',T('flat','4k3/8/8/8/3b4/8/7K/R7 w - - 0 1','h2g2','a1d1 e8e7','d4a1'),'That leaves the rook on a1 hanging. Bxa1 takes it.');
is('rook given for a bishop',T('flat','4k3/8/8/8/3b4/8/6P1/RK6 w - - 0 1','g2g3','a1a3 e8e7','d4a1 b1a1'),'That loses the exchange: the rook on a1 goes for a bishop. Bxa1 does it.');
is('free piece missed',T('flat','4k3/8/8/2b5/8/8/8/2R1K3 w - - 0 1','e1e2','c1c5 e8d7','c5b6'),'You missed a free bishop on c5: Rxc5.');
is('free piece with no earlier move',T('flat','4k3/8/8/2b5/8/8/8/2R1K3 w - - 0 1','e1e2','c1c5 e8d7','c5b6',{prev:null}),'You missed a free bishop on c5: Rxc5.');
ok('recapture named',ev(`(()=>{const Q=P0('4k3/8/1b6/8/8/8/8/2R1K3 b - - 0 1');Q.b[2+3*8]='N';const pm=uci(Q,'b6c5'),P=apply(Q,pm);
 const bl=line(P,'c1c5 e8d7');return Explain.why({P,m:uci(P,'e1e2'),prev:{P:Q,m:pm},best:bl[0],bestLine:bl,replyLine:line(apply(P,uci(P,'e1e2')),'c5b6'),drop:400}).map(f=>Explain.text(f)).join()})()`)==='You should have taken back on c5: Rxc5.');
/* ───── tactics along the line ───── */
is('missed fork',T('flat','r3k3/8/8/3N4/8/8/8/4K3 w q - 0 1','e1e2','d5c7 e8d7 c7a8','e8d7'),'You missed a fork: Nc7+ hits the king and the rook.');
is('allowed fork',T('flat','4k3/8/8/8/1n6/8/8/R3K2R w - - 0 1','h1h2','e1d2 e8d7','b4c2 e1d2 c2a1'),'That walks into a fork: Nc2+ hits the king and the rook.');
is('missed skewer',T('flat','q3k3/8/8/8/8/8/8/4K2R w - - 0 1','e1e2','h1h8 e8d7 h8a8','e8d7'),'You missed a skewer: Rh8+ wins the queen behind the king.');
is('missed pin',T('flat','4k3/8/2q5/8/P7/8/8/4KB2 w - - 0 1','e1e2','f1b5 c6b5 a4b5','e8d7'),'You missed a pin: Bb5 pins the queen to the king.');
is('missed discovered check',T('flat','4k3/8/8/8/4N3/8/q7/4RK2 w - - 0 1','f1g1','e4c3 e8d7 c3a2','a2b2'),'You missed a discovered check: Nc3+.');
is('a tactic with no name is shown as its moves',T('flat','3rk3/8/8/3B4/1b6/2N5/1P6/6K1 w - - 0 1','g1h1','d5b3 e8e7','b4c3 b2c3 d8d5'),'That loses a knight: Bxc3 bxc3 Rxd5.');
/* ───── mates and stalemate ───── */
is('missed mate',T('flat','6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1','e1e2','a1a8','g8f8'),'You missed a back-rank mate: Ra8#.');
is('allowed mate',T('flat','rnbqkbnr/pppp1ppp/8/4p3/8/5P2/PPPPP1PP/RNBQKBNR w KQkq - 0 2','g2g4','b1c3','d8h4'),'That walks into Fool’s mate: Qh4#.');
is('mate in two from the engine',T('flat','6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1','e1e2','a1a7','g8f8',{mateBefore:2}),'You missed a back-rank mate: Ra8#.');
is('mate in three from the engine',T('flat','4k3/8/8/8/8/8/8/R3K2R w - - 0 1','e1e2','h1h7','e8d8',{mateBefore:3}),'You missed a mate in 3, starting with Rh7.');
is('stalemate',T('flat','7k/8/8/6Q1/8/8/8/4K3 w - - 0 1','g5g6','g5e7','',{drop:900}),'That is stalemate, so the game is only a draw.');
/* ───── named mates (real positions from Lichess puzzles, CC0) and sacrifices ───── */
const pat=(fen,u,md)=>ev(`(()=>{mode='${md||'flat'}';const P=P0('${fen}'),r=Explain.matePattern(P,uci(P,'${u}'));mode='flat';return r})()`);
const named=(name,fen,u,want,md)=>{const got=pat(fen,u,md);ok(name+': '+(got||'(plain mate)'),got===want,got)};
named('smothered (lichess.org/training/3A6M0)','8/6pk/4R2p/1P6/4p3/7n/6PP/6RK b - - 0 1','h3f2','smothered');
named('back (lichess.org/training/0jMty)','8/6k1/8/8/8/8/5PPP/3rR1K1 b - - 0 1','d1e1','back');
named('hook (lichess.org/training/6YizC)','8/8/5pk1/6n1/5RRK/r7/8/8 b - - 0 1','a3h3','hook');
named('swallow (lichess.org/training/13JLZ)','8/8/6K1/7Q/5k2/4q1p1/8/8 w - - 0 1','h5f5','swallow');
named('ladder (lichess.org/training/04JIt)','8/pR6/2p2k2/2P5/1P1N4/8/7r/r1N2K2 b - - 0 1','a1c1','ladder');
named('arabian (lichess.org/training/0xZ1n)','8/8/3Q4/8/5pk1/5nr1/8/7K b - - 0 1','g3g1','arabian');
named('double (lichess.org/training/9n4jk)','2r4k/7p/2b2R2/3p2R1/2rB2P1/2b2PKP/8/8 w - - 0 1','f6f8','double');
named('fool (lichess.org/training/0266v)','rnbqkb1r/ppppp2p/8/7p/2PPp3/8/PP3PP1/RNBQKBN1 w Qkq - 0 1','d1h5','fool');
named('dovetail (lichess.org/training/6VMX7)','8/8/1Q6/PK6/8/3k4/q7/8 b - - 0 1','a2c4','dovetail');
named('anastasia (lichess.org/training/9hJCT)','7r/8/7R/2kp4/4n1RK/8/8/8 b - - 0 1','h8h6','anastasia');
named('boden (lichess.org/training/8ShOp)','6kb/7p/4b1pB/1p1B2P1/8/3pK3/8/8 w - - 0 1','d5e6','boden');
named('scholar (lichess.org/training/02Wf7)','r2qkbr1/pp1bpp1p/3p4/3Qp3/2B5/2N5/PPP2P1P/2KR3R w q - 0 1','d5f7','scholar');
named('bishops (lichess.org/training/MH9G7)','8/8/8/k7/pp4rB/8/2K5/5B2 w - - 0 1','h4d8','bishops');
named('epaulette (lichess.org/training/1Gje4)','8/1p2Q1pk/6r1/8/1P2p3/P3Pq2/8/3RKR2 b - - 0 1','f3e3','epaulette');
named('a mate with no special shape stays plain','6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1','a1a8','back');
const nm=(fen,u,c,extra)=>ev(`(()=>{const P=P0('${fen}'),m=uci(P,'${u}'),Q=apply(P,m),x=${JSON.stringify(extra||{})};return Explain.names({P,m,c:${c},best:x.best?uci(P,x.best):null,reply:x.reply?uci(Q,x.reply):null}).join(' ')})()`);
const says=(name,got,want)=>ok(name+': '+(got||'(nothing)'),got===want,got);
const gg='rnbq1rk1/pppn1ppp/4p3/3pP3/1b1P4/2NB1N2/PPP2PPP/R1BQK2R w KQ - 0 7',liver='r1bqkb1r/ppp2ppp/2n5/3np1N1/2B5/8/PPPP1PPP/RNBQK2R w KQkq - 0 6';
says('the Greek gift',nm(gg,'d3h7',0),'That is the Greek gift sacrifice.');
says('a Greek gift that fails',nm(gg,'d3h7',5),'That is the Greek gift sacrifice, but here it does not work.');
says('the Greek gift missed',nm(gg,'e1g1',3,{best:'d3h7'}),'Bxh7+ was the Greek gift sacrifice.');
says('a move close to best says nothing about it',nm(gg,'e1g1',1,{best:'d3h7'}),'');
says('the Fried Liver',nm(liver,'g5f7',0),'That is the Fried Liver Attack.');
says('allowing the Fried Liver',nm('r1bqkb1r/ppp2ppp/2n2n2/3Pp1N1/2B5/8/PPPP1PPP/RNBQK2R b KQkq - 0 5','f6d5',4,{reply:'g5f7'}),'That allows the Fried Liver Attack: Nxf7.');
says('an exchange sacrifice',nm('2r1k3/pp3ppp/8/8/8/2N5/PP3PPP/4K3 b - - 0 1','c8c3',0),'That is an exchange sacrifice.');
says('a plain exchange of rooks is nothing',nm('2r1k3/pp3ppp/8/8/8/2R5/PP3PPP/4K3 b - - 0 1','c8c3',0),'');
says('a queen sacrifice (Philidor’s legacy)',nm('5r1k/6pp/7N/3Q4/8/8/5PPP/6K1 w - - 0 1','d5g8',0),'That is a queen sacrifice.');
is('the smothered mate that follows it',T('flat','5r1k/6pp/7N/3Q4/8/8/5PPP/6K1 w - - 0 1','h2h3','d5g8 f8g8 h6f7','f8e8',{mateBefore:2}),'You missed a smothered mate in 2, starting with Qg8+.');
/* ───── staying quiet ───── */
is('an even trade is not a hung piece',T('flat','4k3/8/5p2/4n3/8/5N2/8/4K3 w - - 0 1','f3e5','e1d2 e8d7','f6e5'),);
is('nothing without the engine agreeing',T('flat','4k3/8/5p2/8/8/5N2/8/4K3 w - - 0 1','f3e5','e1d2','f6e5',{drop:40}),);
is('nothing when the best line loses the same',T('flat','4k3/8/8/8/3b4/8/7K/R7 w - - 0 1','h2g2','h2h3 d4a1','d4a1'),);
is('a quiet pawn move earns no sentence',T('flat','4k3/8/5p2/8/8/8/4P3/4K3 w - - 0 1','e2e4','e1d2','e8d7'),);
/* ───── pawns, a trapped piece, the wording ───── */
const dp='4k3/8/8/3p4/8/8/4P3/4K3 w - - 0 1';
is('a pawn given away',T('flat',dp,'e2e4','e1d2 e8d7','d5e4',{drop:120}),'That just drops the pawn on e4. dxe4 takes it.');
is('a free pawn missed',T('flat','4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1','e1d2','e4d5 e8d7','d5d4',{drop:120}),'You missed a free pawn on d5: exd5.');
is('a pawn needs the engine to agree too',T('flat',dp,'e2e4','e1d2 e8d7','d5e4',{drop:50}),);
is('a small drop never names a piece',T('flat','4k3/8/5p2/8/8/5N2/8/4K3 w - - 0 1','f3e5','e1d2 e8d7','f6e5',{drop:100}),);
is('a trapped piece missed',T('flat','4k3/8/8/6p1/7b/8/5PP1/4K3 w - - 0 1','e1d2','g2g3 h4g3 f2g3','g5g4'),'You missed a chance to trap the bishop: g3.');
/* ───── the other surfaces use their own moves ───── */
const seam='4k3/8/8/8/r1P5/8/6N1/4K3 w - - 0 1';
is('cylinder: hung across the seam',T('cyl',seam,'g2h4','e1d2 e8d7','a4h4'),'That just hangs the knight on h4. Rxh4 takes it.');
ok('the same move is safe on the classical board',ev(`(()=>{const P=P0('${seam}');return !legal(apply(P,uci(P,'g2h4'))).some(m=>sq(m.tx,m.ty)==='h4')})()`));
is('bounce sides: hung off the wall',T('bs','4k3/8/8/5b2/8/8/8/K3N3 w - - 0 1','e1g2','a1a2 e8d7','f5g2'),'That just hangs the knight on g2. Bxg2 takes it.');
ok('the bounce is needed for it',ev(`(()=>{const P=P0('4k3/8/8/5b2/8/8/8/K3N3 w - - 0 1');return !legal(apply(P,uci(P,'e1g2'))).some(m=>sq(m.tx,m.ty)==='g2')})()`));
const top='7k/8/2B3n1/8/8/8/8/K7 w - - 0 1';
is('bounce all: missed capture off the top wall',T('ba',top,'a1b1','c6g6 h8g7','g6e5'),'You missed a free knight on g6: Bxg6.');
ok('that capture does not exist with side walls only',ev(`(()=>{mode='bs';const r=!legal(P0('${top}')).some(m=>sq(m.tx,m.ty)==='g6');mode='flat';return r})()`));

/* ───── with the built-in engine's own moves, as on the variant surfaces ───── */
ev(`async function built(md,fen,played){mode=md;Eng.setMode(md);const P=P0(fen),m=uci(P,played),Q=apply(P,m),
 search=async st=>Eng.search(st,{ms:200,maxDepth:6,noise:0}),a=await search(P),b=await search(Q);
 const bestLine=await Explain.extend(P,a.move,search),replyLine=b?await Explain.extend(Q,b.move,search):[];
 const r=Explain.why({P,m,best:a.move,bestLine,replyLine,drop:b?a.cp+b.cp:null}).map(f=>Explain.text(f));mode='flat';return r}`);
const built=(md,fen,u)=>ev(`built('${md}','${fen}','${u}')`);
(async()=>{
 for(const md of['flat','cyl','bs','ba']){
  const r=await built(md,'r3k3/8/8/3N4/8/8/5PPP/6K1 w q - 0 1','g1f1');
  ok(md+' engine: missed fork: '+r.join(' | '),r.join()==='You missed a fork: Nc7+ hits the king and the rook.',r);
 }
 const h=await built('cyl',seam,'g2h4');ok('cylinder engine: hung across the seam: '+h.join(' | '),h.some(t=>/knight on h4/.test(t)),h);
 /* the engine's own move is never explained as a mistake, and random games never throw */
 let err='',said=0,asked=0,blamed=[];
 try{
  for(const md of['flat','cyl','bs','ba']){
   let seed=md.length*977+3;const rnd=()=>(seed=(seed*1103515245+12345)&0x7fffffff)/0x7fffffff;
   ev(`mode='${md}';Eng.setMode('${md}');var G=P0(START)`);
   for(let i=0;i<40;i++){
    const n=ev('legal(G).length');if(!n)break;
    const r=await ev(`(async()=>{const P=G,search=async st=>Eng.search(st,{ms:40,maxDepth:4,noise:0}),m=legal(P)[${Math.floor(rnd()*n)}],Q=apply(P,m),a=await search(P),b=await search(Q);
     if(!a||!b){G=Q;return null}
     const bestLine=await Explain.extend(P,a.move,search),replyLine=await Explain.extend(Q,b.move,search),drop=a.cp+b.cp;
     const f=Explain.why({P,m,best:a.move,bestLine,replyLine,drop}).map(f=>Explain.text(f));
     const self=Explain.why({P,m:a.move,best:a.move,bestLine,replyLine:bestLine.slice(1),drop:900}).filter(x=>x.side==='miss');
     G=Q;return{f,self:self.length,drop}})()`);
    if(!r)continue;asked++;if(r.f.length)said++;if(r.self)blamed.push(md+' '+i);
   }
  }
 }catch(e){err=e.stack}
 ok('random games run clean ('+said+' of '+asked+' moves explained)'+(err?': '+err:''),!err);
 ok('the engine\'s own move is never called a miss',!blamed.length,blamed);
 /* ───── the wording ───── */
 const F="{side:'allow',kind:'hang',a:'knight',on:'e5',moves:['fxe5']}";
 const four=ev(`[0,1,2,3].map(v=>Explain.text(${F},null,null,false,{v}))`);
 ok('the same finding is said four ways',new Set(four).size===4,four);
 ok('a position keeps its wording',ev(`Explain.text(${F},null,null,false,{v:5})===Explain.text(${F},null,null,false,{v:5})`));
 ok('spoken without the notation tail: '+ev(`Explain.text(${F},x=>x,' ',true)`),ev(`Explain.text(${F},x=>x,' ',true)`)==='That just hangs the knight on e5.');
 ok('a blunder is called one',[0,1,2,3].every(v=>/blunder/i.test(ev(`Explain.verdict(5,${v})`))));
 ok('the better move is named',ev("Explain.better(5,0,'Be3')")==='Be3 was the move.'&&/Be3/.test(ev("Explain.verdict(1,0,'Be3')")));
 /* every wording of every finding fills all its blanks */
 const holes=ev(`(()=>{const out=[],base={a:'rook',b:'knight',on:'d4',n:2,what:'a knight',moves:['Nc7+']};
  for(const side of['allow','miss'])for(const kind of['mate','hang','leave','cheap','pawn','free','recapture','winning','fork','pin','skewer','discovered','discheck','trap','promo','material','stalemate'])
   for(const back of[false,true])for(const n of[1,3])for(const a of['rook','queen'])for(let v=0;v<5;v++){
    const t=Explain.text({...base,side,kind,back,n,a},null,null,false,{v,who:'White'});
    const onlyOne=(side==='miss'&&['hang','leave','cheap','pawn'].includes(kind))||(side==='allow'&&['free','recapture','winning'].includes(kind));
    if(!onlyOne&&(!t||/[{}]|undefined/.test(t)))out.push(side+' '+kind+' '+v+': '+t)}
  return out})()`);
 ok('no wording has a hole in it',!holes.length,holes.slice(0,5));
 /* ───── the opening's name in review ───── */
 ev(`mode='flat';function op(us){const Ps=[parseFEN(START).s];for(const m of line(Ps[0],us))Ps.push(apply(Ps[Ps.length-1],m));return rvOpening(Ps)}`);
 const naj=ev("op('e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6')");
 ok('Najdorf named: '+(naj&&naj.eco+' '+naj.name),naj&&naj.eco==='B90'&&naj.name==='Sicilian Defense: Najdorf Variation'&&naj.here);
 const out=ev("op('e2e4 e7e5 h2h4 h7h5 a2a4')");ok('out of book keeps the last name: '+(out&&out.name),out&&!out.here&&!!out.name);
 ok('the move that leaves the book is marked',ev("[op('e2e4 e7e5 h2h4'),op('e2e4 e7e5 h2h4 h7h5')].map(o=>!!o&&o.left).join()")!=='false,false');
 ok('no name on the variant boards',ev("mode='cyl';const o=op('e2e4');mode='flat';o")===null);
 ok('no name before the first move',ev("rvOpening([parseFEN(START).s])")===null);
 console.log(bad?bad+' failed':'all passed');process.exit(bad?1:0);
})();
