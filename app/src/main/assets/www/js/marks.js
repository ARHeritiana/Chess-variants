/* Game review's special labels. "Forced": there was no other legal move, on every board. "Great" and "Brilliant" are part
   of every analysis unless turned off in a review. chess.com's formula is not public; these follow what is published or open source:
   Great     = the engine's move, the only one that keeps the mover from dropping to about even or worse;
   Brilliant = the engine's move, the only good one, and it gives up a piece.
   Both need every other move to be clearly worse (10 points of win chance: En Croissant, src/utils/score.ts, GPL-3.0) and
   the mover not to be worse after it (chess.com, support.chess.com/en/articles/8572705).
   "Great" also asks, as other open-source reviewers do (chal, GPL-3.0; Knight's Eye, MIT), that the move is not plainly
   there to be seen: not taking back on the square the opponent has just moved to, not a mate on the move, at least five
   legal moves to choose from, and no other move that would still leave the mover clearly ahead.
   Only the board is read here; the engine work is review.js's.
   Loaded after app.js (legal, apply, captured) and explain.js (material, captures). */
const Marks=(()=>{
 /* name, colour, plural, badge symbol: the same shape as review.js's grades */
 /* "Book" and "Miss" are set by review.js (rvFinish) and only name a move: they change no figure */
 const KIND={book:[tr('Book'),'#a98a63',tr('Book moves'),'\u2261'],miss:[tr('Miss'),'#d6568f',tr('Misses'),'\u2715'],brilliant:[tr('Brilliant'),'#12a594',tr('Brilliant moves'),'!!'],great:[tr('Great'),'#4f7fd1',tr('Great moves'),'!'],forced:[tr('Forced'),'#7d868f',tr('Forced moves'),'\u25A1']};
 const GAP=10,/* win chance in points by which every other move must fall short for "Great" and "Brilliant" */
  MANY=5,/* "Great" needs at least this many legal moves */
  SOUND=45,/* both need the mover's win chance after the move to be at least this */
  EDGE=60;/* "Great" needs every other move to leave the mover no more than this */
 const promotes=(P,m)=>P.b[m.fy*8+m.fx].toLowerCase()==='p'&&(m.ty===0||m.ty===7);
 /* one legal move; a pawn that can only promote still has four moves to choose from */
 const forced=P=>{const L=legal(P);return L.length===1&&!promotes(P,L[0])};
 /* every move there is to choose from, each promotion piece counted */
 const choices=P=>legal(P).flatMap(m=>promotes(P,m)?[...'qrbn'].map(pr=>({...m,pr})):[m]);
 const same=(a,b)=>a.fx===b.fx&&a.fy===b.fy&&a.tx===b.tx&&a.ty===b.ty;
 /* the material other than pawns, seen by White (w) or Black */
 function pieces(P,w){let v=0;for(const p of P.b)if(p&&p.toLowerCase()!=='p')v+=({n:3,b:3,r:5,q:9}[p.toLowerCase()]||0)*((p<'a')===w?1:-1);return v}
 /* the captures played out as Explain.quiet does, but also giving the position reached: [value for the side to move, position] */
 function settle(P,alpha,beta,d){
  const E=Explain,w=P.t==='w';
  if(d>=10)return[E.material(P,w),P];
  let best=-100,end=P,L;
  if(check(P,w))L=legal(P);
  else{best=E.material(P,w);if(best>=beta)return[best,P];if(best>alpha)alpha=best;L=E.captures(P)}
  for(const m of L){
   const[u,Q]=settle(apply(P,m),-beta,-alpha,d+1),v=-u;
   if(v>best){best=v;end=Q}if(v>alpha)alpha=v;if(alpha>=beta)break;
  }
  return[best,end];
 }
 /* a piece sacrifice: after the move the opponent can take a knight, bishop, rook or queen and, over all the captures that
    follow, come out ahead both in material and in pieces (a knight for two pawns counts, a pawn lost in an exchange of
    pieces does not), although another move would have kept it. Pawn offers, even trades, recaptures and material that was
    lost whatever was played do not count. */
 function sacrifice(P,mv){
  const E=Explain,m=E.find(P,mv);if(!m)return false;
  const w=P.t==='w',start=E.material(P,w),men=pieces(P,w),Q=apply(P,m),got=E.material(Q,w)-start;
  const offered=E.captures(Q).some(c=>{
   const v=Q.b[c.ty*8+c.tx];if(!v||!'nbrq'.includes(v.toLowerCase())||E.see(Q,c.tx,c.ty,0)-got<1)return false;
   const[left,end]=settle(apply(Q,c),-1000,1000,0);
   return Math.abs(left)>=50||start-left>=1&&men-pieces(end,w)>=1;/* ±100: taking it runs into mate */
  });
  /* lost whatever was played is no sacrifice; a move that only runs into mate does not count as losing it */
  return offered&&legal(P).some(x=>{if(same(x,m))return false;const v=E.quiet(apply(P,x),-1000,1000,0);return v>=50||start+v<2});
 }
 /* too easy to find to be "Great": taking back (or taking what has just moved there), and mating. prev is the opponent's
    last move, or null */
 function plain(P,mv,prev){
  const m=Explain.find(P,mv);if(!m)return false;
  if(prev&&captured(P,m)&&(m.k==='e'||m.tx===prev.tx&&m.ty===prev.ty))return true;
  const Q=apply(P,m);return check(Q,Q.t==='w')&&!legal(Q).length;
 }
 /* the label of a move that is the engine's best: 'brilliant', 'great' or null. after is the mover's win chance after it.
    only(most) resolves true when every other move is clearly worse and leaves the mover no more than most; it is asked
    only when the board allows a label */
 async function of(P,mv,after,prev,only){
  if(forced(P)||after<SOUND)return null;
  if(sacrifice(P,mv))return await only(100)?'brilliant':null;
  return legal(P).length>=MANY&&!plain(P,mv,prev)&&await only(EDGE)?'great':null;
 }
 return{KIND,GAP,MANY,SOUND,EDGE,forced,choices,sacrifice,plain,of};
})();
