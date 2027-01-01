/* Board editor and analysis board, laid out as in the Lichess app. Set up any legal position (pieces, side to move,
   castling, en passant, or a pasted FEN) on any of the app's boards, then analyse it or play from it. The editor holds
   positions that are not legal while they are being built and says what is wrong; only a legal one can be analysed or
   played. Loaded after app.js, games.js, explore.js and hold.js's users; it borrows the board through BX (app.js). The
   game in progress is left exactly as it was until a new one is started from the position. */
const BE={on:false,view:'edit',m:'flat',b:[],t:'w',cr:{K:false,Q:false,k:false,q:false},rf:[7,0,7,0],ep:null,hm:0,fm:1,
 tool:'move',saved:null,drag:null,sheet:null};
const BA={P:[],M:[],S:[],k:0,sel:null,ply:0,tok:0,lm:null,res:{}};
const BA_QUICK=600,BA_DEEP=4000,BA_EACH=140,BA_LINES=3,BA_PLIES=8;
const $be=id=>document.getElementById(id);
const beWith=(m,f)=>{const d=mode;mode=m;try{return f()}finally{mode=d}};
const beEsc=s=>String(s).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
const BE_FILES='abcdefgh',beSq=i=>BE_FILES[i%8]+(8-(i>>3));

/* ───────── the position ───────── */
/* the rook a side's castling right is about (0 K, 1 Q, 2 k, 3 q), or -1 when that castling is not possible */
function beRook(i){
 const w=i<2,short=i%2===0,r=w?56:0,K=w?'K':'k',R=w?'R':'r',b=BE.b;
 if(BE.m!=='frc')return b[r+4]===K&&b[r+(short?7:0)]===R?(short?7:0):-1;
 const kf=b.slice(r,r+8).indexOf(K);if(kf<1||kf>6)return -1;
 const f=BE.rf[i];if(f!=null&&b[r+f]===R&&(short?f>kf:f<kf))return f;
 if(short){for(let x=7;x>kf;x--)if(b[r+x]===R)return x}else for(let x=0;x<kf;x++)if(b[r+x]===R)return x;
 return -1;
}
/* the squares (0 to 63) behind a pawn that could just have moved two and can be taken in passing */
function beEpOptions(){
 const w=BE.t==='w',y=w?3:4,behind=w?2:5,from=w?1:6,out=[];
 for(let x=0;x<8;x++){
  if(BE.b[y*8+x]!==(w?'p':'P')||BE.b[behind*8+x]||BE.b[from*8+x])continue;
  if([-1,1].some(dx=>{const r=beWith(BE.m,()=>step(x,y,dx,0));return r&&BE.b[y*8+r[0]]===(w?'P':'p')}))out.push(behind*8+x);
 }
 return out;
}
/* the app's state for the position on the editor's board; only rights that the pieces still allow */
function beState(){
 let c='';const rf=BE.rf.slice();
 'KQkq'.split('').forEach((k,i)=>{const f=beRook(i);if(f>=0&&BE.cr[k]){c+=k;rf[i]=f}});
 const e=BE.ep!=null&&beEpOptions().includes(BE.ep)?BE.ep:null;
 const st={b:BE.b.slice(),t:BE.t,c,ep:e==null?null:{sq:[e%8,e>>3],pawn:[e%8,BE.t==='w'?3:4]},hm:BE.hm};
 if(BE.m==='frc')st.rf=rf;
 return st;
}
function beFen(){
 const st=beState(),r=[];
 for(let y=0;y<8;y++){let t='',n=0;for(let x=0;x<8;x++){const p=st.b[y*8+x];if(p){if(n)t+=n;n=0;t+=p}else n++}if(n)t+=n;r.push(t)}
 return r.join('/')+' '+st.t+' '+castleField(st)+' '+(st.ep?beSq(st.ep.sq[1]*8+st.ep.sq[0]):'-')+' '+BE.hm+' '+BE.fm;
}
/* A FEN, whole or the pieces alone, read leniently: the editor may hold a position that is not legal. null: not a FEN. */
function beRead(text){
 const m=/^(?:FEN\b\s*[:=]?\s*)?["']?([pnbrqk1-8\/]+)((?:\s+[^\s"']+){0,5})["']?$/i.exec(String(text||'').trim());
 if(!m)return null;
 const rows=m[1].split('/');if(rows.length!==8)return null;const b=[];
 for(const r of rows){let n=0;for(const ch of r){if(ch>='1'&&ch<='8'){for(let i=0;i<+ch;i++)b.push(null);n+=+ch}else if('PNBRQKpnbrqk'.includes(ch)){b.push(ch);n++}else return null}if(n!==8)return null}
 const f=m[2].trim()?m[2].trim().split(/\s+/):[];
 if(f[0]&&!/^[wb]$/.test(f[0]))return null;
 if(f[1]&&!/^(-|[KQkqA-Ha-h]{1,4})$/.test(f[1]))return null;
 return{b,f};
}
function beLoad(text){
 const r=beRead(text);if(!r)return false;
 const [t,c,ep,hm,fm]=r.f;BE.b=r.b;
 if(!t){BE.ep=null;return true}/* pieces only: the rest stays as it was */
 BE.t=t;BE.hm=Math.max(0,parseInt(hm)||0);BE.fm=Math.max(1,parseInt(fm)||1);
 BE.cr={K:false,Q:false,k:false,q:false};BE.rf=[null,null,null,null];
 for(const ch of c||''){
  if(ch==='-')continue;
  const w=ch<'a',row=w?56:0,kf=BE.b.slice(row,row+8).indexOf(w?'K':'k'),u=ch.toUpperCase();
  let i=u==='K'?0:u==='Q'?1:-1;
  if(i<0){const x=u.charCodeAt(0)-65;if(kf<0)continue;i=x>kf?0:1;BE.rf[(w?0:2)+i]=x}
  i+=w?0:2;BE.cr['KQkq'[i]]=true;
 }
 const e=/^([a-h])([36])$/.exec(ep||'');BE.ep=e?(8-+e[2])*8+BE_FILES.indexOf(e[1]):null;
 return true;
}
function beStartPosition(random){
 const n=random?Math.random()*960|0:typeof sN!=='undefined'&&sN!=null?sN:518;
 beLoad(BE.m==='frc'?f960FEN(n):START);
}
function beClear(){BE.b=Array(64).fill(null);BE.cr={K:false,Q:false,k:false,q:false};BE.ep=null;BE.hm=0;BE.fm=1}

/* why the position cannot occur in a game, in words; '' when it can */
function beProblem(){
 const b=BE.b,count=p=>b.filter(c=>c===p).length;
 for(const w of[true,false]){
  const k=count(w?'K':'k');
  if(!k)return w?tr('White has no king.'):tr('Black has no king.');
  if(k>1)return w?tr('White has more than one king.'):tr('Black has more than one king.');
 }
 for(let i=0;i<8;i++)if(/p/i.test(b[i]||'')||/p/i.test(b[56+i]||''))return tr('A pawn cannot stand on the first or last rank.');
 for(const w of[true,false]){
  const mine=p=>count(w?p.toUpperCase():p),pawns=mine('p');
  if(b.filter(c=>c&&(c<'a')===w).length>16)return w?tr('White has more than 16 pieces.'):tr('Black has more than 16 pieces.');
  if(pawns>8)return w?tr('White has more than 8 pawns.'):tr('Black has more than 8 pawns.');
  /* every piece beyond the starting set was once a pawn; two bishops on one colour count, and no board here lets a bishop
     change colour */
  const bishops=[0,0];b.forEach((c,i)=>{if(c===(w?'B':'b'))bishops[(i%8+(i>>3))%2]++});
  const extra=Math.max(0,mine('q')-1)+Math.max(0,mine('r')-2)+Math.max(0,mine('n')-2)+Math.max(0,bishops[0]-1)+Math.max(0,bishops[1]-1);
  if(extra>8-pawns)return w?tr('White has more pieces than its missing pawns could have promoted to.'):tr('Black has more pieces than its missing pawns could have promoted to.');
 }
 const st=beState(),w=st.t==='w';
 return beWith(BE.m,()=>{
  if(check(st,!w)){
   const a=b.indexOf('K'),z=b.indexOf('k');
   if(Math.max(Math.abs(a%8-z%8),Math.abs((a>>3)-(z>>3)))===1)return tr('The two kings cannot stand next to each other.');
   return w?tr('Black is in check, so it must be Black to play.'):tr('White is in check, so it must be White to play.');
  }
  if(!stdBoard(BE.m))return '';
  const king=b.indexOf(w?'K':'k'),by=[];
  b.forEach((p,i)=>{if(p&&(p<'a')!==w&&gen(st,i%8,i>>3,true).some(q=>q[0]===king%8&&q[1]===king>>3))by.push(p.toLowerCase())});
  if(by.length>2||(by.length===2&&by.every(p=>p==='n'||p==='p')))return tr('No move can give this double check.');
  return '';
 });
}
/* a legal position where the game is already over: no move to make, or nothing to mate with */
function beEnd(st,m){
 return beWith(m,()=>{
  if(!legal(st).length)return check(st,st.t==='w')?(st.t==='w'?tr('Checkmate. Black wins.'):tr('Checkmate. White wins.')):tr('Stalemate. Draw.');
  return insuffB(st.b)?tr('Draw: insufficient material.'):'';
 });
}

/* ───────── drawing ───────── */
function beBoard(){return{s:{b:BE.b,t:BE.t,c:'',ep:null,hm:0},last:null,sel:null,moves:[],mate:false,anim:null,mode:BE.m,nofp:true}}
const BE_MOVE='<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/></svg>';
const beName=p=>(p<'a'?{P:tr('White pawn'),N:tr('White knight'),B:tr('White bishop'),R:tr('White rook'),Q:tr('White queen'),K:tr('White king')}:{p:tr('Black pawn'),n:tr('Black knight'),b:tr('Black bishop'),r:tr('Black rook'),q:tr('Black queen'),k:tr('Black king')})[p];
/* the two rows of pieces: the far side's above the board, the near side's below, as the board is turned */
function bePalettes(){
 const near=flipped();
 for(const [id,white] of[['beTop',near],['beBot',!near]]){
  const el=$be(id),key=white+'|'+(TH&&TH.id)+'|'+(TH&&TH.pc&&TH.pc.set);
  if(el._k!==key){
   el._k=key;
   el.innerHTML='<button data-t="move" aria-label="'+tr('Move pieces')+'">'+BE_MOVE+'</button>'+
    (white?'PNBRQK':'pnbrqk').split('').map(p=>'<button data-t="'+p+'" aria-label="'+beName(p)+'"><img alt="" draggable="false" src="'+Pieces.url(p)+'"></button>').join('')+
    '<button data-t="erase" aria-label="'+tr('Remove pieces')+'">'+ico('trash')+'</button>';
  }
  for(const b of el.children){const on=b.dataset.t===BE.tool;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)}
 }
}
/* everything around the editor's board */
function bePanel(){
 if(!BE.on||BE.view!=='edit')return;
 bePalettes();
 const why=beProblem(),el=$be('beMsg');
 let t=why;
 if(!t){const st=beState();t=beEnd(st,BE.m)||(st.t==='w'?tr('White to play'):tr('Black to play'))+(beWith(BE.m,()=>check(st,st.t==='w'))?' · '+tr('in check'):'');if(BE.m!=='flat')t=tr(MODES[BE.m].name)+' · '+t}
 el.textContent=t;el.classList.toggle('bad',!!why);
 const f=$be('beFen');if(document.activeElement!==f)f.value=beFen();
 $be('beAn').disabled=!!why;
}
function beDraw(){draw();bePanel();beSheetDraw()}

/* ───────── touching the board and the pieces ───────── */
/* what is being dragged follows the finger, above it for a touch, as a piece does in a game */
function beGhost(p,e){
 const g=$be('beGhost'),size=cv.getBoundingClientRect().width/S*C*1.15;
 if(!p){g.hidden=true;return}
 if(g._p!==p){g._p=p;g.src=Pieces.url(p)}
 g.hidden=false;g.style.width=g.style.height=size+'px';
 g.style.left=(e.clientX-size/2)+'px';g.style.top=(e.clientY-size*(e.pointerType==='mouse'?.5:1.1))+'px';
}
const beSet=(i,p)=>{if(BE.b[i]!==p){BE.b[i]=p;return true}return false};
const beAt=e=>{const q=sqAt(e);return q?q.y*8+q.x:-1};
function beDragEnd(){
 window.removeEventListener('pointermove',beMove);window.removeEventListener('pointerup',beUp);window.removeEventListener('pointercancel',beCancel);
 BE.drag=null;beGhost(null);
}
/* BX.down: a finger on the board */
function beDown(e){
 if(e.button>0||BE.drag)return;
 const i=beAt(e);if(i<0)return;
 e.preventDefault();
 if(BE.tool==='move'){
  if(!BE.b[i])return;
  BE.drag={kind:'piece',p:BE.b[i],from:i,x:e.clientX,y:e.clientY,id:e.pointerId,on:false};
 }else{
  /* a piece that is already there is taken off again; dragging on paints (or clears) every square passed over */
  const p=BE.tool==='erase'||BE.b[i]===BE.tool?null:BE.tool;
  BE.drag={kind:'paint',p,id:e.pointerId};
  if(beSet(i,p))sfx(p?'move':'cap');
  beDraw();
 }
 beListen();
}
function beListen(){window.addEventListener('pointermove',beMove);window.addEventListener('pointerup',beUp);window.addEventListener('pointercancel',beCancel)}
function beMove(e){
 const d=BE.drag;if(!d||e.pointerId!==d.id)return;
 if(d.kind==='paint'){const i=beAt(e);if(i>=0&&beSet(i,d.p))beDraw();return}
 if(!d.on){
  if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<8)return;
  d.on=true;vib('lift');
  if(d.kind==='piece'){BE.b[d.from]=null;draw()}
 }
 beGhost(d.p,e);
}
function beUp(e){
 const d=BE.drag;if(!d||e.pointerId!==d.id)return;
 beDragEnd();
 if(d.kind==='paint')return;
 if(!d.on)return;
 const i=beAt(e);
 /* a piece dragged off the board is removed */
 if(i>=0){BE.b[i]=d.p;sfx('move')}else sfx('cap');
 if(d.kind==='new')BE.tool='move';
 beDraw();
}
function beCancel(){
 const d=BE.drag;if(!d)return;
 if(d.kind==='piece'&&d.on)BE.b[d.from]=d.p;
 beDragEnd();beDraw();
}
/* the rows of pieces: a tap picks what a tap on the board does, a drag puts that piece down once */
function beRowDown(e){
 const b=e.target.closest('button[data-t]');if(!b||e.button>0||BE.drag)return;
 const t=b.dataset.t;
 BE.tool=t;bePalettes();
 if(t==='move'||t==='erase')return;
 e.preventDefault();
 BE.drag={kind:'new',p:t,x:e.clientX,y:e.clientY,id:e.pointerId,on:false};
 beListen();
}

/* ───────── Menu and Filters ───────── */
function beMenu(){
 const items=[
  {label:tr('Starting position'),icon:'pawn',run:()=>{beStartPosition();beDraw()}},
  {label:tr('Read from a picture'),icon:'upload',run:()=>BoardImage.start()},
  ...(BE.m==='frc'?[{label:tr('Random start position'),icon:'rotate',run:()=>{beStartPosition(true);beDraw()}}]:[]),
  {label:tr('Clear board'),icon:'trash',run:()=>{beClear();beDraw()}},
  {label:tr('Variant')+': '+tr(MODES[BE.m].name),icon:'grid',run:beVariants}];
 if(!beProblem()&&!beEnd(beState(),BE.m))items.push(...beContinue(beFen()));
 Hold.open({title:tr('Board editor'),items});
}
function beVariants(){
 Hold.open({title:tr('Variant'),items:Object.keys(MODES).map(k=>({label:tr(MODES[k].name),icon:'grid',on:k===BE.m,run:()=>{
  if(k===BE.m)return;const was=BE.m;BE.m=k;
  if(k==='frc'||was==='frc'){BE.rf=[null,null,null,null];if(k!=='frc')BE.rf=[7,0,7,0]}
  beDraw();
 }}))});
}
/* the computer to play: the one chosen on the Play tab, when it can play this board */
function beOpponent(){
 let o=sO!=='h'&&sO!=='n'?sO:LAST[engOf(sO)]||'';
 if(!o||o==='n'||o==='h'||oppBanned(BE.m,o))o=stdBoard(BE.m)?'s1500':'b3';
 return o;
}
function beOpponentName(o){
 return o[0]==='x'&&typeof Bots!=='undefined'?Bots.title(o):o[0]==='m'?'Maia '+o.slice(1):o[0]==='s'?'Stockfish '+o.slice(1):tr('Built-in');
}
function beAskColour(fen){
 const turn=fen.split(' ')[1];
 const side=c=>({label:(c==='w'?tr('Play White'):tr('Play Black'))+(c===turn?' · '+tr('to move'):''),icon:'pawn',run:()=>bePlay(fen,'ai',c)});
 Hold.open({title:tr('Play against computer'),sub:beOpponentName(beOpponent()),items:turn==='w'?[side('w'),side('b')]:[side('b'),side('w')]});
}
const beContinue=fen=>[
 {label:tr('Play against computer'),icon:'cpu',run:()=>beAskColour(fen)},
 {label:tr('Play over the board'),icon:'users',run:()=>bePlay(fen,'h')}];
/* a new game from the position, against the computer or two players here; a game in progress is kept in Saved games */
function bePlay(fen,kind,colour){
 if(!BE.on)return;
 const m=BE.m,o=beOpponent();
 beClose();leaveScreens();
 const kept=shelveGame();if(kept===null){toast(FULL);return}
 mode=m;vsAI=kind!=='h';if(vsAI){setOpp(o);side=colour}tc=sT;
 newGame(fen);saveGame();
 if(typeof setWorld==='function'&&sM!==m)setWorld(m);
 if(typeof NAV!=='undefined')NAV.stay();
 closeMenu();sfx('start');
 if(kept)toast(tr('Your unfinished game is kept in Saved games.'));
}

function beSheetClose(){if(!BE.sheet)return false;BE.sheet.remove();BE.sheet=null;return true}
function beFilters(){
 beSheetClose();
 const box=BE.sheet=document.createElement('div');box.id='beSheet';
 box.innerHTML='<div class="hs rv" role="dialog" aria-modal="true" aria-label="'+tr('Filters')+'"><div class="hg" aria-hidden="true"></div>'+
  '<div class="sg" role="group" aria-label="'+tr('Side to move')+'"><button data-turn="w">'+tr('White to play')+'</button><button data-turn="b">'+tr('Black to play')+'</button></div>'+
  '<div class="lb">'+tr('Castling rights')+'</div>'+
  [['KQ',tr('White')],['kq',tr('Black')]].map(([k,n])=>'<div class="becr"><span>'+n+'</span><button data-cr="'+k[0]+'">O-O</button><button data-cr="'+k[1]+'">O-O-O</button></div>').join('')+
  '<div class="lb">'+tr('En passant rights')+'</div><div class="beep" id="beEp"></div></div>';
 box.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!b){if(!e.target.closest('.hs'))beSheetClose();return}
  if(b.dataset.turn){BE.t=b.dataset.turn;BE.ep=null}
  else if(b.dataset.cr)BE.cr[b.dataset.cr]=!BE.cr[b.dataset.cr];
  else if(b.dataset.ep){const i=+b.dataset.ep;BE.ep=BE.ep===i?null:i}
  beDraw();
 });
 document.body.appendChild(box);beSheetDraw();
}
function beSheetDraw(){
 const box=BE.sheet;if(!box)return;
 for(const b of box.querySelectorAll('[data-turn]')){const on=b.dataset.turn===BE.t;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)}
 for(const b of box.querySelectorAll('[data-cr]')){
  const i='KQkq'.indexOf(b.dataset.cr),can=beRook(i)>=0,on=can&&BE.cr[b.dataset.cr];
  b.disabled=!can;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);
 }
 const ep=beEpOptions();
 box.querySelector('#beEp').innerHTML=ep.length?ep.map(i=>'<button data-ep="'+i+'"'+(BE.ep===i?' class="on"':'')+' aria-pressed="'+(BE.ep===i)+'">'+beSq(i)+'</button>').join(''):'<span>'+tr('Not possible in this position.')+'</span>';
}
function beCopy(t){
 try{if(NA)NA.copy(t);else navigator.clipboard.writeText(t)}catch(e){}
 toast(tr('Copied ✓'));
}
function beApplyFen(text){
 if(!beLoad(text)){toast(tr('That is not a FEN.'));return false}
 BE.tool='move';beDraw();return true;
}
async function bePaste(){
 let t;
 try{t=NA&&NA.paste?NA.paste():await navigator.clipboard.readText()}catch(e){toast(tr('Paste is blocked here: long-press the box and choose Paste.'));return}
 if(!t||!String(t).trim()){toast(tr('Nothing to paste: copy a FEN first.'));return}
 if(BE.on&&BE.view==='edit')beApplyFen(String(t).trim());
}

/* ───────── the analysis board ───────── */
const anPos=()=>BA.P[BA.k];
function anMoves(){const P=anPos();if(!BA.lm||BA.lm.P!==P)BA.lm={P,L:beWith(BE.m,()=>legal(P))};return BA.lm.L}
const anSan=(P,m)=>beWith(BE.m,()=>{const L=legal(P),Q=apply(P,m),c=check(Q,Q.t==='w');return san(P,m,L)+(c?(legal(Q).length?'+':'#'):'')});
const beAnFen=()=>{const P=anPos();return SF.toFen(P,BA.ply+BA.k)};
function anPlay(m){
 const P=anPos(),p=P.b[m.fy*8+m.fx];BA.sel=null;
 if(((p==='P'&&m.ty===0)||(p==='p'&&m.ty===7))&&!m.pr){if(autoQ)m={...m,pr:'q'};else{askPromo(m,P,anPush);return}}
 anPush(m);
}
const anSame=(a,b)=>a&&a.fx===b.fx&&a.fy===b.fy&&a.tx===b.tx&&a.ty===b.ty&&(a.pr||'q')===(b.pr||'q');
function anPush(m){
 if(!BE.on||BE.view!=='an')return;
 $be('st').textContent=tr('Analysis board');
 const P=anPos(),k=BA.k;
 if(k<BA.M.length&&anSame(BA.M[k],m)){anGo(k+1);return}
 const sn=anSan(P,m),Q=beWith(BE.m,()=>apply(P,m));
 BA.P.length=k+1;BA.M.length=k;BA.S.length=k;
 BA.P.push(Q);BA.M.push(m);BA.S.push(sn);
 anAnim(P,m,false,k+1);BA.k=k+1;anAfter();
 sfx(sn.includes('x')?'cap':m.k==='c'?'castle':'move');
}
function anAnim(P,m,back,k){
 VANIM=null;if(!pieceAnim())return;
 const p=P.b[m.fy*8+m.fx];if(!p)return;
 const cp=m.k==='e'?[m.tx,m.fy]:[m.tx,m.ty],q=back?null:P.b[cp[1]*8+cp[0]];
 VANIM=mkAnim(m,p,q,cp,{back,drop:!back&&dropped});VANIM.an=k;kick();
}
function anGo(k){
 if(pend)cancelPromo();
 k=Math.max(0,Math.min(BA.M.length,k));if(k===BA.k)return;
 if(k===BA.k+1)anAnim(BA.P[BA.k],BA.M[BA.k],false,k);else if(k===BA.k-1)anAnim(BA.P[k],BA.M[k],true,k);else VANIM=null;
 BA.k=k;BA.sel=null;anAfter();
}
function anAfter(){draw();renderList();anEngine()}
function anBoard(){
 const k=BA.k,m=k>0?BA.M[k-1]:null,P=anPos();
 return{s:P,last:m?[m.fx,m.fy,m.tx,m.ty]:null,sel:BA.sel,moves:anMoves(),mate:!anMoves().length&&beWith(BE.m,()=>check(P,P.t==='w')),anim:VANIM&&VANIM.an===k?VANIM:null,mode:BE.m};
}
function anList(){
 let h='';
 for(let j=0;j<BA.S.length;j++){const pl=BA.ply+j;if(pl%2===0)h+='<b>'+((pl>>1)+1)+'.</b>';else if(!j)h+='<b>'+((pl>>1)+1)+'…</b>';h+='<span class="pl'+(j+1===BA.k?' cur':'')+'" data-x="'+(j+1)+'">'+I18N.san(BA.S[j])+'</span>'}
 return h||'<span class="mt">'+tr('Moves you try appear here.')+'</span>';
}
/* scores are White's, written as in Lichess: +1.3, -0.4, #3, #-2 */
function anScore(l,P){
 const s=P.t==='w'?1:-1;
 if(l.mate!=null)return '#'+s*l.mate;
 const v=Math.round(s*l.cp/10)/10;return(v>0?'+':'')+v.toFixed(1);
}
function anLineText(P,uci){
 return beWith(BE.m,()=>{
  let st=P,out='';
  for(let i=0;i<uci.length&&i<BA_PLIES;i++){
   const m=Explain.find(st,SF.fromUci(uci[i]));if(!m)break;
   const pl=BA.ply+BA.k+i;
   out+=(pl%2===0?((pl>>1)+1)+'. ':i?'':((pl>>1)+1)+'… ')+I18N.san(anSan(st,m))+' ';
   st=apply(st,m);
  }
  return out.trim();
 });
}
/* the engine's box above the board: a score, then up to three lines. Its height never changes. */
function anShow(r){
 if(!BE.on||BE.view!=='an')return;
 const rows=r&&r.lines||[];
 $be('anScore').textContent=r&&r.score||'';
 $be('anInfo').textContent=r&&r.info||'';
 let h='';
 for(let i=0;i<BA_LINES;i++){const l=rows[i];h+=l?'<button data-u="'+l.u+'"><b>'+l.score+'</b><span>'+beEsc(l.text)+'</span></button>':'<button disabled></button>'}
 $be('anLines').innerHTML=h;
}
function anStop(){BA.tok++;if(typeof SF!=='undefined')SF.stopDet()}
function anEngine(){
 anStop();
 const P=anPos(),key=BA.k+'|'+beAnFen(),tok=BA.tok,done=BA.res[key];
 const live=()=>tok===BA.tok&&BE.on&&BE.view==='an';
 const end=!anMoves().length;
 if(end){anShow({info:beEnd(P,BE.m),score:'',lines:[]});return}
 if(done){anShow(done);if(done.full)return}else anShow({info:tr('Calculating…')});
 if(!stdBoard(BE.m))return anBuiltIn(P,key,live);
 const fen=SF.toFen(P,BA.ply+BA.k);
 const look=ms=>SF.detail(fen,{movetime:ms,multipv:BA_LINES,stale:()=>!live()}).then(r=>{
  if(!r||!live()||!r.lines.length)return false;
  const lines=r.lines.map(l=>({u:l.pv[0],score:anScore(l,P),text:anLineText(P,l.pv)}));
  const out=BA.res[key]={score:lines[0].score,info:'Stockfish · '+tr('depth {n}',{n:r.lines[0].depth||0}),lines,full:ms===BA_DEEP};
  anShow(out);return true;
 });
 look(BA_QUICK).then(ok=>{if(live())return look(BA_DEEP)}).catch(e=>{if(live())anBuiltIn(P,key,live)});
}
/* Cylinder and Bounce (and if Stockfish cannot start): the app's own engine looks briefly at every move */
async function anBuiltIn(P,key,live){
 const L=anMoves(),out=[];
 for(let i=0;i<L.length;i++){
  const m=L[i],Q=beWith(BE.m,()=>apply(P,m)),QL=beWith(BE.m,()=>legal(Q));let cp,mate=null;
  if(!QL.length){if(beWith(BE.m,()=>check(Q,Q.t==='w')))mate=1;cp=0}
  else{let r=null;try{r=await Eng.searchAsync(BE.m,Q,{ms:BA_EACH,maxDepth:64,noise:0})}catch(e){}
   if(!live())return;
   cp=r?-r.cp:0;
   if(Math.abs(cp)>=29000){const n=Math.max(1,Math.ceil((30000-Math.abs(cp))/2));mate=cp>0?n+1:-n}}
  if(!live())return;
  out.push({m,cp,mate,v:mate!=null?(mate>0?1e6-mate:-1e6-mate):cp});
  const lines=out.slice().sort((a,b)=>b.v-a.v).slice(0,BA_LINES).map(x=>({u:BE_FILES[x.m.fx]+(8-x.m.fy)+BE_FILES[x.m.tx]+(8-x.m.ty)+(x.m.pr||''),score:anScore(x,P),text:(i=>(i%2===0?((i>>1)+1)+'. ':((i>>1)+1)+'… '))(BA.ply+BA.k)+I18N.san(anSan(P,x.m))}));
  const full=out.length===L.length;
  const res={score:lines[0].score,info:tr('Built-in')+(full?'':' · '+out.length+'/'+L.length),lines,full};
  if(full)BA.res[key]=res;
  anShow(res);
 }
}
function anTapLine(u){
 const f=SF.fromUci(u),m=anMoves().find(x=>x.fx===f.fx&&x.fy===f.fy&&x.tx===f.tx&&x.ty===f.ty);
 if(m)anPlay(f.pr?{...m,pr:f.pr}:m);
}

/* ───────── open, switch and close ───────── */
function beAllowed(){return !BE.on&&!BX&&!(typeof RV!=='undefined'&&RV.on)&&!busy&&!(aiT()&&!over)&&!(net&&!over)}
function beSync(){for(const id of['beOpen','beImg','beHere']){const b=$be(id);if(b)b.disabled=!beAllowed()}}
function beParts(){
 const e=BE.view==='edit';
 for(const id of['beTop','beBot','be','beBar'])$be(id).hidden=!BE.on||!e;
 for(const id of['anTop','an'])$be(id).hidden=!BE.on||e;
 document.body.classList.toggle('bem',BE.on&&e);document.body.classList.toggle('ban',BE.on&&!e);
 document.body.classList.toggle('exm',BE.on);
 cv.style.touchAction=BE.on&&e?'none':'';
}
function beShowEdit(){
 anStop();if(pend)cancelPromo();VANIM=null;
 BE.view='edit';
 BX={board:beBoard,sel:null,moves:()=>[],pos:()=>beBoard().s,play:()=>{},down:beDown,list:()=>{bePalettes();return''},
  strip:()=>({b:[],caps:[]}),nav:()=>[true,true,true,true],go:()=>{},click:()=>{},close:beClose,back:()=>{if(!beSheetClose())beClose()}};
 beParts();$be('st').textContent=tr('Board editor');$be('st').className='';
 beDraw();renderList();
}
function beShowAnalysis(){
 if(beProblem())return;
 beDragEnd();beSheetClose();
 const st=beState(),fen=beFen(),key=BE.m+'|'+fen;
 if(BA.from!==key){BA.from=key;BA.P=[st];BA.M=[];BA.S=[];BA.k=0;BA.res={};BA.ply=(BE.fm-1)*2+(st.t==='b'?1:0)}
 BA.sel=null;BA.lm=null;VANIM=null;BE.view='an';
 BX={board:anBoard,get sel(){return BA.sel},set sel(v){BA.sel=v},moves:anMoves,pos:anPos,play:anPlay,list:anList,
  strip:()=>({b:anPos().b,caps:[]}),nav:()=>[BA.k<=0,BA.k<=0,BA.k>=BA.M.length,BA.k>=BA.M.length],
  go:d=>anGo(d==='f'?0:d==='p'?BA.k-1:d==='n'?BA.k+1:BA.M.length),click:c=>{if(c.dataset.x!=null)anGo(+c.dataset.x)},close:beClose,
  back:()=>{if(pend)cancelPromo();else beShowEdit()}};
 beParts();$be('st').textContent=tr('Analysis board');
 anAfter();
}
/* fen: the position to start from (null: the starting position); m: the board it is played on */
function openEditor(fen,m){
 if(!beAllowed())return;
 const turned=fen?flipped():false;
 closeMenu();if(pend)cancelPromo();if(typeof lnClose==='function')lnClose();
 const st=$be('st');BE.saved={txt:st.textContent,cls:st.className,flip:mf};
 BE.on=true;BE.m=MODES[m]?m:'flat';BE.tool='move';BE.rf=[7,0,7,0];BA.from=null;mf=turned;
 sel=null;HINT=null;dragEnd();
 if(!fen||!beLoad(fen)){BE.t='w';BE.b=[];beStartPosition()}
 beShowEdit();beSync();
 if(typeof xpSync==='function')xpSync();if(typeof rvSync==='function')rvSync();
}
function beClose(){
 if(!BE.on)return;
 anStop();beDragEnd();beSheetClose();if(pend)cancelPromo();VANIM=null;
 BE.on=false;BX=null;beParts();
 const st=$be('st');st.textContent=BE.saved.txt;st.className=BE.saved.cls;mf=BE.saved.flip;updVw();
 tk=Date.now();if(typeof xpSync==='function')xpSync();if(typeof rvSync==='function')rvSync();
 viewTo(sans.length);renderList();beSync();
}
/* the position on the game's board, for "Board editor" in the board's own menu */
function beFromBoard(){
 const i=viewI>=0&&viewI<snaps.length?viewI:-1,st=i<0?s:snaps[i].s;
 openEditor(SF.toFen(st,(i<0?sans.length:i)+startPly),mode);
}

/* ───────── wiring ───────── */
{const lab=(id,icon,text)=>{$be(id).innerHTML=(icon===''?'':icon[0]==='<'?icon:ico(icon))+(text?'<span>'+text+'</span>':'')};
 lab('beMenu','menu',tr('Menu'));lab('beFlip','updown',tr('Flip board'));lab('beAn','chart',tr('Analysis board'));lab('beFil','sliders',tr('Filters'));
 lab('beCopy','copy');lab('bePaste','clip');
 lab('anEdit','grid',tr('Board editor'));lab('anFlip','updown',tr('Flip board'));lab('anPlay','play',tr('Continue from here'));lab('anCopy','copy',tr('Copy FEN'));
 $be('beCopy').setAttribute('aria-label',tr('Copy FEN'));$be('bePaste').setAttribute('aria-label',tr('Paste'));
}
$be('beMenu').onclick=beMenu;
$be('beFlip').onclick=$be('anFlip').onclick=()=>flipView();
$be('beAn').onclick=beShowAnalysis;
$be('beFil').onclick=beFilters;
$be('beCopy').onclick=()=>beCopy(beFen());
$be('bePaste').onclick=bePaste;
$be('beFen').onchange=e=>{const v=e.target.value.trim();e.target.blur();if(!v||!beApplyFen(v))e.target.value=beFen()};
$be('beFen').onkeydown=e=>{if(e.key==='Enter')e.target.blur()};
for(const id of['beTop','beBot']){
 $be(id).addEventListener('pointerdown',beRowDown);
 /* a keyboard or a screen reader presses the button without a pointer */
 $be(id).addEventListener('click',e=>{const b=e.target.closest('button[data-t]');if(b&&!e.detail){BE.tool=b.dataset.t;bePalettes()}});
}
$be('anEdit').onclick=()=>{/* take the position that is on the board back to the editor */const f=beAnFen();beLoad(f);BA.from=null;beShowEdit()};
$be('anPlay').onclick=()=>{
 const why=beEnd(anPos(),BE.m);if(why){toast(why);return}
 Hold.open({title:tr('Continue from here'),items:beContinue(beAnFen())});
};
$be('anCopy').onclick=()=>beCopy(beAnFen());
$be('anLines').addEventListener('click',e=>{const b=e.target.closest('button[data-u]');if(b)anTapLine(b.dataset.u)});
/* the ways in: the Games tab, and the board's own menu */
{const list=document.querySelector('#mgBox .list');if(list){
 list.insertAdjacentHTML('beforeend','<button id="beOpen"></button><button id="beImg"></button>');
 $be('beImg').textContent=tr('Board from a picture');
 $be('beImg').onclick=()=>BoardImage.start();
 $be('beOpen').textContent=tr('Board editor');
 $be('beOpen').onclick=()=>openEditor(null,typeof sM!=='undefined'?sM:mode);
}}
$be('beHere').onclick=beFromBoard;
if(typeof xpSync==='function'){const xs=xpSync;xpSync=function(){xs.apply(this,arguments);beSync()}}
beSync();
