/* The human-style bots (Classical only): the roster on the Play tab, their moves, their thinking time and, when asked,
   what they take from your own games. The choosing itself is bot-brain.js; the strengths are in bots-data.js.
   Loaded after app.js and games.js. */
const Bots=(()=>{
 const B=BotBrain,$=id=>document.getElementById(id);
 /* a character for each style (bot-roster.js), at whatever strength is chosen */
 const nameOf=style=>BotFaces.who(style).name;
 const KIND={all:'All-round play',tac:'Tactical play',pos:'Positional play',sol:'Solid play and endgames',att:'Attacking play',
  def:'Defensive play',gam:'Gambit play',tat:'Tactical attacker',ctr:'Counter-attacker',gen:'Gambits, then endgames',
  pat:'Positional attacker',stc:'Solid tactician'};
 const ABOUT={all:'Plays the way most people of this level do.',tac:'Looks for checks, threats and sacrifices.',
  pos:'Builds the position: pawns, centre, active pieces.',sol:'Castles, trades and plays endgames well.',
  att:'Goes after your king with pawns and pieces.',def:'Keeps the king safe and guards every piece.',
  gam:'Gives up pawns for quick, active pieces.',tat:'Attacks your king and looks for every tactic.',
  ctr:'Holds firm, then strikes when you overreach.',gen:'Opens with a gambit, then trades into an endgame.',
  pat:'Builds up the position, then goes for your king.',stc:'Keeps its king safe and takes every tactic.'};
 /* the same in PGNs, saved games and both languages: a name and a level */
 const title=o=>{const p=B.parse(o);return p?nameOf(p.style)+' '+p.level:''};

 /* ───── settings and record ───── */
 const read=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}};
 const keep=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
 const opt=Object.assign({think:true,adapt:false},read('cos_botopt',{}));
 const log=()=>{const a=read('cos_botlog',[]);return Array.isArray(a)?a:[]};
 /* your results against one character at one strength */
 function record(style,level){
  const t={w:0,d:0,l:0};for(const x of log()){const p=B.parse(x.b);if(p&&p.style===style&&p.level===level)t[x.r]++}return t;
 }
 /* a finished game against a bot (games.js, when it is saved) */
 function ended(res){
  if(!bot||!vsAI||net||mode!=='flat'||sans.length<2||!/^(1-0|0-1|1\/2-1\/2)$/.test(res))return;
  const r=res==='1/2-1/2'?'d':(res==='1-0')===hw?'w':'l',a=log(),game=curArchId;
  if(a.some(x=>x.g===game))return;
  a.push({b:bot,r,g:game});keep('cos_botlog',a.slice(-500));nextUI(r);ui();
 }

 /* ───── your games ───── */
 /* your finished standard games in My games, each with your side */
 /* kept until the games or your names change: the roster is redrawn often, and there may be thousands */
 let mine=null,mineKey='',watching=false;
 function myGames(){
  if(typeof GDB==='undefined'||typeof Players==='undefined')return[];
  if(!watching){watching=true;GDB.onChange(()=>{mine=null})}
  const all=GDB.all();let analysed=0;for(const g of all)if(g.st)analysed++;
  const key=all.length+'/'+analysed+'/'+(localStorage.getItem('cos_me')||'')+(localStorage.getItem('cos_players')||'');
  if(!mine||key!==mineKey){
   mineKey=key;cache=null;
   const me=Players.list(all).find(p=>p.me);
   mine=me?me.games.filter(g=>g.you&&g.res!=='*'&&!g.fen0&&g.uci):[];
  }
  return mine;
 }
 let cache=null;
 function study(){
  const G=myGames();/* drops the cache when they have changed */
  if(!cache)cache={n:G.length,profile:BotStudy.profile(G),tree:BotStudy.tree(G)};
  return cache;
 }
 function suggested(){return BotStudy.level(myGames(),log(),B)}

 /* ───── a move ───── */
 const PROMO=['q','r','b','n'];
 /* the legal moves with each promotion as its own move, as Maia counts them */
 function expand(list,state){
  const out=[];
  for(const m of list){const p=state.b[m.fy*8+m.fx];
   if((p==='P'&&m.ty===0)||(p==='p'&&m.ty===7))for(const pr of PROMO)out.push({...m,pr});else out.push(m)}
  return out;
 }
 async function maiaProbs(level,hist,legalList,list){
  const P=new Map(await Maia.human(level,hist,legalList));
  return list.map(m=>P.get(m.fx+','+m.fy+','+m.tx+','+m.ty+','+(m.pr||''))||0);
 }
 /* the engine's opinion of a few moves: {index: win chance given up against the best of them} */
 async function evaluate(state,ply,list,cands){
  const names=cands.map(i=>B.uci(list[i])),r=await SF.search(SF.toFen(state,ply),{depth:B.DEPTH,multipv:cands.length,searchmoves:names});
  const win={};for(const l of r.lines||[])win[l.u]=SF.winPct(l);
  const got=names.map(u=>win[u]).filter(v=>v!=null);if(!got.length)return null;
  const best=Math.max(...got),loss={};cands.forEach((i,j)=>{const w=win[names[j]];if(w!=null)loss[i]=best-w});
  return loss;
 }
 const wait=ms=>new Promise(res=>setTimeout(res,ms));
 /* asks the bot for its move in the position: {m, P} */
 async function pickMove(id,state,legalList,history,ply,line,extra){
  const p=B.parse(id),list=expand(legalList,state);
  if(list.length===1)return{m:list[0],P:[1]};
  const probs=await maiaProbs(p.level,history,legalList,list),feats=B.features(state,list);
  const o={moves:list,probs,feats,style:p.style,s:BOT_FIT[p.style][B.LEVELS.indexOf(p.level)],line,endgame:B.isEndgame(state),
   tilt:extra&&extra.tilt,book:extra&&extra.book};
  const r=await B.choose(o,c=>evaluate(state,ply,list,c)),P=B.prior(o).P;
  const top=P.map((x,i)=>i).sort((a,b)=>P[b]-P[a]).slice(0,3),u=B.uci(list[r.i]);
  return{m:list[r.i],P,
   known:!!line&&(B.preferred(p.style,line).has(u)||typeof OPEN_DATA!=='undefined'&&BotStudy.theory(OPEN_DATA.t,line,u)),
   sharp:top.some(i=>feats[i].capture||feats[i].check||feats[i].sacrifice)};
 }
 let turn=0;
 function move(){
  const my=++turn,free=()=>{if(my===turn)busy=false};
  const s0=s,id=bot,p=B.parse(id),st=$('st'),t0=Date.now();
  if(!p)return engMove();
  busy=true;stSet(st,title(id)+' is thinking\u2026');
  const history=[...snaps.map(z=>z.s),s].slice(-8),ply=sans.length+startPly;
  const line=startFen?null:mlog.map(B.uci);
  const extra=opt.adapt?adaptAt(line):null,list=moves.slice(),last_=mlog[mlog.length-1];
  const stale=()=>s!==s0||over||!aiT()||bot!==id;
  pickMove(id,s0,list,history,ply,line,extra).then(async r=>{
   if(stale()){free();return}
   let ms=450;
   if(opt.think)ms=BotStudy.thinkMs({level:p.level,ply,left:TCS[tc][0]?clk[hw?1:0]:null,inc:TCS[tc][0]?TCS[tc][1]*1000:0,
    moves:list.length,P:r.P,known:r.known,sharp:r.sharp,recapture:!!(last_&&caps.length&&r.m.tx===last_.tx&&r.m.ty===last_.ty&&s0.b[last_.ty*8+last_.tx])});
   await wait(Math.max(0,ms-(Date.now()-t0)));
   if(stale()){free();return}
   const m=list.find(x=>x.fx===r.m.fx&&x.fy===r.m.fy&&x.tx===r.m.tx&&x.ty===r.m.ty);
   busy=false;doMove(r.m.pr?{...m,pr:r.m.pr}:m);
  }).catch(e=>{
   console.warn('bot: '+(e&&e.message||e));free();if(my!==turn||s!==s0||bot!==id)return;
   stSet(st,'The bot could not load \u2014 using the built-in engine');setTimeout(()=>{if(s===s0&&!over)engMove()},600);
  });
 }
 /* what your games add at this point of the game */
 function adaptAt(line){
  const S=study();if(S.n<BotStudy.MIN)return null;
  return{tilt:S.profile.tilt,book:line?BotStudy.bookAt(S.tree,line,hw?'w':'b'):null};
 }

 /* ───── the roster on the Play tab: the chosen character and its strength on top, under it the twelve characters ───── */
 let box=null;
 /* one box holding every character's text, only the chosen one visible: it is as tall as the longest of them, in any
    language and at any width, so nothing under it moves when the bot changes */
 const pile=(tag,id,inside)=>'<'+tag+' id="'+id+'" class="bpile">'+B.STYLES.map(k=>'<i data-k="'+k+'">'+(inside||'')+'</i>').join('')+'</'+tag+'>';
 function choose(el,on,write){for(const i of el.querySelectorAll('i')){const me=i.dataset.k===on;i.classList.toggle('on',me);write(i,i.dataset.k,me)}}
 function build(){
  if(box)return box;
  box=$('botbox');if(!box)return null;
  box.innerHTML='<div class="btc"><i class="btf" id="botF"></i><div><b id="botN"></b>'+pile('span','botK')+pile('div','botD','<small></small><small class="rec"></small>')+'</div></div>'+
   '<div class="btr"><label class="lb" for="botR">'+tr('Strength')+'</label><output id="botV" for="botR"></output></div>'+
   '<div class="bts"><button id="botM" aria-label="'+tr('100 points weaker')+'">\u2212</button><div class="btk"><input id="botR" type="range" min="600" max="2600" step="100"><div class="btn5" aria-hidden="true"><span>600</span><span>1100</span><span>1600</span><span>2100</span><span>2600</span></div></div><button id="botP" aria-label="'+tr('100 points stronger')+'">+</button></div>'+
   '<div class="cap" id="botSug"></div>'+
   '<div class="btl" role="radiogroup" aria-label="'+tr('Choose a bot')+'">'+B.STYLES.map(k=>'<button role="radio" data-s="'+k+'"></button>').join('')+'</div>'+
   '<div class="list bto"><button id="botThink"></button><button id="botAdapt"></button></div><div class="cap" id="botNote"></div>'+
   '<details class="dd more"><summary>'+tr('How strong are these levels?')+'</summary><div class="sb"><div class="cap">'+tr('Estimates on the Lichess rapid scale. Each bot was set to give up as much winning chance per move as Lichess players of that level. They have not been measured over games against people.')+'</div></div></details>';
  const cur=()=>B.parse(sO)||B.parse(LAST.x);
  const set=(level,style)=>{sO=B.id(style,Math.max(600,Math.min(2600,level)));stg()};
  $('botR').oninput=e=>set(+e.target.value,cur().style);
  $('botM').onclick=()=>set(cur().level-100,cur().style);
  $('botP').onclick=()=>set(cur().level+100,cur().style);
  for(const b of box.querySelectorAll('[data-s]'))b.onclick=()=>set(cur().level,b.dataset.s);
  $('botThink').onclick=()=>{opt.think=!opt.think;keep('cos_botopt',opt);ui()};
  $('botAdapt').onclick=()=>{opt.adapt=!opt.adapt;keep('cos_botopt',opt);ui();if(opt.adapt&&typeof GDB!=='undefined')GDB.ready().then(ui)};
  /* the suggested strength may come from your games: show it as soon as they are read, not at your first change */
  if(typeof GDB!=='undefined')GDB.ready().then(ui).catch(()=>{});
  return box;
 }
 /* a portrait is drawn again only when the face changes */
 function draw(el,style){if(el.dataset.f===style)return;el.dataset.f=style;el.innerHTML=BotFaces.face(style)}
 /* called by stg() (app.js) with the chosen opponent */
 function ui(){
  const el=build();if(!el)return;
  const p=B.parse(typeof sO!=='undefined'?sO:'');el.hidden=!p||sM!=='flat';if(el.hidden)return;
  for(const b of el.querySelectorAll('[data-s]')){
   const k=b.dataset.s,on=k===p.style,label=nameOf(k)+' \u00B7 '+tr(KIND[k]);
   b.classList.toggle('on',on);b.setAttribute('aria-checked',on);b.title=label;b.setAttribute('aria-label',label);
   draw(b,k);
  }
  draw($('botF'),p.style);
  $('botN').textContent=nameOf(p.style);choose($('botK'),p.style,(i,k)=>{i.textContent=tr(KIND[k])});
  /* your record is always there, so that a strength you have not played yet takes the same room */
  const r=record(p.style,p.level),rec=r.w+r.d+r.l?tr('At {n}: {w} won, {d} drawn, {l} lost',{n:p.level,w:r.w,d:r.d,l:r.l}):tr('At {n}: no games yet',{n:p.level});
  choose($('botD'),p.style,(i,k,me)=>{i.firstChild.textContent=tr(ABOUT[k]);i.lastChild.textContent=me?rec:''});
  $('botR').value=p.level;$('botV').textContent=p.level;$('botR').setAttribute('aria-valuetext',title(sO));
  $('botM').disabled=p.level<=600;$('botP').disabled=p.level>=2600;
  swr($('botThink'),tr('Takes time to think'),tr(opt.think?'On':'Off'),opt.think);
  swr($('botAdapt'),tr('Adapts to your games'),tr(opt.adapt?'On':'Off'),opt.adapt);
  let note='';
  if(opt.adapt){const S=study();
   note=S.n<BotStudy.MIN?tr('Needs at least {n} of your finished games in My games. You have {m}.',{n:BotStudy.MIN,m:S.n})
    :[tr('Uses your {n} games: it steers towards openings where you have scored badly.',{n:S.n})].concat(S.profile.says.map(x=>tr(x))).join(' ')}
  $('botNote').textContent=note;
  const sg=suggested();
  $('botSug').textContent=sg?tr(sg.why,{n:sg.level}):'';/* also at that very strength: a line that comes and goes moves the faces */
 }
 /* after a game: the next bot to try */
 function nextUI(r){
  const b=$('botNext');if(!b)return;
  const p=B.parse(bot),to=p&&(r==='w'?p.level+100:r==='l'?p.level-100:0);
  b.hidden=!to||to<600||to>2600;if(b.hidden)return;
  b.textContent=tr('Play {name} at {n}',{name:nameOf(p.style),n:to});
  b.onclick=()=>{sO=B.id(p.style,to);setOpp(sO);stg();newGame()};
 }
 function reset(){const b=$('botNext');if(b)b.hidden=true}

 /* ───── Learn: what your games suggest ───── */
 /* each trap lesson's full line, as coordinate moves */
 let traps=null;
 function trapLines(){
  if(traps)return traps;traps={};
  for(const l of LEARN.lessons){
   if(l.group!=='traps')continue;
   const line=l.steps.map(x=>x.line||'').sort((a,b)=>b.length-a.length)[0];if(!line)continue;
   const m0=mode;mode='flat';
   try{let st=parseFEN(START).s;const out=[];for(const t of line.split(' ')){const r=moveFromToken(st,legal(st),t);if(!r.m)break;out.push(B.uci(r.m));st=apply(st,r.m)}traps[l.id]=out.join(' ')}
   finally{mode=m0}
  }
  return traps;
 }
 function learnBlock(){
  const el=$('lnYou');if(!el||typeof LEARN==='undefined')return;
  el.hidden=true;if(sM!=='flat')return;
  const S=study();if(S.n<BotStudy.MIN)return;
  const won={};for(const id in LP.l)if(LP.l[id].done)won[id]=1;for(const id in LP.d)if(LP.d[id].won)won[id]=1;
  const L=BotStudy.lessons(myGames(),S.profile,trapLines(),won),list=el.querySelector('.list');list.textContent='';
  for(const x of L){
   const li=LEARN.lessons.findIndex(l=>l.id===x.id),di=LEARN.drills.findIndex(d=>d.id===x.id);
   const name=x.kind==='lesson'&&li>=0?tr(LEARN.lessons[li].title):x.kind==='drill'&&di>=0?tr(LEARN.drills[di].title):x.kind==='opening'?I18N.opening(x.id):'';
   if(!name)continue;
   const b=document.createElement('button');b.className='sugg';
   const n=document.createElement('span'),w=document.createElement('small');n.textContent=name;w.textContent=tr(x.why,x.vars);n.appendChild(w);b.appendChild(n);
   b.onclick=()=>x.kind==='opening'?openOpeningPages(x.id):lnOpen(x.kind,x.kind==='lesson'?li:di);
   list.appendChild(b);
  }
  el.hidden=!list.children.length;
 }
 function learnShown(){if(typeof GDB!=='undefined')GDB.ready().then(learnBlock)}

 const face=o=>{const p=B.parse(o);return p?BotFaces.face(p.style):''};

 return{title,face,move,ui,ended,reset,pickMove,expand,opt,nameOf,kind:k=>tr(KIND[k]),study,myGames,record,log,learnShown};
})();
