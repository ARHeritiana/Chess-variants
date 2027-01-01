/* Learn: step-by-step lessons and endgame drills (content in learn-data.js), opened from the Learn tab.
   A lesson or drill has its own position, surface and input; the game in progress is left exactly as it was (its clock pauses)
   and comes back when Learn closes. The board's renderer and input go through small hooks in app.js (lnBoard, lnIn, drawLn).
   Loaded after app.js and review.js and shares their globals. Progress is kept on this device only (localStorage cos_learn). */
const LN={on:false,kind:null,it:null,idx:0,i:0,s:null,m:'flat',side:'w',sel:null,busy:false,anim:null,last:null,arrow:null,marks:null,hl:null,
 tok:0,lm:null,solved:false,fin:false,hint:0,msg:'',tone:'',
 past:[],help:0,res:null,ev:null,d0:0,oq0:0,back:null};
const $l=id=>document.getElementById(id);
let LP={l:{},d:{}};
try{const v=JSON.parse(localStorage.getItem('cos_learn')||'null');if(v&&v.l&&v.d)LP=v}catch(e){}
function lnSave(){try{localStorage.setItem('cos_learn',JSON.stringify(LP))}catch(e){}}
const LFL='abcdefgh',lnSq=(x,y)=>LFL[x]+(8-y),lnXY=q=>[LFL.indexOf(q[0]),8-+q[1]],lnU=m=>lnSq(m.fx,m.fy)+lnSq(m.tx,m.ty)+(m.pr||'');
const lnA=u=>{const a=lnXY(u),b=lnXY(u.slice(2));return[a[0],a[1],b[0],b[1]]};
/* the app's rules read the global surface (mode): run them under the lesson's surface without touching the game's */
function withM(md,fn){const m0=mode;mode=md;try{return fn()}finally{mode=m0}}
const lnLegal=P=>withM(LN.m,()=>legal(P)),lnCheck=P=>withM(LN.m,()=>check(P,P.t==='w'));
const lnSAN=(P,m)=>{const L=lnLegal(P),Q=apply(P,m),ck=lnCheck(Q);return san(P,m,L)+(ck?(lnLegal(Q).length?'+':'#'):'')};
const NM={flat:tr('Standard')},mName=k=>NM[k]||(MODES[k]&&tr(MODES[k].name))||k;
const STAR=n=>'★'.repeat(n)+'☆'.repeat(3-n);

/* ───────── hooks used by app.js ───────── */
function lnIn(){return LN.on&&!LN.busy&&!!LN.s&&!pend&&(LN.kind==='drill'?!LN.res&&LN.s.t===LN.side:lnTask()&&!LN.solved)}
function lnMoves(){const P=LN.s;if(!LN.lm||LN.lm.P!==P)LN.lm={P,L:lnLegal(P)};return LN.lm.L}
function lnFlip(){return LN.on?(LN.side==='b')!==mf:null}
function lnBoard(){
 if(!LN.on||!LN.s)return null;
 const A=LN.anim;
 if(A){const t=now();if(!A.landed&&t>=A.t0+A.md){A.landed=true;landFx(A)}if(t>=A.t0+A.dur)LN.anim=null}
 return{s:LN.s,last:LN.last,sel:LN.sel,moves:lnIn()?lnMoves():[],mate:false,anim:LN.anim,mode:LN.m,nofp:true};
}
function drawLn(){
 if(!LN.on||!TH)return;
 const AC=a=>'rgba('+TH.pal.hrgb+','+a+')',ring=q=>{const d=dc(q[0],q[1]);ctx.save();ctx.strokeStyle=AC(.95);ctx.lineWidth=4;ctx.strokeRect(P+d[0]*C+3,P+d[1]*C+3,C-6,C-6);ctx.restore()};
 if(LN.hl)LN.hl.forEach(ring);
 if(LN.marks){ring(LN.marks.from);for(const t of LN.marks.to){const d=dc(t[0],t[1]);hintMark(P+(d[0]+.5)*C,P+(d[1]+.5)*C,t[2],TH.v.hint,AC)}}
 if(LN.arrow)arrowAt(LN.arrow,TH.pal.b||'#2e9e5b');
}

/* ───────── menu: the Learn tab ───────── */
function lnAllowed(){return !busy&&!(aiT()&&!over)&&!(net&&!over)}
function lnRow(host,title,sub,right,fn,off){
 const b=document.createElement('button');b.className='lnr';b.disabled=!!off;
 b.innerHTML='<span class="lnrt"><b></b><small></small></span><span class="lnrs"></span>';
 b.querySelector('b').textContent=title;b.querySelector('small').textContent=sub;b.querySelector('.lnrs').textContent=right;
 b.onclick=fn;host.appendChild(b);
}
function lnList(){
 const L=$l('lnL'),T=$l('lnTr'),D=$l('lnD'),V=$l('lnV');if(!L)return;
 if(typeof xpSync==='function')xpSync();/* the Openings section follows the board too */
 const off=!lnAllowed();L.innerHTML='';if(T)T.innerHTML='';D.innerHTML='';V.innerHTML='';
/* only what fits the player's choice (Classical, or the one variant picked in the Play tab) */
 const w=typeof sM!=='undefined'&&MODES[sM]?sM:'flat';
 LEARN.lessons.forEach((x,i)=>{if(x.m!==w)return;const p=LP.l[x.id]||{},n=x.steps.length;
  lnRow(x.group==='traps'&&T?T:L,tr(x.title),tr('{n} steps',{n}),p.done?tr('Done ✓'):p.i>0?tr('{i} of {n}',{i:p.i+1,n}):'',()=>lnOpen('lesson',i),off)});
 LEARN.drills.forEach((x,i)=>{if(x.m!==w)return;const p=LP.d[x.id]||{};
  lnRow(D,tr(x.title),lnGoalTxt(x),p.stars?STAR(p.stars):'',()=>lnOpen('drill',i),off)});
 V.hidden=true;
 /* three groups fold away under their titles: Lessons, Openings (the opening tools and the traps) and Drills (the
    coordinates drill and the endgames). A group with nothing for this board is left out altogether. */
 const group=(H,n,any)=>{const d=H&&H.closest('details');if(!d)return;d.hidden=!any;d.querySelector('summary small').textContent=n||''};
 const traps=T?T.childElementCount:0,coords=$l('cdOpen')?1:0;
 const ldone=LEARN.lessons.filter(x=>x.m===w&&x.group!=='traps'&&(LP.l[x.id]||{}).done).length,lall=L.childElementCount;
 group(L,ldone?tr('{i} of {n}',{i:ldone,n:lall}):lall,lall);
 {const ld=L.closest('details');if(ld&&ldone&&ldone>=lall&&!lnList._seen)ld.open=false;lnList._seen=1}/* all lessons done: fold them away the first time only */
 group(T,'',traps||w!=='frc');
 group(D,D.childElementCount+coords,D.childElementCount+coords);
 for(const H of[T,D]){const lb=H&&H.previousElementSibling;if(lb&&lb.classList.contains('lb'))lb.hidden=!H.childElementCount}
 /* a board without lessons must not leave the tab as closed headings only: open the first group there is */
 const shown=[L,T,D].map(H=>H&&H.closest('details')).filter(d=>d&&!d.hidden);
 if(L.closest&&L.closest('details')&&L.closest('details').hidden&&shown.length&&!shown.some(d=>d.open))shown[0].open=true;
 const none=!L.childElementCount&&!D.childElementCount&&!(T&&T.childElementCount);
 $l('lnMsg').textContent=none?tr('Lessons and endgame drills are only on the Standard board for now.'):off?(net&&!over?tr('Learn opens after the game on two devices ends.'):tr('Learn opens once the computer has made its move.')):'';
 if(typeof Bots!=='undefined')Bots.learnShown();
}
const lnGoalTxt=x=>x.goal==='mate'?tr('Checkmate in {n} moves or fewer for three stars',{n:x.par}):x.goal==='promote'?tr('Make a queen'):tr('Hold the draw');

/* ───────── open, close ───────── */
function lnOpen(kind,idx){
 if(!LN.on&&!lnAllowed())return;
 closeMenu();if(typeof RV!=='undefined'&&RV.on)closeReview();if(typeof BX!=='undefined'&&BX&&BX.close)BX.close();if(pend)cancelPromo();
 lnStop();if(typeof Voice!=='undefined')Voice.stop();sel=null;HINT=null;dragEnd();
 const it=kind==='lesson'?LEARN.lessons[idx]:LEARN.drills[idx];
 Object.assign(LN,{on:true,kind,it,idx,m:it.m,res:null,fin:false,help:0,back:null});
 document.body.classList.add('lnm');$l('ln').hidden=false;
 if(kind==='lesson'){const p=LP.l[it.id]||{};lnStep(p.done?0:Math.min(p.i||0,it.steps.length-1))}else lnDrill();
}
function lnStop(){LN.tok++;if(LN.busy){if(LN.m==='flat'&&typeof SF!=='undefined')SF.stop();if(Eng.cancel)Eng.cancel()}LN.busy=false;LN.anim=null}
function lnClose(){
 if(!LN.on)return;
 lnStop();if(pend)cancelPromo();
 Object.assign(LN,{on:false,s:null,sel:null,arrow:null,marks:null,hl:null,lm:null});
 document.body.classList.remove('lnm');$l('ln').hidden=true;
 tk=Date.now();draw();
}
/* closed by the player (Close, Back, Escape, Done): return to the screen the lesson was opened from, if it asked for that */
function lnQuit(){const b=LN.on&&LN.back;lnClose();LN.back=null;if(b)b()}
function lnSet(s0){LN.s=s0;LN.lm=null;LN.sel=null}
function lnSay(t,tone){LN.msg=t||'';LN.tone=tone||''}

/* ───────── moves on the lesson board: animation and sound ───────── */
function lnPlay(P,m,o){
 o=o||{};const p=P.b[m.fy*8+m.fx],cp=m.k==='e'?P.ep.pawn:[m.tx,m.ty],q=m.k==='e'?(P.t==='w'?'p':'P'):P.b[m.ty*8+m.tx],Q=apply(P,m);
 LN.anim=null;let d=0;
 if(animOn&&TH){LN.anim=mkAnim(m,p,q,cp,{drop:o.drop});d=LN.anim.md;kick()}
 if(!o.quiet){const ck=lnCheck(Q),L2=lnLegal(Q),kd=m.pr?'promo':m.k==='c'?'castle':q?'cap':'move';
  setTimeout(()=>{if(!LN.on)return;if(!L2.length)sfx(ck?'mate':'draw');else{sfx(kd);if(ck)setTimeout(()=>sfx('check'),140)}},d*.85)}
 lnSet(Q);LN.last=[m.fx,m.fy,m.tx,m.ty];
 return d;
}
function lnUndoAnim(P,m){/* the move m (played from P) slides back to its square */
 LN.anim=null;if(animOn&&TH){LN.anim=mkAnim(m,P.b[m.fy*8+m.fx],null,[m.tx,m.ty],{back:true});kick()}
 lnSet(P);LN.last=null;
}
function lnFind(P,u){const a=lnXY(u),b=lnXY(u.slice(2)),m=lnLegal(P).find(x=>x.fx===a[0]&&x.fy===a[1]&&x.tx===b[0]&&x.ty===b[1]);return m?(u[4]?{...m,pr:u[4]}:m):null}
function lnTry(m){
 if(!lnIn())return;
 const p=LN.s.b[m.fy*8+m.fx];LN.sel=null;LN.arrow=null;
 if(((p==='P'&&m.ty===0)||(p==='p'&&m.ty===7))&&!m.pr){
  if(LN.kind==='drill'&&autoQ)m={...m,pr:'q'};else{const d=dropped;askPromo(m,LN.s,mm=>{dropped=d;try{lnTry(mm)}finally{dropped=false}});return}
 }
 if(LN.kind==='lesson')lnLessonMove(m);else lnDrillMove(m);
}

/* ───────── lessons ───────── */
const lnStepO=()=>LN.it.steps[LN.i],lnTask=()=>{const st=LN.kind==='lesson'&&LN.it&&lnStepO();return !!st&&!!(st.ok||st.goal)};
const PRAISE=[tr('Correct.'),tr('Well done.'),tr('Exactly.'),tr('That’s it.'),tr('Right.')];
function lnStep(i){
 LN.tok++;LN.busy=false;LN.anim=null;
 const it=LN.it,st=it.steps[i];LN.i=i;LN.fin=false;LN.hint=0;
 const p=parseFEN(st.fen);lnSet(p.s);LN.side=p.s.t;LN.last=st.last?lnA(st.last):null;
 LN.solved=!(st.ok||st.goal);LN.arrow=st.arrow?lnA(st.arrow):null;LN.hl=st.hl?st.hl.map(lnXY):null;LN.marks=null;
 if(st.show){const f=lnXY(st.show),P=LN.s;LN.marks={from:f,to:lnLegal(P).filter(m=>m.fx===f[0]&&m.fy===f[1]).map(m=>[m.tx,m.ty,!!(P.b[m.ty*8+m.tx]||m.k==='e')])}}
 lnSay('');
 const pr=LP.l[it.id]||(LP.l[it.id]={});if(!(pr.i>=i))pr.i=i;lnSave();
 lnRender();draw();
}
function lnSolution(P,st){
 if(st.ok)return lnFind(P,st.ok[0]);
 for(const m of lnLegal(P)){const mm=m.pr===undefined&&((P.b[m.fy*8+m.fx]==='P'&&m.ty===0)||(P.b[m.fy*8+m.fx]==='p'&&m.ty===7))?{...m,pr:'q'}:m,Q=apply(P,mm),ck=lnCheck(Q);
  if(st.goal==='check'?ck:ck&&!lnLegal(Q).length)return mm}
 return null;
}
function lnLessonMove(m){
 const st=lnStepO(),P=LN.s,u=lnU(m),Q=apply(P,m),ck=lnCheck(Q),L2=lnLegal(Q),mt=ck&&!L2.length,sm=!ck&&!L2.length;
 const good=st.ok?st.ok.includes(u):st.goal==='mate'?mt:ck;
 const d=lnPlay(P,m,{drop:dropped});LN.marks=null;LN.hl=null;
 if(good){
  LN.solved=true;lnSay(st.done&&tr(st.done)||(st.goal==='mate'?tr('Checkmate. '):'')+PRAISE[(LN.i+LN.idx)%PRAISE.length],'ok');
  if(st.reply){const tok=LN.tok,r=lnFind(LN.s,st.reply);if(r){LN.busy=true;setTimeout(()=>{if(tok!==LN.tok)return;LN.busy=false;lnPlay(LN.s,r);lnRender();draw()},d+450)}}
  lnRender();draw();return;
 }
 let w=st.no&&st.no[u];
 if(!w){
  if(st.goal==='mate'){
   if(sm)w=tr('That’s stalemate: the other side has no legal move but is not in check, so the game is a draw.');
   else if(ck)w=tr('That’s check, but not mate: {mv} gets out of it.',{mv:I18N.san(lnSAN(Q,L2[0]))});
   else w=tr('That doesn’t give check, so it can’t be mate.');
  }else if(st.goal==='check')w=tr('That doesn’t give check.');
  else w=st.wrong&&tr(st.wrong)||tr('Not quite.');
 }
 lnSay(w+' '+tr('Try again.'),'bad');LN.busy=true;lnRender();draw();
 const tok=LN.tok;setTimeout(()=>{if(tok!==LN.tok)return;LN.busy=false;lnUndoAnim(P,m);if(st.last)LN.last=lnA(st.last);lnRender();draw()},d+1300);
}
function lnLessonHint(){
 const st=lnStepO();if(LN.solved||LN.busy)return;
 const m=lnSolution(LN.s,st);if(!m)return;
 LN.hint++;
 if(LN.hint===1){LN.hl=[[m.fx,m.fy]];LN.arrow=null;lnSay(tr('Look at the highlighted piece.'),'')}
 else{LN.hl=null;LN.arrow=[m.fx,m.fy,m.tx,m.ty];lnSay(tr('Play the move the arrow shows.')+(m.pr&&m.pr!=='q'?' '+{n:tr('Promote to a knight.'),r:tr('Promote to a rook.'),b:tr('Promote to a bishop.')}[m.pr]:''),'')}
 lnRender();draw();
}
function lnNext(){
 const it=LN.it;
 if(LN.fin&&LN.back){lnQuit();return}
 if(LN.fin){const n=LN.idx+1;if(n<LEARN.lessons.length)lnOpen('lesson',n);else lnClose();return}
 if(!LN.solved)return;
 if(LN.i+1<it.steps.length){lnStep(LN.i+1);return}
 const pr=LP.l[it.id]||(LP.l[it.id]={});pr.done=true;pr.i=0;lnSave();
 LN.fin=true;LN.tok++;sfx('promo');
 const nx=LEARN.lessons[LN.idx+1];
 lnSay(tr('Lesson complete.')+' '+(nx?tr('Next up: {title}.',{title:tr(nx.title)}):tr('That was the last lesson. Try the endgame drills next.')),'ok');
 lnRender();
}

/* ───────── endgame drills ───────── */
const VAL={q:9,r:5,b:3,n:3};
function lnMat(P,w){let n=0;for(const p of P.b)if(p&&(p<'a')===w)n+=VAL[p.toLowerCase()]||0;return n}
const lnDiff=(P,w)=>lnMat(P,w)-lnMat(P,!w),lnPawns=(P,w)=>P.b.filter(p=>p===(w?'P':'p')).length;
const lnKey=P=>P.b.map(p=>p||'.').join('')+P.t+P.c+(P.ep?P.ep.sq.join():'-');
function lnDrill(){
 LN.tok++;LN.busy=false;LN.anim=null;
 const it=LN.it,p=parseFEN(it.fen);lnSet(p.s);LN.side=p.s.t;LN.last=null;LN.arrow=null;LN.hl=null;LN.marks=null;
 LN.past=[];LN.res=null;LN.help=0;LN.ev=null;LN.d0=lnDiff(p.s,LN.side==='w');LN.oq0=p.s.b.filter(q=>q===(LN.side==='w'?'q':'Q')).length;
 lnSay('');lnRender();draw();
}
const lnMoved=()=>LN.past.filter(P=>P.t===LN.side).length;
function lnDrillMove(m){
 const P=LN.s;LN.past.push(P);const d=lnPlay(P,m,{drop:dropped});lnSay('');
 if(!lnJudge())lnReply(d);
 lnRender();draw();
}
/* the computer's answer: Stockfish on the classical board, the built-in engine on the other surfaces */
async function lnSearch(P,ms){
 if(LN.m==='flat'&&typeof SF!=='undefined'){
  try{await SF.init();const r=await SF.search(SF.toFen(P,0),{movetime:ms});if(r&&r.best&&r.best!=='(none)')return{move:SF.fromUci(r.best),cp:r.cp,mate:r.mate}}catch(e){if(e&&e.message==='cancelled')throw e}
 }
 const r=await Eng.searchAsync(LN.m,P,{ms,maxDepth:64,noise:0,hist:LN.past});
 return r&&{move:r.move,cp:r.cp,mate:null};
}
async function lnReply(delay){
 const tok=++LN.tok,P=LN.s;LN.busy=true;
 const t0=now();let r=null;
 try{r=await lnSearch(P,650)}catch(e){r=null}
 if(tok!==LN.tok||LN.s!==P)return;
 let m=r&&r.move&&lnLegal(P).find(x=>x.fx===r.move.fx&&x.fy===r.move.fy&&x.tx===r.move.tx&&x.ty===r.move.ty);
 if(!m)m=lnLegal(P)[0];
 if(m&&m.pr===undefined&&((P.b[m.fy*8+m.fx]==='P'&&m.ty===0)||(P.b[m.fy*8+m.fx]==='p'&&m.ty===7)))m={...m,pr:(r&&r.move&&r.move.pr)||'q'};
 LN.ev=r;
 const wait=Math.max(0,delay+220-(now()-t0));
 setTimeout(()=>{if(tok!==LN.tok)return;LN.busy=false;LN.past.push(P);lnPlay(P,m);lnJudge();lnRender();draw()},wait);
}
/* after each half-move: is the drill won, lost, or still going? */
function lnJudge(){
 const it=LN.it,Q=LN.s,lw=LN.side==='w',mine=Q.t===LN.side,L=lnLegal(Q),ck=lnCheck(Q),n=lnMoved(),hold=it.goal==='hold';
 const rep=LN.past.filter(P=>lnKey(P)===lnKey(Q)).length+1,ins=withM(LN.m,()=>insuffB(Q.b));
 let drawWhy=!L.length&&!ck?tr('stalemate'):ins?tr('insufficient material'):rep>=3?tr('repetition'):Q.hm>=100?tr('the fifty-move rule'):'';
 if(!L.length&&ck)return mine?lnEnd(false,tr('You were checkmated.')):lnEnd(true,hold?tr('Checkmate! You even won it.'):I18N.tn(n,'Checkmate in {n} move.','Checkmate in {n} moves.'));
 if(drawWhy)return lnEnd(hold,hold?tr('Draw by {why}. You held it.',{why:drawWhy}):tr('Draw by {why}, so the win slipped away.',{why:drawWhy}));
 if(it.goal==='promote'){
  if(mine&&lnDiff(Q,lw)>LN.d0)return lnEnd(true,I18N.tn(n,'You promoted and kept the new piece, in {n} move.','You promoted and kept the new piece, in {n} moves.'));
  if(!lnPawns(Q,lw)&&lnDiff(Q,lw)<=LN.d0)return lnEnd(false,tr('Your pawn is gone, so there is nothing left to promote.'));
 }
 if(hold&&!mine&&lnDiff(Q,!lw)>-LN.d0){const op=lw?'b':'w',nq=Q.b.filter(p=>p===(lw?'q':'Q')).length>LN.oq0;
  return lnEnd(false,nq?(op==='b'?tr('Black made a new queen.'):tr('White made a new queen.')):(op==='b'?tr('Black is ahead in material now, and that wins here.'):tr('White is ahead in material now, and that wins here.')))}
 if(!hold&&mine&&n>=it.limit)return lnEnd(false,tr('That was your {n}th move, the limit for this drill.',{n:it.limit}));
 if(hold&&!mine&&n>=it.limit){lnFinalEval();return true}
 return false;
}
/* a hold drill that reached its move limit: held if the computer no longer sees a win */
async function lnFinalEval(){
 const tok=++LN.tok,P=LN.s;LN.busy=true;lnRender();
 let r=null;try{r=await lnSearch(P,900)}catch(e){r=null}
 if(tok!==LN.tok)return;LN.busy=false;
 const lost=r&&(r.mate!=null?r.mate>0:r.cp>250);
 lnEnd(!lost,lost?tr('You lasted {n} moves, but the position is now lost.',{n:LN.it.limit}):tr('You held it for {n} moves.',{n:LN.it.limit}));
 lnRender();draw();
}
function lnEnd(won,why){
 const it=LN.it,n=lnMoved();let st=0;
 if(won){
  st=it.goal==='mate'?(LN.help===0&&n<=it.par+2?3:n<=it.par*2?2:1):(LN.help===0?3:LN.help<=2?2:1);
  const p=LP.d[it.id]||(LP.d[it.id]={});p.won=true;if(!(p.stars>=st))p.stars=st;if(it.goal==='mate'&&!(p.best<=n))p.best=n;lnSave();
  setTimeout(()=>{if(LN.on&&LN.res)sfx('promo')},400);
 }
 LN.res={won,why,stars:st};
 lnSay(why+(won?' '+STAR(st):''),won?'ok':'bad');
 return true;
}
function lnTakeBack(){
 if(LN.busy||!LN.past.length)return;
 lnStop();
 let k=LN.past.length-1;while(k>0&&LN.past[k].t!==LN.side)k--;
 if(LN.past[k].t!==LN.side)return;
 const P=LN.past[k];LN.past.length=k;
 lnSet(P);LN.last=null;LN.res=null;LN.arrow=null;LN.help++;lnSay(tr('Move taken back.'),'');lnRender();draw();
}
async function lnDrillHint(){
 if(LN.busy||LN.res||LN.s.t!==LN.side)return;
 const tok=++LN.tok,P=LN.s;LN.busy=true;LN.help++;lnSay(tr('Thinking…'),'');lnRender();
 let r=null;try{r=await lnSearch(P,900)}catch(e){r=null}
 if(tok!==LN.tok||LN.s!==P)return;
 LN.busy=false;
 const m=r&&r.move;
 if(m){LN.arrow=[m.fx,m.fy,m.tx,m.ty];lnSay(LN.help===1&&LN.it.tip?tr(LN.it.tip):tr('Try the move the arrow shows.'),'')}else lnSay(tr('No hint right now.'),'');
 lnRender();draw();
}

/* ───────── the panel under the board ───────── */
function lnRender(){
 if(!LN.on)return;
 const it=LN.it,L=LN.kind==='lesson',btn=(id,t,off,main)=>{const b=$l(id);b.textContent=t;b.disabled=!!off;b.classList.toggle('main',!!main)};
 $l('lnT').textContent=tr(it.title);
 const c=$l('lnC');c.innerHTML='';const tx=document.createElement('div'),fb=document.createElement('div'),put=(el,t)=>{if(typeof fmtText==='function')el.innerHTML=fmtText(t);else el.textContent=t};fb.className='lnf'+(LN.tone?' '+LN.tone:'');
 if(L){
  const n=it.steps.length,st=lnStepO();
  $l('lnS').textContent=mName(it.m)+' · '+tr('step {i} of {n}',{i:LN.i+1,n});
  $l('lnBar').style.width=((LN.fin?n:LN.i+(LN.solved?1:0))/n*100)+'%';
  put(tx,LN.fin?'':tr(st.t));
  btn('lnA',tr('Back'),LN.i===0&&!LN.fin);
  btn('lnB',tr('Hint'),LN.fin||LN.solved||LN.busy||!lnTask());
  btn('lnR',tr('Retry'),LN.fin||!lnTask()||(!LN.solved&&!LN.last)||LN.busy);
  btn('lnN',LN.fin?(!LN.back&&LEARN.lessons[LN.idx+1]?tr('Next'):tr('Done')):LN.i+1<n?tr('Next'):tr('Finish'),!LN.fin&&(!LN.solved||LN.busy),true);
 }else{
  const n=lnMoved(),you=LN.side==='w'?tr('White'):tr('Black');
  $l('lnS').textContent=mName(it.m)+' · '+tr('you play {side}',{side:you})+(it.goal==='mate'?' · '+tr('par {n}',{n:it.par}):'');
  $l('lnBar').style.width=Math.min(100,n/it.limit*100)+'%';
  put(tx,tr(it.t));
  const s2=document.createElement('p');s2.className='lns';
  s2.textContent=LN.res?'':LN.busy?(LN.s.t===LN.side?tr('Looking for a good move…'):tr('The computer is thinking…')):tr('Your move · {n} of {limit} moves played',{n,limit:it.limit});
  if(!LN.msg||LN.msg===tr('Thinking…'))fb.textContent='';
  c.appendChild(tx);c.appendChild(s2);
  btn('lnA',tr('Undo'),LN.busy||!LN.past.some(P=>P.t===LN.side));
  btn('lnB',tr('Hint'),LN.busy||!!LN.res||LN.s.t!==LN.side);
  btn('lnR',LN.res?tr('Retry'):tr('Restart'),!LN.past.length&&!LN.res&&!LN.busy);
  btn('lnN',tr('Next'),false,!!LN.res);
 }
 if(LN.msg&&LN.msg!==tr('Thinking…'))put(fb,LN.msg);
 if(L)c.appendChild(tx);
 if(fb.textContent)c.appendChild(fb);
}
$l('lnX').onclick=lnQuit;
$l('lnA').onclick=()=>{if(LN.kind==='lesson'){if(LN.fin)lnStep(LN.it.steps.length-1);else if(LN.i>0)lnStep(LN.i-1)}else lnTakeBack()};
$l('lnB').onclick=()=>{if(LN.kind==='lesson')lnLessonHint();else lnDrillHint()};
$l('lnR').onclick=()=>{if(LN.kind==='lesson'){if(lnTask())lnStep(LN.i)}else{lnStop();lnDrill()}};
$l('lnN').onclick=()=>{if(LN.kind==='lesson')lnNext();else lnOpen('drill',(LN.idx+1)%LEARN.drills.length)};
/* arrow keys step through a lesson */
function lnKeyStep(d){if(LN.kind!=='lesson')return;if(d<0){if(LN.fin)lnStep(LN.it.steps.length-1);else if(LN.i>0)lnStep(LN.i-1)}else lnNext()}
