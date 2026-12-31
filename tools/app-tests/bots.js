/* The human-style bots: the roster and its strengths, how a move is chosen, what is read from your games, and a game
   played against a bot through app.js with stand-ins for Maia and Stockfish. node tools/app-tests/bots.js */
const vm=require('vm'),fs=require('fs'),path=require('path');
const W=path.join(__dirname,'../../app/src/main/assets/www/js/');
const B=require(W+'bot-brain.js'),FIT=require(W+'bots-data.js'),S=require(W+'bot-study.js'),T=require(W+'puzzles-themes.js');
const R=require('../puzzles/rules.js');
let n=0,bad=0;const ok=(name,v,got)=>{n++;if(!v){bad++;console.error('FAIL '+name+(got===undefined?'':'  → '+JSON.stringify(got)))}};

/* ───── the roster ───── */
ok('21 ratings from 600 to 2600, one bot a style',B.LEVELS.length===21&&B.LEVELS[0]===600&&B.LEVELS[20]===2600&&B.IDS.length===21*B.STYLES.length&&['all','tac','pos','sol'].every(k=>B.STYLES.includes(k)));
ok('every id reads back',B.IDS.every(i=>{const p=B.parse(i);return p&&B.id(p.style,p.level)===i}));
ok('other opponents are not bots',['m1500','s2000','b3','h','xtac650','xfoo900'].every(i=>!B.parse(i)));
for(const k of B.STYLES){const s=FIT[k];ok('a strength for each rating: '+k,s&&s.length===21&&s.every(v=>v>=0&&v<=5),s);const l=FIT.loss[k];ok('each step loses less than the one below: '+k,l.every((v,i)=>!i||v<l[i-1]),l);
 ok('within a tenth of the players of that rating: '+k,l.every((v,i)=>Math.abs(v-FIT.loss.target[i])<=.1*FIT.loss.target[i]),l)}
ok('a stronger setting allows less',[0,1,2,3,4,5].every((s,i,a)=>!i||B.params(s).tau<=B.params(a[i-1]).tau&&B.params(s).T<=B.params(a[i-1]).T&&B.params(s).q<=B.params(a[i-1]).q));

/* ───── the portraits: a character for every style and level ───── */
const BF=require(W+'bot-faces.js'),ROSTER=require(W+'bot-roster.js');
const all=B.STYLES.flatMap(k=>B.LEVELS.map(l=>({k,l,who:BF.who(k,l),svg:BF.face(k,l)})));
ok('a character for every style at every level',all.length===210&&B.STYLES.every(k=>ROSTER[k].length===B.LEVELS.length),all.length);
ok('every one has a face',all.every(c=>c.svg.startsWith('<svg')&&!/NaN|undefined/.test(c.svg)));
ok('every one has its own name',new Set(all.map(c=>c.who.name)).size===all.length);
ok('no two faces are the same, shirts aside',new Set(all.map(c=>c.svg.split(BF.STYLE[c.k]).join('').replace(/bs\d+/g,''))).size===all.length);
ok('the ten shown together all have different hair',B.LEVELS.every(l=>new Set(all.filter(c=>c.l===l).map(c=>c.who.hair)).size===B.STYLES.length));
/* every character reads plainly as a man or a woman, with natural hair, and no two look alike */
const men=all.filter(c=>c.who.sex==='m').map(c=>c.who),women=all.filter(c=>c.who.sex==='f').map(c=>c.who);
const HERS=['full','part','pixie','bob','fringebob','straight','band','ponytail','bun','highbun','braids','sidebraid','puffs','curlylong','sunhat'];
const HIS=['fonze','sidepart','slick','wavy','fringe','fade','crop','flattop','spikes','curls','locs','cap','beanie','hat','bald'];
ok('each is a man or a woman',men.length+women.length===all.length);
ok('men have no women\'s hair, earrings, lashes or necklaces',men.every(c=>!HERS.includes(c.hair)&&!c.ear&&!/lash/.test(c.brow)&&!['necklace','scarf'].includes(c.shirt)));
ok('women have no facial hair or men\'s cuts',women.every(c=>!c.beard&&!!c.ear&&/lash/.test(c.brow)&&!HIS.includes(c.hair)));
ok('hair colours are natural, grey only for a few',all.every(c=>+c.who.hc<=6&&(+c.who.skin<3||+c.who.hc<3||+c.who.hc===6))&&all.filter(c=>+c.who.hc===6).length<=10);
const differ=(a,b)=>[Math.abs(a.skin-b.skin)>1,a.hc!==b.hc&&a.hair!=='bald',a.sex==='m'?a.beard!==b.beard:a.eyes!==b.eyes,a.glasses!==b.glasses].filter(Boolean).length;
const twins=[men,women].flatMap(g=>g.flatMap((a,i)=>g.slice(i+1).filter(b=>a.hair===b.hair&&differ(a,b)<2).map(b=>a.name+'/'+b.name)));
ok('two with the same hair differ in at least two clear ways',!twins.length,twins.slice(0,5));
ok('a style keeps one shirt colour',B.STYLES.every(k=>all.filter(c=>c.k===k).every(c=>c.svg.includes(BF.STYLE[k])))&&new Set(Object.values(BF.STYLE)).size===B.STYLES.length);
ok('no age is written',!/years old|ans'/.test(fs.readFileSync(W+'bots.js','utf8')));

/* ───── Maia castles (the net writes it as the king taking its rook) ───── */
global.self={MAIA_BASE:''};global.fetch=async u=>({ok:true,arrayBuffer:async()=>{const b=fs.readFileSync(path.join(W,'..',u));return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)}});
require(W+'maia.js');
async function castling(){
 R.setMode('flat');let s=R.parseFEN(R.START).s;const h=[s];
 for(const u of'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3 d7d6'.split(' ')){s=R.apply(s,R.find(s,u));h.push(s)}
 const M=global.self.MaiaCore,net=await M.load(1500),r=M.pick(net,h.slice(-8),R.legal(s)),c=r.probs.find(x=>x.m.k==='c');
 ok('Maia considers castling where people castle',c&&c.p>.1,c&&c.p);
}

/* ───── Maia-3, the bots' network ───── */
const M3=require(W+'maia3.js');
async function human(){
 R.setMode('flat');const file=f=>{const b=fs.readFileSync(path.join(W,'..',f));return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)};
 const net=await M3.open(fs.readFileSync(W+'maia3.wasm'),file('maia3/maia3.bin'));
 const top=(fen,lv,line)=>{let s=R.parseFEN(fen).s;const h=[s];for(const u of line||[]){s=R.apply(s,R.find(s,u));h.push(s)}
  const j=M3.judge(net,h.slice(-8),R.legal(s),lv),i=j.probs.indexOf(Math.max(...j.probs));return{u:B.uci(j.moves[i]),p:j.probs[i],j,s}};
 const a=top(R.START,1500);
 ok('Maia-3 opens with a centre pawn',(a.u==='e2e4'||a.u==='d2d4')&&a.p>.3,[a.u,a.p]);
 ok('its moves add up to one',Math.abs(a.j.probs.reduce((x,y)=>x+y,0)-1)<1e-6&&a.j.probs.length===20);
 ok('win, draw and loss too',Math.abs(a.j.wdl.reduce((x,y)=>x+y,0)-1)<1e-6&&a.j.wdl[1]<.5);
 const t=top(R.START,1500,'e2e4 e7e5 g1f3 b8c6 f1b5 g8f6 d2d3 d7d6'.split(' ')),o=t.j.moves.findIndex(m=>m.k==='c');
 ok('it castles where people castle',o>=0&&t.j.probs[o]>.15,o>=0&&t.j.probs[o]);
 const q=top(R.START,1500,'e2e4 e7e5 f1c4 b8c6 d1h5 g8f6'.split(' '));
 ok('it sees a mate in one',q.u==='h5f7',[q.u,q.p]);
}

/* ───── a move ───── */
R.setMode('flat');
const at=fen=>{const s=R.parseFEN(fen).s;return{s,L:R.legal(s)}};
const find=(x,u)=>x.L.findIndex(m=>B.uci(m)===u);
{
 /* 1.e4 e5 2.Bc4 Nc6: Qh5 threatens, d3 is quiet */
 const x=at('r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/8/PPPP1PPP/RNBQK1NR w KQkq - 2 3'),F=B.features(x.s,x.L);
 ok('a developing move is seen',F[find(x,'g1f3')].develop===1,F[find(x,'g1f3')]);
 ok('a queen sortie against the king is seen',F[find(x,'d1h5')].attack===1,F[find(x,'d1h5')]);
 {const y=at('rnb1kbnr/pppp1ppp/8/4p1q1/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 3'),G=B.features(y.s,y.L);ok('attacking the queen is a threat',G[find(y,'g1f3')].threat>0,G[find(y,'g1f3')])}
 ok('a bishop given for a pawn and a check is a sacrifice',F[find(x,'c4f7')].check===1&&F[find(x,'c4f7')].sacrifice>0&&F[find(x,'c4f7')].capture===1,F[find(x,'c4f7')]);
 const probs=x.L.map(()=>1/x.L.length),o={moves:x.L,probs,feats:F,s:2.5};
 const P=k=>B.prior({...o,style:k}).P;
 ok('the tactician likes the check more than the all-rounder does',P('tac')[find(x,'c4f7')]>P('all')[find(x,'c4f7')]);
 ok('the defender likes it less',P('sol')[find(x,'c4f7')]<P('all')[find(x,'c4f7')]);
 ok('probabilities add up',B.STYLES.every(k=>Math.abs(P(k).reduce((a,b)=>a+b,0)-1)<1e-9));
 ok('opening tastes apply only on their own line',B.preferred('tac',['e2e4','e7e5']).has('f2f4')&&!B.preferred('tac',['d2d4','d7d5','c2c4']).size&&!B.preferred('tac',null).size);
}
(async()=>{
 await castling();
 await human();
 const x=at('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'),feats=B.features(x.s,x.L),probs=x.L.map((m,i)=>(i+1)/210);
 let asked=null;
 const r=await B.choose({moves:x.L,probs,feats,style:'all',s:5},async c=>{asked=c;const L={};c.forEach((i,j)=>L[i]=j===3?0:40);return L},()=>.5);
 ok('at full strength the check keeps only what loses nothing',asked&&r.i===asked[3],[r,asked]);
 ok('the likeliest moves are the ones checked',asked.length===10&&asked[0]===19);
 const r2=await B.choose({moves:x.L,probs,feats,style:'all',s:5},async()=>{throw new Error('engine gone')},()=>.5);
 ok('without the engine a move still comes',r2.i>=0&&r2.i<20);
 let called=false;await B.choose({moves:x.L,probs,feats,style:'all',s:1.5},async()=>{called=true},()=>.5);
 ok('low strengths never call the engine',!called);

 /* ───── your games ───── */
 const game=(uci,res,you,st)=>({uci,res,you,n:uci.split(' ').length,date:1,st,src:'lichess',speed:'rapid',we:1400,be:1420});
 const lost=[];for(let i=0;i<6;i++)lost.push(game('e2e4 c7c5 g1f3 d7d6','1-0','b'));
 for(let i=0;i<4;i++)lost.push(game('e2e4 e7e5 g1f3 b8c6','0-1','b'));
 const Tr=S.tree(lost),book=S.bookAt(Tr,[], 'b');
 ok('the bot leans to what you lose against',book===null||book.e2e4!==undefined,book);
 const after=S.bookAt(Tr,['e2e4','c7c5'],'b');ok('a line you lost is favoured',after&&after.g1f3>0,after);
 const won=S.bookAt(Tr,['e2e4','e7e5'],'b');ok('a line you won is avoided',won&&won.g1f3<0,won);
 const pf={kinds:{hung:.6},phase:2};
 const w=S.puzzleWeights(pf);ok('puzzles follow the mistakes',w.hangingPiece>w.pin&&w.endgame>w.pin,w);
 ok('every theme stays in the mix',S.ALL.every(t=>w[t]>0&&T[t]&&T[t].length>20));
 const L=S.lessons(lost,{kinds:{hung:.6},phase:2},{scholar:'e2e4 c7c5 g1f3 d7d6'},{kqk:1});
 ok('lessons: the trap you lost to, tactics, the next drill',L.some(x=>x.id==='scholar')&&L.some(x=>x.id==='tactics')&&L.some(x=>x.id==='krk'),L);
 const lv=S.level([], [{b:'xall1200',r:'w'},{b:'xall1200',r:'w'},{b:'xall1200',r:'l'}],B);
 ok('two wins in three: a step up',lv.level===1300,lv);
 ok('from online ratings when no bot games',S.level(lost,[],B).level===1400,S.level(lost,[],B));
 const times=[];for(let i=0;i<400;i++)times.push(S.thinkMs({level:1500,ply:40,left:600000,inc:0,moves:30,P:[.4,.3,.2,.1]}));
 times.sort((a,b)=>a-b);ok('thinking time is human-sized',times[200]>2000&&times[200]<40000&&times[0]>=500&&times[399]<=60000,[times[0],times[200],times[399]]);
 ok('quick when the clock is low',S.thinkMs({level:1500,ply:80,left:5000,inc:0,moves:30,P:[1]},()=>.99)<=150);
 const med=o=>{const a=[];for(let i=0;i<300;i++)a.push(S.thinkMs({level:1500,left:600000,inc:0,moves:30,P:[.6,.2,.2],ply:12,...o}));a.sort((x,y)=>x-y);return a[150]};
 ok('book moves come fast, faster when stronger',med({known:true})<1500&&med({known:true,level:2600})<med({known:true,level:600})&&med({known:true,level:2600})<800,[med({known:true,level:600}),med({known:true,level:2400})]);
 ok('long thought is for tricky moves',S.tricky([.3,.3,.2])&&!S.tricky([.8,.1])&&S.tricky([.5,.3],true)&&med({ply:40,P:[.25,.25,.25,.25],sharp:true})>med({ply:40,P:[.9,.1]}));
 ok('known openings are found in the book',S.theory(['',-1,['e2e4',0,['e7e5',1]]],['e2e4'],'e7e5')&&!S.theory(['',-1,['e2e4',0]],['e2e4'],'a7a6')&&!S.theory(null,[],'e2e4'));
 ok('a forced move is quick',S.thinkMs({level:2000,ply:30,left:null,moves:1,P:[1]})===600);

 /* ───── the puzzles: every themed line plays with the app's rules ───── */
 let lines=0,wrong=0;
 for(const t in T)for(const p of T[t]){lines++;let s=R.parseFEN(p[0]).s;for(const u of p[1].split(' ')){const m=R.find(s,u);if(!m){wrong++;break}s=R.apply(s,m)}}
 ok('themed puzzles are legal ('+lines+')',lines>900&&!wrong,wrong);

 /* ───── a game against a bot, through app.js ───── */
 const store={},ls={getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]},get length(){return Object.keys(store).length},key:i=>Object.keys(store)[i]};
 function stub(){const f=function(){};return new Proxy(f,{get:(t,k)=>k===Symbol.toPrimitive?()=>0:k==='length'?0:stub(),set:()=>true,apply:()=>stub(),construct:()=>stub(),has:()=>true})}
 const els={},doc=stub();doc.getElementById=()=>stub();doc.querySelectorAll=()=>[];doc.querySelector=()=>stub();doc.createElement=()=>stub();doc.addEventListener=()=>{};doc.documentElement=stub();doc.fonts=undefined;doc.body=stub();
 const timers=[];
 const c=vm.createContext({Pieces:{url:()=>'',img:()=>null,use(){},svgOf(){}},document:doc,localStorage:ls,performance:{now:()=>Date.now()},navigator:{},setInterval:()=>0,
  setTimeout:(f,ms)=>setTimeout(f,0),clearTimeout,requestAnimationFrame:()=>0,console,getComputedStyle:()=>({getPropertyValue:()=>''}),addEventListener(){},dispatchEvent(){},CustomEvent:function(t){this.type=t},Date,Math,JSON,Promise,Map,Set,Array,Object,String,Number,TextDecoder,fetch:()=>Promise.reject(new Error('x')),Worker:function(){throw new Error('no')}});
 c.window=c;c.globalThis=c;
 for(const f of['i18n.js','theme.js','maia.js','maia3.js','maia-proxy.js','sf.js','engine.js','engine-proxy.js','bot-brain.js','bots-data.js','bot-study.js','app.js','games.js','bot-roster.js','bot-faces.js','bots.js','players.js'])vm.runInContext(fs.readFileSync(W+f,'utf8'),c,{filename:f});
 const ev=x=>vm.runInContext(x,c);
 ev(`var ASKED=[];Maia.humanLoad=async()=>true;Maia.human=async(e,h,L)=>L.map((m,i)=>[m.fx+','+m.fy+','+m.tx+','+m.ty+','+(m.pr||''),1/L.length]);
  SF.init=async()=>{};SF.search=async(fen,o)=>{ASKED.push(o);return{lines:o.searchmoves.map((u,i)=>({u,cp:i?-300:20,mate:null}))}};SF.reset=()=>{}`);
 ev("Bots.opt.think=false;mode='flat';vsAI=true;setOpp('xtac1800');side='b';newGame()");
 ok('the bot is the opponent',ev('bot')==='xtac1800'&&ev('oid()')==='xtac1800'&&ev('mlv')===0&&ev('slv')===0);
 for(let i=0;i<100&&!ev('mlog.length');i++)await new Promise(r=>setTimeout(r,20));
 ok('the bot moves first as White',ev('mlog.length')===1&&ev('s.t')==='b',ev('mlog.length'));
 ok('its name goes in the PGN',ev('pgn()').includes('[White "'+BF.who('tac',1800).name+' 1800"]'),ev('pgn()'));
 ok('an engine check asks about several moves at the fitted depth',ev('ASKED').every(o=>o.depth===10&&o.multipv===o.searchmoves.length&&o.multipv>1));
 ok('the game is saved with its bot',ev("saveGame(),JSON.parse(localStorage.getItem('cos_game')).o")==='xtac1800');
 ok('the character is shown beside the board',ev("Bots.face(bot)")===BF.face('tac',1800));
 ok('every character is known to the players list',/BOT_ROSTER/.test(fs.readFileSync(W+'players.js','utf8')));
 ok('a variant has no bot',ev("oppBanned('cyl','xall900')&&oppBanned('frc','xall900')&&!oppBanned('flat','xall900')"));

 console.log(bad?bad+' of '+n+' checks FAILED':n+' checks passed');process.exit(bad?1:0);
})();
