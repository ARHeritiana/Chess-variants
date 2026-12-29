/* Opening explorer: browse openings move by move on the board, on any surface.
   Classical: named openings from openings-data.js (lichess chess-openings, CC0) with a short note on the idea (openings-notes.js);
   positions are matched by board, side to move and castling rights, so transpositions find their name.
   Cylinder and Bounce have no opening theory, so there (and once a classical line leaves the book) the built-in engine's
   top moves are shown with evaluations instead. The game in progress is left exactly as it was.
   Loaded after app.js and review.js and shares their globals; it borrows the board through BX (app.js). */
const XP={on:false,m:'flat',P:[],M:[],S:[],k:0,sel:null,tok:0,lm:null,ev:{},saved:null,run:''};
const XP_MS=140,XP_TOP=5,XP_FL='abcdefgh';
const $x=id=>document.getElementById(id);
const xpWith=(m,f)=>{const d=mode;mode=m;try{return f()}finally{mode=d}};
const xpKey=P=>P.b.map(q=>q||'.').join('')+P.t+P.c;
const xpUci=(P,m)=>{const p=P.b[m.fy*8+m.fx],pr=(p==='P'&&m.ty===0)||(p==='p'&&m.ty===7)?(m.pr||'q'):'';return XP_FL[m.fx]+(8-m.fy)+XP_FL[m.tx]+(8-m.ty)+pr};

/* ───── the book: a map from position key to {e: name index or -1, k: [[uci, child key]], n: named lines from here} ───── */
let XB=null;
function xpBook(){
 if(XB||typeof OPEN_DATA==='undefined')return XB;
 XB=new Map();const D=OPEN_DATA;
 /* a UCI move from the book as the app's move object (the book only holds classical moves the app accepted) */
 const mv=(P,u)=>{const fx=XP_FL.indexOf(u[0]),fy=8-u[1],tx=XP_FL.indexOf(u[2]),ty=8-u[3],p=P.b[fy*8+fx],t=p.toLowerCase(),m={fx,fy,tx,ty};
  if(u[4])m.pr=u[4];
  if(t==='k'&&Math.abs(tx-fx)===2)m.k='c';else if(t==='p'&&fx!==tx&&!P.b[ty*8+tx])m.k='e';else if(t==='p'&&Math.abs(ty-fy)===2){m.k='d';m.mx=fx;m.my=(fy+ty)/2}
  return m};
 const walk=(node,P)=>{
  const key=xpKey(P);let g=XB.get(key);if(!g){g={e:-1,k:[],n:0};XB.set(key,g)}
  if(node[1]>=0&&g.e<0)g.e=node[1];
  let n=node[1]>=0?1:0;
  for(let i=2;i<node.length;i++){const ch=node[i],Q=apply(P,mv(P,ch[0])),ck=xpKey(Q);
   n+=walk(ch,Q);if(!g.k.some(x=>x[0]===ch[0]))g.k.push([ch[0],ck])}
  g.n=Math.max(g.n,n);return n};
 walk(D.t,parseFEN(START).s);
 return XB;
}
const xpName=e=>{const r=OPEN_DATA.n[e];return{eco:r[0],name:OPEN_DATA.f[r[1]]+(r[2]?': '+r[2]:'')}};

/* ───── the line on the board ───── */
const xpPos=()=>XP.P[XP.k];
function xpMoves(){const P=xpPos();if(!XP.lm||XP.lm.P!==P)XP.lm={P,L:xpWith(XP.m,()=>legal(P))};return XP.lm.L}
function xpSan(P,m){return xpWith(XP.m,()=>{const L=legal(P),Q=apply(P,m),c=check(Q,Q.t==='w');return san(P,m,L)+(c?(legal(Q).length?'+':'#'):'')})}
function xpReset(m){XP.m=m;XP.P=[parseFEN(START).s];XP.M=[];XP.S=[];XP.k=0;XP.sel=null;XP.lm=null;VANIM=null}
function xpPlay(m){
 const P=xpPos(),p=P.b[m.fy*8+m.fx];XP.sel=null;
 if(((p==='P'&&m.ty===0)||(p==='p'&&m.ty===7))&&!m.pr){if(autoQ)m={...m,pr:'q'};else{askPromo(m,P,xpPush);return}}
 xpPush(m);
}
function xpPush(m){
 if(!XP.on)return;const P=xpPos(),k=XP.k;
 if(k<XP.M.length&&xpUci(P,XP.M[k])===xpUci(P,m)){xpGo(k+1);return}/* the next move of the line: just step forward */
 const sn=xpSan(P,m),Q=xpWith(XP.m,()=>apply(P,m));
 XP.P.length=k+1;XP.M.length=k;XP.S.length=k;
 XP.P.push(Q);XP.M.push(m);XP.S.push(sn);
 xpAnim(P,m,false,k+1);XP.k=k+1;xpAfter();
 if(typeof sfx==='function')sfx(sn.includes('x')?'cap':m.k==='c'?'castle':'move');
}
/* slide the moved piece, as the game and the move browser do (back: the move is taken back) */
function xpAnim(P,m,back,k){
 VANIM=null;if(typeof mkAnim!=='function'||!pieceAnim())return;
 const p=P.b[m.fy*8+m.fx];if(!p)return;
 const cp=m.k==='e'?[m.tx,m.fy]:[m.tx,m.ty],q=back?null:P.b[cp[1]*8+cp[0]];
 VANIM=mkAnim(m,p,q,cp,{back,drop:!back&&dropped});VANIM.xp=k;kick();
}
function xpGo(k){
 if(pend)cancelPromo();
 k=Math.max(0,Math.min(XP.M.length,k));if(k===XP.k)return;
 if(k===XP.k+1)xpAnim(XP.P[XP.k],XP.M[XP.k],false,k);else if(k===XP.k-1)xpAnim(XP.P[k],XP.M[k],true,k);else VANIM=null;
 XP.k=k;XP.sel=null;xpAfter();
}
function xpAfter(){draw();renderList();xpPanel()}

/* ───── what to show for the position: its name, the book moves, or the engine's moves ───── */
function xpInfo(){
 const B=XP.m==='flat'?xpBook():null;let named=null,inBook=!!B,node=null;
 if(B)for(let i=0;i<=XP.k;i++){const g=B.get(xpKey(XP.P[i]));if(!g){if(i===XP.k)inBook=false;continue}if(g.e>=0)named=g.e;if(i===XP.k)node=g}
 if(B&&!node)inBook=false;
 return{named,node,inBook:inBook&&!!node&&node.k.length>0,here:!!node};
}
function xpPanel(){
 if(!XP.on)return;
 if(typeof repXp==='function')repXp();
 const P=xpPos(),I=xpInfo(),card=$x('xpN'),list=$x('xpList'),lb=$x('xpL'),cap=$x('xpCap');
 segSet('xpM',XP.m);
 /* the name card */
 if(XP.m!=='flat'){card.innerHTML='<b>'+tr(MODES[XP.m].name)+'</b><p>'+(XP.k?tr('No opening theory exists on this surface yet. The moves below are the built-in engine\'s choices for this position.'):tr('No opening theory exists on this surface yet, so these are the built-in engine\'s choices for the first move. Tap one to play it.'))+'</p>'}
 else if(I.named!=null){const n=xpName(I.named),note=openNote(n.name);
  card.innerHTML='<div class="xph"><span class="xpe">'+n.eco+'</span><b>'+I18N.opening(n.name)+'</b></div>'+(note?'<p>'+tr(note)+'</p>':'')+(typeof opgButton==='function'?opgButton():'')+(!I.here?'<p class="xpo">'+tr('Out of book: this position is not in the named lines, so the engine\'s moves are shown below.')+'</p>':'')}
 else if(!XP.k)card.innerHTML='<b>'+tr('Starting position')+'</b><p>'+tr('Play a move on the board, or pick one below, to see what it is called and the idea behind it.')+'</p>';
 else card.innerHTML='<b>'+tr('Unnamed position')+'</b><p>'+(I.here?tr('This move order has no name of its own yet. Keep going to reach a named opening.'):tr('Out of book: this position is not in the named lines. The engine\'s moves are below.'))+'</p>';
 /* the moves */
 const over_=!xpMoves().length;
 if(over_){lb.textContent=tr('Moves');list.innerHTML='';cap.textContent=check(P,P.t==='w')?tr('Checkmate.'):tr('Stalemate.');return}
 if(I.inBook){
  lb.textContent=tr('Book moves');
  const L=xpMoves(),B=xpBook(),rows=I.node.k.map(([u,ck])=>{const g=B.get(ck),m=L.find(x=>xpUci(P,x)===u);return m&&{u,m,g}}).filter(Boolean).sort((a,b)=>b.g.n-a.g.n);
  list.innerHTML=rows.map(r=>{const nm=r.g.e>=0?xpName(r.g.e).name:xpBelow(r.g);
   return '<button class="xpr" data-u="'+r.u+'"><b class="xpsan">'+xpNum(XP.k)+I18N.san(xpSan(P,r.m))+'</b><span class="xpnm">'+(nm?I18N.opening(nm):'')+'</span><span class="xpct">'+r.g.n+'</span></button>'}).join('');
  cap.textContent=tr('The number is how many named lines continue after the move; the most studied come first.');
  return}
 lb.textContent=XP.m==='flat'?tr('Engine\'s moves'):tr('Engine\'s top moves');
 xpEngine(P);
}
/* the name most lines below a position lead to, for book moves that have no name of their own */
function xpBelow(g){const B=xpBook();let best=null,seen=new Set();const q=[g];
 while(q.length){const x=q.shift();for(const [,ck] of x.k){if(seen.has(ck))continue;seen.add(ck);const y=B.get(ck);if(!y)continue;if(y.e>=0){if(!best||y.n>best.n)best=y}else if(!best)q.push(y)}}
 if(!best)return '';const n=xpName(best.e).name;return n.split(':')[0]}
const xpNum=k=>(k%2===0?((k>>1)+1)+'. ':((k>>1)+1)+'… ');
const xpFmt=(cp,P)=>{const w=P.t==='w'?cp:-cp;if(Math.abs(w)>=29000)return(w>0?'+':'−')+'M'+Math.max(1,Math.ceil((30000-Math.abs(w))/2));const v=Math.round(w/10)/10;return(v>0?'+':v<0?'−':'')+Math.abs(v).toFixed(1)};

/* the engine's view: every legal move searched briefly (the start positions are precomputed), best first */
async function xpEngine(P){
 const key=XP.m+'|'+xpKey(P),list=$x('xpList'),cap=$x('xpCap'),L=xpMoves(),tok=++XP.tok;
 const show=(rows,done)=>{
  rows=rows.slice().sort((a,b)=>b.v-a.v).slice(0,XP_TOP);
  list.innerHTML=rows.map(r=>'<button class="xpr" data-u="'+r.u+'"><b class="xpsan">'+xpNum(XP.k)+I18N.san(r.san)+'</b><span class="xpnm"></span><span class="xpev">'+xpFmt(r.v,P)+'</span></button>').join('')+(done?'':'<div class="xpbar"><i style="width:'+Math.round(XP.ev[key+'#n']/L.length*100)+'%"></i></div>');
  cap.textContent=done?tr('Evaluations are from White\'s side, in pawns, from a quick look by the built-in engine (deeper thinking can change them).'):tr('The built-in engine is looking at each move…')};
 if(!XP.ev[key]&&!XP.k&&XP.m!=='flat'&&OPEN_DATA.eng&&OPEN_DATA.eng.pos[XP.m])
  XP.ev[key]=OPEN_DATA.eng.pos[XP.m].map(([u,v])=>{const m=L.find(x=>xpUci(P,x)===u);return m&&{u,v,san:xpSan(P,m)}}).filter(Boolean);
 if(XP.ev[key]&&XP.ev[key+'#n']==null){show(XP.ev[key],true);return}
 const out=XP.ev[key+'#p']||(XP.ev[key+'#p']=[]);XP.ev[key+'#n']=XP.ev[key+'#n']||0;show(out,false);
 for(let i=out.length;i<L.length;i++){
  const m=L[i],Q=xpWith(XP.m,()=>apply(P,m)),QL=xpWith(XP.m,()=>legal(Q));let v;
  if(!QL.length)v=xpWith(XP.m,()=>check(Q,Q.t==='w'))?29999:0;
  else{let r=null;try{r=await Eng.searchAsync(XP.m,Q,{ms:XP_MS,maxDepth:64,noise:0})}catch(e){r=null}
   if(tok!==XP.tok||!XP.on){return}/* the user moved on; what was found is kept for when they come back */
   v=r?-r.cp:0}
  out.push({u:xpUci(P,m),v,san:xpSan(P,m)});XP.ev[key+'#n']=out.length;
  if(tok!==XP.tok||!XP.on)return;show(out,false);
 }
 XP.ev[key]=out;delete XP.ev[key+'#n'];delete XP.ev[key+'#p'];
 if(tok===XP.tok&&XP.on)show(out,true);
}

/* ───── open and close ───── */
function xpAllowed(){return !XP.on&&!BX&&!(typeof RP!=='undefined'&&RP.on)&&!(typeof RV!=='undefined'&&RV.on)&&!busy&&!(aiT()&&!over)&&!(net&&!over)}
function xpSync(){const b=$x('xpOpen');if(b){b.disabled=!xpAllowed();
 /* Fischer random has no opening theory: the Openings section leaves the Learn tab */
 const li=b.parentNode,h=typeof sM!=='undefined'&&sM==='frc';li.hidden=h;if(li.previousElementSibling)li.previousElementSibling.hidden=h}
 if(typeof repSync==='function')repSync()}
function openExplorer(){
 if(!xpAllowed())return;
 closeMenu();if(pend)cancelPromo();if(typeof lnClose==='function')lnClose();/* a lesson or drill gives the board back */
 const st=$x('st');XP.saved={txt:st.textContent,cls:st.className,flip:mf};
 XP.on=true;{const m=typeof sM!=='undefined'&&MODES[sM]?sM:mode;xpReset(m==='frc'?'flat':m)}/* there is no Fischer random opening book *//* the surface the player chose to play; the picker stays hidden */sel=null;HINT=null;dragEnd();
 BX={board:xpBoard,get sel(){return XP.sel},set sel(v){XP.sel=v},moves:xpMoves,pos:xpPos,play:xpPlay,list:xpList,strip:xpStrip,nav:xpNav,go:xpNavGo,click:c=>{if(c.dataset.x!=null)xpGo(+c.dataset.x)},close:closeExplorer};
 document.body.classList.add('exm');$x('xp').hidden=false;xpSync();
 if(typeof rvSync==='function')rvSync();
 xpAfter();
}
function closeExplorer(){
 if(!XP.on)return;
 XP.tok++;XP.on=false;XP.sel=null;if(pend)cancelPromo();VANIM=null;BX=null;
 document.body.classList.remove('exm');$x('xp').hidden=true;
 const st=$x('st');st.textContent=XP.saved.txt;st.className=XP.saved.cls;
 tk=Date.now();xpSync();if(typeof rvSync==='function')rvSync();
 viewTo(sans.length);
}
function xpBoard(){
 const k=XP.k,m=k>0?XP.M[k-1]:null,P=xpPos();
 return{s:P,last:m?[m.fx,m.fy,m.tx,m.ty]:null,sel:XP.sel,moves:xpMoves(),mate:!xpMoves().length&&xpWith(XP.m,()=>check(P,P.t==='w')),anim:VANIM&&VANIM.xp===k?VANIM:null,mode:XP.m};
}
function xpList(){
 let h='';
 for(let j=0;j<XP.S.length;j++){if(j%2===0)h+='<b>'+((j>>1)+1)+'.</b>';h+='<span class="pl'+(j+1===XP.k?' cur':'')+'" data-x="'+(j+1)+'">'+I18N.san(XP.S[j])+'</span>'}
 return h||'<span class="mt">'+tr('Moves you try appear here.')+'</span>';
}
function xpStrip(){
 const caps_=[];for(let j=0;j<XP.k;j++){const P=XP.P[j],m=XP.M[j],q=m.k==='e'?(P.t==='w'?'p':'P'):P.b[m.ty*8+m.tx];if(q)caps_.push(q)}
 return{b:xpPos().b,caps:caps_};
}
function xpNav(){const k=XP.k,n=XP.M.length;return[k<=0,k<=0,k>=n,k>=n]}
function xpNavGo(d){xpGo(d==='f'?0:d==='p'?XP.k-1:d==='n'?XP.k+1:XP.M.length)}

/* the menu entry: in the Learn tab when there is one, otherwise at the top of the Library */
{const host=$x('p_learn')||$x('p_lib'),lb=document.createElement('div'),li=document.createElement('div');
 lb.className='lb';lb.textContent=tr('Openings');li.className='list';li.innerHTML='<button id="xpOpen">'+tr('Opening explorer')+'</button>';
 if(host.id==='p_learn'){host.appendChild(lb);host.appendChild(li)}else{host.insertBefore(li,host.firstChild);host.insertBefore(lb,li)}}
$x('xpOpen').onclick=openExplorer;
$x('xpX').onclick=closeExplorer;
$x('xpF').onclick=()=>flipView();
segOn('xpM',v=>{if(v===XP.m)return;XP.run=v;XP.tok++;xpReset(v);xpAfter()});
$x('xpList').addEventListener('click',e=>{const b=e.target.closest('.xpr');if(!b)return;const m=xpMoves().find(x=>xpUci(xpPos(),x)===b.dataset.u);if(m)xpPush(m)});
xpSync();
