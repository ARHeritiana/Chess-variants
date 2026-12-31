/* "My play" (js/playstyle.js): what the moves say, when a gap is called a strength or a weakness, what is left unsaid for
   want of games, and two periods side by side. node tools/app-tests/playstyle.js  (exits 1 on a failure) */
const PlayStyle=require('../../app/src/main/assets/www/js/playstyle.js');
let bad=0;const ok=(name,v,got)=>{console.log((v?'ok   ':'FAIL ')+name+(v||got===undefined?'':'  → '+JSON.stringify(got)));if(!v)bad++};

/* White castles short on move 4, Black long on move 8; Bxf7 gives check; two more captures */
const UCI='e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 e1g1 d7d6 b1c3 c8g4 d2d3 d8d7 c1e3 c5b6 h2h3 e8c8 c4f7 g4f3 d1f3';
const W=PlayStyle.walk({uci:UCI});
ok('castling: side and move',W.side[0].castle==='short'&&W.side[0].castleMove===4&&W.side[1].castle==='long'&&W.side[1].castleMove===8&&W.opposite,W.side.map(s=>[s.castle,s.castleMove]));
ok('captures of each side',W.side[0].captures===2&&W.side[1].captures===1,W.side.map(s=>s.captures));
const C=PlayStyle.walk({uci:'e2e4 f7f6 d1h5 g7g6 h5g6 h7g6'});
ok('checks are seen, and an early queen',C.side[0].checks===2&&C.side[0].earlyQueen===1&&C.side[1].earlyQueen===0,C.side.map(s=>[s.checks,s.earlyQueen]));
const P=PlayStyle.walk({uci:'e2e4 a7a6 e4e5 d7d5 e5d6'});
ok('en passant counts as a capture',P.side[0].captures===1,P.side[0].captures);

/* games with summaries made by hand: in each the player is better in the opening and much worse in the endgame */
const day=864e5,NOW=Date.UTC(2026,11,1);
const mk=(i,o={})=>{
 const me=i%2?'b':'w',k=me==='w'?0:1,end=o.end??60,open=o.open??90;
 const ph=[[[10,open+(i%3),0,0,0],[10,80,0,0,0],[10,end+(i%5),0,0,1]],[[10,80+(i%2),0,0,0],[10,80,0,0,0],[10,85-(i%4),0,0,0]]];
 if(k)ph.reverse();
 const ev=[[[18,'hung',5,0,['allow:fork']]],[]];if(k)ev.reverse();
 return{id:i+1,you:me,res:['1-0','0-1','1/2-1/2'][i%3],date:o.date??NOW-i*day,w:me==='w'?'me':'opp'+i,b:me==='b'?'me':'opp'+i,we:1000,be:1000,src:'chesscom',speed:'rapid',tc:'600',
  op:'Italian Game: Giuoco Piano',uci:UCI,n:19,clk:null,fen0:undefined,
  st:{v:5,acc:[80,80],hi:60,lo:40,low:[0,0],cpl:[[100,10],[100,10]],mot:k?[{},{'allow:fork':1}]:[{'allow:fork':1},{}],pc:[{},{}],ph,ev}};
};
const some=n=>Array.from({length:n},(_,i)=>mk(i));
let R=PlayStyle.compute(some(8));
ok('nothing is called a strength or a weakness from 8 games',!R.strong.length&&!R.weak.length&&R.games===8,[R.strong.map(x=>x.key),R.weak.map(x=>x.key)]);
ok('but the tendencies are shown',R.style.some(x=>x.key==='castled'&&x.v==='few'&&x.a===100),R.style.find(x=>x.key==='castled'));
R=PlayStyle.compute(some(30));
ok('a clear gap in a phase is a strength or a weakness, by its direction',R.strong.some(x=>x.key==='acc0'&&x.v==='clear')&&R.weak.some(x=>x.key==='acc2'&&x.v==='clear')&&!R.strong.concat(R.weak).some(x=>x.key==='acc1'),
 [R.strong.map(x=>x.key),R.weak.map(x=>x.key)]);
const hung=R.weak.find(x=>x.key==='hung'),fork=R.weak.find(x=>x.key==='allow:fork');
ok('pieces left to be taken and forks, with examples at the move',hung&&fork&&hung.ex[0].ply===19&&fork.ex[0].ply===19&&hung.a===1&&hung.b===0,[hung,fork]);
ok('the newest example first',hung.ex[0].id===1,hung.ex.map(e=>e.id));
ok('results are set beside the ratings\u2019 forecast',R.openings.length===2&&R.openings.every(o=>Math.abs(o.expected-50)<1e-9&&Math.abs(o.gap-(o.score-50))<1e-9),R.openings.map(o=>[o.name,o.score,o.gap]));
ok('a small score gap is not called anything',R.colours.every(c=>c.v==='same'),R.colours.map(c=>[c.gap,c.v]));

const vs=some(20).concat(Array.from({length:5},(_,i)=>({...mk(100+i),src:'app',w:'me',b:'Tojo 1200',you:'w'})));
R=PlayStyle.compute(vs);
ok('games against the computer are left out, and counted',R.games===20&&R.computer===5,[R.games,R.computer]);
ok('the computer by its names',!PlayStyle.human({you:'w',b:'Stockfish (3)'})&&!PlayStyle.human({you:'b',w:'Maia 1500'})&&PlayStyle.human({you:'w',b:'Tojofan 1200'}));

const before=Array.from({length:20},(_,i)=>mk(i,{end:45,date:NOW-100*day-i*day})),after=Array.from({length:20},(_,i)=>mk(i,{end:75}));
let X=PlayStyle.compare(after,before);
const acc2=X.rows.find(x=>x.key==='acc2'),acc0=X.rows.find(x=>x.key==='acc0');
ok('tactics by their kind are compared too',X.rows.some(x=>x.key==='allow:fork'&&x.a===1&&x.b===1&&x.v==='same')&&!X.rows.some(x=>x.key==='miss:pin'),X.rows.filter(x=>x.group==='tactic'));
ok('two periods: a clear change is marked, an unchanged figure is not',acc2.v==='clear'&&acc2.d>25&&acc0.v==='same'&&!X.small.length,[acc2,acc0,X.small]);
X=PlayStyle.compare(after,before.slice(0,4));
ok('a period too small to compare is said, and marks nothing',X.small.join()==='b'&&X.rows.every(x=>x.v==='few'),[X.small,X.rows.filter(x=>x.v!=='few').map(x=>x.key)]);
X=PlayStyle.compare(after,[]);
ok('an empty period does not break the table',X.b.games===0&&X.rows.every(x=>x.b===null||x.b===undefined),X.rows.slice(0,3));
process.exit(bad?1:0);
