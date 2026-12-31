/* Practise from a position of a game review: you take a side, a bot or an engine takes the other. It is played as a line
   of your own (RV.x), so the game reviewed is never touched: every move is judged as in the review, and "Back to review"
   returns to where you were. Loaded after review.js and bots.js, and shares their globals. */
const RVPR_KEY='cos_rvprac';
/* who can play on this board: [id, name, [[level, label]]]; an opponent is written as in app.js (xall1200, m1500, s2000, b3) */
function rvPrKinds(){
 const out=[];
 if(mode==='flat'&&typeof Bots!=='undefined'&&typeof BotBrain!=='undefined')
  for(const k of BotBrain.STYLES){const L=BotBrain.LEVELS.map(l=>[BotBrain.id(k,l),Bots.title(BotBrain.id(k,l))]);out.push(['x'+k,Bots.kind(k),L])}
 if(stdBoard(mode))out.push(['s','Stockfish',SFIDS.map(o=>[o,o==='s3190'?tr('Max'):o.slice(1)])]);
 if(mode==='flat')out.push(['m','Maia',MAIAS.map(o=>[o,o.slice(1)])]);
 out.push(['b',tr('Built-in'),BIDS.map(o=>[o,tr('{n} s a move',{n:o.slice(1)})])]);
 return out;
}
const rvPrKind=(K,id)=>K.find(k=>k[2].some(l=>l[0]===id));
const rvPrName=id=>{const k=rvPrKind(rvPrKinds(),id),l=k&&k[2].find(l=>l[0]===id);return k?(id[0]==='x'?l[1]:k[1]+' '+l[1]):''};
/* the last one chosen, else the bot of the game on screen, else a sensible one for the board */
function rvPrDefault(K){
 let v='';try{v=localStorage[RVPR_KEY]||''}catch(e){}
 return[v,bot,mode==='flat'&&typeof BotBrain!=='undefined'?BotBrain.id('all',1200):'',stdBoard(mode)?'s2000':'b3'].find(id=>id&&rvPrKind(K,id))||'b3';
}
/* "Practise from here", from the menu, and the choice it opens under the board's card: {open, opp, side} */
RV.prSet={open:false,opp:'',side:''};
function rvPrOpen(){
 RV.prSet.open=true;RV.prSet.side=rvPos().t;rvPrPanel();
 const b=$r('rvPr');if(b.scrollIntoView)b.scrollIntoView({block:'nearest'});
}
function rvPrPanel(){
 const box=$r('rvPr');if(!box)return;
 if(RV.learn&&RV.on&&RV.data)return;/* the exercise has its own buttons here */
 box.innerHTML='';box.classList.remove('open');
 if(!RV.on||!RV.data||RV.stage!=='walk'){RV.prSet.open=false;return}
 const mk=(host,tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;host.appendChild(e);return e};
 const button=(host,text,on,fn)=>{const e=mk(host,'button',text,on?'on':'');e.onclick=fn;return e};
 if(RV.pr||!legal(rvPos()).length)return;/* while practising, the button under the board's card goes back */
 const S=RV.prSet;
 if(!S.open)return;/* opened from the menu (rvPrOpen) */
 box.classList.add('open');
 const K=rvPrKinds();if(!rvPrKind(K,S.opp))S.opp=rvPrDefault(K);
 const kind=rvPrKind(K,S.opp),row=mk(box,'div',null,'row rvpr-row');
 const select=(label,list,value,fn)=>{const e=mk(row,'select');e.setAttribute('aria-label',label);for(const[v,t]of list){const o=mk(e,'option',t);o.value=v}e.value=value;e.onchange=()=>fn(e.value)};
 select(tr('Opponent'),K.map(k=>[k[0],k[1]]),kind[0],v=>{
  /* another opponent at about the same strength */
  const to=K.find(k=>k[0]===v),at=kind[2].findIndex(l=>l[0]===S.opp),was=kind[2][at][1];
  const same=v[0]==='x'&&kind[0][0]==='x'?to[2][at]:to[2].find(l=>l[1]===was);
  S.opp=(same||to[2][Math.min(to[2].length-1,v[0]==='x'?6:1)])[0];rvPrPanel()});
 select(tr('Level'),kind[2],S.opp,v=>{S.opp=v;rvPrPanel()});
 const sides=mk(box,'div',null,'sg');
 for(const[v,t]of[['w',tr('You play White')],['b',tr('You play Black')]])button(sides,t,S.side===v,()=>{S.side=v;rvPrPanel()});
 const go=mk(box,'div',null,'sg');
 button(go,tr('Start'),true,()=>rvPrStart(S.opp,S.side));
 button(go,tr('Cancel'),false,()=>{S.open=false;rvPrPanel()});
}
function rvPrStart(opp,side){
 if(!RV.on||!RV.data)return;
 $r('rv').scrollTop=0;/* the card that says who you play is at the top of the panel */
 try{localStorage[RVPR_KEY]=opp}catch(e){}
 RV.prSet.open=false;
 if(!RV.x){const i=Math.min(curView(),RV.POS.length-1);RV.x={b:i,P:[RV.POS[i]],M:[],S:[],Q:[],E:[rvE(i)],k:0}}
 else{const X=RV.x,k=X.k;X.P.length=k+1;X.M.length=X.S.length=X.Q.length=k;X.E.length=k+1}
 /* the best-move arrows are off while you practise, until you ask for them */
 RV.pr={opp,side,arr:false,thinking:null,tok:0};
 rvStage('walk');rvXShow();draw();renderList();rvXEval();rvPrNext();
}
/* the opponent's move from the line's last position, asked of whoever was chosen */
async function rvPrMove(opp,X){
 const P=X.P[X.k],L=legal(P),ply=X.b+X.k+startPly,states=RV.POS.slice(0,X.b+1).concat(X.P.slice(1,X.k+1)).slice(-8);
 let m;
 if(opp[0]==='x')m=(await Bots.pickMove(opp,P,L,states,ply,null,null)).m;
 else if(opp[0]==='m')m=(await Maia.pick(await Maia.load(+opp.slice(1)),states,L)).move;
 else if(opp[0]==='s'){await SF.init();const elo=+opp.slice(1);m=SF.fromUci((await SF.search(SF.toFen(P,ply),{movetime:900,elo:elo>=3190?0:elo})).best)}
 else m=(await Eng.searchAsync(mode,P,{ms:+opp.slice(1)*1000,maxDepth:64,noise:0,hist:states})).move;
 const f=L.find(x=>x.fx===m.fx&&x.fy===m.fy&&x.tx===m.tx&&x.ty===m.ty);
 if(!f)throw new Error('no legal move from '+opp);
 return m.pr?{...f,pr:m.pr}:f;
}
/* if it is the opponent's turn at the end of the line, it moves */
function rvPrNext(){
 const X=RV.x,pr=RV.pr;if(!X||!pr)return;
 const tok=++pr.tok,P=X.P[X.k];pr.thinking=null;
 if(X.k!==X.M.length||P.t===pr.side||!legal(P).length)return;
 pr.thinking=P;rvXShow();
 const t0=Date.now(),stale=()=>RV.pr!==pr||pr.tok!==tok||RV.x!==X||X.P[X.k]!==P;
 rvPrMove(pr.opp,X).catch(e=>{
  if(stale())return null;
  console.warn(e);pr.failed=true;return rvPrMove('b1',X);/* the built-in engine stands in */
 }).then(async m=>{
  await new Promise(r=>setTimeout(r,Math.max(0,500-(Date.now()-t0))));
  if(!m||stale())return;
  pr.thinking=null;rvPlay(m);
 }).catch(e=>{console.error(e);if(!stale()){pr.thinking=null;rvXShow()}});
}
/* above the card of a move: who you are playing, the state of the game, and the verdict on your own last move */
function rvPrHead(X){
 const pr=RV.pr,k=X.k,P=X.P[k];
 let h='<div class="rl xh">'+tr('Practice against <b>{name}</b>. You play {side}.',{name:rvPrName(pr.opp),side:pr.side==='w'?tr('White'):tr('Black')})+'</div>';
 if(pr.failed)h+='<div class="rl dim">'+tr('{name} could not run here: the built-in engine plays instead.',{name:rvPrName(pr.opp)})+'</div>';
 if(!legal(P).length)h+='<div class="rl"><b>'+(!check(P,P.t==='w')?tr('Draw'):P.t===pr.side?tr('You lost'):tr('You won'))+'</b></div>';
 else if(pr.thinking===P)h+='<div class="rl dim">'+tr('{name} is thinking…',{name:rvPrName(pr.opp)})+'</div>';
 /* after the reply, the card below speaks of the opponent's move: keep what was said of yours */
 const j=k-2;
 if(j>=0&&X.P[j].t===pr.side&&X.E[j]&&X.E[j+1]){
  const forced=Marks.forced(X.P[j]),tag=forced?'forced':X.E[j+1].tag||null,g=rvGrade(X.P[j],X.E[j],X.E[j+1],X.M[j],RV.lab),m=rvMark(tag,tag?0:g.c),best=X.E[j].best;
  h+='<div class="rl">'+tr('Your move {mv}',{mv:I18N.san(X.S[j])})+tr(': ')+'<b style="color:'+m[1]+'">'+m[0]+'</b>'+
   (!tag&&g.c>=3&&best&&!sameMv(best,X.M[j])?' · '+tr('best was {mv}',{mv:I18N.san(rvSan(X.P[j],best))}):'')+'</div>';
 }
 return h;
}
