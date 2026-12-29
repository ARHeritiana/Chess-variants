// Builds www/js/puzzles-data.js: node tools/puzzles/build.js [dir with cyl.jsonl bs.jsonl ba.jsonl]
//   Classical: the picks from the Lichess puzzle database in lichess-flat.jsonl (see lichess.py).
//   Other surfaces: the generator's output (gen.js) from <dir>; a surface with no file there keeps the puzzles it has.
// Every line is replayed with the app's own rules (each move must be legal; a mate puzzle must end in checkmate).
const fs=require('fs'),path=require('path'),vm=require('vm'),R=require('./rules.js');
const dir=process.argv[2];
const OUT=path.join(__dirname,'../../app/src/main/assets/www/js/puzzles-data.js');
const OLD={};if(fs.existsSync(OUT))vm.runInContext(fs.readFileSync(OUT,'utf8')+';this.D=PUZ_DATA',vm.createContext(OLD));
const D={},stat={};
for(const m of['flat','cyl','bs','ba']){
 const lichess=m==='flat',f=lichess?path.join(__dirname,'lichess-flat.jsonl'):dir&&path.join(dir,m+'.jsonl');
 R.setMode(m);const seen=new Set();
 if(!f||!fs.existsSync(f)){
  if(lichess)throw new Error('lichess-flat.jsonl is missing');
  D[m]=(OLD.D&&OLD.D[m])||[];
 }else{
  D[m]=[];
  for(const l of fs.readFileSync(f,'utf8').split('\n')){
   if(!l.trim())continue;const p=JSON.parse(l),key=p.fen.split(' ').slice(0,4).join(' ');if(seen.has(key))continue;
   let s=R.parseFEN(p.fen).s,ok=true;const mv=p.moves.split(' ');
   for(const u of mv){const x=R.find(s,u);if(!x){ok=false;break}s=R.apply(s,x)}
   if(!ok||mv.length<2||mv.length%2){console.log('dropped',m,p.fen);continue}
   const mate=!R.legal(s).length&&R.check(s,s.t==='w');
   seen.add(key);
   const x=[p.fen.replace(/ \d+ \d+$/,' '+(p.fen.split(' ')[4]||0)+' 1'),p.moves,p.rating,mate?'m'+(mv.length/2):''];
   if(lichess)x.push(p.id);/* the source: lichess.org/training/<id> */
   D[m].push(x);
  }
  if(!lichess){
   /* one-move captures the engine sees at once are most of what self-play finds: keep a share of them, not a flood */
   const easy=D[m].filter(x=>x[2]<900&&!x[3]),cap=Math.max(12,Math.round((D[m].length-easy.length)*.6));
   if(easy.length>cap){const keep=new Set(easy.filter((x,i)=>Math.floor(i*cap/easy.length)!==Math.floor((i-1)*cap/easy.length)));D[m]=D[m].filter(x=>!(x[2]<900&&!x[3])||keep.has(x))}
  }
  D[m].sort((a,b)=>a[2]-b[2]);
 }
 const r=D[m].map(x=>x[2]);stat[m]={n:r.length,min:r[0],med:r[r.length>>1],max:r[r.length-1],mates:D[m].filter(x=>x[3]).length};
}
fs.writeFileSync(OUT,'/* Puzzles for each surface: [FEN, line in UCI (the first move is the opponent\\\'s), rating, goal (mN = mate in N), source].\n'+
 '   Classical: picked from the Lichess puzzle database (CC0) by tools/puzzles/lichess.py; the fifth field is the puzzle id,\n'+
 '   lichess.org/training/<id>. Other surfaces: made by tools/puzzles/gen.js from the built-in engine\\\'s self-play.\n'+
 '   Every line is checked move by move with the app\\\'s rules; built by tools/puzzles/build.js. */\n'+
 'const PUZ_DATA={\n'+Object.keys(D).map(k=>k+':[\n'+D[k].map(x=>JSON.stringify(x)).join(',\n')+'\n]').join(',\n')+'\n};\n');
console.log(JSON.stringify(stat,null,1));
