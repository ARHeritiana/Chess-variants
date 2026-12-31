/* Analysis of My games: the games asked for, and only those, are analysed by a second Stockfish of its own while the app is
   open. Each request (a player, chosen games) can be stopped by itself; what is finished stays. It waits while the app is
   put away, while the computer opponent is thinking, while a review is being worked out and when the battery is low.
   Requests are not kept when the app closes. Games that Lichess had already analysed need no engine and are taken as they
   come. Each finished game gets the summary the stats are made of. Loaded after gamedb.js, review.js and phases.js. */
const AN=(()=>{
 const SET_KEY='cos_an',VER=5;/* 2: accuracy is Lichess's game formula, not a plain average; 3: centipawn loss, tactics by type, pieces; 4: Lichess's 10-pawn cap in accuracy; 5: the tactic of each slip, for its examples */
 const QUALITY={quick:{depth:10,movetime:150},better:{depth:14,movetime:500}};
 let eng=null,running=false,current=null,why='',speed=0,dead=false;
 const cache=new Map(),subs=[];
 /* the requests, the latest first: {key, info, ids: Set of game ids} */
 let jobs=[];
 function settings(){let s={};try{s=JSON.parse(localStorage.getItem(SET_KEY)||'{}')}catch(e){}return{q:s.q==='better'?'better':'quick',charging:!!s.charging}}
 function set(o){try{localStorage.setItem(SET_KEY,JSON.stringify({...settings(),...o}))}catch(e){}dead=false;tell();kick()}
 const tell=()=>{for(const f of subs)try{f()}catch(e){console.error(e)}};
 const flat=f=>{const m=mode;mode='flat';try{return f()}finally{mode=m}};

 /* ───── may it run now? '' or the reason it waits ───── */
 let bat=null,batAt=0;
 function battery(){
  if(Date.now()-batAt>15000){batAt=Date.now();try{bat=NA&&NA.battery?JSON.parse(NA.battery()):null}catch(e){bat=null}}
  return bat;
 }
 function blocked(){
  const s=settings();
  if(document.visibilityState==='hidden')return'away';
  if(typeof busy!=='undefined'&&busy||typeof net!=='undefined'&&net||typeof RV!=='undefined'&&RV.on&&(!RV.data||RV.late===RV.tok))return'playing';
  const b=battery();
  if(b&&!b.charging&&s.charging)return'charger';
  if(b&&!b.charging&&b.level>=0&&b.level<20)return'battery';
  return'';
 }
 /* a game waits until it has a summary; one that failed twice is left alone */
 const wants=g=>(g.fail||0)<2&&g.n>0&&(!g.st||g.st.v!==VER);
 const byId=()=>new Map(GDB.all().map(g=>[g.id,g]));
 const queued=id=>jobs.some(j=>j.ids.has(id));
 function queue(){
  const G=byId(),out=[],seen=new Set();
  for(const j of jobs)for(const g of[...j.ids].map(id=>G.get(id)).filter(g=>g&&wants(g)).sort((a,b)=>b.date-a.date))if(!seen.has(g.id)){seen.add(g.id);out.push(g)}
  return out;
 }
 /* what to do next: a game Lichess analysed costs nothing; after those, only what was asked for */
 const next=()=>GDB.all().find(g=>g.lev&&wants(g))||queue().find(g=>!dead||g.lev);
 /* the games of those given that would need the engine -> a rough number of seconds */
 function estimate(games){
  const each=speed||(settings().q==='quick'?200:600);
  return Math.round(each*games.reduce((n,g)=>n+(wants(g)&&!g.lev?g.n+1:0),0)/1000);
 }
 /* asks for these games; info is kept with the request for the screen */
 function request(key,info,ids){
  const G=byId(),old=jobs.find(j=>j.key===key),set=new Set(old?old.ids:[]);
  for(const id of ids){const g=G.get(id);if(g&&wants(g))set.add(id)}
  if(!set.size)return;
  jobs=jobs.filter(j=>j!==old);jobs.unshift({key,info,ids:set});dead=false;why='';tell();kick();
 }
 function stop(key){jobs=jobs.filter(j=>j.key!==key);if(!jobs.length)why='';tell()}
 /* the requests with work left: {key, info, total, done, left, secs, why, active} */
 function list(){
  const G=byId();
  jobs=jobs.filter(j=>[...j.ids].some(id=>{const g=G.get(id);return g&&wants(g)}));
  return jobs.map((j,i)=>{
   const games=[...j.ids].map(id=>G.get(id)).filter(g=>g&&(g.fail||0)<2),left=games.filter(wants);
   return{key:j.key,info:j.info,total:games.length,done:games.length-left.length,left:left.length,active:i===0,why:i===0?why:'',secs:speed?estimate(left):0};
  });
 }
 /* of: some of the games, or nothing for all of them: how many have their summary */
 function progress(of){
  const all=of||GDB.all(),left=all.filter(wants).length,total=all.filter(g=>(g.fail||0)<2&&g.n>0).length;
  return{total,done:total-left,left,running:!!current,why:jobs.length?why:''};
 }

 /* ───── positions and evaluations ───── */
 /* a record -> {P: positions, MV: moves} */
 function positions(g){
  return flat(()=>{const P=[parseFEN(g.fen0||START).s],MV=[];for(const u of g.uci.split(' ')){const m=GDB.fromUci(P[P.length-1],u);MV.push(m);P.push(apply(P[P.length-1],m))}return{P,MV}});
 }
 /* the result of a position nobody can move in, else null */
 const terminal=P=>flat(()=>legal(P).length?null:check(P,P.t==='w')?(P.t==='w'?'0\u20131':'1\u20130'):'\u00bd\u2013\u00bd');
 /* stored form of one position: [centipawns, mate, best move, line, win/draw/loss], White's view
    (the odds are missing from Lichess's analyses and older ones); a finished one is [result] */
 function fromSF(P,r){
  const s=P.t==='w'?1:-1;
  return[r.cp==null?null:r.cp*s,r.mate==null?null:r.mate*s,r.best&&r.best!=='(none)'?r.best:'',(r.pv||[]).slice(0,8).join(' ')];
 }
 /* Lichess's own analysis (one entry per move, the position after it) -> the stored form, or null when it is not complete */
 function fromLichess(g,P){
  const a=g.lev,uci=g.uci.split(' '),n=uci.length;
  if(!Array.isArray(a)||a.length<n-1)return null;
  const out=[];
  for(let i=0;i<=n;i++){
   const t=terminal(P[i]);if(t){out.push([t]);continue}
   const e=i?a[i-1]:{eval:20};if(!e||e.eval==null&&e.mate==null)return null;
   const x=a[i]||{},best=x.best||uci[i]||'';
   let pv=uci.slice(i,i+6);
   if(x.best){pv=[x.best];if(x.variation){const R=GDB.replay(flat(()=>fenOf(P[i])),String(x.variation).split(' ').slice(0,8));if(R)pv=R.uci.split(' ')}}
   out.push([e.eval==null?null:e.eval,e.mate==null?null:e.mate,best,pv.join(' ')]);
  }
  return out;
 }
 const fenOf=P=>SF.toFen(P,P.t==='w'?0:1);
 /* the stored form -> what Game review works with: {ev: White's win %, best, ex} */
 function toReview(pos){
  const d={ev:[],best:[],ex:[]};
  for(const x of pos){
   if(x.length===1){d.ev.push(x[0]==='1\u20130'?100:x[0]==='0\u20131'?0:50);d.best.push(null);d.ex.push({term:x[0]});continue}
   const[cp,mate,best,pv,sw]=x;
   d.ev.push(SF.winPct({cp,mate}));d.best.push(best?SF.fromUci(best):null);d.ex.push({cp,mate,pv:pv?pv.split(' '):[],...(sw&&{sw})});
  }
  return d;
 }
 /* what a review takes from the database for a game of n positions -> {review key: data}, or null. The stored analysis
    stands for a Stockfish review at quality q; a review made another way (Maia, the built-in engine, or again because the
    stored one lacked what a method needs) is kept whole, under its own key, and goes before it. */
 function reviews(an,n,q){
  const out={},labels=x=>({
   ...(Array.isArray(x.tg)&&x.tg.length===n-1&&{tg:x.tg.map(t=>t==='great'||t==='brilliant'?t:null),tgw:x.tgw}),
   ...(Array.isArray(x.t3)&&x.t3.length===n-1&&{t3:x.t3.map(Boolean)})});
  if(Array.isArray(an.pos)&&an.pos.length===n)out['sfq'+q]={...toReview(an.pos),src:'pos',...labels(an)};
  for(const k in an.rv||{}){
   const r=an.rv[k];
   if(/^(sfq|biq|mj)\d+$/.test(k)&&r&&[r.ev,r.best,r.ex].every(a=>Array.isArray(a)&&a.length===n))out[k]={ev:r.ev.slice(),best:r.best,ex:r.ex,...labels(r)};
  }
  return Object.keys(out).length?out:null;
 }
 /* the great and brilliant labels, looked for along with the analysis and with its limits, so that a review has them at
    once. -> {tg, tgw}; null when they could not be had (a review then looks for them); false when it had to stop, 'dropped'
    when nobody wants the game any more */
 async function label(g,P,MV,pos,first,q){
  const d=rvEvs(toReview(pos)),tg=current.tg||(current.tg=[]);
  for(let j=tg.length;j<MV.length;j++){
   if(!queued(g.id))return'dropped';
   if(blocked()){why=blocked();return false}
   try{tg.push(await flat(()=>rvTagOne('sf',P[j],first+j,MV[j],rvE(j,d),rvE(j+1,d),j?MV[j-1]:null,{sf:eng,limits:QUALITY[q]})))}
   catch(e){console.warn('labels of game '+g.id+': '+(e&&e.message||e));return null}
  }
  return{tg,tgw:rvTagKey()};
 }

 /* ───── the summary of a game ───── */
 function summarize(g,P,MV,d){
  return flat(()=>{
   const n=MV.length,cls=[],loss=[],tag=[];
   const E=i=>({ev:d.ev[i],best:d.best[i],ex:d.ex[i]});
   for(let j=0;j<n;j++){
    const forced=Marks.forced(P[j]),r=rvGrade(P[j],E(j),E(j+1),MV[j]),sd=P[j].t==='w'?0:1;
    tag[j]=forced?'forced':null;cls[j]=forced?0:r.c;loss[j]=forced?0:r.l;
   }
   const whyOf=j=>{try{
    const e0=E(j),e1=E(j+1);if(!e0.ex||!e1.ex)return[];
    const I=rvWhyInput(P[j],MV[j],j?{P:P[j-1],m:MV[j-1]}:null,e0,e1),Q=apply(P[j],MV[j]);
    I.bestLine=e0.ex.pv&&e0.ex.pv.length?rvUci(P[j],e0.ex.pv):[];I.replyLine=e1.ex.pv&&e1.ex.pv.length?rvUci(Q,e1.ex.pv):[];
    return Explain.why(I);
   }catch(e){console.warn(e);return[]}};
   const score=Phases.gameScore(d.ev,loss,true),acc=[0,1].map(sd=>score(loss.map((l,j)=>j).filter(j=>(P[j].t==='w'?0:1)===sd)));
   /* per side: centipawns lost [sum, moves], tactics by type {'allow:fork': n}, and each piece's moves [n, sum of the moves'
      accuracy, mistakes and blunders] */
   const cpl=[[0,0],[0,0]],mot=[{},{}],pc=[{},{}];
   for(let j=0;j<n;j++){
    const sd=P[j].t==='w'?0:1,a=rvCp(E(j)),b=rvCp(E(j+1)),m=MV[j],p=P[j].b[m.fy*8+m.fx].toLowerCase(),x=pc[sd][p]||(pc[sd][p]=[0,0,0]);
    if(a!=null&&b!=null){cpl[sd][0]+=Math.max(0,sd?b-a:a-b);cpl[sd][1]++}
    x[0]++;x[1]+=Phases.accuracy(loss[j]);if(cls[j]>=4)x[2]++;
   }
   const at=[],counted=j=>{const F=whyOf(j),m=mot[P[j].t==='w'?0:1];at[j]=[...new Set(F.map(f=>f.side+':'+f.kind))];for(const k of at[j])m[k]=(m[k]||0)+1;return F};
   const R=Phases.report({states:P,cls,loss,tag,why:counted,score});
   for(const s of pc)for(const k in s)s[k][1]=Math.round(s[k][1]);
   const r1=v=>v==null?null:Math.round(v*10)/10;
   /* the best and worst White's chances ever were, and bad moves made with the clock nearly out */
   let hi=0,lo=100;for(const v of d.ev){hi=Math.max(hi,v);lo=Math.min(lo,v)}
   const tc=/^(\d+)/.exec(g.tc||''),base=tc?+tc[1]:0,low=[0,0];
   if(g.clk&&base>=60)for(let j=2;j<n;j++)if(cls[j]>=4&&g.clk[j-2]!=null&&g.clk[j-2]<Math.max(10,base*.1))low[P[j].t==='w'?0:1]++;
   return{v:VER,acc:acc.map(r1),hi:r1(hi),lo:r1(lo),low,cpl,mot,pc,
    ph:R.side.map(s=>s.ph.map(p=>[p.n,r1(p.acc),p.inacc,p.mist,p.blun])),ev:R.side.map(s=>s.ev.map(e=>at[e.j]&&at[e.j].length?[e.j,e.k,e.c,e.ph,at[e.j]]:[e.j,e.k,e.c,e.ph]))};
  });
 }

 /* ───── the work ───── */
 async function evaluate(P,ply,q){
  const fen=SF.toFen(P,ply),key=ply<24?q+'|'+fen.split(' ').slice(0,4).join(' '):'';
  if(key&&cache.has(key))return cache.get(key);
  const r=await eng.search(fen,{...QUALITY[q],wdl:true}),x=fromSF(P,r);
  /* the odds (White's view), so the review's win / draw / loss bar is there at once */
  x.push(r.wdl?(P.t==='w'?r.wdl:[r.wdl[2],r.wdl[1],r.wdl[0]]):null);
  if(key){if(cache.size>30000)cache.clear();cache.set(key,x)}
  return x;
 }
 /* one game; false when it had to stop half way, 'dropped' when nobody wants it any more (the positions done so far are
    kept in current in both cases) */
 async function one(g){
  const{P,MV}=positions(g),q=settings().q;
  if(!current||current.id!==g.id||current.q!==q)current={id:g.id,q,pos:[]};
  let pos=g.lev&&fromLichess(g,P),tags=null;
  if(!pos){
   /* a Lichess analysis with gaps waits to be asked for like any other game */
   if(!queued(g.id)){if(g.lev){g.lev=null;await GDB.save(g,true)}return true}
   if(dead)throw Object.assign(new Error('no engine'),{engine:true});
   if(!eng)try{const e=createSF();await e.init();eng=e}catch(x){throw Object.assign(new Error('Stockfish did not start: '+(x&&x.message)),{engine:true})}
   const t0=Date.now(),from=current.pos.length,first=g.fen0?+(g.fen0.split(' ')[5]||1)*2-2+(P[0].t==='b'?1:0):0;
   for(let i=current.pos.length;i<P.length;i++){
    if(!queued(g.id))return'dropped';
    if(blocked()){why=blocked();return false}
    const t=terminal(P[i]);current.pos.push(t?[t]:await evaluate(P[i],first+i,q));
   }
   pos=current.pos;
   tags=await label(g,P,MV,pos,first,q);
   if(tags===false||tags==='dropped')return tags;
   if(pos.length-from>10)speed=speed?speed*.7+(Date.now()-t0)/(pos.length-from)*.3:(Date.now()-t0)/(pos.length-from);
  }
  if(!GDB.get(g.id))return true;/* deleted meanwhile */
  await GDB.saveAn({id:g.id,q:g.lev&&!current.pos.length?'lichess':q,pos,...tags});
  g.st=summarize(g,P,MV,toReview(pos));
  await GDB.save(g,true);/* quietly: tell() follows, and the list is not redrawn under the finger */
  return true;
 }
 /* summaries made by an earlier version are worked out again from the stored analysis, without the engine; one whose
    analysis is gone is dropped, so that two formulas are never mixed in the stats */
 let upgraded=false;
 async function upgrade(){
  let n=0;
  for(const g of GDB.all().filter(g=>g.st&&g.st.v!==VER)){
   try{
    const an=await GDB.getAn(g.id),R=an&&positions(g);
    g.st=an&&an.pos.length===R.P.length?summarize(g,R.P,R.MV,toReview(an.pos)):null;
    await GDB.save(g,true);
   }catch(e){console.warn('summary of game '+g.id+': '+(e&&e.message||e))}
   if(++n%5===0)tell();
   await new Promise(r=>setTimeout(r,20));/* the screen stays in reach */
  }
  if(n)tell();
 }
 async function run(){
  if(running)return;running=true;
  try{
   await GDB.ready();
   if(!upgraded){upgraded=true;await upgrade()}
   for(;;){
    why=blocked();if(why)break;
    /* without an engine only the games Lichess analysed can go on */
    const g=next();if(!g){if(dead&&queue().length)why='engine';break}
    tell();
    try{const r=await one(g);if(r===false)break;if(r!=='dropped')current=null}
    catch(e){
     console.warn('analysis of game '+g.id+': '+(e&&e.message||e));current=null;eng=null;
     if(e&&e.engine){dead=true;if(g.lev){g.lev=null;await GDB.save(g,true)}}
     else{g.fail=(g.fail||0)+1;await GDB.save(g,true)}
    }
    tell();
    await new Promise(r=>setTimeout(r,20));
   }
  }finally{running=false;tell()}
 }
 const kick=()=>{if(!running)run().catch(e=>console.warn(e))};
  /* what a review worked out is kept, so that the game is not analysed again: the analysis of a game that had none, the
    labels of the stored one, or a whole review made another way (key: which; eg: its engine) */
 async function keep(id,d,key,eg){
  const g=GDB.get(id);if(!g)return;
  const{P,MV}=positions(g);if(d.ev.length!==P.length)return;
  const labels={...(d.tg&&{tg:d.tg,tgw:d.tgw}),...(d.t3&&{t3:d.t3})};
  if(eg==='sf'&&!g.st){
   const uciM=m=>m?sq(m.fx,m.fy)+sq(m.tx,m.ty)+(m.pr||''):'';
   const pos=d.ex.map((x,i)=>x.term?[x.term]:[x.cp==null?null:x.cp,x.mate==null?null:x.mate,uciM(d.best[i]),(x.pv||[]).join(' '),x.sw||null]);
   d.src='pos';g.st=summarize(g,P,MV,toReview(pos));
   await GDB.saveAn({id,q:'review',pos,...labels});await GDB.save(g,true);tell();return;
  }
  const own=d.src==='pos';
  await GDB.patchAn(id,an=>{
   if(own)Object.assign(an,labels);
   else(an.rv||(an.rv={}))[key]={ev:d.ev,best:d.best,ex:d.ex,...labels};
  });
 }
 /* odds a review worked out for a stored analysis that had none */
 async function extend(id,d){
  if(d.src!=='pos')return;/* a review kept whole has them itself */
  await GDB.patchAn(id,an=>{
   if(!an.pos||an.pos.length!==d.ex.length)return;
   an.pos.forEach((x,i)=>{const e=d.ex[i];if(x.length<2||!e)return;if(!x[4]&&e.sw)x[4]=e.sw});
  });
 }
 function start(){
  GDB.onChange(()=>kick());
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){batAt=0;kick()}});
  setInterval(()=>{if(!running&&next())kick()},5000);/* it waited: see whether the reason has gone */
  setTimeout(kick,1500);
 }
 return{start,kick,request,stop,list,queued,wants,estimate,settings,set,progress,upgrade,onChange:f=>subs.push(f),toReview,reviews,summarize,positions,fromLichess,keep,extend,blocked,VER};
})();
