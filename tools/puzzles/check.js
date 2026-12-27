// Checks every puzzle in www/js/puzzles-data.js with the app's own rules: a position that can come up in a game,
// every move of the line legal, the goal label right, and on the Classical board a Lichess id as its source.
// node tools/puzzles/check.js
const fs=require('fs'),path=require('path'),vm=require('vm'),R=require('./rules.js');
const C={};vm.runInContext(fs.readFileSync(path.join(__dirname,'../../app/src/main/assets/www/js/puzzles-data.js'),'utf8')+';this.D=PUZ_DATA',vm.createContext(C));
let fails=0,n=0;
const bad=(m,fen,why)=>{fails++;console.log('FAIL',m,fen,why)};
for(const m in C.D){
 R.setMode(m);const seen=new Set();
 for(const [fen,line,rating,goal,id] of C.D[m]){
  n++;let s=R.parseFEN(fen).s;const mv=line.split(' ');
  if(R.check(s,s.t!=='w'))bad(m,fen,'the side that has just moved is in check');
  for(const w of['K','k'])if(s.b.filter(p=>p===w).length!==1)bad(m,fen,'each side needs exactly one king');
  if(seen.has(fen+line))bad(m,fen,'listed twice');seen.add(fen+line);
  if(mv.length<2||mv.length%2)bad(m,fen,'the line must end on the solver\'s move');
  let ok=true;for(const u of mv){const x=R.find(s,u);if(!x){ok=false;bad(m,fen,u+' is not legal');break}s=R.apply(s,x)}
  if(!ok)continue;
  const mate=!R.legal(s).length&&R.check(s,s.t==='w');
  if(goal!==(mate?'m'+mv.length/2:''))bad(m,fen,'goal label '+goal);
  if(!(rating>0))bad(m,fen,'no rating');
  if(m==='flat'&&!/^[0-9A-Za-z]{5}$/.test(id||''))bad(m,fen,'no Lichess puzzle id');
 }
}
console.log(fails?fails+' problems in '+n+' puzzles':n+' puzzles checked');
process.exit(fails?1:0);
