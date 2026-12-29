/* The puzzles for "For you": Classical puzzles from the Lichess puzzle database (database.lichess.org, CC0), sorted by
   what they train and by rating, so they can be picked from the mistakes in your games.
   node tools/puzzles/themes.js lichess_db_puzzle.csv.zst   -> app/src/main/assets/www/js/puzzles-themes.js
   Every line is replayed with the app's own rules. The pick is repeatable for the same database file. */
const fs=require('fs'),path=require('path'),crypto=require('crypto'),R=require('./rules.js'),Z=require('../bots/pz.js');
const THEMES=['hangingPiece','fork','pin','skewer','discoveredAttack','deflection','trappedPiece','backRankMate','mateIn1','mateIn2','defensiveMove','endgame','promotion'];
const BANDS=[];for(let r=600;r<2400;r+=200)BANDS.push(r);const PER=9,KEEP=40;
const pool=THEMES.map(()=>BANDS.map(()=>[]));
let head=true;
Z.lines(process.argv[2],l=>{
 if(head){head=false;return}
 const[id,fen,moves,rating,dev,pop,plays,themes]=l.split(',');
 if(+pop<90||+plays<1000||+dev>80||moves.split(' ').length>6)return;
 const b=Math.floor((+rating-600)/200);if(b<0||b>=BANDS.length)return;
 const have=themes.split(' ');
 THEMES.forEach((t,i)=>{
  if(!have.includes(t))return;
  const L=pool[i][b],key=crypto.createHash('sha1').update(id).digest('hex');
  if(L.length<KEEP||key<L[L.length-1].key){L.push({key,id,fen,moves,rating:+rating});L.sort((x,y)=>x.key<y.key?-1:1);if(L.length>KEEP)L.pop()}
 });
});
R.setMode('flat');const used=new Set(),out={};let n=0;
THEMES.forEach((t,i)=>{
 out[t]=[];
 for(const L of pool[i]){
  let got=0;
  for(const p of L){
   if(got===PER)break;if(used.has(p.id))continue;
   const parsed=R.parseFEN(p.fen);if(!parsed)continue;let s=parsed.s,ok=true;const mv=p.moves.split(' ');
   for(const u of mv){const x=R.find(s,u);if(!x){ok=false;break}s=R.apply(s,x)}
   if(!ok||mv.length<2||mv.length%2)continue;
   const mate=!R.legal(s).length&&R.check(s,s.t==='w');
   used.add(p.id);got++;n++;
   out[t].push([p.fen.replace(/ \d+ \d+$/,' '+(p.fen.split(' ')[4]||0)+' 1'),p.moves,p.rating,mate?'m'+(mv.length/2):'',p.id]);
  }
 }
 out[t].sort((a,b)=>a[2]-b[2]);console.log(t,out[t].length);
});
fs.writeFileSync(path.join(__dirname,'../../app/src/main/assets/www/js/puzzles-themes.js'),
`/* Puzzles by what they train, for "For you": [FEN, line in UCI (the first move is the opponent's), rating, goal (mN = mate
   in N), Lichess puzzle id (lichess.org/training/<id>)]. From the Lichess puzzle database (CC0); built by
   tools/puzzles/themes.js. */
const PUZ_THEMES=${JSON.stringify(out).replace(/\],\[/g,'],\n[')};
if(typeof module!=='undefined')module.exports=PUZ_THEMES;
`);
console.log(n,'puzzles');
