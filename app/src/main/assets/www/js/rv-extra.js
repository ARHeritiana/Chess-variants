/* Game review: "Show threat" (what the side that is not to move would do if it moved now) and the time spent on each
   move, where the game has clock times. Loaded after review.js, and shares its globals. */

/* ───── the threat: the engine's move for the other side, as if it were its turn (not while the side to move is in check) ───── */
RV.thr=false;RV.thrC={};RV.thrM=null;RV.thrT=0;
/* the position with the turn handed over, or null when there is no threat to speak of */
function rvThreatPos(P){
 if(!legal(P).length||check(P,P.t==='w'))return null;
 const T={...P,t:P.t==='w'?'b':'w',ep:null};
 return legal(T).length?T:null;
}
function rvThrFlip(){RV.thr=!RV.thr;rvThreatUpdate();draw()}
/* shown only while the threat is on: it names the move, and a tap puts it away (the menu turns it on) */
function rvThreatButton(){
 const box=$r('rvThrT');if(!box)return;box.innerHTML='';
 if(!RV.thr)return;
 const b=document.createElement('button');b.type='button';
 const m=RV.thrM;
 b.textContent=(m?tr('Threat: {mv}',{mv:I18N.san(rvSan(m.P,m.m))}):tr('Threat: none or looking…'))+' \u2715';
 b.className='on';b.onclick=rvThrFlip;box.appendChild(b);
}
function rvThreatUpdate(){
 const t=++RV.thrT;RV.thrM=null;
 if(!RV.on||!RV.data||RV.stage!=='walk'||!RV.thr||RV.ff){rvThreatButton();return}
 const P=rvPos(),T=rvThreatPos(P);
 if(!T){rvThreatButton();return}
 const ply=(RV.x?RV.x.b+RV.x.k:Math.min(curView(),RV.POS.length-1))+startPly,key=mode+'|'+SF.toFen(T,ply);
 const done=m=>{if(t!==RV.thrT||!m)return;RV.thrC[key]=m;RV.thrM={P:T,m};rvThreatButton();draw()};
 if(RV.thrC[key]){done(RV.thrC[key]);return}
 rvThreatButton();
 const ask=stdBoard(mode)?SF.init().then(()=>t===RV.thrT?SF.search(SF.toFen(T,ply),{movetime:500,depth:14}):null).then(r=>r&&r.best&&r.best!=='(none)'?SF.fromUci(r.best):null)
  :Eng.searchAsync(mode,T,{ms:250,maxDepth:64,noise:0}).then(r=>r&&r.move);
 ask.then(done).catch(e=>console.warn(e));
}
function rvThreatDraw(){const m=RV.thr&&RV.stage==='walk'&&RV.thrM;if(m)arrowAt([m.m.fx,m.m.fy,m.m.tx,m.m.ty],'#d9392b')}

/* ───── time spent on each move ───── */
/* seconds spent on each move of the game reviewed (null where unknown), or null when it had no clock */
function rvTimes(){
 const n=RV.MV.length,g=typeof curDb!=='undefined'&&curDb&&typeof GDB!=='undefined'?GDB.get(curDb):null;
 let rem,base,inc;
 if(g){
  const tc=/^(\d+)(?:\+(\d+))?$/.exec(g.tc||'');if(!g.clk)return null;
  rem=g.clk;base=tc?+tc[1]:null;inc=tc?+tc[2]||0:0;
 }else{
  /* a game played here: each snapshot keeps both clocks as they were before its move */
  if(!TCS[tc][0]||snaps.length!==n)return null;
  rem=snaps.map((z,j)=>((snaps[j+1]?snaps[j+1].k:clk)||[])[RV.POS[j].t==='w'?0:1]/1000);
  base=TCS[1][0]*60;inc=TCS[1][1];
 }
 const out=[];
 for(let j=0;j<n;j++){
  const before=j>1?rem[j-2]:base,v=rem[j]==null||before==null?null:before-rem[j]+inc;
  out.push(v==null||!isFinite(v)?null:Math.max(0,v));
 }
 return out.some(v=>v>0)?out:null;
}
const rvSecs=v=>v<60?(v<10?Math.round(v*10)/10:Math.round(v))+' s':Math.floor(v/60)+' min '+Math.round(v%60)+' s';
/* bars, one a move: White's above the line, Black's below */
function rvTimeGraph(){
 const box=$r('rvTm');if(!box)return;
 const T=RV.data?rvTimes():null;box.hidden=!T;if(!T){box.innerHTML='';return}
 const max=Math.max(...T.map(v=>v||0),1),n=T.length,W=Math.max(n,20),total=[0,0];
 const bars=T.map((v,j)=>{const sd=RV.POS[j].t==='w'?0:1;if(!v)return'';total[sd]+=v;const h=Math.max(.6,30*v/max);
  return'<rect x="'+(j*(W/n)+.1).toFixed(2)+'" y="'+(sd?31:31-h).toFixed(2)+'" width="'+(W/n*.8).toFixed(2)+'" height="'+h.toFixed(2)+'" class="'+(sd?'tmb':'tmw')+'"/>'}).join('');
 box.innerHTML='<div class="lb">'+tr('Time per move')+'</div><svg viewBox="0 0 '+W+' 62" preserveAspectRatio="none" role="img" aria-label="'+tr('Time per move')+'">'+bars+'<line x1="0" x2="'+W+'" y1="31" y2="31" class="tml"/></svg>'+
  '<div class="rl dim">'+tr('White used {w}, Black {b}. The longest move took {m}.',{w:rvSecs(total[0]),b:rvSecs(total[1]),m:rvSecs(max)})+'</div>';
 box.querySelector('svg').onclick=e=>{const b=e.currentTarget.getBoundingClientRect(),j=Math.min(n-1,Math.max(0,Math.floor((e.clientX-b.left)/b.width*n)));rvStage('walk');viewTo(j+1)};
}
