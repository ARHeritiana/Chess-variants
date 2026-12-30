/* Learn from your mistakes, in Game review: each inaccuracy, mistake and blunder of one side is put back on the board,
   and you look for a better move. The engine's best is right; so is any move it grades Good or better. Nothing about the
   game is changed. Loaded after review.js and rv-practice.js, and shares their globals.
   RV.learn = {side, list: the moves (j), i, shown: the answer has been asked for, found: the moves solved, done} */
function rvMistakes(side){
 const d=RV.data;if(!d)return[];
 return d.cls.map((c,j)=>c>=3&&RV.POS[j].t===side&&d.best[j]&&!sameMv(d.best[j],RV.MV[j])?j:-1).filter(j=>j>=0);
}
/* on the summary: one button for your own side, or one for each side when the app cannot tell which you played */
function rvLearnButtons(){
 const box=$r('rvLearnB');if(!box)return;box.innerHTML='';
 if(!RV.on||!RV.data)return;
 const you=rvYou();
 for(const side of you?[you]:['w','b']){
  const n=rvMistakes(side).length;if(!n)continue;
  const b=document.createElement('button');b.type='button';
  b.textContent=(you?tr('Learn from your mistakes'):side==='w'?tr('Learn from White’s mistakes'):tr('Learn from Black’s mistakes'))+' ('+n+')';
  b.onclick=()=>rvLearnStart(side);box.appendChild(b);
 }
}
function rvLearnStart(side){
 const list=rvMistakes(side);if(!list.length)return;
 RV.learn={side,list,i:0,shown:false,found:new Set(),done:false};
 rvStage('walk');rvLearnGo(0);
}
/* to the position before mistake number i */
function rvLearnGo(i){
 const L=RV.learn;if(!L)return;
 L.i=i;L.shown=false;L.done=false;
 rvXOff();viewTo(L.list[i]);
}
function rvLearnStop(){
 if(!RV.learn)return;
 RV.learn=null;rvXOff();rvArrButton();rvStage('sum');viewTo(0);
}
/* how the move tried is judged: '' none yet, 'best', 'good', 'same' (the game's own), 'wait' or 'bad' */
function rvLearnVerdict(j){
 const X=RV.x;if(!X||X.k<1)return'';
 const m=X.M[0];
 if(sameMv(m,RV.data.best[j]))return'best';
 if(sameMv(m,RV.MV[j]))return'same';
 if(!X.E[1])return'wait';
 return rvGrade(RV.POS[j],X.E[0],X.E[1],m,RV.lab).c<=2?'good':'bad';
}
/* draws the card and the buttons of the exercise; false once the board has been taken elsewhere, which ends it */
function rvLearnShow(){
 const L=RV.learn;if(!L)return false;
 const j=L.list[L.i],X=RV.x;
 if(X?X.b!==j||X.k>1:Math.min(curView(),RV.POS.length-1)!==j){RV.learn=null;rvArrButton();return false}
 const P=RV.POS[j],best=RV.data.best[j],pl=j+startPly,num=((pl>>1)+1)+(pl%2?'… ':'. ');
 const bm=I18N.san(rvSan(P,best)),played=I18N.san(sans[j]),mine=X&&X.k?I18N.san(X.S[0]):'';
 const v=L.shown?'':rvLearnVerdict(j),right=v==='best'||v==='good';
 if(right)L.found.add(j);
 const say=L.done?tr('You went through them all: {n} of {total} found.',{n:L.found.size,total:L.list.length})
  :L.shown?tr('The best move was <b>{mv}</b>.',{mv:bm})
  :v==='best'?tr('<b>{mv}</b> is the best move.',{mv:mine})
  :v==='good'?tr('<b>{mv}</b> is good too. The engine’s first choice was <b>{best}</b>.',{mv:mine,best:bm})
  :v==='same'?tr('That is the move played in the game. Look for a better one.')
  :v==='wait'?tr('Checking <b>{mv}</b>…',{mv:mine})
  :v==='bad'?tr('<b>{mv}</b> does not put it right. Try again.',{mv:mine})
  :tr('<b>{mv}</b> was played here. Find a better move.',{mv:num+played});
 rvCard('<div class="rl xh">'+tr('Mistake {i} of {n}',{i:L.i+1,n:L.list.length})+' · '+(P.t==='w'?tr('White to move'):tr('Black to move'))+'</div><div class="rl'+(right?' ok':'')+'">'+say+'</div>');
 $r('st').textContent=tr('Learn from your mistakes');$r('st').className='';
 RV.arrow=L.shown?[best.fx,best.fy,best.tx,best.ty]:null;RV.arrow2=null;RV.advArr=null;
 const e=X&&X.k?X.E[1]:rvE(j);
 RV.cur={ev:e?e.ev:null,txt:e?rvEvS(e,X&&X.k?X.P[1]:P):'…',mv:null,c:-1};
 rvBackBtn();rvArrButton();rvAdvUpdate();rvGraph();
 const box=$r('rvPr');box.innerHTML='';box.classList.add('open');
 const row=document.createElement('div');row.className='sg';box.appendChild(row);
 const button=(t,on,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=t;if(on)b.className='on';b.onclick=fn;row.appendChild(b)};
 const last=L.i===L.list.length-1,next=()=>{if(last){L.done=true;L.shown=false;rvXOff();viewTo(L.list[L.i])}else rvLearnGo(L.i+1)};
 if(L.done)button(tr('Back to the summary'),true,rvLearnStop);
 else{
  if(v==='bad'||v==='same')button(tr('Try again'),true,()=>{rvXOff();viewTo(j)});
  if(!right&&!L.shown)button(tr('Show the move'),false,()=>{L.shown=true;rvXOff();viewTo(j)});
  button(last?tr('Finish'):right||L.shown?tr('Next mistake'):tr('Skip'),right||L.shown,next);
  button(tr('Stop'),false,rvLearnStop);
 }
 draw();
 return true;
}
