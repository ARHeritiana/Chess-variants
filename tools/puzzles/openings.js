/* Builds www/js/openings-games.js, the positions from real games on the opening pages, from the pool that
   tools/puzzles/openings.py takes out of the Lichess puzzle database (CC0).   node tools/puzzles/openings.js pool.json
   A page is every opening family, and every variation that has plans of its own (openings-plans.js). Each gets up to 12
   of its most played positions, the easiest first; every line is played through with the app's own rules. */
const fs=require('fs'),path=require('path'),{load}=require('../learn-tests/rules.js');
const R=load(['games.js','openings-data.js','openings-notes.js','explore.js','openings-plans.js']),ev=R.ev;
const PER=12;
const pool=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
/* Lichess writes an opening name as a tag: no accents or apostrophes, spaces and colons as underscores */
const tag=n=>n.normalize('NFD').replace(/[\u0300-\u036f'’.,()]/g,'').replace(/[:\s]+/g,'_');
const names=ev(`[...new Set([...OPEN_DATA.f,...Object.keys(OPEN_PLANS)])]`);
ev(`var lineOk=(fen,line)=>{const p=parseFEN(fen);if(!p)return false;let P=p.s;
 for(const u of line.split(' ')){const m=xpWith('flat',()=>legal(P).find(x=>xpUci(P,u.length>4?{...x,pr:u[4]}:x)===u));if(!m)return false;
  P=xpWith('flat',()=>apply(P,u.length>4?{...m,pr:u[4]}:m))}return true}`);
const ok=ev('lineOk'),out={};let n=0,bad=0;const none=[];
for(const name of names.sort()){
 const rows=pool[tag(name)];if(!rows){none.push(name);continue}
 const picked=[];
 for(const [,id,fen,moves,rating] of rows){
  if(picked.length===PER)break;
  if(!ok(fen,moves)){bad++;continue}
  const sol=moves.split(' ').length>>1,P=fen.split(' ');
  picked.push([fen,moves,rating,'',id]);
 }
 if(picked.length){out[name]=picked.sort((a,b)=>a[2]-b[2]||(a[4]<b[4]?-1:1));n+=picked.length}
}
const head=`/* Positions from real games for the opening pages: [FEN, line in UCI (the first move is the opponent's), rating, goal,
   puzzle id (lichess.org/training/<id>)]. From the Lichess puzzle database (database.lichess.org), released under CC0 1.0.
   Built by tools/puzzles/openings.js; do not edit by hand. */
`;
fs.writeFileSync(path.join(__dirname,'../../app/src/main/assets/www/js/openings-games.js'),
 head+'const OPEN_GAMES={\n'+Object.entries(out).map(([k,v])=>JSON.stringify(k)+':'+JSON.stringify(v)).join(',\n')+'\n};\n');
console.log(n+' positions for '+Object.keys(out).length+' openings; '+bad+' rejected by the rules; none for: '+none.join('; '));
