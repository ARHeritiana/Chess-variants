/* My games: the screen for every classical game on the phone. Games (the list, newest first), Players (players.js: the
   players whose games were imported, each with their games, stats and opponents), Stats (yours, gamestats.js) and Import
   (chess.com, Lichess, PGN files, your names and the analysis settings). Games are analysed only when asked (analyser.js),
   and each request has a Stop button at the top. Opening a game puts it on the board in Game review with its analysis.
   Lists of thousands of games stay quick: only a stretch of them is in the page at a time, which follows the scrolling; a
   month can be jumped to, and a handle at the side drags through the whole list. Long pages fold into sections.
   Loaded after gamedb.js, players.js, online.js, analyser.js, gamestats.js, playstyle.js and playview.js. */
const MG=(()=>{
 const R=document.documentElement,el=document.createElement('div');
 el.id='mg';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-labelledby','mgT');el.hidden=true;
 el.innerHTML='<div class="mgh"><h2 id="mgT">My games</h2><button id="mgX" aria-label="Close my games">Close</button></div>'+
  '<div class="sg" id="mgTabs" role="tablist"><button data-t="list">Games</button><button data-t="players">Players</button><button data-t="stats">My stats</button><button data-t="imp">Import</button></div>'+
  '<div id="mgJ"></div><div id="mgB"></div>'+
  '<div id="mgSc" hidden><div class="mgth" aria-hidden="true"></div><div class="mgbub" hidden></div></div>';
 document.body.appendChild(el);I18N.watch(el);
 const $=s=>el.querySelector(s),body=$('#mgB');
 const esc=t=>String(t==null?'':t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 let tab='list',ret=false,msg='',last='';
 /* names are typed as they are: the keyboard is asked not to change them */
 const NOFIX=' autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"';
 /* the stretch of the list of games that is in the page */
 const PAGE=60,MOST=600;
 let win={start:0,count:PAGE};
 const rewind=()=>{win={start:0,count:PAGE}};
 /* folding sections that were opened or closed, by key; trail: the places to go back to; oq: the search among opponents */
 const opened=new Map(),olim=new Map();
 let trail=[],oq='',keptY=0;
 /* cur: a name of the player whose page is open; sub: their games, stats or opponents; pq: the search among players;
    from: the player whose opponent this page is; pick: the games ticked for analysis, null when not choosing */
 let cur='',sub='games',pq='',pshown=60,oshown=30,jq='',from='',pick=null;
 const blank=()=>({q:'',color:'',speed:'',src:'',days:'',from:'',to:'',res:'',order:'new',opening:'',cmp:'',cfrom:'',cto:''});
 /* the stats: how somebody plays, or the figures */
 let look='play';
 let F=blank(),mainF=null;
 const SRC={app:'This app',chesscom:'chess.com',lichess:'Lichess',pgn:'PGN file'},SPEED={bullet:'Bullet',blitz:'Blitz',rapid:'Rapid',classical:'Classical',daily:'Daily',other:'No clock'};
 const HOW={mate:'Checkmate',resign:'Resignation',time:'Time',abandoned:'Abandoned',stalemate:'Stalemate',repetition:'Repetition',agreed:'Agreement',material:'Insufficient material',fifty:'Fifty-move rule',other:'Other'};
 let dayF=null;/* one formatter for every row: making one each time is slow on a long list */
 const when=d=>d?(dayF||(dayF=new Intl.DateTimeFormat(I18N.locale,{day:'numeric',month:'short',year:'numeric'}))).format(new Date(d)):'';
 const pct=v=>v==null?'\u2013':Math.round(v)+(I18N.fr?'\u00a0%':'%');

 /* ───── the list ───── */
 const who=g=>g.you?tr('vs')+' '+((g.you==='w'?g.b:g.w)||'?')+((g.you==='w'?g.be:g.we)?' ('+(g.you==='w'?g.be:g.we)+')':''):(g.w||'?')+' \u2013 '+(g.b||'?');
 function badge(g){
  if(g.res==='*')return'<b class="mgr">\u2026</b>';
  if(!g.you)return'<b class="mgr">'+(g.res==='1/2-1/2'?'\u00bd':g.res)+'</b>';
  const r=GameStats.resultOf(g);return'<b class="mgr '+r+'">'+{w:'Won',d:'Draw',l:'Lost'}[r]+'</b>';
 }
 /* a game that can still be asked for. One with an older summary is not: it is re-read from its stored analysis after an
    update (analyser.js), and is offered again only if that analysis is gone. */
 const askable=g=>AN.wants(g)&&!g.st&&!g.lev&&!AN.queued(g.id);
 /* what games are being picked for ('an': analysis only, 'sel': any game, to analyse or to delete), and the players ticked for removal (names, or null) */
 let pickWhy='an',prm=null;
 const pickable=g=>pickWhy!=='an'||askable(g);
 /* One game in a list. With a side to see it from (yours, or the player's whose page it is), that side's accuracy is at
    the far right and the opponent's beside their name; a game with no side shows White's and Black's at the right. */
 function row(g,at){
  const i=g.you==='b'?1:0,vs=g.st&&g.you&&g.st.acc[1-i]!=null?' <i title="'+esc(tr('Opponent’s accuracy'))+'">'+pct(g.st.acc[1-i])+'</i>':'',a=g.st?g.you?pct(g.st.acc[i]):pct(g.st.acc[0])+' / '+pct(g.st.acc[1]):(g.fail||0)>1?tr('no analysis'):AN.queued(g.id)?tr('waiting'):tr('not analysed');
  const choose=pick!==null,on=choose&&pick.has(g.id);
  return'<div class="mgrow" data-id="'+g.id+'" data-i="'+at+'"><button class="mgo'+(on?' on':'')+'"'+(choose?' aria-pressed="'+on+'"'+(pickable(g)?'':' disabled'):'')+'>'+(choose?'<span class="mgtick" aria-hidden="true">'+(on?'\u2713':'')+'</span>':'')+badge(g)+'<span class="mgm"><b class="mgvs"><span>'+esc(who(g))+'</span>'+vs+'</b><small>'+esc([tr(SPEED[g.speed]||''),when(g.date),tr(SRC[g.src])].filter(Boolean).join(' \u00b7 '))+'</small>'+
   (g.op?'<small>'+esc(I18N.opening(g.op))+'</small>':'')+'</span><span class="mga"><b>'+a+'</b>'+(g.st?'<small>accuracy</small>':'')+'</span></button>'+(choose?'':'<button class="mgd" aria-label="Delete this game">\u2715</button>')+'</div>';
 }
 /* the players, worked out once for each redraw or tap (fresh() forgets them) */
 let memo=null;
 const players=()=>memo||(memo=Players.list(GDB.all())),fresh=()=>{memo=null;seenOn={}};
 const player=()=>tab==='players'&&cur?Players.find(players(),cur):null;
 const games=()=>{const p=player();return p?p.games:GDB.all()};
 /* months, as numbers (year x 12 + month) and as words worked out once each */
 const monthNo=g=>{if(!g.date)return 0;const d=new Date(g.date);return d.getFullYear()*12+d.getMonth()},names=new Map();
 function monthName(no){
  if(!no)return tr('No date');
  let t=names.get(no);if(!t)names.set(no,t=new Date(Math.floor(no/12),no%12,15).toLocaleDateString(I18N.locale,{month:'long',year:'numeric'}));
  return t;
 }
 function matching(){
  const q=F.q.trim(),fits=q&&Players.finder(q);
  /* newest first, unless asked the other way; games with no date come last either way */
  const way=F.order==='old'?-1:1;
  return GameStats.filter(games(),F).filter(g=>!q||fits(g.w)||fits(g.b)||fits(g.w+' '+g.b+' '+g.op+' '+g.eco)).sort((a,b)=>!a.date-!b.date||way*(b.date-a.date||b.id-a.id));
 }
 /* The filters are chosen in the app's own sheet, not the system's list: each is a button that says what is chosen.
    choices: what each one offers, as last drawn. */
 const choices={};
 function chooser(id,value,opts,label){
  choices[id]={label,opts};
  const c=opts.find(o=>String(o[0])===String(value))||opts[0];
  return'<button class="mgpf" data-f="'+id+'" aria-haspopup="dialog"><span>'+esc(tr(c[1]))+'</span></button>';
 }
 const PERIODS=[['','All time'],['w1','1 week'],['m1','1 month'],['m3','3 months'],['y1','1 year'],['range','Between two dates…']];
 const periodName=(days,from,to)=>days==='range'?DateRange.words(from,to):tr((PERIODS.find(p=>p[0]===days)||PERIODS[0])[1]);
 function periodButton(){
  choices.days={label:'Period',opts:PERIODS};
  return'<button class="mgpf'+(F.days==='range'?' wide':'')+'" data-f="days" aria-haspopup="dialog"><span>'+esc(periodName(F.days,F.from,F.to))+'</span></button>';
 }
 /* "the period just before" needs a period with a start */
 const comparisons=()=>[['','No comparison'],...(DateRange.before(F)?[['before','The period just before']]:[]),['range','Two other dates\u2026']];
 function compareButton(){
  if(F.cmp==='before'&&!DateRange.before(F))F.cmp='';
  choices.cmp={label:'Compare with',opts:comparisons()};
  const text=F.cmp==='range'?tr('Compared with {p}',{p:DateRange.words(F.cfrom,F.cto)}):F.cmp==='before'?tr('Compared with the period just before'):tr('Compare with another period');
  return'<button class="mgpf wide" data-f="cmp" aria-haspopup="dialog"><span>'+esc(text)+'</span></button>';
 }
 function setFilter(k,v){F[k]=v;rewind();render()}
 const redrawn=k=>{const b=body.querySelector('.mgpf[data-f="'+k+'"]');if(b)b.focus({preventScroll:true})};
 function choose(k,button){
  const C=choices[k];if(!C)return;
  Hold.open({title:tr(C.label),items:C.opts.map(([v,t])=>({label:tr(t),icon:'',on:String(F[k])===String(v),
   run:()=>{if((k==='days'||k==='cmp')&&v==='range')return twoDates(k,button);setFilter(k,v);redrawn(k)}}))},button);
 }
 /* k: 'days' for the period itself, 'cmp' for the one set beside it */
 function twoDates(k,button){
  const days=new Set(games().filter(g=>g.date).map(g=>DateRange.key(new Date(g.date)))),[a,b]=k==='days'?['from','to']:['cfrom','cto'];
  DateRange.open({title:tr(k==='days'?'Between two dates':'Compare with'),from:F[k]==='range'?F[a]:'',to:F[k]==='range'?F[b]:'',days,
   apply:(from,to)=>{F[a]=from;F[b]=to;setFilter(k,from||to?'range':'');redrawn(k)}},button);
 }
 /* list: the filters of a list of games, which can also be sorted and filtered by result */
 const filters=list=>'<div class="mgf">'+chooser('color',F.color,[['','Both colours'],['w','As White'],['b','As Black']],'Colour')+
  chooser('speed',F.speed,[['','All speeds'],...Object.entries(SPEED)],'Speed')+chooser('src',F.src,[['','All sources'],...Object.entries(SRC)],'Source')+
  periodButton()+
  (list?chooser('res',F.res,[['','All results'],['w',I18N.fr?'Gagnées':'Won'],['d',I18N.fr?'Nulles':'Drawn'],['l',I18N.fr?'Perdues':'Lost']],'Result')+chooser('order',F.order,[['new','Newest first'],['old','Oldest first']],'Order'):compareButton())+'</div>';
 /* a section that opens on a tap; how it was left is kept while the app runs. n: what to say beside the title */
 const isOpen=(k,def)=>opened.has(k)?opened.get(k):!!def;
 const fold=(k,title,inner,n,def)=>'<details class="mgc mgfold" data-k="'+esc(k)+'"'+(isOpen(k,def)?' open':'')+'><summary><span>'+title+'</span>'+(n?'<small>'+n+'</small>':'')+'</summary><div class="mgfb">'+inner+'</div></details>';
 /* the filters, folded away; the title says how many are in use */
 function filterFold(list){
  const on=[F.color,F.speed,F.src,F.days,list&&F.res,list&&F.order==='old',!list&&F.cmp].filter(Boolean).length;
  return fold('filters','Filters',filters(list),on?tr('{n} in use',{n:on}):'');
 }
 /* ───── analysis: asked for, watched and stopped ───── */
 const span=secs=>secs<90?tr('a minute'):secs<5400?Math.round(secs/60)+' min':Math.round(secs/3600)+' h';
 const jobName=j=>j.info.vs?tr('{x} against {y}',{x:j.info.name,y:j.info.vs}):j.info.me?tr('your games'):j.info.name;
 function jobText(j){
  const why={battery:'Paused: the battery is under 20%. Plug the phone in to go on.',charger:'Waiting for the charger.',playing:'Waiting while the computer is busy with your game.',engine:'Stockfish could not start.'}[j.why];
  return tr('{d} of {t} games analysed',{d:j.done,t:j.total})+(!j.active?tr(' · waiting its turn'):why?'. '+tr(why):(j.secs>90?tr(' · about {t} left',{t:span(j.secs)}):'')+tr('. It goes on while the app is open.'));
 }
 /* the requests, above every tab. Rows are only rebuilt when the requests change, so a tap on Stop is never lost */
 let jobSig='';
 function drawJobs(){
  const L=AN.list(),sig=L.map(j=>j.key).join('\n'),box=$('#mgJ');
  if(sig!==jobSig){
   jobSig=sig;
   box.innerHTML=L.map(j=>'<div class="mgc mgjob" data-k="'+esc(j.key)+'"><div class="mgjr"><span><b>'+esc(jobName(j))+'</b><small></small></span><button data-a="jstop" data-k="'+esc(j.key)+'" aria-label="'+esc(tr('Stop analysing {x}',{x:jobName(j)}))+'">Stop</button></div><div class="rvb"><i></i></div></div>').join('');
  }
  [...box.children].forEach((e,i)=>{e.querySelector('small').textContent=jobText(L[i]);e.querySelector('i').style.width=100*L[i].done/(L[i].total||1)+'%'});
 }
 const jobKey=p=>p.me?'me':Players.norm(p.name);
 const ask=(p,ids,vs)=>AN.request(vs?'vs:'+jobKey(p)+':'+Players.norm(vs):jobKey(p),vs?{name:p.name,vs}:{name:p.name,me:p.me},ids);
 /* what a player's page, My stats and the import tab offer: the question the first time, two buttons after that */
 function offerHTML(p){
  if(!p)return'';
  const todo=p.games.filter(askable);
  if(!todo.length){
   const done=AN.progress(p.games);
   return done.total&&!done.left?'<div class="mgs">'+I18N.tn(done.total,'All {n} game is analysed.','All {n} games are analysed.')+'</div>':'';
  }
  const t=span(AN.estimate(todo)),btn='<div class="row mgup"><button data-a="an_all">'+tr('Analyse all ({n})',{n:todo.length})+'</button><button data-a="an_pick">'+tr('Choose games')+'</button>';
  if(!p.listed||Players.offered(p)>=p.n)return'<div data-who="'+esc(p.name)+'">'+btn+'</div></div>';
  return'<div class="mgc mgask" data-who="'+esc(p.name)+'"><p><b>'+esc(p.me?tr('Analyse your games?'):tr('Analyse the games of {x}?',{x:p.name}))+'</b></p><p class="dim">'+
   I18N.tn(todo.length,'{n} game is not analysed yet, about {t} of work. You can stop it at any time.','{n} games are not analysed yet, about {t} of work. You can stop it at any time.',{t})+'</p>'+
   btn+'<button data-a="an_later">Not now</button></div></div>';
 }
 const me=()=>players().find(p=>p.me);
 /* the question after importing a file that does not say whose games it holds */
 function whoseHTML(){
  const names=Players.pending();if(!names.length)return'';
  const L=players(),C=names.map(n=>[n,Players.find(L,n)]).filter(([,p])=>p&&!p.listed);
  if(!C.length){Players.answer([]);return''}
  return'<div class="mgc mgwho"><p><b>Whose games did you import?</b></p><p class="dim">Tick the players to list. Everybody else stays an opponent.</p><div class="mgnames">'+
   C.map(([n,p])=>'<label class="mgme"><input type="checkbox" data-own="'+esc(n)+'"> <span>'+esc(n)+' <small class="dim">'+I18N.tn(p.n,'{n} game','{n} games')+'</small></span></label>').join('')+
   '</div><div class="row"><button data-a="own" disabled>Add the ticked players</button><button data-a="ownnone">None of them</button></div></div>';
 }
 function listHTML(){
  if(!GDB.all().length)return'<div class="mge"><p>No games yet.</p><p>Bring games in from chess.com, Lichess or a PGN file. Games you finish here are added by themselves.</p><button class="go" data-a="imp">Import games</button></div>';
  return'<input id="mgQ" type="search"'+NOFIX+' placeholder="Search a player or an opening" aria-label="Search" value="'+esc(F.q)+'">'+filterFold(true)+
   (F.opening?'<div class="mgs">Opening: <b>'+esc(F.opening)+'</b> <button class="lnk" data-a="noop">Show all</button></div>':'')+'<div id="mgL">'+rowsHTML()+'</div>';
 }
 /* the bar that stays in reach on a long list: both ends, and any month */
 function navHTML(L){
  const M=[];let at=null;
  L.forEach((g,i)=>{const no=monthNo(g);if(no!==at){at=no;M.push({no,i,n:0})}M[M.length-1].n++});
  const year=no=>no?String(Math.floor(no/12)):tr('No date');
  let opts='',y=null;
  for(const m of M){if(year(m.no)!==y){opts+=(y===null?'':'</optgroup>')+'<optgroup label="'+year(m.no)+'">';y=year(m.no)}opts+='<option value="'+m.i+'">'+esc(monthName(m.no))+' \u00b7 '+m.n+'</option>'}
  const old=F.order==='old';
  return'<div class="mgnav"><button data-a="top">'+(old?'\u2912 Oldest':'\u2912 Newest')+'</button><select id="mgJump" aria-label="Jump to a month"><option value="">Jump to a month\u2026</option>'+opts+(y===null?'':'</optgroup>')+'</select><button data-a="bottom">'+(old?'\u2913 Newest':'\u2913 Oldest')+'</button></div>';
 }
 /* the list the handle runs through, as last drawn: scrolling and dragging reuse it, without filtering and sorting again */
 let drawn=[];
 const STEP=40;
 /* The top of a selection, of games or of players: leave it, how many are ticked, and one button that ticks them all
    or, once they all are, unticks them. */
 const selHead=(cancel,n,act,all,can)=>'<div class="mgsel"><button class="mgx" data-a="'+cancel+'" aria-label="'+tr('Cancel')+'">'+(typeof ico==='function'?ico('x'):'\u2715')+'</button><b>'+tr('{n} selected',{n})+'</b><button class="lnk" data-a="'+act+'"'+(all||can?'':' disabled')+'>'+(all?tr('Deselect all'):can?tr('Select all ({n})',{n:can}):tr('Select all'))+'</button></div>';
 /* while choosing: what is ticked, and what to do with it */
 const pickBar=L=>{
  if(pick===null)return'';
  const can=L.filter(pickable),all=(pick.size>0||can.length>0)&&can.every(g=>pick.has(g.id)),shown=new Set(L.map(g=>g.id)),away=[...pick].filter(id=>!shown.has(id)).length;
  return'<div class="mgpick">'+selHead('pcancel',pick.size,'pall',all,can.length)+
   (away?'<div class="cap">'+I18N.tn(away,'{n} selected game is hidden by the search or filters.','{n} selected games are hidden by the search or filters.')+'</div>':'')+
   (()=>{const G=new Map(games().map(g=>[g.id,g])),todo=[...pick].filter(id=>G.has(id)&&askable(G.get(id))).length,
    go='<button data-a="pgo"'+(todo?'':' disabled')+'>'+tr('Analyse selected ({n})',{n:pickWhy==='an'?pick.size:todo})+'</button>';
    return pickWhy==='an'?go:go+'<button class="mgred" data-a="pdel"'+(pick.size?'':' disabled')+'>'+tr('Delete selected ({n})',{n:pick.size})+'</button>'})()+'</div>';
 };
 const narrowed=()=>!!(F.q.trim()||F.color||F.speed||F.src||F.days||F.res||F.opening);
 const countLine=(n,a)=>!n?tr('No game matches.'):I18N.tn(n,'{n} game','{n} games')+(a?' \u00b7 '+tr('showing from number {i}',{i:a+1}):'');
 const monthHead=g=>'<h3 class="mgmonth">'+monthName(monthNo(g))+'</h3>';
 /* games a up to b of the list, with a heading wherever the month changes; head: one over the first too */
 function slice(a,b,head){
  let h='';
  for(let i=a;i<b;i++){const g=drawn[i];if((head&&i===a)||!i||monthNo(g)!==monthNo(drawn[i-1]))h+=monthHead(g);h+=row(g,i)}
  return h;
 }
 const shownTo=()=>Math.min(drawn.length,win.start+win.count);/* the number after the last game in the page */
 function rowsHTML(){
  const L=drawn=matching(),n=L.length;
  if(win.start>=n)win.start=Math.max(0,n-PAGE);
  const a=win.start,stick=(n>PAGE?navHTML(L):'')+pickBar(L);/* stays at the top while the list is scrolled */
  return(stick?'<div class="mgstick">'+stick+'</div>':'')+'<div class="mgcl"><div class="cap" id="mgCount">'+countLine(n,a)+'</div>'+(pick===null&&n?'<button class="lnk" data-a="sel">Select games</button>':'')+(!n&&narrowed()?'<button class="lnk" data-a="clear">'+tr('Clear search and filters')+'</button>':'')+'</div>'+
   '<button class="go" data-a="earlier"'+(a?'':' hidden')+'>Show earlier games</button><div id="mgRows">'+slice(a,shownTo(),true)+'</div>'+
   '<button class="go" data-a="more"'+(shownTo()<n?'':' hidden')+'>Show more</button>';
 }

 /* ───── moving through a long list ───── */
 const box=()=>body.querySelector('#mgRows');
 const rowAt=i=>body.querySelector('#mgL [data-i="'+i+'"]');
 /* where the list starts below the top of the screen: under the bar that stays there */
 const edge=()=>{const v=el.getBoundingClientRect().top,h=el.querySelector('.mgh'),bar=body.querySelector('#mgL .mgstick');return v+(h?h.offsetHeight:0)+(bar?bar.offsetHeight:0)};
 /* the first game on screen, found by halving so that a long page is not measured row by row */
 function firstSeen(){
  const B=box();if(!B)return null;
  const R=B.querySelectorAll('.mgrow'),y=edge()+4;
  let lo=0,hi=R.length-1;
  while(lo<hi){const m=lo+hi>>1;if(R[m].getBoundingClientRect().bottom>y)hi=m;else lo=m+1}
  return R[lo]||null;
 }
 /* changes the page without what is being read moving */
 function steady(change){
  const r=firstSeen(),i=r&&r.dataset.i,y=r&&r.getBoundingClientRect().top;
  change();
  const s=r&&(r.isConnected?r:rowAt(i)),d=s?s.getBoundingClientRect().top-y:0;
  if(d)el.scrollTop+=d;
 }
 /* the line above the list and the two buttons at its ends */
 function ends(){
  body.querySelector('#mgCount').textContent=countLine(drawn.length,win.start);
  body.querySelector('#mgL [data-a="earlier"]').hidden=!win.start;
  body.querySelector('#mgL [data-a="more"]').hidden=shownTo()>=drawn.length;
 }
 function renderList(){const l=body.querySelector('#mgL');if(l){l.innerHTML=rowsHTML();syncHandle()}}
 /* The same games with new marks on them (ticked, waiting, analysed): only the rows that changed are replaced. */
 function redraw(){
  if(!body.querySelector('#mgL'))return;
  const L=matching(),B=box(),bar=body.querySelector('#mgL .mgpick');
  if(!B||(pick===null)!==!bar||L.length!==drawn.length||L.some((g,i)=>g.id!==drawn[i].id))return steady(renderList);
  drawn=L;
  if(bar)bar.outerHTML=pickBar(L);
  const t=document.createElement('template');
  for(const r of B.querySelectorAll('.mgrow')){const i=+r.dataset.i;t.innerHTML=row(L[i],i);const now=t.content.firstChild;if(!r.isEqualNode(now))r.replaceWith(now)}
  syncHandle();
 }
 /* More games below or above are added to what is there, nothing already drawn is made again. Only past a few
    hundred is the far end let go, so the page stays light. */
 function cut(B,k,top){
  while(k&&B.firstChild){const x=top?B.firstChild:B.lastChild;if(x.classList.contains('mgrow'))k--;x.remove()}
  if(!top){while(B.lastChild&&B.lastChild.classList.contains('mgmonth'))B.lastChild.remove()}
  else if(B.firstChild&&B.firstChild.classList.contains('mgrow'))B.firstChild.insertAdjacentHTML('beforebegin',monthHead(drawn[+B.firstChild.dataset.i]));
 }
 function later(){
  const B=box(),a=win.start,b=shownTo();if(!B||b>=drawn.length)return false;
  const b2=Math.min(drawn.length,b+STEP),a2=Math.max(a,b2-MOST);
  steady(()=>{
   B.insertAdjacentHTML('beforeend',slice(b,b2,false));
   if(a2>a)cut(B,a2-a,true);
   win={start:a2,count:b2-a2};ends();
  });
  return true;
 }
 function earlier(){
  const B=box(),a=win.start,b=shownTo();if(!B||!a)return false;
  const a2=Math.max(0,a-STEP),b2=Math.min(b,a2+MOST);
  steady(()=>{
   const was=B.querySelector('.mgrow');
   B.insertAdjacentHTML('afterbegin',slice(a2,a,true));
   /* the heading that stood over the old first game goes, if its month now starts higher up */
   const h=was&&was.previousElementSibling;
   if(h&&h.classList.contains('mgmonth')&&monthNo(drawn[a])===monthNo(drawn[a-1]))h.remove();
   if(b2<b)cut(B,b-b2,false);
   win={start:a2,count:b2-a2};ends();
  });
  return true;
 }
 /* puts game number i (from 0) at the top of the screen */
 function jump(i){
  const n=drawn.length,B=box();if(!n||!B)return;i=Math.max(0,Math.min(n-1,i));
  win={start:Math.max(0,Math.min(i,n-20)),count:PAGE};
  B.innerHTML=slice(win.start,shownTo(),true);ends();
  const r=rowAt(i);if(r){const h=r.previousElementSibling,top=h&&h.classList.contains('mgmonth')?h:r;el.scrollTop+=top.getBoundingClientRect().top-edge()}
  syncHandle();
 }
 /* the handle at the side: shows where you are, and drags through everything */
 const sc=$('#mgSc'),th=sc.firstChild,bub=sc.lastChild;
 let drag=null,fading=0,want=-1,frame=0;
 const place=f=>{th.style.top=Math.max(0,Math.min(1,f))*Math.max(0,sc.clientHeight-th.offsetHeight)+'px';bub.style.top=th.style.top};
 function syncHandle(){
  const on=!!body.querySelector('#mgL')&&drawn.length>PAGE;
  sc.hidden=!on;el.classList.toggle('hasSc',on);
  if(on&&drag===null){const r=firstSeen();place(r?+r.dataset.i/(drawn.length-1):0)}
 }
 /* the finger moves faster than the list can be drawn: it is drawn once a frame, where the finger now is */
 const follow=()=>{frame=0;if(want>=0)jump(want);want=-1};
 function dragTo(e){
  const b=sc.getBoundingClientRect(),h=th.offsetHeight,f=Math.max(0,Math.min(1,(e.clientY-b.top-h/2)/((b.height-h)||1))),i=Math.round(f*(drawn.length-1));
  place(f);bub.hidden=false;bub.textContent=monthName(monthNo(drawn[i]))+' \u00b7 '+(i+1)+' / '+drawn.length;
  if(i===drag)return;
  const first=drag<0;drag=i;
  if(first)return jump(i);
  want=i;if(!frame)frame=requestAnimationFrame(follow);
 }
 sc.addEventListener('pointerdown',e=>{e.preventDefault();clearTimeout(fading);if(sc.setPointerCapture)try{sc.setPointerCapture(e.pointerId)}catch(x){}drag=-1;dragTo(e)});
 sc.addEventListener('pointermove',e=>{if(drag!==null)dragTo(e)});
 const letGo=()=>{if(drag===null)return;follow();drag=null;fading=setTimeout(()=>{bub.hidden=true},900);syncHandle()};
 sc.addEventListener('pointerup',letGo);sc.addEventListener('pointercancel',letGo);
 let waiting=false;
 el.addEventListener('scroll',()=>{
  if(waiting)return;waiting=true;
  requestAnimationFrame(()=>{
   waiting=false;const l=body.querySelector('#mgL');if(!l||drag!==null)return;
   /* drawn well ahead of the finger, so a fast flick does not reach the end */
   const r=l.getBoundingClientRect(),v=el.getBoundingClientRect();
   if(!(r.bottom-v.bottom<1500&&later())&&v.top-r.top<600)earlier();
   syncHandle();
  });
 },{passive:true});

 /* ───── stats ───── */
 const record=t=>'<span class="mgwdl"><i class="w" style="width:'+(t.n?100*t.w/t.n:0)+'%"></i><i class="d" style="width:'+(t.n?100*t.d/t.n:0)+'%"></i><i class="l" style="width:'+(t.n?100*t.l/t.n:0)+'%"></i></span>';
 const line=(name,t,attr)=>'<'+(attr?'button '+attr:'div')+' class="mgt"><span class="mgn">'+esc(name)+'<small>'+I18N.tn(t.n,'{n} game','{n} games')+' \u00b7 '+tr('{w}W {d}D {l}L',{w:t.w,d:t.d,l:t.l})+(t.acc!=null?tr(' · accuracy ')+pct(t.acc):'')+'</small>'+record(t)+'</span><b>'+pct(t.score)+'</b></'+(attr?'button':'div')+'>';
 const card=(title,inner,note)=>'<div class="mgc"><h3>'+title+'</h3>'+inner+(note?'<p class="dim">'+note+'</p>':'')+'</div>';
 const more=(k,title,inner,note)=>fold('stats:'+k,title,inner+(note?'<p class="dim">'+note+'</p>':''));
 function spark(points){
  if(points.length<2)return'';
  const v=points.map(p=>p[1]),lo=Math.min(...v),hi=Math.max(...v),W=100,H=28,t0=points[0][0],dt=points[points.length-1][0]-t0||1;
  return'<svg class="mgsp" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none" aria-hidden="true"><polyline fill="none" stroke="currentColor" stroke-width="1.5" vector-effect="non-scaling-stroke" points="'+points.map(p=>((p[0]-t0)/dt*W).toFixed(1)+','+(H-2-(hi>lo?(p[1]-lo)/(hi-lo):.5)*(H-4)).toFixed(1)).join(' ')+'"/></svg>';
 }
 /* ───── what to study: the places in the app that work on what stands out ───── */
 function studyRows(L,s){
  const item=x=>{
   const i=x.indexOf(':'),kind=i<0?x:x.slice(0,i),id=i<0?'':x.slice(i+1);
   if(kind==='lesson'){const l=typeof LEARN!=='undefined'&&LEARN.lessons.find(l=>l.id===id);return l?[tr('Lesson: {title}',{title:tr(l.title)}),x]:null}
   if(kind==='drill')return[tr('Endgame drills'),x];
   if(kind==='puzzles')return[s(tr('Puzzles from your own mistakes'),tr('Puzzles')),x];
   return[tr('Opening page: {name}',{name:I18N.opening(id)}),x];
  };
  const rows=(L||[]).map(item).filter(Boolean);
  return rows.length?'<div class="mgstudy">'+rows.map(([t,x])=>'<button data-study="'+esc(x)+'">'+esc(t)+'</button>').join('')+'</div>':'';
 }
 function study(x){
  const i=x.indexOf(':'),kind=i<0?x:x.slice(0,i),id=i<0?'':x.slice(i+1);
  hide();
  if(kind==='lesson')lnOpen('lesson',LEARN.lessons.findIndex(l=>l.id===id));
  else if(kind==='drill'){const n=LEARN.drills.findIndex(d=>!(LP.d[d.id]&&LP.d[d.id].stars));lnOpen('drill',Math.max(0,n))}
  else if(kind==='puzzles')pzOpen(tab==='stats'?'mine':pzW());
  else openOpeningPages(id);
 }
 /* ───── the deeper figures, you (or the player) beside the opponents ───── */
 const MOTIF={fork:'Forks',pin:'Pins',skewer:'Skewers',discovered:'Discovered attacks',discheck:'Discovered checks',trap:'Trapped pieces',mate:'Mates',
  material:'Material',pawn:'Pawns',promo:'Promotions',stalemate:'Stalemates',hang:'Hanging pieces',leave:'Hanging pieces',cheap:'Hanging pieces',
  free:'Free pieces',recapture:'Free pieces',winning:'Winning captures'};
 const PIECE={p:'Pawn',n:'Knight',b:'Bishop',r:'Rook',q:'Queen',k:'King'};
 const table=(head,rows)=>'<div class="mgtab mgt'+head.length+'"><span></span>'+head.map(t=>'<b>'+t+'</b>').join('')+rows.map(([n,...v])=>'<span>'+n+'</span>'+v.map(x=>'<b>'+x+'</b>').join('')).join('')+'</div>';
 function detailHTML(M,s){
  let h='';const you=s(tr('You'),tr('Them')),opp=tr('Opponents');
  if(M.cpl[0][1]){
   const per=([a,n])=>n?Math.round(a/n):'\u2013';
   const rows=Object.keys(PIECE).filter(p=>M.pieces[0][p]).map(p=>{const a=M.pieces[0][p],b=M.pieces[1][p]||[0,0,0];return[tr(PIECE[p]),pct(a[1]/a[0]),b[0]?pct(b[1]/b[0]):'\u2013',Math.round(100*a[2]/a[0])]});
   h+=more('pieces','Accuracy by piece',table([you,opp,s(tr('Your mistakes per 100'),tr('Their mistakes per 100'))],rows),
    tr('Average centipawn loss: {you} against {opp} for the opponents (lower is better).',{you:per(M.cpl[0]),opp:per(M.cpl[1])}));
  }
  /* each motif: the times it was fallen for and missed, on each side */
  const T={};
  for(const me of[0,1])for(const k in M.motifs[me]){const[side,kind]=k.split(':'),name=MOTIF[kind];if(!name)continue;const t=T[name]||(T[name]=[[0,0],[0,0]]);t[me][side==='allow'?0:1]+=M.motifs[me][k]}
  const rows=Object.entries(T).sort((a,b)=>b[1][0][0]+b[1][0][1]-a[1][0][0]-a[1][0][1]).map(([name,[a,b]])=>[tr(name),a[0],b[0],a[1],b[1]]);
  if(rows.length)h+=more('tactics','Tactics by type',table([s(tr('You fell for'),tr('They fell for')),opp,s(tr('You missed'),tr('They missed')),opp],rows));
  if(M.timed){
   const sec=([a,n])=>n?(Math.round(a/n*10)/10)+' s':'\u2013';
   h+=more('time','Time per move',table([you,opp],[0,1,2].filter(p=>M.time[p][0][1]).map(p=>[tr(Phases.NAMES[p]),sec(M.time[p][0]),sec(M.time[p][1])])),
    I18N.tn(M.timed,'From {n} game with clock times.','From {n} games with clock times.'));
  }
  const tallies=(k,title,keys,names,from)=>{const L=keys.filter(x=>from[x]).map(x=>line(tr(names[x]),closed(from[x])));if(L.length)h+=more(k,title,L.join(''))};
  tallies('castle','By castling side',['short','long','none'],{short:'Castled short',long:'Castled long',none:'Did not castle'},M.castle);
  tallies('strength','By opponent’s rating',['much weaker','weaker','level','stronger','much stronger'],
   {'much weaker':'Much weaker (200 or more below)',weaker:'Weaker (75 to 199 below)',level:'About your level',stronger:'Stronger (75 to 199 above)','much stronger':'Much stronger (200 or more above)'},M.strength);
  return h;
 }
 const closed=t=>({...t,score:t.n?100*(t.w+t.d/2)/t.n:null,acc:t.na?t.acc/t.na:null});

 /* how somebody plays: the page playview.js draws */
 function playHTML(list,byId,them){
  const ctx={you:them?tr('Them'):tr('You'),open:k=>isOpen(k),fold,
   game:(id,ply)=>{const g=byId.get(id);return g?who(g)+(ply?tr(', move {n}',{n:(ply+1)>>1}):''):''},
   study:L=>studyRows(L,(you,theirs)=>them?theirs:you)};
  return PlayView.page(PlayStyle.compute(list),ctx);
 }
 /* two periods side by side; null when nothing is compared */
 function compareHTML(all){
  if(!F.cmp)return null;
  const other=F.cmp==='before'?DateRange.before(F):{days:'range',from:F.cfrom,to:F.cto};if(!other)return null;
  const same={...F,res:''},pick=p=>GameStats.filter(all,{...same,...p});
  const names=[periodName(F.days,F.from,F.to),F.cmp==='before'?tr('The period just before'):DateRange.words(F.cfrom,F.cto)];
  return PlayView.compare(PlayStyle.compare(pick({}),pick(other)),names,look==='play'?null:['result','acc','slip','clock'],fold);
 }
 /* them: nothing for your own stats, else the stats are another player's */
 function statsHTML(them){
  const all=games(),s=(you,they)=>them?they:you;
  if(!them&&!all.some(g=>g.you))return'<div class="mge"><p>No games of yours yet.</p><p>Import your games, or finish one here against the computer. For PGN files, tell the app your name under Import. Other players\u2019 stats are under Players.</p><button class="go" data-a="imp">Import games</button></div>';
  /* the result chosen on the list of games would make nonsense of the stats */
  const list=GameStats.filter(all,{...F,res:''}),byId=new Map(all.map(g=>[g.id,g]));
  /* a player's page already offers the analysis above */
  let h=(tab==='stats'?'<div id="mgO">'+offerHTML(me())+'</div>':'')+
   '<div class="sg mgsub" role="tablist">'+[['play',them?'Their play':'My play'],['figures','Figures']].map(([k,v])=>'<button data-look="'+k+'" class="'+(look===k?'on':'')+'" aria-selected="'+(look===k)+'">'+v+'</button>').join('')+'</div>'+
   filterFold();
  const cmp=compareHTML(all);if(cmp!=null)return h+cmp;
  if(look==='play')return h+playHTML(list,byId,them);
  const S=GameStats.compute(list,!!them),T=S.total;
  if(!T.n)return h+'<div class="cap">'+s(tr('No finished game of yours matches these filters.'),tr('No finished game of theirs matches these filters.'))+'</div>';
  h+=card('Results',line('All games',T)+line('As White',S.byColor.w)+line('As Black',S.byColor.b));
  if(S.analysed){
   h+=more('phase','Accuracy by phase','<div class="mgtab"><span></span><b>Accuracy</b><b>Mistakes a game</b><b>Blunders a game</b>'+S.phases.map((p,i)=>'<span>'+Phases.NAMES[i]+'</span><b>'+pct(p.acc)+'</b><b>'+(p.games?(p.mist/p.games).toFixed(1):'\u2013')+'</b><b>'+(p.games?(p.blun/p.games).toFixed(1):'\u2013')+'</b>').join('')+'</div>',
    I18N.tn(S.analysed,'From {n} analysed game.','From {n} analysed games.'));
   const K=Phases.KINDS.filter(([k])=>S.kinds[k]);
   if(K.length)h+=more('wrong','What goes wrong',K.map(([k,label])=>{const x=S.kinds[k];return'<details class="mgk"><summary><span>'+tr(label)+'</span><b>'+x.n+'</b><small>'+tr('in {p} of games',{p:pct(100*x.games/S.analysed)})+'</small></summary>'+
    (x.ex.length?'<div class="mgex">'+x.ex.slice().reverse().map(e=>{const g=byId.get(e.id);return g?'<button class="km" data-g="'+e.id+'" data-p="'+(e.j+1)+'">'+esc(who(g))+tr(', move {n}',{n:(e.j>>1)+1})+'</button>':''}).join('')+'</div>':'')+'</details>'}).join('')+
    (S.lowClock?'<p class="dim">'+s(I18N.tn(S.lowClock,'{n} mistake was made with under a tenth of your time left.','{n} mistakes were made with under a tenth of your time left.'),I18N.tn(S.lowClock,'{n} mistake was made with under a tenth of their time left.','{n} mistakes were made with under a tenth of their time left.'))+'</p>':''),s(tr('Tap a line for examples from your games.'),tr('Tap a line for examples from their games.')));
   const c=S.convert,v=S.save;
   if(c.n||v.n)h+=more('winning','Winning and losing positions',(c.n?'<p>'+(I18N.fr?'Position clairement gagnante dans <b>'+c.n+'</b> partie'+(c.n<2?'':'s')+'\u00a0: '+s('vous en avez','ce joueur en a')+' gagné <b>'+pct(100*c.won/c.n)+'</b>.':'Clearly winning in <b>'+c.n+'</b> game'+(c.n===1?'':'s')+': '+s('you','they')+' won <b>'+pct(100*c.won/c.n)+'</b>.')+'</p>':'')+(v.n?'<p>'+(I18N.fr?'Position clairement perdante dans <b>'+v.n+'</b> partie'+(v.n<2?'':'s')+'\u00a0: '+s('vous en avez','ce joueur en a')+' sauvé <b>'+pct(100*v.saved/v.n)+'</b> (nulle ou victoire).':'Clearly lost in <b>'+v.n+'</b> game'+(v.n===1?'':'s')+': '+s('you','they')+' saved <b>'+pct(100*v.saved/v.n)+'</b> with a draw or a win.')+'</p>':''));
  }
  h+=detailHTML(S.more,s);
  for(const col of['w','b']){
   const L=S.openings[col].slice(0,8);
   if(L.length)h+=more('open:'+col,I18N.fr?s('Vos','Ses')+' ouvertures avec les '+(col==='w'?'Blancs':'Noirs'):s('Your','Their')+' openings as '+(col==='w'?'White':'Black'),L.map(o=>line(I18N.opening(o.name),o,'data-op="'+esc(o.name)+'" data-c="'+col+'"')).join(''));
  }
  const how=(r,title)=>{const e=Object.entries(S.ends[r]).sort((a,b)=>b[1]-a[1]),n=T[r];return n?'<p><b>'+title+' '+n+'</b><br><span class="dim">'+e.map(([k,v])=>tr(HOW[k]||k)+' '+pct(100*v/n)).join(' \u00b7 ')+'</span></p>':''};
  h+=more('ends','How games end',how('w',I18N.fr?'Victoires':'Won')+how('l',I18N.fr?'Défaites':'Lost')+how('d',I18N.fr?'Nulles':'Drawn'));
  h+=more('speed','By speed',Object.entries(S.bySpeed).sort((a,b)=>b[1].n-a[1].n).map(([k,t])=>line(SPEED[k]||k,t)).join(''));
  const rk=Object.entries(S.ratings);
  if(rk.length)h+=more('rating','Rating',rk.sort((a,b)=>b[1].length-a[1].length).slice(0,4).map(([k,p])=>{const[src,sp]=k.split(' '),now=p[p.length-1][1],d=now-p[0][1];return'<div class="mgrt"><span>'+tr(SRC[src])+' '+tr(SPEED[sp]||sp).toLowerCase()+'<small>'+tr('{d} over {n} games',{d:(d>0?'+':'')+d,n:p.length})+'</small></span>'+spark(p)+'<b>'+now+'</b></div>'}).join(''));
  return h;
 }

 /* ───── players: the ones whose games were asked for, each with their games, stats and opponents ───── */
 /* removing players: which of their games go, said before it is done */
 /* the players in the list as it is searched: what Select all ticks */
 const prmCan=L=>(pq.trim()?Players.search(L,pq.trim()):L).filter(p=>p.listed);
 function prmBar(L){
  if(!prm)return'';
  const C=L.filter(p=>prm.has(p.name)),r=Players.removal(C,L),can=prmCan(L),all=(prm.size>0||can.length>0)&&can.every(p=>prm.has(p.name));
  return'<div class="mgstick mgprm">'+selHead('prmcancel',C.length,'prmall',all,can.length)+'<button class="mgred" data-a="prmgo"'+(C.length?'':' disabled')+'>'+tr('Remove ({n})',{n:C.length})+'</button>'+
   '<div class="cap">'+(C.length?(r.ids.length?I18N.tn(r.ids.length,'Deletes {n} game.','Deletes {n} games.'):tr('No games to delete: they only leave the list.'))+(r.shared?' '+I18N.tn(r.shared,'{n} game shared with your other players stays.','{n} games shared with your other players stay.'):''):tr('Tick the players to remove.'))+'</div></div>';
 }
 function removePlayers(C,L){
  const r=Players.removal(C,L);
  for(const p of C)if(!p.me)Players.forget(p.keys);
  msg='';last='';
  GDB.remove(r.ids).then(()=>{fresh();render()});
 }
 function prmPaint(){
  const L=players(),bar=body.querySelector('.mgprm'),t=document.createElement('template');
  t.innerHTML=prmBar(L);if(bar)bar.replaceWith(t.content.firstChild);
  body.querySelector('#mgPL').innerHTML=playerRows(L);
 }
 function listedRows(M){
  return M.slice(0,pshown).map(p=>{const n=p.w+p.d+p.l;
   const on=prm&&prm.has(p.name);
   return'<button class="mgt mgp" data-pl="'+esc(p.name)+'"'+(prm?' aria-pressed="'+on+'"':'')+'>'+(prm?'<span class="mgtick'+(on?' on':'')+'" aria-hidden="true">'+(on?'\u2713':'')+'</span>':'')+'<span class="mgn">'+esc(p.name+(p.me&&p.name!=='You'?tr(' (you)'):''))+'<small>'+(p.names.length>1?tr('also')+' '+esc(p.names.slice(1,3).join(', '))+' \u00b7 ':'')+I18N.tn(p.n,'{n} game','{n} games')+' \u00b7 '+tr('{w}W {d}D {l}L',{w:p.w,d:p.d,l:p.l})+(p.acc!=null?tr(' · accuracy ')+pct(p.acc):'')+'</small>'+record({n,w:p.w,d:p.d,l:p.l})+'</span><b>'+(n?pct(100*(p.w+p.d/2)/n):'')+'<em class="mgnn">'+esc(NewGames.label(NewGames.count(p.accounts)))+'</em></b></button>'}).join('');
 }
 /* everybody else whose name fits what is typed: who they are and which of your players they met */
 function otherRows(M,L){
  const mine=new Map();for(const p of L)if(p.listed)for(const k of p.keys)mine.set(k,p.me?tr('you'):p.name);
  return M.slice(0,oshown).map(p=>{
   const met=new Set();
   for(const g of p.games){const k=mine.get(Players.norm(g.you==='w'?g.b:g.w));if(k&&met.size<2)met.add(k)}
   return'<button class="mgt mgp" data-pl="'+esc(p.name)+'"><span class="mgn">'+esc(p.name)+'<small>'+I18N.tn(p.n,'{n} game','{n} games')+(met.size?' \u00b7 '+esc(tr('against {x}',{x:[...met].join(', ')})):'')+'</small></span></button>';
  }).join('');
 }
 /* your players, and, once a name is typed, anyone else in the games */
 function playerRows(L){
  const q=pq.trim(),F=q?Players.search(L,q):L,M=F.filter(p=>p.listed),O=q&&!prm?F.filter(p=>!p.listed):[];
  if(!M.length&&!O.length)return q?'<div class="cap">No player has that name.</div>':'';
  return(M.length?'<div class="cap">'+I18N.tn(M.length,'{n} player','{n} players')+'</div><div class="mgc">'+listedRows(M)+'</div>':'')+
   (M.length>pshown?'<button class="go" data-a="pmore">Show more</button>':'')+
   (O.length?'<h3 class="mgmonth">Opponents</h3><div class="mgc">'+otherRows(O,L)+'</div>':'')+
   (O.length>oshown?'<button class="go" data-a="pother">Show more</button>':'');
 }
 /* the switch for looking up new games, for players imported from chess.com or Lichess; its line keeps its room, so
    nothing moves when the switch or the answer changes */
 function checkHTML(){
  if(!NewGames.accounts().length)return'';
  const on=NewGames.on();
  return'<div class="mgc mgchk"><div class="list"><button data-a="nc" aria-pressed="'+on+'"><span>Check for new games online</span><b class="sw tg'+(on?' on':'')+'">'+(on?'On':'Off')+'</b></button></div>'+
   '<div class="mgchl"><span id="mgNcS" role="status">'+esc(NewGames.status())+'</span><button class="lnk" data-a="ncnow"'+(on&&!NewGames.busy?'':' disabled')+'>Check now</button></div></div>';
 }
 /* an answer arrived: only the words change, the page is not redrawn */
 function paintNew(){
  const L=players(),set=(x,t)=>{if(x&&x.textContent!==t)x.textContent=t};
  const tabs=el.querySelector('#mgTabs [data-t="players"]');
  tabs.classList.toggle('mgdot',L.some(p=>p.listed&&NewGames.count(p.accounts).n>0));
  if(el.hidden||tab!=='players')return;
  set(body.querySelector('#mgNcS'),NewGames.status());
  const sw=body.querySelector('[data-a="nc"]');
  if(sw){
   const on=NewGames.on(),b=sw.querySelector('.sw');
   sw.setAttribute('aria-pressed',on);b.classList.toggle('on',on);set(b,tr(on?'On':'Off'));
   body.querySelector('[data-a="ncnow"]').disabled=!on||NewGames.busy;
  }
  for(const r of body.querySelectorAll('#mgPL [data-pl]')){const x=r.querySelector('.mgnn'),p=x&&Players.find(L,r.dataset.pl);if(p)set(x,NewGames.label(NewGames.count(p.accounts)))}
  for(const r of body.querySelectorAll('.mgnew [data-a="upd"]'))set(r.querySelector('.mgnn'),NewGames.label(NewGames.count([{k:r.dataset.k,u:r.dataset.u}])));
 }
 function playersHTML(L){
  const none=!L.some(p=>p.listed),empty='<div class="mge"><p>No players yet.</p><p>Import a player by username from chess.com or Lichess, or your PGN file. Their opponents are listed under them.</p><button class="go" data-a="imp">Import games</button></div>';
  if(!L.length)return whoseHTML()+empty;
  return(prm?prmBar(L):whoseHTML())+'<input id="mgPQ" type="search"'+NOFIX+' placeholder="Type any player’s name" aria-label="Search players" value="'+esc(pq)+'">'+
   (prm?'':checkHTML())+(prm||none?'':'<div class="mgcl"><span></span><button class="lnk" data-a="prm">Remove players</button></div>')+'<div id="mgPL">'+playerRows(L)+'</div>'+(none?empty:'');
 }
 /* a player's opponents, with their results against each. A long list shows the most played, then one section for
    each first letter, filled when it is opened; the search reaches any name. */
 const TOP=8,FEW=20,EACH=100;
 const letter=n=>{const c=n.normalize('NFD').charAt(0).toUpperCase();return c.toLowerCase()!==c?c:'#'};
 let opp=null;
 function oppRow(o){
  const n=o.w+o.d+o.l,todo=o.ids.filter(id=>askable(opp.games.get(id))).length;
  return'<div class="mgopp"><button class="mgt mgp" data-opp="'+esc(o.name)+'"><span class="mgn">'+esc(o.name)+'<small>'+I18N.tn(o.n,'{n} game','{n} games')+' \u00b7 '+tr('{w}W {d}D {l}L',{w:o.w,d:o.d,l:o.l})+'</small>'+record({n,w:o.w,d:o.d,l:o.l})+'</span></button>'+
   (todo?'<button data-vs="'+esc(o.name)+'" aria-label="'+esc(tr('Analyse the games against {x}',{x:o.name}))+'">'+tr('Analyse ({n})',{n:todo})+'</button>':'')+'</div>';
 }
 const some=(k,L)=>{const n=olim.get(k)||EACH;return L.slice(0,n).map(oppRow).join('')+(L.length>n?'<button class="go" data-a="omore" data-k="'+esc(k)+'">Show more</button>':'')};
 function oppList(){
  const O=opp.all,q=oq.trim();
  if(q){const fits=Players.finder(q),M=O.filter(o=>o.names.some(fits)).sort((a,b)=>Players.closeness(q,a.names)-Players.closeness(q,b.names)||b.n-a.n);return M.length?'<div class="mgc">'+some('q',M)+'</div>':'<div class="cap">No opponent has that name.</div>'}
  if(O.length<=FEW)return'<div class="mgc">'+O.map(oppRow).join('')+'</div>';
  const by=new Map();for(const o of [...O].sort((a,b)=>a.name.localeCompare(b.name))){const k=letter(o.name);if(!by.has(k))by.set(k,[]);by.get(k).push(o)}
  opp.by=by;
  return'<h3 class="mgmonth">Most played</h3><div class="mgc">'+O.slice(0,TOP).map(oppRow).join('')+'</div><h3 class="mgmonth">Everyone, by name</h3>'+
   [...by].map(([k,L])=>fold('opp:'+k,esc(k),isOpen('opp:'+k)?some('opp:'+k,L):'',L.length)).join('');
 }
 function oppHTML(p,L){
  const O=Players.opponents(p,L);
  if(!O.length)return'<div class="cap">No opponents yet.</div>';
  opp={all:O,games:new Map(p.games.map(g=>[g.id,g])),by:new Map()};
  return'<div class="cap">'+I18N.tn(O.length,'{n} opponent','{n} opponents')+'</div>'+
   (O.length>1?'<input id="mgOQ" type="search"'+NOFIX+' placeholder="Type an opponent’s name" aria-label="Search an opponent" value="'+esc(oq)+'">':'')+'<div id="mgOL">'+oppList()+'</div>';
 }
 el.addEventListener('toggle',e=>{
  const d=e.target,k=d.dataset&&d.dataset.k;if(!k)return;
  opened.set(k,d.open);
  /* a letter's opponents are put in the page when it is first opened */
  if(d.open&&k.startsWith('opp:')&&opp){const box=d.querySelector('.mgfb'),L=opp.by.get(k.slice(4));if(L&&!box.firstChild)box.innerHTML=some(k,L)}
 },true);
 const SITE={cc:'chess.com',li:'Lichess'};
 /* the players who could be the same person as this one, by the name typed */
 function joinRows(p,L){
  if(!jq.trim())return'';
  const M=Players.search(L.filter(q=>q.name!==p.name||q.me!==p.me),jq);
  return M.length?M.slice(0,8).map(q=>'<button class="mgt mgp" data-join="'+esc(q.name)+'"><span class="mgn">'+esc(q.name)+(q.me?tr(' (you)'):'')+'<small>'+I18N.tn(q.n,'{n} game','{n} games')+'</small></span></button>').join(''):'<div class="cap">No player has that name.</div>';
 }
 function playerHTML(p,L){
  const tabs=[['games','Games'],['stats','Stats'],['opp','Opponents']];
  return'<button class="lnk" data-a="plist">\u2039 '+(from?esc(from):tr('All players'))+'</button><h3 class="mgpn">'+esc(p.name)+(p.me&&p.name!=='You'?tr(' (you)'):'')+'</h3>'+
   (p.listed?'':'<p class="dim">Not one of your players.</p><div class="row mgup"><button data-a="follow">Add to players</button></div>')+
   (p.names.length>1?'<p class="dim">'+tr('Also:')+' '+esc(p.names.slice(1).join(', '))+'</p>':'')+
   '<div class="mgs" id="mgM" role="status">'+esc(msg)+(Online.busy?' <button class="lnk" data-a="stop">Stop</button>':'')+'</div>'+
   (p.accounts.length?'<div class="row mgup mgnew">'+p.accounts.map(a=>'<button data-a="upd" data-k="'+a.k+'" data-u="'+esc(a.u)+'"'+(Online.busy?' disabled':'')+'>'+tr('New games from {site}',{site:SITE[a.k]})+(p.accounts.filter(x=>x.k===a.k).length>1?' ('+esc(a.u)+')':'')+'<em class="mgnn">'+esc(NewGames.label(NewGames.count([a])))+'</em></button>').join('')+'</div>':'')+
   '<details class="mgc mgfold mgman" data-k="names"'+(isOpen('names')?' open':'')+'><summary><span>Names and removal</span></summary><div class="mgfb">'+
   '<p class="dim">Join the usernames of one person, so their games and stats are counted together.</p>'+
   (L.length>1?'<input id="mgJoin" type="search"'+NOFIX+' placeholder="Same person as… type a name" aria-label="Add another name of this player" value="'+esc(jq)+'"><div id="mgJL">'+joinRows(p,L)+'</div>':'')+
   (p.names.length>1?'<div class="mgex">'+p.names.map(n=>'<button class="km" data-split="'+esc(n)+'">'+tr('Separate {x}',{x:esc(n)})+'</button>').join('')+'</div>':'')+
   '<div class="row">'+(p.me?(Players.known()?'<button data-a="pnotme">This is not me</button>':''):'<button data-a="pme">This is me</button>')+
   (p.owner&&!p.me&&!p.accounts.length?'<button data-a="unfollow">Remove from players</button>':'')+'</div>'+
   '<div class="row"><button class="mgred" data-a="pwipe">'+tr('Delete their games ({n})',{n:Players.removal([p],L).ids.length})+'</button></div></div></details>'+
   '<div id="mgO">'+(pick===null?offerHTML(p):'')+'</div>'+
   '<div class="sg mgsub" role="tablist">'+tabs.map(([k,v])=>'<button data-sub="'+k+'" class="'+(sub===k?'on':'')+'" aria-selected="'+(sub===k)+'">'+v+'</button>').join('')+'</div>'+
   (sub==='stats'?statsHTML(p.me?'':p.name):sub==='opp'?oppHTML(p,L):'<input id="mgQ" type="search"'+NOFIX+' placeholder="Search an opponent or an opening" aria-label="Search" value="'+esc(F.q)+'">'+filterFold(true)+
    (F.opening?'<div class="mgs">Opening: <b>'+esc(F.opening)+'</b> <button class="lnk" data-a="noop">Show all</button></div>':'')+'<div id="mgL">'+rowsHTML()+'</div>');
 }
 /* a player's page has its own filters; the ones of the other tabs are put back on leaving it */
 function enter(name,parent){
  if(tab==='players')trail.push({cur,from,sub,F,mainF,win,oq,pick,opened:new Map(opened),olim:new Map(olim),y:el.scrollTop});else trail=[];
  if(!mainF)mainF=F;
  F=blank();cur=name;from=parent||'';tab='players';sub='games';rewind();oq='';jq='';olim.clear();pick=null;msg='';fresh();
  for(const k of[...opened.keys()])if(k.startsWith('opp:'))opened.delete(k);
  el.scrollTop=0;render();
 }
 function leave(){
  if(mainF){F=mainF;mainF=null}
  cur='';from='';pick=null;msg='';jq='';rewind();trail=[];
 }
 /* back from a player's page, to the same place in what was there before */
 function goBack(){
  const s=trail.pop();
  if(!s){leave();el.scrollTop=0;return render()}
  ({cur,from,sub,F,mainF,win,oq,pick}=s);msg='';jq='';
  opened.clear();for(const x of s.opened)opened.set(...x);olim.clear();for(const x of s.olim)olim.set(...x);
  render();el.scrollTop=s.y;syncHandle();
 }
 /* after the names changed: work out your side again and show the player that has this name now */
 async function renamed(name){
  await GDB.retag();cur=name;pick=null;fresh();
  const p=player();if(p)cur=p.name;render();
 }

 /* ───── import and settings ───── */
 const maxSel=(id,n)=>'<select id="'+id+'" aria-label="How many games">'+[['100','Latest 100'],['500','Latest 500'],['2000','Latest 2000'],['0','All games']].map(([v,t])=>'<option value="'+v+'"'+(v===(n||'500')?' selected':'')+'>'+t+'</option>').join('')+'</select>';
 /* whose the typed username is: yours if it is one of yours, or if the app knows none of yours yet */
 const looksMine=u=>!Players.known()||!!u&&Players.isMine(u);
 /* what the Import tab's boxes hold, kept through every redraw: u the name typed (undefined: yours), mine the tick when
    set by hand, n how many games */
 const typed={cc:{},li:{}},SRCOF={cc:'chesscom',li:'lichess'};
 /* usernames of this site already met in the games, opponents above all, that fit what is being typed */
 let seenOn={};
 function suggest(k){
  const box=body.querySelector('#mg_'+k+'s'),u=body.querySelector('#mg_'+k).value.trim();if(!box)return;
  if(u.length<2){box.innerHTML='';return}
  let C=seenOn[k];
  if(!C){
   C=new Map();
   for(const g of GDB.all())if(g.src===SRCOF[k])for(const n of[g.w,g.b])if(/^[A-Za-z0-9_-]+$/.test(n)&&n.toLowerCase()!=='anonymous'){const x=Players.norm(n),c=C.get(x);if(c)c.n++;else C.set(x,{name:n,n:1})}
   seenOn[k]=C;
  }
  const fits=Players.finder(u),x=Players.norm(u),near=c=>Players.closeness(u,[c.name]);
  box.innerHTML=[...C].filter(([key,c])=>key!==x&&fits(c.name)).map(([,c])=>c).sort((a,b)=>near(a)-near(b)||b.n-a.n).slice(0,5)
   .map(c=>'<button class="mgt mgp" data-sug="'+k+'" data-u="'+esc(c.name)+'"><span class="mgn">'+esc(c.name)+'<small>'+I18N.tn(c.n,'{n} game','{n} games')+'</small></span></button>').join('');
 }
 /* a name was typed or picked: it is kept, and the tick follows it unless it was set by hand */
 function nameTyped(k,u){
  const t=typed[k];t.u=u;
  if(t.done){delete t.mine;delete t.done}/* a new name after an import starts afresh */
  const c=body.querySelector('#mg_'+k+'me');if(c&&t.mine===undefined)c.checked=looksMine(u.trim());
 }
 const saidNo=()=>{try{return localStorage.getItem('cos_noguess')||''}catch(e){return''}};
 function impHTML(){
  const me=GDB.me(),a=AN.settings(),guess=Players.known()?'':GDB.guessName(),dis=Online.busy?' disabled':'';
  const site=(k,name,own)=>{const t=typed[k],v=t.u!==undefined?t.u:own;
   return'<div class="mgc"><h3>'+name+'</h3><input id="mg_'+k+'" type="text"'+NOFIX+' placeholder="'+tr('Any player’s {site} username',{site:name})+'" aria-label="'+tr('{site} username',{site:name})+'" value="'+esc(v)+'">'+
   '<div id="mg_'+k+'s"></div>'+
   '<label class="mgme"><input type="checkbox" id="mg_'+k+'me"'+((t.mine!==undefined?t.mine:looksMine(v))?' checked':'')+'> This is my account</label>'+
   '<div class="row">'+maxSel('mg_'+k+'n',t.n)+'<button data-a="'+k+'"'+dis+'>Import</button></div></div>'};
  const got=last&&!Online.busy?Players.find(players(),last):null;
  return'<div class="mgs" id="mgM" role="status">'+esc(msg)+(Online.busy?' <button class="lnk" data-a="stop">Stop</button>':'')+'</div>'+
   (got?'<button class="go" data-pl="'+esc(got.name)+'">'+tr('See the games and stats of {x}',{x:esc(got.name)})+'</button><div id="mgO">'+offerHTML(got)+'</div>':'')+(Online.busy?'':whoseHTML())+
   (guess&&guess!==saidNo()?'<div class="mgc"><p>Most of these games are by <b>'+esc(guess)+'</b>. Is that you?</p><div class="row"><button data-a="isme" data-n="'+esc(guess)+'">Yes, that is me</button><button data-a="notme" data-n="'+esc(guess)+'">No</button></div></div>':'')+
   site('cc','chess.com',me.cc)+site('li','Lichess',me.li)+
   '<div class="mgc"><h3>PGN file</h3><p class="dim">A .pgn file of any size, or a .zip of them.</p><div class="row"><button data-a="file"'+dis+'>Choose a file</button></div><input id="mgFile" type="file" accept=".pgn,.txt" hidden></div>'+
   fold('mynames','Your names','<p class="dim">Your usernames and your name as PGN files write it, separated by commas. This is how the app knows which games are yours.</p><input id="mg_names" type="text" autocomplete="off" spellcheck="false" aria-label="Your names" value="'+esc([...new Set([...me.names,me.cc,me.li].filter(Boolean))].join(', '))+'"><div class="row"><button data-a="names">Save</button></div>')+
   fold('ansettings','Analysis settings','<p class="dim">Stockfish analyses only the games you ask for, while the app is open. It pauses when the battery is low.</p><div class="list">'+
   '<button data-a="an_q"><span>Depth</span><b class="sw on">'+(a.q==='quick'?'Quick':'Better, slower')+'</b></button>'+
   '<button data-a="an_c"><span>Only while charging</span><b class="sw'+(a.charging?' on':'')+'">'+(a.charging?'On':'Off')+'</b></button></div>');
 }
 function say(t){msg=t;const m=el.querySelector('#mgM');if(m){m.textContent=t;if(Online.busy){const b=document.createElement('button');b.className='lnk';b.dataset.a='stop';b.textContent='Stop';m.append(' ',b)}}}
 async function finish(p){
  render();const t=await p;if(!t)return;
  msg=Online.summary(t);render();
 }
 function file(){
  /* whose games these are: the one name in all of them, or a question */
  const whose=run=>run.then(t=>{if(t){fresh();const r=Players.took(t.pairs);if(r&&r.owner)last=r.owner}return t});
  if(NA&&NA.pickPgn){msg='';last='';const run=Online.run(async tally=>{const p=Online.pickFile(say,tally);return p?await p:false});say('Waiting for the file\u2026');finish(whose(run));return}
  const inp=el.querySelector('#mgFile');
  inp.onchange=()=>{const f=inp.files[0];inp.value='';if(f){msg='';last='';finish(whose(Online.run(async tally=>{await Online.readBlob(f,say,tally)})))}};
  inp.click();
 }

 /* ───── showing ───── */
 function render(){
  if(el.hidden)return;
  fresh();
  for(const b of el.querySelectorAll('#mgTabs button')){const on=b.dataset.t===tab;b.classList.toggle('on',on);b.setAttribute('aria-selected',on)}
  const open=[...body.querySelectorAll('.mgk[open] summary span')].map(x=>x.textContent);
  body.innerHTML=tab==='list'?listHTML():tab==='players'?pageHTML():tab==='stats'?statsHTML():impHTML();
  drawJobs();
  for(const d of body.querySelectorAll('.mgk'))if(open.includes(d.querySelector('summary span').textContent))d.open=true;
  syncHandle();
  paintNew();
 }
 function pageHTML(){
  const L=players(),p=cur&&Players.find(L,cur);
  if(cur&&!p)leave();/* their last game is gone */
  return p?playerHTML(p,L):playersHTML(L);
 }
 /* while games are being analysed only the progress lines change, so nothing jumps under the finger */
 let seen='';
 function progress(){
  if(el.hidden)return;
  fresh();drawJobs();
  const busyUI=document.activeElement&&body.contains(document.activeElement)&&/INPUT|SELECT/.test(document.activeElement.tagName);
  const now=AN.progress().done+':'+AN.list().map(j=>j.key).join();
  if(now===seen||busyUI||body.querySelector('.armed'))return;
  seen=now;
  const offer=()=>{const o=body.querySelector('#mgO');
   if(o){const p=tab==='players'?player():tab==='stats'?me():Players.find(players(),last),h=pick===null?offerHTML(p):'';if(h!==o._h){o._h=h;o.innerHTML=h}}};
  if(el.scrollTop>0&&box())steady(offer);else offer();
  redraw();
 }
 function show(t){
  if(typeof HOME!=='undefined'&&HOME.on)HOME.hide();
  if(typeof closeMenu==='function')closeMenu();
  if(t){tab=t;if(cur)leave();pick=null;rewind()}ret=false;el.hidden=false;R.classList.add('mg');
  GDB.ready().then(()=>{render();NewGames.check()});render();
 }
 function hide(){el.hidden=true;R.classList.remove('mg');if(typeof tk!=='undefined')tk=Date.now()}

 /* ───── a game on the board ───── */
 async function open(id,ply,side){
  const g=GDB.get(id);if(!g)return false;
  const an=await GDB.getAn(id);
  leaveScreens();
  keptY=el.scrollTop;/* the list is shown where it was left when the review is closed */
  const kept=shelveGame();if(kept===null){msg=FULL;show('imp');return false}
  setWorld('flat');mode='flat';vsAI=false;tc=0;newGame(g.fen0);
  let list;try{let st=s;list=g.uci.split(' ').map(u=>{const m=GDB.fromUci(st,u);st=apply(st,m);return{fx:m.fx,fy:m.fy,tx:m.tx,ty:m.ty,pr:m.pr}})}catch(e){list=null}
  if(!list||!replayMoves(list)){newGame();return false}
  PNAMES=pgnPlayers({White:g.w,Black:g.b,WhiteElo:g.we,BlackElo:g.be});
  archived=true;curArchId=null;curDb=id;sel=null;ANIM=null;FXL=[];mf=(side||g.you)==='b';tk=Date.now();
  status();
  if(!over&&g.res!=='*')end(g.res==='1-0'?'White wins':g.res==='0-1'?'Black wins':'Draw',true);
  saveGame();hide();
  /* the analysis already made, with all that reviews have added to it: the review opens at once */
  const reviews=an&&AN.reviews(an,list.length+1,RV.q);
  if(reviews){RV.gid=sans.join(' ')+'|'+mode+'|'+startFen;RV.cache=reviews;RV.resume=null}
  openReview();ret=RV.on;
  if(ply&&RV.on){const go=()=>{if(!RV.on||curDb!==id)return;if(!RV.data)return setTimeout(go,200);rvStage('walk');viewTo(ply)};go()}
  return true;
 }
 /* the review was closed by hand: back to where the game was picked */
 function back(){if(RV.on)return;if(ret){ret=false;show();el.scrollTop=keptY;GDB.ready().then(()=>{el.scrollTop=keptY;syncHandle()})}}
 document.querySelectorAll('#rvX,.rvclose').forEach(b=>b.addEventListener('click',back));

 /* ───── games finished or imported elsewhere in the app ───── */
 function fromSaved(r){
  if((r.mode||'flat')!=='flat'||r.res==='*')return null;
  const x=GDB.fromPGN(r.pgn,r.imp?{src:'pgn'}:{src:'app',you:r.you||'',date:r.id}).recs[0];
  if(x&&!r.imp&&r.id>1e12)x.date=r.id;
  return x||null;
 }
 function played(r){const x=fromSaved(r);if(x)GDB.add([x])}
 function imported(g){
  if(g.mode!=='flat'||g.res==='*')return;
  const r=GDB.record({src:'pgn',tags:g.tags,moves:g.list.map(m=>sq(m.fx,m.fy)+sq(m.tx,m.ty)+(m.pr||'')),res:g.res,raw:g.raw});
  if(r.uci)GDB.add([r]);
 }
 function deleted(r){const x=fromSaved(r);if(!x)return;GDB.ready().then(()=>{const g=GDB.all().find(y=>y.key===x.key);if(g)GDB.remove([g.id])})}
 /* once: the classical games already in Saved games come into the database */
 async function migrate(){
  await GDB.ready();
  try{if(localStorage.getItem('cos_dbm'))return;
   const recs=histRead().map(fromSaved).filter(Boolean).reverse();
   if(recs.length)await GDB.add(recs);
   localStorage.setItem('cos_dbm','1');
  }catch(e){console.warn(e)}
 }

 function redrawOpp(k){
  if(k==='q'){body.querySelector('#mgOL').innerHTML=oppList();return}
  const d=[...body.querySelectorAll('.mgfold')].find(x=>x.dataset.k===k),L=opp&&opp.by.get(k.slice(4));
  if(d&&L)d.querySelector('.mgfb').innerHTML=some(k,L);
 }

 /* ───── taps ───── */
 el.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  fresh();
  if(b.id==='mgX')return hide();
  if(b.dataset.study)return study(b.dataset.study);
  if(b.dataset.f)return choose(b.dataset.f,b);
  if(b.dataset.look){look=b.dataset.look;return render()}
  if(b.dataset.t){if(cur)leave();pick=null;prm=null;if(b.dataset.t!=='imp')last='';tab=b.dataset.t;rewind();trail=[];pshown=60;oshown=30;el.scrollTop=0;return render()}
  if(b.dataset.pl!=null){
   if(prm){const n=b.dataset.pl;prm.has(n)?prm.delete(n):prm.add(n);return prmPaint()}
   last='';return enter(b.dataset.pl);
  }
  if(b.dataset.opp!=null)return enter(b.dataset.opp,cur);
  if(b.dataset.sug){const k=b.dataset.sug,u=b.dataset.u;body.querySelector('#mg_'+k).value=u;nameTyped(k,u);body.querySelector('#mg_'+k+'s').innerHTML='';return}
  if(b.dataset.join!=null){const L=players(),p=Players.find(L,cur),q=Players.find(L,b.dataset.join);if(p&&q){Players.join(p,q);jq='';renamed(p.name)}return}
  if(b.dataset.vs!=null){const p=player();if(!p)return;const o=Players.opponents(p,players()).find(x=>x.name===b.dataset.vs);if(o){ask(p,o.ids,o.name);render()}return}
  if(b.dataset.sub){sub=b.dataset.sub;pick=null;rewind();return render()}
  if(b.dataset.a==='jstop'){AN.stop(b.dataset.k);return render()}
  if(/^an_(all|pick|later)$/.test(b.dataset.a)){
   const who=b.closest('[data-who]'),p=who&&Players.find(players(),who.dataset.who);if(!p)return;
   Players.setOffered(p);
   if(b.dataset.a==='an_all')ask(p,p.games.map(g=>g.id));
   if(b.dataset.a==='an_pick'){last='';if(tab!=='players'||!cur)enter(p.name);sub='games';pickWhy='an';pick=new Set()}
   return render();
  }
  if(b.dataset.split!=null){const p=player();if(!p)return;const rest=p.names.find(n=>n!==b.dataset.split)||'';Players.split(p,b.dataset.split);return renamed(rest)}
  const side=id=>{const g=games().find(x=>x.id===id);return g&&cur?g.you:''};
  const row=b.closest('.mgrow');
  if(row){
   const id=+row.dataset.id;
   if(pick!==null){pick.has(id)?pick.delete(id):pick.add(id);return redraw()}
   if(b.classList.contains('mgd'))return arm(b,'Delete?',()=>GDB.remove([id]).then(render));
   return guardGo(b,()=>open(id,0,side(id)));
  }
  if(b.dataset.g)return guardGo(b,()=>open(+b.dataset.g,+b.dataset.p,side(+b.dataset.g)));
  if(b.dataset.op!=null){F.opening=b.dataset.op;F.color=b.dataset.c;F.q='';F.res='';pick=null;if(cur)sub='games';else tab='list';rewind();el.scrollTop=0;return render()}
  const a=b.dataset.a;
  if(a==='imp'){tab='imp';render()}
  else if(a==='more')later();
  else if(a==='earlier')earlier();
  else if(a==='top'){rewind();renderList();el.scrollTop=0;syncHandle()}
  else if(a==='bottom')jump(drawn.length-1);
  else if(a==='noop'){F.opening='';F.color='';render()}
  else if(a==='clear'){F={...blank(),order:F.order};rewind();render()}
  else if(a==='cc'||a==='li'){
   const u=body.querySelector('#mg_'+a).value,n=+body.querySelector('#mg_'+a+'n').value,mine=body.querySelector('#mg_'+a+'me').checked;
   Object.assign(typed[a],{u,n:String(n),mine,done:true});
   const go=()=>{if(Online.busy)return;msg='';last='';
    const run=Online.site(a,u,n,say,mine);
    finish(run.then(t=>{if(t&&(!t.error||t.added+t.dup))last=Online.cleanUser(u);return t}))};
   /* 2000 games or every game can be heavy: say so first (nothing to say when only the new ones are fetched) */
   if((n===0||n>=2000)&&Online.cleanUser(u)&&!Online.covered(a,u,n))
    Heavy.ask(n?tr('Import the latest {n} games?',{n}):tr('Import every game?'),tr('This can use a lot of data: roughly {size} for every 1,000 games. Use Wi-Fi if your mobile data is limited.',{size:tr('{n} MB',{n:3})}),tr('Import')).then(yes=>{if(yes)go()});
   else go();
  }
  else if(a==='upd'){const p=player();if(p){msg='';finish(Online.site(b.dataset.k,b.dataset.u,'new',say,p.me?true:undefined))}}
  else if(a==='nc')NewGames.set(!NewGames.on());
  else if(a==='ncnow')NewGames.check(true);
  else if(a==='plist')goBack();
  else if(a==='omore'){olim.set(b.dataset.k,(olim.get(b.dataset.k)||EACH)+EACH);redrawOpp(b.dataset.k)}
  else if(a==='follow'){const p=player();if(p){Players.follow([p.name]);render()}}
  else if(a==='unfollow'){const p=player();if(p){Players.unfollow(p.keys);leave();render()}}
  else if(a==='own'){const names=[...body.querySelectorAll('[data-own]')].filter(x=>x.checked).map(x=>x.dataset.own);if(!names.length)return;Players.answer(names);fresh();if(names.length===1)return enter(names[0]);tab='players';render()}
  else if(a==='ownnone'){Players.answer([]);render()}
  else if(a==='pall'){const can=matching().filter(pickable);if((pick.size||can.length)&&can.every(g=>pick.has(g.id)))pick.clear();else for(const g of can)pick.add(g.id);redraw()}
  else if(a==='sel'){pickWhy='sel';pick=new Set();render()}
  else if(a==='pdel'){if(pick&&pick.size)arm(b,I18N.tn(pick.size,'Delete {n} game?','Delete {n} games?'),()=>{const ids=[...pick];pick=null;GDB.remove(ids).then(()=>{fresh();render()})})}
  else if(a==='prm'){prm=new Set();render()}
  else if(a==='prmcancel'){prm=null;render()}
  else if(a==='prmall'){const can=prmCan(players());if((prm.size||can.length)&&can.every(p=>prm.has(p.name)))prm.clear();else for(const p of can)prm.add(p.name);prmPaint()}
  else if(a==='prmgo'){const L=players(),C=L.filter(p=>prm.has(p.name));if(C.length)arm(b,tr('Tap again to remove'),()=>{prm=null;removePlayers(C,L)})}
  else if(a==='pwipe'){const L=players(),p=player();if(p)arm(b,tr('Tap again to remove'),()=>{leave();removePlayers([p],L)})}
  else if(a==='pcancel'){pick=null;render()}
  else if(a==='pgo'){const p=player();if(pick.size){if(p)ask(p,[...pick]);else AN.request('sel',{name:tr('selected games')},[...pick]);pick=null;render()}}
  else if(a==='pmore'){pshown+=100;body.querySelector('#mgPL').innerHTML=playerRows(players())}
  else if(a==='pother'){oshown+=100;body.querySelector('#mgPL').innerHTML=playerRows(players())}
  else if(a==='pme'){const p=player();if(p){Players.claim(p.names);renamed(p.name)}}
  else if(a==='pnotme'){const p=player();if(p){const n=p.names[0]||'';Players.unclaim(p.names);Players.follow(p.names);renamed(n)}}
  else if(a==='file')file();
  else if(a==='stop')Online.stop();
  else if(a==='isme'){Players.claim([b.dataset.n]);GDB.retag().then(render)}
  else if(a==='notme'){try{localStorage.setItem('cos_noguess',b.dataset.n)}catch(e){}render()}
  else if(a==='names'){
   const L=body.querySelector('#mg_names').value.split(',').map(x=>x.trim()).filter(Boolean).slice(0,30),S=new Set(L.map(Players.norm)),m=GDB.me();
   m.names=L;if(!S.has(Players.norm(m.cc)))m.cc='';if(!S.has(Players.norm(m.li)))m.li='';GDB.setMe(m);Players.claim(L);
   GDB.retag().then(n=>{msg=n?I18N.tn(n,'Saved: {n} game updated.','Saved: {n} games updated.'):tr('Saved.');render()})}
  else if(a==='an_q'){AN.set({q:AN.settings().q==='quick'?'better':'quick'});render()}
  else if(a==='an_c'){AN.set({charging:!AN.settings().charging});render()}
 });
 el.addEventListener('input',e=>{
  if(e.target.id==='mgQ'){F.q=e.target.value;rewind();renderList()}
  else if(e.target.id==='mgOQ'){oq=e.target.value;olim.delete('q');body.querySelector('#mgOL').innerHTML=oppList()}
  else if(e.target.id==='mgPQ'){pq=e.target.value;pshown=60;oshown=30;if(prm)prmPaint();else body.querySelector('#mgPL').innerHTML=playerRows(players())}
  else if(e.target.id==='mgJoin'){jq=e.target.value;const L=players(),p=Players.find(L,cur);if(p)body.querySelector('#mgJL').innerHTML=joinRows(p,L)}
  else if(/^mg_(cc|li)$/.test(e.target.id)){const k=e.target.id.slice(3);nameTyped(k,e.target.value);suggest(k)}
 });
 el.addEventListener('change',e=>{
  if(e.target.dataset.own!=null){const box=e.target.closest('.mgwho');box.querySelector('[data-a="own"]').disabled=!box.querySelector('[data-own]:checked');return}
  else if(e.target.id==='mgJump'){if(e.target.value!==''){const i=+e.target.value;e.target.blur();jump(i)}}
  else if(/^mg_(cc|li)me$/.test(e.target.id))typed[e.target.id.slice(3,5)].mine=e.target.checked;
  else if(/^mg_(cc|li)n$/.test(e.target.id))typed[e.target.id.slice(3,5)].n=e.target.value;
 });
 const prevBack=window.__back;
 window.__back=()=>{
  if(!el.hidden){if(pick!==null||prm){pick=null;prm=null;render()}else if(cur)goBack();else if(tab!=='list'){tab='list';rewind();render()}else hide();return true}
  const wasOn=typeof RV!=='undefined'&&RV.on,r=prevBack?prevBack():false;
  if(wasOn&&!RV.on)back();
  return r;
 };
 document.addEventListener('keydown',e=>{if(!el.hidden){e.stopImmediatePropagation();if(e.key==='Escape')hide()}},true);
 const lib=document.getElementById('mgOpen');if(lib)lib.onclick=()=>show();
 GDB.onChange(()=>{if(!Online.busy){if(tab!=='imp')render()}});
 NewGames.onChange(paintNew);
 /* opening the Players tab looks too */
 el.querySelector('#mgTabs').addEventListener('click',e=>{const b=e.target.closest('[data-t="players"]');if(b)NewGames.check()});
 AN.onChange(progress);
 migrate().then(()=>{Players.upgrade(GDB.all());AN.start();render()});
 /* press and hold (js/hold.js): what can be done with the player or the game under the finger */
 function held(b){
  if(prm||pick!==null)return null;
  const row=b.closest('.mgrow');
  if(row){
   const id=+row.dataset.id,g=games().find(x=>x.id===id);if(!g)return null;
   const t=b.querySelector('.mgvs'),you=cur?g.you:'';
   return{title:(t?t.textContent:b.textContent).replace(/\s+/g,' ').trim(),items:[
    {label:tr('Review'),icon:'chart',run:()=>open(id,0,you)},
    {label:tr('Select games'),icon:'check',run:()=>{pickWhy='sel';pick=new Set([id]);render()}},
    {label:tr('Delete this game'),icon:'trash',danger:true,confirm:tr('Tap again to delete'),run:()=>GDB.remove([id]).then(render)}]};
  }
  const opponent=b.dataset.opp!=null,name=opponent?b.dataset.opp:b.dataset.pl,L=players(),q=name!=null&&Players.find(L,name);
  if(!q)return null;
  const n=Players.removal([q],L).ids.length,items=[{label:tr('Games and stats'),icon:'chart',run:()=>{last='';enter(name,opponent?cur:undefined)}}];
  if(!q.listed)items.push({label:tr('Add to players'),icon:'plus',run:()=>{Players.follow([q.name]);render()}});
  if(!opponent&&q.listed&&tab==='players'&&!cur)items.push({label:tr('Select players'),icon:'check',run:()=>{prm=new Set([name]);render()}});
  if(q.owner&&!q.me&&!q.accounts.length)items.push({label:tr('Remove from players'),icon:'x',run:()=>{Players.unfollow(q.keys);render()}});
  if(n)items.push({label:tr('Delete their games ({n})',{n}),icon:'trash',danger:true,confirm:tr('Tap again to remove'),run:()=>{if(opponent){removePlayers([q],L)}else{if(cur)leave();removePlayers([q],L)}}});
  return{title:q.name,sub:I18N.tn(q.games.length,'{n} game','{n} games'),items};
 }
 return{show,hide,open,played,imported,deleted,render,held,get on(){return!el.hidden}};
})();
