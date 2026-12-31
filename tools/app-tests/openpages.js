/* Opening pages (openpages.js) and the coordinates drill (coords.js), in the app's own code outside a browser:
   every plan names an opening in the book, the pages find their traps and drill lines, every position from a real game
   plays out under the app's rules, and a drill round scores its taps.  node tools/app-tests/openpages.js  (exits 1 on a failure) */
const fs=require('fs'),path=require('path'),{load,W}=require('../learn-tests/rules.js');
const R=load(['games.js','learn-data.js','learn.js','openings-data.js','openings-notes.js','explore.js','repertoire.js','coords.js','openings-plans.js','openpages.js']),c=R.c,ev=R.ev;
ev(fs.readFileSync(path.join(W,'openings-games.js'),'utf8'));ev(fs.readFileSync(path.join(W,'openings-setups.js'),'utf8'));
ev(fs.readFileSync(path.join(W,'openings-lines.js'),'utf8'));
let fails=0,n=0;const ok=(x,msg,got)=>{n++;console.log((x?'ok   ':'FAIL ')+msg+(x||got===undefined?'':'  → '+JSON.stringify(got)));if(!x)fails++};
const names=ev('new Set([...opgIndex().flatMap(e=>[e.fam,e.name,e.name.split(", ")[0]])])');

/* ───── pages ───── */
const plans=ev('Object.keys(OPEN_PLANS)');
ok(plans.every(k=>names.has(k)),'every plan names an opening in the book',plans.filter(k=>!names.has(k)));
ok(ev(`Object.values(OPEN_PLANS).every(p=>p.w&&p.b)`),'and has a plan for both sides');
ok(plans.every(k=>ev(`!!opgEntry(${JSON.stringify(k)})`)),'every one has a page');
const sic=ev(`opgEntry('Sicilian Defense')`);
ok(sic.line.join(' ')==='e2e4 c7c5','the Sicilian starts with 1.e4 c5',sic.line);
const subs=ev(`opgSubs('Sicilian Defense').map(s=>s.name)`);
ok(subs.includes('Sicilian Defense: Najdorf Variation')&&subs.includes('Sicilian Defense: Dragon Variation'),'and lists its variations',subs.slice(0,8));
ok(ev(`opgSubs('Sicilian Defense: Najdorf Variation').every(s=>s.name.startsWith('Sicilian Defense: Najdorf Variation, '))`),'a variation lists its own');
ok(ev(`opgPlans('Sicilian Defense: Kan Variation').of`)==='Sicilian Defense','a variation without plans shows its family’s');

/* ───── drill lines ───── */
for(const side of['w','b'])for(const name of['Italian Game','Sicilian Defense: Najdorf Variation','Queen\'s Gambit Declined']){
 const ls=ev(`opgLines(${JSON.stringify(name)},'${side}')`);
 const good=ls.length>0&&ls.every(l=>l.moves.length%2===(side==='w'?1:0)&&ev(`!!repReplay('flat',${JSON.stringify(l.moves)})`));
 ok(good,name+': '+ls.length+' lines for '+side+', each legal and ending on your move',ls);
}
ok(plans.every(k=>ev(`opgLines(${JSON.stringify(k)},'w').length+opgLines(${JSON.stringify(k)},'b').length`)>0),'every planned opening has lines to drill');

/* ───── trap lessons on their pages ───── */
const traps=ev(`LEARN.lessons.map((l,i)=>[l.id,i,l.group]).filter(x=>x[2]==='traps')`);
const fams=[...new Set(ev('opgIndex().map(e=>e.fam)'))];
const home={};for(const f of fams)for(const i of ev(`opgLessons(${JSON.stringify(f)})`))(home[ev(`LEARN.lessons[${i}].id`)]=home[ev(`LEARN.lessons[${i}].id`)]||[]).push(f);
for(const [id] of traps)console.log('     '+id+': '+(home[id]||[]).join(', '));
ok(traps.every(([id])=>home[id]&&home[id].length===1),'every trap lesson is on exactly one opening’s page',home);
ok((home.fool||[])[0]==='Barnes Opening'&&(home.siberian||[])[0]==='Sicilian Defense'&&(home.noah||[])[0]==='Ruy Lopez'&&(home.liver||[])[0]==='Italian Game','where you would look for it',home);

/* ───── positions from real games ───── */
const G=ev('OPEN_GAMES');let count=0,bad=[];
for(const [name,list] of Object.entries(G)){
 if(!names.has(name))bad.push(name+': no such opening');
 for(const [fen,line,,,id] of list){
  count++;const p=c.parseFEN(fen);let P=p&&p.s,good=!!p&&line.split(' ').length%2===0;
  for(const u of line.split(' ')){const m=good&&R.find('flat',P,u);if(!m){good=false;break}P=c.apply(P,m)}
  if(!good)bad.push(name+' '+id);
 }
}
ok(!bad.length,count+' positions, every line legal',bad.slice(0,5));
ok(G['Italian Game']&&G['Sicilian Defense']&&G['Sicilian Defense: Najdorf Variation'],'the main openings have positions');

/* ───── typical setups ───── */
const S=ev('OPEN_SETUPS'),wrong=[];
for(const [name,x] of Object.entries(S)){
 if(!names.has(name))wrong.push(name+': no such opening');
 const p=c.parseFEN(x.fen);
 if(!p||p.s.t!=='w'||p.ply!==24||R.check('flat',p.s,true))wrong.push(name+': position');
 if(!(x.n>=60&&x.shapes.length&&x.w.c.length===3&&x.b.c.length===3&&x.key.every(q=>/^[a-h][1-8]$/.test(q))))wrong.push(name+': data');
 if(ev(`opgSideLines(OPEN_SETUPS[${JSON.stringify(name)}].b,true)`).length<2)wrong.push(name+': nothing to say');
}
ok(!wrong.length,Object.keys(S).length+' setups, each with a playable position after move 12',wrong.slice(0,5));
const main=['Italian Game','Ruy Lopez','Sicilian Defense','Sicilian Defense: Najdorf Variation','French Defense','Caro-Kann Defense','Queen\'s Gambit Declined','Slav Defense','King\'s Indian Defense','Nimzo-Indian Defense','English Opening','London System'];
ok(main.filter(n=>n!=='London System').every(n=>S[n]),'the main openings have one',main.filter(n=>!S[n]));
ok(S['Italian Game'].w.br.some(x=>x[0]==='d4'),'White’s break in the Italian is d4',S['Italian Game'].w.br);

/* ───── the games the arrows play through ───── */
const L=ev('OPEN_LINES'),illegal=[],astray=[];
for(const [id,[result,moves]] of Object.entries(L.g)){
 if(!/^(1-0|0-1|1\/2-1\/2)$/.test(result)||!ev(`!!repReplay('flat',${JSON.stringify(moves.split(' '))})`))illegal.push(id);
}
ok(!illegal.length,Object.keys(L.g).length+' games, every move legal',illegal.slice(0,5));
let round=0;
for(const [name,tag] of Object.entries(L.p)){
 const other=tag[0]==='~',own=ev(`(opgEntry(${JSON.stringify(name)})||{}).line`),g=L.g[other?tag.slice(1):tag];
 const moves=g&&g[1].split(' ');
 if(!own||!moves||moves.length<=own.length){astray.push(name);continue}
 if(!other){if(!own.every((u,i)=>moves[i]===u))astray.push(name);continue}
 /* by another order: the game stands on the very position of the page's moves, and both lines play on from it */
 round++;
 if(!ev(`(()=>{const own=${JSON.stringify(own)},m=${JSON.stringify(moves)},a=repReplay('flat',own),b=repReplay('flat',m.slice(0,own.length)),c=opgGameLine(OPEN_LINES,${JSON.stringify(name)});
   return!!a&&!!b&&!!c&&opgPlacement(a.P[own.length])===opgPlacement(b.P[own.length])&&a.P[own.length].t===b.P[own.length].t&&c.M.length===m.length})()`))astray.push(name);
}
ok(!astray.length,Object.keys(L.p).length+' pages, each game plays the opening’s own moves and goes on ('+round+' from the same position by another order)',astray.slice(0,5));
const at=Object.entries(S).filter(([n,x])=>!ev(`(()=>{const r=opgGameLine(OPEN_LINES,${JSON.stringify(n)});return!!r&&r.P.length>24&&opgPlacement(r.P[24])===opgPlacement(parseFEN(${JSON.stringify(x.fen)}).s)})()`)).map(x=>x[0]);
/* the Pterodactyl is nearly always reached by another move order */
ok(at.join()==='Pterodactyl Defense','every other typical setup is where its page’s game stands after move 12',at);
ok(main.filter(n=>n!=='London System').every(n=>L.p[n]===S[n].id),'the main openings’ arrows run to their setup');

/* ───── coordinates drill ───── */
ok(ev('cdName(0)')==='a8'&&ev('cdName(63)')==='h1'&&ev('cdName(36)')==='e4','squares are named');
ok(ev('Array.from({length:500},()=>cdPick(20)).every(i=>i!==20&&i>=0&&i<64)'),'the next square is never the last one');
let clock=1000;c.performance.now=()=>clock;c.setInterval=()=>1;c.clearInterval=()=>{};
const game0=ev('JSON.stringify(s)');
c.openCoords();ok(ev('CD.on&&!!BX&&!!BX.tap'),'the drill takes the board');
ok(!c.opgAllowed()&&!c.xpAllowed()&&!c.repAllowed(),'nothing else opens on top of it');
const tap=i=>c.cdTap(i%8,i>>3);
c.cdStart();ok(ev('CD.run&&BX.board().nocoords'),'a round hides the coordinates');
let t=ev('CD.target');tap(t);ok(ev('CD.score')===1&&ev('CD.target')!==t,'the named square scores and another is named');
t=ev('CD.target');tap((t+1)%64);ok(ev('CD.miss')===1&&ev('CD.score')===1&&ev('CD.target')===t,'a wrong square is a miss, and the name stays');
clock+=30001;tap(ev('CD.target'));
ok(!ev('CD.run')&&ev('CD.res.score')===1&&ev('CD.res.best'),'after 30 seconds the round is over and the last tap does not count');
ok(/"w":1/.test(c.localStorage.getItem('cos_coords')),'the best score is kept',c.localStorage.getItem('cos_coords'));
c.closeCoords();ok(!ev('CD.on')&&ev('BX')===null&&ev('JSON.stringify(s)')===game0&&ev('coords')===true,'closing leaves the game as it was');

console.log(fails?fails+' of '+n+' checks failed':n+' checks passed');process.exit(fails?1:0);
