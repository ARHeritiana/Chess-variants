/* Game review by phase: where the opening ends and the endgame begins, how accurately each side played in each, and what
   went wrong there (pieces left to be taken, mates and material missed, mistakes not punished...).
   The division is Lichess's (scalachess Divider, MIT, see NOTICE): the middlegame starts when ten or fewer knights,
   bishops, rooks and queens are left, or a back rank has emptied out, or the two armies are thoroughly mixed; the endgame
   when six or fewer of those pieces are left. Classical board.
   Pure: it reads positions and an analysis and writes nothing. Loaded before review.js, which shows the result. */
const Phases=(()=>{
 const NAMES=['Opening','Middlegame','Endgame'];
 const white=p=>p<'a';
 /* ── Lichess's Divider ── */
 function majorsAndMinors(b){let n=0;for(const p of b)if(p&&!'kKpP'.includes(p))n++;return n}
 function backrankSparse(b){
  let w=0,bl=0;for(let x=0;x<8;x++){if(b[56+x]&&white(b[56+x]))w++;if(b[x]&&!white(b[x]))bl++}
  return w<4||bl<4;
 }
 /* how much White and Black stand in each other's way in one 2×2 square whose lower rank is y (1..7) */
 function score(y,w,b){
  switch(w){
   case 0:return b===1?1+y:b===2?(y<6?2+(6-y):0):b===3||b===4?(y<7?3+(7-y):0):0;
   case 1:return b===0?1+(8-y):b===1?5+Math.abs(4-y):b===2?4+(7-y):b===3?5+(7-y):0;
   case 2:return b===0?(y>2?2+(y-2):0):b===1?4+(y-1):b===2?7:0;
   case 3:return b===0?(y>1?3+(y-1):0):b===1?5+(y-1):0;
   case 4:return b===0&&y>1?3+(y-1):0;
   default:return 0;
  }
 }
 function mixedness(b){
  let acc=0;
  for(let y=1;y<=7;y++)for(let x=0;x<7;x++){
   let w=0,bl=0;
   for(const i of[(8-y)*8+x,(8-y)*8+x+1,(7-y)*8+x,(7-y)*8+x+1]){const p=b[i];if(p){if(white(p))w++;else bl++}}
   acc+=score(y,w,bl);
  }
  return acc;
 }
 /* states: the positions of a game in order. mid / end: the index of the first position of that phase, or null. */
 function divide(states){
  let mid=null,end=null;
  for(let i=0;i<states.length;i++){const b=states[i].b;if(majorsAndMinors(b)<=10||backrankSparse(b)||mixedness(b)>150){mid=i;break}}
  if(mid!=null)for(let i=0;i<states.length;i++)if(majorsAndMinors(states[i].b)<=6){end=i;break}
  if(mid!=null&&end!=null&&mid>end)mid=end;
  return{mid,end};
 }
 /* the phase (0, 1, 2) of the move played from position j */
 const phaseOf=(j,d)=>d.end!=null&&j>=d.end?2:d.mid!=null&&j>=d.mid?1:0;

 /* ── what went wrong with one move ── */
 /* kinds, in the order they are listed: [key, what it says] */
 const KINDS=[
  ['mated','Allowed a forced mate'],['missmate','Missed a mate'],['hung','Left a piece to be taken'],['tactic','Walked into a tactic'],
  ['misspiece','Missed free material'],['misstactic','Missed a tactic'],['chance','Let a mistake go unpunished'],['pawn','Gave away a pawn'],
  ['stalemate','Stalemated a won game'],['blunder','Other blunders'],['mistake','Other mistakes']
 ];
 const HUNG=['hang','leave','cheap'];
 /* f: a finding of explain.js ({side:'allow'|'miss', kind}) -> a key of KINDS */
 function kindOf(f){
  if(f.kind==='stalemate')return'stalemate';
  if(f.side==='allow')return f.kind==='mate'?'mated':f.kind==='pawn'?'pawn':HUNG.includes(f.kind)?'hung':'tactic';
  return f.kind==='mate'?'missmate':['free','recapture','winning'].includes(f.kind)?'misspiece':'misstactic';
 }
 /* One game's figures.
    g: {states (n+1 positions), cls, loss, tag (per move, as review.js works them out), why: j => findings for move j,
    score (optional): move numbers => accuracy, in place of the mean}
    Returns {div, side: [White, Black]}; each side {ph: [3 phases], ev: [{j, ph, k, c}]}, a phase {n, acc, inacc, mist, blun}.
    A move's accuracy is Lichess's, from the win chance it gave away; a phase's is the mean of its moves'. */
 /* Lichess keeps scores within 10 pawns (a forced mate counts as 10) before working out winning chances: its curve's ends */
 const CAP=100/(1+Math.exp(-0.00368208*1000)),capped=v=>Math.max(100-CAP,Math.min(CAP,v));
 const accuracy=l=>Math.max(0,Math.min(100,103.1668*Math.exp(-0.04354*l)-3.1669));
 /* Lichess's accuracy for a game (lila AccuracyPercent): each move weighted by how sharp the game was around it, that mean
    averaged with the harmonic mean, so one bad move counts for much more than in a plain average. ev: White's win % per
    position; loss: the win chance each move gave away; cap: ev is on Lichess's curve, so scores are capped as there.
    -> (move numbers) => %, or null for none */
 function gameScore(ev,loss,cap){
  if(cap){ev=ev.map(capped);loss=loss.map((l,j)=>Math.min(l,Math.abs(ev[j]-ev[j+1])))}
  const n=ev.length,ws=Math.max(2,Math.min(8,Math.floor((n-1)/10))),win=[];
  for(let i=2;i<Math.min(ws,n);i++)win.push(ev.slice(0,ws));
  if(n<ws)win.push(ev);else for(let i=0;i+ws<=n;i++)win.push(ev.slice(i,i+ws));
  const wt=win.map(a=>{const m=a.reduce((x,y)=>x+y,0)/a.length;return Math.max(.5,Math.min(12,Math.sqrt(a.reduce((x,y)=>x+(y-m)*(y-m),0)/a.length)))});
  const acc=j=>loss[j]<=0?100:Math.max(0,Math.min(100,103.1668100711649*Math.exp(-0.04354415386753951*loss[j])-3.166924740191411+1));
  return js=>{let s=0,t=0,h=0;for(const j of js){const a=acc(j),w=wt[j]||.5;s+=a*w;t+=w;h+=1/Math.max(1,a)}return js.length?(s/t+js.length/h)/2:null};
 }
 function report(g){
  const div=divide(g.states),n=g.states.length-1;
  const side=[0,1].map(()=>({ph:[0,1,2].map(()=>({n:0,sum:0,acc:null,inacc:0,mist:0,blun:0})),ev:[]}));
  for(let j=0;j<n;j++){
   const sd=g.states[j].t==='w'?0:1,ph=phaseOf(j,div),P=side[sd].ph[ph],c=g.cls[j],l=g.loss[j]||0,forced=g.tag&&g.tag[j]==='forced';
   P.n++;P.sum+=accuracy(l);(P.js||(P.js=[])).push(j);
   if(!forced){if(c===3)P.inacc++;else if(c===4)P.mist++;else if(c===5)P.blun++}
   if(c<3||forced)continue;
   const found=(g.why?g.why(j)||[]:[]).map(kindOf),keys=[...new Set(found)];
   /* the opponent had just slipped, and this move handed it all back */
   if(c>=4&&j>0&&g.cls[j-1]>=4&&!keys.some(k=>k.startsWith('miss')))keys.push('chance');
   if(!keys.length&&c>=4)keys.push(c===5?'blunder':'mistake');
   for(const k of keys)side[sd].ev.push({j,ph,k,c});
  }
  for(const s of side)for(const P of s.ph){if(P.n)P.acc=g.score?g.score(P.js):P.sum/P.n;delete P.sum;delete P.js}
  return{div,side};
 }
 const word=a=>a==null?'':a>=90?'Very accurate':a>=80?'Solid':a>=65?'Some slips':'Costly';
 /* the best and worst phase of a side, among those with at least four moves; null when there is nothing to compare */
 function extremes(s){
  const L=s.ph.map((p,i)=>({i,p})).filter(x=>x.p.n>=4);
  if(L.length<2)return null;
  L.sort((a,b)=>b.p.acc-a.p.acc);
  return L[0].p.acc-L[L.length-1].p.acc<5?null:{best:L[0].i,worst:L[L.length-1].i};
 }
 return{NAMES,KINDS,divide,phaseOf,report,kindOf,accuracy,gameScore,word,extremes,majorsAndMinors,backrankSparse,mixedness};
})();
if(typeof module!=='undefined')module.exports=Phases;
