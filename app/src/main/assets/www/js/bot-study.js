/* What the bots, the puzzles and the lessons read out of your own games, and how long a bot thinks. Pure: it takes game
   records (gamedb.js) and returns figures, so tools/app-tests/bots.js can check it without a page. */
const BotStudy=(()=>{
 const MIN=8,DEEP=14;/* games needed before anything adapts; half-moves of the opening tree */
 const stats=G=>typeof GameStats!=='undefined'?GameStats:require('./gamestats.js');
 const clamp=(v,a,b)=>v<a?a:v>b?b:v;
 const points=g=>g.res==='1/2-1/2'?.5:(g.res==='1-0')===(g.you==='w')?1:0;

 /* ───── weak spots ───── */
 /* {kinds: {name: how often per analysed game}, phase: 0|1|2|null (the weakest), endings: your points from positions..., tilt, says} */
 function profile(G){
  const S=stats().compute(G,false),A=S.analysed,kinds={};
  if(A>=5)for(const k in S.kinds)kinds[k]=S.kinds[k].n/A;
  let phase=null;
  const P=S.phases.map((p,i)=>({acc:p.acc,n:p.n,i})).filter(p=>p.n>=30).sort((a,b)=>a.acc-b.acc);
  if(A>=5&&P.length>1&&P[P.length-1].acc-P[0].acc>=4)phase=P[0].i;
  const tilt={},says=[],add=o=>{for(const k in o)tilt[k]=(tilt[k]||0)+o[k]};
  if((kinds.hung||0)+(kinds.tactic||0)>=.5){add({threat:.35,check:.2});says.push('It makes more threats, because you lose most to threats on your pieces.')}
  if((kinds.mated||0)>=.2){add({attack:.35,check:.2});says.push('It goes after your king, because you have been mated by surprise.')}
  if(phase===2){add({trade:.45,queens:.5});says.push('It trades towards endgames, your weakest phase.')}
  else if(phase===1){add({trade:-.35,queens:-.5,attack:.2});says.push('It keeps pieces on, because the middlegame is your weakest phase.')}
  return{kinds,phase,tilt,says,analysed:A};
 }

 /* ───── openings: what was played against you, and how you did ───── */
 function tree(G){
  const T={w:new Map(),b:new Map()};
  for(const g of G){
   if(!g.you||!g.uci)continue;
   const M=g.uci.split(' '),v=points(g),t=T[g.you];
   for(let i=g.you==='w'?1:0;i<Math.min(M.length,DEEP);i+=2){/* the other side's moves */
    const key=M.slice(0,i).join(' ');let at=t.get(key);if(!at)t.set(key,at=new Map());
    let m=at.get(M[i]);if(!m)at.set(M[i],m={n:0,pts:0});m.n++;m.pts+=v;
   }
  }
  return T;
 }
 /* line: moves so far; you: your colour in this game -> {move: weight added to the bot's choice} */
 function bookAt(T,line,you){
  const at=T[you]&&T[you].get(line.join(' '));if(!at)return null;
  const out={};
  for(const[u,m]of at){if(m.n<2)continue;const w=clamp((.5-m.pts/m.n)*2.6*m.n/(m.n+2),-.7,1.3);if(w)out[u]=+w.toFixed(3)}
  return out;
 }

 /* ───── which bot to try ───── */
 /* log: results against the bots, oldest first ({b: id, r}) -> {level, why} or null */
 function level(G,log,B){
  const L=(log||[]).map(x=>({p:B.parse(x.b),r:x.r})).filter(x=>x.p);
  const round=v=>clamp(Math.round(v/100)*100,600,2600);
  if(L.length>=3){
   const last=L.slice(-3),at=last[2].p.level;
   const w=last.filter(x=>x.r==='w'&&x.p.level>=at).length,l=last.filter(x=>x.r==='l'&&x.p.level<=at).length;
   return{level:round(at+(w>=2?100:l>=2?-100:0)),why:'From your last games against the bots, try {n}.'};
  }
  /* your latest ratings. chess.com's run lower than Lichess's at these levels: a rough 150 is added. */
  const R=[];
  for(const g of(G||[]).slice().sort((a,b)=>b.date-a.date)){
   const r=g.you==='w'?g.we:g.be;
   if(r&&(g.src==='lichess'||g.src==='chesscom')&&(g.speed==='rapid'||g.speed==='blitz'))R.push(g.src==='chesscom'?r+150:r);
   if(R.length>=20)break;
  }
  if(R.length<5)return null;
  R.sort((a,b)=>a-b);return{level:round(R[R.length>>1]),why:'From your online ratings, a fair start is about {n}.'};
 }

 /* ───── thinking time ───── */
 /* median share of the clock left that Lichess players spent on a move, by stage of the game (half-moves 0-9, 10-19, 20-29,
    30-39, 40-59, 60-79, 80 and on), measured on rapid 10-minute games (tools/bots/) */
 const SHARE={low:[.0052,.0103,.0131,.0154,.0164,.0144,.0115],mid:[.0034,.0071,.0113,.0147,.0174,.0184,.0136],high:[.0033,.0067,.011,.0159,.0199,.0208,.0189]};
 const stage=p=>p<10?0:p<20?1:p<30?2:p<40?3:p<60?4:p<80?5:6;
 /* Is the move to make among known openings? line: the game's moves so far, u: the move, tree: OPEN_DATA.t
    ([move, name, children...]) */
 function theory(tree,line,u){
  let at=tree;if(!at||!line)return false;
  for(const m of line.concat(u)){let next=null;for(let i=2;i<at.length;i++)if(at[i][0]===m){next=at[i];break}if(!next)return false;at=next}
  return true;
 }
 /* a position worth a long think: the likely moves are close, or there are tactics about and no one move stands out */
 function tricky(P,sharp){
  let best=0;for(const p of P||[])if(p>best)best=p;
  return best<.35||!!sharp&&best<.65;
 }
 /* {level, ply, left (ms on its clock, null without one), inc (ms), moves (legal), P (the bot's probabilities), recapture,
     known (the move is opening theory or from its own repertoire), sharp (a capture, check or sacrifice is among the
     likely moves)} -> ms */
 function thinkMs(o,rnd){
  rnd=rnd||Math.random;
  if(o.moves<=1)return 600;
  const timed=o.left!=null,left=(timed?o.left:6e5),group=o.level<1300?'low':o.level<1900?'mid':'high';
  const short=t=>Math.round(timed&&left<20000?Math.min(t,Math.max(150,left/40)):t);
  const skill=clamp((o.level-600)/2000,0,1);
  /* from memory: quick, and quicker the stronger it is */
  if(o.known&&o.ply<30)return short((1500-1000*skill)*(.6+.8*rnd()));
  const hard=tricky(o.P,o.sharp);
  let H=0;for(const p of o.P||[])if(p>0)H-=p*Math.log(p);
  const z=Math.sqrt(-2*Math.log(1-rnd()))*Math.cos(2*Math.PI*rnd());/* a long think now and then, on a tricky move */
  let t=SHARE[group][stage(o.ply)]*(left+20*(o.inc||0))*Math.exp((hard?.9:.35)*z)*clamp(.45+.4*H,.45,1.6)*(o.recapture?.4:1);
  t=clamp(t,500,timed?Math.min(60000,Math.max(500,left*.12)):20000);
  /* out of book but still in the opening: nothing hard, nothing long */
  if(o.ply<20&&!hard)t=Math.min(t,(6000-4000*skill)*(.5+.5*rnd()));
  return short(t);
 }

 /* ───── puzzles and lessons for your weak spots ───── */
 /* what each kind of mistake (analyser.js) is trained by */
 const TRAIN={hung:['hangingPiece','trappedPiece'],tactic:['fork','pin','skewer','discoveredAttack'],misspiece:['hangingPiece','fork'],
  misstactic:['fork','pin','deflection','discoveredAttack'],chance:['hangingPiece','deflection'],missmate:['mateIn1','mateIn2','backRankMate'],mated:['defensiveMove','backRankMate']};
 const ALL=['hangingPiece','fork','pin','skewer','discoveredAttack','deflection','trappedPiece','backRankMate','mateIn1','mateIn2','defensiveMove','endgame','promotion'];
 /* -> {theme: weight}: every theme a little, the ones your mistakes call for a lot more */
 function puzzleWeights(pf){
  const w={};for(const t of ALL)w[t]=.08;
  for(const k in TRAIN){const rate=pf.kinds[k]||0;for(const t of TRAIN[k])w[t]+=rate/TRAIN[k].length}
  if(pf.phase===2){w.endgame+=.6;w.promotion+=.3}
  return w;
 }
 function pick(w,rnd){
  let n=0;for(const k in w)n+=w[k];let r=(rnd||Math.random)()*n;
  for(const k in w){r-=w[k];if(r<=0)return k}return Object.keys(w)[0];
 }
 /* games, profile, and the trap lines as {id: coordinate moves} -> [{kind: 'lesson'|'drill'|'opening', id, why, vars}], most telling first */
 function lessons(G,pf,traps,won){
  const out=[],K=pf.kinds,done=won||{};
  for(const id in traps||{}){
   const L=traps[id].split(' ');if(L.length<4)continue;
   if(G.some(g=>points(g)===0&&g.uci.split(' ').slice(0,L.length).join(' ')===traps[id]))out.push({kind:'lesson',id,why:'You lost a game that went this way.'});
  }
  if((K.hung||0)+(K.tactic||0)+(K.misspiece||0)>=.4&&!done.tactics)out.push({kind:'lesson',id:'tactics',why:'Pieces and simple tactics are where your games turn.'});
  if((K.mated||0)>=.25&&!done.mate)out.push({kind:'lesson',id:'mate',why:'You have been mated by surprise.'});
  if(pf.phase===2){const d=['kqk','krk','kpk','kpkd','lucena','philidor'].find(x=>!done[x]);if(d)out.push({kind:'drill',id:d,why:'The endgame is your weakest phase.'})}
  if(G.length>=MIN){
   const S=stats().compute(G,false),worst=[];
   for(const c of['w','b'])for(const o of S.openings[c])if(o.n>=4&&o.score<=40)worst.push({...o,c});
   worst.sort((a,b)=>a.score-b.score||b.n-a.n);
   if(worst[0])out.push({kind:'opening',id:worst[0].name,why:worst[0].c==='w'?'You scored {p}% in it as White, over {n} games.':'You scored {p}% in it as Black, over {n} games.',vars:{p:Math.round(worst[0].score),n:worst[0].n}});
  }
  return out.slice(0,4);
 }

 return{MIN,profile,tree,bookAt,level,thinkMs,theory,tricky,points,puzzleWeights,pick,lessons,TRAIN,ALL};
})();
if(typeof module!=='undefined')module.exports=BotStudy;
