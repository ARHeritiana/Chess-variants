/* My repertoire (repertoire.js): saving lines, pasted PGN with variations, the opening names and a drill played through,
   in the app's own code outside a browser. node tools/app-tests/repertoire.js  (exits 1 on a failure) */
const {load}=require('../learn-tests/rules.js');
const R=load(['games.js','openings-data.js','openings-notes.js','explore.js','repertoire.js']),c=R.c,ev=R.ev;
let Q=[];c.setTimeout=f=>{Q.push(f);return Q.length};
const run=()=>{for(let k=0;k<20&&Q.length;k++){const q=Q;Q=[];q.forEach(f=>f())}};
let fails=0,n=0;const ok=(x,msg,got)=>{n++;console.log((x?'ok   ':'FAIL ')+msg+(x||got===undefined?'':'  → '+JSON.stringify(got)));if(!x)fails++};
const lines=()=>ev('repRead()'),game0=ev('JSON.stringify(s)');

/* ───── adding lines ───── */
let r=ev(`repAdd('w','flat','e2e4 e7e5 g1f3 b8c6 f1c4 f8c5'.split(' '))`);
ok(r==='added','a line is added',r);
ok(lines()[0].moves.join(' ')==='e2e4 e7e5 g1f3 b8c6 f1c4','a White line ends on a White move',lines()[0].moves);
ok(/Italian Game/.test(lines()[0].name),'it is named from the opening book',lines()[0].name);
ok(ev(`repAdd('w','flat','e2e4 e7e5 g1f3'.split(' '))`)==='dup','a shorter line of the same moves is already covered');
ok(ev(`repAdd('w','flat','e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3'.split(' '))`)==='extended'&&lines().length===1&&lines()[0].moves.length===7,'a longer one replaces it');
ok(ev(`repAdd('b','flat',['e2e4'])`)==='short','a Black line needs a Black move');
ok(ev(`repAdd('w','flat',['e2e5'])`)==='bad','an illegal move is refused');
ev('localStorage.removeItem(REP_KEY)');

/* ───── PGN ───── */
let N=ev(`repImport('[Event "Study"]\\n\\n1. e4 {best by test} c5 2. Nf3 (2. Nc3 Nc6 3. g3) 2... d6 (2... Nc6 3. Bb5 g6) (2... e6) 3. d4 cxd4 4. Nxd4 $1 Nf6 5. Nc3 a6 *','w','flat')`);
ok(N.added===3&&N.dup===1&&!N.err,'a PGN with variations gives every branch (one ends on the other side’s move and is covered)',N);
const all=lines().map(l=>l.moves.join(' '));
ok(all.includes('e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3'),'the main line, cut after your last move',all);
ok(all.includes('e2e4 c7c5 b1c3 b8c6 g2g3')&&all.includes('e2e4 c7c5 g1f3 b8c6 f1b5'),'and the variations',all);
ok(lines().some(l=>/Najdorf/.test(l.name)),'the Najdorf is named',lines().map(l=>l.name));
N=ev(`repImport('1.e4 e5 2.Ke3','w','flat')`);ok(N.added===0&&/Could not read/.test(N.err),'a move that cannot be played is reported',N);
N=ev(`repImport('1.d4 (1.c4','w','flat')`);ok(/never closed/.test(N.err),'an open variation is reported',N);
N=ev(`repImport('1.e4 c6 2.d4 d5','b','flat')`);ok(N.added===1&&lines().find(l=>l.side==='b').moves.length===4,'plain moves for Black',N);

/* ───── a drill ───── */
ev('localStorage.removeItem(REP_KEY)');
ev(`repAdd('b','flat','e2e4 c7c6 d2d4 d7d5'.split(' '));repAdd('b','flat','d2d4 d7d5 c2c4 c7c6'.split(' '))`);
const mv=u=>{const m=c.repMoves().find(x=>ev('repUci')(ev('repPos()'),x)===u);if(!m)throw new Error('not legal here: '+u);c.repPlay(m)};
c.openRepertoire();ok(ev('RP.on&&!!BX'),'the trainer takes the board');
ok(!c.xpAllowed(),'the explorer cannot open on top of it');
c.repAll('b');run();
ok(ev('RP.view')==='drill'&&ev('RP.k')===1,'White moves first when you play Black');
ok(ev('flipped()')===true,'the board is seen from Black’s side');
mv('e7e5');ok(ev('RP.mistakes')===1&&ev('RP.k')===1,'a wrong move is refused and counted');
c.repHint();ok(ev('RP.hint')===1,'a hint');
mv('c7c6');run();ok(ev('RP.k')===3,'the right move goes on');
ok(ev('RP.hint')===0&&ev('RP.hints')===1,'the hint does not stay for the next move, and still counts');
mv('d7d5');run();ok(ev('RP.done')&&/1 mistake/.test(ev('RP.msg')),'the line ends',ev('RP.msg'));
const first=lines().find(l=>l.moves[0]==='e2e4');ok(first.runs===1&&first.clean===0,'a drill with a mistake is not clean',first);
c.repNext();run();ok(ev('RP.line.moves[0]')==='d2d4','on to the next line');
mv('d7d5');run();mv('c7c6');run();
ok(ev('RP.done')&&/no mistakes/.test(ev('RP.msg'))&&lines().find(l=>l.moves[0]==='d2d4').clean===1,'a clean run is counted');
ok(ev('repQueue("b")')[0]===first.id,'the line you missed comes first next time');
c.repNext();ok(ev('RP.view')==='home','then back to the list');
c.closeRepertoire();
ok(!ev('RP.on')&&ev('BX')===null&&ev('mode')==='flat'&&ev('JSON.stringify(s)')===game0,'closing leaves the game as it was');

/* ───── variants ───── */
ev('localStorage.removeItem(REP_KEY)');
ok(ev(`repAdd('w','cyl',['a2a4','h7h5','a1a3'])`)==='added'&&ev('mode')==='flat','a line on another surface is saved under its own rules');
console.log(fails?fails+' of '+n+' checks failed':n+' checks passed');process.exit(fails?1:0);
