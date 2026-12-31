/* Puzzles: rated tactics for every surface (js/puzzles-data.js, made by tools/puzzles/) and "My mistakes", positions
   from games you reviewed where you made a mistake or a blunder, which come back later to be solved.
   The puzzle screen takes over the board like the game review does (pzBoard in draw(), pzIn for moves) and leaves the
   game in progress, and the global surface `mode`, untouched: rules are run for the puzzle's surface through pzWith().
   Loaded after app.js, games.js and review.js and shares their globals. */
const PZ={on:false,set:'flat',cur:null,P:[],M:[],i:0,k:0,sel:null,anim:null,side:'w',flip:false,busy:false,hint:0,failed:false,done:false,
 rated:false,arrow:null,mark:null,bad:null,sets:false,list:null,tok:0,lm:null,msg:'',solving:false};
const PZSETS=[['flat',tr('Standard')],['frc',tr('Fischer random')],['cyl',tr('Cylinder')],['bs',tr('Bounce · sides')],['ba',tr('Bounce · all')],['you',tr('For you')],['mine',tr('My mistakes')]];
const PZTHEME={hangingPiece:tr('Hanging pieces'),fork:tr('Forks'),pin:tr('Pins'),skewer:tr('Skewers'),discoveredAttack:tr('Discovered attacks'),deflection:tr('Deflection'),trappedPiece:tr('Trapped pieces'),backRankMate:tr('Back-rank mates'),mateIn1:tr('Mate in one'),mateIn2:tr('Mate in two'),defensiveMove:tr('Defensive moves'),endgame:tr('Endgames'),promotion:tr('Promotion')};
const PZK='cos_pz',PZMK='cos_pzmine',PZMAX=200,DAY=864e5;
const $p=id=>document.getElementById(id);
let PZST={r:{},n:{},done:{},ok:{},set:'flat'};
try{const j=JSON.parse(localStorage.getItem(PZK)||'null');if(j&&typeof j==='object')PZST={...PZST,...j}}catch(e){}
const pzSave=()=>{try{localStorage.setItem(PZK,JSON.stringify(PZST))}catch(e){}};
function pzMine(){try{const a=JSON.parse(localStorage.getItem(PZMK)||'[]');return Array.isArray(a)?a:[]}catch(e){return[]}}
/* what the player chose to play (Classical or one variant, the Play tab's surface): puzzles show only that surface */
const pzW=()=>typeof sM!=='undefined'&&MODES[sM]?sM:'flat',pzMineHere=()=>pzMine().filter(x=>(x.m||'flat')===pzW());
function pzMineW(a){try{localStorage.setItem(PZMK,JSON.stringify(a.slice(-PZMAX)))}catch(e){}}
const pzRating=m=>PZST.r[m]||1200;
/* the rules (gen, legal, check, apply) read the global `mode`: run them for the puzzle's surface without touching the game's */
function pzWith(m,fn){const m0=mode;mode=m;try{return fn()}finally{mode=m0}}
const pzUci=(P,m)=>{const p=P.b[m.fy*8+m.fx],pro=(p==='P'&&m.ty===0)||(p==='p'&&m.ty===7);return 'abcdefgh'[m.fx]+(8-m.fy)+'abcdefgh'[m.tx]+(8-m.ty)+(pro?(m.pr||'q'):'')};
function pzFind(P,u,md){
 const L=pzWith(md,()=>legal(P)),fx='abcdefgh'.indexOf(u[0]),fy=8-+u[1],tx='abcdefgh'.indexOf(u[2]),ty=8-+u[3];
 const m=L.find(m=>m.fx===fx&&m.fy===fy&&m.tx===tx&&m.ty===ty);return m&&(u[4]&&u[4]!=='q'?{...m,pr:u[4]}:u[4]?{...m,pr:'q'}:m);
}
const pzHash=t=>{let h=2166136261;for(let i=0;i<t.length;i++){h^=t.charCodeAt(i);h=Math.imul(h,16777619)}return(h>>>0).toString(36)};
const pzFen=P=>{const r=[];for(let y=0;y<8;y++){let t='',n=0;for(let x=0;x<8;x++){const p=P.b[y*8+x];if(p){if(n)t+=n;n=0;t+=p}else n++}if(n)t+=n;r.push(t)}
 return r.join('/')+' '+P.t+' '+castleField(P)+' '+(P.ep?'abcdefgh'[P.ep.sq[0]]+(8-P.ep.sq[1]):'-')+' '+(P.hm||0)+' 1'};

/* ───────── data: loaded on first use (about 100 KB) ───────── */
let PZD=null,pzLoading=null;
function pzData(){
 if(PZD)return Promise.resolve(PZD);
 if(typeof PUZ_DATA!=='undefined'){PZD=pzPrep(PUZ_DATA);return Promise.resolve(PZD)}
 if(!pzLoading)pzLoading=new Promise((res,rej)=>{const e=document.createElement('script');e.src='js/puzzles-data.js';
  e.onload=()=>{if(typeof PUZ_DATA==='undefined'){pzLoading=null;rej(new Error('no data'));return}PZD=pzPrep(PUZ_DATA);res(PZD)};
  e.onerror=()=>{pzLoading=null;rej(new Error('load failed'))};document.head.appendChild(e)});
 return pzLoading;
}
/* "For you": themed puzzles (puzzles-themes.js), loaded on first use like the rest */
let PZT=null,pzTLoading=null;
function pzThemes(){
 if(PZT)return Promise.resolve(PZT);
 if(!pzTLoading)pzTLoading=new Promise((res,rej)=>{
  const ok=()=>{PZT=pzPrep(Object.fromEntries(Object.keys(PUZ_THEMES).map(k=>[k,PUZ_THEMES[k]])));for(const k in PZT)for(const p of PZT[k]){p.theme=k;p.m='flat'}res(PZT)};
  if(typeof PUZ_THEMES!=='undefined')return ok();
  const e=document.createElement('script');e.src='js/puzzles-themes.js';e.onload=ok;e.onerror=()=>{pzTLoading=null;rej(new Error('load failed'))};document.head.appendChild(e)});
 return pzTLoading;
}
function pzNextYou(){
 const S=typeof Bots!=='undefined'?Bots.study():null,W=BotStudy.puzzleWeights(S&&S.n>=BotStudy.MIN?S.profile:{kinds:{},phase:null});
 const done=new Set(PZST.done.flat||[]),r=pzRating('flat');
 for(const k in W)if(!PZT[k]||!PZT[k].some(p=>!done.has(p.id)))delete W[k];
 if(!Object.keys(W).length){const all=new Set(Object.values(PZT).flat().map(p=>p.id));PZST.done.flat=[...done].filter(id=>!all.has(id));pzSave();return pzNextYou()}
 const free=PZT[BotStudy.pick(W)].filter(p=>!done.has(p.id)),c=free.sort((a,b)=>Math.abs(a.rating-r)-Math.abs(b.rating-r)).slice(0,6);
 pzLoad(c[Math.random()*c.length|0],S&&S.profile.analysed>=5?'':tr('Analyse a few of your games in My games, and these will follow your mistakes.'));
}
function pzPrep(D){const o={};for(const k in D)o[k]=D[k].map(a=>({id:pzHash(a[0]+a[1]),m:k,fen:a[0],sol:a[1].split(' '),rating:a[2],goal:a[3]||''}));return o}

/* ───────── opening and closing ───────── */
function pzAllowed(){return !PZ.on&&!(typeof RV!=='undefined'&&RV.on)&&!busy&&!(aiT()&&!over)&&!(net&&!over)}
function pzSync(){
 const b=$p('pzOpen');if(!b)return;
 const a=pzMineHere(),due=a.filter(x=>x.due<=Date.now()).length;
  /* there is no puzzle set for Fischer random: only the player's own mistakes */
 const none=pzW()==='frc';b.disabled=none||!pzAllowed();$p('pzMineGo').disabled=!pzAllowed();
 const y=$p('pzYouGo');if(y){y.hidden=pzW()!=='flat';y.disabled=!pzAllowed();y.innerHTML='<span>'+tr('For you')+'<small>'+tr('From your games')+'</small></span>'}
 b.innerHTML='<span>'+tr('Puzzles')+'<small>'+tr('Rated to your level')+'</small></span><b class="sw">'+(none?tr('None for this board'):pzRating(pzW()))+'</b>';
 $p('pzMineGo').innerHTML='<span>'+tr('My mistakes')+'<small>'+tr('From your game reviews')+'</small></span><b class="sw'+(due?' on':'')+'">'+(due?tr('{n} due',{n:due}):a.length?tr('{n} saved',{n:a.length}):tr('None yet'))+'</b>';
 $p('pzWhy').textContent=pzAllowed()?'':tr('Puzzles open between moves: finish the computer’s turn or the game on another device first.');
}
async function pzOpen(set){
 if(!pzAllowed())return;
 if(set)PZST.set=set;if(PZST.set!=='mine'&&!(PZST.set==='you'&&pzW()==='flat'))PZST.set=pzW();pzSave();
 closeMenu();if(pend)cancelPromo();
 if(typeof lnClose==='function')try{lnClose()}catch(e){}/* a lesson or drill in progress (learn.js) makes way */
 if(BX&&BX.close)BX.close();/* and so does the opening explorer (explore.js) or the repertoire */
 PZ.on=true;PZ.sets=false;PZ.flip=false;sel=null;HINT=null;
 document.body.classList.add('pzm');$p('pz').hidden=false;
 pzCard('<div class="pzh"><b>'+tr('Loading puzzles…')+'</b></div>');pzBtns();
 try{await pzData();if(PZST.set==='you'){await pzThemes();if(typeof GDB!=='undefined')await GDB.ready()}}catch(e){if(PZ.on){pzCard('<div class="pzh"><b>'+tr('The puzzles could not be loaded.')+'</b><span class="dim">'+tr('Close and try again.')+'</span></div>')}return}
 if(PZ.on)pzNext();
}
/* a set of positions handed over by another screen (the opening pages), solved in order and not counted in the rating;
   back() runs when the player leaves. a is in the form of puzzles-data.js, with its id as the fifth field. */
function pzOpenList(a,title,back){
 if(!a.length)return false;
 if(!pzAllowed())return false;
 closeMenu();if(pend)cancelPromo();
 if(typeof lnClose==='function')try{lnClose()}catch(e){}
 if(BX&&BX.close)BX.close();
 PZ.list={items:pzPrep({flat:a}).flat.map(p=>({...p,free:true})),i:0,title,back};
 PZ.on=true;PZ.sets=false;PZ.flip=false;sel=null;HINT=null;
 document.body.classList.add('pzm');$p('pz').hidden=false;pzNext();return true;
}
/* closed by the player (Close, Back, Escape) */
function pzQuit(){const b=PZ.list&&PZ.list.back;pzClose();if(b)b()}
function pzClose(){
 if(!PZ.on)return;
 PZ.list=null;
 PZ.tok++;PZ.on=false;PZ.anim=null;PZ.sel=null;PZ.busy=false;if(pend)cancelPromo();
 document.body.classList.remove('pzm');$p('pz').hidden=true;
 tk=Date.now();pzSync();draw();renderList();if(typeof syncView==='function')syncView();
}

/* ───────── choosing a puzzle ───────── */
function pzNext(){
 PZ.sets=false;
 if(PZ.list){const L=PZ.list,n=L.items.length;L.i=PZ.cur&&L.items.includes(PZ.cur)?(L.items.indexOf(PZ.cur)+1)%n:0;pzLoad(L.items[L.i],'');return}
 if(PZST.set==='mine')return pzNextMine();
 if(PZST.set==='you'){pzThemes().then(()=>{if(PZ.on&&PZST.set==='you')pzNextYou()});return}
 const L=PZD[PZST.set]||[];
 if(!L.length){pzCard('<div class="pzh"><b>'+tr('No puzzles for this surface yet.')+'</b></div>');pzBtns();return}
 const done=new Set(PZST.done[PZST.set]||[]);let free=L.filter(p=>!done.has(p.id)),note='';
 if(!free.length){PZST.done[PZST.set]=[];pzSave();free=L;note=tr('You have seen every puzzle on this surface, so they start again.')}
 const r=pzRating(PZST.set),c=free.slice().sort((a,b)=>Math.abs(a.rating-r)-Math.abs(b.rating-r)).slice(0,6);
 pzLoad(c[Math.random()*c.length|0],note);
}
function pzNextMine(force){
 const a=pzMineHere(),now=Date.now();
 if(!a.length){pzEmpty('<b>'+tr('No mistakes saved yet.')+'</b><span class="dim">'+tr('When you review a game, your mistakes and blunders are kept here and come back as puzzles.')+'</span>');return}
 const due=a.filter(x=>x.due<=now).sort((x,y)=>x.due-y.due);
 if(!due.length&&!force){
  const nx=a.reduce((m,x)=>x.due<m.due?x:m,a[0]);
  pzEmpty('<b>'+tr('Nothing due right now.')+'</b><span class="dim">'+tr('{n} saved. The next one comes back {when}.',{n:a.length,when:pzWhen(nx.due)})+'</span>',true);return}
 const it=due[0]||a.slice().sort((x,y)=>x.due-y.due)[0];
 pzLoad({id:it.id,m:it.m,fen:it.f,sol:[it.b],rating:0,mine:it},'');
}
function pzWhen(t){const d=new Date(t),td=new Date();const day=(x)=>new Date(x.getFullYear(),x.getMonth(),x.getDate()).getTime(),n=Math.round((day(d)-day(td))/DAY);
 return n<=0?tr('later today'):n===1?tr('tomorrow'):tr('on')+' '+d.toLocaleDateString(I18N.locale,{day:'numeric',month:'short'})}
function pzEmpty(h,early){
 PZ.cur=null;PZ.P=[];PZ.done=true;PZ.arrow=PZ.mark=PZ.bad=null;
 pzCard('<div class="pzh">'+h+'</div>');pzBtns(early);draw();
}

/* ───────── playing a puzzle ─────────
   PZ.cur.sol: the line in UCI. For a rated puzzle the first move is the opponent's (it sets the puzzle up) and the solver
   plays every second move after it; for a mistake the solver plays the one best move. */
function pzLoad(p,note){
 const tok=++PZ.tok,P0=parseFEN(p.fen,p.m==='frc');if(!P0){pzCard('<div class="pzh"><b>'+tr('This puzzle could not be read.')+'</b></div>');return}
 PZ.cur=p;PZ.P=[P0.s];PZ.M=[];PZ.k=0;PZ.i=0;PZ.sel=null;PZ.anim=null;PZ.hint=0;PZ.failed=false;PZ.done=false;PZ.rated=false;PZ.arrow=PZ.mark=PZ.bad=null;PZ.msg=note||'';PZ.solving=false;PZ.lm=null;
 PZ.side=p.mine?P0.s.t:(P0.s.t==='w'?'b':'w');
 if(p.mine){pzPrompt();pzBtns();draw();return}
 PZ.busy=true;pzPrompt();pzBtns();draw();
 setTimeout(()=>{if(tok!==PZ.tok)return;pzStep(p.sol[0]);PZ.busy=false;pzPrompt();pzBtns();draw()},650);
}
const pzPos=()=>PZ.P[PZ.k];
/* plays the move written uci on the shown position, with the board's own animation and sound */
function pzStep(u,mv){
 const P=pzPos(),md=PZ.cur.m,m=mv||pzFind(P,u,md);if(!m)return false;
 const q=m.k==='e'?(P.t==='w'?'p':'P'):P.b[m.ty*8+m.tx],Q=pzWith(md,()=>apply(P,m)),ck=pzWith(md,()=>check(Q,Q.t==='w')),L2=pzWith(md,()=>legal(Q));
 const dr=dropped;dropped=false;
 PZ.anim=null;if(pieceAnim()){PZ.anim=mkAnim(m,P.b[m.fy*8+m.fx],q,m.k==='e'?P.ep.pawn:[m.tx,m.ty],{drop:dr});PZ.anim.pzk=PZ.k+1}
 PZ.P.length=PZ.k+1;PZ.M.length=PZ.k;PZ.P.push(Q);PZ.M.push(m);PZ.k++;PZ.i++;PZ.lm=null;PZ.sel=null;
 const pr=pzUci(P,m).length>4,kd=pr?'promo':m.k==='c'?'castle':q?'cap':'move',dl=PZ.anim?PZ.anim.md:0;
 setTimeout(()=>{if(!L2.length)sfx(ck?'mate':'draw');else{sfx(kd);if(ck)setTimeout(()=>sfx('check'),140)}},dl*.85);
 return true;
}
const pzMyTurn=()=>PZ.on&&PZ.cur&&!PZ.done&&!PZ.busy&&!PZ.solving&&PZ.k===PZ.P.length-1&&pzPos().t===PZ.side&&PZ.i<PZ.cur.sol.length;
function pzMoves(){
 if(!pzMyTurn())return[];
 const P=pzPos();if(!PZ.lm||PZ.lm.P!==P)PZ.lm={P,L:pzWith(PZ.cur.m,()=>legal(P))};return PZ.lm.L;
}
function pzTry(m){
 const P=pzPos(),p=P.b[m.fy*8+m.fx];PZ.sel=null;
 if(((p==='P'&&m.ty===0)||(p==='p'&&m.ty===7))&&!m.pr){if(autoQ)m={...m,pr:'q'};else{askPromo(m,P,pzPlay);return}}
 pzPlay(m);
}
function pzPlay(m){
 if(!pzMyTurn())return;
 const P=pzPos(),u=pzUci(P,m),want=PZ.cur.sol[PZ.i],md=PZ.cur.m;
 const Q=pzWith(md,()=>apply(P,m)),mate=pzWith(md,()=>!legal(Q).length&&check(Q,Q.t==='w'));
 PZ.arrow=PZ.mark=PZ.bad=null;
 if(u===want||mate){pzGood(m);return}
 if(PZ.cur.mine){pzCheckMine(m,P);return}
 pzWrong(m);
}
function pzGood(m){
 const tok=PZ.tok;pzStep(null,m);
 if(PZ.i>=PZ.cur.sol.length||!pzWith(PZ.cur.m,()=>legal(pzPos()).length)){pzSolved();return}
 PZ.busy=true;PZ.msg='';pzPrompt('good');pzBtns();draw();
 setTimeout(()=>{if(tok!==PZ.tok)return;pzStep(PZ.cur.sol[PZ.i]);PZ.busy=false;pzPrompt();pzBtns();draw()},(PZ.anim?PZ.anim.md:0)+420);
}
/* a wrong move is shown for a moment, then taken back; the puzzle counts as failed for the rating */
function pzWrong(m){
 const tok=PZ.tok,P=pzPos();PZ.failed=true;pzRate(0);
 PZ.busy=true;pzStep(null,m);PZ.i--;PZ.bad=[m.tx,m.ty];sfx('draw');if(typeof vib==='function')vib('cap');
 pzPrompt('bad');pzBtns();draw();
 setTimeout(()=>{if(tok!==PZ.tok)return;PZ.P.length=PZ.k;PZ.M.length=PZ.k-1;PZ.k--;PZ.bad=null;PZ.anim=null;PZ.busy=false;PZ.lm=null;pzPrompt('again');pzBtns();draw()},900);
}
/* a mistake from your own game: the engine's move is the answer, and any move about as good counts too */
async function pzCheckMine(m,P){
 const tok=PZ.tok,md=PZ.cur.m;PZ.busy=true;pzPrompt('check');pzBtns();
 let ok=false;
 try{
  const Q=pzWith(md,()=>apply(P,m));
  const best=pzFind(P,PZ.cur.sol[0],md),QB=best&&pzWith(md,()=>apply(P,best));
  const a=await Eng.searchAsync(md,Q,{ms:700}),b=QB?await Eng.searchAsync(md,QB,{ms:700}):null;
  if(tok!==PZ.tok)return;
  if(a&&b){const wpc=cp=>50+50*(2/(1+Math.exp(-0.00368208*cp))-1),mine=100-wpc(a.cp),bst=100-wpc(b.cp);ok=mine>=bst-4&&mine>=40}
 }catch(e){if(tok!==PZ.tok)return}
 PZ.busy=false;
 if(ok){PZ.msg='also';pzGood(m)}else pzWrong(m);
}
function pzSolved(){
 PZ.done=true;PZ.busy=false;
 const sc=PZ.failed?0:PZ.hint?.5:1,d=pzRate(sc);
 pzPrompt('solved',d);pzBtns();draw();sfx('start');
}
/* rating: Elo against the puzzle's rating, K 40 for the first 20 puzzles on a surface and 20 after. A hint gives half credit. */
function pzRate(sc){
 if(PZ.rated||!PZ.cur)return null;PZ.rated=true;
 const p=PZ.cur;
 if(p.free){PZ.delta=null;return null}
 if(p.mine){pzMineResult(p.mine,sc===1);return null}
 const m=p.m,r=pzRating(m),n=PZST.n[m]||0,E=1/(1+Math.pow(10,(p.rating-r)/400)),K=n<20?40:20,d=Math.round(K*(sc-E));
 PZST.r[m]=Math.max(400,Math.min(3000,r+d));PZST.n[m]=n+1;
 (PZST.done[m]=PZST.done[m]||[]).push(p.id);if(PZST.done[m].length>2000)PZST.done[m].shift();
 if(sc===1)PZST.ok[m]=(PZST.ok[m]||0)+1;
 pzSave();PZ.delta=d;return d;
}
/* spaced repetition: solved cleanly, the next showing waits 2.5 times longer (1, 3, 7, 18 … days); missed, it is back tomorrow */
function pzMineResult(it,ok){
 const a=pzMine(),x=a.find(z=>z.id===it.id);if(!x)return;
 x.iv=ok?Math.min(120,Math.max(1,(x.iv||0)*2.5)):1;x.due=Date.now()+x.iv*DAY-36e5;x.n=(x.n||0)+(ok?1:0);x.t=(x.t||0)+1;
 pzMineW(a);
}
function pzHintBtn(){
 if(!pzMyTurn())return;
 const m=pzFind(pzPos(),PZ.cur.sol[PZ.i],PZ.cur.m);if(!m)return;
 PZ.hint++;if(PZ.hint===1){PZ.mark=[m.fx,m.fy];PZ.arrow=null}else{PZ.mark=null;PZ.arrow=[m.fx,m.fy,m.tx,m.ty]}
 pzPrompt();pzBtns();draw();
}
function pzShow(){
 if(!PZ.cur||PZ.done||PZ.solving)return;
 const tok=PZ.tok;PZ.failed=true;pzRate(0);PZ.solving=true;PZ.arrow=PZ.mark=PZ.bad=null;
 if(PZ.k!==PZ.P.length-1){PZ.k=PZ.P.length-1}
 const go=()=>{if(tok!==PZ.tok)return;
  if(PZ.i>=PZ.cur.sol.length){PZ.solving=false;PZ.done=true;pzPrompt('shown');pzBtns();draw();return}
  pzStep(PZ.cur.sol[PZ.i]);pzPrompt('showing');pzBtns();draw();setTimeout(go,(PZ.anim?PZ.anim.md:0)+650)};
 pzPrompt('showing');pzBtns();go();
}
function pzRetry(){if(PZ.cur)pzLoad(PZ.cur,'')}

/* ───────── the panel under the board ───────── */
function pzCard(h){$p('pzC').innerHTML=h}
function pzGoal(){
 const p=PZ.cur;if(!p)return'';
 if(p.mine)return(p.mine.g===5?tr('You played {mv} here (a blunder). Find a better move.',{mv:I18N.san(p.mine.ps)}):tr('You played {mv} here (a mistake). Find a better move.',{mv:I18N.san(p.mine.ps)}));
 if(p.goal&&/^m\d$/.test(p.goal))return p.goal==='m1'?tr('Checkmate in one move.'):tr('Checkmate in {n} moves.',{n:p.goal[1]});
 return p.sol.length>2?tr('Find the winning line.'):tr('Find the winning move.');
}
function pzPrompt(kind,d){
 const p=PZ.cur;if(!p)return;
 const who=PZ.side==='w'?tr('White'):tr('Black'),set=p.theme?tr('For you')+': '+PZTHEME[p.theme]:PZSETS.find(z=>z[0]===(p.mine?'mine':p.m))[1],sur=tr(MODES[p.m].name);
 const rt=p.free?'<span class="pzr"><small>Position</small>'+tr('{i} of {n}',{i:PZ.list.i+1,n:PZ.list.items.length})+'</span>'
  :p.mine?'<span class="pzr"><small>'+(p.mine.t?tr('Seen {n}×',{n:p.mine.t}):tr('New'))+'</small>'+sur+'</span>'
  :'<span class="pzr"><small>'+tr('Your rating')+'</small>'+pzRating(p.m)+(PZ.rated&&PZ.delta!=null?'<i class="'+(PZ.delta>=0?'up':'dn')+'">'+(PZ.delta>=0?'+':'−')+Math.abs(PZ.delta)+'</i>':'')+'</span>';
 let t='',sub='';
 if(PZ.busy&&!kind&&PZ.i===0&&!p.mine){t=tr('Get ready');sub=tr('Watch the move your opponent plays.')}
 else if(kind==='good'){t=PZ.msg==='also'?tr('Good move'):tr('Correct');sub=PZ.msg==='also'?tr('Not the engine’s first choice, but just as good. Keep going.'):tr('Keep going.')}
 else if(kind==='bad'){t=tr('Not this move');sub=tr('Try again, or tap Solution.')}
 else if(kind==='check'){t=tr('Checking your move…');sub=''}
 else if(kind==='solved'){t=PZ.failed?tr('Done'):PZ.hint?tr('Solved with a hint'):tr('Solved');sub=p.mine?(PZ.failed?tr('It comes back tomorrow.'):tr('Next time it comes back {when}.',{when:pzWhen(Date.now()+Math.max(1,(p.mine.iv||0)*2.5)*DAY-36e5)})):(PZ.hint&&!PZ.failed?tr('Half credit for this one.'):PZ.failed?'':tr('Well found.'))}
 else if(kind==='showing'){t=tr('Solution');sub=tr('Watch the line.')}
 else if(kind==='shown'){t=tr('Solution shown');sub=p.mine?tr('It comes back tomorrow.'):tr('Tap Retry to play it yourself, or Next.')}
 else{t=tr('{side} to move',{side:who});sub=kind==='again'?tr('Not quite.')+' '+pzGoal():pzGoal();if(PZ.hint)sub+=PZ.hint===1?' '+tr('The highlighted piece moves.'):''}
 if(p.free)pzCard('<div class="pzh"><div><b>'+t+'</b><span class="dim">'+sub+'</span></div>'+rt+'</div><div class="pzs">'+PZ.list.title+' · '+tr('from a real game rated about {n}',{n:p.rating})+'</div>');
 else pzCard('<div class="pzh"><div><b>'+t+'</b><span class="dim">'+sub+'</span>'+(PZ.msg&&PZ.msg!=='also'&&!kind?'<span class="dim">'+PZ.msg+'</span>':'')+'</div>'+rt+'</div>'+
  '<div class="pzs">'+set+(p.mine?' · '+tr('from your game on')+' '+new Date(p.mine.d).toLocaleDateString(I18N.locale,{day:'numeric',month:'short'}):' · '+tr('puzzle rated {n}',{n:p.rating}))+'</div>');
}
function pzBtns(early){
 const live=!!PZ.cur&&!PZ.sets,my=pzMyTurn();
 $p('pzA').hidden=PZ.sets;$p('pzC').hidden=PZ.sets;$p('pzL').hidden=!PZ.sets;
 $p('pzHint').disabled=!live||!my||PZ.hint>=2;
 $p('pzRetry').disabled=!live||PZ.busy||PZ.solving||(PZ.i<=(PZ.cur&&PZ.cur.mine?0:1)&&!PZ.done&&!PZ.failed);
 $p('pzSol').disabled=!live||PZ.done||PZ.solving||PZ.busy&&!PZ.failed;
 const nx=$p('pzNext');nx.disabled=PZ.sets||PZ.solving||(!PZ.cur&&!early&&PZST.set!=='mine');
 nx.textContent=early&&!PZ.cur?tr('Practise now'):tr('Next ▶');nx.classList.toggle('main',PZ.done||!!early);
 nx.onclick=()=>{if(early&&!PZ.cur)pzNextMine(true);else pzNext()};
 $p('pzSet').textContent=PZ.list?tr('Opening'):PZ.sets?tr('Back'):tr('Change set');
 if(PZ.sets)pzList();
}
function pzList(){
 const a=pzMineHere(),due=a.filter(x=>x.due<=Date.now()).length;
 $p('pzL').innerHTML=PZSETS.filter(([k])=>k===pzW()&&k!=='frc'||k==='mine'||k==='you'&&pzW()==='flat').map(([k,n])=>{
  const c=k==='you'?tr('Themes picked from your mistakes'):k==='mine'?(due?tr('{n} due',{n:due})+' · ':'')+tr('{n} saved',{n:a.length}):tr('{n} puzzles · rating {r}',{n:PZD&&PZD[k]?PZD[k].length:0,r:pzRating(k)});
  return '<button class="pzo'+(k===PZST.set?' on':'')+'" data-k="'+k+'"><b>'+n+'</b><small>'+c+'</small></button>'}).join('');
}
$p('pzL').onclick=e=>{const b=e.target.closest('.pzo');if(!b)return;PZST.set=b.dataset.k;pzSave();PZ.sets=false;pzNext()};
$p('pzSet').onclick=()=>{if(PZ.list){pzQuit();return}PZ.sets=!PZ.sets;pzBtns();if(!PZ.sets){if(PZ.cur)pzPrompt();}};
$p('pzHint').onclick=pzHintBtn;$p('pzRetry').onclick=pzRetry;$p('pzSol').onclick=pzShow;
$p('pzFlip').onclick=()=>{PZ.flip=!PZ.flip;draw()};$p('pzX').onclick=pzQuit;
$p('pzOpen').onclick=()=>pzOpen(pzW());$p('pzYouGo').onclick=()=>pzOpen('you');$p('pzMineGo').onclick=()=>pzOpen('mine');

/* ───────── the board ───────── */
function pzBoard(){
 const A=PZ.anim,t=now();/* the puzzle's own move animation: lands with the board's effects, then ends so the board stops redrawing */
 if(A&&!A.landed&&t>=A.t0+A.md){A.landed=true;if(animOn&&typeof landFx==='function')landFx(A)}
 if(A&&t>=A.t0+A.dur)PZ.anim=null;
 if(!PZ.on)return null;
 if(!PZ.cur||!PZ.P.length)return{s:parseFEN(START).s,last:null,sel:null,moves:[],mate:false,anim:null,mode:'flat',blank:true};
 const k=PZ.k,P=PZ.P[k],m=k>0?PZ.M[k-1]:null,md=PZ.cur.m;
 return{s:P,last:m?[m.fx,m.fy,m.tx,m.ty]:null,sel:PZ.sel,moves:pzMoves(),mate:pzWith(md,()=>!legal(P).length&&check(P,P.t==='w')),anim:PZ.anim&&PZ.anim.pzk===k?PZ.anim:null,mode:md};
}
function drawPz(){
 if(!PZ.on||!PZ.cur)return;
 const ring=(sq,col)=>{const t=dc(sq[0],sq[1]);ctx.save();ctx.strokeStyle=col;ctx.lineWidth=C*.09;ctx.globalAlpha=.9;
  ctx.beginPath();ctx.arc(P+(t[0]+.5)*C,P+(t[1]+.5)*C,C*.44,0,7);ctx.stroke();ctx.restore()};
 if(PZ.mark)ring(PZ.mark,TH.pal.b||'#2e9e5b');
 if(PZ.arrow)arrowAt(PZ.arrow,TH.pal.b||'#2e9e5b');
 if(PZ.bad){const t=dc(PZ.bad[0],PZ.bad[1]),cx=P+(t[0]+1)*C-C*.2,cy=P+t[1]*C+C*.2;
  ctx.save();ctx.fillStyle='#d9392b';ctx.strokeStyle='rgba(255,255,255,.9)';ctx.lineWidth=2;ctx.beginPath();ctx.arc(cx,cy,C*.19,0,7);ctx.fill();ctx.stroke();
  ctx.fillStyle='#fff';ctx.font='700 '+Math.round(C*.22)+'px '+(TH.fu||'sans-serif');ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('✕',cx,cy+1);ctx.restore()}
 else if(PZ.done&&!PZ.solving&&PZ.k>0&&!PZ.failed){const m=PZ.M[PZ.k-1],t=dc(m.tx,m.ty),cx=P+(t[0]+1)*C-C*.2,cy=P+t[1]*C+C*.2;
  ctx.save();ctx.fillStyle='#2e9e5b';ctx.strokeStyle='rgba(255,255,255,.9)';ctx.lineWidth=2;ctx.beginPath();ctx.arc(cx,cy,C*.19,0,7);ctx.fill();ctx.stroke();
  ctx.fillStyle='#fff';ctx.font='700 '+Math.round(C*.22)+'px '+(TH.fu||'sans-serif');ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('✓',cx,cy+1);ctx.restore()}
}
const pzFlipped=()=>(PZ.side==='b')!==PZ.flip;

/* ───────── My mistakes: collected when a review is shown ─────────
   Kept: moves graded Mistake or Blunder, played by you (your side in a game against the computer or another device;
   both sides in a game for two players on one phone), when the engine named a better move. */
function pzHarvest(){
 if(typeof RV==='undefined'||!RV.on||!RV.data)return;
 const d=RV.data;let sides='wb';
 const rec=typeof histRead==='function'&&curArchId?histRead().find(x=>x.id===curArchId):null;
 /* a game from My games: only your own mistakes, when the app knows which side was yours */
 const own=typeof curDb!=='undefined'&&curDb&&typeof GDB!=='undefined'?GDB.get(curDb):null;
 /* another player's game adds nothing; a PGN of yours before the app knows any of your names adds both sides */
 if(own)sides=own.you||(own.src==='app'||own.src==='pgn'&&!Players.known()?'wb':'');else if(rec)sides=rec.you||'wb';else if(vsAI||net)sides=hw?'w':'b';
 const a=pzMine(),have=new Set(a.map(x=>x.id)),now=Date.now();let add=0;
 for(let j=0;j<RV.MV.length;j++){
  const c=d.cls[j],P=RV.POS[j],b=d.best[j];
  if(c==null||c<4||!b||!sides.includes(P.t))continue;
  const bm=legal(P).find(m=>m.fx===b.fx&&m.fy===b.fy&&m.tx===b.tx&&m.ty===b.ty);if(!bm)continue;
  const f=pzFen(P),bu=pzUci(P,{...bm,pr:b.pr}),id=pzHash(mode+f+bu);
  if(have.has(id))continue;have.add(id);
  a.push({id,m:mode,f,b:bu,ps:sans[j],g:c,d:now,due:now+20*36e5,iv:0,n:0,t:0});add++;
 }
 if(add){pzMineW(a);pzSync()}
}
/* opening a lesson or drill (learn.js) or the opening explorer (explore.js) closes the puzzles first, as opening the puzzles closes a lesson */
if(typeof lnOpen==='function'){const lo=lnOpen;lnOpen=function(){if(PZ.on)pzClose();return lo.apply(this,arguments)}}
if(typeof openExplorer==='function'){const xo=openExplorer;openExplorer=function(){if(PZ.on)pzClose();return xo.apply(this,arguments)};const b=document.getElementById('xpOpen');if(b)b.onclick=openExplorer}
pzSync();
