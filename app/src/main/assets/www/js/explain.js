/* Why a move was bad, in plain words, for Game review: "This hangs the knight on e5", "Missed a fork: Nc7+ hits the king and
   rook". No language model: the engine's lines are played out with the app's own rules (so bounces and the cylinder work),
   the material is counted once the captures are over, and the sentence is filled in from what happened on the board.
   It prefers saying nothing to being wrong: a claim needs the engine's score to agree, the line to show the loss, and the
   better move not to suffer the same. Plans and positional ideas are not explained.
   Loaded after app.js (legal, apply, check, gen, adv, san); review.js shows the result. */
const Explain=(()=>{
 const PIECE_DROP=150,PAWN_DROP=80;/* how far the engine's score must fall before a piece or a pawn is spoken of */
 const VAL={p:1,n:3,b:3,r:5,q:9,k:0},NM={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'};
 const val=p=>VAL[p.toLowerCase()],nm=p=>NM[p.toLowerCase()],white=p=>p<'a';
 const at=(P,x,y)=>P.b[y*8+x],xy=(x,y)=>sq(x,y);
 const same=(a,b)=>!!a&&!!b&&a.fx===b.fx&&a.fy===b.fy&&a.tx===b.tx&&a.ty===b.ty&&(a.pr||'q')===(b.pr||'q');
 const taken=captured;
 const promotes=(P,m)=>at(P,m.fx,m.fy).toLowerCase()==='p'&&(m.ty===0||m.ty===7);
 const gives=Q=>check(Q,Q.t==='w');
 const mated=Q=>gives(Q)&&!legal(Q).length;
 /* the legal move of P that m describes (engine moves may carry a promotion piece), or null */
 function find(P,m,L){const f=(L||legal(P)).find(x=>x.fx===m.fx&&x.fy===m.fy&&x.tx===m.tx&&x.ty===m.ty);return f?(m.pr?{...f,pr:m.pr}:f):null}
 /* material in pawns, seen by White (w) or Black */
 function material(P,w){let v=0;for(const p of P.b)if(p)v+=white(p)===w?val(p):-val(p);return v}

 /* ── captures played out ── */
 function captures(P){
  const w=P.t==='w',out=[];
  for(let i=0;i<64;i++){
   const p=P.b[i];if(!p||white(p)!==w)continue;const x=i%8,y=i>>3,seen=new Set();
   for(const g of gen(P,x,y,false)){
    const k=g[0]*8+g[1];if(seen.has(k))continue;seen.add(k);
    const m={fx:x,fy:y,tx:g[0],ty:g[1],k:g[2],mx:g[3],my:g[4]};
    if(!taken(P,m)&&!promotes(P,m))continue;
    if(!check(apply(P,m),w))out.push(m);
   }
  }
  const key=m=>{const t=taken(P,m);return(t?val(t)*10:80)-val(at(P,m.fx,m.fy))};
  return out.sort((a,b)=>key(b)-key(a));
 }
 /* what the side to move is worth once the captures are over (it may also decline them), in pawns; ±100 = mated */
 function quiet(P,alpha,beta,d){
  const w=P.t==='w',inCheck=check(P,w);
  if(d>=10)return material(P,w);
  let best=-100,L;
  if(inCheck)L=legal(P);
  else{best=material(P,w);if(best>=beta)return best;if(best>alpha)alpha=best;L=captures(P)}
  for(const m of L){
   const v=-quiet(apply(P,m),-beta,-alpha,d+1);
   if(v>best)best=v;if(v>alpha)alpha=v;if(alpha>=beta)break;
  }
  return best;
 }
 /* what the side to move wins on (x,y) by capturing there and letting the exchange run */
 function see(P,x,y,d){
  const t=at(P,x,y);if(!t||d>12)return 0;
  let best=null,bv=1e9;
  for(const m of captures(P))if(m.tx===x&&m.ty===y){const p=at(P,m.fx,m.fy),v=p.toLowerCase()==='k'?100:val(p);if(v<bv){bv=v;best=m}}
  return best?Math.max(0,val(t)-see(apply(P,best),x,y,(d||0)+1)):0;
 }
 /* play an engine line while it stays forcing for the side that is attacking (its first move may be quiet; after that
    captures, checks and promotions), then finish the captures. net is the material balance for White (w) or Black. */
 function playOut(P,line,attackerW,w){
  let cur=P,used=[],first=true;
  for(let i=0;i<line.length&&i<9;i++){
   const m=find(cur,line[i]);if(!m)break;
   const Q=apply(cur,m);
   if((cur.t==='w')===attackerW){
    if(!first&&!taken(cur,m)&&!promotes(cur,m)&&!gives(Q))break;
    first=false;
   }
   used.push({P:cur,m,Q});cur=Q;
  }
  const v=quiet(cur,-1000,1000,0);
  return{used,end:cur,net:(cur.t==='w')===w?v:-v};
 }
 /* lengthen a line by asking an engine for each next move while the attacker's moves stay forcing.
    search(P) resolves to {move} (or null). Used where the engine gives only one move (the built-in engine). */
 async function extend(P,first,search,stale){
  const line=[];let cur=P,m=first;const attackerW=P.t==='w';
  while(m&&line.length<7){
   const f=find(cur,m);if(!f)break;
   const Q=apply(cur,f);
   if(line.length&&(cur.t==='w')===attackerW&&!taken(cur,f)&&!promotes(cur,f)&&!gives(Q))break;
   line.push(f);cur=Q;
   if(line.length>=7||!legal(cur).length)break;
   const r=await search(cur);if(stale&&stale())return null;
   m=r&&r.move;
  }
  return line;
 }

 /* ── naming the tactic ── */
 /* squares the piece on (x,y) attacks, of the other colour only */
 function hits(P,x,y){const p=at(P,x,y);return p?gen(P,x,y,true).filter(([a,b])=>{const q=at(P,a,b);return q&&white(q)!==white(p)}):[]}
 /* is the piece on (x,y) protected by its own side? */
 const defended=(P,x,y)=>attacked(P,x,y,white(at(P,x,y)));
 /* a target worth winning with attacker piece p */
 const target=(P,x,y,p)=>{const q=at(P,x,y);return q.toLowerCase()==='k'||val(q)>val(p)||val(q)>=3&&!defended(P,x,y)};
 /* the pieces met along the rays of the slider on (x,y): for each direction, the first two */
 function rays(P,x,y){
  const t=at(P,x,y).toLowerCase(),D=[],out=[];
  if(t==='r'||t==='q')D.push([1,0],[-1,0],[0,1],[0,-1]);
  if(t==='b'||t==='q')D.push([1,1],[1,-1],[-1,1],[-1,-1]);
  for(let[dx,dy]of D){
   let cx=x,cy=y;const met=[];
   for(let i=0;i<40&&met.length<2;i++){
    const r=adv(cx,cy,dx,dy);if(!r)break;[cx,cy,dx,dy]=r;if(cx===x&&cy===y)break;
    const q=at(P,cx,cy);if(q&&!met.some(z=>z.x===cx&&z.y===cy))met.push({p:q,x:cx,y:cy});
   }
   if(met.length)out.push(met);
  }
  return out;
 }
 /* used: the moves of a line that won material, starting with the attacker's. The first of them is the idea; it is only
    named when a later move of the line cashes it in. */
 function motif(used){
  if(!used.length)return null;
  const{P:X,m,Q:A}=used[0],me=at(A,m.tx,m.ty),w=white(me),later=used.slice(1,5).filter((u,i)=>i%2===1);
  const takes=(fx,fy,tx,ty)=>later.some(u=>u.m.fx===fx&&u.m.fy===fy&&u.m.tx===tx&&u.m.ty===ty);
  /* is the piece now on (x,y) captured later, wherever it has stepped to? */
  const caught=(x,y)=>{for(let i=1;i<used.length&&i<5;i++){const z=used[i].m;
   if(i%2){if(z.fx===x&&z.fy===y){x=z.tx;y=z.ty}}else if(z.tx===x&&z.ty===y)return true}return false};
  /* fork */
  const T=hits(A,m.tx,m.ty).filter(([x,y])=>target(A,x,y,me));
  if(T.length>=2&&T.some(([x,y])=>takes(m.tx,m.ty,x,y))){
   const L=T.map(([x,y])=>at(A,x,y).toLowerCase()).sort((a,b)=>(b==='k')-(a==='k')||VAL[b]-VAL[a]);
   return{kind:'fork',a:NM[L[0]],b:NM[L[1]]};
  }
  /* skewer and pin: along the rays of the piece that just moved */
  if('rbq'.includes(me.toLowerCase()))for(const[a,b]of rays(A,m.tx,m.ty)){
   if(!b||white(a.p)===w||white(b.p)===w)continue;
   const ak=a.p.toLowerCase()==='k',bk=b.p.toLowerCase()==='k';
   if((ak||val(a.p)>val(b.p))&&val(b.p)>=3&&takes(m.tx,m.ty,b.x,b.y))return{kind:'skewer',a:nm(a.p),b:nm(b.p)};
   if(!ak&&val(a.p)>=3&&(bk||val(b.p)>val(a.p))&&caught(a.x,a.y))return{kind:'pin',a:nm(a.p),b:nm(b.p)};
  }
  /* discovered attack: a piece behind now attacks something it did not attack before */
  for(let i=0;i<64;i++){
   const p=A.b[i],x=i%8,y=i>>3;
   if(!p||white(p)!==w||(x===m.tx&&y===m.ty)||!'rbq'.includes(p.toLowerCase())||X.b[i]!==p)continue;
   const before=hits(X,x,y);
   for(const[tx,ty]of hits(A,x,y)){
    if(before.some(([a,b])=>a===tx&&b===ty)||!target(A,tx,ty,p))continue;
    const q=at(A,tx,ty);
    if(q.toLowerCase()==='k')return{kind:'discheck'};
    if(takes(x,y,tx,ty))return{kind:'discovered',a:nm(q)};
   }
  }
  /* a trapped piece: attacked, every square it can go to loses it, and the piece that attacks it cannot just be taken */
  if(!check(A,A.t==='w')&&!see(A,m.tx,m.ty,0))for(const[x,y]of hits(A,m.tx,m.ty)){
   const q=at(A,x,y);
   if(q.toLowerCase()==='k'||val(q)<3||!target(A,x,y,me)||!caught(x,y))continue;
   if(legal(A).filter(z=>z.fx===x&&z.fy===y).every(z=>{const got=taken(A,z);return see(apply(A,z),z.tx,z.ty,0)-(got?val(got):0)>=2}))return{kind:'trap',a:nm(q)};
  }
  return null;
 }
 /* the moves shown for a tactic: the shortest start of the line, of three attacking moves at most, after which the gain is
    there on the board (the recapture included, if the line has one). Nothing when the line does not get that far: a longer
    line from a quick search is too likely to be wrong. */
 function shown(used){
  if(!used.length)return[];
  const w=used[0].P.t==='w',start=material(used[0].P,w);
  for(let i=0;i<used.length&&i<5;i+=2){
   const u=used[i];if(!taken(u.P,u.m)&&!promotes(u.P,u.m))continue;
   const next=used[i+1],back=next&&taken(next.P,next.m)&&next.m.tx===u.m.tx&&next.m.ty===u.m.ty,cut=used.slice(0,i+(back?2:1)),end=cut[cut.length-1].Q;
   const q=quiet(end,-1000,1000,0);
   if(material(end,w)-start>=2&&((end.t==='w')===w?q:-q)-start>=2)return cut;
  }
  return[];
 }
 const sanOf=u=>{const L=legal(u.P),mm=find(u.P,u.m,L);return san(u.P,mm,L)+(gives(u.Q)?(legal(u.Q).length?'+':'#'):'')};
 const sans_=used=>used.map(sanOf);

 /* a rook or queen mating along the far rank a king is still on */
 function backRank(P,m,Q){
  const k=Q.b.indexOf(P.t==='w'?'k':'K'),home=P.t==='w'?0:7;
  return'rq'.includes(at(P,m.fx,m.fy).toLowerCase())&&(k>>3)===home&&m.ty===home;
 }
 /* what the moves shown cost the side that did not start them: "a knight", "the exchange", "two pawns" or just "material" */
 function cost(cut){
  if(!cut.length)return'material';
  const w=cut[0].P.t==='w',end=cut[cut.length-1].Q,q=quiet(end,-1000,1000,0);
  if(((end.t==='w')===w?q:-q)!==material(end,w))return'material';/* more is about to change hands than the moves show */
  const lost=[],won=[];cut.forEach((u,i)=>{const t=taken(u.P,u.m);if(t)(i%2?won:lost).push(t.toLowerCase())});
  for(let i=won.length-1;i>=0;i--){const j=lost.indexOf(won[i]);if(j>=0){lost.splice(j,1);won.splice(i,1)}}
  if(!won.length&&lost.length===1)return(lost[0]==='q'?'the ':'a ')+NM[lost[0]];
  if(!won.length&&lost.length===2&&lost.every(p=>p==='p'))return'two pawns';
  if(won.length===1&&lost.length===1&&lost[0]==='r'&&'bn'.includes(won[0]))return'the exchange';
  return'material';
 }
 /* ── named mates and sacrifices ──
    The shapes are those of ordinary chess, so they are named on the classical board only (the back rank on every surface).
    A name is given only when the board shows the whole shape; anything else stays a plain mate. */
 const NAMED={scholar:'Scholar’s mate',fool:'Fool’s mate',smothered:'a smothered mate',arabian:'an Arabian mate',hook:'a hook mate',
  anastasia:'Anastasia’s mate',epaulette:'an epaulette mate',swallow:'a swallow’s tail mate',dovetail:'a dovetail mate',
  boden:'Boden’s mate',bishops:'a two-bishop mate',ladder:'a ladder mate',back:'a back-rank mate',double:'a mate by double check'};
 const inside=(x,y)=>x>=0&&x<8&&y>=0&&y<8;
 /* does the piece on (x,y) attack or protect (tx,ty)? gen() leaves out squares holding a piece of its own side, so the
    square is emptied first */
 const eyes=(P,x,y,tx,ty)=>(x!==tx||y!==ty)&&gen({...P,b:P.b.map((p,i)=>i===ty*8+tx?null:p)},x,y,true).some(([a,b])=>a===tx&&b===ty);
 /* which mate move m from P delivers: a key of NAMED, or '' */
 function matePattern(P,m){
  const Q=apply(P,m);if(!mated(Q))return'';
  if(!stdBoard(mode))return backRank(P,m,Q)?'back':'';
  /* (the variants keep their simpler back-rank rule: a rook or queen on the far rank) */
  const w=P.t==='w',k=Q.b.indexOf(w?'k':'K'),kx=k%8,ky=k>>3,
   byMe=p=>!!p&&white(p)===w,its=(x,y)=>inside(x,y)&&!!at(Q,x,y)&&!byMe(at(Q,x,y));/* a piece of the mated side */
  /* the board without the mated king, to see which squares each piece covers through it */
  const N={...Q,b:Q.b.map((p,i)=>i===k?null:p)};
  const mine=[];for(let i=0;i<64;i++)if(byMe(Q.b[i]))mine.push({x:i%8,y:i>>3,t:Q.b[i].toLowerCase()});
  const checkers=mine.filter(a=>gen(Q,a.x,a.y,true).some(([x,y])=>x===kx&&y===ky));if(!checkers.length)return'';
  const near=[];for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)if((dx||dy)&&inside(kx+dx,ky+dy))near.push([kx+dx,ky+dy]);
  const own=near.filter(([x,y])=>its(x,y)),free=near.filter(([x,y])=>!its(x,y));
  const c=checkers[0],one=checkers.length===1,dx=c.x-kx,dy=c.y-ky,adj=Math.max(Math.abs(dx),Math.abs(dy))===1,
   corner=(kx===0||kx===7)&&(ky===0||ky===7),edge=kx===0||kx===7||ky===0||ky===7,
   home=w?0:7,dir=w?1:-1,/* the mated side's back rank, and the way towards the board from it */
   has=(x,y,t)=>inside(x,y)&&!!at(Q,x,y)&&at(Q,x,y).toLowerCase()===t,
   guards=(a,x,y)=>a!==c&&eyes(Q,a.x,a.y,x,y);
  if(mode==='flat'&&one&&c.t==='q'&&kx===4&&ky===home){/* opening mates: from the usual start only */
   /* the king has not moved: the two four-move (or two-move) mates */
   if(c.x===5&&c.y===home+dir&&!!at(P,m.tx,m.ty)&&own.length>=2&&mine.some(a=>a.t==='b'&&guards(a,c.x,c.y)))return'scholar';
   if(c.x===7&&c.y===home+3*dir&&its(3,home)&&has(3,home,'q')&&has(5,home,'b')&&has(3,home+dir,'p')&&has(4,home+dir,'p')&&!at(Q,5,home+dir)&&!at(Q,6,home+2*dir))return'fool';
  }
  if(one&&c.t==='n'&&!free.length)return'smothered';
  if(one&&c.t==='r'&&adj&&(!dx||!dy)){
   const knights=mine.filter(a=>a.t==='n'&&guards(a,c.x,c.y));
   if(corner&&knights.length)return'arabian';
   if(!corner&&knights.some(n=>mine.some(a=>a.t==='p'&&eyes(Q,a.x,a.y,n.x,n.y))))return'hook';
  }
  if(one&&(c.t==='r'||c.t==='q')&&(kx===0||kx===7)&&c.x===kx&&!corner){
   const i=kx?6:1,knights=mine.filter(a=>a.t==='n');
   const sides=[[i,ky-1],[i,ky+1]],covered=([x,y])=>knights.some(n=>eyes(Q,n.x,n.y,x,y));
   if(its(i,ky)&&sides.every(q=>its(...q)||covered(q))&&sides.some(q=>!its(...q)&&covered(q)))return'anastasia';
  }
  if(one&&c.t==='q'){
   if(!dx&&Math.abs(dy)>=2&&(ky===0||ky===7)&&has(kx-1,ky,'r')&&its(kx-1,ky)&&has(kx+1,ky,'r')&&its(kx+1,ky))return'epaulette';
   if(adj&&!edge){
    if(dx&&dy&&its(kx-dx,ky)&&its(kx,ky-dy))return'dovetail';
    if(!dx&&its(kx-1,ky-dy)&&its(kx+1,ky-dy))return'swallow';
    if(!dy&&its(kx-dx,ky-1)&&its(kx-dx,ky+1))return'swallow';
   }
  }
  if(one&&c.t==='b'&&own.length>=2){
   const covers=(a,[x,y])=>eyes(N,a.x,a.y,x,y),other=mine.find(a=>a!==c&&a.t==='b'&&(a.x+a.y)%2!==(c.x+c.y)%2&&free.some(q=>covers(a,q)&&!covers(c,q)));
   /* Boden's bishops fire from both sides of the king; from the same side it is the plain two-bishop mate */
   if(other&&!mine.some(a=>a.t!=='b'&&free.some(q=>covers(a,q))))return(c.x-kx)*(other.x-kx)<0?'boden':'bishops';
  }
  if(one&&(c.t==='r'||c.t==='q')&&!adj){
   /* along an edge: does the king's own army shut it in (back rank: every square in front of it holds one of its own
      pieces), or does a second heavy piece cover the next line (ladder)? */
   const line=(ky===0||ky===7)&&c.y===ky?{off:free.filter(q=>q[1]!==ky),front:near.filter(q=>q[1]!==ky)}
    :(kx===0||kx===7)&&c.x===kx?{off:free.filter(q=>q[0]!==kx),front:near.filter(q=>q[0]!==kx)}:null;
   if(line){
    if(line.off.length===line.front.length&&mine.some(a=>a!==c&&(a.t==='r'||a.t==='q')&&line.front.every(([x,y])=>eyes(N,a.x,a.y,x,y))))return'ladder';
    if(ky===home&&c.y===ky&&!line.off.length)return'back';
   }
  }
  if(checkers.length>1)return'double';
  return'';
 }
 /* the mate an engine line ends in: line starts with the mating side's move */
 function lineMate(P,line){
  let cur=P;
  for(let i=0;i<(line||[]).length;i++){
   const m=find(cur,line[i]);if(!m)break;
   const Q=apply(cur,m);
   if(mated(Q))return i%2?'':matePattern(cur,m);
   cur=Q;
  }
  return'';
 }
 /* a well-known sacrifice that move m from P is, on the classical board: 'greek', 'f7', 'liver', 'queen', 'exchange' or '' */
 function sacrifice(P,m){
  if(!stdBoard(mode))return'';
  const p=at(P,m.fx,m.fy);if(!p)return'';
  const t=p.toLowerCase(),w=white(p),Q=apply(P,m),v=taken(P,m),home=w?0:7,second=w?1:6,
   K=w?'k':'K',king=(x,y)=>at(Q,x,y)===K,
   /* the king can take the piece that has just given check on it */
   kingTakes=()=>legal(Q).find(r=>r.tx===m.tx&&r.ty===m.ty&&at(Q,r.fx,r.fy)===K);
  if(t==='b'&&v&&v.toLowerCase()==='p'&&m.ty===second&&gives(Q)){
   const r=kingTakes();if(!r)return'';
   /* the Greek gift: Bxh7+ on the castled king, with a knight ready to check from g5 once the king has taken */
   if(m.tx===7&&king(6,home)){
    const R=apply(Q,r);
    if(legal(R).some(n=>at(R,n.fx,n.fy).toLowerCase()==='n'&&n.tx===6&&n.ty===(w?3:4)&&gives(apply(R,n))))return'greek';
    return'';
   }
   if(m.tx===5)return'f7';
   return'';
  }
  if(mode==='flat'&&w&&t==='n'&&v==='p'&&m.tx===5&&m.ty===1&&at(Q,4,0)==='k'&&at(Q,2,4)==='B'&&at(Q,3,3)==='n')return'liver';
  if(t==='q'||t==='r'){
   const reply=captures(Q).some(r=>r.tx===m.tx&&r.ty===m.ty);if(!reply)return'';
   const swing=(v?val(v):0)-see(Q,m.tx,m.ty,0);
   if(t==='q'&&swing<=-3)return'queen';
   if(t==='r'&&v&&'bn'.includes(v.toLowerCase())&&swing<0)return'exchange';
  }
  return'';
 }
 const SAC={greek:'the Greek gift sacrifice',f7:'a bishop sacrifice on f7',liver:'the Fried Liver Attack',queen:'a queen sacrifice',exchange:'an exchange sacrifice'};
 /* what is worth naming about a move, as sentences for the review card.
    In: P, m, c (the move's grade, 0 best .. 5 blunder), best (the engine's move, or null), reply (its move after m, or null),
    S (a move's notation -> the words shown). A queen or exchange sacrifice is only called one when the move was good;
    otherwise it is just a loss, and why() says so. */
 function names(I){
  const{P,c}=I,S=I.S||I18N.san,m=find(P,I.m);if(!m)return[];
  const named=I18N.fr?EXPLAIN_FR.NAMED:NAMED,sac=I18N.fr?EXPLAIN_FR.SAC:SAC,
   W=I18N.fr?EXPLAIN_FR.NAMES:{is:'That is {s}.',fails:'That is {s}, but here it does not work.',was:'{mv} was {s}.',allows:'That allows {s}: {mv}.'},
   put=(t,s,mv)=>cap(t.replace('{s}',s).replace('{mv}',mv||''));
  const Q=apply(P,m),out=[],cap=x=>x.charAt(0).toUpperCase()+x.slice(1),
   said=(X,mv)=>{const L=legal(X),Y=apply(X,mv);return S(san(X,mv,L)+(gives(Y)?(legal(Y).length?'+':'#'):''))};
  const mate=matePattern(P,m);
  if(mate)return[cap(named[mate])+(I18N.fr?'\u00a0!':'!')];
  const own=sacrifice(P,m),sound=c<=1,big=own==='greek'||own==='f7'||own==='liver';
  if(own&&(sound||big))out.push(put(c>=3?W.fails:W.is,sac[own]));
  const best=I.best&&find(P,I.best);
  if(best&&!same(best,m)&&c>=2&&!own){
   const s=sacrifice(P,best);
   if(s)out.push(put(W.was,sac[s],said(P,best)));
  }
  const r=I.reply&&c>=3&&find(Q,I.reply);
  if(r){const s=sacrifice(Q,r);if(s&&s!=='queen'&&s!=='exchange')out.push(put(W.allows,sac[s],said(Q,r)))}
  return out;
 }

 /* What the move allowed and what it missed. In: {P, m, prev:{P,m}|null, best, bestLine, replyLine,
    drop: how much the engine's score fell for the mover (centipawns, null if unknown),
    mateBefore: moves to mate the mover had (engine), mateAfter: moves to mate the opponent now has (engine),
    lost: the mover was being mated already, mating: the mover still has a forced mate after the move}.
    Out: at most two findings, {side:'allow'|'miss', kind, ...}. */
 function why(I){
  const{P}=I,L=legal(P),m=find(P,I.m,L);if(!m)return[];
  const w=P.t==='w',Q=apply(P,m),reply=legal(Q),out=[];
  const best=I.best?find(P,I.best,L):null,isBest=same(best,m);
  if(!reply.length){
   if(!gives(Q)&&I.drop>=150)out.push({side:'allow',kind:'stalemate'});
   if(gives(Q))return out;
  }
  /* mates */
  const ownMate1=(best&&mated(apply(P,best))&&best)||L.find(x=>mated(apply(P,x)));
  let missedMate=null;
  if(ownMate1){const O=apply(P,ownMate1),pattern=matePattern(P,ownMate1);missedMate={side:'miss',kind:'mate',n:1,pattern,back:pattern==='back',moves:sans_([{P,m:ownMate1,Q:O}])}}
  else if(I.mateBefore&&!I.mating&&best&&!isBest)missedMate={side:'miss',kind:'mate',n:I.mateBefore,pattern:lineMate(P,I.bestLine),moves:sans_([{P,m:best,Q:apply(P,best)}])};
  if(!reply.length)return missedMate?[missedMate,...out]:out;
  let allowMate=null;
  if(!I.lost){
   const r1=reply.find(x=>mated(apply(Q,x)));
   if(r1){const O=apply(Q,r1),pattern=matePattern(Q,r1);allowMate={side:'allow',kind:'mate',n:1,pattern,back:pattern==='back',moves:sans_([{P:Q,m:r1,Q:O}])}}
   else if(I.mateAfter){const r=I.replyLine&&I.replyLine[0]&&find(Q,I.replyLine[0],reply);
    allowMate={side:'allow',kind:'mate',n:I.mateAfter,pattern:lineMate(Q,I.replyLine),moves:r?sans_([{P:Q,m:r,Q:apply(Q,r)}]):[]}}
  }
  if(allowMate)out.push(allowMate);
  if(missedMate)out.push(missedMate);
  if(out.length||I.drop==null||I.drop<PAWN_DROP||I.lost)return out.slice(0,2);
  /* material: what the line after the move costs, against what the best line costs */
  const now=material(P,w);
  if(!I.replyLine||!I.replyLine.length)return out;
  const played=playOut(P,[m,...I.replyLine],!w,w),bestOut=best&&I.bestLine&&I.bestLine.length?playOut(P,I.bestLine,w,w):null;
  if(!bestOut||Math.abs(played.net)>=50||Math.abs(bestOut.net)>=50)return out;
  const lost=now-played.net,could=bestOut.net-now;
  const big=I.drop>=PIECE_DROP;
  if(big&&lost>=2&&lost+could>=2){const f=allowed(P,m,Q,played);if(f)out.push(f)}
  /* not "missed" when the move took the same piece another way: what it lost by that is said above */
  const elsewhere=!isBest&&!(taken(P,m)&&best.tx===m.tx&&best.ty===m.ty);
  if(big&&elsewhere&&could>=2&&could+lost>=2){const f=missed(P,best,bestOut,I.prev);
   /* the same piece twice ("leaves it hanging" and "missed saving it") would say one thing two ways */
   if(f&&!(out.length&&f.kind==='material'&&could<lost))out.push(f)}
  /* a single pawn: only one taken or left for nothing, straight away */
  if(!out.length&&lost===1&&lost+could>=1){const f=dropped(P,m,Q,played);if(f)out.push(f)}
  if(!out.length&&elsewhere&&could===1&&could+lost>=1){const f=missedPawn(P,best,I.prev);if(f)out.push(f)}
  return out.slice(0,2);
 }
 /* the reply takes a pawn that nothing wins back */
 function dropped(P,m,Q,played){
  const u=played.used[1];if(!u||taken(P,m))return null;
  const r=u.m,v=at(Q,r.tx,r.ty);
  if(!v||v.toLowerCase()!=='p'||see(Q,r.tx,r.ty,0)!==1)return null;
  return{side:'allow',kind:'pawn',a:'pawn',on:xy(r.tx,r.ty),moves:[sanOf(u)]};
 }
 function missedPawn(P,best,prev){
  const v=taken(P,best);
  if(!v||v.toLowerCase()!=='p'||best.k==='e'||see(P,best.tx,best.ty,0)!==1)return null;
  const again=prev&&taken(prev.P,prev.m)&&prev.m.tx===best.tx&&prev.m.ty===best.ty;
  return{side:'miss',kind:again?'recapture':'free',a:'pawn',on:xy(best.tx,best.ty),moves:[sanOf({P,m:best,Q:apply(P,best)})]};
 }
 /* the opponent's side of the line: a piece left to be taken, or a tactic */
 function allowed(P,m,Q,played){
  const used=played.used.slice(1);if(!used.length)return null;
  const r=used[0].m,victim=at(Q,r.tx,r.ty),taker=at(Q,r.fx,r.fy),first=sanOf(used[0]);
  const got=taken(P,m),kept=got?val(got):0;
  if(victim){
   const gain=see(Q,r.tx,r.ty,0);
   if(gain>=2&&gain-kept>=2){
    const x={side:'allow',on:xy(r.tx,r.ty),a:nm(victim),b:nm(taker),moves:[first]};
    if(gain>=val(victim)){x.kind=r.tx===m.tx&&r.ty===m.ty?'hang':'leave';return x}
    if(!kept&&gain===val(victim)-val(taker)){x.kind='cheap';return x}
   }
  }
  const t=motif(used);
  if(t)return{side:'allow',moves:[first],...t};
  const cut=shown(used);if(!cut.length)return null;
  if(cut.some((u,i)=>i%2===0&&promotes(u.P,u.m)))return{side:'allow',kind:'promo',moves:sans_(cut)};
  return{side:'allow',kind:'material',what:cost(cut),moves:sans_(cut)};
 }
 /* the mover's side of the best line: a free piece, a recapture, or a tactic */
 function missed(P,best,out,prev){
  const used=out.used;if(!used.length)return null;
  const victim=taken(P,best),first=sanOf(used[0]);
  if(victim&&best.k!=='e'){
   const gain=see(P,best.tx,best.ty,0),again=prev&&taken(prev.P,prev.m)&&prev.m.tx===best.tx&&prev.m.ty===best.ty;
   if(gain>=2){
    const x={side:'miss',on:xy(best.tx,best.ty),a:nm(victim),b:nm(at(P,best.fx,best.fy)),moves:[first]};
    if(again){x.kind='recapture';return x}
    if(gain>=val(victim)){x.kind='free';return x}
    x.kind='winning';return x;
   }
  }
  const t=motif(used);
  if(t)return{side:'miss',moves:[first],...t};
  const cut=shown(used);if(!cut.length)return null;
  if(cut.some((u,i)=>i%2===0&&promotes(u.P,u.m)))return{side:'miss',kind:'promo',moves:sans_(cut)};
  return{side:'miss',kind:'material',what:cost(cut),moves:sans_(cut)};
 }

 /* ── wording: several ways to say each finding, so that a review does not repeat itself ──
    {a} and {b} are pieces, {sq} a square, {mv} the move or moves, {who} "You", "White" or "Black", {n} a number of moves,
    {what} what changes hands. */
 const SAY={
  hang:['That just hangs the {a} on {sq}.','That drops the {a} on {sq}.','The {a} on {sq} can simply be taken.','That puts the {a} on {sq} where it gets taken for nothing.'],
  leave:['That leaves the {a} on {sq} hanging.','That forgets about the {a} on {sq}.','Now the {a} on {sq} is free to take.','The {a} on {sq} is left for the taking.'],
  cheap:['That gives up the {a} on {sq} for just a {b}.','Losing the {a} on {sq} for a {b} is a bad trade.','Only a {b} comes back for the {a} on {sq}.'],
  exchange:['That loses the exchange: the {a} on {sq} goes for a {b}.','That gives up the exchange on {sq}, a {a} for a {b}.'],
  pawn:['That just drops the pawn on {sq}.','That gives away the pawn on {sq} for nothing.','The pawn on {sq} is now free to take.'],
  free:['{who} missed a free {a} on {sq}: {mv}.','That was a free {a} on {sq}: {mv}.','The {a} on {sq} was there for the taking: {mv}.','There was a free {a} to pick up: {mv}.'],
  recapture:['{who} should have recaptured on {sq}: {mv}.','That misses the recapture on {sq}: {mv}.','The piece on {sq} had to be recaptured: {mv}.'],
  winning:['{who} missed a chance to win material: {mv} takes the {a}.','There was material to win: {mv} takes the {a}.','{mv} would have won material by taking the {a}.'],
  allow:{
   mate:['That walks into checkmate: {mv}.','That allows mate in one: {mv}.','Now it is mate next move: {mv}.'],
   backmate:['That forgets the back rank: {mv} is mate.','The back rank is wide open: {mv} is checkmate.'],
   mateN:['That allows mate in {n}, starting with {mv}.','Now there is a forced mate in {n}: {mv} starts it.'],
   fork:['That walks into a fork: {mv} hits the {a} and the {b}.','Now {mv} forks the {a} and the {b}.','That sets up a fork on the {a} and the {b}: {mv}.'],
   pin:['That walks into a pin: {mv} pins the {a} to the {b}.','Now {mv} pins the {a} against the {b}.'],
   skewer:['That walks into a skewer: {mv} wins the {b} behind the {a}.','Now {mv} skewers the {a} and picks up the {b}.'],
   discovered:['That allows a discovered attack: {mv} uncovers an attack on the {a}.','Now {mv} steps aside and the {a} is under attack.'],
   discheck:['That allows a discovered check: {mv}.','Now {mv} comes with a discovered check.'],
   trap:['That gets the {a} trapped: after {mv} it has nowhere to go.','The {a} has no way out once {mv} is played.'],
   promo:['That lets a pawn through to promote: {mv}.','Now a pawn gets to the end: {mv}.'],
   material:['That loses {what}: {mv}.','That costs {what} after {mv}.','That ends with {what} gone: {mv}.']},
  miss:{
   mate:['{who} missed checkmate: {mv}.','There was mate on the board: {mv}.','{mv} would have ended the game on the spot.'],
   backmate:['{who} missed a back-rank mate: {mv}.','The back rank was open: {mv} was checkmate.'],
   mateN:['{who} missed a mate in {n}, starting with {mv}.','There was a forced mate in {n}, beginning with {mv}.'],
   fork:['{who} missed a fork: {mv} hits the {a} and the {b}.','{mv} would have forked the {a} and the {b}.','There was a fork on the {a} and the {b}: {mv}.'],
   pin:['{who} missed a pin: {mv} pins the {a} to the {b}.','{mv} would have pinned the {a} against the {b}.'],
   skewer:['{who} missed a skewer: {mv} wins the {b} behind the {a}.','{mv} would have skewered the {a} and picked up the {b}.'],
   discovered:['{who} missed a discovered attack: {mv} uncovers an attack on the {a}.','{mv} would have opened up an attack on the {a}.'],
   discheck:['{who} missed a discovered check: {mv}.','{mv} would have given a discovered check.'],
   trap:['{who} missed a chance to trap the {a}: {mv}.','The {a} could have been trapped with {mv}.'],
   promo:['{who} missed a promotion: {mv}.','A pawn could have gone through: {mv}.'],
   material:['{who} missed a chance to win {what}: {mv}.','That misses {mv}, which wins {what}.','{mv} would have won {what}.']},
  stalemate:['That is stalemate, so the game is only a draw.','Stalemate! The win has slipped away.']
 };
 /* mates with a name ({p}): one move away, or {n} moves */
 const SHAPE={
  miss:{one:['{who} missed {p}: {mv}.','There was {p} on the board: {mv}.','{mv} was {p}.'],
   more:['{who} missed {p} in {n}, starting with {mv}.','There was {p} in {n}, beginning with {mv}.']},
  allow:{one:['That walks into {p}: {mv}.','That allows {p}: {mv}.'],
   more:['That allows {p} in {n}, starting with {mv}.','Now there is {p} in {n}: {mv} starts it.']}
 };
 /* the sentence for a finding. S turns a move's notation into the words shown (or spoken); list joins several moves.
    o: {v: which wording (the ply, so a position keeps its words and the next move gets others), who} */
 function text(f,S,list,spoken,o){
  S=S||I18N.san;list=list||' ';o=o||{};
  const F=I18N.fr?EXPLAIN_FR:null,say=F?F.SAY:SAY,shape=F?F.SHAPE:SHAPE;
  const mv=f.moves&&f.moves.length?f.moves.map(S).join(list):'',side=say[f.side];
  const unseen=F?F.MATE_UNSEEN:{miss:'{who} missed a mate in {n}.',allow:'That allows mate in {n}.'};
  const end_=F?F.END:{takes:'{mv} takes it.',does:'{mv} does it.'};
  let L=say[f.kind],end='';
  if(f.kind==='mate'&&f.pattern&&mv&&!(f.back&&f.n===1))L=shape[f.side][f.n===1?'one':'more'];
  else if(f.kind==='mate')L=f.n===1?side[f.back?'backmate':'mate']:mv?side.mateN:[unseen[f.side]];
  else if(f.kind==='cheap'&&f.a==='rook'&&(f.b==='bishop'||f.b==='knight'))L=say.exchange;
  else if(!L)L=side[f.kind];
  if(!L)return'';
  if(!spoken&&(f.kind==='hang'||f.kind==='leave'||f.kind==='pawn'))end=' '+end_.takes;
  else if(!spoken&&f.kind==='cheap')end=' '+end_.does;
  const word=(k,arg)=>{
   if(k==='mv')return mv;if(k==='sq')return f.on;if(k==='n')return f.n;
   if(!F)return k==='who'?o.who||'You':k==='p'?NAMED[f.pattern]:f[k];
   if(k==='who')return F.WHO[o.who||'You']||o.who;if(k==='p')return F.NAMED[f.pattern];if(k==='what')return F.WHAT[f.what]||f.what;
   const[name,fem]=F.PIECE[f[arg]];
   return k==='le'?(fem?'la ':'le ')+name:k==='un'?(fem?'une ':'un ')+name:k==='pron'?(fem?'la':'le'):k==='il'?(fem?'elle':'il'):fem?'e':''};
  const fill=t=>t.replace(/\{(\w+)(?: (\w+))?\}/g,(_,k,arg)=>word(k,arg));
  const out=fill(L[(o.v||0)%L.length]);
  return out.charAt(0).toUpperCase()+out.slice(1)+fill(end);
 }
 return{why,extend,text,material,playOut,captures,quiet,see,motif,find,names,matePattern,sacrifice,NAMED};
})();
/* the verdict on a move by its grade (0 best .. 5 blunder). Up to "good", alt (the engine's move, when it differs) is part of
   the sentence; from an inaccuracy on the verdict stands alone and Explain.better says what to play, after the reason. */
Explain.verdict=(c,v,alt)=>{
 const L=I18N.fr?EXPLAIN_FR.VERDICT:[['Best move.','Spot on.','That is the one to play.','Exactly right.','Nicely found.'],
  {alt:['Excellent, {alt} was only a touch better.','Very good. {alt} was a shade stronger.','A strong move, close to {alt}.'],plain:['Excellent.','Very good.','A strong move.']},
  {alt:['A decent move, though {alt} was stronger.','That is fine, but {alt} was a bit better.','Reasonable. {alt} had more to offer.'],plain:['A decent move.','That is fine.','Reasonable.']},
  ['A bit inaccurate.','Not quite right.','That is slightly off.','A small slip.'],
  ['That is a mistake.','That is a real mistake.','Mistake there.','That one hurts.'],
  ['That is a blunder.','Blunder!','Oh no, a blunder.','That is a serious blunder.']];
 let l=L[Math.min(c,5)];if(!Array.isArray(l))l=l[alt?'alt':'plain'];
 return l[(v||0)%l.length].replace('{alt}',alt||'');
};
Explain.better=(c,v,alt)=>{
 const B=I18N.fr?EXPLAIN_FR.BETTER:{bad:['{alt} was the move.','{alt} was much better.','{alt} was the way to go.','{alt} was called for.'],mild:['{alt} was better.','{alt} was more precise.','{alt} kept more.']};
 const L=c>=4?B.bad:B.mild;
 return L[(v||0)%L.length].replace('{alt}',alt);
};
