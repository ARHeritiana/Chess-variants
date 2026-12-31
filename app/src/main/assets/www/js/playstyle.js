/* How somebody plays, read from their own games: tendencies, strengths and weaknesses. No types: each figure is
   measured, set beside what the opponents did in the same games, and called a strength or a weakness only when the gap
   is unlikely to be chance. Pure: game records (gamedb.js, with analyser.js summaries) in, figures out; playview.js
   shows them. Games against the computer are left out: its play is no yardstick. */
const PlayStyle=(()=>{
 const PH=typeof Phases!=='undefined'?Phases:require('./phases.js');
 /* the computer opponents, as this app names them */
 const BOT=/^(computer|built-in engine.*|stockfish.*|maia \d+|(tojo|rivo|fara|soa|hery|naina|koto|zo|lalao|mamy|toky|ravo|kanto) \d{3,4})$/i;
 const human=g=>!BOT.test(String((g.you==='w'?g.b:g.w)||'').trim());
 const usable=g=>g.you&&g.res!=='*'&&g.n>1&&!!g.uci;/* the games the Figures view counts (gamestats.js) */

 /* ───── one pass through a game's moves (no rules are checked: the moves were checked when the game came in) ───── */
 const sq=s=>(8-s[1])*8+s.charCodeAt(0)-97;
 const VAL={p:1,n:3,b:3,r:5,q:9,k:0};
 function startBoard(fen){
  const b=new Array(64).fill('');let i=0;
  for(const c of (fen||'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR').split(' ')[0]){
   if(c==='/')continue;if(c>='1'&&c<='8')i+=+c;else b[i++]=c;
  }
  return b;
 }
 const white=p=>p<'a';
 /* is square t attacked by the side that is white (or not)? */
 function attacked(b,t,byWhite){
  const x=t%8,y=t>>3,at=(dx,dy)=>{const X=x+dx,Y=y+dy;return X>=0&&X<8&&Y>=0&&Y<8?b[Y*8+X]:null};
  const is=(p,k)=>!!p&&white(p)===byWhite&&k.includes(p.toLowerCase());
  const py=byWhite?1:-1;
  if(is(at(-1,py),'p')||is(at(1,py),'p'))return true;
  for(const[dx,dy]of[[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]])if(is(at(dx,dy),'n'))return true;
  for(const[dx,dy,k]of[[1,0,'rq'],[-1,0,'rq'],[0,1,'rq'],[0,-1,'rq'],[1,1,'bq'],[1,-1,'bq'],[-1,1,'bq'],[-1,-1,'bq']]){
   for(let n=1;n<8;n++){const p=at(dx*n,dy*n);if(p===null)break;if(!p)continue;if(is(p,k)||n===1&&is(p,'k'))return true;break}
  }
  return false;
 }
 const cache=new Map();
 /* -> {side: [White, Black], ply, endAt, endKind, opposite}. Positions are numbered by half-moves. */
 function walk(g){
  const hit=cache.get(g.uci+'|'+(g.fen0||''));if(hit)return hit;
  const b=startBoard(g.fen0),uci=g.uci.split(' ');
  let turn=g.fen0&&g.fen0.split(' ')[1]==='b'?1:0;
  const first=turn;
  const side=[0,1].map(()=>({moves:0,castle:'none',castleMove:0,castlePly:0,earlyQueen:0,queenPly:0,captures:0,checks:0,storm:0,stormPly:0,
   pieceMoves:0,forward:0,pawnEarly:0,early:0,developed:null,pair:null,queenTrade:0,tradePly:0,plies:[]}));
  let endAt=null,endKind='';
  const minorsOut=w=>{let out=4;const home=w?[57,58,61,62]:[1,2,5,6];const want=w?['N','B','B','N']:['n','b','b','n'];home.forEach((s,i)=>{if(b[s]===want[i])out--});return out};
  const pair=w=>{let n=0;for(const p of b)if(p===(w?'B':'b'))n++;return n>=2?1:0};
  let queenTaken=false;
  for(let j=0;j<uci.length;j++){
   const u=uci[j],f=sq(u),t=sq(u.slice(2,4)),p=b[f];if(!p)break;
   const me=turn,S=side[me],k=p.toLowerCase(),w=me===0,move=((j+first)>>1)+1;
   let cap=b[t];
   S.moves++;S.plies.push(j);
   if(k==='p'&&(f%8)!==(t%8)&&!cap){const s=(f>>3)*8+t%8;cap=b[s];b[s]=''}/* en passant */
   b[t]=u[4]?(w?u[4].toUpperCase():u[4]):p;b[f]='';
   if(k==='k'&&Math.abs(t%8-f%8)===2){
    const short=t%8>f%8,r=(f>>3)*8+(short?7:0),to=(f>>3)*8+(short?5:3);b[to]=b[r];b[r]='';
    S.castle=short?'short':'long';S.castleMove=move;S.castlePly=j+1;
   }
   if(cap){S.captures++;
    if(cap.toLowerCase()==='q'&&k==='q'&&!queenTaken){queenTaken=true;S.queenTrade=1;S.tradePly=j+1}
   }
   if(k==='q'&&move<=7&&!S.earlyQueen){S.earlyQueen=1;S.queenPly=j+1}
   const king=b.indexOf(w?'k':'K');
   if(king>=0&&attacked(b,king,w))S.checks++;
   const rank=w?8-(t>>3):(t>>3)+1;/* from the mover's side, 1..8 */
   if(k==='p'){
    if(move<=15)S.pawnEarly++;
    if(rank>=5&&king>=0&&Math.abs(king%8-t%8)<=1){S.storm++;S.stormPly=S.stormPly||j+1}
   }else if(k!=='k'){S.pieceMoves++;if(rank>=5)S.forward++}
   if(move<=15)S.early++;
   if(move===10&&S.developed===null)S.developed=minorsOut(w);
   if(move===20&&S.pair===null)S.pair=pair(w);
   turn=1-turn;
   if(endAt===null&&PH.majorsAndMinors(b)<=6){
    endAt=j+1;
    let q=0,r=0,m=0;for(const x of b){const c=x.toLowerCase();if(c==='q')q++;else if(c==='r')r++;else if(c==='n'||c==='b')m++}
    endKind=q?'queen':r&&m?'rookminor':r?'rook':m?'minor':'pawn';
   }
  }
  const castles=side.map(s=>s.castle);
  const R={side,ply:uci.length,endAt,endKind,opposite:castles.includes('short')&&castles.includes('long')};
  if(cache.size>20000)cache.clear();
  cache.set(g.uci+'|'+(g.fen0||''),R);
  return R;
 }

 /* ───── the measures ─────
    key: [group, unit, better (+1 higher is better, -1 lower, 0 neither), least gap that matters: a smaller one reads "about
    the same" (5 points for a share of games; about a tenth of the usual figure for a count)]
    groups: 'acc' and 'slip' need an analysis; 'tactic' too; 'style' needs only the moves; 'clock' needs clock times */
 const MEASURES={
  acc0:['acc','%',1,2],acc1:['acc','%',1,2],acc2:['acc','%',1,2],
  blunders:['slip','n',-1,.1],hung:['slip','n',-1,.08],tactic:['slip','n',-1,.08],miss:['slip','n',-1,.08],pawn:['slip','n',-1,.05],
  missmate:['slip','n',-1,.03],mated:['slip','n',-1,.03],back:['slip','%',-1,5],convert:['result','%',1,5],hold:['result','%',1,5],
  quick:['clock','%',-1,5],low:['clock','%',-1,5],seconds:['clock','s',0,.5],
  castled:['style','%',0,5],long:['style','%',0,5],castleMove:['style','move',0,.5],earlyQueen:['style','%',0,5],queenTrade:['style','%',0,5],
  captures:['style','n',0,.2],checks:['style','n',0,.05],storm:['style','n',0,.1],forward:['style','%',0,3],developed:['style','n',0,.15],pair:['style','%',0,5]
 };
 const MOTIFS=['fork','pin','skewer','discovered','discheck','trap','promo','material'];
 const measure=key=>MEASURES[key]||(/^(allow|miss):/.test(key)?['tactic','n',-1,.03]:null);

 const ENOUGH=15,ENOUGH_SHARE=12,CLEAR=2.6,LIKELY=2;
 const mean=L=>L.length?L.reduce((a,b)=>a+b,0)/L.length:null;
 function variance(L,m){let v=0;for(const x of L)v+=(x-m)*(x-m);return L.length>1?v/(L.length-1):0}
 /* the gap's size in standard errors; a gap with no spread at all is as sure as can be */
 const tOf=(d,se)=>d===0?0:se?d/se:d>0?99:-99;
 const paired=(a,b)=>{const d=a.map((x,i)=>x-b[i]),m=mean(d);return tOf(m,Math.sqrt(variance(d,m)/d.length))};
 /* two shares, x of n and y of m */
 function shares(x,n,y,m){const p=(x+y)/(n+m),se=Math.sqrt(p*(1-p)*(1/n+1/m));return tOf(x/n-y/m,se)}
 const welch=(a,b)=>{const x=mean(a),y=mean(b);return tOf(x-y,Math.sqrt(variance(a,x)/a.length+variance(b,y)/b.length))};
 /* 'few' games to tell; the 'same' (a gap too small to matter); a 'clear' or 'likely' gap; or 'unsure': a gap that would
    matter but could still be chance, which is not the same thing as no gap. Of two rates (a, b) a gap under the least is
    small only if it is also small beside them (8% against 4% is twice as often) or tiny, a fifth of the least (1.4%
    against 1% reads the same on screen). */
 const verdict=(enough,d,t,least,a,b)=>!enough?'few':
  d===0||Math.abs(d)<least&&(a===undefined||Math.abs(d)<least/5||Math.abs(d)<.25*Math.max(Math.abs(a),Math.abs(b)))?'same':
  Math.abs(t)>=CLEAR?'clear':Math.abs(t)>=LIKELY?'likely':'unsure';

 /* half a second a move matters in blitz, not in a game where moves take half a minute */
 const floor=(key,least,a,b)=>key==='seconds'?Math.max(least,.05*Math.max(a||0,b||0)):least;

 const points=g=>g.res==='1/2-1/2'?.5:(g.res==='1-0')===(g.you==='w')?1:0;
 /* the score the two ratings foretell (Elo's formula), or null without both */
 function expected(g){const me=g.you==='w'?g.we:g.be,them=g.you==='w'?g.be:g.we;return me&&them?1/(1+Math.pow(10,(them-me)/400)):null}

 /* seconds used and left for each half-move, from the clock times kept with imported games */
 function clocks(g){
  const tc=/^(\d+)(?:\+(\d+))?$/.exec(g.tc||'');if(!tc||!g.clk)return null;
  const base=+tc[1],inc=+tc[2]||0;if(base<60)return null;
  return{base,used:g.clk.map((left,j)=>{const before=j>1?g.clk[j-2]:base,u=before-left+inc;return left!=null&&before!=null&&u>=0?u:null}),
   before:g.clk.map((l,j)=>j>1?g.clk[j-2]:base)};
 }

 /* -> {games, analysed, computer (left out), m: {key: {a: per game figures of the player, b: of the opponents (same games)
    or [x, n] for a share, ex: [{id, ply}]}}, openings, endings, colours, strength, length, reachEnd, opposite, score} */
 function collect(list){
  const mine=list.filter(usable),games=mine.filter(human).sort((a,b)=>a.date-b.date);
  const out={games:games.length,analysed:0,computer:mine.length-games.length,m:{},openings:{},endings:{},colours:{},strength:{},length:[],endShare:[],opposite:[],points:[],residual:[]};
  const of=k=>out.m[k]||(out.m[k]={a:[],b:[],x:0,n:0,y:0,o:0,ex:[]});
  const two=(k,a,b)=>{const M=of(k);M.a.push(a);M.b.push(b)};
  const share=(k,x,n,y,o)=>{const M=of(k);M.x+=x;M.n+=n;M.y+=y;M.o+=o;if(n)M.a.push(x/n)};
  const eg=(k,id,ply)=>{const M=of(k);M.ex.push({id,ply});if(M.ex.length>6)M.ex.shift()};
  const group=(T,name,g,acc)=>{const t=T[name]||(T[name]={n:0,w:0,d:0,l:0,r:[],acc:[],opp:[],ex:[]}),p=points(g),e=expected(g);
   t.n++;t[p===1?'w':p===0?'l':'d']++;if(e!=null)t.r.push(p-e);if(acc){t.acc.push(acc[0]);t.opp.push(acc[1])}t.ex.push({id:g.id,ply:0});if(t.ex.length>6)t.ex.shift()};
  for(const g of games){
   const i=g.you==='w'?0:1,W=walk(g),Y=W.side[i],O=W.side[1-i],p=points(g),e=expected(g),s=g.st;
   out.points.push(p);if(e!=null)out.residual.push(p-e);
   out.length.push(Math.ceil(W.ply/2));out.endShare.push(W.endAt!=null?1:0);out.opposite.push(W.opposite?1:0);
   /* the moves themselves */
   two('castled',+(Y.castle!=='none'),+(O.castle!=='none'));two('long',+(Y.castle==='long'),+(O.castle==='long'));
   if(Y.castle==='long')eg('long',g.id,Y.castlePly);
   if(Y.castle!=='none'&&O.castle!=='none')two('castleMove',Y.castleMove,O.castleMove);
   two('earlyQueen',Y.earlyQueen,O.earlyQueen);if(Y.earlyQueen)eg('earlyQueen',g.id,Y.queenPly);
   if(Y.queenTrade||O.queenTrade){two('queenTrade',Y.queenTrade,O.queenTrade);if(Y.queenTrade)eg('queenTrade',g.id,Y.tradePly)}
   if(Y.moves&&O.moves){
    two('captures',10*Y.captures/Y.moves,10*O.captures/O.moves);two('checks',10*Y.checks/Y.moves,10*O.checks/O.moves);
    two('storm',Y.storm,O.storm);if(Y.storm>=2)eg('storm',g.id,Y.stormPly);
   }
   if(Y.pieceMoves&&O.pieceMoves)two('forward',100*Y.forward/Y.pieceMoves,100*O.forward/O.pieceMoves);
   if(Y.developed!==null&&O.developed!==null)two('developed',Y.developed,O.developed);
   if(Y.pair!==null&&O.pair!==null)two('pair',Y.pair,O.pair);
   const C=clocks(g),first=g.fen0&&g.fen0.split(' ')[1]==='b'?1:0;
   if(C){
    const secs=S=>mean(S.plies.map(j=>C.used[j]).filter(v=>v!=null));
    const a=secs(Y),b=secs(O);if(a!=null&&b!=null)two('seconds',a,b);
    const low=S=>+S.plies.some(j=>g.clk[j]!=null&&g.clk[j]<C.base*.1);
    two('low',low(Y),low(O));
    const at=Y.plies.find(j=>g.clk[j]!=null&&g.clk[j]<C.base*.1);if(at!=null)eg('low',g.id,at+1);
   }
   /* openings, colour, opponents' strength: results set beside what the ratings foretell */
   const acc0=s&&s.ph[i][0][0]>=4&&s.ph[1-i][0][0]>=4?[s.ph[i][0][1],s.ph[1-i][0][1]]:null;
   const fam=String(g.op||'').split(':')[0];if(fam)group(out.openings,g.you+' '+fam,g,acc0);
   group(out.colours,g.you,g);
   const me=i?g.be:g.we,them=i?g.we:g.be;
   if(me&&them){const d=them-me;group(out.strength,d<=-100?'weaker':d<100?'level':'stronger',g)}
   if(W.endKind)group(out.endings,W.endKind,g,s&&s.ph[i][2][0]>=4&&s.ph[1-i][2][0]>=4?[s.ph[i][2][1],s.ph[1-i][2][1]]:null);
   if(!s)continue;
   /* the analysis */
   out.analysed++;
   const ev=[s.ev[i],s.ev[1-i]];
   for(let ph=0;ph<3;ph++){
    const a=s.ph[i][ph],b=s.ph[1-i][ph];
    if(a&&b&&a[0]>=4&&b[0]>=4&&a[1]!=null&&b[1]!=null){
     two('acc'+ph,a[1],b[1]);
     const worst=ev[0].find(x=>x[3]===ph&&x[2]>=4);
     if(worst&&a[1]<b[1])eg('acc'+ph,g.id,worst[0]+1);
    }
   }
   const blun=sd=>s.ph[sd].reduce((n,x)=>n+x[4],0);
   two('blunders',blun(i),blun(1-i));
   const bl=ev[0].find(x=>x[2]===5);if(bl)eg('blunders',g.id,bl[0]+1);
   for(const[k,keys]of[['hung',['hung']],['tactic',['tactic']],['miss',['misspiece','misstactic']],['pawn',['pawn']],['missmate',['missmate']],['mated',['mated']]]){
    two(k,...ev.map(L=>L.filter(x=>keys.includes(x[1])).length));
    const x=ev[0].find(x=>keys.includes(x[1]));if(x)eg(k,g.id,x[0]+1);
   }
   /* tactics by their kind */
   if(s.mot)for(const m of MOTIFS)for(const sd of['allow','miss']){
    const key=sd+':'+m,a=s.mot[i][key]||0,b=s.mot[1-i][key]||0;
    two(key,a,b);
    if(a){const x=ev[0].find(x=>x[4]&&x[4].includes(key));if(x)eg(key,g.id,x[0]+1)}
   }
   /* after the other side's mistake: handed back? */
   const bad=ev.map(L=>new Set(L.filter(x=>x[2]>=4).map(x=>x[0])));
   const back=[0,1].map(me=>{let x=0,n=0,at=null;for(const j of bad[1-me])if(j+1<g.n){n++;if(bad[me].has(j+1)){x++;at=j+2}}return[x,n,at]});
   share('back',back[0][0],back[0][1],back[1][0],back[1][1]);if(back[0][2]!=null)eg('back',g.id,back[0][2]);
   /* winning positions: the opponents' are the games the player was clearly lost in */
   if(s.hi!=null){
    const best=i?100-s.lo:s.hi,worst=i?100-s.hi:s.lo;
    if(best>=85){share('convert',p===1?1:0,1,0,0);if(p<1)eg('convert',g.id,0)}
    if(worst<=15){share('convert',0,0,p===0?1:0,1);share('hold',p>0?1:0,1,0,0);if(p>0)eg('hold',g.id,0)}
    if(best>=85){share('hold',0,0,p<1?1:0,1)}
   }
   /* quick slips: mistakes made in 5 seconds or less with more than a fifth of the time left */
   if(C){
    const q=ev.map(L=>{let x=0,n=0,at=null;for(const m of L)if(m[2]>=4){const j=m[0];if(C.used[j]==null||!(C.before[j]>C.base*.2))continue;n++;if(C.used[j]<=5){x++;at=j+1}}return[x,n,at]});
    share('quick',q[0][0],q[0][1],q[1][0],q[1][1]);if(q[0][2]!=null)eg('quick',g.id,q[0][2]);
   }
  }
  return out;
 }

 /* one measure, the player beside the opponents */
 function judge(key,M){
  const def=measure(key);if(!def)return null;
  const[grp,unit,better,least]=def;
  const isShare=key==='back'||key==='convert'||key==='hold'||key==='quick';
  let a,b,n,t,enough;
  if(isShare){
   if(!M.n||!M.o)return{key,group:grp,unit,better,n:M.n,a:M.n?100*M.x/M.n:null,b:M.o?100*M.y/M.o:null,d:0,v:'few',ex:M.ex.slice().reverse()};
   a=100*M.x/M.n;b=100*M.y/M.o;n=M.n;t=shares(M.x,M.n,M.y,M.o);enough=M.n>=ENOUGH_SHARE&&M.o>=ENOUGH_SHARE;
  }else{
   n=M.a.length;if(!n)return null;
   a=mean(M.a);b=mean(M.b);t=paired(M.a,M.b);enough=n>=ENOUGH;
   if(unit==='%'&&grp!=='acc'){a*=100;b*=100;if(key==='forward'){a/=100;b/=100}}
  }
  const d=a-b;
  return{key,group:grp,unit,better,n,a,b,d,t,v:verdict(enough,d,t,floor(key,least,a,b),a,b),ex:M.ex.slice().reverse()};
 }

 /* a set of results beside the ratings' forecast: {n, w, d, l, gap (points of score above the forecast, or null), v} */
 function results(t){
  const r=t.r,m=mean(r),gap=m==null?null:100*m,se=r.length>1?Math.sqrt(variance(r,m)/r.length):0;
  const acc=t.acc.length?mean(t.acc):null,opp=t.opp.length?mean(t.opp):null;
  return{n:t.n,w:t.w,d:t.d,l:t.l,score:100*(t.w+t.d/2)/t.n,gap,expected:m==null?null:100*(t.w+t.d/2)/t.n-gap,
   v:m==null?'none':verdict(r.length>=ENOUGH,gap,tOf(m,se),5),rated:r.length,acc,opp,accN:t.acc.length,ex:t.ex.slice().reverse()};
 }

 /* -> {games, analysed, computer, strong: [measures], weak: [], even: [], unsure: [], style: [], few: [keys], openings: [], ...} */
 function compute(list){
  const C=collect(list);
  const all=Object.keys(C.m).map(k=>judge(k,C.m[k])).filter(Boolean);
  /* a tactic nobody met is not worth a row */
  const real=all.filter(x=>x.group!=='tactic'||C.m[x.key].a.reduce((a,b)=>a+b,0)>=4);
  const said=x=>x.v==='clear'||x.v==='likely';
  const weight=x=>(x.v==='clear'?1000:0)+Math.abs(x.t||0);
  const sorted=L=>L.sort((a,b)=>weight(b)-weight(a));
  const groups=o=>Object.entries(o).map(([name,t])=>({name,...results(t)})).sort((a,b)=>b.n-a.n);
  return{games:C.games,analysed:C.analysed,computer:C.computer,
   strong:sorted(real.filter(x=>x.better&&said(x)&&Math.sign(x.d)===x.better)),
   weak:sorted(real.filter(x=>x.better&&said(x)&&Math.sign(x.d)===-x.better)),
   even:real.filter(x=>x.better&&x.v==='same'),
   unsure:sorted(real.filter(x=>x.better&&x.v==='unsure')),
   few:real.filter(x=>x.better&&x.v==='few'&&x.group!=='tactic').map(x=>x.key),
   style:all.filter(x=>x.group==='style'||x.key==='seconds'),
   length:mean(C.length),endShare:C.endShare.length?100*mean(C.endShare):null,opposite:C.opposite.length?100*mean(C.opposite):null,
   score:C.points.length?100*mean(C.points):null,
   openings:groups(C.openings),endings:groups(C.endings),colours:groups(C.colours),strength:groups(C.strength)};
 }

 /* ───── two periods side by side ───── */
 /* -> {a: {games, analysed}, b: {...}, small: ['a'|'b'...], rows: [{key, group, unit, better, a, b, d, v, na, nb}]} */
 function compare(listA,listB){
  const A=collect(listA),B=collect(listB),rows=[];
  const add=(key,group,unit,better,least,x,y)=>{
   if(!x.length&&!y.length)return;
   const k=unit==='%'&&group!=='acc'&&key!=='forward'?100:1,a=x.length?mean(x)*k:null,b=y.length?mean(y)*k:null,d=a!=null&&b!=null?a-b:null;
   rows.push({key,group,unit,better,a,b,d,na:x.length,nb:y.length,v:d==null?'few':verdict(x.length>=ENOUGH&&y.length>=ENOUGH,d,welch(x,y),floor(key,least,a,b),...(key==='score'||key==='above'?[]:[a,b]))});
  };
  add('score','result','%',1,5,A.points,B.points);
  add('above','result','n',1,5,A.residual.map(v=>100*v),B.residual.map(v=>100*v));
  const tactics=MOTIFS.flatMap(m=>['allow:'+m,'miss:'+m]).filter(k=>[A,B].some(C=>C.m[k]&&C.m[k].a.some(v=>v)));
  for(const key of[...Object.keys(MEASURES),...tactics]){
   const[group,unit,better,least]=measure(key),M=A.m[key],N=B.m[key];
   if(key==='back'||key==='convert'||key==='hold'||key==='quick'){
    const m=M||{x:0,n:0},n=N||{x:0,n:0};if(!m.n&&!n.n)continue;
    const a=m.n?100*m.x/m.n:null,b=n.n?100*n.x/n.n:null,d=a!=null&&b!=null?a-b:null;
    rows.push({key,group,unit,better,a,b,d,na:m.n,nb:n.n,v:d==null?'few':verdict(m.n>=ENOUGH_SHARE&&n.n>=ENOUGH_SHARE,d,shares(m.x,m.n,n.x,n.n),least,a,b)});
   }else add(key,group,unit,better,least,M?M.a:[],N?N.a:[]);
  }
  const head=C=>({games:C.games,analysed:C.analysed,computer:C.computer});
  const small=[['a',A],['b',B]].filter(([,C])=>C.games<ENOUGH).map(([k])=>k);
  return{a:head(A),b:head(B),small,rows};
 }

 return{compute,compare,walk,measure,human,expected,ENOUGH,MOTIFS};
})();
if(typeof module!=='undefined')module.exports=PlayStyle;
