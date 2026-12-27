/* Why a move was bad, in plain words, for Game review: "This hangs the knight on e5", "Missed a fork: Nc7+ hits the king and
   rook". No language model: the engine's lines are played out with the app's own rules (so bounces and the cylinder work),
   the material is counted once the captures are over, and the sentence is filled in from what happened on the board.
   It prefers saying nothing to being wrong: a claim needs the engine's score to agree, the line to show the loss, and the
   better move not to suffer the same. Plans and positional ideas are not explained.
   Loaded after app.js (legal, apply, check, gen, adv, san); review.js shows the result. */
const Explain=(()=>{
 const VAL={p:1,n:3,b:3,r:5,q:9,k:0},NM={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'};
 const val=p=>VAL[p.toLowerCase()],nm=p=>NM[p.toLowerCase()],white=p=>p<'a';
 const at=(P,x,y)=>P.b[y*8+x],xy=(x,y)=>sq(x,y);
 const same=(a,b)=>!!a&&!!b&&a.fx===b.fx&&a.fy===b.fy&&a.tx===b.tx&&a.ty===b.ty&&(a.pr||'q')===(b.pr||'q');
 const taken=(P,m)=>m.k==='e'?(P.t==='w'?'p':'P'):at(P,m.tx,m.ty)||null;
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
   if(!ak&&(bk||val(b.p)>val(a.p))&&caught(a.x,a.y))return{kind:'pin',a:nm(a.p),b:nm(b.p)};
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
  if(ownMate1)missedMate={side:'miss',kind:'mate',n:1,moves:sans_([{P,m:ownMate1,Q:apply(P,ownMate1)}])};
  else if(I.mateBefore&&!I.mating&&best&&!isBest)missedMate={side:'miss',kind:'mate',n:I.mateBefore,moves:sans_([{P,m:best,Q:apply(P,best)}])};
  if(!reply.length)return missedMate?[missedMate,...out]:out;
  let allowMate=null;
  if(!I.lost){
   const r1=reply.find(x=>mated(apply(Q,x)));
   if(r1)allowMate={side:'allow',kind:'mate',n:1,moves:sans_([{P:Q,m:r1,Q:apply(Q,r1)}])};
   else if(I.mateAfter){const r=I.replyLine&&I.replyLine[0]&&find(Q,I.replyLine[0],reply);
    allowMate={side:'allow',kind:'mate',n:I.mateAfter,moves:r?sans_([{P:Q,m:r,Q:apply(Q,r)}]):[]}}
  }
  if(allowMate)out.push(allowMate);
  if(missedMate)out.push(missedMate);
  if(out.length||I.drop==null||I.drop<150||I.lost)return out.slice(0,2);
  /* material: what the line after the move costs, against what the best line costs */
  const now=material(P,w);
  if(!I.replyLine||!I.replyLine.length)return out;
  const played=playOut(P,[m,...I.replyLine],!w,w),bestOut=best&&I.bestLine&&I.bestLine.length?playOut(P,I.bestLine,w,w):null;
  if(!bestOut||Math.abs(played.net)>=50||Math.abs(bestOut.net)>=50)return out;
  const lost=now-played.net,could=bestOut.net-now;
  if(lost>=2&&lost+could>=2){const f=allowed(P,m,Q,played);if(f)out.push(f)}
  /* not "missed" when the move took the same piece another way: what it lost by that is said above */
  if(!isBest&&could>=2&&could+lost>=2&&!(taken(P,m)&&best.tx===m.tx&&best.ty===m.ty)){const f=missed(P,best,bestOut,I.prev);
   /* the same piece twice ("leaves it hanging" and "missed saving it") would say one thing two ways */
   if(f&&!(out.length&&f.kind==='material'&&could<lost))out.push(f)}
  return out.slice(0,2);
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
  return{side:'allow',kind:'material',moves:sans_(cut)};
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
  return{side:'miss',kind:'material',moves:sans_(cut)};
 }

 /* the sentence for a finding. S turns a move's notation into the words shown (or spoken); list joins several moves. */
 function text(f,S,list,spoken){
  S=S||(x=>x);list=list||' ';
  const mv=f.moves&&f.moves.length?f.moves.map(S).join(list):'',allow=f.side==='allow',itTakes=spoken?'.':' takes it.';
  switch(f.kind){
   case'mate':
    if(f.n===1)return(allow?'This allows checkmate':'Missed checkmate')+': '+mv+'.';
    return(allow?'This allows mate in '+f.n:'Missed mate in '+f.n)+(mv?', starting with '+mv:'')+'.';
   case'stalemate':return'This is stalemate: the game is drawn.';
   case'hang':return'This hangs the '+f.a+' on '+f.on+': '+mv+itTakes;
   case'leave':return'This leaves the '+f.a+' on '+f.on+' hanging: '+mv+itTakes;
   case'cheap':return'This gives up the '+f.a+' on '+f.on+' for a '+f.b+': '+mv+'.';
   case'free':return'Missed a free '+f.a+': '+mv+'.';
   case'recapture':return'Missed the recapture on '+f.on+': '+mv+'.';
   case'winning':return'Missed a winning capture: '+mv+' takes the '+f.a+'.';
   case'fork':return(allow?'This allows a fork: ':'Missed a fork: ')+mv+' hits the '+f.a+' and the '+f.b+'.';
   case'pin':return(allow?'This allows a pin: ':'Missed a pin: ')+mv+' pins the '+f.a+' to the '+f.b+'.';
   case'skewer':return(allow?'This allows a skewer: ':'Missed a skewer: ')+mv+' wins the '+f.b+' behind the '+f.a+'.';
   case'discovered':return(allow?'This allows a discovered attack: ':'Missed a discovered attack: ')+mv+' uncovers an attack on the '+f.a+'.';
   case'discheck':return(allow?'This allows a discovered check: ':'Missed a discovered check: ')+mv+'.';
   case'promo':return(allow?'This lets a pawn promote: ':'Missed a promotion: ')+mv+'.';
   case'material':return(allow?'This loses material: ':'Missed a tactic that wins material: ')+mv+'.';
  }
  return'';
 }
 return{why,extend,text,material,playOut,captures,quiet,see,motif,find};
})();
