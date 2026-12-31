/* Builds www/js/openings-setups.js, the typical setup on each opening page, from the counts of tools/openings-setups.py
   (Lichess game database, CC0).   node tools/openings-setups.js counts.json YYYY-MM     (about 5 minutes)
   The position shown for a page is a real one after move 12: among those kept with the most common pawn structure, the
   one whose pieces stand most where pieces usually stand, and which the app's Stockfish calls roughly level
   (or, where the opening favours a side, the most level of them).
   node tools/openings-setups.js --pages  prints the page names (with the length of each one's moves) for the counter. */
const fs=require('fs'),path=require('path'),{spawn}=require('child_process'),{load}=require('./learn-tests/rules.js');
const R=load(['games.js','openings-data.js','openings-notes.js','explore.js','repertoire.js','openings-plans.js','openpages.js']),ev=R.ev;
if(process.argv[2]==='--pages'){
 process.stdout.write(JSON.stringify(ev(`Object.fromEntries([...new Set([...opgIndex().map(e=>e.fam),...Object.keys(OPEN_PLANS)])].map(n=>[n,opgEntry(n).line.length]))`)));
 process.exit(0);
}
const MIN=60;             // games a page needs before anything is said about it
const DEPTH=14,LEVEL=70,LIMIT=170;  // how level the shown position should be, and may at most be, in centipawns
const data=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),month=process.argv[3];
const WWW=path.join(__dirname,'../app/src/main/assets/www/js/');

/* ───── Stockfish, the app's own build ───── */
const sf=spawn(process.execPath,['stockfish.js'],{cwd:path.join(WWW,'sf')});
let buf='',wait=null;
sf.stdout.on('data',d=>{buf+=d;let i;while((i=buf.indexOf('\n'))>=0){const l=buf.slice(0,i).trim();buf=buf.slice(i+1);if(wait)wait(l)}});
const until=(send,test)=>new Promise(res=>{const seen=[];wait=l=>{seen.push(l);if(test(l)){wait=null;res(seen)}};sf.stdin.write(send+'\n')});
const evaluate=async fen=>{
 const out=await until('position fen '+fen+'\ngo depth '+DEPTH,l=>l.startsWith('bestmove'));
 let cp=null;for(const l of out){const m=l.match(/ score (cp|mate) (-?\d+)/);if(m)cp=m[1]==='cp'?+m[2]:+m[2]>0?10000:-10000}
 return fen.split(' ')[1]==='w'?cp:-cp;
};

/* squares not worth saying: where a piece starts, and where castling short puts the rook */
const HOME={N:['b1','g1'],B:['c1','f1'],R:['a1','h1','f1'],Q:['d1'],n:['b8','g8'],b:['c8','f8'],r:['a8','h8','f8'],q:['d8']};
const pct=(k,n)=>Math.round(100*k/n);
function side(o,w){
 const i=w?0:1,c=o.castle[i],n=o.n,s=w?'w':'b';
 const pieces=[];
 for(const [type,min,max] of[['N',25,3],['B',20,3],['Q',25,1],['R',30,2]]){
  const p=w?type:type.toLowerCase();
  pieces.push(...Object.entries(o.sq).filter(([k])=>k[0]===p&&!HOME[p].includes(k.slice(1))).map(([k,v])=>[type,k.slice(1),pct(v,n)])
   .filter(x=>x[2]>=min).sort((a,b)=>b[2]-a[2]).slice(0,max));
 }
 const br=Object.entries(o.breaks).filter(([k])=>k[0]===s).map(([k,v])=>[k.slice(1),pct(v,n),o.when[k]]).filter(x=>x[1]>=12).sort((a,b)=>b[1]-a[1]).slice(0,3);
 /* knight manoeuvres: a route of two moves or more; a longer one is shown instead of its beginning when about as common */
 let rt=Object.entries(o.routes).filter(([k])=>k[0]===s).map(([k,v])=>[k.slice(1),pct(v,n)]).filter(x=>x[1]>=10);
 rt=rt.filter(a=>!rt.some(b=>b!==a&&b[0].startsWith(a[0]+'-')&&b[1]>=a[1]*.6)).sort((a,b)=>b[1]-a[1]).slice(0,2);
 return{c:[pct(c.short||0,n),pct(c.long||0,n),pct(c.none||0,n)],p:pieces,br,rt};
}
/* the squares to mark: where each side's main pawn break lands, and the squares past the middle that knights sit on */
function keySquares(o,w,b){
 const key=new Set();
 for(const x of[w,b])if(x.br[0]&&x.br[0][1]>=25)key.add(x.br[0][0]);
 for(const [x,ranks] of[[w,'456'],[b,'345']])for(const [t,sq,p] of x.p)if(t==='N'&&p>=25&&ranks.includes(sq[1]))key.add(sq);
 return[...key];
}
const score=(o,fen)=>{
 let s=0,y=0;
 for(const row of fen.split(' ')[0].split('/')){let x=0;for(const ch of row){if(ch>='1'&&ch<='8'){x+=+ch;continue}
  s+=(o.sq[ch+'abcdefgh'[x]+(8-y)]||0)/o.n*(ch==='p'||ch==='P'?3:1);x++}y++}
 return s;
};

(async()=>{
 await until('uci',l=>l==='uciok');await until('setoption name Hash value 64\nisready',l=>l==='readyok');
 const out={},none=[];
 for(const [name,o] of Object.entries(data.pages).sort((a,b)=>a[0].localeCompare(b[0]))){
  if(o.n<MIN){none.push(name+' ('+o.n+')');continue}
  const shapes=Object.entries(o.shape).sort((a,b)=>b[1]-a[1]).map(([s,v])=>[s,pct(v,o.n)]).filter((x,i)=>!i||x[1]>=10).slice(0,3);
  const w=side(o,true),b=side(o,false);
  let cands=o.keep.filter(k=>k[2]===shapes[0][0]);if(cands.length<5)cands=o.keep;
  /* equal material where the opening usually has it; a gambit's usual position is a pawn short */
  const even=cands.filter(k=>k[3]);if(even.length>=cands.length/3)cands=even;
  cands=cands.map(k=>[score(o,k[0]),k]).sort((a,b)=>b[0]-a[0]).slice(0,12).map(x=>x[1]);
  let pick=null,closest=null;
  for(const [fen,id] of cands){
   if(!R.c.parseFEN(fen))continue;
   await until('ucinewgame\nisready',l=>l==='readyok');
   const cp=await evaluate(fen);
   if(cp===null)continue;
   if(Math.abs(cp)<=LEVEL){pick={fen,id,cp};break}
   if(!closest||Math.abs(cp)<Math.abs(closest.cp))closest={fen,id,cp};
  }
  /* some openings simply stand better for one side: the most level of the typical positions, if not lost for anyone */
  if(!pick&&closest&&Math.abs(closest.cp)<=LIMIT)pick=closest;
  if(!pick){none.push(name);continue}
  out[name]={n:o.n,fen:pick.fen,id:pick.id,cp:pick.cp,shapes,key:keySquares(o,w,b),w,b};
 }
 const head=`/* What players set up in each opening, counted in rated blitz, rapid and classical games between players rated 2000 and
   above in the Lichess game database of ${month} (database.lichess.org, CC0 1.0). Per opening page: n games counted; a real
   position after move 12 (fen, its game lichess.org/<id>, and what Stockfish made of it, cp); shapes: the commonest pawn
   structures [name, %]; key: squares to mark; for each side c: % castled short, long, not yet; p: [piece, square, % of
   games with one there]; br: pawn breaks [square, % of games, usual move]; rt: knight routes [squares, %].
   Built by tools/openings-setups.py and tools/openings-setups.js; tools/openings-lines.js then moves a page to another such
   position when its game reached this one by another move order. Do not edit by hand. */
`;
 fs.writeFileSync(path.join(WWW,'openings-setups.js'),head+'const OPEN_SETUPS={\n'+Object.entries(out).map(([k,v])=>JSON.stringify(k)+':'+JSON.stringify(v)).join(',\n')+'\n};\n');
 console.log(Object.keys(out).length+' pages; too few games or no level position for '+none.length+': '+none.join('; '));
 sf.kill();
})();
