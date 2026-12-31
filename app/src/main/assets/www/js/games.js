/* Chess Variants — saved games and PGN / FEN import.
   Saved games live in localStorage (cos_hist, newest first): finished games, imported games, and a game in progress that
   another game took the place of. Loading a game never replaces or drops a saved one. Loaded after app.js and shares its
   globals (curArchId, the saved game on the board, is declared there). */
const HKEY='cos_hist',HBYTES=3e6,MAXIMP=200;
const $g=id=>document.getElementById(id);

/* ───────── saved games ───────── */
/* The list is read from localStorage; a list that does not fit there is kept as one string in memory. localStorage holds it while it fits (about 5 MB); when it does not, the whole list
   is kept in IndexedDB instead and localStorage keeps only the newest games that fit, so a full quota never loses a game. */
const HOVER='cos_hist_over',HIDB={db:null,pend:false};
let HSTR=null,HOV=false;
function histRead(){try{if(!HOV)HSTR=localStorage.getItem(HKEY)||'[]';/* only an overflowing list is kept in memory */const a=JSON.parse(HSTR);return Array.isArray(a)?a.filter(r=>r&&r.id&&typeof r.pgn==='string'):[]}catch(e){return[]}}
/* the whole list as text, for a backup */
function histRaw(){histRead();return HSTR||'[]'}
function histIdb(fn){
 return new Promise(ok=>{try{
  const q=indexedDB.open('cos_hist2',1);
  q.onupgradeneeded=()=>q.result.createObjectStore('kv');
  q.onerror=q.onblocked=()=>ok(false);
  q.onsuccess=()=>{try{const d=q.result,t=d.transaction('kv','readwrite');fn(t.objectStore('kv'));t.oncomplete=()=>{d.close();ok(true)};t.onerror=t.onabort=()=>{d.close();ok(false)}}catch(e){ok(false)}};
 }catch(e){ok(false)}});
}
const histIdbOk=()=>{try{return typeof indexedDB!=='undefined'&&!!indexedDB}catch(e){return false}};
/* at start: if the list did not fit in localStorage, the full one is in IndexedDB */
function histLoad(){
 let over=false;try{over=localStorage.getItem(HOVER)==='1'}catch(e){}
 if(!over||!histIdbOk())return Promise.resolve(false);
 HIDB.pend=true;
 return new Promise(res=>{let got=null;
  histIdb(st=>{const r=st.get('list');r.onsuccess=()=>{got=r.result}}).then(ok=>{
   HIDB.pend=false;
   if(ok&&typeof got==='string'){try{if(Array.isArray(JSON.parse(got))){HSTR=got;HOV=true;if(typeof histRender==='function')histRender();res(true);return}}catch(e){}}
   res(false)});
 });
}
/* There is no limit on the number of games. When the list grows large, the analyses kept with the oldest games go first
   (a review can make them again). false: the device's storage is full and nothing was written. */
function histWrite(a){
 if(HIDB.pend)return false;/* the full list is still being read back: writing now would cut it short */
 let t=JSON.stringify(a);
 if(t.length>HBYTES){let n=t.length;for(let i=a.length-1;i>=0&&n>HBYTES;i--)if(a[i].rv){n-=JSON.stringify(a[i].rv).length;delete a[i].rv}t=JSON.stringify(a)}
 const mirror=()=>{histIdb(st=>st.put(t,'list'))};
 try{localStorage.setItem(HKEY,t);HSTR=t;if(HOV){HOV=false;try{localStorage.removeItem(HOVER)}catch(e){}mirror()}return true}catch(e){}
 for(const r of a)delete r.rv;
 t=JSON.stringify(a);
 try{localStorage.setItem(HKEY,t);HSTR=t;if(HOV){HOV=false;try{localStorage.removeItem(HOVER)}catch(e){}mirror()}return true}catch(e2){}
 if(!histIdbOk())return false;
 /* it does not fit: the full list goes to IndexedDB, the newest games that fit stay in localStorage */
 let lo=0,hi=a.length;
 while(lo<hi){const m=lo+hi+1>>1;try{localStorage.setItem(HKEY,JSON.stringify(a.slice(0,m)));lo=m}catch(e3){hi=m-1}}
 try{localStorage.setItem(HKEY,JSON.stringify(a.slice(0,lo)));localStorage.setItem(HOVER,'1')}catch(e4){return false}
 HSTR=t;HOV=true;mirror();return true;
}
const newId=a=>a.reduce((m,r)=>Math.max(m,r.id+1),Date.now());
const mvKey=m=>sq(m.fx,m.fy)+sq(m.tx,m.ty)+(m.pr&&m.pr!=='q'?m.pr:''),movesSig=list=>list.map(mvKey).join(' ');
/* the review of a saved game is stored with it (one analysis per game: the latest), and only used for the same moves */
function histRvGet(key){const r=histRead().find(x=>x.id===curArchId);return r&&r.rv&&r.rv.key===key&&(!r.rv.sig||r.rv.sig===movesSig(mlog))?r.rv.data:null}
function histRvSet(key,data){if(!curArchId)return;const a=histRead(),r=a.find(x=>x.id===curArchId);if(!r)return;r.rv={key,sig:movesSig(mlog),data};histWrite(a)}
/* The players' names from PGN tags: "?" or empty count as unknown, a rating is added when it is a number.
   Returns null when neither name is known. */
function pgnPlayers(t){
 const cl=v=>{v=String(v==null?'':v).replace(/[\u0000-\u001f]/g,' ').replace(/["\\]/g,"'").replace(/\s+/g,' ').trim();return !v||/^[?\-]+$/.test(v)?'':v.slice(0,60)},
  el=v=>{v=String(v==null?'':v).trim();return /^[1-9]\d{2,3}$/.test(v)?v:''};
 const wn=cl(t.White),bn=cl(t.Black),we=el(t.WhiteElo),be=el(t.BlackElo);
 if(!wn&&!bn)return null;
 const f=(n,e)=>n?n+(e?' ('+e+')':''):(e?'('+e+')':'');
 return{w:f(wn,we),b:f(bn,be),wn,bn,we,be};
}
function oppName(){return net?(net.peer||tr('Other device')):!vsAI?(PNAMES?(PNAMES.wn||'?')+' – '+(PNAMES.bn||'?'):tr('Two players')):bot?Bots.title(bot):mlv?'Maia '+mlv:slv?'Stockfish'+(slv<3190?' '+slv:' max'):'Built-in '+blv+' s'}
/* a game just ended: add it, or finish the unfinished saved game it was */
function archiveGame(){
 const t=resText(),res=/White wins/.test(t)?'1-0':/Black wins/.test(t)?'0-1':'1/2-1/2';
 const a=histRead();let r=curArchId&&a.find(x=>x.id===curArchId&&x.res==='*'&&!x.imp);/* imported text is never written over */
 if(r){a.splice(a.indexOf(r),1);delete r.g}else r={id:newId(a),opp:oppName(),mode,you:vsAI?(hw?'w':'b'):''};
 Object.assign(r,{pgn:pgn(),res,txt:t,n:sans.length,ms:movesSig(mlog)});
 curArchId=r.id;a.unshift(r);
 if(!histWrite(a))toast(tr('Not enough room to save this game: delete some saved games.'));
 histRender();
 if(typeof MG!=='undefined')MG.played(r);
 if(typeof Bots!=='undefined')Bots.ended(res);
}
/* The game on the board, if it is not over, goes to the saved list before another one takes the board, so it is never lost.
   An imported game that was played on is added beside the import, which keeps its own moves.
   Returns 'kept' when something new was saved, '' when the list already had it, null when it could not be written. */
function shelveGame(){
 if(over||!mlog.length)return '';
 const a=histRead(),ms=movesSig(mlog);
 let r=curArchId&&a.find(x=>x.id===curArchId&&x.res==='*');
 if(r&&r.imp){if(r.ms===ms)return '';r=null}
 const fresh=!r||r.ms!==ms;
 if(r)a.splice(a.indexOf(r),1);else r={id:newId(a),res:'*',txt:'',opp:oppName(),mode,you:vsAI?(hw?'w':'b'):''};
 if(fresh)Object.assign(r,{pgn:pgn(),ms,n:sans.length});
 r.g=net?undefined:gameState();/* opponent and clocks, to continue it later; a network game cannot be rejoined */
 a.unshift(r);
 if(!histWrite(a))return null;
 curArchId=r.id;histRender();return fresh?'kept':'';
}
let histAll=false;
/* the latest games stay in view; older ones fold away, drawn only when asked for, a page at a time */
const HSHOW=5,HPAGE=100;
let histOld=false,histMore=HPAGE;
function histRender(){
 const all=histRead(),el=$g('hl');if(!el)return;
 const mgb=$g('mgBox');if(mgb)mgb.hidden=typeof sM!=='undefined'&&sM!=='flat';
 /* the games of what the player chose to play (Classical, or that variant); the others are a tap away */
 const wd=typeof sM!=='undefined'&&MODES[sM]?sM:'flat',of=r=>MODES[r.mode]?r.mode:'flat',a=histAll?all:all.filter(r=>of(r)===wd),hid=all.length-a.length;
 $g('hcount').textContent=a.length?'('+a.length+')':'';
 el.innerHTML=a.length?'':'<div class="cap">'+(histAll?tr('No saved games yet.'):tr('No saved {board} games yet.',{board:tr(MODES[wd].name)}))+'</div>';
 const add=(box,r)=>{
  const d=new Date(r.id),open=r.res==='*',w=open?'Unfinished':r.you?(r.res==='1/2-1/2'?'Draw':(r.res==='1-0')===(r.you==='w')?'Won':'Lost'):r.res,wl=tr(w);
  /* an unfinished game against the computer is continued, not reviewed: the computer may be to move */
  const review=!(open&&r.g&&r.g.o!=='h');
  const row=document.createElement('div');row.className='hr';
  /* a tap on the game opens its review (or goes on with it); the rest is behind ⋯ */
  row.innerHTML='<button class="hm" data-a="'+(review?'r':'o')+'"><b class="r'+(w==='Won'?' win':w==='Lost'?' loss':'')+'">'+wl+'</b><span>'+I18N.label(String(r.opp||'')).replace(/[&<>"]/g,x=>'&#'+x.charCodeAt(0)+';')+(of(r)!=='flat'?' · '+tr(MODES[of(r)].name):'')+'</span><small>'+Math.ceil(r.n/2)+' '+tr('moves')+' · '+d.toLocaleDateString(I18N.locale,{day:'numeric',month:'short'})+'</small></button>'+
   '<button class="hmore" aria-label="'+tr('More for this game')+'" aria-expanded="false">\u22ef</button>'+
   '<div class="hx" hidden>'+(review?tr('<button data-a="o">Open on the board</button>'):'')+tr('<button data-a="c">Copy PGN</button><button data-a="d">Delete</button></div>');
  row.onclick=e=>{
   const b=e.target.closest('button');if(!b)return;
   if(b.classList.contains('hmore')){const x=row.querySelector('.hx');x.hidden=!x.hidden;b.setAttribute('aria-expanded',!x.hidden);return}
   if(b.dataset.a==='o')guardGo(b,()=>openSaved(r.id));
   else if(b.dataset.a==='r')guardGo(b,()=>{if(openSaved(r.id))openReview()});
   else if(b.dataset.a==='c'){b.dataset.l=tr('Copy PGN');cpt(r.pgn,b)}
   else if(b.dataset.a==='d')arm(b,tr('Delete?'),()=>{histWrite(histRead().filter(x=>x.id!==r.id));histRender();if(typeof MG!=='undefined')MG.deleted(r)});/* a saved game is gone for good: ask */
  };
  /* press and hold (js/hold.js) offers the same, and the review */
  row.held=()=>({title:row.querySelector('.hm span').textContent,sub:wl,items:[
   {label:review?tr('Review'):tr('Continue'),icon:review?'chart':'play',run:()=>row.querySelector('.hm').click()},
   ...(review?[{label:tr('Open on the board'),icon:'play',run:()=>row.querySelector('[data-a="o"]').click()}]:[]),
   {label:tr('Copy PGN'),icon:'copy',run:()=>{try{if(NA)NA.copy(r.pgn);else navigator.clipboard.writeText(r.pgn)}catch(e){}toast(tr('Copied ✓'))}},
   {label:tr('Delete'),icon:'trash',danger:true,confirm:tr('Tap again to delete'),run:()=>{histWrite(histRead().filter(x=>x.id!==r.id));histRender();if(typeof MG!=='undefined')MG.deleted(r)}}]});
  box.appendChild(row);
 };
 for(const r of a.slice(0,HSHOW))add(el,r);
 if(a.length>HSHOW){
  const rest=a.slice(HSHOW),old=document.createElement('details');old.className='dd grp hold';old.open=histOld;
  old.innerHTML='<summary></summary><div class="sb"></div>';
  old.firstChild.textContent=I18N.tn(rest.length,'{n} older game','{n} older games');
  const box=old.lastChild;
  const draw=()=>{
   box.textContent='';for(const r of rest.slice(0,histMore))add(box,r);
   if(rest.length>histMore){const m=document.createElement('button');m.className='hall';m.textContent=tr('Show more');m.onclick=()=>{histMore+=HPAGE;draw()};box.appendChild(m)}
  };
  if(histOld)draw();
  old.addEventListener('toggle',()=>{histOld=old.open;if(old.open&&!box.firstChild)draw()});
  el.appendChild(old);
 }
 if(all.some(r=>of(r)!==wd)){const t=document.createElement('button');t.className='hall';
  t.textContent=histAll?tr('Show only {board} games',{board:tr(MODES[wd].name)}):tr('Show games on the other boards too ({n})',{n:hid});
  t.onclick=()=>{histAll=!histAll;histRender()};el.appendChild(t)}
}

/* ───────── PGN parsing ───────── */
/* what keyboards, chat apps and web pages do to pasted text: line ends, odd spaces, long dashes, ½ */
function pgnClean(t){
 return String(t==null?'':t).replace(/\r\n?/g,'\n').replace(/[\t\u00a0\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]/g,' ')
  .replace(/[\u200b-\u200f\u2060\ufeff]/g,'').replace(/[\u2010-\u2015\u2212]/g,'-').replace(/½/g,'1/2').replace(/…/g,'...')
  .replace(/[♔♚]/g,'K').replace(/[♕♛]/g,'Q').replace(/[♖♜]/g,'R').replace(/[♗♝]/g,'B').replace(/[♘♞]/g,'N').replace(/[♙♟]\ufe0f?/g,'').replace(/\ufe0f/g,'');
}
/* Splits a paste into games: {tags, moves (main line only, as written), res, raw, err}. */
function pgnGames(text){
 const s=pgnClean(text),games=[];let g=null,depth=0,i=0;
 const close=()=>{if(g&&depth>0&&!g.err)g.err=tr('A variation opens with ( and is never closed.')};
 const start=at=>{close();g={tags:Object.create(null),moves:[],res:'',at,end:at,numbered:false,err:''};games.push(g);depth=0};
 const TAG=/\[\s*([A-Za-z0-9_]+)\s+["“”„]((?:\\.|[^\\\n])*?)["“”]\s*\]/y,WORD=/[^\s{}()\[\];]+/y;
 const skipLine=()=>{const e=s.indexOf('\n',i);i=e<0?s.length:e+1};
 while(i<s.length){
  const c=s[i];
  if(c===' '||c==='\n'){i++;continue}
  if(c==='['){
   TAG.lastIndex=i;const m=TAG.exec(s);
   if(m){if(!g||g.moves.length||g.res||m[1] in g.tags)start(i);g.tags[m[1]]=m[2].replace(/\\(.)/g,'$1');i=TAG.lastIndex;g.end=i;continue}
   const e=s.indexOf(']',i),n=s.indexOf('\n',i);i=e>=0&&(n<0||e<n)?e+1:i+1;continue;
  }
  if(c==='{'){const e=s.indexOf('}',i+1);if(e<0){if(!g)start(i);g.err=tr('A comment opens with { and is never closed.');break}i=e+1;continue}
  if(c===';'||(c==='%'&&(i===0||s[i-1]==='\n'))){skipLine();continue}
  if(c==='('){
   const p=/^\(([QRBNqrbn])\)/.exec(s.slice(i,i+3)),k=g&&g.moves.length-1;/* e8(Q) */
   if(p&&!depth&&g&&s[i-1]!==' '&&s[i-1]!=='\n'&&/[18]$/.test(g.moves[k]||'')){g.moves[k]+='='+p[1];i+=3;g.end=i;continue}
   depth++;i++;continue;
  }
  if(c===')'){if(depth)depth--;i++;continue}
  WORD.lastIndex=i;const w=WORD.exec(s);
  if(!w){i++;continue}
  const at=i;i=WORD.lastIndex;
  if(depth)continue;
  let t=w[0].replace(/\$\d+/g,'');
  const one=/^1\.(?!\.)/.test(t);
  if(g&&g.res){if(!one)continue;start(at)}/* words after the result are not part of the game */
  if(!g)start(at);
  if(one){if(g.numbered&&g.moves.length)start(at);else if(!g.numbered){g.moves=[]}}/* the next game; or words before the first move */
  if(/^\d+\./.test(t))g.numbered=true;
  t=t.replace(/^\d+\.+/,'').replace(/^\.+/,'');
  if(!t||/^\d+$/.test(t))continue;
  if(/^(1-0|0-1|1\/2-1\/2|1\/2|\*)$/.test(t)){g.res=t==='1/2'?'1/2-1/2':t;g.end=i;continue}
  if(t!=='--'&&(/^[!?+#=\-\/∓±⩲⩱∞□⨀○●↑→⇆⊕△▽~<>]+$/.test(t)||/^(N|TN|D|RR|e\.?p\.?|ch|mate)$/.test(t)))continue;
  g.moves.push(t);g.end=i;
 }
 close();
 for(const x of games)x.raw=s.slice(x.at,x.end).trim();
 return games.filter(x=>x.err||x.moves.length||x.res||Object.keys(x.tags).length);
}
/* The legal move in state st that a SAN or coordinate token names: {m}, {amb:true} when two pieces fit, or {}. */
function moveFromToken(st,L,tok){
 let t=tok.replace(/(\d)e\.?p\.?(?=[+#!?]*$)/,'$1').replace(/[+#!?⁺†‡=]+$/,'');
 if(/^[O0o]-?[O0o](-?[O0o])?$/.test(t)){const tx=t.replace(/-/g,'').length===3?2:6,m=L.find(x=>x.k==='c'&&(x.tx>x.fx)===(tx===6));return m?{m}:{}}
 const RE=/^([KQRBNP])?([a-h])?([1-8])?[x:\-]?([a-h][1-8])(?:[=\/]?\(?([qrbnQRBN])\)?)?$/;
 let p=RE.exec(t);
 const find=p=>{
  const [,pc,ff,fr,to,pr]=p,tx='abcdefgh'.indexOf(to[0]),ty=8-+to[1],fx=ff?'abcdefgh'.indexOf(ff):-1,fy=fr?8-+fr:-1,coord=!pc&&ff&&fr,
   kind=pc?pc.toLowerCase():'p';
  let c=L.filter(m=>m.tx===tx&&m.ty===ty&&(fx<0||m.fx===fx)&&(fy<0||m.fy===fy)&&(coord||st.b[m.fy*8+m.fx].toLowerCase()===kind));
  if(!pc&&!ff)c=c.filter(m=>m.fx===tx);/* "d5" is a pawn move straight ahead, never a capture */
  if(coord&&!c.length&&fy===ty){/* castling written as king takes rook (e1h1) */
   const k=st.b[fy*8+fx],r=st.b[ty*8+tx];
   if(k&&r&&k.toLowerCase()==='k'&&r.toLowerCase()==='r'&&(k<'a')===(r<'a'))c=L.filter(m=>m.k==='c'&&m.fx===fx&&m.fy===fy&&m.tx===(tx>fx?6:2));
  }
  if(c.length!==1)return c.length?{amb:true}:{};
  const m=c[0],promo=st.b[m.fy*8+m.fx].toLowerCase()==='p'&&(m.ty===0||m.ty===7);
  if(pr&&!promo)return{};
  return{m:promo?{...m,pr:(pr||'q').toLowerCase()}:m};
 };
 let r=p?find(p):{};
 if(!r.m&&!r.amb&&/^[nrqkb]/.test(t)){const u=RE.exec(t[0].toUpperCase()+t.slice(1));if(u){const x=find(u);if(x.m||x.amb)r=x}}/* nf3 */
 return r;
}
/* the [Variant] tag -> a board of this app, or null for a game with other rules */
function variantOf(v){
 const n=x=>String(x||'').toLowerCase().replace(/[^a-z0-9]/g,''),k=n(v);
 if(['','standard','classical','classic','chess','normal','regular','fromposition'].includes(k))return 'flat';
 if(['chess960','fischerandom','fischerrandom','fischerrandomchess','960','frc'].includes(k))return 'frc';
 return Object.keys(MODES).find(m=>n(MODES[m].name)===k)||null;
}
/* why a FEN that reads well still cannot be a real position (null: it can). Uses the current surface's rules. */
function posProblem(p){
 const b=p.s.b,n=f=>b.filter(c=>c&&f(c)).length;
 if(n(c=>c<'a')>16||n(c=>c>'a')>16||n(c=>c==='P')>8||n(c=>c==='p')>8)return tr('There are too many pieces on the board.');
 if(check(p.s,p.s.t==='b'))return tr('The side that is not to move is in check.');
 return null;
}
/* One game from pgnGames -> {mode, fen0, list, res, tags, raw, key}, or {err, at}. The board and game are not touched. */
function readGame(g){
 if(g.err)return{err:g.err};
 const T=g.tags,M=variantOf(T.Variant);
 if(!M)return{err:tr('“{v}” games are not supported: this app plays standard chess, Fischer random, Cylinder and Bounce.',{v:String(T.Variant).slice(0,30)})};
 const m0=mode;mode=M;
 try{
  let fen0;const z=M==='frc';
  if(T.FEN){const p=parseFEN(T.FEN,z);if(!p||posProblem(p))return{err:tr('The starting position in the PGN (FEN tag) is not a possible position.')};fen0=T.FEN}
  else if(z)fen0=START;/* a Chess960 game with no FEN tag is position 518 */
  const P=parseFEN(fen0||START,z);let st=P.s;const list=[];
  for(let i=0;i<g.moves.length;i++){
   const r=moveFromToken(st,legal(st),g.moves[i]);
   if(!r.m){const pl=P.ply+i;return{err:(pl%2?tr('Could not read move {n} for Black ("{m}"): {why}',{n:(pl>>1)+1,m:g.moves[i].slice(0,12),why:r.amb?tr('two different pieces could make it.'):tr('it is not a legal move there.')}):tr('Could not read move {n} for White ("{m}"): {why}',{n:(pl>>1)+1,m:g.moves[i].slice(0,12),why:r.amb?tr('two different pieces could make it.'):tr('it is not a legal move there.')})),at:i}}
   const m=r.m;list.push({fx:m.fx,fy:m.fy,tx:m.tx,ty:m.ty,pr:m.pr});st=apply(st,m);
  }
  if(!list.length&&!fen0)return{err:tr('No moves found in that PGN.'),at:0};
  const RES=/^(1-0|0-1|1\/2-1\/2)$/;
  let res=RES.test(g.res)?g.res:RES.test(T.Result)?T.Result:'*';
  if(!legal(st).length)res=check(st,st.t==='w')?(st.t==='w'?'0-1':'1-0'):'1/2-1/2';
  const key=[M,P.s.b.join(),P.s.t,P.s.c,movesSig(list),T.White||'',T.Black||'',T.Date||'',res].join('|');
  return{mode:M,fen0,list,res,tags:T,raw:g.raw,key};
 }finally{mode=m0}
}
const readSaved=r=>{const g=pgnGames(r.pgn)[0];return g?readGame(g):{err:tr('That saved game is empty.')}};

/* ───────── import and open ───────── */
function setMsg(t,bad){const e=$g('impMsg');if(e){e.textContent=t;e.className='cap'+(bad?' bad':'');const f=t&&$g('pasteF');if(f)f.open=true}}
const impFail=t=>{setMsg(t,1);const e=$g('impMsg');if(e&&e.scrollIntoView)e.scrollIntoView({block:'nearest'});return false};
function toast(t){
 let e=$g('toast');if(!e){e=document.createElement('div');e.id='toast';e.setAttribute('role','status');document.body.appendChild(e)}
 e.textContent=t;e.className='show';clearTimeout(e._to);e._to=setTimeout(()=>{e.className=''},4000);
}
const FULL=tr('There is no room left on this device for saved games. Delete some, then try again.');
/* a review, lesson, puzzle or the opening explorer borrows the board: give it back before touching the game */
function leaveScreens(){
 if(typeof RV!=='undefined'&&RV.on)closeReview();
 if(typeof lnClose==='function')lnClose();
 if(BX&&BX.close)BX.close();
 if(typeof PZ!=='undefined'&&PZ.on)pzClose();
 if(pend)cancelPromo();
}
/* adds a read game to the list a, unless that very game is already in it */
function addRecord(a,g){
 const ms=movesSig(g.list),old=a.find(r=>(r.mode||'flat')===g.mode&&r.n===g.list.length&&(r.ms===undefined||r.ms===ms)&&readSaved(r).key===g.key);
 if(old)return{r:old,dup:true};
 const P=pgnPlayers(g.tags),w=g.res==='1-0'?'White wins':g.res==='0-1'?'Black wins':g.res==='*'?'':'Draw';
 const r={id:newId(a),pgn:g.raw,res:g.res,txt:w?w+' — imported game':'',n:g.list.length,ms,
  opp:P?(P.wn||'?')+' – '+(P.bn||'?'):'Imported game',mode:g.mode,you:'',imp:1};
 a.unshift(r);if(typeof MG!=='undefined')MG.imported(g);return{r,dup:false};
}
/* puts a saved game on the board; g is its parsed form when already known */
function showRecord(r,g){
 /* an unfinished game that was set aside: continue it with its opponent and clocks */
 if(r.res==='*'&&r.g&&resumeGame(r.g)){curArchId=r.id;archived=false;saveGame();updBtns();return true}
 g=g||readSaved(r);
 if(g.err)return impFail(g.err);
 mode=g.mode;vsAI=false;tc=0;newGame(g.fen0);
 if(!replayMoves(g.list)){newGame();return impFail(tr('Could not replay that game.'))}
 PNAMES=pgnPlayers(g.tags);
 archived=r.res!=='*';curArchId=r.id;sel=null;ANIM=null;FXL=[];tk=Date.now();
 status();
 if(!over&&r.res!=='*')end(r.txt||(r.res==='1-0'?'White wins':r.res==='0-1'?'Black wins':'Draw'),true);
 saveGame();
 if(typeof Voice!=='undefined')Voice.stop();
 viewTo(0);
 return true;
}
function openSaved(id){
 leaveScreens();
 /* is it the unfinished game that is already on the board? then it stays as it is, with its latest moves */
 const c=id===curArchId&&!over&&histRead().find(x=>x.id===id),same=!!c&&c.res==='*'&&(!c.imp||c.ms===movesSig(mlog));
 const kept=same?'':shelveGame();
 if(kept===null)return impFail(FULL);
 const r=histRead().find(x=>x.id===id);
 if(!r){histRender();return impFail(tr('That game is no longer saved.'))}
 if(!same&&!showRecord(r))return false;
 closeMenu();setMsg('');sfx('start');
 if(kept)toast(tr('Your unfinished game is kept in Saved games.'));
 return true;
}
/* pasted text that is one FEN (not a PGN): the completed FEN, or null when it is not one */
function fenText(t){
 const m=/^(?:FEN\b\s*[:=]?\s*)?["']?((?:[pnbrqk1-8]+\/){7}[pnbrqk1-8]+)((?:\s+[^\s"']+){0,5})["']?$/i.exec(t);
 if(!m)return /^(?:FEN\b\s*[:=]?\s*)?["']?(?:[pnbrqk1-8]+\/){3}/i.test(t)?'':null;
 const rest=m[2].trim(),r=m[1].split('/'),
  /* a bare Fischer random start, pasted while playing Fischer random, keeps its castling */
  z=typeof sM!=='undefined'&&sM==='frc'&&r.length===8&&r[0].length===8&&r[1]==='pppppppp'&&r[6]==='PPPPPPPP'&&r[0].toUpperCase()===r[7]&&r.slice(2,6).join('')==='8888';
 return m[1]+' '+(rest||'w '+(m[1]===START.split(' ')[0]||z?'KQkq':'-'));
}
function loadFEN(f){
 /* a position belongs to the board the player is on */
 const M=typeof sM!=='undefined'&&MODES[sM]?sM:mode,m0=mode;mode=M;
 const p=f&&parseFEN(f,M==='frc'),why=p&&posProblem(p);mode=m0;
 if(!p)return impFail(tr('That FEN is not complete or not valid.'));
 if(why)return impFail(tr('That position is not possible.')+' '+why);
 leaveScreens();
 const kept=shelveGame();if(kept===null)return impFail(FULL);
 mode=M;side=p.s.t;newGame(f);saveGame();
 impTxt.value='';closeMenu();setMsg('');sfx('start');
 if(kept)toast(tr('Your unfinished game is kept in Saved games.'));
 return true;
}
/* several games in one paste: all go to the list, and the board is left alone */
function addMany(good,bad,note){
 const a=histRead();let added=0;
 for(let i=good.length-1;i>=0;i--)if(!addRecord(a,good[i]).dup)added++;
 if(added&&!histWrite(a))return impFail(FULL);
 if(good.some(g=>g.mode!==sM))histAll=true;
 histRender();impTxt.value='';
 const dup=good.length-added;
 setMsg((added?I18N.tn(added,'Added {n} game to Saved games below.','Added {n} games to Saved games below.'):'')+(dup?' '+I18N.tn(dup,'{n} was already there.','{n} were already there.'):'')+(bad?' '+tr('{n} could not be read ({why})',{n:bad,why:note}):''),bad?1:0);
 sfx('start');
 return true;
}
function importGame(text){
 const t=pgnClean(text).trim();
 if(!t)return impFail(tr('Paste a PGN or a FEN first.'));
 if(/^(https?:\/\/|www\.|lichess\.org\/|chess\.com\/)\S*$/i.test(t))return impFail(tr('That is a link, and the app cannot fetch games from the web. Open the game there, copy its PGN and paste it here.'));
 const f=fenText(t);if(f!==null)return loadFEN(f);
 const all=pgnGames(t),games=all.slice(0,MAXIMP).map(readGame),good=games.filter(g=>!g.err),NOT=tr('That is not a PGN or a FEN.');
 if(!all.length)return impFail(NOT);
 const k=games.findIndex(g=>g.err);
 if(!good.length){
  const x=all[0],plain=all.length===1&&!x.numbered&&!Object.keys(x.tags).length&&games[0].at===0;
  return impFail(plain?NOT:all.length>1?tr('None of the {n} games could be read. Game 1: {why}',{n:all.length,why:games[0].err}):games[0].err);
 }
 if(all.length>1){
  const extra=all.length-games.length,bad=games.length-good.length;
  const ok=addMany(good,bad,bad?'game '+(k+1)+': '+games[k].err:'');
  if(ok&&extra)setMsg($g('impMsg').textContent+' '+tr('Only the first {n} games of a paste are read.',{n:MAXIMP}),1);
  return ok;
 }
 const g=good[0];
 leaveScreens();
 const kept=shelveGame();if(kept===null)return impFail(FULL);
 const a=histRead(),{r,dup}=addRecord(a,g),saved=dup||histWrite(a);
 if(!showRecord(r,g))return false;
 if(!saved)curArchId=null;
 histRender();
 /* show the list of the board this game is played on, so the game is in it */
 if(typeof setWorld==='function'&&sM!==g.mode)setWorld(g.mode);
 impTxt.value='';closeMenu();setMsg('');sfx('start');
 if(!saved)toast(FULL);else if(dup)toast(tr('This game was already in your saved games.'));else if(kept)toast(tr('Your unfinished game is kept in Saved games.'));
 return true;
}
const impTxt=$g('imp');
impTxt.oninput=()=>setMsg('');
/* Opening a game never replaces a saved one, and a game in progress is kept, so there is nothing to ask. Leaving a game
   against another device is the exception: it would drop the other player. */
function guardGo(b,fn){
 if(!net||over||!sans.length){disarm(b);return fn()}
 arm(b,tr('Leave network game?'),fn);
}
$g('impGo').onclick=e=>guardGo(e.currentTarget,()=>importGame(impTxt.value));
/* the WebView blocks the web clipboard, so the app reads it natively (MainActivity Bridge.paste) */
$g('impPaste').onclick=async()=>{
 let t;
 try{t=NA&&NA.paste?NA.paste():await navigator.clipboard.readText()}catch(e){return impFail(tr('Paste is blocked here: long-press the box and choose Paste.'))}
 if(!t||!String(t).trim())return impFail(tr('Nothing to paste: copy a PGN or a FEN first.'));
 impTxt.value=t;setMsg(tr('Pasted. Tap Load.'));
};
histRender();
histLoad();
