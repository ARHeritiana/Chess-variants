// Puzzle generator: plays the built-in engine (Rust/WASM build) against itself on one surface, looks for positions
// where a move just played lets the other side win, and keeps a position only when the app's rules and the engine
// agree that each of the solver's moves is the only one that wins (every legal move is searched on its own).
// Usage: node tools/puzzles/gen.js <flat|cyl|bs|ba> <count> <out.jsonl> [seed]
const fs=require('fs');
const {RS,init}=require('../engine-tests/rs_common.js');
const R=require('./rules.js');
const [mode,countS,out,seedS]=process.argv.slice(2);
const COUNT=+countS||50;
let seed=+seedS||Date.now()%1e9;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648};
Math.random=rnd;/* the engine's move noise uses Math.random through the seed it is given */
const MATE=30000,MATEB=29000;
const wp=cp=>cp>=MATEB?100:cp<=-MATEB?0:50+50*(2/(1+Math.exp(-0.00368208*cp))-1);
const isMate=v=>Math.abs(v)>=MATEB;
const over=s=>R.legal(s).length===0;
/* value of position s for the side to move, in centipawns; mate scores as the engine gives them */
function V(s,ms,depth){
 const L=R.legal(s);
 if(!L.length)return R.check(s,s.t==='w')?-MATE:0;
 if(s.hm>=100||R.insuffB(s.b))return 0;
 const r=RS.search(s,{ms,maxDepth:depth||0});return r?r.cp:0;
}
/* every legal move, valued for the mover by a search of the position after it */
function rootValues(s,ms,depth){
 const L=R.legal(s),o=[];
 for(const m0 of L){
  const ms2=[m0];const p=s.b[m0.fy*8+m0.fx];
  if((p==='P'&&m0.ty===0)||(p==='p'&&m0.ty===7))for(const pr of['n','b','r'])ms2.push({...m0,pr});
  for(const m of ms2){
   const q=R.apply(s,m);let v;
   if(over(q))v=R.check(q,q.t==='w')?MATE-1:0;
   else v=-V(q,ms,depth);
   if(isMate(v))v+=v>0?-1:1;/* one ply further from the root */
   o.push({m,v});
  }
 }
 o.sort((a,b)=>b.v-a.v);return o;
}
/* the only winning move, or null. Mate in more than one: no other move may mate at all. */
function unique(s,ms){
 const o=rootValues(s,ms);if(!o.length)return null;
 const b=o[0],c=o[1];
 if(isMate(b.v)&&b.v>0){
  const mateIn1=MATE-b.v<=1;
  if(!c)return b;
  if(c.v>0&&isMate(c.v)&&!mateIn1)return null;
  if(!isMate(c.v)&&wp(c.v)>65)return null;/* another move wins easily */
  return b;
 }
 if(b.v<250)return null;
 if(!c)return b;
 if(wp(b.v)-wp(c.v)<22||c.v>220)return null;
 return b;
}
function line(s0,blunder,msS,msV){
 let s=R.apply(s0,blunder);const L=[R.uciP(s0,blunder)];let n=0,mate=false;
 for(let k=0;k<5;k++){
  const u=unique(s,msS);if(!u)break;
  /* confirm with a longer search of every move */
  const u2=unique(s,msV);if(!u2||R.uciP(s,u2.m)!==R.uciP(s,u.m))break;
  L.push(R.uciP(s,u.m));n++;s=R.apply(s,u.m);
  if(over(s)){mate=R.check(s,s.t==='w');break}
  const r=RS.search(s,{ms:400});if(!r||!r.move)break;
  const rep=R.find(s,R.uciP(s,r.move));if(!rep)break;
  L.push(R.uciP(s,rep));s=R.apply(s,rep);
 }
 if(!n)return null;
 if(L.length%2===1)L.pop();/* the line ends on the solver's move */
 return {moves:L,n:L.length/2,mate};
}
/* difficulty estimate: the depth at which the engine first sees the first move (and keeps it), the line's length,
   whether that move is quiet (no capture, no check) */
function rating(s0,moves){
 let s=R.apply(s0,R.find(s0,moves[0]));const sol=moves[1];let fd=12;
 for(let d=1;d<=12;d++){
  let ok=true;for(let e=d;e<=Math.min(12,d+2);e++){const r=RS.search(s,{ms:60000,maxDepth:e});if(!r||R.uciP(s,r.move)!==sol){ok=false;break}}
  if(ok){fd=d;break}
 }
 const m=R.find(s,sol),cap=!!s.b[m.ty*8+m.tx]||m.k==='e',chk=R.check(R.apply(s,m),s.t!=='w');
 const n=moves.length/2,quiet=!cap&&!chk;
 let r=650+95*fd+170*(n-1)+(quiet?220:0)+(chk&&!cap?40:0);
 return {r:Math.max(500,Math.min(2700,Math.round(r/10)*10)),fd,quiet};
}
(async()=>{
 await init();RS.setMode(mode);R.setMode(mode);
 const seen=new Set();
 if(fs.existsSync(out))for(const l of fs.readFileSync(out,'utf8').split('\n'))if(l)seen.add(JSON.parse(l).fen.split(' ').slice(0,4).join(' '));
 let got=seen.size,games=0,cands=0;const t0=Date.now();
 while(got<COUNT){
  games++;
  let s=R.parseFEN(R.START).s,prevV=0;const hist=[];
  const rp=2+(rnd()*6|0);
  for(let ply=0;ply<160&&got<COUNT;ply++){
   const L=R.legal(s);if(!L.length||s.hm>=100||R.insuffB(s.b))break;
   let m;
   if(ply<rp)m=L[rnd()*L.length|0];
   else{
    const x=rnd(),noise=x<.04?400:x<.3?140:30;
    const r=RS.search(s,{ms:x<.06?20:60,noise,hist});m=r&&R.find(s,R.uciP(s,r.move));if(!m)m=L[0];
   }
   const before=s;hist.push(s);s=R.apply(s,m);
   if(ply<rp)continue;
   /* candidate: the side that just moved was not lost before (prevV, its view) and the other side now wins */
   const v=V(s,80);
   if(v>=250&&prevV>=-180&&!over(s)){
    const key=R.fen(before).split(' ').slice(0,4).join(' ');
    if(!seen.has(key)){
     cands++;
     const l=line(before,m,40,220);
     if(l){
      const rt=rating(before,l.moves);
      /* plenty of one-move captures of a loose piece turn up: keep only some, so the set covers every level */
      if(rt.fd<=1&&l.n===1&&!l.mate&&rnd()>.1){seen.add(key);continue}
      const rec={fen:R.fen(before),moves:l.moves.join(' '),rating:rt.r,n:l.n,mate:l.mate,fd:rt.fd,quiet:rt.quiet,mode};
      fs.appendFileSync(out,JSON.stringify(rec)+'\n');seen.add(key);got++;
      console.log(mode,got,'/',COUNT,'games',games,'cands',cands,((Date.now()-t0)/60000).toFixed(1)+'m',rec.rating,rec.moves);
     }
    }
   }

   prevV=v;
  }
 }
})();
