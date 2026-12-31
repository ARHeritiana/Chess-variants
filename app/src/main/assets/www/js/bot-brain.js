/* How the human-style bots choose a move (Classical board). Pure: no page, no engine, so the same code runs in the app,
   in the tests and in the calibration (tools/bots/).

   A bot starts from Maia-3's move probabilities (what people of its rating play), tilts them towards its style, then
   two things set its strength, both driven by one number s fitted per style and rating (bots-data.js):
     s 0..1  sometimes moves carelessly, and picks more loosely than Maia
     s 1..2  picks more strictly among the likely moves
     s 2..5  more and more often has Stockfish look at its likely moves and drops the ones that lose too much */
const BotBrain=(()=>{
 const LEVELS=[];for(let r=600;r<=2600;r+=100)LEVELS.push(r);/* Maia-3 was trained on 600 to 2600 */
 /* the single styles, then the combined ones */
 const STYLES=['all','tac','pos','sol','att','def','gam','tat','ctr','gen','pat','stc'];
 const DEPTH=10,CARELESS=3,SOLID_END=.7;/* the depth of the check: the one the strengths were fitted with */
 const ENDERS={sol:1,gen:1};/* these play endgames above their rating */
 const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*clamp(t,0,1);
 function params(s){
  s=clamp(s,0,5);
  return{
   q:s<1?.6*(1-s):0,
   T:s<1?lerp(1.6,1,s):s<2?lerp(1,.6,s-1):s<4?.6:lerp(.6,.35,s-4),
   check:s<2?0:s<3?s-2:1,
   tau:s<3?lerp(30,12,s-2):s<4?lerp(12,3,s-3):lerp(3,.3,s-4),
   k:s<4?6:10
  };
 }

 /* ───── what a move does, read off the board (state: {b:[64] (y=0 is rank 8), t, c, ep}) ───── */
 const VAL={p:1,n:3,b:3.2,r:5,q:9,k:100};
 const mine=(p,w)=>!!p&&(p<'a')===w;
 const RAYS={b:[[1,1],[1,-1],[-1,1],[-1,-1]],r:[[1,0],[-1,0],[0,1],[0,-1]]};RAYS.q=RAYS.b.concat(RAYS.r);
 const JUMPS={n:[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]],k:RAYS.q};
 /* the squares the piece on i attacks (or defends) */
 function reach(b,i){
  const p=b[i],k=p.toLowerCase(),x=i&7,y=i>>3,out=[];
  if(k==='p'){const d=p<'a'?-1:1;for(const dx of[-1,1])if(x+dx>=0&&x+dx<8&&y+d>=0&&y+d<8)out.push((y+d)*8+x+dx);return out}
  if(JUMPS[k]){for(const[dx,dy]of JUMPS[k]){const X=x+dx,Y=y+dy;if(X>=0&&X<8&&Y>=0&&Y<8)out.push(Y*8+X)}return out}
  for(const[dx,dy]of RAYS[k])for(let X=x+dx,Y=y+dy;X>=0&&X<8&&Y>=0&&Y<8;X+=dx,Y+=dy){out.push(Y*8+X);if(b[Y*8+X])break}
  return out;
 }
 /* cheapest piece of colour w attacking square t, or 0 */
 function attacker(b,t,w){
  let best=0;
  for(let i=0;i<64;i++){const p=b[i];if(!mine(p,w)||i===t)continue;const v=VAL[p.toLowerCase()];if(best&&v>=best)continue;if(reach(b,i).includes(t))best=v}
  return best;
 }
 function after(s,m){
  const b=s.b.slice(),f=m.fy*8+m.fx,t=m.ty*8+m.tx,p=b[f],w=p<'a';
  if(m.k==='c'){const r=m.fy*8,right=m.tx>m.fx,rf=r+(m.rk!==undefined?m.rk:right?7:0),kt=r+(right?6:2),rt=r+(right?5:3),R=b[rf];b[f]=null;b[rf]=null;b[kt]=p;b[rt]=R;return b}
  if(m.k==='e')b[m.fy*8+m.tx]=null;
  b[f]=null;b[t]=m.pr?(w?m.pr.toUpperCase():m.pr):p;return b;
 }
 /* doubled and isolated pawns of one side */
 function weak(b,w){
  const P=w?'P':'p',n=[0,0,0,0,0,0,0,0];for(let i=0;i<64;i++)if(b[i]===P)n[i&7]++;
  let v=0;for(let x=0;x<8;x++)if(n[x]){v+=n[x]-1;if(!n[x-1]&&!n[x+1])v+=n[x]}return v;
 }
 function passed(b,i,w){
  const x=i&7,y=i>>3,e=w?'p':'P';
  for(let X=Math.max(0,x-1);X<=Math.min(7,x+1);X++)for(let Y=w?y-1:y+1;w?Y>=1:Y<=6;Y+=w?-1:1)if(b[Y*8+X]===e)return false;
  return true;
 }
 const material=b=>{let n=0;for(const p of b){if(!p)continue;const k=p.toLowerCase();if(k!=='p'&&k!=='k')n+=VAL[k]}return n};
 const isEndgame=s=>material(s.b)<=19;/* about a rook and a minor each, or less */
 const dist=(a,b)=>Math.max(Math.abs((a&7)-(b&7)),Math.abs((a>>3)-(b>>3)));
 /* pieces of colour w that could be won: attacked and not defended, or attacked by something cheaper */
 function loose(b,w){
  let n=0;
  for(let i=0;i<64;i++){const p=b[i];if(!mine(p,w))continue;const k=p.toLowerCase();if(k==='k')continue;
   const a=attacker(b,i,!w);if(a&&(a<VAL[k]-.5||!attacker(b,i,w)))n++}
  return n;
 }
 /* the features of each move: a list of {name: amount} */
 function features(s,moves){
  const b=s.b,w=s.t==='w',eg=isEndgame(s),ek=b.indexOf(w?'k':'K'),ok=b.indexOf(w?'K':'k'),before=[weak(b,w),weak(b,!w)],left=loose(b,w);
  return moves.map(m=>{
   const f=m.fy*8+m.fx,t=m.ty*8+m.tx,p=b[f],k=p.toLowerCase(),F={};
   const taken=m.k==='e'?'p':m.k==='c'?null:b[t]&&b[t].toLowerCase(),a=after(s,m),at=m.k==='c'?m.ty*8+(m.tx>m.fx?6:2):t;
   if(taken){F.capture=1;if(Math.abs(VAL[taken]-VAL[k])<.5){F.trade=1;if(k==='q')F.queens=1}}
   const hit=reach(a,at);
   if(a.some((q,i)=>mine(q,w)&&reach(a,i).includes(ek)))F.check=1;
   let threat=0;for(const i of hit){const q=a[i];if(!mine(q,!w))continue;const v=q.toLowerCase();if(v==='k')continue;if(VAL[v]>VAL[k]+.5||(v!=='p'&&!attacker(a,i,!w)))threat++}
   if(threat)F.threat=Math.min(2,threat);
   const cost=attacker(a,at,!w),have=VAL[a[at].toLowerCase()],gain=taken?VAL[taken]:0;
   if(cost&&k!=='k'&&have-gain>0&&(cost<have-.5||!attacker(a,at,w)))F.sacrifice=Math.min(3,(have-gain)/3+.3);
   if(!eg&&k!=='k'){let near=0;for(const i of hit)if(dist(i,ek)<=1)near++;let was=0;for(const i of reach(b,f))if(dist(i,ek)<=1)was++;if(near>was||dist(at,ek)<dist(f,ek)&&dist(at,ek)<=3)F.attack=1}
   if((k==='n'||k==='b')&&(f>>3)===(w?7:0))F.develop=1;
   if([27,28,35,36].includes(at)||(k==='p'&&[26,29,34,37].includes(at)))F.centre=1;
   if(m.k==='c')F.castle=1;
   if(k==='p'&&!eg&&Math.abs((f&7)-(ok&7))<=1&&Math.abs((f>>3)-(ok>>3))<=2&&((ok&7)<3||(ok&7)>4))F.shield=1;
   const d=weak(a,w)-before[0],od=weak(a,!w)-before[1];if(d>0)F.damage=Math.min(2,d);else if(d<0)F.repair=1;if(od>0)F.cripple=Math.min(2,od);
   if(k!=='p'&&k!=='k'&&!taken){const more=hit.length-reach(b,f).length;if(more>0)F.activity=Math.min(1,more/6)}
   if(eg&&k==='k'&&dist(at,27)+dist(at,36)<dist(f,27)+dist(f,36))F.king=1;
   if(k==='p'&&passed(b,f,w))F.passer=1;
   /* a pawn running at a castled king */
   if(k==='p'&&!eg&&((ek&7)<3||(ek&7)>4)&&Math.abs((f&7)-(ek&7))<=1)F.storm=1;
   /* a move that leaves fewer of its own pieces hanging, and one that brings a piece home to the king */
   const safer=left-loose(a,w);if(safer>0)F.guard=Math.min(2,safer);
   if(k!=='p'&&k!=='k'&&!eg&&dist(at,ok)<=2&&dist(f,ok)>2)F.home=1;
   return F;
  });
 }
 /* what each style likes (added to the log of Maia's probability) */
 const WEIGHTS={
  all:{},
  tac:{check:.9,threat:.8,sacrifice:.8,attack:.7,capture:.2,trade:-.6,queens:-1.2,castle:-.2},
  pos:{centre:.5,develop:.5,activity:.9,damage:-1,repair:.5,cripple:.7,sacrifice:-.6,check:-.2,shield:-.4},
  sol:{trade:.8,queens:.9,castle:1,shield:-.8,damage:-.7,sacrifice:-1.2,king:.8,passer:.6,attack:-.3},
  att:{attack:1.2,storm:1.3,check:.4,activity:.3,queens:-1.3,trade:-.8,home:-.5},
  def:{guard:1.1,home:.9,castle:1.2,shield:-.9,sacrifice:-1.3,attack:-.8,storm:-.8,check:-.4,damage:-.6},
  gam:{sacrifice:1.3,develop:1,activity:.6,threat:.4,centre:.3,trade:-.4}
 };
 /* the combined styles: two single ones, each a little softer */
 const mix=(a,b)=>{const o={};for(const x of[a,b])for(const k in x)o[k]=+((o[k]||0)+.75*x[k]).toFixed(2);return o};
 WEIGHTS.tat=mix(WEIGHTS.tac,WEIGHTS.att);
 WEIGHTS.ctr=mix(WEIGHTS.def,WEIGHTS.tac);/* holds firm, then strikes */
 WEIGHTS.gen=mix(WEIGHTS.gam,{trade:1.1,queens:1.2,king:1.1,passer:.9,castle:.6});
 WEIGHTS.pat=mix(WEIGHTS.pos,WEIGHTS.att);/* builds up, then attacks */
 WEIGHTS.stc=mix(WEIGHTS.sol,WEIGHTS.tac);/* safe king, takes every tactic */
 /* each style's taste in the first moves, as coordinate moves from the usual start */
 const LINES={
  all:[],
  tac:['e2e4 e7e5 f2f4','e2e4 e7e5 g1f3 b8c6 f1c4','e2e4 e7e5 d2d4 e5d4 c2c3','e2e4 c7c5 d2d4 c5d4 c2c3','d2d4 d7d5 e2e4','e2e4 c7c5','d2d4 g8f6 c2c4 e7e5'],
  pos:['d2d4 g8f6 c2c4 e7e6 g1f3 b7b6','d2d4 d7d5 c2c4 e7e6 b1c3 g8f6','c2c4 e7e5 b1c3 g8f6 g1f3','g1f3 d7d5 g2g3','e2e4 e7e6 d2d4 d7d5','d2d4 g8f6 c2c4 e7e6 b1c3 f8b4'],
  sol:['d2d4 d7d5 g1f3 g8f6 c1f4','d2d4 d7d5 c2c4 c7c6','e2e4 c7c6 d2d4 d7d5','e2e4 e7e5 g1f3 b8c6 f1b5 g8f6','d2d4 g8f6 g1f3 g7g6 c1f4','e2e4 c7c5 b1c3'],
  att:['e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 f3g5','e2e4 e7e5 b1c3 g8f6 f2f4','e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6 c1g5','e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 g7g6 c1e3 f8g7 f2f3','d2d4 g8f6 c1g5','d2d4 g8f6 c2c4 g7g6 b1c3 f8g7 e2e4 d7d6 f2f4','e2e4 e7e6 d2d4 d7d5 b1c3'],
  def:['e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 c8f5','e2e4 e7e5 g1f3 g8f6','d2d4 d7d5 g1f3 g8f6 e2e3 e7e6','g1f3 g8f6 g2g3 g7g6','d2d4 g8f6 c2c4 e7e6 g1f3 d7d5 b1c3 f8e7','d2d4 d7d5 c2c4 c7c6','e2e4 e7e6 d2d4 d7d5 b1d2'],
  gam:['e2e4 e7e5 f2f4','e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 b2b4','e2e4 c7c5 d2d4 c5d4 c2c3','e2e4 e7e5 d2d4 e5d4 c2c3','d2d4 d7d5 c2c4','d2d4 g8f6 c2c4 e7e5','d2d4 g8f6 c2c4 c7c5 d4d5 b7b5','d2d4 d7d5 e2e4 d5e4 b1c3','e2e4 e7e5 g1f3 f7f5']
 };
 LINES.tat=[...new Set(LINES.tac.concat(LINES.att))];
 LINES.ctr=['e2e4 c7c5','e2e4 e7e5 g1f3 g8f6','e2e4 d7d5','d2d4 g8f6 c2c4 g7g6 b1c3 d7d5','d2d4 g8f6 c2c4 c7c5 d4d5 b7b5','d2d4 g8f6 c2c4 e7e5','g1f3 d7d5 g2g3'];
 LINES.gen=LINES.gam;
 LINES.pat=['d2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5','e2e4 e7e5 g1f3 b8c6 f1b5','e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 g7g6 c1e3','d2d4 g8f6 c2c4 g7g6 b1c3 f8g7 e2e4 d7d6 f2f3','d2d4 d7d5 g1f3 g8f6 c2c4','e2e4 e7e6 d2d4 d7d5 b1c3'];
 LINES.stc=[...new Set(LINES.sol.concat(LINES.tac.slice(0,3)))];
 const uci=m=>'abcdefgh'[m.fx]+(8-m.fy)+'abcdefgh'[m.tx]+(8-m.ty)+(m.pr||'');
 /* line: the game's moves so far (coordinate strings), from the usual start; null otherwise */
 function preferred(style,line){
  const out=new Set();if(!line)return out;const n=line.length,pre=line.join(' ');
  for(const L of LINES[style]){const M=L.split(' ');if(M.length>n&&M.slice(0,n).join(' ')===pre)out.add(M[n])}
  return out;
 }
 const norm=a=>{const n=a.reduce((x,y)=>x+y,0);return n>0?a.map(x=>x/n):a.map(()=>1/a.length)};
 /* The bot's leaning before any engine check.
    o: {moves, probs (Maia's, same order), feats, style, s, line, tilt ({feature: weight}, from the player's games),
    book ({move: weight}, the same source), endgame} -> {P: probabilities, C: careless probabilities, par} */
 function prior(o){
  /* the endgame bots play endgames above their rating, and give it back elsewhere (the fit matches the whole) */
  const par=params(o.s+(ENDERS[o.style]&&o.endgame?SOLID_END:0)),W=WEIGHTS[o.style]||{},pref=preferred(o.style,o.line),tilt=o.tilt||{},book=o.book||{};
  const L=o.moves.map((m,i)=>{
   let v=Math.log(o.probs[i]+1e-6);const F=o.feats[i];
   for(const k in F)v+=((W[k]||0)+(tilt[k]||0))*F[k];
   const u=uci(m);if(pref.has(u))v+=1.6;if(book[u])v+=book[u];
   return v;
  });
  const soft=T=>{let mx=-Infinity;for(const v of L)if(v>mx)mx=v;return norm(L.map(v=>Math.exp((v-mx)/T)))};
  /* its repertoire: moves it knows by heart, which the check leaves alone */
  const known=o.moves.map(m=>pref.has(uci(m)));
  return{P:soft(par.T),C:par.q?soft(CARELESS):null,par,known};
 }
 /* the moves the engine is asked about: the likeliest ones */
 function candidates(pr){
  const order=pr.P.map((p,i)=>i).sort((a,b)=>pr.P[b]-pr.P[a]);
  return order.slice(0,pr.par.k).filter((i,j)=>j<2||pr.P[i]>=.004);
 }
 /* loss[i]: how much win chance (0..100) candidate i gives up against the best of them -> probabilities over all moves */
 function checked(pr,cands,loss){
  const P=pr.P.map(()=>0);for(const i of cands)if(pr.known&&pr.known[i]||loss[i]!=null&&loss[i]<=pr.par.tau)P[i]=pr.P[i];
  if(!P.some(x=>x>0)){let b=cands[0];for(const i of cands)if(loss[i]!=null&&(loss[b]==null||loss[i]<loss[b]))b=i;P[b]=1}
  return norm(P);
 }
 function sample(P,rnd){
  let r=(rnd||Math.random)();for(let i=0;i<P.length;i++){r-=P[i];if(r<=0&&P[i]>0)return i}
  let b=0;for(let i=1;i<P.length;i++)if(P[i]>P[b])b=i;return b;
 }
 /* One move. evaluate(cands) -> Promise of {index: win% lost}; only asked when this turn is one that is checked. */
 async function choose(o,evaluate,rnd){
  rnd=rnd||Math.random;
  const pr=prior(o);
  if(pr.C&&rnd()<pr.par.q)return{i:sample(pr.C,rnd),careless:true};
  if(evaluate&&o.moves.length>1&&rnd()<pr.par.check){
   const cands=candidates(pr);let loss=null;
   try{loss=await evaluate(cands)}catch(e){loss=null}
   if(loss)return{i:sample(checked(pr,cands,loss),rnd),checked:true};
  }
  return{i:sample(pr.P,rnd)};
 }
 /* a bot as an opponent: 'x' + style + rating, such as xtac1300 */
 const id=(style,level)=>'x'+style+level;
 const parse=o=>{const m=/^x(all|tac|pos|sol|att|def|gam|tat|ctr|gen|pat|stc)(\d{3,4})$/.exec(o||'');return m&&LEVELS.includes(+m[2])?{style:m[1],level:+m[2]}:null};
 const IDS=[];for(const k of STYLES)for(const l of LEVELS)IDS.push(id(k,l));
 return{id,parse,IDS,LEVELS,STYLES,DEPTH,params,features,isEndgame,material,prior,candidates,checked,sample,choose,uci,preferred,WEIGHTS,LINES};
})();
if(typeof module!=='undefined')module.exports=BotBrain;
