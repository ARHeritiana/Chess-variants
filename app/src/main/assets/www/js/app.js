
const S=560;let P=28,C=(S-2*P)/8,CY=0;
/* The margin around the board. Club draws the board to the screen's edges; the framed looks keep room for their frame and
   the variants' edge lines. Game review keeps room at the sides for the evaluation bars, and crops the unused strips above
   and below (CY: how much of each is left out of the canvas). */
function boardPad(){
 const rv=typeof RV!=='undefined'&&RV.on,wood=!!(TH&&TH.v.tex==='grain'),std=!rv||stdBoard(mode),
  p=rv?(std?26:32):TH&&TH.v.edge?0:14,cy=rv?p-(std&&!wood?1:12):0;/* the variants' wall lines lie outside the board */
 if(p!==P){P=p;C=(S-2*P)/8;BGC=null}
 if(cy!==CY){CY=cy;sizeCanvas()}
 if(rv)boardFit(wood,std);
}
/* Game review keeps page margins (app.css). It is told how much of the canvas is seen: from the evaluation bar's left edge
   to the right edge of the board, or of the second bar. Walnut's rim fills the canvas. */
let FIT='';
function boardFit(wood,std){
 const l=wood?0:BARX,r=wood?S:P+8*C+(std?0:11),k=l+' '+r;
 if(k===FIT)return;
 FIT=k;const st=document.documentElement.style;st.setProperty('--rvk',(S/(r-l)).toFixed(5));st.setProperty('--rvl',(l/(r-l)).toFixed(5));
}
/* soft corners for the board and its bars in Club, like the cards around them */
function roundOff(){
 if(!ctx.roundRect)return;
 const cut=(x,y,w,h,r)=>{ctx.beginPath();ctx.rect(x-1,y-1,w+2,h+2);ctx.roundRect(x,y,w,h,r);ctx.fill('evenodd')};/* a unit wider, or the old edge is left as a hairline */
 ctx.save();ctx.globalCompositeOperation='destination-out';ctx.fillStyle='#000';
 cut(P,P,8*C,8*C,10);cut(BARX,P,BARW,8*C,5);cut(S-BARX-BARW,P,BARW,8*C,5);ctx.restore();
}
/* the backing store: the 560-unit square, less the cropped strips */
function sizeCanvas(){cv.width=Math.round(S*DPR);cv.height=Math.round((S-2*CY)*DPR);cv.style.aspectRatio=S+'/'+(S-2*CY);BGC=null}
const cv=document.getElementById('cv'),ctx=cv.getContext('2d');
let DPR=Math.min(2,Math.max(1,window.devicePixelRatio||1));sizeCanvas();ctx.setTransform(DPR,0,0,DPR,0,0);
/* keep the canvas sharp at any board size: backing store = on-screen size x device pixel ratio (the board is drawn on a 560-unit grid) */
function fitCanvas(){
 const r=cv.getBoundingClientRect();if(!r.width)return;
 const d=Math.min(3.2,Math.max(1,r.width*(window.devicePixelRatio||1)/S));
 if(Math.abs(d-DPR)<.04)return;
 DPR=d;sizeCanvas();if(typeof s!=='undefined'&&s)draw();
}
const MODES={
 flat:{name:'Standard',info:'The ordinary board: all four edges are walls.'},
 frc:{name:'Fischer random',info:'**Chess960:** the back-rank pieces start shuffled. Both sides get the same order, with the bishops on opposite colours and the king between the rooks. Everything else is ordinary chess.'},
 bs:{name:'Bounce · sides',info:'**Bishops and queens bounce** off the a- and h-file walls, like a billiard ball, and keep going. The top and bottom stay walls. A slide stops if it comes back to its start square.'},
 ba:{name:'Bounce · all walls',info:'**Bishops and queens bounce** off all four walls, like a billiard ball. A slide stops if it comes back to its start square. The other pieces move as usual.'},
 cyl:{name:'Cylinder',info:'**The a- and h-files are joined.** Pieces slide, jump and capture across that seam. The top and bottom stay walls.'}
};
/* Fischer random (Chess960) is the ordinary board with another start position and freer castling: it shares Classical's
   movement, engines (but for Maia) and draw rules */
const stdBoard=m=>m==='flat'||m==='frc';
/* which computer opponents a board cannot have: Maia knows only the usual start, and Stockfish only the ordinary board */
const oppBanned=(m,o)=>(m==='flat'?'':m==='frc'?'mx':'msx').includes(o[0]);
/* start position n (0 to 959, Scharnagl's numbering; 518 is the usual one): White's back rank, a to h */
function f960Rank(n){
 const r=Array(8).fill(''),empty=()=>[0,1,2,3,4,5,6,7].filter(i=>!r[i]);
 r[2*(n%4)+1]='B';n=n/4|0;r[2*(n%4)]='B';n=n/4|0;r[empty()[n%6]]='Q';n=n/6|0;
 const e=empty(),[i,j]=[[0,1],[0,2],[0,3],[0,4],[1,2],[1,3],[1,4],[2,3],[2,4],[3,4]][n];r[e[i]]=r[e[j]]='N';
 const [a,k,h]=empty();r[a]=r[h]='R';r[k]='K';
 return r.join('');
}
const f960FEN=n=>{const w=f960Rank(n);return w.toLowerCase()+'/pppppppp/8/8/8/8/PPPPPPPP/'+w+' w KQkq - 0 1'};
/* the number of a position whose back ranks are a Chess960 start, or -1 */
function f960Number(b){const w=b.slice(56).join('');if(w.toLowerCase()!==b.slice(0,8).join(''))return -1;for(let n=0;n<960;n++)if(f960Rank(n)===w)return n;return -1}
/* a FEN's castling field. rf (rook files for K Q k q) is only on Fischer random positions: written as X-FEN, the usual
   letters for the outermost rook and the rook's file otherwise */
function castleField(t){
 if(!t.rf)return t.c||'-';
 let o='';
 for(const ch of t.c){
  const i='KQkq'.indexOf(ch),w=i<2,r=w?56:0,R=w?'R':'r',f=t.rf[i];let outer=true;
  if(i%2){for(let x=0;x<f;x++)if(t.b[r+x]===R)outer=false}else for(let x=f+1;x<8;x++)if(t.b[r+x]===R)outer=false;
  o+=outer?ch:String.fromCharCode((w?65:97)+f);
 }
 return o||'-';
}
/* what move m takes in position P (castling in Fischer random is written "king takes own rook": that is no capture) */
const captured=(P,m)=>m.k==='c'?null:m.k==='e'?(P.t==='w'?'p':'P'):P.b[m.ty*8+m.tx]||null;
/* Commands that are hard to undo (resign, draw, delete a saved game, end the game in progress) ask for a second tap.
   The first tap arms the button and its label asks; the second counts only after a short pause, so a double tap,
   a bounce or a stray touch never fires it, and only for a few seconds. */
const ARM_GAP=450,ARM_WIN=4000;
function arm(b,ask,fn,set){
 const t=performance.now(),A=b._arm;
 if(A&&t-A.t<ARM_GAP)return false;
 if(A&&t-A.t<=ARM_WIN){disarm(b);fn();return true}
 disarm(b);const lb=b.querySelector(':scope>span:not(.si)');
 b._arm={t,h:b.innerHTML,set:set||(x=>{if(lb)lb.textContent=x;else b.textContent=x})};
 b._arm.set(ask);b.classList.add('armed');{let L=document.getElementById('armLive');if(!L){L=document.createElement('div');L.id='armLive';L.className='srlive';L.setAttribute('role','status');document.body.appendChild(L)}L.textContent=ask}b._arm.to=setTimeout(()=>disarm(b),ARM_WIN);return false;
}
function disarm(b){const A=b&&b._arm;if(!A)return;clearTimeout(A.to);b._arm=null;b.innerHTML=A.h;b.classList.remove('armed')}
/* buttons that appear by themselves (the result card, the bars from the other device or the updater) ignore taps for a
   moment, so a tap meant for what was under the finger a moment ago does not land on them */
function freshen(el,ms){if(!el)return;el.classList.add('fresh');clearTimeout(el._fr);el._fr=setTimeout(()=>el.classList.remove('fresh'),ms||650)}
let mode='flat',s,sel=null,moves=[],over=false,pend=null,hist={},vsAI=true,blv=3,mlv=1500,slv=0,bot='',mlog=[],busy=false,last=null,sans=[],caps=[],side='w',hw=true,FLP=false,KI=-1,showHints=true,prevSt='',snd=true,flipT=false,flipP=false,keep=true,mate=false,bn=true;
try{showHints=localStorage.getItem('cos_hints')!=='0';snd=localStorage.getItem('cos_snd')!=='0';flipT=localStorage.getItem('cos_flip')==='1';keep=localStorage.getItem('cos_wake')!=='0';flipP=localStorage.getItem('cos_fp')==='1'}catch(e){}

function step(x,y,dx,dy){
 let nx=x+dx,ny=y+dy,f=1;
 if(nx<0||nx>7){if(mode!=='cyl')return null;nx=(nx+8)%8}
 if(ny<0||ny>7)return null;
 return [nx,ny,f];
}
const MAIAS=['m1100','m1500','m1900'],SFIDS=['s1500','s2000','s2500','s3190'],BIDS=['b1','b3','b10','b30'],LAST={m:'m1500',s:'s2000',b:'b3',n:'n',x:'xall1200'},
 BOTIDS=typeof BotBrain!=='undefined'?BotBrain.IDS:[],
 oid=()=>bot?bot:slv?'s'+slv:mlv?'m'+mlv:'b'+blv,
 setOpp=o=>{mlv=slv=0;bot='';if(o[0]==='x'){bot=o;return}if(o[0]==='m')mlv=+o.slice(1);else if(o[0]==='s')slv=+o.slice(1);else blv=BIDS.includes(o)?+o.slice(1):3},
 engOf=o=>o==='h'?'h':o==='n'?'n':o[0]==='x'?'x':o[0]==='m'?'m':o[0]==='s'?'s':'b';
const tcl=(m,i)=>(m%1?m:m|0)+' | '+i,TCS=[[0,0,tr('No clock')],[5,0,'5 | 0']];
/* net: null, or the network game played against another device {gid,role,peer,host,port} (see lan.js) */
let net=null;
/* players' names from an imported PGN ({w,b}, already cleaned up by pgnPlayers in games.js), shown beside the board */
let PNAMES=null;
/* the saved game (games.js) that is on the board, if it is one */
let curArchId=null;
/* the game of the database (gamedb.js, My games) that is on the board, if it is one */
let curDb=null;
/* BX: another screen that borrows the board (the opening explorer, explore.js): {board,sel,moves,pos,play,list,strip,nav,go,click,key,close,draw}; null for the game */
let BX=null;
let tc=0,clk=[0,0],tk=Date.now(),snaps=[],mf=false,viewI=-1,HINT=null,startFen='',startPly=0,autoQ=false,coords=true,archived=false,hintBusy=false;
try{autoQ=localStorage.getItem('cos_aq')==='1';coords=localStorage.getItem('cos_crd')!=='0'}catch(e){}
try{const v=JSON.parse(localStorage.getItem('cos_tcv')||'null');if(v)TCS[1]=[v[0],v[1],tcl(v[0],v[1])];tc=+localStorage.getItem('cos_tc2')===1?1:0}catch(e){}
const fmt=ms=>ms>0&&ms<20000?(ms/1000).toFixed(1):((Math.ceil(Math.max(0,ms)/1000)/60|0)+':'+String(Math.ceil(Math.max(0,ms)/1000)%60).padStart(2,'0'));
function tickClock(){const n=Date.now(),d=n-tk;tk=n;if(!TCS[tc][0]||over||sans.length<1||BX||(typeof RV!=='undefined'&&RV.on)||(typeof LN!=='undefined'&&LN.on)||(typeof PZ!=='undefined'&&PZ.on)||(!net&&(document.documentElement.classList.contains('nav')||document.documentElement.classList.contains('mg'))))return;const i=s.t==='w'?0:1;clk[i]-=d;if(clk[i]<=0){clk[i]=0;if(net&&typeof lanFlag==='function'){lanFlag(i);return}const w=i===0;end((w?'White':'Black')+' ran out of time \u2014 '+(w?'Black':'White')+' wins')}}
function updClk(){for(const c of['w','b']){const e=document.getElementById('clk_'+c);if(!e)continue;const i=c==='w'?0:1;const v=fmt(clk[i]);if(e.textContent!==v)e.textContent=v;e.classList.toggle('act',!over&&s.t===c&&sans.length>=1);e.classList.toggle('low',clk[i]<20000);
 /* for a clock drawn with a face (Walnut): the hand reaches twelve as the time runs out, and the flag falls */
 const m=(360-(clk[i]/60000%60)*6).toFixed(1)+'deg';if(e._m!==m){e._m=m;e.style.setProperty('--m',m)}e.classList.toggle('fell',clk[i]<=0)}}
setInterval(()=>{tickClock();updClk()},100);
/* the WebView freezes timers while the app is in the background: don't charge that time to the player on move */
window.__resume=()=>{tk=Date.now()};
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')tk=Date.now()});
let undoT=0;
function undo(){
 if(busy||!snaps.length||net)return;
 const t0=performance.now();if(t0-undoT<350)return;undoT=t0;/* a double tap takes back one move, not two */
 let sn;do{sn=snaps.pop()}while(vsAI&&snaps.length&&sn.s.t!==(hw?'w':'b'));
 ANIM=VANIM=null;viewI=-1;HINT=null;s=sn.s;hist=sn.h;gameH=sn.g;last=sn.l;sans.length=sn.n;mlog.length=sn.n;caps.length=sn.c;clk=sn.k;tk=Date.now();
 over=false;sel=null;pend=null;hidePromo();moves=legal(s);hist[posKey()]--;status();draw();sfx('move');if(typeof Voice!=='undefined')Voice.gameUndo();maybeAI();
}
function fen(){let r=[];for(let y=0;y<8;y++){let t='',n=0;for(let x=0;x<8;x++){const p=s.b[y*8+x];if(p){if(n)t+=n;n=0;t+=p}else n++}if(n)t+=n;r.push(t)}return r.join('/')+' '+s.t+' '+castleField(s)+' '+(s.ep?'abcdefgh'[s.ep.sq[0]]+(8-s.ep.sq[1]):'-')+' '+s.hm+' '+(((sans.length+startPly)>>1)+1)}
function resText(){return typeof RV!=='undefined'&&RV.on&&RV.saved?RV.saved.txt:stEn(document.getElementById('st'))}
function pgn(){const t=resText(),res=over?(/White wins/.test(t)?'1-0':/Black wins/.test(t)?'0-1':'1/2-1/2'):'*',d=new Date(),H=(k,v)=>'['+k+' "'+v+'"]\n',ai=net?(net.peer||'Other device'):bot?Bots.title(bot):mlv?'Maia '+mlv:slv?'Stockfish'+(slv<3190?' ('+slv+')':''):'Built-in engine ('+blv+' s)';
 let o=H('Event','Chess')+H('Site','?')+H('Date',d.getFullYear()+'.'+String(d.getMonth()+1).padStart(2,'0')+'.'+String(d.getDate()).padStart(2,'0'))+H('White',vsAI?(hw?'You':ai):PNAMES&&PNAMES.wn||'White')+H('Black',vsAI?(hw?ai:'You'):PNAMES&&PNAMES.bn||'Black')+(!vsAI&&PNAMES&&PNAMES.we?H('WhiteElo',PNAMES.we):'')+(!vsAI&&PNAMES&&PNAMES.be?H('BlackElo',PNAMES.be):'')+H('Result',res);
 if(startFen)o+=H('SetUp','1')+H('FEN',startFen);if(mode!=='flat')o+=H('Variant',mode==='frc'?'Chess960':MODES[mode].name);if(TCS[tc][0])o+=H('TimeControl',TCS[tc][0]*60+(TCS[tc][1]?'+'+TCS[tc][1]:''));
 let m='';for(let i=0;i<sans.length;i++){const pl=i+startPly;m+=(pl%2?(i?'':((pl>>1)+1)+'... '):((pl>>1)+1)+'. ')+sans[i]+' '}return o+'\n'+m+res}
let sM=mode,sO=vsAI?oid():'h',sS=side,sT=tc,sMin=TCS[1][0],sInc=TCS[1][1],hapt=true,lastTab='set';
try{const b=localStorage.getItem('cos_lastbot');if(b&&BOTIDS.includes(b))LAST.x=b}catch(e){}
/* the Fischer random start position chosen on the Play tab: 0 to 959, or null for a new random one each game */
let sN=null;
try{hapt=localStorage.getItem('cos_hap')!=='0';lastTab=localStorage.getItem('cos_tab')||'set';
 const j=JSON.parse(localStorage.getItem('cos_new')||'null');
 if(j){if(MODES[j.m])sM=j.m;if(/^[123]$/.test(j.o))j.o='b3';/* the old easy/medium/hard levels became a thinking time */
  if(['h','n'].concat(BIDS,MAIAS,SFIDS,BOTIDS).includes(j.o))sO=j.o;if(['w','b','r'].includes(j.s))sS=j.s;sT=j.t?1:0;if(j.n>0)sMin=j.n;if(j.i>=0)sInc=j.i;if(Number.isInteger(j.p)&&j.p>=0&&j.p<960)sN=j.p;
  if(oppBanned(sM,sO))sO=sM==='frc'?'s1500':'b3';mode=sM;vsAI=sO!=='h'&&sO!=='n';if(vsAI)setOpp(sO);side=sS;tc=sT;TCS[1]=[sMin,sInc,tcl(sMin,sInc)]}}catch(e){}
/* a row with its value at the end; On and Off are drawn as a switch by the themes */
function swr(b,l,v,on){const tg=['On','Off','Shown','Hidden'].some(x=>v===tr(x));if(tg&&b.setAttribute){b.setAttribute('role','switch');b.setAttribute('aria-checked',on?'true':'false')}b.innerHTML='<span>'+l+'</span><b class="sw'+(on?' on':'')+(tg?' tg':'')+'">'+v+'</b>'}
function updHint(){swr(hb,tr('Show valid moves'),tr(showHints?'On':'Off'),showHints)}
function updSnd(){swr(sb,tr('Sound effects'),tr(snd?'On':'Off'),snd)}
function updHap(){const ok=!!navigator.vibrate||!!NA;swr(document.getElementById('hap'),tr('Haptic feedback'),!ok?tr('N/A'):tr(hapt?'On':'Off'),ok&&hapt)}
function updFlip(){swr(fb,tr('Flip board each turn'),vsAI?tr('2 players'):tr(flipT?'On':'Off'),flipT&&!vsAI)}
function updVw(){const b=document.getElementById('vw');if(b)swr(b,tr('Board view'),flipped()?tr('Black side'):tr('White side'),mf)}
function updFP(){swr(pb,tr('Flip pieces each turn'),vsAI?tr('2 players'):tr(flipP?'On':'Off'),flipP&&!vsAI)}
function updFS(){swr(fsb,tr('Fullscreen'),!fsOK?tr('N/A'):tr(inFS()?'On':'Off'),inFS())}
function updWake(){swr(wb,tr('Keep screen awake'),!keep?tr('Off'):wakeErr?tr('N/A'):tr('On'),keep&&!wakeErr)}
function vib(k){if(!hapt)return;const p=k==='mate'?[30,40,60]:k==='check'?[15,30,15]:k==='cap'?18:k==='draw'?[20,30,20]:10;try{if(NA)NA.vibrate(JSON.stringify(p));else if(navigator.vibrate)navigator.vibrate(p)}catch(e){}}
/* the app's icon set (design.js), for the buttons built here */
const mi=n=>typeof ico==='function'?ico(n):'',
 sv_=p=>'<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+p+'</svg>',
 dots=n=>[[12],[10.5,13.5],[9,12,15]][n-1].map(x=>'<circle cx="'+x+'" cy="15.3" r=".9" fill="currentColor" stroke="none"/>').join(''),
 cpu=n=>sv_('<rect x="4" y="6" width="16" height="13" rx="3"/><path d="M12 6V3"/><circle cx="9" cy="11" r=".9" fill="currentColor" stroke="none"/><circle cx="15" cy="11" r=".9" fill="currentColor" stroke="none"/>'+dots(n)),
 ICO={bot:mi('pawn'),h:mi('users'),1:cpu(1),2:cpu(2),3:cpu(3),
 flat:sv_('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18" opacity=".45"/>'),
 frc:sv_('<path d="M3 7h3c5 0 6 10 11 10h4M3 17h3c5 0 6-10 11-10h4M18 4l3 3-3 3M18 14l3 3-3 3"/>'),
 cyl:sv_('<path d="M7 5h10M7 19h10M7 5C3 8 3 16 7 19M17 5c4 3 4 11 0 14"/><path d="M12 8v8" opacity=".45"/>'),
 bs:sv_('<path d="M3 3v18M21 3v18" stroke-dasharray="3 2.5"/><path d="M6 20l12-8L6 4"/>'),
 ba:sv_('<rect x="3" y="3" width="18" height="18" rx="2" stroke-dasharray="3 2.5"/><path d="M6 18L11 7l5 10 2-4"/>'),
 t:sv_('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 3h6"/>'),
 snd:sv_('<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 9c1.3 1.3 1.3 4.7 0 6M18.5 6.5c3 3 3 8 0 11"/>'),
 scr:sv_('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>')},
 ddsum=(i,t,v)=>'<span class="si">'+i+'</span><span>'+t+'<br><span class="sub">'+v+'</span></span>',
 sw5=p=>'<span class="sw5">'+p.map(c=>'<i style="background:#'+c+'"></i>').join('')+'</span>',
 SIDES=[['w',tr('Play White')],['b',tr('Play Black')],['r',tr('Random side')]];
function pendNote(){
 const el=document.getElementById('pend'),go=document.getElementById('ng');if(!el||!go)return;disarm(go);
 const now_=(net?tr('Other device'):vsAI?(bot?Bots.title(bot):OPS.find(o=>o[0]===oid())[1].split(':')[0]):tr('Two players'))+' · '+tr(MODES[mode].name)+' · '+(tc?TCS[1][2]:tr('No clock'));
 const diff=String(sO)!==(net?'n':vsAI?oid():'h')||sM!==mode||(sO!=='h'&&sS!==side)||sT!==tc||(sT&&(sMin!==TCS[1][0]||sInc!==TCS[1][1]))||(sM==='frc'&&sN!=null&&startFen!==f960FEN(sN));
 el.hidden=!diff;el.textContent=tr('Playing now: {now}. Your new choices only apply when you start a new game.',{now:now_});
 go.textContent=diff?tr('Start new game with these settings'):tr('Start game');go.classList.toggle('attn',diff);go.dataset.sh=tr('Play');
}
function stg(){if(oppBanned(sM,sO))sO=sM==='frc'?(sO==='m1900'?'s2000':'s1500'):'b3';pendNote();
 try{localStorage.setItem('cos_new',JSON.stringify({m:sM,o:sO,s:sS,t:sT,n:sMin,i:sInc,p:sN==null?undefined:sN}))}catch(e){}
 const $=i=>document.getElementById(i);
 for(const k in MODES){const e=$('m_'+k);if(e)e.classList.toggle('on',k===sM)}
 /* Classical or Variants first; the variants are listed only under Variants */
 const V=sM!=='flat';$('w_c').classList.toggle('on',!V);$('w_v').classList.toggle('on',V);$('w_c').setAttribute('aria-pressed',!V);$('w_v').setAttribute('aria-pressed',V);$('vbox').hidden=!V;if(V)LASTV=sM;
 const eg=engOf(sO);if(eg!=='h')LAST[eg]=sO;if(eg==='x')try{localStorage.setItem('cos_lastbot',sO)}catch(e){}
 for(const [k,n] of LV){const e=$('o_'+k);e.classList.toggle('on',k===sO);e.style.display=eg!=='h'&&engOf(k)===eg?'':'none';if(k===sO)$('ocap').textContent=n}
 if(eg==='h')$('ocap').textContent=tr('Two players on this device');
 if(eg==='n')$('ocap').textContent='';/* the two-device box explains itself */
 const isB=eg==='x',isE=eg!=='h'&&eg!=='n'&&!isB;
 for(const e of['h','n','x','e'])$('e_'+e).classList.toggle('on',e==='e'?isE:e===eg);
 $('e_x').style.display=sM==='flat'?'':'none';if(typeof Bots!=='undefined')Bots.ui();if(isB)$('ocap').textContent='';
 for(const e of['m','s','b']){const b=$('g_'+e);b.classList.toggle('on',e===eg);b.style.display=(e==='m'&&sM!=='flat')||(e==='s'&&!stdBoard(sM))?'none':''}
 $('egbox').style.display=isE?'':'none';$('egName').textContent={m:'Maia',s:'Stockfish',b:tr('Built-in')}[eg]||'';
 $('tm2').style.display=$('lvbox').style.display=isE?'':'none';$('ocap').style.display=isB?'none':'';$('lvlb').textContent=eg==='b'?tr('Thinking time'):tr('Strength');
 $('mcap').textContent=eg==='n'?'':!stdBoard(sM)?(eg==='h'?'':tr('The built-in engine plays this surface. The longer it may think, the stronger it plays.')):eg==='m'?tr('Maia: a neural net trained on human games. It plays like a person of that rating, mistakes included.'):eg==='s'?tr('Stockfish: the strongest open-source engine. Pick an Elo to weaken it, or Max for full strength.'):eg==='b'?tr('The app\'s own search engine: the longer it may think, the stronger it plays. It also plays the Cylinder and Bounce surfaces.'):'';
 for(const [k,n] of SIDES){$('c_'+k).classList.toggle('on',k===sS);if(k===sS)$('scap').textContent=n}
 $('sc').style.display=sO!=='h'?'':'none';
 {const box=$('f960box'),inp=$('f960n');box.hidden=sM!=='frc';
  if(document.activeElement!==inp)inp.value=sN==null?'':sN;
  $('f960r').classList.toggle('on',sN==null);$('f960r').setAttribute('aria-pressed',sN==null);
  $('f960c').textContent=sN==null?tr('A new random position each game. Type a number from 0 to 959 to pick one.'):tr('Position {n}, a to h: {r}',{n:sN,r:I18N.san(f960Rank(sN).split('').join(' '))})+(sN===518?tr(' (the usual one)'):'')}
 if(typeof fmtText==='function')$('sinfo').innerHTML=fmtText(tr(MODES[sM].info));else $('sinfo').textContent=tr(MODES[sM].info);
 if(typeof lanUI==='function')lanUI();
 document.querySelectorAll('.pre').forEach(b=>{const m=+b.dataset.m;b.classList.toggle('on',m===0?!sT:!!sT&&m===sMin&&+b.dataset.i===sInc)});
 const a=$('tmin'),c=$('tinc');if(document.activeElement!==a)a.value=sMin;if(document.activeElement!==c)c.value=sInc;$('tcs').classList.toggle('dim',!sT);
 if(typeof worldSync==='function')worldSync();
}
/* Classical or Variants: the Play tab's surface is that choice. Each side remembers its own last surface and opponent,
   so switching back and forth loses nothing (Maia and Stockfish only play the classical board). */
let LASTV='cyl',LASTCO='';
try{const v=localStorage.getItem('cos_lastv');if(v&&v!=='flat'&&MODES[v])LASTV=v;LASTCO=localStorage.getItem('cos_lastco')||''}catch(e){}
if(sM!=='flat')LASTV=sM;
function setWorld(v){
 if(v==='flat'){if(sM!=='flat'){LASTV=sM;sM='flat';if(LASTCO==='h'||LASTCO==='n'||LV.some(x=>x[0]===LASTCO)||BOTIDS.includes(LASTCO))sO=LASTCO}}
 else{if(sM==='flat'){LASTCO=sO;try{localStorage.setItem('cos_lastco',sO)}catch(e){}}sM=MODES[v]&&v!=='flat'?v:LASTV}
 try{localStorage.setItem('cos_lastv',LASTV)}catch(e){}
 stg();
}
function moveInd(){}/* the themes call it; the tabs need no sliding marker */
function stag(p){[...p.children].forEach((c,i)=>c.style.setProperty('--i',i));p.classList.remove('in');void p.offsetWidth;p.classList.add('in')}
function stagCur(){const p=document.querySelector('#pgb>.pane:not([hidden])');if(p)stag(p)}
/* the five tabs' panes (nav.js shows the page they are on); "game" is the sheet of the ⋯ button on the board */
const PAGES=['new','pz','learn','lib','set'];
function tab(t){
 if(!PAGES.includes(t))t='new';
 lastTab=t;try{localStorage.setItem('cos_tab',t)}catch(e){}
 for(const x of PAGES)document.getElementById('p_'+x).hidden=x!==t;
 if(t==='learn'&&typeof lnList==='function')lnList();
 if(t==='pz'&&typeof pzSync==='function')pzSync();
 document.querySelectorAll('#tabs>button').forEach(b=>{const on=b.dataset.t===t;b.classList.toggle('on',on);if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
}
let menuT0=0;
function openMenu(t,src){stg();updVw();
 if(t!=='game'){if(typeof NAV!=='undefined')NAV.show(t);else tab(t);return}
 const M=document.getElementById('menu');
 if(!M.classList.contains('open')&&typeof sheetFor==='function'){const R=document.documentElement,was=R.dataset.sheet;sheetFor(src);
  if(R.dataset.sheet!==was){R.classList.add('nt');void M.offsetWidth;R.classList.remove('nt');void M.offsetWidth}}
 if(!M.classList.contains('open'))menuT0=performance.now();
 M.classList.add('open');document.getElementById('sbg').classList.add('show');document.getElementById('mn').setAttribute('aria-expanded','true');stag(document.getElementById('p_game'));if(NA)try{NA.menuState(true)}catch(e){}}
function adv(x,y,dx,dy){
 if(mode!=='bs'&&mode!=='ba'){const r=step(x,y,dx,dy);return r&&[r[0],r[1],dx,dy]}
 let nx=x+dx,ny=y+dy;
 if(nx<0||nx>7){if(!dy)return null;dx=-dx;nx=x+dx}
 if(ny<0||ny>7){if(mode==='bs'||!dx)return null;dy=-dy;ny=y+dy}
 return [nx,ny,dx,dy];
}
function gen(s,x,y,att){
 const b=s.b,p=b[y*8+x],w=p<'a',t=p.toLowerCase(),o=[];
 const enemy=q=>q&&((q<'a')!==w);
 const add=r=>{const q=b[r[1]*8+r[0]];if(!q||enemy(q)){if(mode[0]==='b'&&o.some(m=>m[0]===r[0]&&m[1]===r[1]))return !q;o.push([r[0],r[1]]);return !q}return false};
 const ray=(dx,dy)=>{let cx=x,cy=y;for(let i=0;i<40;i++){const r=adv(cx,cy,dx,dy);if(!r)return;cx=r[0];cy=r[1];dx=r[2];dy=r[3];if(cx===x&&cy===y)return;if(!add([cx,cy]))return}};
 if(t==='p'){
  const f=w?-1:1;
  if(!att){
   const a=step(x,y,0,f);
   if(a&&!b[a[1]*8+a[0]]){
    o.push([a[0],a[1]]);
    if(y===(w?6:1)){const c=step(a[0],a[1],0,f);if(c&&!b[c[1]*8+c[0]])o.push([c[0],c[1],'d',a[0],a[1]])}
   }
  }
  for(const dx of[-1,1]){
   const r=step(x,y,dx,f);if(!r)continue;
   const q=b[r[1]*8+r[0]];
   if(att)o.push([r[0],r[1]]);
   else if(q){if(enemy(q))o.push([r[0],r[1]])}
   else if(s.ep&&s.ep.sq[0]===r[0]&&s.ep.sq[1]===r[1])o.push([r[0],r[1],'e']);
  }
 }else if(t==='n'){
  for(const [a,c] of[[2,1],[1,2]])for(const sx of[-1,1])for(const sy of[-1,1]){
   let cx=x,cy=y,k=1,ok=true;
   for(let i=0;i<a;i++){const r=step(cx,cy,sx,0);if(!r){ok=false;break}cx=r[0];cy=r[1];k*=r[2]}
   if(!ok)continue;
   const ny=cy+sy*c*k;if(ny<0||ny>7)continue;
   add([cx,ny]);
  }
 }else if(t==='k'){
  for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){if(!dx&&!dy)continue;const r=step(x,y,dx,dy);if(r)add(r)}
 }else{
  if(t!=='b')for(const d of[[1,0],[-1,0],[0,1],[0,-1]])ray(...d);
  if(t!=='r')for(const d of[[1,1],[1,-1],[-1,1],[-1,-1]])ray(...d);
 }
 return o;
}
function attacked(s,x,y,byW){
 const b=s.b,f=byW?1:-1,pc=byW?'P':'p',nc=byW?'N':'n',kc=byW?'K':'k',rc=byW?'R':'r',bc=byW?'B':'b',qc=byW?'Q':'q';
 for(const dx of[-1,1]){const r=step(x,y,dx,f);if(r&&b[r[1]*8+r[0]]===pc)return true}
 for(const [a,c] of[[2,1],[1,2]])for(const sx of[-1,1])for(const sy of[-1,1]){
  let cx=x,ok=true;
  for(let i=0;i<a;i++){const r=step(cx,y,sx,0);if(!r){ok=false;break}cx=r[0]}
  if(!ok)continue;
  const ny=y+sy*c;if(ny>=0&&ny<8&&b[ny*8+cx]===nc)return true;
 }
 for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
  if(!dx&&!dy)continue;
  const r=step(x,y,dx,dy);if(r&&b[r[1]*8+r[0]]===kc)return true;
  let cx=x,cy=y,ex=dx,ey=dy;
  for(let i=0;i<40;i++){
   const q=adv(cx,cy,ex,ey);if(!q)break;
   cx=q[0];cy=q[1];ex=q[2];ey=q[3];if(cx===x&&cy===y)break;
   const z=b[cy*8+cx];if(!z)continue;
   if(z===qc||z===(ex&&ey?bc:rc))return true;
   break;
  }
 }
 return false;
}
function check(s,w){const i=s.b.indexOf(w?'K':'k');return i<0||attacked(s,i%8,i>>3,!w)}
function apply(s,m){
 const b=s.b.slice(),p=b[m.fy*8+m.fx],w=p<'a',t=p.toLowerCase();let c=s.c,ep=null;
 const castle=m.k==='c',cap=!castle&&(b[m.ty*8+m.tx]||m.k==='e');
 if(castle){/* the king ends on the g or c file and the rook on f or d, wherever they started; in Fischer random the move is
   "king takes rook" (tx is the rook's file), in the other games tx is where the king lands */
  const r=m.ty*8,ks=m.tx>m.fx,rf=s.rf?m.tx:ks?7:0,rook=b[r+rf];b[r+m.fx]=null;b[r+rf]=null;b[r+(ks?6:2)]=p;b[r+(ks?5:3)]=rook}
 else{b[m.fy*8+m.fx]=null;b[m.ty*8+m.tx]=p}
 if(m.k==='e'){const q=s.ep.pawn;b[q[1]*8+q[0]]=null}
 if(m.k==='d')ep={sq:[m.mx,m.my],pawn:[m.tx,m.ty]};
 if((p==='P'&&m.ty===0)||(p==='p'&&m.ty===7)){const z=m.pr||'q';b[m.ty*8+m.tx]=w?z.toUpperCase():z}
 const rm=(x,y)=>{if(y!==0&&y!==7)return;const i=y===7?0:2,F=s.rf;if(x===(F?F[i]:7))c=c.replace('KQkq'[i],'');if(x===(F?F[i+1]:0))c=c.replace('KQkq'[i+1],'')};
 rm(m.fx,m.fy);rm(m.tx,m.ty);
 if(t==='k')c=c.replace(w?/[KQ]/g:/[kq]/g,'');
 const o={b,t:s.t==='w'?'b':'w',c,ep,hm:(t==='p'||cap)?0:s.hm+1};if(s.rf)o.rf=s.rf;
 return o;
}
function legal(s){
 const w=s.t==='w',L=[];
 for(let i=0;i<64;i++){
  const p=s.b[i];if(!p||(p<'a')!==w)continue;
  const x=i%8,y=i>>3,seen=new Set();
  for(const g of gen(s,x,y,false)){
   const key=g[0]*8+g[1];if(seen.has(key))continue;seen.add(key);
   const m={fx:x,fy:y,tx:g[0],ty:g[1],k:g[2],mx:g[3],my:g[4]};
   if(!check(apply(s,m),w))L.push(m);
  }
 }
 castles(s,L);
 return L;
}
/* adds the castling moves of the side to move. Usual chess: king on e, rooks on a and h. Fischer random (s.rf): the king
   anywhere between its rooks; it still ends on g or c, the rook on f or d. */
function castles(s,L){
 const w=s.t==='w',r=w?7:0,R=w?'R':'r',kf=s.b.indexOf(w?'K':'k',r*8)-r*8,first=w?0:2;
 if(!(s.rf?kf>0&&kf<7:kf===4)||!(s.c.includes('KQkq'[first])||s.c.includes('KQkq'[first+1]))||check(s,w))return;
 for(let i=0;i<2;i++){
  if(!s.c.includes('KQkq'[first+i]))continue;
  const rf=s.rf?s.rf[first+i]:i?0:7,kd=i?2:6,rd=i?3:5;
  if(s.b[r*8+rf]!==R)continue;
  /* every square the king and the rook pass over or land on is empty, but for the two of them */
  const clear=(a,z)=>{for(let x=Math.min(a,z);x<=Math.max(a,z);x++)if(x!==kf&&x!==rf&&s.b[r*8+x])return false;return true};
  if(!clear(kf,kd)||!clear(rf,rd))continue;
  /* the king passes over no attacked square; where it lands is checked on the board after the move, the rook moved */
  let safe=true;for(let x=Math.min(kf,kd)+(kf<kd?1:0);x<=Math.max(kf,kd)-(kf<kd?0:1);x++)if(x!==kd&&attacked(s,x,r,!w)){safe=false;break}
  if(!safe)continue;
  const m={fx:kf,fy:r,tx:s.rf?rf:kd,ty:r,k:'c',rk:rf};if(!check(apply(s,m),w))L.push(m);
 }
}
/* the move from square 'from' that a tap or drop on q means: the exact one, or castling by the king's landing square */
function pickMove(list,from,q){
 const at=m=>m.fx===from[0]&&m.fy===from[1];
 return list.find(m=>at(m)&&m.tx===q.x&&m.ty===q.y)||list.find(m=>at(m)&&m.k==='c'&&q.y===m.fy&&q.x!==m.fx&&q.x===(m.tx>m.fx?6:2));
}
const START='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
/* FEN -> {s:state, ply:half-moves before the position}, or null when it is not a usable position. z: read it as a Fischer
   random position (castling as KQkq or as rook files, king and rooks anywhere on their back rank) */
function parseFEN(f,z){
 if(typeof f!=='string')return null;const p=f.trim().split(/\s+/);if(p.length<2)return null;
 const rows=p[0].split('/');if(rows.length!==8)return null;const b=[];
 for(const r of rows){let n=0;for(const ch of r){if(ch>='1'&&ch<='8'){for(let i=0;i<+ch;i++)b.push(null);n+=+ch}else if('PNBRQKpnbrqk'.includes(ch)){b.push(ch);n++}else return null}if(n!==8)return null}
 if(b.filter(c=>c==='K').length!==1||b.filter(c=>c==='k').length!==1)return null;
 for(let i=0;i<8;i++)if(/p/i.test(b[i]||'')||/p/i.test(b[56+i]||''))return null;
 const t=p[1]==='b'?'b':p[1]==='w'?'w':null;if(!t)return null;
 let c=p[2]||'',rf=null;
 if(z){
  rf=[7,0,7,0];const got=['','','',''];
  for(const ch of c){
   if(!/[KQkqA-Ha-h]/.test(ch))continue;
   const w=ch<'a',r=w?56:0,R=w?'R':'r',kf=b.slice(r,r+8).indexOf(w?'K':'k'),u=ch.toUpperCase();
   if(kf<1||kf>6)continue;
   let x=-1;
   if(u==='K'){for(let i=7;i>kf&&x<0;i--)if(b[r+i]===R)x=i}
   else if(u==='Q'){for(let i=0;i<kf&&x<0;i++)if(b[r+i]===R)x=i}
   else{const i=u.charCodeAt(0)-65;if(i!==kf&&b[r+i]===R)x=i}
   if(x<0)continue;
   const n=(w?0:2)+(x>kf?0:1);rf[n]=x;got[n]='KQkq'[n];
  }
  c=got.join('');
 }else{
  if(b[60]!=='K'){c=c.replace(/[KQ]/g,'')}if(b[4]!=='k'){c=c.replace(/[kq]/g,'')}
  if(b[63]!=='R')c=c.replace('K','');if(b[56]!=='R')c=c.replace('Q','');if(b[7]!=='r')c=c.replace('k','');if(b[0]!=='r')c=c.replace('q','');
  c=['K','Q','k','q'].filter(x=>c.includes(x)).join('');
 }
 let ep=null;const e=p[3];
 if(e&&/^[a-h][36]$/.test(e)){const x='abcdefgh'.indexOf(e[0]),y=8-+e[1];const py=y===2?3:4;if(((t==='w'&&y===2)||(t==='b'&&y===5))&&!b[y*8+x]&&b[py*8+x]===(t==='w'?'p':'P'))ep={sq:[x,y],pawn:[x,py]}}
 const hm=Math.max(0,parseInt(p[4])||0),fm=Math.max(1,parseInt(p[5])||1);
 return{s:rf?{b,t,c,ep,hm,rf}:{b,t,c,ep,hm},ply:(fm-1)*2+(t==='b'?1:0)};
}
function newGame(f0){
 /* a new game asked for by a button passes its event, not a position */
 if(typeof f0!=='string')f0=undefined;
 if(typeof PZ!=='undefined'&&PZ.on)pzClose();/* a new game (menu, import, another device) leaves the puzzles */
 if(BX&&BX.close)BX.close();
 if(typeof lnClose==='function')lnClose();
 if(net&&typeof lanDrop==='function')lanDrop();net=null;
 if(mode!=='flat'){mlv=0;bot=''}if(!stdBoard(mode))slv=0;
 if(typeof Bots!=='undefined')Bots.reset();if(bot){Maia.humanLoad().catch(()=>{});SF.init().catch(()=>{})}
 if(mlv)Maia.load(mlv).catch(()=>{});
 if(slv)SF.init().catch(()=>{});
 if(typeof Eng.cancel==='function')Eng.cancel();if(typeof SF!=='undefined')SF.reset();busy=false;
 mlog=[];PNAMES=null;
 hw=side==='r'?Math.random()<.5:side==='w';
 const z=mode==='frc';let p0=f0&&parseFEN(f0,z);
 if(!p0){f0=z?f960FEN(sN!=null?sN:Math.random()*960|0):undefined;p0=parseFEN(f0||START,z)}
 /* a Fischer random game always keeps its start position, even number 518 */
 startFen=!z&&p0.s.b.join()===parseFEN(START).s.b.join()&&p0.s.t==='w'&&p0.s.c==='KQkq'?'':f0;startPly=p0.ply;viewI=-1;HINT=null;archived=false;curArchId=null;curDb=null;
 ANIM=VANIM=null;FXL=[];s=p0.s;sel=null;over=false;pend=null;hist={};last=null;sans=[];caps=[];gameH=new Map();gameH.set(hashOf(s),1);hidePromo();clk=[TCS[tc][0]*60000,TCS[tc][0]*60000];tk=Date.now();snaps=[];
 {const ie=document.getElementById('info');if(typeof rulesHTML==='function')ie.innerHTML=rulesHTML(mode,z?f960Number(p0.s.b):-1);else ie.textContent=tr(MODES[mode].info)}
 for(const k in MODES){const e=document.getElementById('m_'+k);if(e)e.classList.toggle('on',k===mode)}
 for(const [k] of LV)document.getElementById('o_'+k).classList.toggle('on',vsAI&&k===oid());
 for(const k of['w','b','r'])document.getElementById('c_'+k).classList.toggle('on',k===side);
 document.getElementById('sc').style.display=vsAI?'':'none';fb.disabled=pb.disabled=vsAI;updFlip();updFP();
 setTimeout(maybeAI,50);
 moves=legal(s);status();draw();
 if(typeof Voice!=='undefined')Voice.gameStart();
}
/* everything needed to take the game in progress up again: the autosave, and a game set aside in Saved games */
function gameState(){return{f:startFen,m:mode,o:net?'n':vsAI?oid():'h',nt:net||undefined,hw,s:side,t:tc,n:TCS[1][0],i:TCS[1][1],mv:mlog.slice(),k:clk.slice(),pn:PNAMES||undefined,ks:snaps.map(z=>z.k)}}
function saveGame(){
 try{
  if(over||!mlog.length){localStorage.removeItem('cos_game');return}
  localStorage.setItem('cos_game',JSON.stringify({...gameState(),a:curArchId||undefined}));
 }catch(e){}
}
/* Replays moves [{fx,fy,tx,ty,pr}] from the current (freshly set up) position without sounds or clocks. false if one is illegal. */
function replayMoves(list){
 for(const q of list){
  const m=moves.find(x=>x.fx===q.fx&&x.fy===q.fy&&x.tx===q.tx&&x.ty===q.ty);
  if(!m)return false;
  const mv=q.pr?{...m,pr:q.pr}:m;
  snaps.push({s,h:{...hist},g:new Map(gameH),l:last,n:sans.length,c:caps.length,k:clk.slice()});
  const sn=san(s,mv,moves),cp=captured(s,mv);
  if(cp)caps.push(cp);
  last=[mv.fx,mv.fy,mv.tx,mv.ty];mlog.push({fx:mv.fx,fy:mv.fy,tx:mv.tx,ty:mv.ty,pr:mv.pr,k:mv.k,rk:mv.rk});
  s=apply(s,mv);{const hh=hashOf(s);gameH.set(hh,(gameH.get(hh)||0)+1)}
  moves=legal(s);
  sans.push(sn+(check(s,s.t==='w')?(moves.length?'+':'#'):''));
  if(q!==list[list.length-1])rec();/* the last position is counted by status() */
 }
 return true;
}
/* Resume the game in progress (cos_game) after the app was closed or killed: replay the saved moves silently. */
function loadGame(){
 let j;
 try{j=JSON.parse(localStorage.getItem('cos_game')||'null')}catch(e){return false}
 if(!resumeGame(j))return false;
 if(j.a){curArchId=j.a;saveGame()}
 return true;
}
/* sets the board up from gameState(); false (and, after a bad move list, a new game) when it cannot */
function resumeGame(j){
 if(j&&/^[123]$/.test(j.o))j.o='b3';
 if(!j||!MODES[j.m]||!Array.isArray(j.mv)||!j.mv.length||!['h','n'].concat(BIDS,MAIAS,SFIDS,BOTIDS).includes(j.o))return false;
 if(j.o==='n'&&!(j.nt&&typeof j.nt.gid==='string'&&['host','guest'].includes(j.nt.role)))return false;
 if(oppBanned(j.m,j.o))return false;
 mode=j.m;vsAI=j.o!=='h';if(vsAI)setOpp(j.o);side=['w','b','r'].includes(j.s)?j.s:'w';tc=j.t?1:0;
 if(j.n>0&&j.i>=0)TCS[1]=[j.n,j.i,tcl(j.n,j.i)];
 newGame(j.f&&parseFEN(j.f,j.m==='frc')?j.f:undefined);hw=!!j.hw;
 if(j.o==='n')net={gid:j.nt.gid.slice(0,40),role:j.nt.role,peer:String(j.nt.peer||'').replace(/[^\w .\-'()+]/g,'').slice(0,32),host:String(j.nt.host||'').slice(0,64),port:j.nt.port|0};
 if(!replayMoves(j.mv)){net=null;newGame();return false}
 if(!vsAI&&j.pn&&typeof pgnPlayers==='function')PNAMES=pgnPlayers({White:j.pn.wn,Black:j.pn.bn,WhiteElo:j.pn.we,BlackElo:j.pn.be});
 if(Array.isArray(j.ks)&&j.ks.length===snaps.length)snaps.forEach((z,i)=>{if(Array.isArray(j.ks[i]))z.k=j.ks[i]});
 if(Array.isArray(j.k)&&j.k.length===2&&j.k.every(Number.isFinite))clk=j.k;
 tk=Date.now();sel=null;ANIM=VANIM=null;FXL=[];
 status();draw();if(typeof Voice!=='undefined')Voice.stop();/* a resumed game is not greeted */
 return true;
}
/* piece artwork that lives in the DOM (side picker); runs again whenever the theme swaps piece sets */
function pieceUI(){
 const im=c=>'<img alt="" draggable="false" src="'+Pieces.url(c)+'">',d=(id,h)=>{const e=document.querySelector('#'+id+' .disc');if(e)e.innerHTML=h};
 d('c_w',im('K'));d('c_b',im('k'));d('c_r',im('K')+im('k'));
}
/* the status line keeps its English wording beside what it shows: results are read back from it */
function stSet(e,t){e.dataset.en=t;e.textContent=I18N.label(t)}
function stEn(e){const t=e.dataset.en;return t!==undefined&&I18N.label(t)===e.textContent?t:e.textContent}
/* status() is also called when nothing moved (a network ends, a game is reopened): the same position is counted once only */
let recS=null,recH=null;
function status(){
 if(recS!==s||recH!==hist){recS=s;recH=hist;rec()}
 const w=s.t==='w',c=check(s,w);let t=(w?'White':'Black')+' to move';mate=!moves.length&&c;if(mate)bn=true;
 if(!moves.length){over=true;t=c?'Checkmate — '+(w?'Black':'White')+' wins':'Stalemate — draw'}
 else if(drawReason()){over=true;t='Draw — '+drawReason()}
 else if(c)t+=' (check)';
 document.getElementById('st').className=mate?'mate':'';
 stSet(document.getElementById('st'),t);
 {let lv=document.getElementById('mvLive');if(!lv){lv=document.createElement('div');lv.id='mvLive';lv.className='srlive';lv.setAttribute('aria-live','polite');cv.parentNode.appendChild(lv)}lv.textContent=sans.length?tr('Last move:')+' '+I18N.san(sans[sans.length-1])+'. '+I18N.label(t):''}/* read aloud by a screen reader; the board itself is a picture */
 cv.setAttribute('aria-label',tr('Chess board.')+' '+I18N.label(t)+(sans.length?'. '+tr('Last move:')+' '+I18N.san(sans[sans.length-1]):''));
 updBtns();renderList();saveGame();
 if(typeof coachPos==='function')coachPos();
}
function doMove(m){
 tickClock();if(over)return;HINT=null;const mv=s.t;snaps.push({s,h:{...hist},g:new Map(gameH),l:last,n:sans.length,c:caps.length,k:clk.slice()});
 const sn=san(s,m,moves),q=captured(s,m);
 if(q)caps.push(q);
 last=[m.fx,m.fy,m.tx,m.ty];mlog.push({fx:m.fx,fy:m.fy,tx:m.tx,ty:m.ty,pr:m.pr,k:m.k,rk:m.rk});
 if(TCS[tc][0])clk[mv==='w'?0:1]+=TCS[tc][1]*1000;startAnim(m,s.b[m.fy*8+m.fx],q,m.k==='e'?s.ep.pawn:[m.tx,m.ty]);s=apply(s,m);{const hh=hashOf(s);gameH.set(hh,(gameH.get(hh)||0)+1)}sel=null;moves=legal(s);
 sans.push(sn+(check(s,s.t==='w')?(moves.length?'+':'#'):''));
 const kd=sn.includes('=')?'promo':m.k==='c'?'castle':q?'cap':'move',ck=check(s,s.t==='w');
 status();if(over)endDlg(!!TH&&!!TH.v.dlg);const dl=animDelay(),fm=mate,fo=over;if(fm)mT0=now()+dl;draw();
 setTimeout(()=>{if(fm)sfx('mate');else if(fo)sfx('draw');else{sfx(kd);if(ck)setTimeout(()=>sfx('check'),140)}},dl*.85);
 if(net&&typeof lanMoved==='function')lanMoved(mv);
 if(typeof Voice!=='undefined')Voice.gameMove(vsAI&&mv!==(hw?'w':'b'),q,kd,ck,sans[sans.length-1],dl);/* voice.js: the computer's move and chat */
 maybeAI()}
function hidePromo(){document.getElementById('pk').style.display='none'}
function placePromo(){
 if(!pend)return;
 const pk=document.getElementById('pk'),pl=document.getElementById('pkp'),r=cv.getBoundingClientRect(),k=r.width/S,
  dx=FLP?7-pend.tx:pend.tx,dy=FLP?7-pend.ty:pend.ty,
  cx=(P+(dx+.5)*C)*k,top=(P-CY+dy*C)*k;
 const left=Math.max(2,Math.min(r.width-pl.offsetWidth-2,cx-pl.offsetWidth/2));
 pl.style.left=left+'px';
 /* above the square, or below it when that would leave the board (promotion on the top edge) */
 pl.style.top=(top-pl.offsetHeight-2>=-4?top-pl.offsetHeight-2:top+C*k+2)+'px';
}
function cancelPromo(){
 if(!pend)return;
 hidePromo();pend=null;document.getElementById('st').textContent=prevSt;draw();
}
let pkT0=0;
function askPromo(m,P0,cb){
 pend=m;sel=null;pkT0=performance.now();
 const st=document.getElementById('st'),pk=document.getElementById('pk'),pl=document.getElementById('pkp'),
  w=(P0||s).b[m.fy*8+m.fx]<'a',cell=Math.round(cv.getBoundingClientRect().width/S*C*.92);
 prevSt=st.textContent;st.textContent='Choose a promotion piece';
 pl.innerHTML='';
 for(const [z,n] of[['q',tr('Queen')],['r',tr('Rook')],['b',tr('Bishop')],['n',tr('Knight')]]){
  const b=document.createElement('button'),g=document.createElement('img');
  b.title=n;b.setAttribute('aria-label',n);b.style.width=b.style.height=cell+'px';
  g.src=Pieces.url(w?z.toUpperCase():z);g.alt=n;g.draggable=false;
  b.style.background=w?'var(--ds)':'var(--ls)';b.appendChild(g);
  b.onclick=e=>{e.stopPropagation();hidePromo();const mm={...pend,pr:z};pend=null;if(cb)cb(mm);else doMove(mm)};
  pl.appendChild(b);
 }
 pk.style.display='block';placePromo();draw();
}
function posKey(){const ep=moves.some(m=>m.k==='e')?s.ep.sq.join():'-';return s.b.map(p=>p||'.').join('')+s.t+s.c+ep}
function rec(){const k=posKey();hist[k]=(hist[k]||0)+1}
function insuffB(b){
 let n=0,cnt=0,bs=0,col=-1,mixed=false;
 for(let i=0;i<64;i++){
  const p=b[i];if(!p)continue;const t=p.toLowerCase();if(t==='k')continue;
  if(++n>6)return false;
  if(t==='b'){const c=(i%8+(i>>3))%2;if(col<0)col=c;else if(c!==col)mixed=true;bs++}
  else if(t==='n')cnt++;else return false;
 }
 if(!n)return true;
 if(!stdBoard(mode))return false;
 if(n===1)return true;
 return cnt===0&&!mixed;
}
function insuff(){return insuffB(s.b)}
function drawReason(){
 if(insuff())return 'insufficient material';
 const n=hist[posKey()]||0;
 if(n>=5)return 'fivefold repetition';
 if(s.hm>=150)return 'seventy-five-move rule';
 return null;
}
function claimReason(){return (hist[posKey()]||0)>=3?'threefold repetition':s.hm>=100?'fifty-move rule':''}
function updBtns(){
 const r=claimReason(),cl=document.getElementById('cl'),ag=document.getElementById('ag');
 cl.disabled=over||!r;cl.textContent=r?tr('Claim draw ({why})',{why:I18N.label(r)}):tr('Claim draw');
 disarm(ag);ag.disabled=over;ag.textContent=net?tr('Offer a draw'):tr('Draw by agreement');document.getElementById('ht').disabled=!!net||over||viewI>=0;
 document.getElementById('mn').classList.toggle('alert',!over&&!!r);ubt.disabled=!!net||busy||snaps.length<(vsAI&&!hw?2:1);rsb.disabled=over;if(over)disarm(rsb);
 document.body.classList.toggle('ovr',over);const rs=document.getElementById('res');if(rs){if(rs.hidden&&over)freshen(rs,700);rs.hidden=!over;document.getElementById('rt').textContent=document.getElementById('st').textContent;
  const x=resText();document.getElementById('rsc').textContent=/White wins/.test(x)?'1-0':/Black wins/.test(x)?'0-1':'\u00BD-\u00BD';
  if(!over)endDlg(false)}
 if(over&&!archived&&sans.length){archived=true;if(typeof archiveGame==='function')archiveGame()}
 if(typeof rvSync==='function')rvSync();if(typeof xpSync==='function')xpSync();
 if(typeof pzSync==='function')pzSync();
}
function end(t,peer){over=true;if(!peer&&typeof Voice!=='undefined')Voice.gameEnd(t);if(net&&!peer&&typeof lanEnd==='function')lanEnd(t);sel=null;pend=null;hidePromo();sfx('draw');/* the menu stays open if it was: the result shows once it is closed */stSet(document.getElementById('st'),t);updBtns();endDlg(!!TH&&!!TH.v.dlg);renderList();saveGame();draw()}
let gameH=new Map(),seed=88172645;
function rnd(){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return seed>>>0}
const ZK=Array.from({length:768},()=>[rnd(),rnd()]),ZS=[rnd(),rnd()],ZC=[rnd(),rnd(),rnd(),rnd()],ZE=Array.from({length:64},()=>[rnd(),rnd()]);
function hashOf(t){
 let a=0,b=0;
 for(let i=0;i<64;i++){const p=t.b[i];if(p){const z=ZK['PNBRQKpnbrqk'.indexOf(p)*64+i];a^=z[0];b^=z[1]}}
 if(t.t==='b'){a^=ZS[0];b^=ZS[1]}
 for(let i=0;i<4;i++)if(t.c.includes('KQkq'[i]))a^=ZC[i];
 if(t.ep){const z=ZE[t.ep.sq[1]*8+t.ep.sq[0]];a^=z[0];b^=z[1]}
 return (a>>>0)+(b>>>11)*4294967296;
}
const aiT=()=>vsAI&&s.t!==(hw?'w':'b');
function maybeAI(){
 if(net){if(!over&&aiT()){const e=document.getElementById('st');if(!/waiting/.test(stEn(e)))stSet(e,stEn(e)+' \u00B7 waiting for '+(net.peer||'the other device'))}return}
 if(!over&&aiT()){busy=true;stSet(document.getElementById('st'),'Computer is thinking…');setTimeout(aiMove,30+animDelay())}}
function maiaMove(){
 const s0=s,st=document.getElementById('st'),el=mlv;busy=true;stSet(st,'Maia '+el+' is thinking\u2026');
 const h=[...snaps.map(z=>z.s),s].slice(-8);
 Maia.load(el).then(net=>{
  if(s!==s0||over||!aiT()){busy=false;return null}
  return Maia.pick(net,h,moves).then(r=>{
   if(s!==s0||over||!aiT()){busy=false;return}
   if(!r)throw new Error('no move');
   busy=false;doMove(moves.find(m=>m.fx===r.move.fx&&m.fy===r.move.fy&&m.tx===r.move.tx&&m.ty===r.move.ty&&(m.pr||'')===(r.move.pr||''))||r.move);
  });
 }).catch(e=>{
  busy=false;if(s!==s0)return;
  mlv=0;stSet(st,'Maia could not load \u2014 using the built-in engine');setTimeout(()=>{if(s===s0&&!over)engMove()},600);
 });
}
function sfMove(){
 const s0=s,st=document.getElementById('st'),elo=slv;busy=true;stSet(st,'Stockfish is thinking…');
 const mt=TCS[tc][0]?Math.max(100,Math.min(900,clk[hw?1:0]/30)):900;
 SF.search(SF.toFen(s,sans.length+startPly),{movetime:mt,elo:elo>=3190?0:elo}).then(r=>{
  if(s!==s0||over||!aiT()){busy=false;return}
  const u=SF.fromUci(r.best),m=moves.find(m=>m.fx===u.fx&&m.fy===u.fy&&m.tx===u.tx&&m.ty===u.ty);
  if(!m)throw new Error('engine move not legal: '+r.best);
  busy=false;if(typeof Voice!=='undefined')Voice.botEval(r,elo>=3190);doMove(u.pr?{...m,pr:u.pr}:m);
 }).catch(e=>{
  busy=false;if(s!==s0)return;
  slv=0;stSet(st,'Stockfish could not start — using the built-in engine');setTimeout(()=>{if(s===s0&&!over)engMove()},600);
 });
}
function aiMove(){
 busy=false;
 if(!aiT()||over||pend||net)return;
 if(bot&&mode==='flat')return Bots.move();
 if(mlv&&mode==='flat')return maiaMove();
 if(slv&&stdBoard(mode))return sfMove();
 engMove();
}
function engMove(){
 const cf={d:64,t:blv*1000,n:0},s0=s;busy=true;
 const ms=TCS[tc][0]?Math.max(80,Math.min(cf.t,clk[hw?1:0]/30)):cf.t;
 const play=r=>{
  busy=false;if(s!==s0||over||!aiT())return;
  let m=r&&moves.find(x=>x.fx===r.move.fx&&x.fy===r.move.fy&&x.tx===r.move.tx&&x.ty===r.move.ty);
  if(!m){m=moves[Math.random()*moves.length|0];if(!r&&typeof toast==='function')toast(tr('The engine could not think this time, so a move was chosen at random.'))}
  else if(r.move.pr)m={...m,pr:r.move.pr};
  if(r&&typeof Voice!=='undefined')Voice.botEval(r,true);
  doMove(m);
 };
 Eng.searchAsync(mode,s,{ms,maxDepth:cf.d,noise:cf.n,hist:snaps.map(z=>z.s)}).then(play,e=>{if(String(e&&e.message)!=='cancelled')play(null);else busy=false});
}
const FL='abcdefgh',sq=(x,y)=>FL[x]+(8-y);
function san(t,m,ms){
 if(m.k==='c')return m.tx>m.fx?'O-O':'O-O-O';
 const p=t.b[m.fy*8+m.fx],k=p.toLowerCase(),cap=t.b[m.ty*8+m.tx]||m.k==='e';
 let r='';
 if(k==='p'){if(cap)r=FL[m.fx]}
 else{
  r=k.toUpperCase();
  const o=ms.filter(n=>(n.fx!==m.fx||n.fy!==m.fy)&&n.tx===m.tx&&n.ty===m.ty&&t.b[n.fy*8+n.fx]===p);
  if(o.length)r+=o.some(n=>n.fx===m.fx)?(o.some(n=>n.fy===m.fy)?sq(m.fx,m.fy):8-m.fy):FL[m.fx];
 }
 r+=(cap?'x':'')+sq(m.tx,m.ty);
 if(k==='p'&&(m.ty===0||m.ty===7))r+='='+(m.pr||'q').toUpperCase();
 return r;
}
function renderList(){
 const ml=document.getElementById('ml'),V={p:1,n:3,b:3,r:5,q:9};let h='';
 const shown=viewI<0?sans.length:viewI,xl=BX?BX.list():typeof rvListHTML==='function'?rvListHTML():null;
 if(xl!=null)h=xl;else for(let i=0;i<sans.length;i++){const pl=i+startPly;if(pl%2===0)h+='<b>'+((pl>>1)+1)+'.</b>';else if(i===0)h+='<b>'+((pl>>1)+1)+'\u2026</b><i></i>';
  const rc=typeof RV!=='undefined'&&RV.on&&RV.data&&RV.data.cls[i]!=null?rvKls(RV.data.tag[i],RV.data.cls[i]):'';
  h+='<span class="pl'+rc+(i+1===shown?' cur':'')+'" data-p="'+(i+1)+'">'+I18N.san(sans[i])+'</span>'}
 if(over&&xl==null){const t=resText();h+='<b class="rz">'+(/White wins/.test(t)?'1-0':/Black wins/.test(t)?'0-1':'\u00BD-\u00BD')+'</b>'}
 ml.innerHTML=h||'<span class="mt">'+tr('Moves will appear here.')+'</span>';
 /* the game's moves can be laid out as a scoresheet (two columns); a line being tried stays on one row */
 ml.classList.toggle('sheet',xl==null&&sans.length>0);
 const c=ml.querySelector('.pl.cur');ml.scrollLeft=c?c.offsetLeft-ml.clientWidth/2+c.offsetWidth/2:sans.length?ml.scrollWidth:0;
 ml.scrollTop=c?c.offsetTop-ml.clientHeight/2+c.offsetHeight/2:ml.scrollHeight;
 syncView();
 /* captures and material of the position on the board: while browsing or reviewing, only what was taken up to that move */
 const xs=BX?BX.strip():typeof rvStrip==='function'?rvStrip():null,vs=viewI>=0&&viewI<snaps.length?snaps[viewI]:null,
  cb=xs?xs.b:vs?vs.s.b:s.b,cc=xs?xs.caps:vs?caps.slice(0,vs.c):caps;
 let bal=0;for(const p of cb)if(p&&p.toLowerCase()!=='k')bal+=(p<'a'?1:-1)*V[p.toLowerCase()];
 /* a bot's side shows its character, with the piece it plays in the corner */
 const face=vsAI&&!BX&&!net&&bot&&mode==='flat'&&typeof Bots!=='undefined'?Bots.face(bot):'';
 const strip=(id,white,name)=>{
  const g=cc.filter(q=>white?q>='a':q<'a').sort((a,b)=>V[b.toLowerCase()]-V[a.toLowerCase()]),adv=white?bal:-bal;
  const el=document.getElementById(id),king=Pieces.url(white?'K':'k'),av=face&&white!==hw?'<span class="av bav">'+face+'<img alt="" draggable="false" src="'+king+'"></span>':'<img class="av" alt="" draggable="false" src="'+king+'">',h=av+'<span class="nm">'+name+'</span><span class="sub"><span class="cps">'+g.map((q,i)=>'<img class="cp'+(i&&g[i-1]===q?' dup':'')+'" alt="" draggable="false" src="'+Pieces.url(q)+'">').join('')+'</span>'+(adv>0?'<i>+'+adv+'</i>':'')+'</span>'+(TCS[tc][0]?'<span class="clk" id="clk_'+(white?'w':'b')+'"></span>':'');
  if(el._h!==h){el._h=h;el.innerHTML=h}/* rebuilding it for every move made the piece pictures be decoded again */
 };
 const hb=flipped(),op=net?(net.peer||tr('Opponent')):bot&&mode==='flat'&&typeof Bots!=='undefined'?Bots.title(bot):tr('Computer');
 const pn=!vsAI&&!net&&!BX&&PNAMES,pv=vsAI&&!BX,esc=n=>n.replace(/[&<>"]/g,x=>'&#'+x.charCodeAt(0)+';'),nm=(c,n)=>n?c+' · '+esc(n):c;
 /* Club says who it is and leaves the colour to the piece beside the name */
 const who=(c,n)=>TH&&TH.v.short?n:c+' · '+n,opp=esc(op);
 {const B=tr('Black'),W=tr('White'),you=tr('You');strip(hb?'bs2':'ts2',false,pn?nm(B,pn.b):pv?who(B,hw?opp:you):B);strip(hb?'ts2':'bs2',true,pn?nm(W,pn.w):pv?who(W,hw?you:opp):W)}updClk();
}
function css(v){return getComputedStyle(document.documentElement).getPropertyValue(v).trim()}
function edge(ax,ay,bx,by,col,n){
 ctx.strokeStyle=col;ctx.fillStyle=col;ctx.lineWidth=3;
 ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(bx,by);ctx.stroke();
 const ang=Math.atan2(by-ay,bx-ax),ux=Math.cos(ang),uy=Math.sin(ang);
 for(let i=0;i<n;i++){
  const t=.5+(i-(n-1)/2)*.06,mx=ax+(bx-ax)*t,my=ay+(by-ay)*t;
  ctx.beginPath();ctx.moveTo(mx+ux*7,my+uy*7);
  ctx.lineTo(mx-ux*5-uy*6,my-uy*5+ux*6);ctx.lineTo(mx-ux*5+uy*6,my-uy*5-ux*6);ctx.fill();
 }
}
function mir(m){return {...m,fx:7-m.fx,fy:7-m.fy,tx:7-m.tx,ty:7-m.ty}}
function flipped(){if(BX&&BX.flip)return BX.flip()!==mf;if(typeof RV!=='undefined'&&RV.on&&(RV.pr||RV.learn))return((RV.pr||RV.learn).side==='b')!==mf;/* practising from a review: your side at the bottom */if(typeof PZ!=='undefined'&&PZ.on)return pzFlipped();if(typeof lnFlip==='function'){const f=lnFlip();if(f!=null)return f}return (vsAI?!hw:(flipT&&s.t==='b'))!==mf}
/* ───────── theme-aware, animated board renderer ───────── */
let ANIM=null,FXL=[],mT0=0,raf=0;
const now=()=>performance.now(),clamp01=v=>v<0?0:v>1?1:v,dc=(x,y)=>FLP?[7-x,7-y]:[x,y];
const EASE={
 glide:t=>1-Math.pow(1-t,3),
 arc:t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2
};
function kick(){if(!raf)raf=requestAnimationFrame(frame)}
function frame(){
 raf=0;const t=now();
 if(ANIM&&!ANIM.landed&&t>=ANIM.t0+ANIM.md){ANIM.landed=true;if(animOn)landFx(ANIM)}
 if(ANIM&&t>=ANIM.t0+ANIM.dur)ANIM=null;
 if(VANIM&&t>=VANIM.t0+VANIM.dur)VANIM=null;
 FXL=FXL.filter(f=>t<f.t0+f.dur);
 draw();
}
function needLoop(){
 if(!TH)return false;if(ANIM||VANIM)return true;if(!animOn)return false;
 return !!(FXL.length||(mate&&bn&&now()-mT0<600));
}
function animDelay(){return ANIM?Math.max(0,ANIM.t0+ANIM.md-now()):0}/* until the piece lands (the settle runs on) */
/* How pieces move is the player's choice (Settings > Piece animation), like lichess's None / Fast / Normal / Slow and
   chess.com's animation styles: speed (off, fast, normal, slow) and style:
   straight  the piece glides to its square and stops (default);
   settle    it runs on a little past its square, sways and comes back to rest (SETTLE ms);
   jump      it hops along an arc and lands with a small squash.
   A piece dropped by drag does not travel (only 'settle' still settles it). */
const SETTLE=230,MSPEEDS={off:0,fast:140,normal:250,slow:450},MSTYLES=['straight','settle','jump'];
let mvSpd='normal',mvSty='straight';
let ANIM_FAST=0; // while the review plays moves quickly (review.js rvFFTo): the most a move may take, in ms
try{const a=localStorage.getItem('cos_mspd'),b=localStorage.getItem('cos_msty');
 mvSpd=a in MSPEEDS?a:(localStorage.getItem('cos_anim')==='0'||matchMedia('(prefers-reduced-motion:reduce)').matches?'off':'normal');
 if(MSTYLES.includes(b))mvSty=b}catch(e){}
const pieceAnim=()=>mvSpd!=='off'&&!!TH;
function mkAnim(m,p,q,cp,o){
 o=o||{};
 const it=[{p,fx:m.fx,fy:m.fy,tx:m.tx,ty:m.ty}];
 if(m.k==='c'){const k=m.tx>m.fx;it[0].tx=k?6:2;it.push({p:p<'a'?'R':'r',fx:m.rk!=null?m.rk:k?7:0,fy:m.ty,tx:k?5:3,ty:m.ty})}
 if(o.back)for(const x of it)[x.fx,x.fy,x.tx,x.ty]=[x.tx,x.ty,x.fx,x.fy];
 const md0=MSPEEDS[mvSpd]||1,md=o.drop?1:ANIM_FAST?Math.min(md0,ANIM_FAST):md0,wob=mvSty==='settle'&&!o.back&&mvSpd!=='off'&&!ANIM_FAST,mv=mvSty==='jump'?'arc':'glide';
 return {t0:now(),md,dur:md+(wob?SETTLE:0),wob,it,cap:q?{p:q,x:cp[0],y:cp[1]}:null,mv,drop:!!o.drop};
}
let dropped=false;
function startAnim(m,p,q,cp){
 ANIM=null;const d=dropped;dropped=false;if(!pieceAnim())return;
 ANIM=mkAnim(m,p,q,cp,{drop:d});
 kick();
}
/* stepping one move forward or back in the move browser / review animates that move (VANIM.p is the position it ends on) */
let VANIM=null;
function viewAnim(from,to){
 VANIM=null;if(!pieceAnim()||Math.abs(to-from)!==1)return;
 const fw=to>from,j=fw?from:to,m=mlog[j];if(!m)return;
 const P0=j<snaps.length?snaps[j].s:s,p=P0.b[m.fy*8+m.fx];if(!p)return;
 const cp=m.k==='e'?[m.tx,m.fy]:[m.tx,m.ty],q=fw?P0.b[cp[1]*8+cp[0]]:null;
 VANIM=mkAnim(m,p,q,cp,{back:!fw});VANIM.p=to;
}
function landFx(a){
 const T=a.it[0];
 if(a.cap&&TH.m.cap==='ring')FXL.push({type:'ring',x:T.tx,y:T.ty,t0:now(),dur:480});
}
function drawPiece(p,cx,cy,o){
 o=o||{};const im=Pieces.img(p);if(!im)return;
 const PC=TH.pc,z=C*1.04;
 ctx.save();ctx.translate(cx,cy-C*.05-(o.lift||0));
 if(o.rot)ctx.rotate(o.rot);
 if(o.sc||o.sx)ctx.scale(o.sx||o.sc||1,o.sc||1);
 ctx.globalAlpha=o.al==null?1:o.al;
 if(PC.sh){ctx.shadowColor='rgba(0,0,0,.3)';ctx.shadowBlur=4;ctx.shadowOffsetY=2+(o.lift?o.lift*.12:0)}
 ctx.drawImage(im,-z/2,-z/2,z,z);
 ctx.restore();
}
function bgLayer(){
 const key=TH.id+'|'+TH.dark+'|'+FLP+'|'+DPR;
 if(BGC&&BGC.k===key)return BGC.c;
 const c=(BGC&&BGC.c)||document.createElement('canvas');c.width=c.height=Math.round(S*DPR);
 const g=c.getContext('2d'),Q=TH.pal,V=TH.v;g.setTransform(DPR,0,0,DPR,0,0);
 /* in Game review the margin is the page itself (Walnut draws its rim there) */
 if(V.tex==='grain'||!(typeof RV!=='undefined'&&RV.on)){g.fillStyle=Q.card;g.fillRect(0,0,S,S)}
 for(let y=0;y<8;y++)for(let x=0;x<8;x++){
  const px=P+x*C,py=P+y*C;g.fillStyle=(x+y)%2?Q.ds:Q.ls;g.fillRect(px,py,C,C);
  if(V.tex==='grain')grain(g,px,py,(x+y)%2,y*8+x);
  if(V.tex==='hatch'&&(x+y)%2){g.save();g.beginPath();g.rect(px,py,C,C);g.clip();g.strokeStyle=Q.hatch;g.lineWidth=1.1;g.beginPath();const st=C/7;for(let k=st/2;k<2*C;k+=st){g.moveTo(px+k,py);g.lineTo(px+k-C,py+C)}g.stroke();g.restore()}
 }
 /* the walnut rim of the board, with a line of brass let into it */
 if(V.tex==='grain'&&P>0){g.save();g.beginPath();g.rect(0,0,S,S);g.rect(P,P,8*C,8*C);g.clip('evenodd');g.fillStyle='#4b2d18';g.fillRect(0,0,S,S);
  for(let i=0;i<4;i++)grain(g,i*S/4,0,1,70+i,S/4,S);g.restore();g.strokeStyle='#c8a45c';g.lineWidth=2;g.strokeRect(P-3,P-3,8*C+6,8*C+6)}
 BGC={k:key,c};return c;
}
/* wood grain: a few long, slightly bent lines, the same every time for the same square */
function grain(g,px,py,dark,seed,w=C,h=C){
 let r=(seed+3)*2654435761%4294967296;const rnd=()=>(r=(r*1664525+1013904223)%4294967296)/4294967296;
 g.save();g.beginPath();g.rect(px,py,w,h);g.clip();
 for(let i=0,n=Math.max(7,Math.round(w/9));i<n;i++){
  const x=px+rnd()*w,b=(rnd()-.5)*w*.22,c2=(rnd()-.5)*w*.22;
  g.strokeStyle=dark?'rgba(32,14,3,'+(.1+rnd()*.2)+')':'rgba(128,78,28,'+(.07+rnd()*.15)+')';g.lineWidth=.6+rnd()*1.8;
  g.beginPath();g.moveTo(x,py-4);g.bezierCurveTo(x+b,py+h*.33,x+c2,py+h*.66,x+(rnd()-.5)*6,py+h+4);g.stroke();
 }
 g.restore();
}
function hintMark(cx,cy,cap,st,AC){
 ctx.save();ctx.lineJoin='round';ctx.shadowColor='rgba(0,0,0,.45)';ctx.shadowBlur=3;
 const a9=AC(.95),a8=AC(.9);
 if(st==='club'){ctx.shadowColor='transparent';ctx.beginPath();if(cap){ctx.strokeStyle=AC(.5);ctx.lineWidth=C*.09;ctx.arc(cx,cy,C*.455,0,7);ctx.stroke()}else{ctx.fillStyle=AC(.5);ctx.arc(cx,cy,C*.16,0,7);ctx.fill()}}
 else{ctx.beginPath();if(cap){ctx.strokeStyle=a9;ctx.lineWidth=4;ctx.arc(cx,cy,C*.42,0,7);ctx.stroke()}else{ctx.fillStyle=a8;ctx.arc(cx,cy,C*.14,0,7);ctx.fill()}}
 ctx.restore();
}
function drawFx(t){
 const AC=TH.pal.ac;
 for(const f of FXL){
  const u=clamp01((t-f.t0)/f.dur),d=dc(f.x,f.y);
  ctx.save();ctx.globalAlpha=(1-u)*.9;ctx.strokeStyle=AC;ctx.lineWidth=5*(1-u)+1;ctx.beginPath();ctx.arc(P+(d[0]+.5)*C,P+(d[1]+.5)*C,C*(.2+.8*u),0,7);ctx.stroke();ctx.restore();
 }
}
function draw(){
 boardPad();
/* Game review and the explorer show their own position (the explorer on its own surface); so do a puzzle (puzzles.js) and a lesson or drill (learn.js), each on its own surface */
 const xv=BX?BX.board():(typeof pzBoard==='function'&&pzBoard())||(typeof rvBoard==='function'&&rvBoard())||(typeof lnBoard==='function'&&lnBoard())||null;
 if(xv){
  const s0=s,l0=last,v0=sel,m0=moves,t0=mate,h0=HINT,a0=ANIM,md0=mode,fp0=flipP,cr0=coords;
  if(xv.nocoords)coords=false;/* the coordinates drill hides the labels */
  s=xv.s;last=xv.last;sel=xv.sel;moves=xv.moves;mate=xv.mate;HINT=null;ANIM=xv.anim;if(xv.mode)mode=xv.mode;if(xv.nofp)flipP=false;
  try{draw0()}finally{s=s0;last=l0;sel=v0;moves=m0;mate=t0;HINT=h0;ANIM=a0;mode=md0;flipP=fp0;coords=cr0}return}
 if(viewI<0||viewI>=snaps.length){
  if(!VANIM||VANIM.p!==sans.length||ANIM){draw0();return}
  ANIM=VANIM;try{draw0()}finally{ANIM=null}return}
 const s0=s,l0=last,v0=sel,m0=moves,p0=pend,t0=mate,h0=HINT,a0=ANIM;
 s=snaps[viewI].s;const mv=mlog[viewI-1];last=mv?[mv.fx,mv.fy,mv.tx,mv.ty]:null;sel=null;moves=[];pend=null;mate=false;HINT=null;ANIM=VANIM&&VANIM.p===viewI?VANIM:null;
 try{draw0()}finally{s=s0;last=l0;sel=v0;moves=m0;pend=p0;mate=t0;HINT=h0;ANIM=a0}
}
let FW=0;
function draw0(){
 if(cv.offsetWidth!==FW){FW=cv.offsetWidth;fitCanvas()}/* a layout change (rotation, tablet, window resize) re-fits the backing store */
 FLP=flipped();
 const ki=s.b.indexOf(s.t==='w'?'K':'k'),inc=check(s,s.t==='w');
 KI=inc&&ki>=0?(FLP?63-ki:ki):-1;/* a board without a king (the coordinates drill) is not in check */
 const s0=s,l0=last,v0=sel,m0=moves;
 let bd=s.b;
 if(pend){bd=bd.slice();bd[pend.ty*8+pend.tx]=bd[pend.fy*8+pend.fx];bd[pend.fy*8+pend.fx]=null;last=[pend.fx,pend.fy,pend.tx,pend.ty]}
 if(!FLP){
  try{s={...s,b:bd};drawBase()}finally{s=s0;last=l0}
 }else{
  s={...s,b:bd.slice().reverse()};last=last&&last.map(n=>7-n);sel=sel&&sel.map(n=>7-n);moves=moves.map(mir);
  try{drawBase()}finally{s=s0;last=l0;sel=v0;moves=m0}
 }
 if(needLoop())kick();
}
function drawBase(){
 const Q=TH.pal,V=TH.v,t=now(),A=animOn,ki=KI,AC=a=>'rgba('+Q.hrgb+','+a+')';
 ctx.setTransform(DPR,0,0,DPR,0,-CY*DPR);ctx.globalAlpha=1;ctx.shadowColor='transparent';
 ctx.drawImage(bgLayer(),0,0,S,S);
 for(let y=0;y<8;y++)for(let x=0;x<8;x++){
  const px=P+x*C,py=P+y*C,dk=(x+y)%2;
  if(last&&((x===last[0]&&y===last[1])||(x===last[2]&&y===last[3]))){
   ctx.fillStyle=Q.hlc;ctx.fillRect(px,py,C,C);
  }
  ctx.font='bold '+Math.round(12*Math.max(1,cv.width/(cv.clientWidth||cv.width)))+'px '+TH.fu;ctx.fillStyle=Q.cc||(dk?Q.ls:Q.ds);
  if(coords&&x===0){ctx.textAlign='left';ctx.textBaseline='top';ctx.fillText(FLP?y+1:8-y,P+3,py+2)}
  if(coords&&y===7){ctx.textAlign='right';ctx.textBaseline='bottom';ctx.fillText(FL[FLP?7-x:x],P+(x+1)*C-3,P+8*C-2)}
  if(y*8+x===ki&&V.chk){const g=ctx.createRadialGradient(px+C/2,py+C/2,0,px+C/2,py+C/2,C*.71);g.addColorStop(0,'#ff0000');g.addColorStop(.25,'#e70000');g.addColorStop(.89,'rgba(169,0,0,0)');g.addColorStop(1,'rgba(158,0,0,0)');ctx.fillStyle=g;ctx.fillRect(px,py,C,C)}
  else if(y*8+x===ki){ctx.fillStyle=mate?'rgba(217,40,40,.92)':'rgba(217,83,79,.5)';ctx.fillRect(px,py,C,C)}
  if(sel&&sel[0]===x&&sel[1]===y){ctx.fillStyle=AC(.5);ctx.fillRect(px,py,C,C)}
 }
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
 const rot=!vsAI&&flipP&&s.t==='b'?{rot:Math.PI}:null,AN=ANIM,skip=new Set();
 if(AN)for(const it of AN.it){const d=dc(it.tx,it.ty);skip.add(d[1]*8+d[0])}
 if(drag.on&&sel)skip.add(sel[1]*8+sel[0]);
 s.b.forEach((p,i)=>{if(!p||skip.has(i))return;drawPiece(p,P+(i%8+.5)*C,P+((i>>3)+.55)*C,rot)});
 if(AN){
  const tt=t-AN.t0,u=clamp01(tt/AN.md),e=EASE[AN.mv](u),q0=AN.md*.9,qs=AN.wob?clamp01((tt-q0)/(AN.dur-q0)):0,
   w=qs>0&&qs<1?Math.sin(2.5*Math.PI*qs)*(1-qs)*(1-qs):0;/* settle: +0.64 past the square, a small swing back, rest */
  if(AN.cap){const g=dc(AN.cap.x,AN.cap.y);drawPiece(AN.cap.p,P+(g[0]+.5)*C,P+(g[1]+.55)*C,{al:clamp01(1-u*2.4),sc:1-u*.3})}
  for(const it of AN.it){
   const f=dc(it.fx,it.fy),d=dc(it.tx,it.ty);
   const at=ee=>[f[0]+(d[0]-f[0])*ee,f[1]+(d[1]-f[1])*ee];
   let p=at(e),lift=0,sc=1,sx=1,tilt=0;
   if(w){const dx=d[0]-f[0],dy=d[1]-f[1],L=Math.hypot(dx,dy)||1,a=.17*Math.min(1,L)*w;
    p=[p[0]+dx/L*a,p[1]+dy/L*a];tilt=.16*w*dx/L;sc=1+.05*w*Math.abs(dy)/L}
   if(AN.mv==='arc'&&!AN.drop){
    const h=Math.sin(Math.PI*u);lift=h*C*.5;sc=1+h*.12;
    ctx.save();ctx.globalAlpha=.22*(1-h*.5);ctx.fillStyle='#000';ctx.beginPath();ctx.ellipse(P+(p[0]+.5)*C,P+(p[1]+.82)*C,C*.28*(1-h*.35),C*.07,0,0,7);ctx.fill();ctx.restore();
    if(u>.86){const q=Math.sin(Math.PI*(u-.86)/.14);sx=1+.13*q;sc=1-.1*q}
   }
   drawPiece(it.p,P+(p[0]+.5)*C,P+(p[1]+.55)*C,{lift,sc,sx,rot:(rot?rot.rot:0)+tilt});
  }
 }
 if(drag.on&&drag.p&&sel){
  const hx=Math.floor((drag.cx-P)/C),hy=Math.floor((drag.cy-P)/C);
  if(hx>=0&&hy>=0&&hx<8&&hy<8&&moves.some(m=>m.fx===sel[0]&&m.fy===sel[1]&&m.tx===hx&&m.ty===hy)){ctx.fillStyle=AC(.38);ctx.fillRect(P+hx*C,P+hy*C,C,C)}
 }
 if(sel&&showHints)for(const m of moves)if(m.fx===sel[0]&&m.fy===sel[1])
  hintMark(P+(m.tx+.5)*C,P+(m.ty+.5)*C,!!(s.b[m.ty*8+m.tx]||m.k==='e'),V.hint,AC);
 if(mate&&bn&&!V.dlg){
  const wn=s.t==='w'?tr('Black'):tr('White'),y0=P+3*C,mp=A?clamp01((t-mT0)/520):1,ez=1-Math.pow(1-mp,3);
  if(mp>0){
   ctx.save();ctx.globalAlpha=ez;ctx.translate(S/2,y0+C);ctx.scale(.9+.1*ez,.55+.45*ez);ctx.translate(-S/2,-(y0+C));
   ctx.fillStyle='rgba(20,20,20,.7)';ctx.fillRect(P,y0,8*C,2*C);
   ctx.fillStyle='#d9534f';ctx.fillRect(P,y0,8*C,3);ctx.fillRect(P,y0+2*C-3,8*C,3);
   ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff';
   ctx.font=TH.f.dw+' '+Math.round(C*.6)+'px '+TH.fd;ctx.fillText('CHECKMATE',S/2,y0+C*.78);
   ctx.font='500 '+Math.round(C*.34)+'px '+TH.fu;ctx.fillText(tr('{side} wins · tap board to hide',{side:wn}),S/2,y0+C*1.4);
   ctx.restore();
  }
 }
 const L=P,R=P+8*C,T=P,B=R,o=10,fc=Q[V.fc==='fg'?'fg':'ac'];
 ctx.save();
 if(V.frame==='line'){ctx.strokeStyle=Q.fg;ctx.lineWidth=2;ctx.strokeRect(L,T,8*C,8*C)}
 else if(V.frame==='double'){ctx.strokeStyle=fc;ctx.lineWidth=2;ctx.strokeRect(L,T,8*C,8*C);ctx.lineWidth=1;ctx.strokeRect(L-5,T-5,8*C+10,8*C+10)}
 ctx.restore();
 const b=Q.b;
 if(mode==='bs'||mode==='ba'){ctx.strokeStyle=b;ctx.lineWidth=3;ctx.setLineDash([6,5]);ctx.beginPath();ctx.moveTo(L-o,T);ctx.lineTo(L-o,B);ctx.moveTo(R+o,T);ctx.lineTo(R+o,B);if(mode==='ba'){ctx.moveTo(L,T-o);ctx.lineTo(R,T-o);ctx.moveTo(L,B+o);ctx.lineTo(R,B+o)}ctx.stroke();ctx.setLineDash([])}
 if(mode==='cyl'){
  edge(L-o,FLP?T:B,L-o,FLP?B:T,b,2);
  edge(R+o,FLP?T:B,R+o,FLP?B:T,b,2);
 }
 if(BX){if(BX.draw)BX.draw()}else if(typeof drawRev==='function')drawRev();
 if(!BX&&typeof drawPz==='function')drawPz();
 if(!BX&&typeof drawLn==='function')drawLn();
 if(typeof drawCoach==='function')drawCoach();
 drawHint();
 if(drag.on&&drag.p)drawPiece(drag.p,drag.cx,drag.cy+C*.05,{sc:1.2,lift:drag.touch?C*.55:0,rot:rot&&rot.rot});
 drawFx(t);
 if(TH.id==='club'&&typeof RV!=='undefined'&&RV.on&&!BX)roundOff();
}
/* Board input: tap a piece then a target, or drag a piece onto its target. */
const drag={on:false,p:null,cx:0,cy:0,touch:false,dn:null,wasSel:false,raf:0};
function sqAt(e){
 const r=cv.getBoundingClientRect(),k=S/r.width,cx=(e.clientX-r.left)*k,cy=(e.clientY-r.top)*k+CY,fx=cx-P,fy=cy-P;
 if(fx<0||fy<0||fx>=8*C||fy>=8*C)return null;
 let x=fx/C|0,y=fy/C|0;if(FLP){x=7-x;y=7-y}
 return{x,y,cx,cy};
}
function canPlay(){return !over&&!pend&&!busy&&!aiT()&&viewI<0&&!BX&&!(typeof RV!=='undefined'&&RV.on)&&!(typeof LN!=='undefined'&&LN.on)&&!(typeof PZ!=='undefined'&&PZ.on)}
/* in Game review the board takes moves too: they start a "what if" line on the position shown (review.js) */
const rvIn=()=>typeof RV!=='undefined'&&RV.on&&!!RV.data&&typeof rvTry==='function';
/* in a lesson or drill the board plays that position instead (learn.js), and so does the puzzle screen (puzzles.js) */
const lnI=()=>!BX&&typeof lnIn==='function'&&lnIn();
const pzIn=()=>!BX&&typeof PZ!=='undefined'&&PZ.on&&typeof pzTry==='function';
const inSel=()=>BX?BX.sel:pzIn()?PZ.sel:rvIn()?RV.sel:lnI()?LN.sel:sel,setSel=v=>{if(BX)BX.sel=v;else if(pzIn())PZ.sel=v;else if(rvIn())RV.sel=v;else if(lnI())LN.sel=v;else sel=v};
const inMoves=()=>BX?BX.moves():pzIn()?pzMoves():rvIn()?rvMoves():lnI()?lnMoves():moves,inPos=()=>BX?BX.pos():pzIn()?pzPos():rvIn()?rvPos():lnI()?LN.s:s;
const inPlay=m=>{if(BX)BX.play(m);else if(pzIn())pzTry(m);else if(rvIn())rvTry(m);else if(lnI())lnTry(m);else playMove(m)};
function playMove(m){
 HINT=null;const p=s.b[m.fy*8+m.fx];
 if((p==='P'&&m.ty===0)||(p==='p'&&m.ty===7)){if(autoQ)doMove({...m,pr:'q'});else askPromo(m)}else doMove(m);
}
function dragEnd(){drag.on=false;drag.p=null;drag.dn=null}
cv.addEventListener('pointerdown',e=>{
 if(typeof rvFFStop==='function'&&rvFFStop(true)){e.preventDefault();return} // a tap on the board finishes a quick replay
 if(BX&&BX.down){BX.down(e);return}/* a screen that moves pieces by its own rules (the board editor) */
 if(BX&&BX.tap){const t=sqAt(e);if(t&&!(e.button>0))BX.tap(t.x,t.y);return}/* a screen that asks for a square, not a move */
 const R=!!BX||rvIn()||pzIn()||lnI();
 if(!R&&typeof LN!=='undefined'&&LN.on){if(LN.sel){LN.sel=null;draw()}return}
 if(over&&!R){if(mate){bn=!bn;draw()}return}
 if(e.button>0||!(R?!pend:canPlay()))return;
 const q=sqAt(e);if(!q)return;
 HINT=null;const sl=inSel(),ms=inMoves();
 if(sl){const m=pickMove(ms,sl,q);if(m){setSel(null);inPlay(m);return}}
 if(ms.some(m=>m.fx===q.x&&m.fy===q.y)){
  drag.wasSel=!!sl&&sl[0]===q.x&&sl[1]===q.y;setSel([q.x,q.y]);drag.p=inPos().b[q.y*8+q.x];drag.dn={x:e.clientX,y:e.clientY,id:e.pointerId};drag.touch=e.pointerType!=='mouse';drag.cx=q.cx;drag.cy=q.cy;
  try{cv.setPointerCapture(e.pointerId)}catch(_){}
 }else{setSel(null)}
 draw();
});
/* the board lets a swipe scroll the page (touch-action:pan-y), except one that has picked up a piece or has one
   selected: that one belongs to the board. pointerdown, which fills drag and the selection, comes before touchstart. */
cv.addEventListener('touchstart',e=>{if(e.cancelable&&(drag.dn||inSel()))e.preventDefault()},{passive:false});
cv.addEventListener('pointermove',e=>{
 if(!drag.dn||e.pointerId!==drag.dn.id)return;
 if(!drag.on){if(Math.hypot(e.clientX-drag.dn.x,e.clientY-drag.dn.y)<8)return;drag.on=true;if(typeof vib==='function')vib('lift')}
 const r=cv.getBoundingClientRect(),k=S/r.width;drag.cx=(e.clientX-r.left)*k;drag.cy=(e.clientY-r.top)*k+CY;
 if(!drag.raf)drag.raf=requestAnimationFrame(()=>{drag.raf=0;if(drag.on)draw()});
});
cv.addEventListener('pointerup',e=>{
 if(!drag.dn||e.pointerId!==drag.dn.id)return;
 const was=drag.on,from=inSel(),q=sqAt(e);dragEnd();
 if(was&&from){
  const m=q&&pickMove(inMoves(),from,q);
  if(m){setSel(null);dropped=true;try{inPlay(m)}finally{dropped=false}return}
  if(!(q&&q.x===from[0]&&q.y===from[1]))setSel(null);
 }else if(drag.wasSel&&from&&q&&q.x===from[0]&&q.y===from[1])setSel(null);
 draw();
});
cv.addEventListener('pointercancel',()=>{if(drag.dn){dragEnd();draw()}});

/* ───────── browse the game: tap a move, or use the arrows / keys ───────── */
function syncView(){
 const n=sans.length,cur=viewI<0?n:viewI,vb=document.getElementById('vb');if(!vb)return;
 if(BX){vb.hidden=true;const d=BX.nav();['vf','vp','vn','vl'].forEach((id,i)=>document.getElementById(id).disabled=d[i]);return}
 vb.hidden=viewI<0;
 document.getElementById('ht').disabled=!!net||over||viewI>=0;/* no hint for a finished game or a past move */
 if(viewI>=0){const j=viewI-1,pl=j+startPly;vb.textContent=viewI===0?tr('Start position · tap to return'):tr('Move')+' '+((pl>>1)+1)+(pl%2?'\u2026 ':'. ')+I18N.san(sans[j])+' \u00B7 '+tr('tap to return')}
 const X=typeof RV!=='undefined'&&RV.on&&RV.x;/* in a review line the arrows step through the line (the back arrow can leave it) */
 for(const [id,off] of X?[['vf',X.k<=0],['vp',false],['vn',X.k>=X.M.length],['vl',X.k>=X.M.length]]:[['vf',cur<=0],['vp',cur<=0],['vn',cur>=n],['vl',cur>=n]])document.getElementById(id).disabled=off;
}
function viewTo(p){
 if(pend)cancelPromo();
 if(typeof rvFFStop==='function'&&!(typeof RV!=='undefined'&&RV.ffi))rvFFStop(false); // another step ends a quick replay
 const n=sans.length,p0=curView(),inX=typeof rvXOff==='function'&&rvXOff();p=Math.max(0,Math.min(n,p));if(inX)VANIM=null;else viewAnim(p0,p);viewI=p>=n?-1:p;sel=null;HINT=null;dragEnd();
 if(typeof rvView==='function')rvView();/* sets the review arrow and eval bar before the board is drawn */
 draw();renderList();
}
const curView=()=>viewI<0?sans.length:viewI;
const inRv=()=>typeof RV!=='undefined'&&RV.on,inLine=()=>inRv()&&RV.x;
document.getElementById('vf').onclick=()=>BX?BX.go('f'):inLine()?rvXTo(0):viewTo(0);
document.getElementById('vp').onclick=()=>BX?BX.go('p'):inRv()?rvStep(-1):viewTo(curView()-1);
document.getElementById('vn').onclick=()=>BX?BX.go('n'):inRv()?rvStep(1):viewTo(curView()+1);
document.getElementById('vl').onclick=()=>BX?BX.go('l'):inLine()?rvXTo(RV.x.M.length):viewTo(sans.length);
document.getElementById('vb').onclick=()=>viewTo(sans.length);
document.getElementById('ml').onclick=e=>{const c=e.target.closest('.pl');if(!c)return;if(BX){BX.click(c);return}if(c.dataset.x!=null&&typeof rvXTo==='function')rvXTo(+c.dataset.x);else viewTo(+c.dataset.p)};

/* ───────── hint: ask an engine for a good move and draw it as an arrow ───────── */
async function giveHint(){
 if(net||over||busy||pend||aiT()||viewI>=0||hintBusy||BX)return;
 hintBusy=true;const s0=s,b=document.getElementById('ht');if(b)b.classList.add('wait');
 let u=null;
 if(stdBoard(mode)){try{await SF.init();const r=await SF.search(SF.toFen(s,sans.length+startPly),{movetime:700});u=SF.fromUci(r.best)}catch(e){u=null}}
 if(!u&&s===s0){try{const r=await Eng.searchAsync(mode,s,{ms:500,maxDepth:64,noise:0,hist:snaps.map(z=>z.s)});u=r&&r.move}catch(e){u=null}}
 hintBusy=false;if(b)b.classList.remove('wait');
 if(s!==s0||!u||over)return;
 sel=null;HINT=[u.fx,u.fy,u.tx,u.ty];draw();
}
function arrowAt(a,col,k){
 k=k==null?1:k;
 const f=dc(a[0],a[1]),t=dc(a[2],a[3]),x1=P+(f[0]+.5)*C,y1=P+(f[1]+.5)*C,x2=P+(t[0]+.5)*C,y2=P+(t[1]+.5)*C;
 const g=Math.atan2(y2-y1,x2-x1),hl=C*.36,ex=x2-Math.cos(g)*hl*.8,ey=y2-Math.sin(g)*hl*.8;
 ctx.save();ctx.globalAlpha=k<1?.3+.5*k:.85;ctx.strokeStyle=ctx.fillStyle=col;ctx.lineWidth=C*.13*(k<1?.45+.55*k:1);ctx.lineCap='round';
 ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(ex,ey);ctx.stroke();
 const h2=k<1?hl*(.6+.4*k):hl;
 ctx.beginPath();ctx.moveTo(x2,y2);ctx.lineTo(x2-Math.cos(g-.5)*h2,y2-Math.sin(g-.5)*h2);ctx.lineTo(x2-Math.cos(g+.5)*h2,y2-Math.sin(g+.5)*h2);ctx.closePath();ctx.fill();ctx.restore();
}
function drawHint(){if(HINT&&!(typeof RV!=='undefined'&&RV.on))arrowAt(HINT,TH.pal.b||'#2e9e5b')}
document.getElementById('ht').onclick=giveHint;

/* ───────── result card: rematch / review / new game ───────── */
/* a Fischer random rematch keeps the start position, so each side plays it from both colours */
document.getElementById('rm').onclick=()=>{if(net){lanAskRematch();return}if(vsAI)side=hw?'b':'w';newGame(mode==='frc'?startFen:undefined);sfx('start')};
document.getElementById('rn').onclick=e=>openMenu('new',e.currentTarget);
/* the end of a game as a dialog over the board (Club); a tap outside it leaves the same card under the board */
/* a tablet has room beside or under the board: the result stays in the page there instead of covering the board */
const WIDE=window.matchMedia?matchMedia('(min-width:640px) and (orientation:landscape) and (min-aspect-ratio:5/4), (min-width:700px) and (orientation:portrait)'):{matches:false};
function endDlg(on){on=on&&!WIDE.matches;document.getElementById('res').classList.toggle('dlg',on);document.getElementById('resbg').hidden=!on}
if(WIDE.addEventListener)WIDE.addEventListener('change',()=>{if(over)endDlg(!!TH&&!!TH.v.dlg)});
document.getElementById('resbg').onclick=()=>{if(!document.getElementById('res').classList.contains('fresh'))endDlg(false)};
document.querySelector('#res .rbt').addEventListener('click',()=>endDlg(false));
const tm=document.getElementById('tm');
for(const k in MODES){if(k==='flat')continue;const b=document.createElement('button');b.id='m_'+k;b.className='opt';b.innerHTML=ICO[k]+'<span>'+tr(MODES[k].name)+'</span>';b.onclick=()=>setWorld(k);tm.appendChild(b)}
{const wd=document.getElementById('wd');for(const [id,ic,t,v] of[['w_c','flat',tr('Standard'),'flat'],['w_v','cyl',tr('Variants'),'']]){const b=document.createElement('button');b.id=id;b.className='opt';b.innerHTML=ICO[ic]+'<span>'+t+'</span>';b.onclick=()=>setWorld(v||LASTV);wd.appendChild(b)}}
document.getElementById('ng').onclick=newGame;
document.getElementById('cl').onclick=()=>{const r=claimReason();if(r&&!over){end('Draw by '+r+' (claimed)');closeMenu()}};
document.getElementById('ag').onclick=e=>{if(over)return;if(net){lanDrawOffer();closeMenu();return}arm(e.currentTarget,tr('Both agree? Tap again to end in a draw'),()=>{end('Draw by agreement');closeMenu()})};
const LV_B=n=>tr('Built-in · thinks up to {n} s per move',{n});
const LV=[['b1',LV_B(1)],['b3',LV_B(3)],['b10',LV_B(10)],['b30',LV_B(30)],['m1100',tr('Maia 1100 · plays like a club beginner')],['m1500',tr('Maia 1500 · plays like a club player')],['m1900',tr('Maia 1900 · plays like a strong club player')],['s1500',tr('Stockfish · limited to about 1500 Elo')],['s2000',tr('Stockfish · limited to about 2000 Elo')],['s2500',tr('Stockfish · limited to about 2500 Elo')],['s3190',tr('Stockfish · full strength')]],OPS=[['h',tr('Two players')]].concat(LV);
Object.assign(ICO,{hist:sv_('<path d="M3 12a9 9 0 109-9 9 9 0 00-6.4 2.6L3 8M3 3v5h5M12 7v5l3 2"/>'),imp:sv_('<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>'),dev:mi('devices')});
for(const k of MAIAS)ICO[k]='<span class="mt">'+k.slice(1)+'</span><span class="ms">Maia</span>';
const CPU2=mi('cpu'),ENG=mi('robot');
for(const k of BIDS)ICO[k]='<span class="mt">'+k.slice(1)+' s</span><span class="ms">'+tr('per move')+'</span>';
for(const k of SFIDS)ICO[k]='<span class="mt">'+(k==='s3190'?'Max':k.slice(1))+'</span><span class="ms">'+(k==='s3190'?'Stockfish':'Elo')+'</span>';
for(const [k,n] of LV){const b=document.createElement('button');b.id='o_'+k;b.className='ib mi';b.title=n;b.setAttribute('aria-label',n);b.innerHTML=ICO[k];b.onclick=()=>{sO=k;stg()};document.getElementById('tm2').appendChild(b)}
for(const [e,h,n] of[['h',ICO.h+'<span class="ms">'+tr('On the board')+'</span>',tr('On the board: two players share this device')],['n',ICO.dev+'<span class="ms">'+tr('Two devices')+'</span>',tr('Two devices: play another phone on this network')],['x',ICO.bot+'<span class="ms">'+tr('Bots')+'</span>',tr('Play a human-style bot')],['e',ENG+'<span class="ms">'+tr('Play Engine')+'</span>',tr('Play against an engine')]]){const b=document.createElement('button');b.id='e_'+e;b.className='ib mi';b.title=n;b.setAttribute('aria-label',n);b.innerHTML=h;b.onclick=()=>{const g=engOf(sO);sO=e==='h'?'h':e==='n'?'n':e==='x'?LAST.x:(g==='h'||g==='n'||g==='x'?LAST.m:sO);stg()};document.getElementById('to').appendChild(b)}
for(const [e,h,n] of[['m','<span class="mt sm">Maia</span><span class="ms">'+tr('human-like')+'</span>',tr('Maia: plays like a person')],['s','<span class="mt sm">Stockfish</span><span class="ms">'+tr('engine')+'</span>','Stockfish'],['b',CPU2+'<span class="ms">'+tr('Built-in')+'</span>',tr('Built-in engine')]]){const b=document.createElement('button');b.id='g_'+e;b.className='ib mi';b.title=n;b.setAttribute('aria-label',n);b.innerHTML=h;b.onclick=()=>{sO=LAST[e];stg()};document.getElementById('eg').appendChild(b)}
document.getElementById('f960n').oninput=e=>{const t=e.target.value.trim(),v=+t;if(t===''){sN=null;stg()}else if(Number.isInteger(v)&&v>=0&&v<960){sN=v;stg()}};
document.getElementById('f960n').onchange=e=>{e.target.value=sN==null?'':sN};/* out of range: show what is chosen */
document.getElementById('f960r').onclick=()=>{sN=null;document.getElementById('f960n').value='';stg()};
for(const [k,n] of SIDES){const b=document.createElement('button');b.id='c_'+k;b.className='ib';b.title=n;b.setAttribute('aria-label',n);b.innerHTML='<span class="disc '+(k==='b'?'k':k)+'"></span>';b.onclick=()=>{sS=k;stg()};document.getElementById('tc').appendChild(b)}
const mn=document.getElementById('mn'),mu=document.getElementById('menu'),hb=document.getElementById('hint');
mn.onclick=()=>openMenu('game',mn);
hb.onclick=()=>{showHints=!showHints;try{localStorage.setItem('cos_hints',showHints?'1':'0')}catch(e){}updHint();draw()};
updHint();
const sb=document.getElementById('snd'),fb=document.getElementById('flip'),wb=document.getElementById('wake');
let AC=null,wake=null,wakeErr=!NA&&!navigator.wakeLock;
function sv(k,v){try{localStorage.setItem(k,v?'1':'0')}catch(e){}}
function closeMenu(){if(typeof NAV!=='undefined')NAV.left();if(NA)try{NA.menuState(false)}catch(e){}document.getElementById('menu').classList.remove('open');document.getElementById('sbg').classList.remove('show');document.getElementById('mn').setAttribute('aria-expanded','false')}
const pb=document.getElementById('fp'),fsb=document.getElementById('fs'),FSE=document.documentElement,fsOK=!!NA||!!(FSE.requestFullscreen||FSE.webkitRequestFullscreen);let nfs=false;
const inFS=()=>NA?nfs:!!(document.fullscreenElement||document.webkitFullscreenElement);
function ac(){try{if(!AC)AC=new(window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume()}catch(e){AC=null}return AC}
function tn(f,t,d,ty,v,f2){const a=ac();if(!a)return;const o=a.createOscillator(),g=a.createGain(),T=a.currentTime+t;o.type=ty;o.frequency.setValueAtTime(f,T);if(f2)o.frequency.exponentialRampToValueAtTime(f2,T+d);g.gain.setValueAtTime(.0001,T);g.gain.exponentialRampToValueAtTime(v,T+.008);g.gain.exponentialRampToValueAtTime(.0001,T+d);o.connect(g);g.connect(a.destination);o.start(T);o.stop(T+d+.02)}
function ns(t,d,v,fc){const a=ac();if(!a)return;const n=a.sampleRate*d|0,buf=a.createBuffer(1,n,a.sampleRate),da=buf.getChannelData(0);for(let i=0;i<n;i++)da[i]=(Math.random()*2-1)*(1-i/n);const sr=a.createBufferSource(),fl=a.createBiquadFilter(),g=a.createGain();sr.buffer=buf;fl.type='bandpass';fl.frequency.value=fc;g.gain.value=v;sr.connect(fl);fl.connect(g);g.connect(a.destination);sr.start(a.currentTime+t)}
function sfx(k){vib(k);if(!snd||!TH)return;(KITS[TH.k[0]]||KITS.wood)(k,TH.k[1])}
async function wl(){
 if(NA){try{NA.keepAwake(!!keep)}catch(e){}wakeErr=false;updWake();return}
 if(!keep){if(wake){try{await wake.release()}catch(e){}wake=null}updWake();return}
 if(wake||document.visibilityState!=='visible')return;
 if(!navigator.wakeLock){wakeErr=true;updWake();return}
 try{wake=await navigator.wakeLock.request('screen');wakeErr=false;wake.addEventListener('release',()=>{wake=null;if(keep&&document.visibilityState==='visible')setTimeout(wl,300)})}catch(e){wake=null;wakeErr=true}
 updWake();
}
sb.onclick=()=>{snd=!snd;sv('cos_snd',snd);updSnd();sfx('move')};
fb.onclick=()=>{flipT=!flipT;sv('cos_flip',flipT);updFlip();draw();renderList()};
pb.onclick=()=>{flipP=!flipP;sv('cos_fp',flipP);updFP();draw()};
fsb.onclick=async()=>{if(NA){nfs=!nfs;try{NA.setFullscreen(nfs)}catch(e){}updFS();return}try{if(inFS())await(document.exitFullscreen||document.webkitExitFullscreen).call(document);else await(FSE.requestFullscreen||FSE.webkitRequestFullscreen).call(FSE)}catch(e){fsb.textContent=tr('Fullscreen: Blocked here')}};
document.addEventListener('fullscreenchange',()=>{updFS();wl()});document.addEventListener('webkitfullscreenchange',updFS);
wb.onclick=()=>{keep=!keep;sv('cos_wake',keep);wl()};
/* a game in progress is not saved when a new one starts: so that takes a second tap */
const midGame=()=>!over&&sans.length>0;
document.getElementById('ng').onclick=e=>{if(sO==='n'){if(typeof lanStart==='function')lanStart();return}
 if(midGame())arm(e.currentTarget,tr('Tap again to end this game and start the new one'),startNew);else startNew()};
function startNew(){if(typeof LAN!=='undefined'&&LAN.role)lanDrop();mode=sM;vsAI=sO!=='h';if(vsAI)setOpp(sO);side=sS;TCS[1]=[sMin,sInc,tcl(sMin,sInc)];tc=sT;try{localStorage.setItem('cos_tc2',tc);localStorage.setItem('cos_tcv',JSON.stringify([sMin,sInc]))}catch(e){}newGame();sfx('start');closeMenu()}
document.addEventListener('visibilitychange',wl);
document.addEventListener('pointerdown',()=>{ac();wl()});
const ubt=document.getElementById('ub'),rsb=document.getElementById('rs'),fmb=document.getElementById('fm'),lab=(b,t)=>b.querySelector('span').textContent=t;
/* turn the board around (the Flip button, Settings > Board view, the review's Flip board, key F); works on every surface */
function flipView(){mf=!mf;draw();renderList();updVw()}
ubt.onclick=undo;fmb.onclick=flipView;document.getElementById('vw').onclick=flipView;
rsb.onclick=()=>{if(over)return;arm(rsb,tr('Resign?'),()=>{const w=vsAI?hw:s.t==='w';end((w?'White':'Black')+' resigns \u2014 '+(w?'Black':'White')+' wins')},t=>lab(rsb,t))};
for(const [m,i] of[[0,0],[1,0],[3,2],[5,0],[10,0],[15,10]]){const b=document.createElement('button');b.className='pre';b.dataset.m=m;b.dataset.i=i;const est=m*60+40*i;/* the same speed names as on Lichess */
 b.innerHTML='<b>'+(m?m+'+'+i:'\u221E')+'</b><small>'+tr(!m?'No clock':est<180?'Bullet':est<480?'Blitz':est<1500?'Rapid':'Classical')+'</small>';b.setAttribute('aria-label',m?tr('{m} minutes plus {i} seconds',{m,i}):tr('No clock'));b.onclick=()=>{if(m)sT=1,sMin=m,sInc=i;else sT=0;stg()};document.getElementById('tpre').appendChild(b)}
document.getElementById('tcs').innerHTML='<div class="step"><span>Minutes</span><div><button data-f="m" data-d="-1" aria-label="'+tr('Less minutes')+'">\u2212</button><input id="tmin" aria-label="'+tr('Minutes')+'" type="number" inputmode="decimal" min="0.5" max="180" step="0.5"><button data-f="m" data-d="1" aria-label="'+tr('More minutes')+'">+</button></div></div><div class="step"><span>'+tr('Increment (sec)')+'</span><div><button data-f="i" data-d="-1" aria-label="'+tr('Less increment')+'">\u2212</button><input id="tinc" aria-label="'+tr('Increment (sec)')+'" type="number" inputmode="numeric" min="0" max="60" step="1"><button data-f="i" data-d="1" aria-label="'+tr('More increment')+'">+</button></div></div>';
document.querySelectorAll('#tcs button').forEach(b=>b.onclick=()=>{const d=+b.dataset.d;if(b.dataset.f==='m')sMin=Math.min(180,Math.max(.5,Math.round((sMin+d)*2)/2));else sInc=Math.min(60,Math.max(0,sInc+d));sT=1;stg()});
document.getElementById('tmin').oninput=e=>{const v=parseFloat(e.target.value);if(v>0){sMin=Math.min(180,Math.max(.5,v));sT=1;stg()}};
document.getElementById('tinc').oninput=e=>{const v=parseInt(e.target.value);if(v>=0){sInc=Math.min(60,v);sT=1;stg()}};
/* opening one fold closes its neighbours, except the groups of a tab: closing one above would move the tapped title */
document.querySelectorAll('details.dd:not(.grp)').forEach(d=>d.addEventListener('toggle',()=>{if(d.open)d.parentNode.querySelectorAll('details.dd:not(.grp)').forEach(o=>{if(o!==d)o.open=false})}));
async function cpt(t,b){try{if(NA)NA.copy(t);else await navigator.clipboard.writeText(t)}catch(e){const a=document.createElement('textarea');a.value=t;document.body.appendChild(a);a.select();try{document.execCommand('copy')}catch(_){}a.remove()}b.textContent=tr('Copied ✓');setTimeout(()=>b.textContent=b.dataset.l,1200)}
document.getElementById('cpg').onclick=e=>cpt(pgn(),e.currentTarget);document.getElementById('cfn').onclick=e=>cpt(fen(),e.currentTarget);
document.getElementById('nw').onclick=e=>openMenu('new',e.currentTarget);
/* The menu stays open until it is closed on purpose: its close button, the back button, Escape, a clean tap on the
   dimmed area around it, or a deliberate swipe. Scrolling inside it never closes it. */
{const B=document.getElementById('sbg');let p=null;
 B.addEventListener('pointerdown',e=>{p={x:e.clientX,y:e.clientY,t:performance.now()}});
 B.addEventListener('pointercancel',()=>{p=null});
 /* a tap on the dimmed area closes the menu only if it was a short, still tap that began there, and not in the first
    half second (the second tap of a double tap on the menu button, or a tap that was on its way when the menu opened) */
 B.onclick=e=>{const q=p;p=null;if(!q)return;const t=performance.now();
  if(t-menuT0<500||t-q.t>700||Math.hypot(e.clientX-q.x,e.clientY-q.y)>12)return;closeMenu()}}
/* Swipe it away: the menu follows the finger and closes when pulled about a third of its size, or flicked; otherwise
   it springs back. A sheet at the bottom or top is pulled by its handle or edge, never from inside its lists, since
   those scroll; a side drawer can be pulled from anywhere, but only by a clearly sideways swipe. */
{const M=document.getElementById('menu'),DIR={bottom:[0,1],top:[0,-1],drawer:[1,0],drawerL:[-1,0]};let d=null,dragT=0;
 /* the finger that pulled the menu lifts over a button: that is not a tap on it */
 M.addEventListener('click',e=>{if(performance.now()-dragT<400){e.stopPropagation();e.preventDefault()}},true);
 const sheet=()=>document.documentElement.dataset.sheet,typing=t=>!!t.closest('input,textarea,select,[contenteditable]');
 const handle=t=>t===M||!!t.closest('.grab')||!t.closest('.pane,button,a,details,input,textarea,select,.opts');
 const put=o=>{M.style.translate=d.dir[0]?(o*d.dir[0])+'px 0':'0 '+(o*d.dir[1])+'px'};
 M.addEventListener('touchstart',e=>{d=null;const dir=DIR[sheet()];if(!dir||e.touches.length!==1||typing(e.target))return;
  if(!dir[0]&&(!handle(e.target)||(dir[1]>0&&M.scrollTop>0)))return;const t=e.touches[0];
  d={dir,x:t.clientX,y:t.clientY,on:false,off:0,v:0,lt:performance.now(),size:Math.max(1,dir[0]?M.offsetWidth:M.offsetHeight)}},{passive:true});
 M.addEventListener('touchmove',e=>{if(!d||e.touches.length!==1)return;const t=e.touches[0],dx=t.clientX-d.x,dy=t.clientY-d.y,
   al=dx*d.dir[0]+dy*d.dir[1],ac=Math.abs(d.dir[0]?dy:dx);
  if(!d.on){if(Math.abs(al)<12&&ac<12)return;if(al<=0||ac*(d.dir[0]?2:1)>al){d=null;return}d.on=true;M.classList.add('drag')}
  const o=Math.max(0,al),n=performance.now();if(n>d.lt)d.v=.7*d.v+.3*(o-d.off)/(n-d.lt);d.off=o;d.lt=n;put(o)},{passive:true});
 const fin=keep=>{if(!d)return;const D=d;d=null;if(!D.on)return;M.classList.remove('drag');dragT=performance.now();
  const go=!keep&&(D.off>D.size*.33||(D.v>.9&&D.off>48)),to=go?D.size:0,from=M.style.translate;
  const done=()=>{if(go){const R=document.documentElement;R.classList.add('nt');closeMenu();M.style.translate='';void M.offsetWidth;R.classList.remove('nt')}else M.style.translate=''};
  if(M.animate&&animOn){const a=M.animate([{translate:from},{translate:D.dir[0]?(to*D.dir[0])+'px 0':'0 '+(to*D.dir[1])+'px'}],{duration:go?160:220,easing:'cubic-bezier(.2,.8,.2,1)'});
   M.style.translate=D.dir[0]?(to*D.dir[0])+'px 0':'0 '+(to*D.dir[1])+'px';a.onfinish=done;a.oncancel=done}else done()};
 M.addEventListener('touchend',()=>fin(false),{passive:true});M.addEventListener('touchcancel',()=>fin(true),{passive:true})}
const aqb=document.getElementById('aq'),crb=document.getElementById('crd');
function updAQ(){swr(aqb,tr('Auto-queen promotions'),tr(autoQ?'On':'Off'),autoQ)}
function updCrd(){swr(crb,tr('Board coordinates'),tr(coords?'On':'Off'),coords)}
aqb.onclick=()=>{autoQ=!autoQ;sv('cos_aq',autoQ);updAQ()};
crb.onclick=()=>{coords=!coords;sv('cos_crd',coords);updCrd();BGC=null;draw()};
updAQ();updCrd();
document.getElementById('hap').onclick=()=>{hapt=!hapt;sv('cos_hap',hapt);updHap();vib('cap')};
for(const t of THEMES){const b=document.createElement('button');b.className='opt th';b.id='th_'+t.id;
 b.innerHTML=chipOf(t)+'<span class="tn"><b style="font-family:'+stackD(t)+';font-weight:'+t.f.dw+';text-transform:'+(t.f.tt||'none')+';letter-spacing:'+(t.f.tls||0)+'">'+tr(t.name)+'</b><small>'+descr(t)+'</small></span>'+sw5(t.sw);
 b.onclick=e=>{applyTheme(t.id,e);sfx('start')};document.getElementById('thg').appendChild(b)}
function updAnm(){swr(document.getElementById('anm'),tr('Interface animations'),tr(animOn?'On':'Off'),animOn)}
document.getElementById('anm').onclick=()=>{setAnim(!animOn);if(!animOn){ANIM=VANIM=null;FXL=[]}updAnm();draw()};
const MP={theme:tr('Theme'),bottom:tr('Sheet'),drawer:tr('Side')}; // a sheet opens from the top or the bottom, next to the button
function updMnu(){swr(document.getElementById('mst'),tr('Menu style'),MP[menuPref],menuPref!=='theme')}
document.getElementById('mst').onclick=()=>{const k=Object.keys(MP);menuPref=k[(k.indexOf(menuPref)+1)%k.length];try{localStorage.setItem('cos_menu',menuPref)}catch(e){}
 const R=document.documentElement;R.classList.add('nt');themeCore(theme);updMnu();requestAnimationFrame(()=>requestAnimationFrame(()=>R.classList.remove('nt')))};
/* segmented choices in Settings: buttons with data-v inside a .sg group */
function segSet(id,v,off){for(const b of document.querySelectorAll('#'+id+' button')){const on=b.dataset.v===v;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);b.disabled=!!(off&&off(b.dataset.v))}}
function segOn(id,f){document.getElementById(id).addEventListener('click',e=>{const b=e.target.closest('button');if(b&&!b.disabled&&b.dataset.v)f(b.dataset.v)})}
const MVC={straight:tr('Pieces slide straight to their square.'),settle:tr('Pieces slide, then settle with a small sway.'),jump:tr('Pieces hop to their square.')};
function updMv(){segSet('mvs',mvSpd);segSet('mvy',mvSty);document.getElementById('mvy').classList.toggle('off',mvSpd==='off');
 document.getElementById('mvc').textContent=mvSpd==='off'?tr('Pieces appear on their new square at once.'):MVC[mvSty]}
segOn('mvs',v=>{mvSpd=v;try{localStorage.setItem('cos_mspd',v)}catch(e){}if(v==='off'){ANIM=VANIM=null;draw()}updMv()});
segOn('mvy',v=>{mvSty=v;try{localStorage.setItem('cos_msty',v)}catch(e){}if(mvSpd==='off'){mvSpd='normal';try{localStorage.setItem('cos_mspd',mvSpd)}catch(e){}}updMv()});
updMv();
/* settings sections are screens of their own (start.js); the open one is kept only across the reload of a language change */
{let k='';try{k=localStorage.getItem('cos_fold')||''}catch(e){}
 const secs=document.querySelectorAll('#p_set details.sec');
 let back='';try{back=localStorage.getItem('cos_back')||''}catch(e){}
  for(const d of secs){if(back==='set'&&k&&d.dataset.k===k&&!d.hidden)d.open=true;
  d.addEventListener('toggle',()=>{if(d.open)try{localStorage.setItem('cos_fold',d.dataset.k)}catch(e){}else if(![...secs].some(o=>o.open))try{localStorage.setItem('cos_fold','')}catch(e){}})}}
document.getElementById('mx').onclick=closeMenu;
window.__back=()=>{if(!document.getElementById('resbg').hidden&&!document.documentElement.classList.contains('nav')){const seen=!document.getElementById('res').hidden;endDlg(false);if(seen)return true}/* a card nobody can see is put away without using up the tap */if(document.getElementById('menu').classList.contains('open')){closeMenu();return true}if(pend){cancelPromo();return true}if(BX){(BX.back||BX.close)();return true}if(typeof PZ!=='undefined'&&PZ.on){if(PZ.sets){PZ.sets=false;pzBtns();if(PZ.cur)pzPrompt()}else pzQuit();return true}if(typeof LN!=='undefined'&&LN.on){lnQuit();return true}if(typeof RV!=='undefined'&&RV.on){if(!(typeof rvXBack==='function'&&rvXBack()))closeReview();return true}if(pend){cancelPromo();return true}return false};
if(document.fonts)document.fonts.ready.then(()=>{if(typeof s!=='undefined'&&s)draw()});
applyTheme(theme,null,true);updHap();updAnm();updMnu();
updSnd();updFlip();updFP();updFS();updWake();wl();
/* a tap beside the promotion picker cancels it, but not the end of the tap or drag that opened it */
document.getElementById('pk').addEventListener('click',e=>{if(e.target===e.currentTarget&&performance.now()-pkT0>400)cancelPromo()});
document.addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;const k=e.key.toLowerCase();
 if(k!=='escape'&&e.target&&e.target.closest&&e.target.closest('input,textarea'))return;/* typing a PGN is not a shortcut */
 if(document.documentElement.classList.contains('nav')){if(k==='escape'&&window.__back)window.__back();return}/* a tab page: no board keys */
 if(typeof PZ!=='undefined'&&PZ.on){/* puzzles open: F flips, Escape closes, the game shortcuts stay off */
  if(k==='escape'){if(pend)cancelPromo();else pzQuit()}else if(k==='f')document.getElementById('pzFlip').click();else if(k==='h')document.getElementById('pzHint').click();else if(k==='n'||k==='arrowright'){const b=document.getElementById('pzNext');if(!b.disabled)b.click()}
  return}
 if(BX){/* the explorer has the board: arrows step through its line */
  if(k==='escape'){if(pend)cancelPromo();else (BX.back||BX.close)()}else if(k==='f')flipView();else if(k==='arrowleft')BX.go('p');else if(k==='arrowright')BX.go('n');else if(k==='home')BX.go('f');else if(k==='end')BX.go('l');
  return}
 if(typeof LN!=='undefined'&&LN.on){/* a lesson or drill is open: Escape closes it, F flips, the arrows step through a lesson */
  if(k==='escape'){if(pend)cancelPromo();else lnQuit()}else if(k==='f')flipView();else if(k==='arrowleft')lnKeyStep(-1);else if(k==='arrowright')lnKeyStep(1);
  return}
 if(typeof RV!=='undefined'&&RV.on){/* review open: arrows step through the game, the game shortcuts stay off */
  if(k==='escape'){if(pend)cancelPromo();else if(!rvXBack())closeReview()}else if(k==='f')flipView();else if(k==='arrowleft')rvStep(-1);else if(k==='arrowright')rvStep(1);else if(k==='home')viewTo(0);else if(k==='end')viewTo(sans.length);
  return}
 if(k==='escape'){cancelPromo();closeMenu()}else if(k==='z'||k==='u')undo();else if(k==='arrowleft')viewTo(curView()-1);else if(k==='arrowright')viewTo(curView()+1);else if(k==='home')viewTo(0);else if(k==='end')viewTo(sans.length);else if(k==='h')giveHint();else if(k==='f')fmb.click();else if(k==='n')openMenu('new',mn);else if(k==='m')openMenu('set',mn)});
addEventListener('resize',placePromo);addEventListener('resize',fitCanvas);addEventListener('orientationchange',()=>setTimeout(fitCanvas,150));
if(window.ResizeObserver)new ResizeObserver(fitCanvas).observe(cv);
if(!loadGame())newGame();
