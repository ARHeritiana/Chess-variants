/* Builds www/js/openings-lines.js: for each opening page, one real game that plays the opening's own moves and carries on,
   so the board can be stepped from the first move through the typical setup to the end of the game.
     curl -s -r 0-1199999999 -o sample.pgn.zst https://database.lichess.org/standard/lichess_db_standard_rated_YYYY-MM.pgn.zst
     node tools/openings-lines.js sample.pgn.zst YYYY-MM        (Node 22.15+, python3; a few minutes)
   Use the month openings-setups.js was built from, and run it after openings-setups.js.
   Which game a page gets:
   - a page whose typical setup is from a game that plays the page's own moves first: that game;
   - a page with its own setup whose game got there by another move order: a new typical position is chosen (the same way
     openings-setups.js chooses) among the games that do start with the page's moves, and openings-setups.js is updated;
   - any other page: a game that follows the most played way on, among players rated 2000 and above; if there is none,
     the best rated game of the sample that goes past the page's moves;
   - a page no game plays in that order: a game that reached the very same position after the same number of moves by
     another order. It is marked with ~ and the app plays the page's own moves first, then the game's from there on.
   No move is made up or changed. A page whose position no game goes past has no entry. */
const fs=require('fs'),path=require('path'),zlib=require('zlib'),{spawn,execFileSync}=require('child_process'),{load}=require('./learn-tests/rules.js');
const R=load(['games.js','openings-data.js','openings-notes.js','explore.js','repertoire.js','openings-plans.js','openpages.js']),c=R.c,ev=R.ev;
const WWW=path.join(__dirname,'../app/src/main/assets/www/js/'),SETUPS=path.join(WWW,'openings-setups.js');
const [dump,month]=process.argv.slice(2);
if(!dump||!/^\d{4}-\d{2}$/.test(month||'')){console.error('usage: node tools/openings-lines.js sample.pgn.zst YYYY-MM');process.exit(1)}

const START='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const AT=24;                 // half-moves: the typical setup is the position after move 12
const CAP=400;               // games kept per page to choose from
const DEPTH=14,LEVEL=70,LIMIT=170;   // as in openings-setups.js

const setupsText=fs.readFileSync(SETUPS,'utf8');
ev(setupsText);
const setups=ev('OPEN_SETUPS');
/* every page there is, with its own moves in notation */
const pages=ev(`(()=>{const all=new Set(opgIndex().flatMap(e=>{const o=[e.fam];if(e.name!==e.fam){const [h,...rest]=e.name.slice(e.fam.length+2).split(', ');let k=e.fam+': '+h;o.push(k);for(const r of rest){k+=', '+r;o.push(k)}}return o}));
 return[...all].map(n=>[n,repReplay('flat',opgEntry(n).line).S])})()`);
const own=new Map(pages);
const norm=s=>s.replace(/[+#!?=]/g,'');
const trie={k:new Map(),names:[]};
for(const [name,S] of pages){let n=trie;for(const s of S.map(norm)){let x=n.k.get(s);if(!x)n.k.set(s,x={k:new Map(),names:[]});n=x}n.names.push(name)}

/* ───── read the sample ───── */
const byName=new Map(),spare=new Map(),byId=new Map(),wantId=new Set(Object.values(setups).map(x=>x.id));
let head={},left='';
/* one game of the sample: its moves and how good a model it is; null for bots, abandoned and unfinished games */
function parse(text){
 if(head.WhiteTitle==='BOT'||head.BlackTitle==='BOT'||head.Termination==='Abandoned')return null;
 const sans=text.replace(/\{[^}]*\}|\$\d+|\d+\.(\.\.)?|[?!]+/g,' ').split(/\s+/).filter(Boolean),result=sans.pop();
 if(result!=='1-0'&&result!=='0-1'&&result!=='1/2-1/2')return null;
 return{id:(head.Site||'').split('/').pop(),result,sans,
  elo:((+head.WhiteElo||0)+(+head.BlackElo||0))/2,normal:head.Termination==='Normal',
  strong:+head.WhiteElo>=2000&&+head.BlackElo>=2000&&/Blitz|Rapid|Classical/.test(head.Event||'')};
}
const rankOf=(p,long)=>(long?1e5:0)+(p.normal?1e4:0)+p.elo;
function game(text){
 const p=parse(text);if(!p)return;
 const{id,sans,strong,normal}=p;
 let g=null;const keep=()=>g||(g={id,result:p.result,sans});
 if(wantId.has(id))byId.set(id,keep());
 let n=trie;
 for(let i=0;i<sans.length;i++){
  n=n.k.get(norm(sans[i]));if(!n)break;
  for(const name of n.names){
   if(sans.length<=i+1)continue;                       // nothing past the page's own moves
   if(strong&&normal&&sans.length>=Math.max(AT,i+9)){let l=byName.get(name);if(!l)byName.set(name,l=[]);if(l.length<CAP)l.push(keep())}
   else{const rank=rankOf(p,sans.length>=Math.max(AT,i+9)),best=spare.get(name);
    if(!best||rank>best.rank)spare.set(name,{rank,g:keep()})}
  }
 }
}
function line(l){
 if(l[0]==='['){const i=l.indexOf(' "');head[l.slice(1,i)]=l.slice(i+2,l.lastIndexOf('"'))}
 else if(l.startsWith('1.')){onGame(l);head={}}
}
let onGame=game;
/* Lichess dumps are pzstd files: each frame is announced by a skippable frame holding its size */
function read(){
 head={};left='';
 const fd=fs.openSync(dump,'r'),size=fs.fstatSync(fd).size,h=Buffer.alloc(12);
 for(let at=0;at+12<=size;){
  fs.readSync(fd,h,0,12,at);
  if(h.readUInt32LE(0)!==0x184D2A50||h.readUInt32LE(4)!==4)throw new Error('not a Lichess dump at byte '+at);
  const len=h.readUInt32LE(8);if(at+12+len>size)break;   // the download is cut short here
  const b=Buffer.alloc(len);fs.readSync(fd,b,0,len,at+12);at+=12+len;
  const parts=(left+zlib.zstdDecompressSync(b).toString('utf8')).split('\n');left=parts.pop();parts.forEach(line);
 }
 fs.closeSync(fd);
}

/* ───── pages no game plays in the book's order: games that reach the same moves in another order ───── */
/* each side's moves as a set, whatever their order: a sum of one number per side and move */
const hashes=new Map();
const hash=(side,s)=>{const k=side+s;let v=hashes.get(k);if(v===undefined){v=2166136261;for(let i=0;i<k.length;i++)v=Math.imul(v^k.charCodeAt(i),16777619)>>>0;hashes.set(k,v)}return v};
function transposed(missing){
 const want=new Map(),found=new Map();let deepest=0;
 for(const name of missing){
  const S=own.get(name);let sum=0;S.forEach((s,i)=>sum+=hash(i&1,norm(s)));
  const k=S.length+':'+sum;let l=want.get(k);if(!l)want.set(k,l=[]);l.push(name);deepest=Math.max(deepest,S.length);
 }
 onGame=text=>{
  const p=parse(text);if(!p)return;
  let sum=0;
  for(let i=0;i<p.sans.length-1&&i<deepest;i++){
   sum+=hash(i&1,norm(p.sans[i]));
   const names=want.get((i+1)+':'+sum);if(!names)continue;
   for(const name of names){
    let l=found.get(name);if(!l)found.set(name,l=[]);
    l.push({rank:rankOf(p,p.sans.length>=Math.max(AT,i+9))+(p.strong?5e4:0),id:p.id,result:p.result,sans:p.sans});
    if(l.length>40){l.sort((a,b)=>b.rank-a.rank);l.length=20}
   }
  }
 };
 read();
 /* the same moves are not always the same position: the rules decide, and the rest of the game must follow on from it */
 const out=new Map();
 for(const [name,l] of found){
  const line=opgEntryLine(name),target=ev(`repReplay('flat',${JSON.stringify(line)}).P[${line.length}]`);
  for(const g of l.sort((a,b)=>b.rank-a.rank)){
   const r=replay(g.sans,line.length);
   if(r.pos.length<=line.length||!same(r.pos[line.length],target))continue;
   const all=replay(g.sans,g.sans.length);
   if(all.uci.length<g.sans.length||!ev(`!!repReplay('flat',${JSON.stringify(line.concat(all.uci.slice(line.length)))})`))continue;
   out.set(name,g);break;
  }
 }
 return out;
}
const opgEntryLine=name=>Array.from(ev(`opgEntry(${JSON.stringify(name)}).line`));
const same=(a,b)=>a.t===b.t&&a.b.join()===b.b.join()&&JSON.stringify(a.c)===JSON.stringify(b.c);

/* ───── the app's own rules ───── */
/* a game replayed: the moves as the app writes them, and the positions; stops at anything it cannot read */
function replay(sans,max){
 let P=c.parseFEN(START).s;const uci=[],pos=[P];
 for(const t of sans.slice(0,max)){
  const r=R.with('flat',()=>c.moveFromToken(P,c.legal(P),t));if(!r.m)break;
  uci.push(R.toU(r.m));P=c.apply(P,r.m);pos.push(P);
 }
 return{uci,pos};
}

/* ───── a new typical position, for a page whose setup game came by another move order ───── */
/* the pawn structure's name, by the very rules openings-setups.py counts with */
const structures=list=>JSON.parse(execFileSync('python3',['-c',`
import ast,json,sys
src=open(sys.argv[1],encoding='utf-8').read()
fn=next(n for n in ast.parse(src).body if isinstance(n,ast.FunctionDef) and n.name=='structure')
class chess: square_name=staticmethod(lambda s:'abcdefgh'[s%8]+str(s//8+1))
ns={'chess':chess}
exec(compile(ast.Module(body=[fn],type_ignores=[]),'structure','exec'),ns)
print(json.dumps([ns['structure'](w,b) for w,b in json.load(sys.stdin)]))`,path.join(__dirname,'openings-setups.py')],
 {input:JSON.stringify(list.map(p=>['P','p'].map(x=>p.b.flatMap((q,i)=>q===x?[(7-(i>>3))*8+i%8]:[])))),maxBuffer:1<<24}).toString());
const fen=s=>{
 let rows=[];for(let y=0;y<8;y++){let r='',e=0;for(let x=0;x<8;x++){const q=s.b[y*8+x];if(q){if(e)r+=e;e=0;r+=q}else e++}rows.push(r+(e||''))}
 const cr=[['wk','K'],['wq','Q'],['bk','k'],['bq','q']].map(([k,l])=>s.c&&s.c[k]?l:'').join('')||'-';
 return rows.join('/')+' w '+cr+' - 0 13';
};
const sf=spawn(process.execPath,['stockfish.js'],{cwd:path.join(WWW,'sf')});
let buf='',wait=null;
sf.stdout.on('data',d=>{buf+=d;let i;while((i=buf.indexOf('\n'))>=0){const l=buf.slice(0,i).trim();buf=buf.slice(i+1);if(wait)wait(l)}});
const until=(send,test)=>new Promise(res=>{const seen=[];wait=l=>{seen.push(l);if(test(l)){wait=null;res(seen)}};sf.stdin.write(send+'\n')});
const evaluate=async f=>{
 const out=await until('position fen '+f+'\ngo depth '+DEPTH,l=>l.startsWith('bestmove'));
 let cp=null;for(const l of out){const m=l.match(/ score (cp|mate) (-?\d+)/);if(m)cp=m[1]==='cp'?+m[2]:+m[2]>0?10000:-10000}
 return cp;
};
const material=s=>'PNBRQ'.split('').every(t=>s.b.filter(q=>q===t).length===s.b.filter(q=>q===t.toLowerCase()).length);
async function repick(name,x){
 let cands=(byName.get(name)||[]).map(g=>({g,r:replay(g.sans,AT)})).filter(k=>k.r.pos.length>AT).map(k=>({...k,s:k.r.pos[AT]}))
  .filter(k=>!R.check('flat',k.s,true));
 if(!cands.length)return null;
 /* how usual each piece's square is, counted over these games */
 const sq=new Map();for(const k of cands)k.s.b.forEach((q,i)=>{if(q)sq.set(q+i,(sq.get(q+i)||0)+1)});
 const score=s=>s.b.reduce((a,q,i)=>q?a+sq.get(q+i)/cands.length*(q==='p'||q==='P'?3:1):a,0);
 const shapes=structures(cands.map(k=>k.s));cands.forEach((k,i)=>k.shape=shapes[i]);
 const same=cands.filter(k=>k.shape===x.shapes[0][0]);if(same.length>=5)cands=same;
 const even=cands.filter(k=>material(k.s));if(even.length>=cands.length/3)cands=even;
 let closest=null;
 for(const k of cands.map(k=>[score(k.s),k]).sort((a,b)=>b[0]-a[0]).slice(0,12).map(a=>a[1])){
  const f=fen(k.s);await until('ucinewgame\nisready',l=>l==='readyok');
  const cp=await evaluate(f);if(cp===null)continue;
  const pick={g:k.g,fen:f,cp};
  if(Math.abs(cp)<=LEVEL)return pick;
  if(!closest||Math.abs(cp)<Math.abs(closest.cp))closest=pick;
 }
 return closest&&Math.abs(closest.cp)<=LIMIT?closest:null;
}

(async()=>{
 read();
 console.log('sample read: '+byName.size+' pages with strong games, '+byId.size+' of '+wantId.size+' setup games');
 await until('uci',l=>l==='uciok');await until('setoption name Hash value 64\nisready',l=>l==='readyok');
 const starts=(g,name)=>own.get(name).every((s,i)=>norm(s)===norm(g.sans[i]||''));
 const chosen=new Map(),moved=new Map(),other=[];
 /* pages with their own setup first: the others may show a family's */
 for(const [name,x] of Object.entries(setups)){
  const g=byId.get(x.id);
  if(g&&starts(g,name)){chosen.set(name,g);continue}
  const p=await repick(name,x);
  if(p){chosen.set(name,p.g);moved.set(name,{...x,fen:p.fen,id:p.g.id,cp:p.cp})}else other.push(name);
 }
 /* the most played way on: keep the commonest next move until one game is left */
 const usual=(list,from)=>{
  let l=list;
  for(let i=from;l.length>1&&i<400;i++){
   const n=new Map();for(const g of l)if(g.sans[i])n.set(norm(g.sans[i]),(n.get(norm(g.sans[i]))||0)+1);
   if(!n.size)break;
   const best=[...n].sort((a,b)=>b[1]-a[1])[0][0];l=l.filter(g=>norm(g.sans[i]||'')===best);
  }
  return l[0];
 };
 for(const [name,S] of pages){
  if(chosen.has(name))continue;
  const fam=name.split(': ')[0],famSetup=moved.get(fam)||setups[fam],fg=!setups[name]&&famSetup&&chosen.get(fam);
  if(fg&&fg.id===famSetup.id&&starts(fg,name)){chosen.set(name,fg);continue}
  const l=byName.get(name);
  if(l)chosen.set(name,usual(l,S.length));
  else if(spare.has(name))chosen.set(name,spare.get(name).g);
 }
 const round=transposed(pages.map(p=>p[0]).filter(n=>!chosen.has(n)));
 for(const [name,g] of round)chosen.set(name,g);

 /* ───── write ───── */
 const games={},at={};let lost=0;
 for(const [name,g] of [...chosen].sort((a,b)=>a[0].localeCompare(b[0]))){
  if(!games[g.id]){const r=replay(g.sans,g.sans.length);if(r.uci.length<g.sans.length)lost++;games[g.id]=[g.result,r.uci.join(' ')]}
  at[name]=(round.has(name)?'~':'')+g.id;
 }
 const note=`/* One real game for each opening page, from the Lichess game database of ${month} (database.lichess.org, CC0 1.0):
   OPEN_LINES.p is page name -> game id (lichess.org/<id>), OPEN_LINES.g is id -> [result, moves]. Every game starts with
   the page's own moves, except where the id is marked ~: that game reaches the position after them by another order.
   Built by tools/openings-lines.js; do not edit by hand. */
`;
 fs.writeFileSync(path.join(WWW,'openings-lines.js'),note+'const OPEN_LINES={g:{\n'+Object.entries(games).map(([k,v])=>JSON.stringify(k)+':'+JSON.stringify(v)).join(',\n')+
  '\n},p:{\n'+Object.entries(at).map(([k,v])=>JSON.stringify(k)+':'+JSON.stringify(v)).join(',\n')+'\n}};\n');
 /* the setups that had to move to a game with the page's own move order */
 let text=setupsText;
 for(const [name,x] of moved){
  const k=JSON.stringify(name)+':',i=text.indexOf('\n'+k)+1,j=text.indexOf('\n',i),end=text[j-1]===','?',':'';
  text=text.slice(0,i)+k+JSON.stringify(x)+end+text.slice(j);
 }
 fs.writeFileSync(SETUPS,text);
 console.log(round.size+' of them by another move order');
 console.log(Object.keys(at).length+' of '+pages.length+' pages have a line, '+Object.keys(games).length+' games; '+lost+' games cut at an unread move');
 console.log('setups moved to the page\'s own move order ('+moved.size+'): '+[...moved.keys()].join('; '));
 console.log('setup not reached by the page\'s move order ('+other.length+'): '+other.join('; '));
 sf.kill();
})();
