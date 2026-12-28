/* Coach hints: short warnings in casual games against the computer (Settings > Board > Coach hints, off by default).
   Before your move: the computer threatens mate in one, or one of your pieces is attacked and not defended enough.
   After your move: it allowed mate in one, missed a mate in one, left material to be taken, or missed a free capture.
   The mate checks are exact. Material is counted by playing out the captures on the square with the app's own rules (so
   every surface works), and warnings about material after your move are confirmed by a short search of the built-in
   engine, so a deliberate sacrifice is not called a mistake. The coach never plays a move for you, and stays quiet in
   two-player and network games, in Game review, in the opening explorer and while you browse earlier moves.
   Every hint is also sent as a plain text event, for voice commentary or anything else that wants it:
     window.addEventListener('coachhint', e => e.detail)   // {text, kind, sq}
   and, when voice commentary for games is on, it is read out with the computer's next move. Loaded after app.js. */
const CO={on:false,n:-1,pre:null,warned:new Map(),said:[],cur:null,tok:0,tm:0};
try{CO.on=localStorage.getItem('cos_coach')==='1'}catch(e){}
const CO_V={p:1,n:3,b:3,r:5,q:9,k:0},CO_NM={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'};
/* a hint in English (which the recordings are chosen by) and as shown; v: {sq, piece: an English piece name} */
const CO_LE={pawn:'le pion',knight:'le cavalier',bishop:'le fou',rook:'la tour',queen:'la dame',king:'le roi'};
function coSaid(s,v,und){
 const fill=(t,w)=>t.replace(/\{(\w+)\}/g,(m,k)=>w[k]),end=und?' Undo takes it back.':'';
 return{en:fill(s,v||{})+end,text:fill(tr(s),{...v,piece:v&&v.piece&&tr(v.piece),le:v&&CO_LE[v.piece]})+(und?' '+tr('Undo takes it back.'):'')};
}
const coachActive=()=>CO.on&&vsAI&&!net&&!BX&&!(typeof RV!=='undefined'&&RV.on)&&!(typeof LN!=='undefined'&&LN.on)&&!(typeof PZ!=='undefined'&&PZ.on);
const coVal=p=>CO_V[p.toLowerCase()]||0;

/* what the side to move wins by capturing on (x,y) and letting the exchange play out (least valuable piece first) */
function coSee(P,x,y,d,L){
 const t=P.b[y*8+x];if(!t||d>8)return 0;
 L=(L||legal(P)).filter(m=>m.tx===x&&m.ty===y&&m.k!=='c'&&m.k!=='e');
 if(!L.length)return 0;
 let best=null,bv=1e9;for(const m of L){const p=P.b[m.fy*8+m.fx],v=p.toLowerCase()==='k'?100:coVal(p);if(v<bv){bv=v;best=m}}
 const Q=apply(P,best);/* a pawn reaching the last rank becomes a queen */
 return Math.max(0,coVal(t)-coSee(Q,x,y,d+1));
}
/* a mate in one for the side to move, or null */
function coMate1(P,L){for(const m of L||legal(P)){const Q=apply(P,m);if(check(Q,Q.t==='w')&&!legal(Q).length)return m}return null}
/* the same position with the other side to move (only when the side to move is not in check) */
const coPass=P=>check(P,P.t==='w')?null:{...P,t:P.t==='w'?'b':'w',ep:null};
/* the opponent's best gain against one side's pieces, with the opponent to move in P */
function coWorst(P,mine){
 const L=legal(P);let w=null;
 for(let i=0;i<64;i++){const p=P.b[i];if(!p||p.toLowerCase()==='k'||(p<'a')!==mine)continue;
  const g=coSee(P,i%8,i>>3,0,L);if(g>=2&&(!w||g>w.g))w={g,x:i%8,y:i>>3,p}}
 return w;
}
const coHuman=()=>hw?'w':'b';

/* called from status() after every move, undo and new game */
function coachPos(){
 const n=sans.length;
 if(!coachActive()||over&&n===CO.n){CO.n=n;if(!coachActive())coachHide();return}
 const back=n<CO.n||n===0;const prevN=CO.n;CO.n=n;
 if(back){CO.pre=null;CO.warned.clear();coachHide();return}
 const H=coHuman(),hm=n===prevN+1&&snaps.length&&snaps[snaps.length-1].s.t===H&&mlog.length===n;
 if(hm)coPost(snaps[snaps.length-1].s,mlog[n-1],s,n);
 if(!over&&s.t===H)coPre(s,n);
}
/* your turn: is something about to go wrong? */
function coPre(P,n){
 const H=P.t,L=legal(P);
 /* a free capture for you, kept to tell you afterwards if you miss it (never shown before you move) */
 let cap=null;for(let i=0;i<64;i++){const p=P.b[i];if(!p||(p<'a')===(H==='w')||p.toLowerCase()==='k')continue;const g=coSee(P,i%8,i>>3,0,L);if(g>=2&&(!cap||g>cap.g))cap={g,x:i%8,y:i>>3,p}}
 CO.pre={n,cap,mate:!!coMate1(P,L)};
 const Z=coPass(P);if(!Z)return;
 const mt=coMate1(Z);
 if(mt){coachSay(coSaid('The computer threatens mate in one on {sq}.',{sq:sq(mt.tx,mt.ty)}),'threat',[mt.tx,mt.ty],n);return}
 const w=coWorst(Z,H==='w');
 if(w)coachSay(coSaid('Your {piece} on {sq} is attacked and not defended enough.',{piece:CO_NM[w.p.toLowerCase()],sq:sq(w.x,w.y)}),'hanging',[w.x,w.y],n);
}
/* your move was just played: P before, m the move, Q after */
function coPost(P,m,Q,n){
 const H=P.t,und=!net&&snaps.length>0;
 if(!legal(Q).length)return;/* you gave mate or stalemate: nothing to add */
 const mt=coMate1(Q);
 if(mt){coachSay(coSaid('That move lets the computer mate in one.',null,und),'allowed-mate',[mt.tx,mt.ty],n,true);return}
 const pre=CO.pre&&CO.pre.n===n-1?CO.pre:null;
 if(pre&&pre.mate){coachSay(coSaid('You had a mate in one there.'),'missed-mate',null,n,true);return}
 const got=m.k==='e'?1:P.b[m.ty*8+m.tx]?coVal(P.b[m.ty*8+m.tx]):0;
 const w=coWorst(Q,H==='w'),loss=w?w.g-got:0;
 const missed=pre&&pre.cap&&pre.cap.g-got>=2&&!(m.tx===pre.cap.x&&m.ty===pre.cap.y)?pre.cap:null;
 if(loss<2&&!missed)return;
 /* confirm with a short engine search: did the move really cost about a piece? */
 const tok=++CO.tok,hist=snaps.map(z=>z.s);
 Promise.all([Eng.searchAsync(mode,P,{ms:150,maxDepth:64,noise:0,hist:hist.slice(0,-1)}),Eng.searchAsync(mode,Q,{ms:150,maxDepth:64,noise:0,hist})]).then(([a,b])=>{
  if(tok!==CO.tok||sans.length<n||!coachActive()||!a||!b)return;
  const drop=a.cp+b.cp;/* both are from the side to move: before the move it was you, after it the computer */
  if(drop<150)return;
  if(loss>=2)coachSay(coSaid('That move leaves your {piece} on {sq} open to capture.',{piece:CO_NM[w.p.toLowerCase()],sq:sq(w.x,w.y)},und),'hung',[w.x,w.y],n,true);
  else coachSay(coSaid('You could have won the {piece} on {sq}.',{piece:CO_NM[missed.p.toLowerCase()],sq:sq(missed.x,missed.y)}),'missed-capture',Q.b[missed.y*8+missed.x]?[missed.x,missed.y]:null,n,true);
 }).catch(()=>{});
}

/* ───── showing a hint ───── */
let coBox=null;
function coachSay(said,kind,at,n,post){
 const text=said.text;
 const key=kind+'|'+(at?at.join(','):'');
 if(!post){const w=CO.warned.get(key);if(w!=null&&n-w<=2){CO.warned.set(key,n);return}CO.warned.set(key,n)}/* no repeats from one turn to the next */
 CO.cur={text,kind,sq:at,n:post?n-1:n,t:Date.now()};CO.said.push(said);
 if(!coBox){coBox=document.createElement('div');coBox.className='coach';coBox.setAttribute('role','status');coBox.innerHTML='<b>'+tr('Coach')+'</b><span></span>';coBox.onclick=coachHide;document.querySelector('.bw').appendChild(coBox)}
 coBox.querySelector('span').textContent=text;
 const d=at?dc(at[0],at[1]):null;coBox.classList.toggle('top',!d||d[1]>=4);coBox.classList.toggle('bot',!!d&&d[1]<4);
 coBox.classList.add('show');coBox.classList.remove('away');
 clearTimeout(CO.tm);CO.tm=setTimeout(coachHide,9000);
 try{window.dispatchEvent(new CustomEvent('coachhint',{detail:{text,kind,sq:at?sq(at[0],at[1]):null}}))}catch(e){}
 draw();
}
function coachHide(){clearTimeout(CO.tm);if(coBox)coBox.classList.remove('show');if(CO.cur){CO.cur=null;if(typeof draw==='function'&&s)draw()}}
/* hints not yet read out, read with the computer's next move */
function coachLine(){const t=CO.said.map(h=>h.text).join(' ');CO.said=[];return t?' '+t:''}
/* the same hints one by one, for js/voice.js */
function coachTake(){const a=CO.said;CO.said=[];return a}
/* a ring on the square the hint is about, while the game's latest position is on the board */
function drawCoach(){
 const c=CO.cur,off=!c||BX||(typeof RV!=='undefined'&&RV.on)||(typeof LN!=='undefined'&&LN.on)||(typeof PZ!=='undefined'&&PZ.on)||viewI>=0;
 if(coBox)coBox.classList.toggle('away',!!off&&!!c);
 if(off||!c.sq||sans.length-c.n>2)return;
 const d=dc(c.sq[0],c.sq[1]),x=P+(d[0]+.5)*C,y=P+(d[1]+.5)*C;
 ctx.save();ctx.strokeStyle=/threat|mate/.test(c.kind)?'#d9392b':'#e67e22';ctx.lineWidth=Math.max(2,C*.07);ctx.globalAlpha=.9;
 ctx.beginPath();ctx.arc(x,y,C*.44,0,7);ctx.stroke();ctx.restore();
}

/* ───── the switch in Settings > Board ───── */
const coB=document.getElementById('coach');
function updCoach(){swr(coB,tr('Coach hints vs computer'),tr(CO.on?'On':'Off'),CO.on)}
coB.onclick=()=>{CO.on=!CO.on;try{localStorage.setItem('cos_coach',CO.on?'1':'0')}catch(e){}updCoach();CO.n=-1;CO.pre=null;CO.warned.clear();CO.said=[];
 if(CO.on){CO.n=sans.length-1;if(!over&&s.t===coHuman()&&coachActive())coPre(s,sans.length);CO.n=sans.length}else coachHide()};
updCoach();
CO.n=sans.length;
