// Re-checks generated puzzles with a longer search: at every solver move, every legal move is searched again on its
// own (MS ms each) and the puzzle is kept only if the solution's move is still the only one that wins.
// Usage: node tools/puzzles/verify.js <flat|cyl|bs|ba> <in.jsonl> <out.jsonl> [ms=600]
const fs=require('fs');
const {RS,init}=require('../engine-tests/rs_common.js');
const R=require('./rules.js');
const {unique}=require('./search.js');
const [mode,inp,out,msS]=process.argv.slice(2);const MS=+msS||600;
(async()=>{
 await init();RS.setMode(mode);R.setMode(mode);
 const done=new Set();
 if(fs.existsSync(out))for(const l of fs.readFileSync(out,'utf8').split('\n'))if(l)done.add(JSON.parse(l).fen);
 const rej=out.replace(/\.jsonl$/,'')+'.rejected.jsonl';
 if(fs.existsSync(rej))for(const l of fs.readFileSync(rej,'utf8').split('\n'))if(l)done.add(JSON.parse(l).fen);
 let kept=0,dropped=0;
 for(const l of fs.readFileSync(inp,'utf8').split('\n')){
  if(!l.trim())continue;const p=JSON.parse(l);if(done.has(p.fen))continue;
  const mv=p.moves.split(' ');let s=R.parseFEN(p.fen).s,ok=true,why='';
  for(let i=0;i<mv.length&&ok;i++){
   const m=R.find(s,mv[i]);if(!m){ok=false;why='illegal '+mv[i];break}
   if(i%2===1){const u=unique(s,MS);if(!u){ok=false;why='not unique at '+mv[i]}else if(R.uciP(s,u.m)!==mv[i]){ok=false;why='engine prefers '+R.uciP(s,u.m)+' to '+mv[i]}}
   s=R.apply(s,m);
  }
  fs.appendFileSync(ok?out:rej,JSON.stringify(ok?p:{...p,why})+'\n');
  if(ok)kept++;else dropped++;
  console.log(mode,ok?'kept':'dropped',kept,dropped,why);
 }
 console.log(mode,'done kept',kept,'dropped',dropped);
})();
