/* Game review: every position is analysed (Stockfish by default, Maia, or the built-in engine on the variant surfaces),
   then each move is graded by the win probability it gave away. The review drives the normal move browser (viewTo), so the
   board, the move list and the keys behave the same in and out of review. Loaded after app.js and games.js and shares their globals. */
const RV={on:false,x:null,sel:null,xt:0,xbusy:false,cur:null,eng:'sf',ml:1500,q:1,tok:0,i:0,POS:[],MV:[],data:null,cache:{},gid:'',saved:null,arrow:null,arrow2:null,stage:'sum',key:''};
RV.adv=false;RV.wdl=true;RV.advC={};RV.advT=0;RV.advMore=false;
try{RV.adv=localStorage.cos_rvadv==='1';RV.wdl=localStorage.cos_rvwdl!=='0'}catch(e){}
/* arrows for the best moves in the position on the board (every one within 50 cp of the best, up to five) */
RV.arr=true;
try{RV.arr=localStorage.cos_rvarr!=='0'}catch(e){}
try{RV.ml=+localStorage.cos_rvml||1500;RV.q=+localStorage.cos_rvq;if(!(RV.q>=0&&RV.q<=2))RV.q=1}catch(e){}
/* ───── what the user can choose in Settings > Game review ─────
   def: the engine a review starts with (the buttons in a review change that review only);
   win: how an evaluation becomes a win chance; lab: how moves are graded; ac: how a side's accuracy is put together;
   wsrc: where advanced analysis takes win / draw / loss from; bd: the theme breakdown. The first value is the default. */
const RVOPT={def:['cos_rveng',['sf','mj','bi']],win:['cos_rvwin',['li','wdl','pawn']],lab:['cos_rvlab',['std','li','cp']],
 ac:['cos_rvacc',['li','avg','cpl','best','top3']],wsrc:['cos_rvwsrc',['sf','mj']],bd:['cos_rvbd',['on','off']]};
for(const k in RVOPT){const[key,vals]=RVOPT[k];let v='';try{v=localStorage[key]}catch(e){}RV[k]=vals.includes(v)?v:vals[0]}
RV.eng=RV.def;RV.pickGid='';
const $r=id=>document.getElementById(id);
/* name, colour, plural, badge symbol */
const CLS=[[tr('Best'),'#2e9e5b',tr('Best moves'),'★'],[tr('Excellent'),'#62a84a',tr('Excellent moves'),'!'],[tr('Good'),'#98ad3a',tr('Good moves'),'✓'],
 [tr('Inaccuracy'),'#d9a400',tr('Inaccuracies'),'?!'],[tr('Mistake'),'#e67e22',tr('Mistakes'),'?'],[tr('Blunder'),'#d9392b',tr('Blunders'),'??']];
/* a move's label: a special one (forced, great, brilliant) goes before its grade */
const rvMark=(t,c)=>t?Marks.KIND[t]:CLS[c],rvKls=(t,c)=>t?' t-'+t:' k'+c;
const QUAL=[[tr('Fast'),250,10],[tr('Standard'),600,14],[tr('Deep'),1500,18]];
/* Maia knows only the usual chess: Fischer random is reviewed by Stockfish or the built-in engine, the variant surfaces by the built-in one */
const rvEngine=()=>mode==='flat'?RV.eng:mode!=='frc'?'bi':RV.eng==='mj'?'sf':RV.eng;
/* where advanced analysis takes win / draw / loss from: never Maia in Fischer random */
const rvWsrc=()=>mode==='frc'?'sf':RV.wsrc;
const sameMv=(a,b)=>a&&b&&a.fx===b.fx&&a.fy===b.fy&&a.tx===b.tx&&a.ty===b.ty&&(a.pr||'q')===(b.pr||'q');
const NAMES={sf:'Stockfish',mj:'Maia',bi:tr('Built-in')};
const rvKey=eg=>eg==='mj'?'mj'+RV.ml:eg+'q'+RV.q;
/* White's (or the mover's) win % from an engine's figures {cp, mate, wdl in permille}, by the method chosen */
function rvWin(r){
 if(r.mate==null){
  if(RV.win==='wdl'&&r.wdl)return(r.wdl[0]+r.wdl[1]/2)/10;/* only Stockfish reports these odds */
  if(RV.win==='pawn')return 100/(1+Math.pow(10,-(r.cp||0)/400));/* 1 / (1 + 10^(-pawns / 4)) */
 }
 return SF.winPct(r);
}
/* a stored or cached analysis can be shown again as it is, unless the method needs odds that were not kept with it */
const rvUsable=(d,eg)=>!(eg==='sf'&&RV.win==='wdl'&&d.ex.some(x=>x&&!x.term&&x.mate==null&&!x.sw));
/* the great and brilliant labels depend on the two methods they were worked out with, and on the rules in marks.js (the number
   in front: raise it when they change, so that stored games are looked at again) */
const rvTagKey=()=>'2|'+RV.win+'|'+RV.lab,rvTagsStale=d=>!d.tg||d.tgw!==rvTagKey();
/* Maia has no search, so its value head misses tactics: add an exact mate-in-1 check */
function mate1(P,L){for(const m of L){const Q=apply(P,m);if(!legal(Q).length&&check(Q,Q.t==='w'))return true}return false}

/* what a kept analysis does not hold yet: the great and brilliant labels for the methods chosen now, and "top three" when
   that accuracy method is chosen */
const rvTopWanted=(d,eg)=>RV.ac==='top3'&&eg==='sf'&&!d.t3;

/* can a review be started right now? (any game with moves, as long as the computer is not mid-move) */
function rvAllowed(){return !RV.on&&!BX&&!(typeof PZ!=='undefined'&&PZ.on)&&sans.length>0&&!busy&&!(aiT()&&!over)&&!(net&&!over)}
function rvSync(){
 $r('rvb').hidden=!(over&&sans.length>0&&!RV.on);
 $r('rvg').disabled=!rvAllowed();
 if(typeof pzSync==='function')pzSync();
}
function openReview(){
 if(!rvAllowed())return;
 endDlg(false);/* the result card has no place over a review: a tap on Back must not spend itself closing it */
 RV.learn=null;RV.thr=false;
 if(typeof lnClose==='function')lnClose();
 const POS=[...snaps.map(z=>z.s),s];
 if(POS.length!==mlog.length+1)return;
 closeMenu();if(pend)cancelPromo();
 const st=$r('st');
 RV.saved={txt:stEn(st),cls:st.className};
 RV.POS=POS;RV.MV=mlog.slice();
 const gid=sans.join(' ')+'|'+mode+'|'+startFen;if(gid!==RV.gid){RV.gid=gid;RV.cache={}}
 if(RV.pickGid!==gid)RV.eng=RV.def;/* another engine picked inside a review holds for that game only */
 if(typeof Voice!=='undefined')Voice.reviewClose();
 RV.want=RV.resume&&RV.resume.gid===RV.gid?RV.resume:null;/* closed by mistake? it opens again where you were */
 RV.on=true;RV.i=0;RV.data=null;RV.arrow=RV.arrow2=null;RV.advArr=RV.advD=null;RV.stage='sum';RV.x=null;RV.sel=null;RV.cur=null;sel=null;HINT=null;
 document.body.classList.add('rvm');$r('rv').hidden=false;document.documentElement.scrollTop=0;rvSync();
 rvStart();
}
function closeReview(){
 if(!RV.on)return;
 RV.resume=RV.data?{gid:RV.gid,i:RV.i,stage:RV.stage}:null;
 RV.tok++;RV.xt++;if(typeof SF!=='undefined')SF.stop();if(Eng.cancel)Eng.cancel();if(pend)cancelPromo();
 RV.learn=null;
 rvFFStop(false);RV.on=false;RV.arrow=null;RV.x=null;RV.pr=null;RV.sel=null;VANIM=null;if(typeof Voice!=='undefined')Voice.reviewClose();document.body.classList.remove('rvm');$r('rv').hidden=true;
 const st=$r('st');stSet(st,RV.saved.txt);st.className=RV.saved.cls;
 tk=Date.now();rvSync();viewTo(sans.length);
}
function rvButtons(){
 const eg=rvEngine(),b=$r('rvEng'),l=$r('rvLv');
 b.innerHTML='';l.innerHTML='';
 {const et=$r('rvEngTop');if(et){et.textContent=tr('Analysed by')+' '+(NAMES[eg]||eg)+' · '+(eg==='mj'?'Maia '+RV.ml:(QUAL[RV.q]||[''])[0]);et.onclick=()=>{const e=$r('rvEng');if(e&&e.scrollIntoView)e.scrollIntoView({block:'center'})}}}
 const mk=(host,t,on,fn)=>{const e=document.createElement('button');e.textContent=t;e.className=on?'on':'';e.onclick=fn;host.appendChild(e)};
  if(!stdBoard(mode))mk(b,tr('Built-in engine'),true,()=>{});
  else for(const [k,t] of[['sf','Stockfish'],['mj','Maia'],['bi',tr('Built-in')]].filter(x=>mode==='flat'||x[0]!=='mj'))mk(b,t,eg===k,()=>{if(eg===k)return;RV.eng=k;RV.pickGid=RV.gid;rvStart()});
 if(eg==='mj')for(const v of[1100,1500,1900])mk(l,'Maia '+v,RV.ml===v,()=>{RV.ml=v;try{localStorage.cos_rvml=v}catch(x){}updRvSet();rvStart()});
 else QUAL.forEach((q,i)=>mk(l,q[0],RV.q===i,()=>{RV.q=i;try{localStorage.cos_rvq=i}catch(x){}updRvSet();rvStart()}));
}
/* the progress bar, while the review is being worked out */
function rvWait(t){RV.data=null;RV.arrow=null;rvStage('sum');$r('rvR').hidden=true;$r('rvP').hidden=false;$r('rvBar').style.width='0';$r('rvPt').textContent=t}
async function rvStart(){
 const eg=rvEngine(),key=rvKey(eg),tok=++RV.tok;
 if(typeof SF!=='undefined')SF.stop();if(RV.x){RV.x=null;RV.xt++;if(pend)cancelPromo()}RV.sel=null;RV.pr=null;RV.learn=null;
 rvButtons();RV.key=key;rvBdAhead();
 let d=RV.cache[key]||rvSaved(key,eg),fresh=false;
 if(d&&!rvUsable(d,eg))d=null;
 if(!d){
  rvWait(tr('Starting {name}…',{name:NAMES[eg]}));
  try{d=await rvAnalyse(eg,tok)}catch(e){
   if(tok!==RV.tok)return;
   $r('rvPt').textContent=tr('{name} could not run here.',{name:NAMES[eg]})+(eg==='sf'?' '+tr('Try Maia instead.'):'');$r('rvBar').style.width='0';return;
  }
  if(!d||tok!==RV.tok)return;
  fresh=true;RV.cache[key]=d;
 }
 /* labels made by other methods or older rules are not shown: they are looked for again */
 if(d.tg&&rvTagsStale(d))delete d.tg;
 d=rvFinish(d,eg);/* by the methods chosen now */
 /* a new analysis is finished behind its own progress bar; a kept one is shown at once, with nothing to wait for */
 if(fresh&&rvTopWanted(d,eg)){
  rvWait(tr('Starting {name}…',{name:NAMES[eg]}));
  let t3=null;try{t3=await rvTopPass(d,eg,tok)}catch(e){if(tok===RV.tok)console.error(e)}/* without it the figure stays blank */
  if(tok!==RV.tok)return;
  if(t3)d.t3=t3;
 }
 const more=rvTagsStale(d)||rvTopWanted(d,eg);
 RV.late=more?tok:0;
 RV.cache[key]=d;RV.data=rvFinish(d,eg);if(fresh)rvSave(key,d);rvShow();
 if(more)rvLater(d,eg,key,tok);
}
/* what the kept analysis lacked is worked out behind the review, which is already on screen, and kept with it: the next
   time this game opens no engine is needed. Closing the review or changing a method ends it (RV.tok). */
async function rvLater(d,eg,key,tok){
 const stale=()=>tok!==RV.tok||!RV.on||RV.data!==d;
 let found=false;
 try{
  if(rvTagsStale(d)){
   const tg=await rvTagPass(d,eg,tok);if(stale())return;
   if(tg){d.tg=tg;d.tgw=rvTagKey();found=true}
  }
  if(rvTopWanted(d,eg)){
   const t3=await rvTopPass(d,eg,tok);if(stale())return;
   if(t3){d.t3=t3;found=true}
  }
 }catch(e){if(!stale())console.warn(e)}/* the review stands without them */
 if(stale())return;
 RV.late=0;
 const shown=curView()-1,was=d.tag[shown];
 if(found){rvFinish(d,eg);rvSave(key,d)}
 rvRelabel(!RV.x&&d.tag[shown]!==was);
}
/* the figures and marks that labels change, drawn again where they stand: the stage and the position stay as they are */
function rvRelabel(card){
 rvSum();rvPhases();rvGraph();
 if(RV.x)return;
 renderList();
 if(card&&RV.stage==='walk'&&!RV.learn&&!RV.pr)rvRepaint();
}
/* Great and brilliant moves for an analysis that does not have them yet (kept from before). It reads like the analysis itself: the same words and bar. A new analysis looks for them as it goes (rvAnalyse). */
async function rvTagPass(d,eg,tok){
 const n=RV.MV.length,tg=new Array(n).fill(null);
 for(let j=0;j<n;j++){
  if(tok!==RV.tok)return null;
  rvProg(j+1,n,eg);
  tg[j]=await rvTagOne(eg,RV.POS[j],j+startPly,RV.MV[j],rvE(j,d),rvE(j+1,d),j?RV.MV[j-1]:null);
 }
 return tg;
}
/* 'great', 'brilliant' or null for a move from P (e0 / e1: the evaluations before and after it; prev: the opponent's move
   before it). Stockfish and the built-in
   engine must have chosen the move themselves and graded it Best. Maia does not search, so Stockfish judges its reviews. */
/* by: {sf, limits} when another Stockfish than the review's looks (the background analysis); it is already started, so the
   board is read before the first wait, inside the caller's flat() */
async function rvTagOne(eg,P,ply,mv,e0,e1,prev,by){
 if(Marks.forced(P))return null;
 const w=P.t==='w',Q=QUAL[eg==='mj'?Math.max(1,RV.q):RV.q],uci=m=>sq(m.fx,m.fy)+sq(m.tx,m.ty)+(m.pr||''),
  others=best=>Marks.choices(P).filter(m=>!sameMv(m,best));
 if(eg!=='mj'&&!(sameMv(e0.best,mv)&&rvGrade(P,e0,e1,mv,RV.lab).c===0))return null;
 if(eg==='bi'){
  /* every move is judged the same way, by searching the position it leads to; stops at the first that is about as good */
  const value=async m=>{
   const X=apply(P,m),L=legal(X);if(!L.length)return check(X,X.t==='w')?100:50;
   const r=await Eng.searchAsync(mode,X,{ms:[60,120,300][RV.q],noise:L.length===1?1e-6:0});
   return 100-rvWin({cp:r.cp,mate:rvMateIn(r.cp)});
  };
  return Marks.of(P,mv,w?e1.ev:100-e1.ev,prev,async most=>{
   const floor=Math.min(await value(Explain.find(P,mv))-Marks.GAP,most),taking=m=>captured(P,m)?0:1;
   for(const m of others(mv).sort((a,b)=>taking(a)-taking(b)))if(await value(m)>floor)return false;
   return true;
  });
 }
 const sf=by?by.sf:SF;if(!by)await SF.init();
 const fen=SF.toFen(P,ply),opt=by?{...by.limits,wdl:true}:{depth:Q[2],movetime:Q[1],wdl:true};
 let top=w?e0.ev:100-e0.ev;
 if(eg==='mj'){
  const r=await sf.search(fen,opt);
  if(!r.best||r.best==='(none)'||!sameMv(SF.fromUci(r.best),mv))return null;
  top=rvWin(r);
 }
 return Marks.of(P,mv,eg==='mj'?top:w?e1.ev:100-e1.ev,prev,async most=>{
  const r=await sf.search(fen,{...opt,searchmoves:others(mv).map(uci)});
  return(r.cp!=null||r.mate!=null)&&rvWin(r)<=Math.min(top-Marks.GAP,most);
 });
}
/* analysed games are kept with their saved game, or beside the analysis in My games, so reopening a review is instant */
function rvSaved(key,eg){
 try{const raw=typeof histRvGet==='function'&&histRvGet(key);return raw&&raw.ev&&raw.ev.length===RV.POS.length?rvFinish(raw,eg):null}catch(e){return null}
}
function rvSave(key,d){
 try{if(typeof histRvSet==='function')histRvSet(key,{ev:d.ev.map(v=>Math.round(v*10)/10),best:d.best,ex:d.ex,tg:d.tg,tgw:d.tgw,t3:d.t3})}catch(e){}
 if(typeof AN!=='undefined'&&typeof curDb!=='undefined'&&curDb)AN.keep(curDb,d,key,rvEngine()).catch(e=>console.error(e));
}
function rvProg(i,n,eg){$r('rvBar').style.width=(100*i/n)+'%';$r('rvPt').textContent=tr('Analysing position {i} of {n}',{i,n})+' · '+NAMES[eg]+(eg==='mj'?' '+RV.ml:'')}
async function rvAnalyse(eg,tok){
 const n=RV.POS.length,ev=new Array(n),best=new Array(n),ex=new Array(n),Q=QUAL[RV.q];
 let net=null,tg=new Array(n-1).fill(null);
 if(eg==='mj')net=await Maia.load(RV.ml);
 if(eg==='sf')await SF.init();
 for(let i=0;i<n;i++){
  if(tok!==RV.tok)return null;
  const e=await rvEval1(eg,RV.POS[i],i+startPly,RV.POS.slice(Math.max(0,i-7),i+1),i<n-1?RV.MV[i]:null,net);
  if(tok!==RV.tok)return null;
  ev[i]=e.ev;best[i]=e.best;ex[i]=e.ex;
  /* the move that led here, now that both its ends are known: was it great or brilliant? */
  if(tg&&i){
   const d={ev,best,ex};
   try{tg[i-1]=await rvTagOne(eg,RV.POS[i-1],i-1+startPly,RV.MV[i-1],rvE(i-1,d),rvE(i,d),i>1?RV.MV[i-2]:null)}
    catch(err){if(tok===RV.tok)console.error(err);tg=null}/* the review stands without them */
   if(tok!==RV.tok)return null;
  }
  rvProg(i+1,n,eg);
 }
 return rvFinish({ev,best,ex,...(tg&&{tg,tgw:rvTagKey()})},eg);
}
/* one position: White's win % (ev), the engine's move (best) and the details shown in the card (ex, White's point of view) */
async function rvEval1(eg,P,ply,hist,mv,net){
 const L=legal(P),w=P.t==='w',Q=QUAL[RV.q];
 if(!L.length){const c=check(P,w);return{ev:c?(w?0:100):50,best:null,ex:{term:c?(w?'0–1':'1–0'):'½–½'}}}
 if(eg==='sf'){
  const r=await SF.search(SF.toFen(P,ply),{depth:Q[2],movetime:Q[1],wdl:true}),wp=rvWin(r),
   sw=r.wdl?(w?r.wdl:[r.wdl[2],r.wdl[1],r.wdl[0]]):undefined;
  return{ev:w?wp:100-wp,best:r.best&&r.best!=='(none)'?SF.fromUci(r.best):null,
   ex:{cp:r.cp==null?null:(w?r.cp:-r.cp),mate:r.mate==null?null:(w?r.mate:-r.mate),pv:(r.pv||[]).slice(0,8),sw}};
 }
 if(eg==='mj'){
  const a=await Maia.analyse(net||RV.ml,hist,L,mv),m1=mate1(P,L),sc=m1?100:(a.wdl[0]+a.wdl[1]/2)*100;
  return{ev:w?sc:100-sc,best:a.best,ex:{m1,wdl:w?a.wdl:[a.wdl[2],a.wdl[1],a.wdl[0]],pp:a.pPlayed,rank:a.rank,bp:a.best&&a.best.p}};
 }
 /* with a single legal move the built-in engine answers at once, without a score: a trace of noise makes it search */
 const r=await Eng.searchAsync(mode,P,{ms:[150,350,900][RV.q],noise:L.length===1?1e-6:0}),mt=rvMateIn(r.cp),wp=rvWin({cp:r.cp,mate:mt});
 return{ev:w?wp:100-wp,best:r.move,ex:mt==null?{cp:w?r.cp:-r.cp}:{cp:null,mate:w?mt:-mt}};
}
/* the built-in engine reports a forced mate as a score near 30000 (30000 minus the plies to it): moves to mate, or null */
const rvMateIn=cp=>cp!=null&&Math.abs(cp)>29000?Math.sign(cp)*Math.max(1,Math.ceil((30000-Math.abs(cp))/2)):null;
/* an evaluation as centipawns for White, for grading by centipawns lost; null when the engine gives none (Maia) */
function rvCp(e){
 const x=e.ex||{},cap=v=>Math.max(-1000,Math.min(1000,v));
 if(x.term)return x.term==='1\u20130'?1000:x.term==='0\u20131'?-1000:0;
 return x.mate!=null?(x.mate>0?1000:-1000):x.cp!=null?cap(x.cp):null;
}
/* grade a move from position P: e0 / e1 are the evaluations before and after it. rule: 'std' or 'li' (win chance given
   away, the blunder starting at 20 or at 15 points, as Lichess has it) or 'cp' (centipawns given away: 50 / 100 / 300).
   My games' stats pass no rule, so they are always counted the standard way.
   A move that lets the opponent force mate, when no mate was forced before, is at least a mistake, whatever the win % says. */
function rvGrade(P,e0,e1,mv,rule){
 const w=P.t==='w',l=Math.max(0,w?e0.ev-e1.ev:e1.ev-e0.ev),k0=rule==='cp'?rvCp(e0):null,k1=rule==='cp'?rvCp(e1):null;
 let c;
 if(k0!=null&&k1!=null){const d=Math.max(0,w?k0-k1:k1-k0);c=(sameMv(e0.best,mv)&&d<50)||d<5?0:d<20?1:d<50?2:d<100?3:d<300?4:5}
 else{
  /* a win chance squeezed near 100 hides real differences: a move that loses under half a point is Best only if it also gave away
     little in centipawns (or the engine gives none); otherwise it is Excellent, so the arrow and the grade agree */
  const a=rvCp(e0),b=rvCp(e1),close=a==null||b==null||Math.max(0,w?a-b:b-a)<30;
  c=(sameMv(e0.best,mv)&&l<5)||l<.5&&close?0:l<2?1:l<5?2:l<10?3:l<(rule==='li'?15:20)?4:5;
 }
 const ma=e1.ex&&e1.ex.mate,mb=e0.ex&&e0.ex.mate,matedA=ma!=null&&(w?ma<0:ma>0),matedB=mb!=null&&(w?mb<0:mb>0);
 if(matedA&&!matedB)c=Math.max(c,(w?e0.ev:100-e0.ev)<10?4:5);
 if(e1.ex&&e1.ex.m1&&!(e0.ex&&e0.ex.term)&&!sameMv(e0.best,mv))c=Math.max(c,4);
 return{l,c,matedA:matedA&&!matedB||!!(e1.ex&&e1.ex.m1)};
}
/* ev = White's win % per position; a move's loss is how much the mover's win % fell */
const rvE=(i,d)=>{d=d||RV.data;return{ev:d.ev[i],best:d.best[i],ex:d.ex[i]}};
/* Lichess's accuracy for a game (phases.js, shared with the stats): (ev, loss) -> (move numbers) => %. Its 10-pawn cap goes
   with its curve: not with Maia's odds, the pawn formula or Stockfish's own odds. */
const rvLichessScore=(ev,loss)=>{const eg=rvEngine();return Phases.gameScore(ev,loss,eg!=='mj'&&(RV.win==='li'||RV.win==='wdl'&&eg!=='sf'))};
/* the figure of the method chosen, for some of a game's moves: (move numbers) => number, or null where the engine that
   reviewed cannot give it (Maia has no centipawns, the built-in engine names only its best move). null for the average. */
function rvScore(d){
 if(RV.ac==='li')return rvLichessScore(d.ev,d.loss);
 if(RV.ac==='cpl')return js=>{let s=0,n=0;for(const j of js){const a=rvCp(rvE(j,d)),b=rvCp(rvE(j+1,d));if(a==null||b==null)continue;s+=Math.max(0,RV.POS[j].t==='w'?a-b:b-a);n++}return n?s/n:null};
 if(RV.ac!=='best'&&RV.ac!=='top3')return null;
 const three=RV.ac==='top3',rank=j=>d.ex[j]&&d.ex[j].rank;/* rank: where Maia had the move played, 0 first */
 return js=>{
  const L=js.filter(j=>d.tag[j]!=='forced');
  if(!L.length||three&&!d.t3&&!L.some(j=>rank(j)!=null))return null;
  return 100*L.filter(j=>sameMv(d.best[j],RV.MV[j])||three&&(rank(j)!=null?rank(j)>=0&&rank(j)<3:!!d.t3&&d.t3[j])).length/L.length;
 };
}
/* "top three" needs more than the review asks Stockfish for: the moves that were not its first choice are looked up
   among its three best, once, and kept with the analysis */
async function rvTopPass(d,eg,tok){
 const n=RV.MV.length,t3=new Array(n).fill(null),Q=QUAL[RV.q];
 await SF.init();
 for(let j=0;j<n;j++){
  if(tok!==RV.tok)return null;
  rvProg(j+1,n,eg);
  const P=RV.POS[j],mv=RV.MV[j];
  if(sameMv(d.best[j],mv)||legal(P).length<=3){t3[j]=true;continue}
  const r=await SF.search(SF.toFen(P,j+startPly),{depth:Q[2],movetime:Q[1],multipv:3});
  t3[j]=(r.lines||[]).slice(0,3).some(l=>l&&sameMv(SF.fromUci(l.u),mv));
 }
 return t3;
}
/* the moves still in the opening book (explore.js): from the usual start position, up to the first move that leaves it */
function rvBook(){
 const out=[];
 if(mode!=='flat'||typeof xpBook!=='function'||xpKey(RV.POS[0])!==xpKey(parseFEN(START).s))return out;
 const B=xpBook();if(!B)return out;
 for(let j=0;j<RV.MV.length;j++){if(!B.get(xpKey(RV.POS[j+1])))break;out[j]=true}
 return out;
}
/* "Miss": the other side had just slipped, and this move let them off without leaving the mover worse than before the slip
   (a move that does is a mistake or a blunder in its own right) */
function rvMissed(j,c,prevC,ev){
 if(c<3||!(prevC>=4)||j<1)return false;
 const mine=i=>RV.POS[j].t==='w'?ev[i]:100-ev[i];
 return mine(j+1)>=mine(j-1)-5;
}
function rvEvs(d){for(let i=0;i<d.ev.length;i++){const x=d.ex&&d.ex[i];if(x&&!x.term&&(x.cp!=null||x.mate!=null))d.ev[i]=rvWin({cp:x.cp,mate:x.mate,wdl:x.sw})}return d}
function rvFinish(d,eg){
 const n=RV.POS.length;d.loss=[];const book=rvBook();
 /* engines that score in centipawns: the win chance follows the method chosen (Maia gives its own odds) */
 rvEvs(d);d.cls=[];d.tag=[];d.acc=[0,0];d.nm=[0,0];d.cnt=[[0,0,0,0,0,0],[0,0,0,0,0,0]];d.tcnt=[{book:0,miss:0,forced:0,great:0,brilliant:0},{book:0,miss:0,forced:0,great:0,brilliant:0}];
 for(let j=0;j<n-1;j++){
  const w=RV.POS[j].t==='w',g=rvGrade(RV.POS[j],rvE(j,d),rvE(j+1,d),RV.MV[j],RV.lab),
   t=Marks.forced(RV.POS[j])?'forced':d.tg&&d.tg[j]||null,l=t?0:g.l,c=t?0:g.c;/* a labelled move gave nothing away */
  const lab=t||(book[j]&&c<=2?'book':rvMissed(j,c,d.cls[j-1],d.ev)?'miss':null);
  d.loss[j]=l;d.cls[j]=c;d.tag[j]=lab;const sd=w?0:1;
  d.acc[sd]+=Math.max(0,Math.min(100,103.1668*Math.exp(-0.04354*l)-3.1669));d.nm[sd]++;if(lab)d.tcnt[sd][lab]++;else d.cnt[sd][c]++;
 }
 d.acc=d.acc.map((v,i)=>d.nm[i]?v/d.nm[i]:null);
 d.score=rvScore(d);/* the method chosen; none for the plain average, already there */
 if(d.score)d.acc=[0,1].map(sd=>d.score(d.loss.map((l,j)=>j).filter(j=>(RV.POS[j].t==='w'?0:1)===sd)));
 return d;
}
/* the evaluation as a number, from White's point of view: +0.3, −1.2, +M3 (White mates in 3), −M1, or a result */
function rvEvS(e,P){
 if(!e)return'\u2026';const x=e.ex||{};
 if(x.term)return x.term;
 if(x.mate!=null)return(x.mate>0?'+M':'\u2212M')+Math.abs(x.mate);
 if(x.cp!=null){const v=x.cp/100;return(v>0?'+':v<0?'\u2212':'')+Math.abs(v).toFixed(1)}
 if(x.m1)return(P.t==='w'?'+':'\u2212')+'M1';
 if(x.wdl)return Math.round(e.ev)+'%';
 return'';
}
function rvEvT(e,P){/* the same in words, for the card */
 if(!e)return tr('Evaluating\u2026');const x=e.ex||{};
 if(x.term)return x.term==='\u00BD\u2013\u00BD'?tr('Draw'):x.term==='1\u20130'?tr('White won'):tr('Black won');
 if(x.mate!=null)return(x.mate>0?tr('White mates in {n}',{n:Math.abs(x.mate)}):tr('Black mates in {n}',{n:Math.abs(x.mate)}));
 if(x.m1)return(P.t==='w'?tr('White mates in 1'):tr('Black mates in 1'));
 if(x.wdl)return tr('White wins {p}% of games here',{p:Math.round(e.ev)});
 if(x.cp!=null)return Math.abs(x.cp)<30?tr('About equal'):x.cp>0?tr('White is better'):tr('Black is better');
 return'';
}
const rvEv=i=>rvEvS(rvE(i),RV.POS[i]);
/* the number box at the right of the card: dark when Black is better, light when White is */
function rvChip(e,P){
 const s=rvEvS(e,P),wb=e&&e.ev!=null?e.ev:50;
 return '<span class="evn'+(!e?' wait':wb>=50?' w':' b')+'" title="'+tr('Evaluation (White’s view)')+'"><small>'+tr('Eval')+'</small>'+s+'</span>';
}
/* stage 'sum': accuracy, graph, counts, key moments.  stage 'walk': step through the game with feedback and arrows. */
function rvStage(st){
 if(RV.stage!==st)$r('rv').scrollTop=0;/* the panel scrolls on its own, under or beside the board */
 RV.stage=st;
 $r('rvSumBox').hidden=st!=='sum';$r('rvWalk').hidden=st!=='walk';$r('rv').classList.toggle('walk',st==='walk');
}
/* average centipawn loss, as Lichess gives it beside accuracy; nothing for Maia, which scores no centipawns */
function rvCplRow(d){
 const sum=[0,0],n=[0,0];
 for(let j=0;j<d.cls.length;j++){const a=rvCp(rvE(j,d)),b=rvCp(rvE(j+1,d));if(a==null||b==null)continue;const sd=RV.POS[j].t==='w'?0:1;sum[sd]+=Math.max(0,sd?b-a:a-b);n[sd]++}
 return n[0]&&n[1]?'<span>'+tr('Average centipawn loss')+'</span><b>'+Math.round(sum[0]/n[0])+'</b><b>'+Math.round(sum[1]/n[1])+'</b>':'';
}
/* the accuracy cards, the table of counts and the key moments */
function rvSum(){
 const d=RV.data;
 const f=v=>v==null?'\u2013':Math.round(v),row=(l,a,b,c)=>'<span style="color:'+c+'"><i class="dot" style="background:'+c+'"></i>'+l+'</span><b>'+a+'</b><b>'+b+'</b>';
 const op=rvOpening(RV.POS),ob=$r('rvOp');ob.hidden=!op;ob.innerHTML=op?tr('Opening')+tr(': ')+'<b>'+op.eco+'</b> '+I18N.opening(op.name):'';
 const card=(who,a)=>'<div class="ac'+(a==null||RV.ac==='cpl'?' raw':'')+'"><span>'+who+'</span><b>'+f(a)+'</b><small>'+RVACN[RV.ac][1]+'</small></div>';
 $r('rvAcc').innerHTML=card(tr('White'),d.acc[0])+card(tr('Black'),d.acc[1]);
 rvAccSay();
 const trow=t=>row(Marks.KIND[t][2],d.tcnt[0][t],d.tcnt[1][t],Marks.KIND[t][1]);
 const some=t=>d.tcnt[0][t]+d.tcnt[1][t]?trow(t):'';
 const wait=t=>row(Marks.KIND[t][2],'\u2026','\u2026',Marks.KIND[t][1]);
 $r('rvS').innerHTML='<span></span><b>'+tr('White')+'</b><b>'+tr('Black')+'</b>'+/* their rows are there from the start while they are being looked for, so nothing moves when they arrive */
  (d.tg?trow('brilliant')+trow('great'):RV.late?wait('brilliant')+wait('great'):'')+some('book')+CLS.map((c,k)=>row(c[2],d.cnt[0][k],d.cnt[1][k],c[1])).join('')+
  some('miss')+some('forced')+rvCplRow(d);
 const bad=d.cls.some(c=>c>=4),km=rvKeys();
 /* with the phases shown, the key moments stand in their phase (rvPhases); without them, in one list */
 $r('rvK').innerHTML=stdBoard(mode)?'':km.length?'<div class="lb">'+tr('Key moments')+'</div>'+km.slice(0,16).map(rvKm).join('')+(km.length>16?'<span class="dim"> +'+(km.length-16)+'</span>':''):'<div class="rl dim">'+tr('No mistakes or blunders. Clean game.')+'</div>';
 const nm=!bad;for(const id of['rvM','rvPM']){const b=$r(id);b.disabled=nm;b.title=nm?tr('No mistakes or blunders in this game'):b.getAttribute('aria-label')}
 $r('rvK').onclick=e=>{const b=e.target.closest('.km');if(b){rvStage('walk');viewTo(+b.dataset.p)}};
}
function rvShow(){
 const d=RV.data;$r('rvP').hidden=true;$r('rvR').hidden=false;
 rvSum();
 const W=RV.want;RV.want=null;
 if(W&&W.i>0&&W.i<RV.POS.length){rvStage(W.stage==='walk'?'walk':'sum');viewTo(W.i)}else{rvStage('sum');viewTo(0)}
 rvPhases();rvLearnButtons();rvTimeGraph();
 if(typeof pzHarvest==='function')pzHarvest();/* your mistakes and blunders become puzzles (puzzles.js) */
 rvFill();
}
/* ───── by phase (phases.js): accuracy and what went wrong in the opening, middlegame and endgame ───── */
/* which side the user played: 'w', 'b', or '' when the app cannot tell */
function rvYou(){
 const g=typeof curDb!=='undefined'&&curDb&&typeof GDB!=='undefined'&&GDB.get(curDb);if(g)return g.you;
 const r=typeof curArchId!=='undefined'&&curArchId&&typeof histRead==='function'&&histRead().find(x=>x.id===curArchId);
 return r&&r.you?r.you:vsAI||net?(hw?'w':'b'):'';
}
/* the findings for move j, from the lines the analysis already holds (Stockfish only: the other engines keep none) */
function rvFindings(j){
 const d=RV.data,P=RV.POS[j],mv=RV.MV[j],e0=rvE(j,d),e1=rvE(j+1,d);
 if(!e0.ex||!e1.ex||!e0.ex.pv&&!e0.best)return[];
 try{const I=rvWhyInput(P,mv,j>0?{P:RV.POS[j-1],m:RV.MV[j-1]}:null,e0,e1),Q=apply(P,mv);
  I.bestLine=e0.ex.pv&&e0.ex.pv.length?rvUci(P,e0.ex.pv):e0.best?[e0.best]:[];
  I.replyLine=e1.ex.pv&&e1.ex.pv.length?rvUci(Q,e1.ex.pv):e1.best?[e1.best]:[];
  return Explain.why(I)}catch(e){console.error(e);return[]}
}
const rvNo=j=>{const pl=j+startPly;return((pl>>1)+1)+(pl%2?'\u2026':'.')+' '+I18N.san(sans[j])};
/* the moves worth a second look: mistakes, blunders, and the great and brilliant ones */
const rvKeys=()=>RV.data.cls.map((c,j)=>c>=4||RV.data.tag[j]==='great'||RV.data.tag[j]==='brilliant'?j:-1).filter(j=>j>=0);
function rvKm(j){
 const d=RV.data,m=rvMark(d.tag[j]==='forced'?null:d.tag[j],d.cls[j]);
 return'<button class="km" data-p="'+(j+1)+'" style="border-color:'+m[1]+'"><b style="color:'+m[1]+'">'+m[3]+'</b> '+rvNo(j)+'</button>';
}
function rvPhases(){
 const box=$r('rvPh'),d=RV.data;if(!box)return;box.innerHTML='';
 if(!stdBoard(mode)||!d||!RV.MV.length)return;
 const R=Phases.report({states:RV.POS,cls:d.cls,loss:d.loss,tag:d.tag,score:d.score,why:null});
 const you=rvYou(),order=you==='b'?[1,0]:[0,1],who=k=>you?((k===0)===(you==='w')?tr('You'):tr('Opponent')):[tr('White'),tr('Black')][k];
 /* fewer centipawns lost is better: the best phase is found on the figures turned round */
 const mine=R.side[you==='b'?1:0],low=RV.ac==='cpl';
 const keys=rvKeys(),ex=you&&Phases.extremes(low?{ph:mine.ph.map(p=>({n:p.acc==null?0:p.n,acc:-p.acc}))}:mine);
 let h='<div class="lb">'+tr('By phase')+'</div>';
 if(ex)h+='<div class="rl ph-sum">'+tr('Your best phase here was the <b>{best}</b>, your weakest the <b>{worst}</b>.',{best:tr(Phases.NAMES[ex.best]).toLowerCase(),worst:tr(Phases.NAMES[ex.worst]).toLowerCase()})+'</div>';
 h+='<div class="ph"><div class="ph-r ph-h"><span></span><small>'+who(order[0])+'</small><small>'+who(order[1])+'</small></div>';
 const num=j=>((j+startPly)>>1)+1;
 for(let ph=0;ph<3;ph++){
  if(!(R.side[0].ph[ph].n+R.side[1].ph[ph].n))continue;
  let first=-1,last=-1;for(let j=0;j<RV.MV.length;j++)if(Phases.phaseOf(j,R.div)===ph){if(first<0)first=j;last=j}
  const acc=k=>{const a=R.side[k].ph[ph].acc;return'<b>'+(a==null?'\u2013':Math.round(a)+(low?'':'%'))+'</b>'};
  h+='<div class="ph-r"><span><b>'+tr(Phases.NAMES[ph])+'</b> <small class="dim">'+tr('moves')+' '+num(first)+(num(last)>num(first)?'\u2013'+num(last):'')+'</small></span>'+order.map(acc).join('')+'</div>';
  const here=keys.filter(j=>Phases.phaseOf(j,R.div)===ph);
  if(here.length)h+='<div class="ph-ev">'+here.map(rvKm).join('')+'</div>';
 }
 h+='</div>';
 if(!keys.length)h+='<div class="rl dim">'+tr('No mistakes or blunders. Clean game.')+'</div>';
 box.innerHTML=h;
 box.onclick=e=>{const b=e.target.closest('.km');if(b){rvStage('walk');viewTo(+b.dataset.p)}};
}
function rvGraph(){for(const id of['rvG','rvG2'])rvGraph1($r(id))}
function rvGraph1(cv){
 const w=cv.clientWidth||300,h=cv.clientHeight||64,dpr=window.devicePixelRatio||1,d=RV.data,n=RV.POS.length;if(!d||!w)return;
 cv.width=w*dpr;cv.height=h*dpr;const g=cv.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);
 const X=i=>n>1?i/(n-1)*w:0,Y=v=>h-v/100*h;
 g.fillStyle='#3a3a38';g.fillRect(0,0,w,h);
 g.fillStyle='#f1efe8';g.beginPath();g.moveTo(0,h);for(let i=0;i<n;i++)g.lineTo(X(i),Y(d.ev[i]));g.lineTo(w,h);g.closePath();g.fill();
 g.strokeStyle='rgba(128,128,128,.7)';g.beginPath();g.moveTo(0,h/2);g.lineTo(w,h/2);g.stroke();
 if(RV.stage==='walk'||RV.i>0){g.strokeStyle=(TH&&TH.pal.ac)||'#2e7dd7';g.lineWidth=2;g.beginPath();g.moveTo(X(RV.i),0);g.lineTo(X(RV.i),h);g.stroke()}/* under the phase names, which must stay readable */
 if(stdBoard(mode)&&n>1){
  const D=Phases.divide(RV.POS),marks=D.mid==null?[]:[[0,0],[D.mid,1]].concat(D.end==null?[]:[[D.end,2]]);
  g.save();g.font='600 10px '+(TH&&TH.fu||'sans-serif');g.textBaseline='top';g.textAlign='right';
  marks.forEach(([i,ph],k)=>{
   const x=Math.round(X(i))+.5,next=k+1<marks.length?X(marks[k+1][0]):w;
   if(i){g.strokeStyle='#3f86d6';g.lineWidth=1;g.beginPath();g.moveTo(x,0);g.lineTo(x,h);g.stroke()}
   if(next-x<14)return;/* too short a phase to name */
   const name=I18N.fr&&ph===1?'Milieu':tr(Phases.NAMES[ph]);/* “Milieu de partie” is too long for the graph's height */
   g.save();g.translate(x+2,4);g.rotate(-Math.PI/2);
   g.lineWidth=3;g.lineJoin='round';g.strokeStyle='rgba(20,20,20,.6)';g.strokeText(name,0,0,h-8);
   g.fillStyle='#9fd0ff';g.fillText(name,0,0,h-8);g.restore();
  });
  g.restore();
 }
 for(let j=0;j<n-1;j++){const t=d.tag&&d.tag[j],special=t==='great'||t==='brilliant';
  if(!special&&d.cls[j]<3)continue;
  g.fillStyle=special?Marks.KIND[t][1]:CLS[d.cls[j]][1];g.beginPath();g.arc(X(j+1),Y(d.ev[j+1]),special||d.cls[j]===5?3.6:3,0,7);g.fill()}
}
function rvSan(P,bm){
 const L=legal(P),m=L.find(x=>x.fx===bm.fx&&x.fy===bm.fy&&x.tx===bm.tx&&x.ty===bm.ty);
 return m?san(P,bm.pr?{...m,pr:bm.pr}:m,L):'?';
}
/* a UCI line from position P as numbered SAN, e.g. "12. Nf3 Nc6 13. Bb5" */
function rvLine(P,ply,uci){
 let st=P,out=[],pl=ply;
 for(const u of uci||[]){
  const L=legal(st),m=L.find(x=>x.fx==='abcdefgh'.indexOf(u[0])&&x.fy===8-u[1]&&x.tx==='abcdefgh'.indexOf(u[2])&&x.ty===8-u[3]);
  if(!m)break;const mm=u[4]?{...m,pr:u[4]}:m;
  out.push((pl%2===0?((pl>>1)+1)+'. ':out.length?'':((pl>>1)+1)+'… ')+I18N.san(san(st,mm,L)));st=apply(st,mm);pl++;
 }
 return out.join(' ');
}
/* ───── why a move was bad (explain.js) ─────
   Worked out when the move is first shown. Stockfish's lines are already in the analysis; the built-in engine gives one
   move at a time, so its lines take a few short searches (also used under Maia, which does not search). */
const RVWHY=new WeakMap();/* the evaluation after the move -> {v: findings, undefined while being worked out} */
const rvUci=(P,pv)=>{const out=[];let st=P;for(const u of pv||[]){const m=Explain.find(st,SF.fromUci(u));if(!m)break;out.push(m);st=apply(st,m)}return out};
function rvWhyInput(P,mv,prev,e0,e1){
 const s=P.t==='w'?1:-1,x0=e0.ex||{},x1=e1.ex||{},m0=x0.mate!=null?x0.mate*s:0,m1=x1.mate!=null?x1.mate*s:0;
 const v=(x,m)=>x.mate!=null?Math.sign(m)*1e4:x.cp!=null?x.cp*s:x.term==='\u00BD\u2013\u00BD'?0:null,v0=v(x0,m0),v1=v(x1,m1);
 return{P,m:mv,prev,best:e0.best,drop:v0==null||v1==null?null:v0-v1,
  mateBefore:m0>0?m0:null,mating:m1>0,mateAfter:m1<0?-m1:null,lost:m0<0};
}
/* findings for a move graded c, or undefined while they are being worked out (done() is then called when they are there) */
function rvWhy(P,mv,prev,e0,e1,c,done){
 const eg=rvEngine(),x0=e0.ex||{},x1=e1.ex||{},key=e1.ex,mate=x0.mate!=null||x1.mate!=null;
 RV.whyAt=key;
 if(!key||c<1||c<3&&!mate)return[];
 let h=RVWHY.get(key);if(h)return h.v;
 const keep=f=>c>=3?f:f.filter(z=>z.kind==='mate');
 if(eg==='sf'){
  let v=[];
  try{const I=rvWhyInput(P,mv,prev,e0,e1),Q=apply(P,mv);
   I.bestLine=x0.pv&&x0.pv.length?rvUci(P,x0.pv):e0.best?[e0.best]:[];
   I.replyLine=x1.pv&&x1.pv.length?rvUci(Q,x1.pv):e1.best?[e1.best]:[];
   v=keep(Explain.why(I))}catch(e){console.error(e)}
  RVWHY.set(key,{v});return v;
 }
 if(RV.ff)return[];/* moves only passing by */
 RVWHY.set(key,h={v:undefined});
 const tok=RV.tok,stale=()=>tok!==RV.tok||!RV.on||RV.whyAt!==key,
  search=st=>Eng.searchAsync(mode,st,{ms:200,maxDepth:64,noise:0});
 (async()=>{
  const I=rvWhyInput(P,mv,prev,e0,e1),Q=apply(P,mv);let best=e0.best,reply=e1.best;
  if(eg==='mj'){/* Maia's move is the likely one, not the best one: the built-in engine judges instead */
   const a=await search(P);if(stale())return null;
   const b=legal(Q).length?await search(Q):null;if(stale())return null;
   const t0=rvMateIn(a&&a.cp),t1=rvMateIn(b&&b.cp);
   I.best=best=a&&a.move;reply=b&&b.move;I.drop=a&&b?a.cp+b.cp:null;
   I.mateBefore=t0>0?t0:null;I.lost=t0<0;I.mateAfter=t1>0?t1:null;I.mating=t1<0;
  }
  I.bestLine=best?await Explain.extend(P,best,search,stale):[];if(!I.bestLine)return null;
  I.replyLine=reply?await Explain.extend(Q,reply,search,stale):[];if(!I.replyLine)return null;
  return keep(Explain.why(I));
 })().then(v=>{
  if(!v){RVWHY.delete(key);return}
  h.v=v;if(!stale())done();
 }).catch(e=>{if(String(e&&e.message)==='cancelled')RVWHY.delete(key);else{console.error(e);h.v=[];if(!stale())done()}});
 return undefined;
}
/* your own move in a game against the computer; who made a move, for the comments */
const rvMine=P=>vsAI&&!net&&(P.t==='w')===hw,rvWho=P=>rvMine(P)?'You':P.t==='w'?'White':'Black';
const rvSay=x=>typeof sanWords==='function'?sanWords(x):x;
/* the findings as the voice takes them: words for the phone's voice and, for your own moves against the computer,
   the recorded coach lines that fit ("that move leaves your knight on e5") */
function rvWhyVoice(why,P,v){
 const L={pawn:'p',knight:'n',bishop:'b',rook:'r',queen:'q'},mine=rvMine(P),S=rvSay;
 return(why||[]).map(f=>{
  const p=L[f.a];let clips=null;
  if(mine&&p&&(f.kind==='hang'||f.kind==='leave'))clips=['co_hung_'+p+'-0','sq-'+f.on,'co_hung2-0'];
  else if(mine&&p&&(f.kind==='free'||f.kind==='recapture'||f.kind==='winning'))clips=['co_miss_'+p+'-0','sq-'+f.on];
  return{side:f.side,kind:f.kind,clips,say:Explain.text(f,S,', ',true,{v,who:rvWho(P)})};
 });
}
/* the move shown was repainted because its reason arrived: keep a piece the user has picked up */
function rvRepaint(){if(RV.stage==='sum')return;const keep=RV.sel;if(RV.x)rvXShow();else rvView();RV.sel=keep;draw()}
/* ───── the opening's name, from the explorer's book (explore.js): Classical games from the usual start position ─────
   POS: the positions up to the one shown. The name is that of the last named position passed, so transpositions count;
   here: the position shown is still in the named lines; left: the move just shown is the one that left them. */
function rvOpening(POS){
 if(mode!=='flat'||typeof xpBook!=='function'||POS.length<2)return null;
 const B=xpBook();if(!B||xpKey(POS[0])!==xpKey(parseFEN(START).s))return null;
 let e=-1;for(let i=1;i<POS.length;i++){const g=B.get(xpKey(POS[i]));if(g&&g.e>=0)e=g.e}
 if(e<0)return null;
 const here=!!B.get(xpKey(POS[POS.length-1]));
 return{...xpName(e),here,left:!here&&!!B.get(xpKey(POS[POS.length-2]))};
}
function rvOpLine(POS){
 const o=rvOpening(POS);if(!o||!o.here&&!o.left)return'';
 return'<div class="rl dim">'+(o.left?tr('Out of book.')+' ':'')+tr('Opening')+tr(': ')+'<b>'+o.eco+'</b> '+I18N.opening(o.name)+'</div>';
}
/* the card for one move: P is the position it was played from, e0 / e1 the evaluations before and after.
   real: a move of the game (Maia's "% of players" is known for it); otherwise a move of the user's own line. */
function rvMoveCard(P,Q,pl,sn,mv,e0,e1,real,prev,tag){
 const eg=rvEngine(),num=((pl>>1)+1)+(pl%2?'… ':'. ');
 let h='',arrow=null,arrow2=null,c=-1;
 if(!e1||!e0){
  h='<div class="rh"><div><span class="rt"><b>'+num+I18N.san(sn)+'</b></span><span class="dim rs">'+(P.t==='w'?tr('White'):tr('Black'))+' · '+tr('evaluating…')+'</span></div>'+rvChip(null,Q)+'</div>';
  return{h,arrow,arrow2,c};
 }
 /* t: a label that replaces the grade; lab: what the move is called, which may be Book or Miss beside its grade */
 const g=rvGrade(P,e0,e1,mv,RV.lab),ex=e0.ex||{},bm=e0.best,star=tag==='great'||tag==='brilliant',t=Marks.forced(P)?'forced':star?tag:null;c=t?0:g.c;
 const lab=t||(tag==='book'||tag==='miss'?tag:null),[name,colour,,symbol]=rvMark(lab,c);
 const lossT=!t&&g.l>=1?' <span class="dim">'+tr('(−{p}% win chance)',{p:g.l.toFixed(0)})+'</span>':'';
 const why=rvWhy(P,mv,prev,e0,e1,c,rvRepaint),said=(side)=>why&&why.some(f=>f.kind==='mate'&&f.side===side);
 /* the comment: the verdict (or what makes a forced, great or brilliant move), what was wrong, and from an inaccuracy on the move to play instead. The ply picks the wording */
 const special={forced:tr('The only legal move.'),great:tr('A great move: no other was nearly as good.'),brilliant:tr('A brilliant move: it sacrifices a piece, and no other move was nearly as good.')}[t];
 const v=pl,pend_=why===undefined,reasons=(why||[]).map(f=>Explain.text(f,null,null,false,{v,who:rvWho(P)})),wv=rvWhyVoice(why,P,v);
 /* a named mate or sacrifice (explain.js). Maia's likely move is not a better one, so it is not spoken of as one */
 const names=(S)=>{try{return Explain.names({P,m:mv,c:t==='forced'?0:g.c,best:eg==='mj'?null:bm,reply:eg==='mj'?null:e1.best,S})}catch(e){console.error(e);return[]}},
  named=names(x=>'<b>'+x+'</b>');
 const comment=(alt)=>{
  const bad=c>=3,lead=special||Explain.verdict(c,v,!bad&&alt?'<b>'+I18N.san(alt)+'</b>':'');
  const aside=lab==='book'?' '+tr('A book move: known opening theory.'):lab==='miss'?' '+tr('A missed chance: your opponent had just slipped, and this lets them off.'):'';
  return'<div class="rl why">'+lead+aside+(pend_&&bad?' <span class="dim">'+tr('Looking for the reason…')+'</span>':reasons.length?' '+reasons.join(' '):'')+(named.length?' '+named.join(' '):'')+'</div>'+
   (bad&&alt?'<div class="rl">'+Explain.better(c,v,'<b>'+I18N.san(alt)+'</b>')+'</div>':'');
 };
 /* the same for the phone's voice, with the moves in words */
 const spoken=alt=>{const bad=c>=3,a=alt?rvSay(alt):'';return[special||Explain.verdict(c,v,bad?'':a),...wv.map(z=>z.say),...names(rvSay),bad&&a?Explain.better(c,v,a):''].filter(Boolean).join(' ')};
 h='<div class="rh"><span class="bdg" style="background:'+colour+'">'+symbol+'</span><div><span class="rt"><b>'+num+I18N.san(sn)+'</b> · <b style="color:'+colour+'">'+name+'</b>'+lossT+'</span><span class="dim rs">'+(P.t==='w'?tr('White'):tr('Black'))+' · '+rvEvT(e1,Q)+'</span></div>'+rvChip(e1,Q)+'</div>';
 if(eg==='mj'){
  if(real&&t!=='forced'){h+='<div class="rl">'+tr('{p}% of Maia {ml} players would play {mv}.',{p:Math.round(ex.pp*100),ml:RV.ml,mv:I18N.san(sn.replace(/[+#]$/,''))})+'</div>'}
  if(!t&&bm&&!sameMv(bm,mv)){const b=rvSan(P,bm);h+='<div class="rl">'+tr('The most likely move was <b>{mv}</b> ({p}%).',{mv:I18N.san(b),p:Math.round((ex.bp||0)*100)})+'</div>';arrow=[bm.fx,bm.fy,bm.tx,bm.ty]}
  if(special||c>=3||reasons.length||named.length)h+=comment('');
 }else{
  const alt=!t&&bm&&!sameMv(bm,mv)?rvSan(P,bm):'';
  h+=comment(alt);
  if(alt){arrow=[bm.fx,bm.fy,bm.tx,bm.ty];if(c>=3)arrow2=[mv.fx,mv.fy,mv.tx,mv.ty]}
  if(c>=3&&g.matedA&&!said('allow')){h+='<div class="rl"><b>'+(P.t==='w'?tr('That lets Black force mate.'):tr('That lets White force mate.'))+'</b></div>'}
  if(c>=3&&(ex.mate>0&&P.t==='w'||ex.mate<0&&P.t==='b')&&!said('miss')){h+='<div class="rl"><b>'+tr('There was a forced mate here.')+'</b></div>'}
 }
 /* for the voice: the engine's better move (Maia's most likely move is not a better one) */
 const better=!t&&eg!=='mj'&&bm&&!sameMv(bm,mv)?rvSan(P,bm):'';
 return{h,arrow,arrow2,c,tag:t,why:wv,say:spoken(better),pending:pend_,alt:better,mated:c>=3&&!!g.matedA,missed:c>=3&&(ex.mate>0&&P.t==='w'||ex.mate<0&&P.t==='b')};
}
/* what the engine expects next from position Q (e = its evaluation) */
function rvNext(Q,pl,e,lead){
 if(!e||!e.ex)return'';
 if(e.ex.pv&&e.ex.pv.length){const l=rvLine(Q,pl,e.ex.pv);return l?'<div class="rl dim pv">'+lead+tr(': ')+l+'</div>':''}
 if(e.best&&!e.ex.term)return'<div class="rl dim pv">'+lead+tr(': ')+I18N.san(rvSan(Q,e.best))+'</div>';
 return'';
}
const TRY='<div class="rl dim">'+tr('Play a move on the board to try your own line.')+'</div>';
/* called by viewTo while a review is open: commentary, arrow, graph and status for the position on the board */
function rvView(){
 const d=RV.data;if(!RV.on||!d)return;
 if(RV.learn&&rvLearnShow()){RV.i=Math.min(curView(),RV.POS.length-1);RV.sel=null;return}
 const n=RV.POS.length,i=Math.min(curView(),n-1),j=i-1,st=$r('st');RV.i=i;RV.sel=null;
 st.className='';rvBackBtn();
 if(RV.stage==='sum'&&i>0)rvStage('walk');
 RV.cur={ev:d.ev[i],txt:rvEvS(rvE(i),RV.POS[i]),mv:j>=0?RV.MV[j]:null,c:j>=0?d.cls[j]:-1,tag:j>=0?d.tag[j]:null};
 if(RV.stage==='sum'){rvAdvUpdate();st.textContent=tr('Game review');RV.arrow=RV.arrow2=null;rvGraph();rvVoice({key:'sum|'+RV.gid+RV.key,kind:'sum',nk:d.cls.filter(c=>c>=4).length});rvAhead(0);return}
 let h='',arrow=null,arrow2=null,vo={key:'g|'+RV.gid+RV.key+'|'+i,kind:'pos'};
 if(j>=0){
  const pl=j+startPly,r=rvMoveCard(RV.POS[j],RV.POS[i],pl,sans[j],RV.MV[j],rvE(j),rvE(i),true,j>0?{P:RV.POS[j-1],m:RV.MV[j-1]}:null,d.tag[j]);
  st.textContent=((pl>>1)+1)+(pl%2?'… ':'. ')+I18N.san(sans[j]);
  h=r.h+rvOpLine(RV.POS.slice(0,i+1));arrow=r.arrow;arrow2=r.arrow2;
  vo={key:vo.key,kind:'move',c:r.pending?-1:r.c,tag:r.tag,why:r.why,say:r.say,sn:sans[j],alt:r.alt,mated:r.mated,missed:r.missed,first:j===0,end:i===n-1?(d.ex[i].term?(/\u00BD/.test(d.ex[i].term)?'draw':'mate'):'end'):''};
  if(rvEngine()!=='mj'){
   const ex=d.ex[j],ln=r.c>0&&ex.pv&&ex.pv.length>1?rvLine(RV.POS[j],pl,ex.pv):'';
   if(ln)h+='<div class="rl dim pv">'+tr('Best line')+tr(': ')+ln+'</div>';
   else if(r.c===0&&!rvAdvOn())h+=rvNext(RV.POS[i],i+startPly,rvE(i),tr('Then'));
  }
 }else{
  st.textContent=tr('Start position');
  h='<div class="rh"><div><b>'+tr('Start position')+'</b><br><span class="dim">'+tr('Use the arrows above to step through the game.')+'</span></div>'+rvChip(rvE(0),RV.POS[0])+'</div>'+TRY;
 }
 if(i===n-1){h+='<div class="rl">'+(d.ex[i].term?'<b>'+d.ex[i].term+'</b> · ':'')+tr('End of the game.')+' <button class="lnk" id="rvEnd">'+tr('Back to the summary')+'</button></div>'}
 else if(j>=0&&i<3)h+=TRY;
 rvCard(h);RV.arrow=arrow;RV.arrow2=arrow2;rvAdvUpdate();RV.prSet.open=false;rvPrPanel();
 const be=$r('rvEnd');if(be)be.onclick=()=>{rvStage('sum');viewTo(0)};
 rvGraph();rvVoice(vo);rvAhead(i);
}
/* ───────── advanced analysis: everything Stockfish reports about the position on the board ─────────
   Win/draw/loss, the NNUE evaluation split into material and positional parts (per output bucket), the engine's own
   figures (depth, nodes, speed, hash) and its best lines. Stockfish 19 only has the neural evaluation, so king safety,
   mobility, pawn structure and the like are not reported by it, and are not shown. */
/* the upright bars in the board's side margins: distance from the canvas edge, and width */
const BARX=4,BARW=14;
/* Every evaluation bar looks the same: dark, with White's share light from White's end (bottom, or left when the bar lies
   across; the other end when the board is flipped) and a line in the middle. wp = White's share, 0 to 1; null = no figure. */
function rvBar(x,y,w,h,wp,across){
 ctx.fillStyle=wp==null?'rgba(128,128,128,.28)':'#2b2b2b';ctx.fillRect(x,y,w,h);
 if(wp!=null){ctx.fillStyle='#f4f2ea';const f=(across?w:h)*wp;
  if(across)ctx.fillRect(FLP?x+w-f:x,y,f,h);else ctx.fillRect(x,FLP?y:y+h-f,w,f)}
 ctx.strokeStyle='rgba(128,128,128,.8)';ctx.lineWidth=1;ctx.strokeRect(x+.5,y+.5,w-1,h-1);
 ctx.beginPath();if(across){ctx.moveTo(x+w/2,y);ctx.lineTo(x+w/2,y+h)}else{ctx.moveTo(x,y+h/2);ctx.lineTo(x+w,y+h/2)}ctx.stroke();
}
/* advanced analysis on the board: it keeps its layout the whole walk-through, so the classic bar never flashes up in between */
const rvAdvOn=()=>RV.on&&!RV.learn&&RV.adv&&rvEngine()==='sf'&&!!RV.data&&RV.stage==='walk';
/* a figure written up a bar, from its bottom end (up=true) or down from its top end */
function rvBarText(text,x,y,bottom,col){
 ctx.save();ctx.translate(x,y);ctx.rotate(-Math.PI/2);ctx.fillStyle=col;ctx.font='700 12px sans-serif';ctx.textBaseline='middle';ctx.textAlign=bottom?'left':'right';ctx.fillText(text,0,.5);ctx.restore();
}
/* advanced analysis on the board: the total (the card's EVAL figure) stands on the left; win / draw / loss is the bar over the
   board (rvWdlBar).
   D is null or D.old while the position has no figures yet: an empty frame, or the last figures dimmed. */
function rvAdvBars(D,cu){
 const y0=P,h=8*C;D=D||{};ctx.save();
 /* the total comes from the review itself, not from the analysis in progress, so it is dimmed only while it is unknown */
 const wp=cu.ev==null?null:Math.max(0,Math.min(100,cu.ev))/100;
 ctx.globalAlpha=cu.ev==null?.45:1;
 rvBar(BARX,y0,BARW,h,wp);
 if(wp!=null&&cu.txt){/* the figure sits at the end of whoever is better, on that side's colour */
  const white=wp>=.5,bottom=white!==!!FLP;
  rvBarText(cu.txt,BARX+BARW/2,bottom?y0+h-4:y0+4,bottom,white?'#1f1f1f':'#f4f2ea');
 }
 ctx.restore();
}
/* the review's analysis of the position on the board (the game's, or your own line's), if it is there yet */
const rvAdvE=()=>{const X=RV.x;if(X)return X.E[X.k];return RV.data?rvE(Math.min(curView(),RV.POS.length-1)):null};
/* The win / draw / loss odds (White's view, permille) of a position: taken from the review's analysis, so the bar is
   there with the position; the detailed search r (or null) only fills what that analysis does not have. */
function rvAdvWdl(P,e,r){
 const x=e&&e.ex||{},top=r&&r.lines[0];
 if(x.term)return x.term==='1\u20130'?[1000,0,0]:x.term==='0\u20131'?[0,0,1000]:[0,1000,0];
 if(rvWsrc()==='mj')return x.mj&&x.mj[RV.ml]||r&&r.mj&&r.mj[RV.ml]||null;
 return x.sw||(top&&top.wdl?(P.t==='w'?top.wdl:[top.wdl[2],top.wdl[1],top.wdl[0]]):null);
}
/* the bar of the position on the board; while it has no figures yet, the last ones stay, dimmed */
function rvAdvSet(P,r){
 const wdl=rvAdvWdl(P,rvAdvE(),r);
 if(wdl)RV.advD={wdl};else if(RV.advD)RV.advD={...RV.advD,old:true};
}
/* Odds an older analysis (or one from Lichess) did not keep are worked out behind the walk-through, the positions
   nearest the one shown first, and kept with the game: each position is done once. */
async function rvFill(){
 const d=RV.data,tok=RV.tok;
 if(!RV.on||!d||!RV.adv||!RV.wdl||rvEngine()!=='sf'||RV.filling===tok)return;
 RV.filling=tok;
 const stale=()=>tok!==RV.tok||!RV.on||RV.data!==d,elo=RV.ml,mj=rvWsrc()==='mj';
 const need=i=>{const x=d.ex[i];return !!x&&!x.term&&(mj?!(x.mj&&x.mj[elo]):!x.sw)};
 let done=0;
 try{
  await SF.init();
  for(;;){
   let i=-1;for(let j=0;j<d.ex.length;j++)if(need(j)&&(i<0||Math.abs(j-RV.i)<Math.abs(i-RV.i)))i=j;
   if(i<0||stale())break;
   const P=RV.POS[i],x=d.ex[i],fen=SF.toFen(P,i+startPly),w=P.t==='w',white=p=>w?p:[p[2],p[1],p[0]];
   if(!mj){const r=await SF.search(fen,{depth:10,movetime:150,wdl:true});if(stale()||!r.wdl)break;x.sw=white(r.wdl)}
   else{
    const a=await Maia.analyse(await Maia.load(elo),RV.POS.slice(Math.max(0,i-7),i+1),legal(P),null);if(stale())break;
    (x.mj||(x.mj={}))[elo]=white(a.wdl.map(v=>Math.round(v*1000)))}
   done++;
   if(!RV.x&&i===Math.min(curView(),RV.POS.length-1)&&rvAdvOn()){rvAdvSet(P,RV.advC[fen]);draw()}
  }
 }catch(e){console.warn(e)}
 if(done){rvSave(RV.key,d);if(typeof AN!=='undefined'&&typeof curDb!=='undefined'&&curDb)AN.extend(curDb,d).catch(e=>console.warn(e))}
 if(RV.filling===tok)RV.filling=null;
}
/* ───── engine arrows: the best moves in the position on the board (within 50 cp of the best, up to five), the best one the strongest ─────
   On in a walk through the game, your own lines included. Stockfish gives five lines on the classical board; the
   built-in engine of the other surfaces gives its best move only. */
/* (practice keeps its own switch, off at the start) */
const rvArrShown=()=>RV.pr?RV.pr.arr:RV.arr;
const rvArrOn=()=>RV.on&&!RV.learn&&rvArrShown()&&!!RV.data&&RV.stage==='walk';/* never while a move is looked for */
const rvArrOf=ms=>rvArrOn()&&ms.length?ms.slice(0,5).map(m=>({a:[m.fx,m.fy,m.tx,m.ty]})):null;
function rvArrSet(on){
 if(RV.pr)RV.pr.arr=on;
 else{RV.arr=on;try{localStorage.cos_rvarr=on?'1':'0'}catch(x){}}
 updAdv();
 if(!RV.on||!RV.data)return;
 rvAdvUpdate();draw();
}
/* every line within 50 centipawns of the best one (up to five), so a second good move is not hidden behind one arrow.
   A mate counts as a huge score, so a mate line only keeps other mates that are as short or nearly so. */
const rvLineScore=l=>l.mate!=null?(l.mate>0?1e5-l.mate:-1e5-l.mate):l.cp;
function rvGoodLines(L){
 L=L.filter(l=>l&&l.pv&&l.pv[0]);if(!L.length)return[];
 const top=rvLineScore(L[0]);
 return L.filter((l,i)=>i===0||top-rvLineScore(l)<=(Math.abs(top)>=1e4?0:50)).slice(0,5);
}
function rvAdvArrows(r,P){
 rvAdvSet(P,r);
 RV.advArr=rvArrOf(rvGoodLines(r.lines).map(l=>SF.fromUci(l.pv[0])).filter(Boolean));
 draw();
}
/* Maia's odds for the position shown, when they are the ones chosen: worked out once per position and rating */
function rvMaiaWdl(r,P,ply,t){
 if(rvWsrc()!=='mj'||!RV.wdl||r.mj&&r.mj[RV.ml])return;
 const X=RV.x,elo=RV.ml,hist=(X?RV.POS.slice(0,X.b+1).concat(X.P.slice(1,X.k+1)):RV.POS.slice(0,Math.min(curView(),RV.POS.length-1)+1)).slice(-8);
 Maia.load(elo).then(n=>Maia.analyse(n,hist,legal(P),null)).then(a=>{
  const p=a.wdl.map(v=>Math.round(v*1000));(r.mj||(r.mj={}))[elo]=P.t==='w'?p:[p[2],p[1],p[0]];
  if(t!==RV.advT||!rvAdvOn())return;
  const box=$r('rvAdv');box.innerHTML=rvAdvHTML(r,P,ply);rvAdvArrows(r,P);
 }).catch(e=>console.error(e));
}
const rvF=v=>(v>0?'+':v<0?'\u2212':'')+Math.abs(v).toFixed(2);
const rvN=n=>n==null?'\u2013':n>=1e6?(n/1e6).toFixed(1)+'M':n>=1e3?Math.round(n/1e3)+'k':''+n;
function rvAdvUpdate(){
 rvBdUpdate();rvThreatUpdate();
 const box=$r('rvAdv');if(!box)return;
 const on=rvAdvOn(),was=!box.hidden,arr=rvArrOn(),std=stdBoard(mode);
 box.hidden=!on;RV.advT++;
 if(!on){RV.advD=null;if(was)draw()}
 if(!on&&!(arr&&std)){
  if(RV.advBusy&&typeof SF!=='undefined')SF.stopDet();
  const e=arr?rvAdvE():null;RV.advArr=rvArrOf(e&&e.best?[e.best]:[]);draw();return;
 }
 const P=rvPos(),X=RV.x,ply=(X?X.b+X.k:Math.min(curView(),RV.POS.length-1))+startPly;
 if(!legal(P).length){RV.advArr=RV.advD=null;if(on&&rvAdvE())rvAdvSet(P,null);draw();if(on){box.classList.remove('old');box.innerHTML='<div class="rl dim">'+tr('Game over: nothing left to analyse.')+'</div>'}return}
 const fen=SF.toFen(P,ply),c=RV.advC[fen];
 const show=r=>{if(on){box.classList.remove('old');box.innerHTML=rvAdvHTML(r,P,ply)}rvAdvArrows(r,P)};
 if(c){show(c);if(on)rvMaiaWdl(c,P,ply,RV.advT);return}
 /* at once, the best move the review already knows; the three follow when the engine has them */
 const e=rvAdvE();RV.advArr=rvArrOf(e&&e.best?[e.best]:[]);
 /* hold the last figures, dimmed, until the new ones arrive: nothing disappears or changes shape in between */
 if(on){rvAdvSet(P,null);if(box.querySelector('.ast'))box.classList.add('old');else{box.classList.remove('old');box.innerHTML=rvAdvHTML(null)}}
 draw();
 if(!on&&X&&!X.E[X.k])return;/* your own line: it is evaluated first, then this is called again */
 const fail=msg=>{if(!on)return;RV.advD=null;draw();box.classList.remove('old');box.innerHTML='<div class="rl dim">'+msg+'</div>'};
 const t=RV.advT;if(RV.advBusy)SF.stopDet();RV.advBusy=true;
 SF.detail(fen,{movetime:[700,1200,2500][RV.q],depth:[16,20,26][RV.q],multipv:5,stale:()=>t!==RV.advT}).then(r=>{
  RV.advBusy=false;if(!r)return;
  if(t!==RV.advT)return;/* stopped early for a newer position: do not keep a shallow result */
  if(r.lines.length)RV.advC[fen]=r;
  if(!r.lines.length)return fail(tr('No result.'));
  show(r);if(on)rvMaiaWdl(r,P,ply,t);
 }).catch(()=>{RV.advBusy=false;if(t===RV.advT)fail(tr('Detailed analysis failed.'))});
}
/* ───────── theme breakdown (breakdown.js), drawn by evalgraphs.js: White against Black for the position, bars over the game ───────── */
const rvBdOn=()=>RV.on&&RV.bd==='on'&&stdBoard(mode)&&!!RV.data;
const rvBdFen=i=>SF.toFen(RV.POS[i],i+startPly);
const rvSg=v=>Math.abs(v)<.05?'0.0':(v>0?'+':'\u2212')+Math.abs(v).toFixed(1);
const rvBdNames=()=>EvalGraphs.THEMES.map(t=>tr(t[0]));
/* what the bars need of each position of the game; a part not worked out yet, or with no table (check), is left empty */
function rvBdGame(){
 const d=RV.data;
 return RV.POS.map((P,i)=>{
  const fen=rvBdFen(i),t=EvalGraphs.themes(Breakdown.get(fen),fen),x=d.ex&&d.ex[i]||{};
  const edge=x.term?(x.term==='1\u20130'?1:x.term==='0\u20131'?-1:0):x.mate!=null?(x.mate>0?1:-1):x.m1?(P.t==='w'?1:-1):0;
  return{t:t&&t.diff,s:x.term==='\u00BD\u2013\u00BD'?0:!edge&&x.cp!=null&&x.mate==null?x.cp/100:null,edge};
 });
}
/* the bars with their key. cur >= 0: the move on the board is marked and the key gives its figures */
function rvStackHTML(cur){
 const G=rvBdGame(),g=EvalGraphs.stack(G,cur,tr('What shaped the score, move by move')),p=cur>=0?G[cur]:null,names=rvBdNames();
 const scored=G.some(x=>x.s!=null);
 const val=v=>p?'<b>'+v+'</b>':'';
 let key=names.map((n,k)=>'<span><i class="sw t'+k+'"></i>'+n+val(p&&p.t?rvSg(p.t[k]):'\u2013')+'</span>').join('');
 if(scored)key+='<span><i class="sw t6"></i>'+tr('Tactics and the rest')+val(p&&p.t&&p.s!=null?rvSg(p.s-p.t.reduce((a,v)=>a+v,0)):'\u2013')+'</span>'+
  '<span><i class="sw ln"></i>'+tr('Score')+val(p&&rvEvS(rvE(cur),RV.POS[cur]))+'</span>';
 const pl=cur>0?cur-1+startPly:-1;
 const head='<div class="adl"><span>'+tr('Move by move')+'</span><span>'+(cur<0?'':cur?((pl>>1)+1)+(pl%2?'\u2026 ':'. ')+I18N.san(sans[cur-1]):tr('Start position'))+'</span></div>';
 return head+'<div class="stw"><div class="sty"><span>+'+g.top+'</span><span>0</span><span>\u2212'+g.top+'</span></div>'+g.svg+'</div><div class="stk">'+key+'</div>'+
  '<div class="rl dim">'+(scored?tr('Above the line helps White, below it helps Black, in pawns.'):tr('Above the line helps White, below it helps Black, in pawns. This review’s engine gives no score in pawns, so there is no score line.'))+'</div>';
}
/* the position: a verdict and its estimate, White against Black row by row, and the figures folded away. r = null: still being worked out */
/* material as the app counts it (pawn 1, knight and bishop 3, rook 5, queen 9): [White's, Black's] */
function rvCount(P){
 const V={p:1,n:3,b:3,r:5,q:9},o=[0,0];
 for(const c of P.b)if(c&&V[c.toLowerCase()])o[c===c.toUpperCase()?0:1]+=V[c.toLowerCase()];
 return o;
}
function rvVerdict(v){
 const a=Math.abs(v),w=v>0;
 return a<.3?tr('About equal'):a<.8?(w?tr('White is slightly better'):tr('Black is slightly better')):a<2?(w?tr('White is better'):tr('Black is better')):(w?tr('White is much better'):tr('Black is much better'));
}
function rvDuelHTML(r,fen,e,P){
 const head='<div class="adl"><span>'+tr('This position')+'</span><span>Fairy-Stockfish, '+tr('classical')+'</span></div>';
 /* One shape for every position. Working, in check, a rule of its own, too one-sided: the same lines, the same bars frame and
    the same figures table, with the reason written over the empty bars. Nothing below moves when the move changes. */
 const msg=!r?tr('Working…'):r.check?tr('No breakdown while the side to move is in check.'):r.special?tr('The engine judges this endgame by a rule of its own, so there are no parts to show.'):
  r.short?tr('This position is so one-sided that the engine settled it before working out all the parts, so there is no breakdown.'):'';
 const names=rvBdNames(),f=rvSg,t=msg?null:EvalGraphs.themes(r,fen),diff=t?t.diff:names.map(()=>0),est=t?EvalGraphs.estimate(r,fen):null,
  d=EvalGraphs.duel(diff,names,{w:tr('White'),b:tr('Black')},tr('White and Black, theme by theme'));
 const sc=e&&e.ex&&e.ex.cp!=null?e.ex.cp/100:null,c=rvCount(P);
 /* every line has the same shape whatever the move: the explanation never changes, the review's score is always on its own
    line (when the review has one), and the figures sit on single lines */
 const note=tr('A rough estimate from a simple evaluation with fixed rules, not the review’s engine.');
 const rs=sc!=null?tr('The review’s score is {s}.',{s:f(sc)}):'';
 const pieces=c[0]===c[1]?tr('equal, {n} points each',{n:c[0]}):tr('White {w} points, Black {b}',{w:c[0],b:c[1]});
 return head+'<div class="rdp2"><div class="dv">'+(t?'<b>'+rvVerdict(est)+'</b> <span class="dnum">('+f(est)+')</span>':'<b class="dim">\u2013</b>')+'</div><div class="rl dim">'+note+'</div>'+
  '<div class="rl dim one">'+rs+'</div>'+
  '<div class="rl pcs"><span class="dim">'+tr('Pieces, counted by the app:')+'</span><b class="one">'+pieces+'</b></div>'+
  '<div class="duelw'+(msg?' idle':'')+'">'+d.html+(msg?'<div class="duelmsg">'+msg+'</div>':'')+'</div></div>'+
  '<details class="adt" id="rvBdF"'+(RV.bdFig?' open':'')+'><summary>'+tr('Figures')+'</summary><table><tr><th style="text-align:left">'+tr('Theme')+'</th><th>'+tr('White minus Black')+'</th></tr>'+
  names.map((n,k)=>'<tr><td style="text-align:left">'+n+'</td><td>'+(!t?'\u2013':Math.abs(diff[k])<.005?'0.00':(diff[k]>0?'+':'\u2212')+Math.abs(diff[k]).toFixed(2))+'</td></tr>').join('')+'</table>'+
  '<p>'+tr('In pawns: plus helps White, minus helps Black. The bars are scaled to the largest difference ({top}). The engine gives only these differences, not a figure for each side. Pieces: pawn 1, knight and bishop 3, rook 5, queen 9.',{top:d.top.toFixed(1)})+'</p></details>';
}
/* a tap on the bars goes to that move */
function rvStackTap(box){
 const s=box.querySelector('svg.stack');if(!s)return;
 s.onclick=e=>{const b=s.getBoundingClientRect(),i=Math.max(0,Math.min(RV.POS.length-1,Math.floor((e.clientX-b.left)/b.width*RV.POS.length)));rvStage('walk');viewTo(i)};
}
/* under the summary's graph */
function rvBdSum(){
 const box=$r('rvBdS');if(!box)return;
 const on=rvBdOn()&&RV.stage==='sum';box.hidden=!on;
 if(!on)return;
 box.innerHTML=rvStackHTML(-1);rvStackTap(box);
}
function rvBdUpdate(){
 rvBdSum();
 const box=$r('rvBd');if(!box)return;
 const on=rvBdOn()&&RV.stage==='walk';
 box.hidden=!on;RV.bdT=(RV.bdT||0)+1;
 if(!on)return;
 const P=rvPos(),X=RV.x,fen=SF.toFen(P,(X?X.b+X.k:Math.min(curView(),RV.POS.length-1))+startPly),c=Breakdown.get(fen),t=RV.bdT;
 const e=X?X.E[X.k]:rvE(RV.i),cur=Math.min(RV.i,RV.POS.length-1);
 const paint=h=>{
  box.classList.remove('old');box.innerHTML='<div class="rdp">'+h+'</div>'+rvStackHTML(cur);rvStackTap(box);
  const f=box.querySelector('#rvBdF');if(f)f.ontoggle=()=>{RV.bdFig=f.open};
 };
 if(c){paint(rvDuelHTML(c,fen,e,P));return}
 /* it takes a few milliseconds: the last picture stays as it is, and only a wait long enough to notice says so */
 const wait=setTimeout(()=>{if(t!==RV.bdT)return;if(box.querySelector('.duel'))box.classList.add('old');else paint(rvDuelHTML(null))},400);
 const show=h=>{clearTimeout(wait);if(t!==RV.bdT)return;paint(h)};
 Breakdown.eval(fen).then(r=>show(rvDuelHTML(r,fen,e,P))).catch(err=>{console.warn(err);show('<div class="rl dim">'+tr('The theme breakdown could not run here.')+'</div>')});
}
/* the breakdown of every position of the game, worked out as the review opens: the bars fill in as it goes */
function rvBdAhead(){
 if(RV.bd!=='on'||!stdBoard(mode)||!RV.on)return;
 const POS=RV.POS;let wait=0;
 const more=()=>{if(!wait)wait=setTimeout(()=>{wait=0;if(RV.POS===POS&&RV.data)rvBdUpdate()},300)};
 POS.forEach((P,i)=>{const fen=SF.toFen(P,i+startPly);if(!Breakdown.get(fen))Breakdown.eval(fen).then(more,()=>{})});
}
/* The panel under the controls: the best lines (and win / draw / loss, if chosen in Settings) up front, everything else the
   engine reports folded away under "Engine details". r = null draws the same shape, empty, while the first answer is awaited. */
function rvAdvHTML(r,P,ply){
 const w=P&&P.t==='w',L=r?r.lines:[],top=L[0],sg=w?1:-1;
 let h='';
 if(RV.wdl){/* win / draw / loss odds, White's view */
  const a=top?rvAdvWdl(P,rvAdvE(),r):null,p=a?a.map(v=>v/10):null,n=k=>p?Math.round(p[k])+'%':'\u2013';
  /* the bar itself is above the board: here only the three figures */
  h+='<div class="alg"><span>'+tr('White')+' '+n(0)+'</span><span>'+tr('Draw')+' '+n(1)+'</span><span>'+tr('Black')+' '+n(2)+'</span></div>';
  if(rvWsrc()==='mj')h+='<div class="rl dim">Maia '+RV.ml+'</div>';
 }
 h+='<div class="adl"><span>'+tr('Best lines')+'</span><span>'+(top?tr('depth')+' '+top.depth:tr('analysing…'))+'</span></div>';
 for(let i=0;i<3;i++){const x=L[i];
  if(!x){h+='<div class="aln none"><b class="alv">\u2013</b><span></span></div>';continue}
  const s=x.mate!=null?x.mate*sg:x.cp*sg,v=x.mate!=null?(s>0?'+M':'\u2212M')+Math.abs(x.mate):(s>0?'+':s<0?'\u2212':'')+(Math.abs(s)/100).toFixed(1);
  h+='<div class="aln"><b class="alv '+(s>=0?'w':'b')+'">'+v+'</b><span>'+rvLine(P,ply,x.pv.slice(0,8))+'</span></div>';
 }
 h+='<details class="adt"'+(RV.advMore?' open':'')+'><summary>'+tr('Engine details')+'</summary>';
 if(r){
  const u=r.rows.find(x=>x.b===r.used);
  h+='<div class="ast"><span><small>'+tr('Depth')+'</small>'+top.depth+(top.sel?'/'+top.sel:'')+'</span><span><small>'+tr('Nodes')+'</small>'+rvN(top.nodes)+'</span><span><small>'+tr('Speed')+'</small>'+rvN(top.nps)+'/s</span><span><small>'+tr('Hash')+'</small>'+((top.hash||0)/10).toFixed(0)+'%</span></div>';
  if(u){
   h+='<table><tr><th>'+tr('Bucket')+'</th><th>'+tr('Material')+'</th><th>'+tr('Positional')+'</th><th>'+tr('Total')+'</th></tr>'+r.rows.map(x=>'<tr'+(x.b===r.used?' class="u"':'')+'><td>'+x.b+'</td><td>'+rvF(x.mat)+'</td><td>'+rvF(x.pos)+'</td><td>'+rvF(x.tot)+'</td></tr>').join('')+'</table>';
   h+='<p>'+tr('In pawns, from White’s view.')+(r.fin!=null?tr(' Network ')+(r.nnue!=null?rvF(r.nnue):'\u2013')+tr(', final ')+rvF(r.fin)+'.':'')+'</p>';
  }else h+='<p>'+tr('No material or positional figures here: the side to move is in check.')+'</p>';
 }
 return h+'</details>';
}
/* Settings > Game review */
function updAdv(){
 swr($r('arrb'),tr('Best-move arrows'),tr(RV.arr?'On':'Off'),RV.arr);
 swr($r('advb'),tr('Advanced analysis'),tr(RV.adv?'On':'Off'),RV.adv);
 swr($r('wdlb'),tr('Win / draw / loss'),RV.wdl?tr('Shown'):tr('Hidden'),RV.adv&&RV.wdl);
 $r('wdlb').disabled=!RV.adv;
}
function advSet(){
 try{localStorage.cos_rvadv=RV.adv?'1':'0';localStorage.cos_rvwdl=RV.wdl?'1':'0'}catch(x){}
 updAdv();
 const box=$r('rvAdv');if(box)box.innerHTML='';
 if(!RV.on||!RV.data)return;
 if(RV.x)rvXShow();else rvView();/* the card, the panel and the bars follow at once */
 draw();rvFill();
}
$r('advb').onclick=()=>{RV.adv=!RV.adv;advSet()};
$r('wdlb').onclick=()=>{RV.wdl=!RV.wdl;advSet()};
$r('rvAdv').addEventListener('toggle',e=>{RV.advMore=!!e.target.open},true);
$r('arrb').onclick=()=>rvArrSet(!RV.arr);
updAdv();
/* ───── the accuracy methods, as computed above (rvFinish, rvScore), for the review and Settings ───── */
/* [name in the menu, the word under a side's figure] */
const RVACN={li:[tr('Lichess'),tr('accuracy')],avg:[tr('Average'),tr('accuracy')],cpl:[tr('Centipawn loss'),tr('centipawn loss')],
 best:[tr('First choice'),tr('first choice')],top3:[tr('Top three'),tr('in top three')]};
const RVACC={
 cpl:{short:tr('Average centipawn loss = the engine score a side gave away per move, in hundredths of a pawn. Lower is better.'),
  full:[tr('Each move: the score before it minus the score after it, from the mover\u2019s side, never below 0.'),tr('Scores are kept within 10 pawns either way; a forced mate counts as 10 pawns.'),
   tr('A side\u2019s figure: the sum over its moves \u00f7 the number of its moves.'),tr('Maia gives no score in pawns, so its reviews have no figure.')]},
 best:{short:tr('First choice = the share of a side\u2019s moves that were the engine\u2019s first choice.'),full:[tr('Moves where only one move was legal are left out.')]},
 top3:{short:tr('Top three = the share of a side\u2019s moves that were among the engine\u2019s three best.'),
  full:[tr('Moves where only one move was legal are left out.'),tr('Stockfish looks a second time at the moves that were not its first choice, so the first review takes longer.'),
   tr('The built-in engine names only its best move, so its reviews have no figure.')]},
 L:tr('L is the win chance the move gave away, in points: 0 if it gave nothing away, or is marked forced, great or brilliant.'),
 avg:{short:tr('Accuracy = the average over a side\u2019s moves of 103.17 \u00d7 e^(\u22120.04354 \u00d7 L) \u2212 3.17, from 0 to 100.'),
  full:[tr('Each move: 103.1668 \u00d7 e^(\u22120.04354 \u00d7 L) \u2212 3.1669, kept between 0 and 100.'),tr('A side\u2019s accuracy: the sum of its moves\u2019 figures \u00f7 the number of its moves.')]},
 li:{short:tr('Accuracy = (weighted mean + harmonic mean) \u00f7 2 of each move\u2019s 103.17 \u00d7 e^(\u22120.04354 \u00d7 L) \u2212 2.17 (100 if L is 0), from 0 to 100.'),
  full:[tr('Each move: 100 if L is 0, otherwise 103.1668100711649 \u00d7 e^(\u22120.04354415386753951 \u00d7 L) \u2212 3.166924740191411 + 1, kept between 0 and 100.'),
   tr('A move\u2019s weight: the standard deviation of White\u2019s win chance over the w positions ending just after it (the first moves share the first w), kept between 0.5 and 12. w is the number of half-moves \u00f7 10, rounded down, kept between 2 and 8.'),
   tr('Weighted mean: \u03a3 (weight \u00d7 move figure) \u00f7 \u03a3 weight. Harmonic mean: number of moves \u00f7 \u03a3 (1 \u00f7 move figure, a figure under 1 counting as 1).'),
   tr('A side\u2019s accuracy: (weighted mean + harmonic mean) \u00f7 2.'),
   tr('With Lichess\u2019s curve, scores are first kept within 10 pawns either way, a forced mate counting as 10 pawns, as on Lichess.')]}};
/* how the win chance behind L is worked out, for an engine */
function rvWinSay(eg){
 if(eg==='mj')return tr('Win chance: Maia\u2019s win % + half its draw % (100 when there is a mate in one).');
 if(RV.win==='pawn')return tr('Win chance: 100 \u00f7 (1 + 10^(\u2212pawns \u00f7 4)); a forced mate is 100 or 0.');
 if(RV.win==='wdl'&&eg==='sf')return tr('Win chance: Stockfish\u2019s win % + half its draw %; a forced mate is 100 or 0.');
 return tr('Win chance: 100 \u00f7 (1 + e^(\u22120.00368208 \u00d7 centipawns)), Lichess\u2019s curve; a forced mate is 100 or 0.');
}
/* only the two percentages of accuracy are made from the win chance a move gave away */
const rvByWin=()=>RV.ac==='li'||RV.ac==='avg';
/* under the two accuracy figures of a review */
function rvAccSay(){$r('rva_ac').textContent=tr('Method: {name}',{name:RVACN[RV.ac][0]})}
/* how the figures are computed, behind the info buttons of Settings > Game review > Advanced settings: nowhere else */
const RVINFO={
 ac:()=>({title:tr('How accuracy is computed'),text:[RVACC[RV.ac].short,...RVACC[RV.ac].full,...(rvByWin()?[RVACC.L,rvWinSay(RV.def)]:[]),tr('By phase uses the same formula on that phase\u2019s moves.')]}),
 bd:()=>({title:tr('How the theme breakdown is computed'),text:[RVSAY.bd.on,tr('“Tactics and the rest” is what the themes do not explain of the score.'),tr('For the first row the engine gives one balance; it counts where the pieces stand, not only how many there are.')]}),
 eng:()=>({title:tr('Engine details'),text:[tr('The highlighted row is the one the network uses here, picked by the number of pieces on the board. Figures are in pawns, from White’s view.'),tr('Stockfish does not report king safety, mobility or pawn structure.')]}),
 mg:()=>({title:tr('How My games statistics are computed'),text:[tr('They always use the standard methods, whatever is chosen for Game review.'),tr('The percentage is your score: a win counts 1, a draw a half.'),
  tr('Accuracy is Lichess’s: each move scores 103.17 × e^(−0.04354 × L) − 2.17 (100 if L is 0), and a side’s figure is (weighted mean + harmonic mean) ÷ 2, so one bad move counts for more than in a plain average. L is the win chance the move gave away on Lichess’s curve, with scores kept within 10 pawns as there.'),
  tr('By piece: the average accuracy of the moves made with each piece.'),tr('Tactics by type: counted on mistakes, blunders and inaccuracies, in the same games for both sides.'),
  tr('My play sets your figures beside your opponents\u2019 in the same games. Games against the computer are left out, since its play is no yardstick.'),
  tr('A gap is called clear when it is at least 2.6 times its margin of error, likely when at least 2 times. With this many figures, one or two likely ones can still be chance.'),
  tr('A gap that would matter but could still be chance reads \u201cNot sure yet\u201d. \u201cAbout the same\u201d is only for gaps too small to matter.'),
  tr('Openings, endgames, colours and opponents are set beside the score the two players\u2019 ratings forecast (Elo\u2019s formula).'),
  tr('Strengths and weaknesses need at least {n} analysed games.',{n:PlayStyle.ENOUGH})]})};
function rvInfo(k,from){Hold.open({...RVINFO[k](),items:[{label:tr('Close'),icon:'x',run:()=>{}}]},from)}
/* the choice of method, as a sheet from the bottom like the review's menu */
function rvAccMenu(from){
 Hold.open({title:tr('Accuracy method'),items:RVOPT.ac[1].map(k=>({label:RVACN[k][0],icon:{li:'chart',avg:'scale',cpl:'pawn',best:'target',top3:'sparkle'}[k],on:k===RV.ac,run:()=>{if(k!==RV.ac)rvSetOpt('ac',k)}}))},from);
}
/* the choices in Settings > Game review, with a line saying what the one in use does */
const RVSAY={
 ac:{li:tr('Lichess\u2019s game accuracy.'),avg:tr('The plain average of each move\u2019s accuracy.'),cpl:tr('The engine score given away per move: lower is better.'),
  best:tr('The share of moves that were the engine\u2019s first choice.'),top3:tr('The share of moves among the engine\u2019s three best.')},
 def:{sf:tr('The strongest, and the only one with full best lines and advanced analysis.'),mj:tr('Judges moves as players of a rating would. It does not calculate ahead, so it misses tactics.'),bi:tr('The app\u2019s own engine. Weaker than Stockfish.')},
 win:{li:tr('Lichess\u2019s curve from the engine\u2019s score.'),wdl:tr('Stockfish\u2019s own win and draw probabilities (a draw counts half). Other engines use the Lichess curve.'),pawn:tr('The classic formula 1 / (1 + 10^(\u2212pawns / 4)).')},
 lab:{std:tr('By win chance lost: inaccuracy from 5%, mistake from 10%, blunder from 20%.'),li:tr('As above, but a blunder starts at 15%, as on Lichess.'),cp:tr('By centipawns lost: inaccuracy from 50, mistake from 100, blunder from 300. Maia reviews stay on win chance.')},
 wsrc:{sf:tr('The probabilities Stockfish reports.'),mj:tr('Maia\u2019s probabilities at the rating chosen for it: how human games tend to end.')},
 bd:{off:tr('Standard and Fischer random games only.'),on:tr('White against Black in each position and bars over the game, from Fairy-Stockfish\u2019s classical evaluation. It is a weaker judge than Stockfish and changes no score or label.')}};
function updRvSet(){
 for(const k in RVOPT){segSet('rvs_'+k,RV[k]);const c=$r('rvc_'+k);if(c&&RVSAY[k])c.textContent=RVSAY[k][RV[k]]}
 $r('rvs_ac').textContent=RVACN[RV.ac][0];
 segSet('rvs_ml',String(RV.ml));segSet('rvs_q',String(RV.q));
}
/* a changed choice shows at once in a review that is open */
function rvSetOpt(k,v){
 if(k==='ml'||k==='q'){v=+v;RV[k]=v;try{localStorage[k==='ml'?'cos_rvml':'cos_rvq']=v}catch(x){}}
 else{RV[k]=v;try{localStorage[RVOPT[k][0]]=v}catch(x){}if(k==='def'){RV.eng=v;RV.pickGid=''}}
 updRvSet();
 if(!RV.on)return;
 if(RV.data){RV.want={i:RV.i,stage:RV.stage};RV.advArr=RV.advD=null;const box=$r('rvAdv');if(box)box.innerHTML=''}
 rvStart();
}
for(const k of[...Object.keys(RVOPT),'ml','q'])if(k!=='ac')segOn('rvs_'+k,v=>rvSetOpt(k,v));
for(const id of['rvs_ac','rva_ac'])$r(id).onclick=()=>rvAccMenu($r(id));
for(const k in RVINFO)$r('inf_'+k).onclick=()=>rvInfo(k,$r('inf_'+k));
updRvSet();
/* the card keeps its height (css); a new move's feedback starts at its top */
function rvCard(h){const c=$r('rvC');c.innerHTML=h;c.scrollTop=0}
/* the voice's remark on the position shown (voice.js); said once per position, once the engine's verdict is there */
function rvVoice(o){if(typeof Voice!=='undefined'&&!RV.ff)Voice.review(o)}
/* the spoken comment of position i, for the live voice to make ahead of time (voice.js Voice.ahead). Stockfish reviews
   only: their reasons are worked out at once from the stored lines, so this starts no search and changes nothing shown. */
function rvVoiceAt(i){
 const d=RV.data;if(!d||rvEngine()!=='sf'||RV.x||i<1||i>=RV.POS.length)return null;
 const j=i-1,w=RV.whyAt;
 try{const r=rvMoveCard(RV.POS[j],RV.POS[i],j+startPly,sans[j],RV.MV[j],rvE(j),rvE(i),true,j>0?{P:RV.POS[j-1],m:RV.MV[j-1]}:null,d.tag[j]);
  return r.pending||r.c<0?null:{sn:sans[j],say:r.say,c:r.c}}
 catch(e){return null}finally{RV.whyAt=w}
}
/* the next few moves, and on the summary the first moves and the first mistakes */
function rvAhead(i){
 if(typeof Voice==='undefined'||!Voice.ahead||!Voice.liveOn||!Voice.liveOn()||!RV.data||RV.ff)return;
 const d=RV.data,n=RV.POS.length,want=[];
 if(RV.stage==='sum'){for(let k=1;k<=3&&k<n;k++)want.push(k);for(let j=0,m=0;j<d.cls.length&&m<3;j++)if(d.cls[j]>=3&&j+1>3){want.push(j+1);m++}}
 else{for(let k=1;k<=3;k++)if(i+k<n)want.push(i+k);for(let j=i;j<d.cls.length;j++)if(d.cls[j]>=3&&j+1>i+3){want.push(j+1);break}}
 Voice.ahead(want.map(rvVoiceAt).filter(Boolean));
}
/* ───────── "what if": the user's own line, started by playing a move on the board during the review ─────────
   RV.x = {b: game position it starts from, P: positions (P[0] is the game's), M / S / Q: moves, their SAN and what they took,
           E: evaluations (E[0] from the review), k: position shown}. The game itself is never changed. */
function rvPos(){const X=RV.x;return X?X.P[X.k]:RV.POS[Math.min(curView(),RV.POS.length-1)]}
function rvMoves(){const P=rvPos();if(!RV.lm||RV.lm.P!==P)RV.lm={P,L:legal(P)};return RV.lm.L}
function rvBoard(){
 if(!RV.on||!RV.data)return null;
 const X=RV.x,lm=m=>m?[m.fx,m.fy,m.tx,m.ty]:null;
 if(X){const k=X.k;return{s:X.P[k],last:lm(k>0?X.M[k-1]:X.b>0?RV.MV[X.b-1]:null),sel:RV.sel,moves:rvMoves(),mate:false,anim:VANIM&&VANIM.xl===X&&VANIM.x===k?VANIM:null}}
 const i=Math.min(curView(),RV.POS.length-1);
 return{s:RV.POS[i],last:lm(i>0?RV.MV[i-1]:null),sel:RV.sel,moves:rvMoves(),mate:false,anim:VANIM&&VANIM.xl==null&&VANIM.p===i?VANIM:null};
}
function rvTry(m){
 const P=rvPos(),p=P.b[m.fy*8+m.fx];RV.sel=null;
 if(RV.pr&&P.t!==RV.pr.side){draw();return}/* practising: the other side is the opponent's to move */
 if(((p==='P'&&m.ty===0)||(p==='p'&&m.ty===7))&&!m.pr){
  if(autoQ)m={...m,pr:'q'};else{askPromo(m,P,rvPlay);return}
 }
 rvPlay(m);
}
function rvPlay(m){
 if(!RV.on||!RV.data)return;
 if(RV.learn&&(RV.x||RV.learn.shown||RV.learn.done))return;/* one move at a time: Try again takes it back */
 if(!RV.x){
  const i=Math.min(curView(),RV.POS.length-1);
  if(!RV.learn&&i<RV.MV.length&&sameMv(m,RV.MV[i])){viewTo(i+1);return}/* the game's own move: just follow the game */
  RV.x={b:i,P:[RV.POS[i]],M:[],S:[],Q:[],E:[rvE(i)],k:0};
 }
 const X=RV.x,k=X.k;
 if(k<X.M.length&&sameMv(m,X.M[k])){rvXTo(k+1);return}
 X.P.length=k+1;X.M.length=X.S.length=X.Q.length=k;X.E.length=k+1;
 const P=X.P[k],L=legal(P),mm={fx:m.fx,fy:m.fy,tx:m.tx,ty:m.ty,pr:m.pr,k:m.k},sn=san(P,m,L),
  q=captured(P,m),Q=apply(P,m),ck=check(Q,Q.t==='w'),L2=legal(Q);
 X.M.push(mm);X.S.push(sn+(ck?(L2.length?'+':'#'):''));X.Q.push(q||null);X.P.push(Q);X.E.push(null);X.k=k+1;
 VANIM=null;
 if(pieceAnim()){VANIM=mkAnim(m,P.b[m.fy*8+m.fx],q,m.k==='e'?P.ep.pawn:[m.tx,m.ty],{drop:dropped});VANIM.x=X.k;VANIM.xl=X}
 const kd=sn.includes('=')?'promo':m.k==='c'?'castle':q?'cap':'move',dl=VANIM?VANIM.md:0;
 setTimeout(()=>{if(!L2.length)sfx(ck?'mate':'draw');else{sfx(kd);if(ck)setTimeout(()=>sfx('check'),140)}},dl*.85);
 rvStage('walk');rvXShow();draw();renderList();rvXEval();if(RV.pr)rvPrNext();
}
/* show position k of the line (one step animates, like the game's own moves) */
function rvXTo(k){
 const X=RV.x;if(!X)return;
 if(pend)cancelPromo();
 k=Math.max(0,Math.min(X.M.length,k));const k0=X.k;X.k=k;RV.sel=null;VANIM=null;dragEnd();
 if(pieceAnim()&&Math.abs(k-k0)===1){
  const fw=k>k0,j=fw?k0:k,m=X.M[j],P0=X.P[j],cp=m.k==='e'?[m.tx,m.fy]:[m.tx,m.ty];
  VANIM=mkAnim(m,P0.b[m.fy*8+m.fx],fw?P0.b[cp[1]*8+cp[0]]:null,cp,{back:!fw});VANIM.x=k;VANIM.xl=X;
 }
 rvXShow();draw();renderList();if(RV.pr)rvPrNext();
}
/* leave the line (viewTo calls this before it shows a game position) */
function rvXOff(){if(!RV.x)return false;RV.x=null;RV.sel=null;RV.xt++;RV.pr=null;return true}
/* "Back to the game": the game position the line started from */
function rvXBack(){if(!RV.x)return false;viewTo(RV.x.b);return true}
function rvStep(dir){
 const X=RV.x;
 if(!X){viewTo(curView()+dir);return}
 if(dir<0&&X.k===0){viewTo(X.b-1);return}
 rvXTo(X.k+(RV.pr&&dir<0&&X.k>1&&X.P[X.k-1].t!==RV.pr.side?-2:dir));
}
/* One button, two jobs: in a line of your own it is "Resume game" (back to the game where you left it, in the accent
   colour so it stands out), otherwise it opens the summary. Back and Escape do the same. */
function rvBackBtn(){const b=$r('rvBack'),X=RV.x;
 if(X&&RV.pr){b.innerHTML='<span aria-hidden="true">&#8617;</span> '+tr('Back to review');b.title=tr('Back to review');b.removeAttribute('aria-label')}
 else if(X){const pl=X.b+startPly-1,at=X.b?((pl>>1)+1)+(pl%2?'… ':'. ')+I18N.san(sans[X.b-1]):tr('the start');
  b.innerHTML='<span aria-hidden="true">&#8617;</span> '+tr('Resume game');b.title=tr('Back to the game at {at}',{at});b.setAttribute('aria-label',tr('Resume the game at {at}',{at}))}
 else{b.textContent=tr('Summary');b.title=tr('Summary of the game');b.removeAttribute('aria-label')}
 b.classList.toggle('main',!!X)}
function rvXShow(){
 const X=RV.x;if(!X||!RV.on)return;
 if(RV.learn&&rvLearnShow()){RV.i=X.b;return}
 const k=X.k,st=$r('st'),pl0=X.b+startPly;RV.i=X.b;rvBackBtn();
 const head=RV.pr?rvPrHead(X):'<div class="rl xh">'+tr('Your line from {at}. The game is not changed: <b>Resume game</b> takes you back to it.',{at:X.b?((pl0-1>>1)+1)+((pl0-1)%2?'… ':'. ')+I18N.san(sans[X.b-1]):tr('the start')})+'</div>';
 let h,arrow=null,arrow2=null,vo={key:'x|'+RV.xt+'|'+X.b+'|'+k+'|'+(k?X.S[k-1]:''),kind:'pos'};
 if(k===0){
  h='<div class="rh"><div><b>'+tr('Start of your line')+'</b><br><span class="dim">'+rvEvT(X.E[0],X.P[0])+'</span></div>'+rvChip(X.E[0],X.P[0])+'</div>';
  RV.cur={ev:X.E[0]&&X.E[0].ev,txt:rvEvS(X.E[0],X.P[0]),mv:null,c:-1};st.textContent=tr('Your line');
 }else{
  const j=k-1,pl=pl0+j,r=rvMoveCard(X.P[j],X.P[k],pl,X.S[j],X.M[j],X.E[j],X.E[k],false,j>0?{P:X.P[j-1],m:X.M[j-1]}:X.b>0?{P:RV.POS[X.b-1],m:RV.MV[X.b-1]}:null,X.E[k]&&X.E[k].tag);
  h=r.h+rvOpLine(RV.POS.slice(0,X.b+1).concat(X.P.slice(1,k+1)));arrow=r.arrow;arrow2=r.arrow2;vo={key:vo.key,kind:'move',c:r.pending?-1:r.c,tag:r.tag,why:r.why,say:r.say,sn:X.S[j],alt:r.alt,mated:r.mated,missed:r.missed,tryStart:k===1};
  if(r.c>=0&&rvEngine()!=='mj'&&r.c>0){const e0=X.E[j];if(e0&&e0.ex&&e0.ex.pv&&e0.ex.pv.length>1)h+='<div class="rl dim pv">'+tr('Best line')+tr(': ')+rvLine(X.P[j],pl,e0.ex.pv)+'</div>'}
  RV.cur={ev:X.E[k]?X.E[k].ev:null,txt:rvEvS(X.E[k],X.P[k]),mv:X.M[j],c:r.c,tag:r.tag};st.textContent=((pl>>1)+1)+(pl%2?'… ':'. ')+X.S[j];
 }
 const Qk=X.P[k],ek=X.E[k];
 if(ek&&ek.ex&&ek.ex.term)h+='<div class="rl"><b>'+ek.ex.term+'</b> · '+tr('end of your line.')+'</div>';
 else if(k===X.M.length&&!rvAdvOn())h+=rvNext(Qk,pl0+k,ek,tr('Engine expects'))||'';
 rvCard(head+h);RV.arrow=arrow;RV.arrow2=arrow2;rvAdvUpdate();rvPrPanel();
 rvGraph();rvVoice(vo);
}
/* evaluate the line's positions one at a time (the one on the board first) with the review's engine and settings */
async function rvXEval(){
 if(RV.xbusy)return;RV.xbusy=true;
 try{
  for(;;){
   const X=RV.x;if(!X||!RV.on)break;
   const j=X.E[X.k]==null?X.k:X.E.findIndex(e=>e==null);if(j<0)break;
   const P=X.P[j],key=RV.key,xt=RV.xt,eg=rvEngine(),hist=RV.POS.slice(0,X.b+1).concat(X.P.slice(1,j+1)).slice(-8);
   let e;
   try{if(eg==='sf')await SF.init();e=await rvEval1(eg,P,X.b+j+startPly,hist,null,null)}catch(err){e=null}
   if(RV.x!==X||X.P[j]!==P||RV.key!==key||RV.xt!==xt)continue;/* the line changed while the engine was thinking */
   X.E[j]=e||{ev:X.E[j-1]?X.E[j-1].ev:50,best:null,ex:{}};
   if(X.k===j||X.k===j+1)rvXShow();renderList();draw();
   if(e&&j>0&&X.E[j-1]){/* the grade is on screen; a special label may follow */
    let t=null;try{t=await rvTagOne(eg,X.P[j-1],X.b+j-1+startPly,X.M[j-1],X.E[j-1],e,j>1?X.M[j-2]:X.b>0?RV.MV[X.b-1]:null)}catch(err){}
    if(t&&RV.x===X&&X.E[j]===e&&RV.key===key){e.tag=t;if(X.k===j)rvXShow();renderList();draw()}
   }
  }
 }finally{RV.xbusy=false}
}
/* the move list while a line is shown: the game up to where the line starts, then the line */
function rvListHTML(){
 const X=RV.on&&RV.data&&RV.x;if(!X)return null;
 let h='';
 for(let i=0;i<X.b;i++){const pl=i+startPly;if(pl%2===0)h+='<b>'+((pl>>1)+1)+'.</b>';else if(i===0)h+='<b>'+((pl>>1)+1)+'…</b>';
  const c=RV.data.cls[i];h+='<span class="pl'+(c!=null?rvKls(RV.data.tag[i],c):'')+(X.k===0&&i+1===X.b?' cur':'')+'" data-p="'+(i+1)+'">'+I18N.san(sans[i])+'</span>'}
 h+='<span class="xs" aria-hidden="true"></span>';
 for(let j=0;j<X.M.length;j++){const pl=X.b+j+startPly;if(pl%2===0)h+='<b>'+((pl>>1)+1)+'.</b>';else if(j===0)h+='<b>'+((pl>>1)+1)+'…</b>';
  const e0=X.E[j],e1=X.E[j+1],t=Marks.forced(X.P[j])?'forced':e1&&e1.tag||null,c=e0&&e1?t?0:rvGrade(X.P[j],e0,e1,X.M[j],RV.lab).c:null;
  h+='<span class="pl xl'+(c!=null?rvKls(t,c):'')+(j+1===X.k?' cur':'')+'" data-x="'+(j+1)+'">'+I18N.san(X.S[j])+'</span>'}
 return h;
}
/* captured pieces and material for the line position shown */
function rvStrip(){
 const X=RV.on&&RV.data&&RV.x;if(!X)return null;
 const base=X.b<snaps.length?caps.slice(0,snaps[X.b].c):caps.slice();
 return{b:X.P[X.k].b,caps:base.concat(X.Q.slice(0,X.k).filter(Boolean))};
}
/* the win / draw / loss bar over the board (the DOM element in the top bar); D = RV.advD: {wdl:[white,draw,black] in permille, old} */
function rvWdlBar(D){
 const el=document.getElementById('rvWdl');if(!el)return;
 const on=!!D&&RV.on&&rvAdvOn()&&RV.wdl;
 el.hidden=!on;if(!on){el.textContent='';return}
 const p=D.wdl?D.wdl.map(v=>Math.max(0,v)/10):null;
 if(!p){el.classList.add('old');return}
 el.classList.toggle('old',!!D.old);
 const n=p.map(Math.round),lab=['w','d','b'].map((c,k)=>'<i class="'+c+'" style="width:'+p[k]+'%">'+(p[k]>=11?n[k]+'%':'')+'</i>').join('');
 if(el._h!==lab){el._h=lab;el.innerHTML=lab}
 el.setAttribute('aria-label',tr('White {w}%, draw {d}%, Black {b}%',{w:n[0],d:n[1],b:n[2]}));
}
/* eval bar in the board's left margin, best-move arrow and the grade badge on the moved piece */
function drawRev(){
 if(!RV.on){rvWdlBar(null);return}
 rvWdlBar(rvAdvOn()?RV.advD||{}:null);
 const d=RV.data,cu=RV.cur;
 if(d&&cu){
  if(rvAdvOn())rvAdvBars(RV.advD,cu);
  else{ctx.save();ctx.globalAlpha=cu.ev==null?.45:1;
   rvBar(BARX,P,BARW,8*C,Math.max(0,Math.min(100,cu.ev==null?50:cu.ev))/100);
   ctx.restore()}
 }
 /* with the engine's arrows on, they alone are drawn: they speak of the position on the board, while the green and red
    ones look back at the move just played */
 rvThreatDraw();
 if(rvArrOn()){const A=RV.advArr||[];for(let k=A.length-1;k>=0;k--)arrowAt(A[k].a,'#3a78c2',[1,.7,.5,.35,.25][k])}
 else{
  if(RV.arrow2)arrowAt(RV.arrow2,'#d9392b');
  if(RV.arrow)arrowAt(RV.arrow,'#2e9e5b');
 }
 if(d&&cu&&cu.mv&&(cu.c===0||cu.c>=3||cu.tag==='book')){/* a special label other than Book and Miss has c 0 */
  const c=cu.c,mv=cu.mv,t=dc(mv.tx,mv.ty),cx=P+(t[0]+1)*C-C*.2,cy=P+t[1]*C+C*.2;
  ctx.save();ctx.fillStyle=rvMark(cu.tag,c)[1];ctx.strokeStyle='rgba(255,255,255,.9)';ctx.lineWidth=2;
  ctx.beginPath();ctx.arc(cx,cy,C*.19,0,7);ctx.fill();ctx.stroke();
  ctx.fillStyle='#fff';ctx.font='700 '+Math.round(C*.2)+'px '+(TH.fu||'sans-serif');ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(rvMark(cu.tag,c)[3],cx,cy+1);ctx.restore();
 }
}
/* jump to the next / previous mistake or blunder (either side) */
function rvJump(dir){
 if(rvFFStop(true))return; // pressed again while the moves play: go straight there
 const d=RV.data;if(!d)return;const m=d.cls.length,j0=RV.i-1;
 for(let k=1;k<=m;k++){const j=(((j0+dir*k)%m)+m)%m;if(d.cls[j]>=4){rvStage('walk');rvFFTo(j+1);return}}
}
/* Next/previous mistake does not jump: every move in between plays on the board, one by one and quickly, with the
   piece movement chosen in Settings (shortened), and the last move at its normal pace, where the comment is read.
   The whole replay takes about two seconds (longer for long stretches, never under 70 ms a move). Pressing the
   button again or tapping the board finishes it at once; any other step stops it where it is. */
let rvFF=null;
function rvFFStop(finish){
 const f=rvFF;if(!f)return false;
 clearTimeout(f.t);rvFF=null;ANIM_FAST=0;RV.ff=false;
 if(finish&&RV.on&&curView()!==f.to){RV.ffi=true;try{viewTo(f.to)}finally{RV.ffi=false}}
 return true;
}
function rvFFTo(to){
 rvFFStop(false);
 const from=curView(),n=Math.abs(to-from);
 if(n<=1){viewTo(to);return}
 const dir=to>from?1:-1,step=Math.max(70,Math.min(240,Math.round(1800/(n-1)))),f={to,t:0};
 rvFF=f;
 const tick=()=>{
  if(rvFF!==f||!RV.on)return;
  const p=curView()+dir,last=p===to;
  ANIM_FAST=last?0:Math.round(step*.85);RV.ff=!last; // the moves in between say nothing
  RV.ffi=true;try{viewTo(p)}finally{RV.ffi=false}
  if(last){rvFF=null;ANIM_FAST=0;RV.ff=false}else f.t=setTimeout(tick,step);
 };
 tick();
}
$r('rvb').onclick=openReview;$r('rvg').onclick=openReview;$r('rvX').onclick=closeReview;
document.querySelectorAll('.rvflip').forEach(b=>b.onclick=flipView);document.querySelectorAll('.rvclose').forEach(b=>b.onclick=closeReview);
/* the walk-through's menu: what can be done with the position, kept off the screen until asked for */
function rvMenu(){
 if(!RV.on||!RV.data)return;
 const items=[],add=(label,icon,run)=>items.push({label,icon,run}),busy=!!(RV.learn||RV.pr);
 if(!busy&&legal(rvPos()).length)add(tr('Practise from here'),'robot',rvPrOpen);
 add(RV.thr?tr('Hide threat'):tr('Show threat'),'alert',rvThrFlip);
 if(!RV.learn)add(rvArrShown()?tr('Hide arrows'):tr('Show arrows'),'target',()=>rvArrSet(!rvArrShown()));
 if(!busy){const you=rvYou();for(const side of you?[you]:['w','b']){const n=rvMistakes(side).length;
  if(n)add((you?tr('Learn from your mistakes'):side==='w'?tr('Learn from White’s mistakes'):tr('Learn from Black’s mistakes'))+' ('+n+')','cap',()=>rvLearnStart(side))}}
 add(tr('Flip board'),'updown',flipView);
 add(tr('Copy PGN'),'copy',()=>{$r('cpg').click();toast(tr('Copied ✓'))});
 add(tr('Save as GIF'),'download',()=>GifExport.exportGame());
 if(!busy)add(tr('Engine and depth'),'sliders',()=>{rvStage('sum');viewTo(0);const e=$r('rvEng');if(e.scrollIntoView)e.scrollIntoView({block:'center'})});
 Hold.open({title:tr('Game review'),items},$r('rvMore'));
}
if($r('rvMore')&&typeof ico==='function'){$r('rvMore').innerHTML=ico('menu');$r('rvMore').onclick=rvMenu}
$r('rvM').onclick=()=>rvJump(1);$r('rvPM').onclick=()=>rvJump(-1);
$r('rvGo').onclick=()=>{rvStage('walk');viewTo(1)};
$r('rvBack').onclick=()=>{if(!rvXBack()){rvStage('sum');viewTo(0)}};
/* press or drag on the graph to move along the game (touch, mouse or pen) */
for(const id of['rvG','rvG2']){const cv=$r(id);let drag=false,last=-1;
 const go=e=>{const b=cv.getBoundingClientRect(),i=Math.max(0,Math.min(RV.POS.length-1,Math.round((e.clientX-b.left)/b.width*(RV.POS.length-1))));
  if(i===last)return;last=i;if(RV.stage!=='walk')rvStage('walk');viewTo(i)};
 cv.addEventListener('pointerdown',e=>{if(e.button)return;drag=true;last=-1;try{cv.setPointerCapture(e.pointerId)}catch(_){}go(e);e.preventDefault()});
 cv.addEventListener('pointermove',e=>{if(drag)go(e)});
 for(const t of['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(t,()=>{drag=false});
}
rvSync();
