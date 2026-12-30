/* My repertoire: the opening lines you want to know, saved on this phone and drilled on the board.
   A line is the moves from the start position, for the side you play, on one surface. Lines come from the opening explorer
   (Save this line) or from pasted moves / a PGN (variations included, so a Lichess study export brings every branch).
   A drill plays the other side's moves and waits for yours; the lines you know least come first.
   Loaded after games.js and explore.js; it borrows the board through BX (app.js), as the explorer does.
   Kept in localStorage cos_rep: {lines:[{id, side:'w'|'b', mode, name, moves:[uci], runs, clean, last}]}.
   clean counts the drills in a row without a wrong move or a hint. */
const REP_KEY='cos_rep',REP_MAX=300,REP_PLIES=60;
const RP={temp:null,on:false,view:'home',line:null,queue:[],k:0,P:[],M:[],S:[],sel:null,lm:null,busy:false,tok:0,mistakes:0,hint:0,hints:0,done:false,side:'w',flip:'w',msg:'',tone:'',saved:null};
const $rp=id=>document.getElementById(id);

/* ───────── the saved lines ───────── */
function repRead(){try{const v=JSON.parse(localStorage.getItem(REP_KEY)||'null');return v&&Array.isArray(v.lines)?v.lines.filter(l=>l&&Array.isArray(l.moves)&&MODES[l.mode]&&(l.side==='w'||l.side==='b')):[]}catch(e){return[]}}
function repWrite(lines){try{localStorage.setItem(REP_KEY,JSON.stringify({lines}));return true}catch(e){return false}}
const repUci=(P,m)=>{const p=P.b[m.fy*8+m.fx],pr=(p==='P'&&m.ty===0)||(p==='p'&&m.ty===7)?(m.pr||'q'):'';return 'abcdefgh'[m.fx]+(8-m.fy)+'abcdefgh'[m.tx]+(8-m.ty)+pr};
function repFind(mode_,P,u){return xpWith(mode_,()=>{const m=legal(P).find(x=>sq(x.fx,x.fy)+sq(x.tx,x.ty)===u.slice(0,4));return m?(u[4]?{...m,pr:u[4]}:m):null})}
const repSan=(mode_,P,m)=>xpWith(mode_,()=>{const L=legal(P),Q=apply(P,m),c=check(Q,Q.t==='w');return san(P,m,L)+(c?(legal(Q).length?'+':'#'):'')});
/* the line replayed: {P: positions, M: moves, S: notation}; null if a move is not legal */
function repReplay(mode_,moves){
 const P=[parseFEN(START).s],M=[],S=[];
 for(const u of moves){const Q=P[P.length-1],m=repFind(mode_,Q,u);if(!m)return null;S.push(repSan(mode_,Q,m));M.push(m);P.push(xpWith(mode_,()=>apply(Q,m)))}
 return{P,M,S};
}
const repNumbered=S=>S.map((s,i)=>(i%2?'':(i/2+1)+'.')+s).join(' ');
/* the name of the last named opening position the line passes (classical board), or its first moves */
function repName(mode_,r){
 if(mode_==='flat'&&typeof xpBook==='function'){const B=xpBook();let e=-1;
  if(B)for(const P of r.P){const g=B.get(xpKey(P));if(g&&g.e>=0)e=g.e}
  if(e>=0)return xpName(e).name}
 return repNumbered(r.S.slice(0,6));
}
/* a line ends on your own move: a last move of the other side has no answer to learn */
const repTrim=(side,moves)=>{let n=Math.min(moves.length,REP_PLIES);if(n%2!==(side==='w'?1:0))n--;return n>0?moves.slice(0,n):[]};
const repStarts=(long,short)=>short.every((u,i)=>long[i]===u);
/* adds a line: 'added', 'extended' (it continued a saved one, which it replaces), 'dup' (already covered), 'short', 'bad' or 'full' */
function repAdd(side,mode_,moves){
 const t=repTrim(side,moves);if(!t.length)return'short';
 const r=repReplay(mode_,t);if(!r)return'bad';
 const lines=repRead(),same=lines.filter(l=>l.side===side&&l.mode===mode_);
 if(same.some(l=>repStarts(l.moves,t)))return'dup';
 /* named from the line as given: the other side's last move often names the opening (…5. Nc3 a6, the Najdorf) */
 const name=repName(mode_,repReplay(mode_,moves.slice(0,REP_PLIES))||r),old=same.find(l=>repStarts(t,l.moves));
 if(old)Object.assign(old,{moves:t,name,runs:0,clean:0,last:0});
 else{if(lines.length>=REP_MAX)return'full';lines.push({id:lines.reduce((a,l)=>Math.max(a,l.id+1),Date.now()),side,mode:mode_,name,moves:t,runs:0,clean:0,last:0})}
 return repWrite(lines)?old?'extended':'added':'full';
}
function repDelete(id){repWrite(repRead().filter(l=>l.id!==id))}
/* the replay of each saved line, for the list (kept, as a long list would otherwise be replayed on every change) */
const repCache=new Map();
function repShow(l){const k=l.mode+' '+l.moves.join(' ');let t=repCache.get(k);if(t===undefined){const r=repReplay(l.mode,l.moves);t=r?repNumbered(r.S):tr('cannot be played');repCache.set(k,t)}return t}
/* least known first: fewest clean drills in a row, then the longest ago */
const repQueue=side=>repRead().filter(l=>l.side===side).sort((a,b)=>a.clean-b.clean||a.last-b.last||a.id-b.id).map(l=>l.id);

/* ───────── pasted moves and PGN, with variations ───────── */
/* the move tokens of one game's text, with '(' and ')' where variations open and close */
function repTokens(raw){
 const s=String(raw).replace(/\[[^\]\n]*"[^\n]*"\s*\]/g,' ').replace(/\{[^}]*\}/g,' ').replace(/;[^\n]*/g,' ').replace(/\$\d+/g,' ').replace(/\(([QRBN])\)/g,'=$1');
 return(s.match(/\(|\)|[^\s()]+/g)||[]).map(t=>t.replace(/^\d+\.(\.\.)?|^\.+/,'')).filter(t=>t&&!/^(\d+|1-0|0-1|1\/2-1\/2|\*|[!?+#=\-\/∓±⩲⩱∞□○●↑→⇆⊕△▽~<>]+|N|TN|D|e\.?p\.?)$/.test(t));
}
/* every line of a game, the main line and each variation, as uci lists. Uses the surface mode_. */
function repLines(tokens,mode_){
 return xpWith(mode_,()=>{
  const out=[],stack=[];let moves=[],states=[parseFEN(START).s],own=false;
  const leaf=()=>{if(own&&moves.length)out.push(moves.slice())};
  for(const t of tokens){
   if(t==='('){if(!moves.length)return{err:tr('A variation opens before the first move.')};stack.push({moves:moves.slice(),states:states.slice(),own});moves.pop();states.pop();own=false;continue}
   if(t===')'){const b=stack.pop();if(!b)return{err:tr('A ) closes no variation.')};leaf();({moves,states,own}=b);continue}
   const P=states[states.length-1],r=moveFromToken(P,legal(P),t);
   if(!r.m)return{err:tr('Could not read "{t}" after {n} half-moves: {why}',{t:t.slice(0,12),n:moves.length,why:r.amb?tr('two pieces could make that move.'):tr('it is not a legal move there.')})};
   moves.push(repUci(P,r.m));states.push(apply(P,r.m));own=true;
   if(out.length>=REP_MAX)break;
  }
  if(stack.length)return{err:tr('A variation opens with ( and is never closed.')};
  leaf();return{lines:out};
 });
}
/* pasted text -> {added, extended, dup, short, full, err} */
function repImport(text,side,mode_){
 const n={added:0,extended:0,dup:0,short:0,bad:0,full:0,err:''},games=pgnGames(String(text||''));
 if(!games.length){n.err=tr('There are no moves to read.');return n}
 for(const g of games){
  if(g.err){n.err=g.err;continue}
  if(g.tags.FEN){n.err=tr('A game that starts from a set position is not an opening line.');continue}
  const M=g.tags.Variant?variantOf(g.tags.Variant):mode_;
  if(!M){n.err=tr('That PGN is for another chess variant.');continue}
  const r=repLines(repTokens(g.raw),M);
  if(r.err){n.err=r.err;continue}
  /* longest first, so a shorter branch of the same moves counts as covered */
  for(const l of r.lines.sort((a,b)=>b.length-a.length))n[repAdd(side,M,l)]++;
 }
 return n;
}
function repReport(n){
 const s=k=>I18N.tn(k,'{n} line','{n} lines'),out=[];
 if(n.added)out.push(tr('Added: {x}.',{x:s(n.added)}));
 if(n.extended)out.push(tr('Extended: {x}.',{x:s(n.extended)}));
 if(n.dup)out.push(tr('Already covered: {x}.',{x:s(n.dup)}));
 if(n.short)out.push(tr('With no move of yours: {x}.',{x:s(n.short)}));
 if(n.full)out.push(tr('No room for {x}: delete some first.',{x:s(n.full)}));
 if(n.err)out.push(n.err);
 return out.join(' ')||tr('Nothing to add.');
}

/* ───────── the screen ───────── */
const repPos=()=>RP.P[RP.k];
const repMode=()=>RP.line?RP.line.mode:(typeof sM!=='undefined'&&MODES[sM]?sM:mode);
function repMoves(){
 if(!repTurn())return[];
 const P=repPos();if(!RP.lm||RP.lm.P!==P)RP.lm={P,L:xpWith(repMode(),()=>legal(P))};return RP.lm.L;
}
const repTurn=()=>RP.on&&RP.view==='drill'&&!RP.busy&&!RP.done&&RP.k<RP.line.moves.length&&repPos().t===RP.line.side;
function repSay(t,tone){RP.msg=t||'';RP.tone=tone||''}
function repStartPos(){RP.P=[parseFEN(START).s];RP.M=[];RP.S=[];RP.k=0;RP.sel=null;RP.lm=null;VANIM=null}
/* play move m of the line on the board */
function repPush(m){
 const P=repPos(),md=repMode(),sn=repSan(md,P,m);
 RP.P.push(xpWith(md,()=>apply(P,m)));RP.M.push(m);RP.S.push(sn);
 VANIM=null;if(typeof mkAnim==='function'&&pieceAnim()){const p=P.b[m.fy*8+m.fx],cp=m.k==='e'?[m.tx,m.fy]:[m.tx,m.ty];VANIM=mkAnim(m,p,P.b[cp[1]*8+cp[0]],cp,{drop:dropped});VANIM.rp=RP.k+1;kick()}
 dropped=false;RP.k++;RP.sel=null;RP.hint=0;
 if(typeof sfx==='function')sfx(sn.includes('x')?'cap':m.k==='c'?'castle':'move');
}
function repDraw(){draw();renderList();repPanel()}
/* the line with this id: a saved one, or one of the lines lent for practice (repPractice) */
const repLine=id=>(RP.temp?RP.temp.lines:repRead()).find(l=>l.id===id);
function repDrill(id){
 const line=repLine(id);if(!line)return;
 const r=repReplay(line.mode,line.moves);if(!r){repSay(tr('That line cannot be played any more. Delete it and add it again.'),'bad');repPanel();return}
 RP.tok++;Object.assign(RP,{view:'drill',line,mistakes:0,hint:0,hints:0,done:false,busy:false,flip:line.side});repStartPos();repSay('');
 repDraw();repAnswer();
}
/* drill lines that are not in the repertoire (the opening pages'), one after another; done() runs when the player leaves */
function repPractice(side,lines,done){
 if(!lines.length)return false;
 openRepertoire();if(!RP.on)return false;
 RP.temp={lines:lines.map((l,i)=>({id:-1-i,side,mode:'flat',name:l.name,moves:l.moves,runs:0,clean:0,last:0})),done};
 RP.queue=RP.temp.lines.slice(1).map(l=>l.id);repDrill(-1);return true;
}
/* drill every line of one side, the least known first */
function repAll(side){const q=repQueue(side);if(!q.length){repSay((side==='w'?tr('No White lines yet.'):tr('No Black lines yet.')),'bad');repPanel();return}RP.queue=q.slice(1);repDrill(q[0])}
/* the other side's move, after a short pause; then see whether the line is over */
function repAnswer(){
 if(RP.k>=RP.line.moves.length)return repFinish();
 if(repPos().t===RP.line.side){repPanel();return}
 const tok=RP.tok;RP.busy=true;repPanel();
 setTimeout(()=>{if(tok!==RP.tok||!RP.on)return;RP.busy=false;const m=repFind(RP.line.mode,repPos(),RP.line.moves[RP.k]);repPush(m);repDraw();repAnswer()},450);
}
function repPlay(m){
 if(!repTurn())return;
 const P=repPos(),p=P.b[m.fy*8+m.fx];RP.sel=null;
 if(((p==='P'&&m.ty===0)||(p==='p'&&m.ty===7))&&!m.pr){askPromo(m,P,repPlay);return}
 const u=repUci(P,m),want=RP.line.moves[RP.k];
 if(u!==want){
  /* a move that another of your lines plays here is not a mistake, but this line goes another way */
  const played=RP.line.moves.slice(0,RP.k).concat(u),other=repRead().find(l=>l.side===RP.line.side&&l.mode===RP.line.mode&&repStarts(l.moves,played));
  if(other)repSay(tr('That is your line “{name}”. This one plays something else.',{name:I18N.opening(other.name)}),'');
  else{RP.mistakes++;repSay(tr('Not the move in this line. Try again.'),'bad');if(typeof vib==='function')vib('draw')}
  dropped=false;repDraw();return;
 }
 repSay('');repPush(m);repDraw();repAnswer();
}
function repFinish(){
 RP.done=true;RP.busy=false;
 const lines=repRead(),l=lines.find(x=>x.id===RP.line.id),good=!RP.mistakes&&!RP.hints;
 if(l){l.runs=(l.runs||0)+1;l.clean=good?(l.clean||0)+1:0;l.last=Date.now();repWrite(lines);RP.line=l}
 repSay(good?tr('Line complete, with no mistakes.'):(RP.mistakes?I18N.tn(RP.mistakes,'Line complete, with {n} mistake.','Line complete, with {n} mistakes.'):tr('Line complete, with a hint.')),'ok');
 if(typeof sfx==='function')sfx('promo');repPanel();
}
function repHint(){
 if(!repTurn())return;
 RP.hint++;RP.hints++;repSay(RP.hint===1?tr('Look at the circled piece.'):tr('Play the move the arrow shows.'),'');draw();repPanel();
}
function repNext(){
 const id=RP.queue.shift();
 if(id!=null&&repLine(id)){repDrill(id);return}
 if(id!=null){repNext();return}
 repHome();
}
function repHome(){
 if(RP.temp){const d=RP.temp.done;closeRepertoire();if(d)d();return}
 if(pend)cancelPromo();
 RP.tok++;Object.assign(RP,{view:'home',line:null,queue:[],busy:false,done:false});repStartPos();repSay('');repDraw();
}

/* ───────── the panel under the board ───────── */
const repSideName=s=>s==='w'?tr('White'):tr('Black');
function repRow(host,l){
 const row=document.createElement('div');row.className='rprow';
 const b=document.createElement('button');b.className='lnr';b.innerHTML='<span class="lnrt"><b></b><small></small></span><span class="lnrs"></span>';
 b.querySelector('b').textContent=I18N.opening(l.name);
 b.querySelector('small').textContent=repSideName(l.side)+(l.mode==='flat'?'':' · '+tr(MODES[l.mode].name))+' · '+I18N.san(repShow(l));
 b.querySelector('.lnrs').textContent=l.clean>0?'✓ '+l.clean:l.runs?tr('again'):tr('new');
 b.onclick=()=>{RP.queue=[];repDrill(l.id)};
 const d=document.createElement('button');d.className='rpdel';d.setAttribute('aria-label',tr('Delete this line'));d.textContent='✕';
 d.onclick=()=>arm(d,tr('Delete?'),()=>{repDelete(l.id);repPanel()});
 row.held=()=>({title:I18N.opening(l.name),sub:repSideName(l.side),items:[
  {label:tr('Drill this line'),icon:'target',run:()=>b.click()},
  {label:tr('Delete this line'),icon:'trash',danger:true,confirm:tr('Tap again to delete'),run:()=>{repDelete(l.id);repPanel()}}]});
 row.appendChild(b);row.appendChild(d);host.appendChild(row);
}
let repShown='';
function repPanel(){
 if(!RP.on)return;
 const drill=RP.view==='drill';
 $rp('rpT').textContent=RP.temp?tr('Opening drill'):tr('My repertoire');$rp('rpBack').textContent=RP.temp?tr('Opening'):tr('My lines');
 $rp('rpHome').hidden=drill;$rp('rpDrill').hidden=!drill;
 if(drill){
  const l=RP.line,c=$rp('rpC'),turn=repTurn();
  c.innerHTML='';const add=(tag,cls,t)=>{const e=document.createElement(tag);if(cls)e.className=cls;e.textContent=t;c.appendChild(e)};
  add('b','',I18N.opening(l.name));
  add('p','dim',tr('You play {side}',{side:repSideName(l.side)})+' · '+tr('move {i} of {n}',{i:Math.min(Math.ceil(l.moves.length/2),(RP.k>>1)+1),n:Math.ceil(l.moves.length/2)})+(RP.queue.length?' · '+I18N.tn(RP.queue.length,'{n} more line after this','{n} more lines after this'):''));
  if(!RP.done)add('p','',turn?tr('Your move.'):'…');
  if(RP.msg)add('p','lnf'+(RP.tone?' '+RP.tone:''),RP.msg);
  $rp('rpHint').disabled=!turn;
  $rp('rpNext').textContent=RP.queue.length?RP.done?tr('Next'):tr('Skip'):RP.done?tr('Done'):tr('Stop');
 }else{
  const lines=repRead(),sig=JSON.stringify(lines.map(l=>[l.id,l.moves.length,l.clean,l.runs]));
  if(sig!==repShown){repShown=sig;const host=$rp('rpList');host.innerHTML='';for(const l of lines.slice().sort((a,b)=>a.side.localeCompare(b.side)*-1||a.name.localeCompare(b.name)))repRow(host,l);
   if(!lines.length){const e=document.createElement('div');e.className='cap';e.textContent=tr('No lines yet. Paste moves below, or play an opening in the explorer and save it.');host.appendChild(e)}}
  $rp('rpDrW').disabled=!lines.some(l=>l.side==='w');$rp('rpDrB').disabled=!lines.some(l=>l.side==='b');
  segSet('rpSide',RP.side);
  const m=$rp('rpMsg');m.textContent=RP.msg;m.className='cap'+(RP.tone==='bad'?' bad':'');
 }
}

/* ───────── open and close ───────── */
function repAllowed(){return !RP.on&&!XP.on&&!BX&&!(typeof RV!=='undefined'&&RV.on)&&!busy&&!(aiT()&&!over)&&!(net&&!over)}
function openRepertoire(){
 if(!repAllowed())return;
 closeMenu();if(pend)cancelPromo();if(typeof lnClose==='function')lnClose();
 const st=$rp('st');RP.saved={txt:st.textContent,cls:st.className};
 RP.on=true;sel=null;HINT=null;dragEnd();repShown='';
 BX={board:repBoard,get sel(){return RP.sel},set sel(v){RP.sel=v},moves:repMoves,pos:repPos,play:repPlay,list:repList,strip:repStrip,
  nav:()=>[true,true,true,true],go:()=>{},click:()=>{},close:closeRepertoire,back:()=>{if(RP.temp)repHome();else closeRepertoire()},draw:repMarks,flip:()=>RP.view==='drill'&&RP.flip==='b'};
 document.body.classList.add('exm');$rp('rp').hidden=false;if(typeof xpSync==='function')xpSync();
 if(typeof rvSync==='function')rvSync();
 repHome();
}
function closeRepertoire(){
 if(!RP.on)return;
 RP.tok++;RP.on=false;RP.sel=null;RP.line=null;RP.temp=null;if(pend)cancelPromo();VANIM=null;BX=null;
 document.body.classList.remove('exm');$rp('rp').hidden=true;
 const st=$rp('st');st.textContent=RP.saved.txt;st.className=RP.saved.cls;
 tk=Date.now();if(typeof xpSync==='function')xpSync();if(typeof rvSync==='function')rvSync();
 viewTo(sans.length);
}
function repBoard(){
 const k=RP.k,m=k>0?RP.M[k-1]:null,P=repPos(),md=repMode();
 return{s:P,last:m?[m.fx,m.fy,m.tx,m.ty]:null,sel:RP.sel,moves:repMoves(),mate:false,anim:VANIM&&VANIM.rp===k?VANIM:null,mode:md};
}
/* the hint: a ring on the piece to move, then an arrow */
function repMarks(){
 if(!RP.hint||!repTurn()||!TH)return;
 const m=repFind(RP.line.mode,repPos(),RP.line.moves[RP.k]);if(!m)return;
 if(RP.hint>1){arrowAt([m.fx,m.fy,m.tx,m.ty],TH.pal.b||'#2e9e5b');return}
 const d=dc(m.fx,m.fy);ctx.save();ctx.strokeStyle='rgba('+TH.pal.hrgb+',.95)';ctx.lineWidth=4;ctx.strokeRect(P+d[0]*C+3,P+d[1]*C+3,C-6,C-6);ctx.restore();
}
function repList(){
 let h='';
 for(let j=0;j<RP.S.length;j++){if(j%2===0)h+='<b>'+((j>>1)+1)+'.</b>';h+='<span class="pl'+(j+1===RP.k?' cur':'')+'">'+I18N.san(RP.S[j])+'</span>'}
 return h||'<span class="mt">'+tr('The line appears here as you play it.')+'</span>';
}
function repStrip(){
 const caps_=[];for(let j=0;j<RP.k;j++){const P=RP.P[j],m=RP.M[j],q=m.k==='e'?(P.t==='w'?'p':'P'):P.b[m.ty*8+m.tx];if(q)caps_.push(q)}
 return{b:repPos().b,caps:caps_};
}

/* ───────── wiring ───────── */
{const x=$rp('xpOpen');if(x){const b=document.createElement('button');b.id='rpOpen';b.textContent=tr('My repertoire');x.parentNode.appendChild(b);b.onclick=openRepertoire}}
function repSync(){const b=$rp('rpOpen');if(b)b.disabled=!repAllowed()}
/* the explorer's "save this line" buttons (explore.js calls repXp after each move) */
function repXp(){
 const box=$rp('xpSv');if(!box)return;box.hidden=!XP.k;if(XP.k!==repXp.k){repXp.k=XP.k;const m=$rp('xpSvMsg');m.textContent='';m.hidden=true}
}
function repSave(side){
 const moves=XP.M.slice(0,XP.k).map((m,i)=>repUci(XP.P[i],m)),r=repAdd(side,XP.m,moves),m=$rp('xpSvMsg');
 m.textContent={added:tr('Saved to your {side} repertoire.',{side:repSideName(side)}),extended:tr('Your saved {side} line now goes this far.',{side:repSideName(side)}),dup:tr('Already in your {side} repertoire.',{side:repSideName(side)}),
  short:tr('Play at least one {side} move first.',{side:repSideName(side)}),bad:tr('This line could not be saved.'),full:tr('No room left: delete some lines first.')}[r];m.hidden=false;
}
$rp('rpX').onclick=()=>{if(RP.temp)repHome();else closeRepertoire()};
$rp('rpF').onclick=()=>flipView();
$rp('rpDrW').onclick=()=>repAll('w');
$rp('rpDrB').onclick=()=>repAll('b');
segOn('rpSide',v=>{RP.side=v;repPanel()});
$rp('rpAdd').onclick=()=>{
 const t=$rp('rpPgn'),n=repImport(t.value,RP.side,typeof sM!=='undefined'&&MODES[sM]?sM:'flat');
 repSay(repReport(n),n.err&&!n.added&&!n.extended?'bad':'');if(n.added||n.extended)t.value='';repPanel();
};
$rp('rpPaste').onclick=()=>{
 const put=x=>{if(x){$rp('rpPgn').value=x}else{repSay(tr('The clipboard is empty.'),'bad');repPanel()}},no=()=>{repSay(tr('Long-press the box to paste.'),'');repPanel()};
 try{if(typeof NA!=='undefined'&&NA&&NA.paste){put(NA.paste());return}navigator.clipboard.readText().then(put,no)}catch(e){no()}
};
$rp('rpBoard').onclick=()=>{closeRepertoire();openExplorer()};
$rp('rpBack').onclick=repHome;
$rp('rpHint').onclick=repHint;
$rp('rpRetry').onclick=()=>{if(RP.line){if(pend)cancelPromo();repDrill(RP.line.id)}};
$rp('rpNext').onclick=repNext;
for(const s of['w','b']){const b=$rp('xpSv'+s);if(b)b.onclick=()=>repSave(s)}
repSync();
