/* Game review's special labels. "Forced": there was no other legal move, on every board. "Great" and "Brilliant" are an
   option (Advanced, off by default), after chess.com's, whose exact formula is not public:
   Great     = the engine's move, with at least five legal moves to choose from and every other one clearly worse;
   Brilliant = the engine's move, and it sacrifices a piece.
   Only the board is read here; the engine work (is any other move about as good?) is review.js's.
   Loaded after app.js (legal, apply) and explain.js (material, captures played out). */
const Marks=(()=>{
 /* name, colour, plural, badge symbol: the same shape as review.js's grades */
 const KIND={brilliant:[tr('Brilliant'),'#12a594',tr('Brilliant moves'),'!!'],great:[tr('Great'),'#4f7fd1',tr('Great moves'),'!'],forced:[tr('Forced'),'#7d868f',tr('Forced moves'),'\u25A1']};
 const GAP=10,/* win chance in points by which every other move must fall short for "Great" */
  MANY=5;/* and there must be at least this many legal moves */
 const promotes=(P,m)=>P.b[m.fy*8+m.fx].toLowerCase()==='p'&&(m.ty===0||m.ty===7);
 /* one legal move; a pawn that can only promote still has four moves to choose from */
 const forced=P=>{const L=legal(P);return L.length===1&&!promotes(P,L[0])};
 /* every move there is to choose from, each promotion piece counted */
 const choices=P=>legal(P).flatMap(m=>promotes(P,m)?[...'qrbn'].map(pr=>({...m,pr})):[m]);
 const same=(a,b)=>a.fx===b.fx&&a.fy===b.fy&&a.tx===b.tx&&a.ty===b.ty;
 /* a piece sacrifice: after the move the opponent can take a knight, bishop, rook or queen and come out ahead in material
    (on that square, and over all the captures that follow: a knight for two pawns counts), although another move would
    have kept it. Pawn offers, even trades, recaptures and material that was lost whatever was played do not count. */
 function sacrifice(P,mv){
  const E=Explain,m=E.find(P,mv);if(!m)return false;
  const w=P.t==='w',start=E.material(P,w),Q=apply(P,m),got=E.material(Q,w)-start;
  const offered=E.captures(Q).some(c=>{
   const v=Q.b[c.ty*8+c.tx];if(!v||!'nbrq'.includes(v.toLowerCase())||E.see(Q,c.tx,c.ty,0)-got<1)return false;
   const left=E.quiet(apply(Q,c),-1000,1000,0);
   return Math.abs(left)>=50||start-left>=1;/* ±100: taking it runs into mate */
  });
  return offered&&legal(P).some(x=>!same(x,m)&&start+E.quiet(apply(P,x),-1000,1000,0)<2);
 }
 /* the label of a move that is the engine's best: 'brilliant', 'great' or null.
    only() resolves true when every other move is clearly worse; it is asked for no more than it needs to be */
 async function of(P,mv,only){
  if(forced(P))return null;
  if(sacrifice(P,mv))return'brilliant';
  return legal(P).length>=MANY&&await only()?'great':null;
 }
 return{KIND,GAP,MANY,forced,choices,sacrifice,of};
})();
