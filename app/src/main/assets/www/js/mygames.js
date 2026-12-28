/* My games: the screen for every classical game on the phone. Games (the list, newest first), Players (players.js: the
   players whose games were imported, each with their games, stats and opponents), Stats (yours, gamestats.js) and Import
   (chess.com, Lichess, PGN files, your names and the analysis settings). Games are analysed only when asked (analyser.js),
   and each request has a Stop button at the top. Opening a game puts it on the board in Game review with its analysis.
   Loaded after gamedb.js, players.js, online.js, analyser.js and gamestats.js. */
const MG=(()=>{
 const R=document.documentElement,el=document.createElement('div');
 el.id='mg';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-labelledby','mgT');el.hidden=true;
 el.innerHTML='<div class="mgh"><h2 id="mgT">My games</h2><button id="mgX" aria-label="Close my games">Close</button></div>'+
  '<div class="sg" id="mgTabs" role="tablist"><button data-t="list">Games</button><button data-t="players">Players</button><button data-t="stats">My stats</button><button data-t="imp">Import</button></div>'+
  '<div id="mgJ"></div><div id="mgB"></div>';
 document.body.appendChild(el);I18N.watch(el);
 const $=s=>el.querySelector(s),body=$('#mgB');
 const esc=t=>String(t==null?'':t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 let tab='list',shown=40,ret=false,msg='',last='';
 /* cur: a name of the player whose page is open; sub: their games, stats or opponents; pq: the search among players;
    from: the player whose opponent this page is; pick: the games ticked for analysis, null when not choosing */
 let cur='',sub='games',pq='',pshown=60,from='',pick=null,oshown=60;
 const blank=()=>({q:'',color:'',speed:'',src:'',days:0,res:'',order:'new',opening:''});
 let F=blank(),mainF=null;
 const SRC={app:'This app',chesscom:'chess.com',lichess:'Lichess',pgn:'PGN file'},SPEED={bullet:'Bullet',blitz:'Blitz',rapid:'Rapid',classical:'Classical',daily:'Daily',other:'No clock'};
 const HOW={mate:'Checkmate',resign:'Resignation',time:'Time',abandoned:'Abandoned',stalemate:'Stalemate',repetition:'Repetition',agreed:'Agreement',material:'Too little material',fifty:'Fifty-move rule',other:'Other'};
 const when=d=>d?new Date(d).toLocaleDateString(I18N.locale,{day:'numeric',month:'short',year:'numeric'}):'';
 const pct=v=>v==null?'\u2013':Math.round(v)+(I18N.fr?'\u00a0%':'%');

 /* ───── the list ───── */
 const who=g=>g.you?tr('vs')+' '+((g.you==='w'?g.b:g.w)||'?')+((g.you==='w'?g.be:g.we)?' ('+(g.you==='w'?g.be:g.we)+')':''):(g.w||'?')+' \u2013 '+(g.b||'?');
 function badge(g){
  if(g.res==='*')return'<b class="mgr">\u2026</b>';
  if(!g.you)return'<b class="mgr">'+(g.res==='1/2-1/2'?'\u00bd':g.res)+'</b>';
  const r=GameStats.resultOf(g);return'<b class="mgr '+r+'">'+{w:'Won',d:'Draw',l:'Lost'}[r]+'</b>';
 }
 /* a game that can still be asked for */
 const askable=g=>AN.wants(g)&&!g.lev&&!AN.queued(g.id);
 function row(g){
  const i=g.you==='b'?1:0,a=g.st?g.you?pct(g.st.acc[i]):pct(g.st.acc[0])+' / '+pct(g.st.acc[1]):(g.fail||0)>1?tr('no analysis'):AN.queued(g.id)?tr('waiting'):tr('not analysed');
  const choose=pick!==null,on=choose&&pick.has(g.id);
  return'<div class="mgrow" data-id="'+g.id+'"><button class="mgo'+(on?' on':'')+'"'+(choose?' aria-pressed="'+on+'"'+(askable(g)?'':' disabled'):'')+'>'+(choose?'<span class="mgtick" aria-hidden="true">'+(on?'\u2713':'')+'</span>':'')+badge(g)+'<span class="mgm"><b>'+esc(who(g))+'</b><small>'+esc([tr(SPEED[g.speed]||''),when(g.date),tr(SRC[g.src])].filter(Boolean).join(' \u00b7 '))+'</small>'+
   (g.op?'<small>'+esc(I18N.opening(g.op))+'</small>':'')+'</span><span class="mga"><b>'+a+'</b>'+(g.st?'<small>accuracy</small>':'')+'</span></button>'+(choose?'':'<button class="mgd" aria-label="Delete this game">\u2715</button>')+'</div>';
 }
 /* the players, worked out once for each redraw or tap (fresh() forgets them) */
 let memo=null;
 const players=()=>memo||(memo=Players.list(GDB.all())),fresh=()=>{memo=null};
 const player=()=>tab==='players'&&cur?Players.find(players(),cur):null;
 const games=()=>{const p=player();return p?p.games:GDB.all()};
 function matching(){
  const q=F.q.trim().toLowerCase();
  /* newest first, unless asked the other way; games with no date come last either way */
  const way=F.order==='old'?-1:1;
  return GameStats.filter(games(),F).filter(g=>!q||(g.w+' '+g.b+' '+g.op+' '+g.eco).toLowerCase().includes(q)).sort((a,b)=>!a.date-!b.date||way*(b.date-a.date||b.id-a.id));
 }
 function chooser(id,value,opts,label){return'<select data-f="'+id+'" aria-label="'+label+'">'+opts.map(([v,t])=>'<option value="'+v+'"'+(String(value)===String(v)?' selected':'')+'>'+t+'</option>').join('')+'</select>'}
 /* the years there are games from, newest first */
 function years(){
  const Y=new Set(games().map(GameStats.yearOf).filter(Boolean)),set=/^y(\d{4})$/.exec(F.days);if(set)Y.add(+set[1]);
  return[...Y].sort((a,b)=>b-a).map(y=>['y'+y,tr('In {y}',{y})]);
 }
 /* list: the filters of a list of games, which can also be sorted and filtered by result */
 const filters=list=>'<div class="mgf">'+chooser('color',F.color,[['','Both colours'],['w','As White'],['b','As Black']],'Colour')+
  chooser('speed',F.speed,[['','All speeds'],...Object.entries(SPEED)],'Speed')+chooser('src',F.src,[['','All sources'],...Object.entries(SRC)],'Source')+
  chooser('days',F.days,[[0,'All time'],[30,'Last 30 days'],[90,'Last 3 months'],[365,'Last 12 months'],...years()],'Period')+
  (list?chooser('res',F.res,[['','All results'],['w',I18N.fr?'Gagnées':'Won'],['d',I18N.fr?'Nulles':'Drawn'],['l',I18N.fr?'Perdues':'Lost']],'Result')+chooser('order',F.order,[['new','Newest first'],['old','Oldest first']],'Order'):'')+'</div>';
 /* ───── analysis: asked for, watched and stopped ───── */
 const span=secs=>secs<60?tr('under a minute'):secs<5400?Math.round(secs/60)+' min':Math.round(secs/3600)+' h';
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
   '</div><div class="row"><button data-a="own">Add the ticked players</button><button data-a="ownnone">None of them</button></div></div>';
 }
 function listHTML(){
  if(!GDB.all().length)return'<div class="mge"><p>No games yet.</p><p>Bring games in from chess.com, Lichess or a PGN file. Games you finish here are added by themselves.</p><button class="go" data-a="imp">Import games</button></div>';
  return'<input id="mgQ" type="search" placeholder="Search a player or an opening" aria-label="Search" value="'+esc(F.q)+'">'+filters(true)+
   (F.opening?'<div class="mgs">Opening: <b>'+esc(F.opening)+'</b> <button class="lnk" data-a="noop">Show all</button></div>':'')+'<div id="mgL">'+rowsHTML()+'</div>';
 }
 function rowsHTML(){
  const L=matching();let at=null;
  /* while choosing: what is ticked, and what to do with it */
  const bar=pick===null?'':'<div class="row mgup mgpick"><button data-a="pall">'+tr('Select all ({n})',{n:L.filter(askable).length})+'</button><button data-a="pgo"'+(pick.size?'':' disabled')+'>'+tr('Analyse selected ({n})',{n:pick.size})+'</button><button data-a="pcancel">Cancel</button></div>';
  /* a heading wherever the month changes */
  const month=g=>{const m=g.date?new Date(g.date).toLocaleDateString(I18N.locale,{month:'long',year:'numeric'}):tr('No date');return m===at?'':'<h3 class="mgmonth">'+(at=m)+'</h3>'};
  return bar+(L.length?'<div class="cap">'+I18N.tn(L.length,'{n} game','{n} games')+'</div>':'<div class="cap">No game matches.</div>')+L.slice(0,shown).map(g=>month(g)+row(g)).join('')+
   (L.length>shown?'<button class="go" data-a="more">Show more</button>':'');
 }

 /* ───── stats ───── */
 const record=t=>'<span class="mgwdl"><i class="w" style="width:'+(t.n?100*t.w/t.n:0)+'%"></i><i class="d" style="width:'+(t.n?100*t.d/t.n:0)+'%"></i><i class="l" style="width:'+(t.n?100*t.l/t.n:0)+'%"></i></span>';
 const line=(name,t,attr)=>'<'+(attr?'button '+attr:'div')+' class="mgt"><span class="mgn">'+esc(name)+'<small>'+I18N.tn(t.n,'{n} game','{n} games')+' \u00b7 '+tr('{w}W {d}D {l}L',{w:t.w,d:t.d,l:t.l})+(t.acc!=null?tr(' · accuracy ')+pct(t.acc):'')+'</small>'+record(t)+'</span><b>'+pct(t.score)+'</b></'+(attr?'button':'div')+'>';
 const card=(title,inner,note)=>'<div class="mgc"><h3>'+title+'</h3>'+inner+(note?'<p class="dim">'+note+'</p>':'')+'</div>';
 function spark(points){
  if(points.length<2)return'';
  const v=points.map(p=>p[1]),lo=Math.min(...v),hi=Math.max(...v),W=100,H=28,t0=points[0][0],dt=points[points.length-1][0]-t0||1;
  return'<svg class="mgsp" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none" aria-hidden="true"><polyline fill="none" stroke="currentColor" stroke-width="1.5" vector-effect="non-scaling-stroke" points="'+points.map(p=>((p[0]-t0)/dt*W).toFixed(1)+','+(H-2-(hi>lo?(p[1]-lo)/(hi-lo):.5)*(H-4)).toFixed(1)).join(' ')+'"/></svg>';
 }
 /* them: nothing for your own stats, else the stats are another player's */
 function statsHTML(them){
  const all=games(),s=(you,they)=>them?they:you;
  if(!them&&!all.some(g=>g.you))return'<div class="mge"><p>No games of yours yet.</p><p>Import your games, or finish one here against the computer. For PGN files, tell the app your name under Import. Other players\u2019 stats are under Players.</p><button class="go" data-a="imp">Import games</button></div>';
  /* the result chosen on the list of games would make nonsense of the stats */
  const S=GameStats.compute(GameStats.filter(all,{...F,res:''}),!!them),T=S.total;
  const byId=new Map(all.map(g=>[g.id,g]));
  /* a player's page already offers the analysis above */
  let h=(tab==='stats'?'<div id="mgO">'+offerHTML(me())+'</div>':'')+filters();
  if(!T.n)return h+'<div class="cap">'+s(tr('No finished game of yours matches these filters.'),tr('No finished game of theirs matches these filters.'))+'</div>';
  h+=card('Results',line('All games',T)+line('As White',S.byColor.w)+line('As Black',S.byColor.b),'The percentage is your score: a win counts 1, a draw a half.');
  const ins=S.insights,list=L=>'<ul>'+L.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>';
  h+=card('Strengths',ins.good.length?list(ins.good):'<p class="dim">'+(S.analysed<5?'Shown once a few games are analysed.':'Nothing stands out yet.')+'</p>')+
   card('To work on',ins.bad.length?list(ins.bad):'<p class="dim">'+(S.analysed<5?'Shown once a few games are analysed.':'Nothing stands out yet.')+'</p>');
  if(S.analysed){
   h+=card('Accuracy by phase','<div class="mgtab"><span></span><b>Accuracy</b><b>Mistakes a game</b><b>Blunders a game</b>'+S.phases.map((p,i)=>'<span>'+Phases.NAMES[i]+'</span><b>'+pct(p.acc)+'</b><b>'+(p.games?(p.mist/p.games).toFixed(1):'\u2013')+'</b><b>'+(p.games?(p.blun/p.games).toFixed(1):'\u2013')+'</b>').join('')+'</div>',
    I18N.tn(S.analysed,'From {n} analysed game.','From {n} analysed games.')+' '+tr('Accuracy here is always the average of each move’s 103.17 × e^(−0.04354 × L) − 3.17, from 0 to 100, where L is the win chance the move gave away on Lichess’s curve. The accuracy selector in Game review does not change these figures.'));
   const K=Phases.KINDS.filter(([k])=>S.kinds[k]);
   if(K.length)h+=card('What goes wrong',K.map(([k,label])=>{const x=S.kinds[k];return'<details class="mgk"><summary><span>'+tr(label)+'</span><b>'+x.n+'</b><small>'+tr('in {p} of games',{p:pct(100*x.games/S.analysed)})+'</small></summary>'+
    (x.ex.length?'<div class="mgex">'+x.ex.slice().reverse().map(e=>{const g=byId.get(e.id);return g?'<button class="km" data-g="'+e.id+'" data-p="'+(e.j+1)+'">'+esc(who(g))+tr(', move {n}',{n:(e.j>>1)+1})+'</button>':''}).join('')+'</div>':'')+'</details>'}).join('')+
    (S.lowClock?'<p class="dim">'+s(I18N.tn(S.lowClock,'{n} mistake was made with under a tenth of your time left.','{n} mistakes were made with under a tenth of your time left.'),I18N.tn(S.lowClock,'{n} mistake was made with under a tenth of their time left.','{n} mistakes were made with under a tenth of their time left.'))+'</p>':''),s(tr('Tap a line for examples from your games.'),tr('Tap a line for examples from their games.')));
   const c=S.convert,v=S.save;
   if(c.n||v.n)h+=card('Winning and losing positions',(c.n?'<p>'+(I18N.fr?'Position clairement gagnante dans <b>'+c.n+'</b> partie'+(c.n<2?'':'s')+'\u00a0: '+s('vous en avez','ce joueur en a')+' gagné <b>'+pct(100*c.won/c.n)+'</b>.':'Clearly winning in <b>'+c.n+'</b> game'+(c.n===1?'':'s')+': '+s('you','they')+' won <b>'+pct(100*c.won/c.n)+'</b>.')+'</p>':'')+(v.n?'<p>'+(I18N.fr?'Position clairement perdante dans <b>'+v.n+'</b> partie'+(v.n<2?'':'s')+'\u00a0: '+s('vous en avez','ce joueur en a')+' sauvé <b>'+pct(100*v.saved/v.n)+'</b> (nulle ou victoire).':'Clearly lost in <b>'+v.n+'</b> game'+(v.n===1?'':'s')+': '+s('you','they')+' saved <b>'+pct(100*v.saved/v.n)+'</b> with a draw or a win.')+'</p>':''));
  }
  for(const col of['w','b']){
   const L=S.openings[col].slice(0,8);
   if(L.length)h+=card(I18N.fr?s('Vos','Ses')+' ouvertures avec les '+(col==='w'?'Blancs':'Noirs'):s('Your','Their')+' openings as '+(col==='w'?'White':'Black'),L.map(o=>line(I18N.opening(o.name),o,'data-op="'+esc(o.name)+'" data-c="'+col+'"')).join(''));
  }
  const how=(r,title)=>{const e=Object.entries(S.ends[r]).sort((a,b)=>b[1]-a[1]),n=T[r];return n?'<p><b>'+title+' '+n+'</b><br><span class="dim">'+e.map(([k,v])=>tr(HOW[k]||k)+' '+pct(100*v/n)).join(' \u00b7 ')+'</span></p>':''};
  h+=card('How games end',how('w',I18N.fr?'Victoires':'Won')+how('l',I18N.fr?'Défaites':'Lost')+how('d',I18N.fr?'Nulles':'Drawn'));
  h+=card('By speed',Object.entries(S.bySpeed).sort((a,b)=>b[1].n-a[1].n).map(([k,t])=>line(SPEED[k]||k,t)).join(''));
  const rk=Object.entries(S.ratings);
  if(rk.length)h+=card('Rating',rk.sort((a,b)=>b[1].length-a[1].length).slice(0,4).map(([k,p])=>{const[src,sp]=k.split(' '),now=p[p.length-1][1],d=now-p[0][1];return'<div class="mgrt"><span>'+tr(SRC[src])+' '+tr(SPEED[sp]||sp).toLowerCase()+'<small>'+tr('{d} over {n} games',{d:(d>0?'+':'')+d,n:p.length})+'</small></span>'+spark(p)+'<b>'+now+'</b></div>'}).join(''));
  return h;
 }

 /* ───── players: the ones whose games were asked for, each with their games, stats and opponents ───── */
 const matchP=L=>{const q=pq.trim().toLowerCase();return L.filter(p=>p.listed&&(!q||p.names.concat(p.me?['you']:[]).some(n=>n.toLowerCase().includes(q))))};
 function playerRows(L){
  const M=matchP(L);
  return(M.length?'<div class="cap">'+I18N.tn(M.length,'{n} player','{n} players')+'</div>':'<div class="cap">No player has that name.</div>')+
   (M.length?'<div class="mgc">'+M.slice(0,pshown).map(p=>{const n=p.w+p.d+p.l;
    return'<button class="mgt mgp" data-pl="'+esc(p.name)+'"><span class="mgn">'+esc(p.name+(p.me&&p.name!=='You'?tr(' (you)'):''))+'<small>'+(p.names.length>1?tr('also')+' '+esc(p.names.slice(1,3).join(', '))+' \u00b7 ':'')+I18N.tn(p.n,'{n} game','{n} games')+' \u00b7 '+tr('{w}W {d}D {l}L',{w:p.w,d:p.d,l:p.l})+(p.acc!=null?tr(' · accuracy ')+pct(p.acc):'')+'</small>'+record({n,w:p.w,d:p.d,l:p.l})+'</span><b>'+(n?pct(100*(p.w+p.d/2)/n):'')+'</b></button>'}).join('')+'</div>':'')+
   (M.length>pshown?'<button class="go" data-a="pmore">Show more</button>':'');
 }
 /* somebody in the games who is not listed can be listed by hand */
 function addHTML(L){
  const others=L.filter(p=>!p.listed).sort((a,b)=>b.n-a.n||a.name.localeCompare(b.name)).slice(0,500);
  return others.length?'<details class="mgc mgman"><summary>Add a player from your games</summary><select id="mgAdd" aria-label="Add a player from your games"><option value="">Choose a name\u2026</option>'+
   others.map(q=>'<option value="'+esc(q.name)+'">'+esc(q.name)+' \u00b7 '+q.n+'</option>').join('')+'</select></details>':'';
 }
 function playersHTML(L){
  if(!L.some(p=>p.listed))return whoseHTML()+'<div class="mge"><p>No players yet.</p><p>Import a player by username from chess.com or Lichess, or your PGN file. Their opponents are listed under them.</p><button class="go" data-a="imp">Import games</button></div>'+addHTML(L);
  return whoseHTML()+'<input id="mgPQ" type="search" placeholder="Search a username or a name" aria-label="Search players" value="'+esc(pq)+'"><div id="mgPL">'+playerRows(L)+'</div>'+addHTML(L);
 }
 /* a player's opponents, with their results against each */
 function oppHTML(p,L){
  const O=Players.opponents(p,L),G=new Map(p.games.map(g=>[g.id,g]));
  if(!O.length)return'<div class="cap">No opponents yet.</div>';
  return'<div class="cap">'+I18N.tn(O.length,'{n} opponent','{n} opponents')+'</div><div class="mgc">'+O.slice(0,oshown).map(o=>{
   const n=o.w+o.d+o.l,todo=o.ids.filter(id=>askable(G.get(id))).length;
   return'<div class="mgopp"><button class="mgt mgp" data-opp="'+esc(o.name)+'"><span class="mgn">'+esc(o.name)+'<small>'+I18N.tn(o.n,'{n} game','{n} games')+' \u00b7 '+tr('{w}W {d}D {l}L',{w:o.w,d:o.d,l:o.l})+'</small>'+record({n,w:o.w,d:o.d,l:o.l})+'</span></button>'+
    (todo?'<button data-vs="'+esc(o.name)+'" aria-label="'+esc(tr('Analyse the games against {x}',{x:o.name}))+'">'+tr('Analyse ({n})',{n:todo})+'</button>':'')+'</div>';
  }).join('')+'</div>'+(O.length>oshown?'<button class="go" data-a="omore">Show more</button>':'');
 }
 const SITE={cc:'chess.com',li:'Lichess'};
 function playerHTML(p,L){
  const others=L.filter(q=>q.name!==p.name||q.me!==p.me).sort((a,b)=>b.me-a.me||a.name.localeCompare(b.name));
  const tabs=[['games','Games'],['stats','Stats'],['opp','Opponents']];
  return'<button class="lnk" data-a="plist">\u2039 '+(from?esc(from):tr('All players'))+'</button><h3 class="mgpn">'+esc(p.name)+(p.me&&p.name!=='You'?tr(' (you)'):'')+'</h3>'+
   (p.listed?'':'<p class="dim">Not one of your players.</p><div class="row mgup"><button data-a="follow">Add to players</button></div>')+
   (p.names.length>1?'<p class="dim">'+tr('Also:')+' '+esc(p.names.slice(1).join(', '))+'</p>':'')+
   '<div class="mgs" id="mgM" role="status">'+esc(msg)+(Online.busy?' <button class="lnk" data-a="stop">Stop</button>':'')+'</div>'+
   (p.accounts.length?'<div class="row mgup">'+p.accounts.map(a=>'<button data-a="upd" data-k="'+a.k+'" data-u="'+esc(a.u)+'"'+(Online.busy?' disabled':'')+'>'+tr('New games from {site}',{site:SITE[a.k]})+(p.accounts.filter(x=>x.k===a.k).length>1?' ('+esc(a.u)+')':'')+'</button>').join('')+'</div>':'')+
   '<details class="mgc mgman"><summary>Names of this player</summary>'+
   '<p class="dim">Join the usernames of one person, so their games and stats are counted together.</p>'+
   (others.length?'<select id="mgJoin" aria-label="Add another name of this player"><option value="">Same person as\u2026</option>'+others.map(q=>'<option value="'+esc(q.name)+'">'+esc(q.name)+(q.me?tr(' (you)'):'')+' \u00b7 '+q.n+'</option>').join('')+'</select>':'')+
   (p.names.length>1?'<div class="mgex">'+p.names.map(n=>'<button class="km" data-split="'+esc(n)+'">'+tr('Separate {x}',{x:esc(n)})+'</button>').join('')+'</div>':'')+
   '<div class="row">'+(p.me?(Players.known()?'<button data-a="pnotme">This is not me</button>':''):'<button data-a="pme">This is me</button>')+
   (p.owner&&!p.me&&!p.accounts.length?'<button data-a="unfollow">Remove from players</button>':'')+'</div></details>'+
   '<div id="mgO">'+(pick===null?offerHTML(p):'')+'</div>'+
   '<div class="sg mgsub" role="tablist">'+tabs.map(([k,v])=>'<button data-sub="'+k+'" class="'+(sub===k?'on':'')+'" aria-selected="'+(sub===k)+'">'+v+'</button>').join('')+'</div>'+
   (sub==='stats'?statsHTML(p.me?'':p.name):sub==='opp'?oppHTML(p,L):'<input id="mgQ" type="search" placeholder="Search an opponent or an opening" aria-label="Search" value="'+esc(F.q)+'">'+filters(true)+
    (F.opening?'<div class="mgs">Opening: <b>'+esc(F.opening)+'</b> <button class="lnk" data-a="noop">Show all</button></div>':'')+'<div id="mgL">'+rowsHTML()+'</div>');
 }
 /* a player's page has its own filters; the ones of the other tabs are put back on leaving it */
 function enter(name,parent){
  if(!mainF)mainF=F;
  F=blank();cur=name;from=parent||'';tab='players';sub='games';shown=40;oshown=60;pick=null;msg='';fresh();
  el.scrollTop=0;render();
 }
 function leave(){
  if(mainF){F=mainF;mainF=null}
  cur='';from='';pick=null;msg='';shown=40;
 }
 /* after the names changed: work out your side again and show the player that has this name now */
 async function renamed(name){
  await GDB.retag();cur=name;from='';pick=null;fresh();
  const p=player();if(p)cur=p.name;render();
 }

 /* ───── import and settings ───── */
 const maxSel=id=>'<select id="'+id+'" aria-label="How many games"><option value="100">Latest 100</option><option value="500" selected>Latest 500</option><option value="2000">Latest 2000</option><option value="0">All games</option></select>';
 /* whose the typed username is: yours if it is one of yours, or if the app knows none of yours yet */
 const looksMine=u=>!Players.known()||!!u&&Players.isMine(u);
 const saidNo=()=>{try{return localStorage.getItem('cos_noguess')||''}catch(e){return''}};
 function impHTML(){
  const me=GDB.me(),a=AN.settings(),guess=Players.known()?'':GDB.guessName(),dis=Online.busy?' disabled':'';
  const site=(k,name,v)=>'<div class="mgc"><h3>'+name+'</h3><input id="mg_'+k+'" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="'+tr('Any player’s {site} username',{site:name})+'" aria-label="'+tr('{site} username',{site:name})+'" value="'+esc(v)+'">'+
   '<label class="mgme"><input type="checkbox" id="mg_'+k+'me"'+(looksMine(v)?' checked':'')+'> This is my account</label>'+
   '<div class="row">'+maxSel('mg_'+k+'n')+'<button data-a="'+k+'"'+dis+'>Import</button></div></div>';
  const got=last&&!Online.busy?Players.find(players(),last):null;
  return'<div class="mgs" id="mgM" role="status">'+esc(msg)+(Online.busy?' <button class="lnk" data-a="stop">Stop</button>':'')+'</div>'+
   (got?'<button class="go" data-pl="'+esc(got.name)+'">'+tr('See the games and stats of {x}',{x:esc(got.name)})+'</button><div id="mgO">'+offerHTML(got)+'</div>':'')+(Online.busy?'':whoseHTML())+
   (guess&&guess!==saidNo()?'<div class="mgc"><p>Most of these games are by <b>'+esc(guess)+'</b>. Is that you?</p><div class="row"><button data-a="isme" data-n="'+esc(guess)+'">Yes, that is me</button><button data-a="notme" data-n="'+esc(guess)+'">No</button></div></div>':'')+
   site('cc','chess.com',me.cc)+site('li','Lichess',me.li)+
   '<div class="mgc"><h3>PGN file</h3><p class="dim">A .pgn file of any size, or a .zip of them.</p><div class="row"><button data-a="file"'+dis+'>Choose a file</button></div><input id="mgFile" type="file" accept=".pgn,.txt" hidden></div>'+
   '<div class="mgc"><h3>Your names</h3><p class="dim">Your usernames and your name as PGN files write it, separated by commas. This is how the app knows which games are yours.</p><input id="mg_names" type="text" autocomplete="off" spellcheck="false" aria-label="Your names" value="'+esc([...new Set([...me.names,me.cc,me.li].filter(Boolean))].join(', '))+'"><div class="row"><button data-a="names">Save</button></div></div>'+
   '<div class="mgc"><h3>Analysis</h3><p class="dim">Stockfish analyses only the games you ask for, while the app is open. It pauses when the battery is low.</p><div class="list">'+
   '<button data-a="an_q"><span>Depth</span><b class="sw on">'+(a.q==='quick'?'Quick':'Better, slower')+'</b></button>'+
   '<button data-a="an_c"><span>Only while charging</span><b class="sw'+(a.charging?' on':'')+'">'+(a.charging?'On':'Off')+'</b></button></div></div>';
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
  const open=[...body.querySelectorAll('.mgk[open] summary span')].map(x=>x.textContent),man=!!body.querySelector('.mgman[open]');
  body.innerHTML=tab==='list'?listHTML():tab==='players'?pageHTML():tab==='stats'?statsHTML():impHTML();
  drawJobs();
  for(const d of body.querySelectorAll('.mgk'))if(open.includes(d.querySelector('summary span').textContent))d.open=true;
  const m=body.querySelector('.mgman');if(m&&man)m.open=true;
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
  const o=body.querySelector('#mgO');
  if(o){const p=tab==='players'?player():tab==='stats'?me():Players.find(players(),last),h=pick===null?offerHTML(p):'';if(h!==o._h){o._h=h;o.innerHTML=h}}
  const l=body.querySelector('#mgL');if(l)l.innerHTML=rowsHTML();
 }
 function show(t){
  if(typeof HOME!=='undefined'&&HOME.on)HOME.hide();
  if(typeof closeMenu==='function')closeMenu();
  if(t){tab=t;if(cur)leave();pick=null}ret=false;el.hidden=false;R.classList.add('mg');
  GDB.ready().then(render);render();
 }
 function hide(){el.hidden=true;R.classList.remove('mg');if(typeof tk!=='undefined')tk=Date.now()}

 /* ───── a game on the board ───── */
 async function open(id,ply,side){
  const g=GDB.get(id);if(!g)return false;
  const an=await GDB.getAn(id);
  leaveScreens();
  const kept=shelveGame();if(kept===null){msg=FULL;show('imp');return false}
  setWorld('flat');mode='flat';vsAI=false;tc=0;newGame(g.fen0);
  let list;try{let st=s;list=g.uci.split(' ').map(u=>{const m=GDB.fromUci(st,u);st=apply(st,m);return{fx:m.fx,fy:m.fy,tx:m.tx,ty:m.ty,pr:m.pr}})}catch(e){list=null}
  if(!list||!replayMoves(list)){newGame();return false}
  PNAMES=pgnPlayers({White:g.w,Black:g.b,WhiteElo:g.we,BlackElo:g.be});
  archived=true;curArchId=null;curDb=id;sel=null;ANIM=null;FXL=[];mf=(side||g.you)==='b';tk=Date.now();
  status();
  if(!over&&g.res!=='*')end(g.res==='1-0'?'White wins':g.res==='0-1'?'Black wins':'Draw',true);
  saveGame();hide();
  /* the analysis already made: a Stockfish review opens at once */
  if(an&&an.pos.length===list.length+1){RV.gid=sans.join(' ')+'|'+mode+'|'+startFen;RV.cache={['sfq'+RV.q]:AN.toReview(an.pos)};RV.resume=null}
  openReview();ret=RV.on;
  if(ply&&RV.on){const go=()=>{if(!RV.on||curDb!==id)return;if(!RV.data)return setTimeout(go,200);rvStage('walk');viewTo(ply)};go()}
  return true;
 }
 /* the review was closed by hand: back to where the game was picked */
 function back(){if(RV.on)return;if(ret){ret=false;show()}}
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

 /* ───── taps ───── */
 el.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  fresh();
  if(b.id==='mgX')return hide();
  if(b.dataset.t){if(cur)leave();pick=null;if(b.dataset.t!=='imp')last='';tab=b.dataset.t;shown=40;pshown=60;el.scrollTop=0;return render()}
  if(b.dataset.pl!=null){last='';return enter(b.dataset.pl)}
  if(b.dataset.opp!=null)return enter(b.dataset.opp,cur);
  if(b.dataset.vs!=null){const p=player();if(!p)return;const o=Players.opponents(p,players()).find(x=>x.name===b.dataset.vs);if(o){ask(p,o.ids,o.name);render()}return}
  if(b.dataset.sub){sub=b.dataset.sub;pick=null;return render()}
  if(b.dataset.a==='jstop'){AN.stop(b.dataset.k);return render()}
  if(/^an_(all|pick|later)$/.test(b.dataset.a)){
   const who=b.closest('[data-who]'),p=who&&Players.find(players(),who.dataset.who);if(!p)return;
   Players.setOffered(p);
   if(b.dataset.a==='an_all')ask(p,p.games.map(g=>g.id));
   if(b.dataset.a==='an_pick'){last='';if(tab!=='players'||!cur)enter(p.name);sub='games';pick=new Set()}
   return render();
  }
  if(b.dataset.split!=null){const p=player();if(!p)return;const rest=p.names.find(n=>n!==b.dataset.split)||'';Players.split(p,b.dataset.split);return renamed(rest)}
  const side=id=>{const g=games().find(x=>x.id===id);return g&&cur?g.you:''};
  const row=b.closest('.mgrow');
  if(row){
   const id=+row.dataset.id;
   if(pick!==null){pick.has(id)?pick.delete(id):pick.add(id);body.querySelector('#mgL').innerHTML=rowsHTML();return}
   if(b.classList.contains('mgd'))return arm(b,'Delete?',()=>GDB.remove([id]).then(render));
   return guardGo(b,()=>open(id,0,side(id)));
  }
  if(b.dataset.g)return guardGo(b,()=>open(+b.dataset.g,+b.dataset.p,side(+b.dataset.g)));
  if(b.dataset.op!=null){F.opening=b.dataset.op;F.color=b.dataset.c;F.q='';F.res='';pick=null;if(cur)sub='games';else tab='list';shown=40;el.scrollTop=0;return render()}
  const a=b.dataset.a;
  if(a==='imp'){tab='imp';render()}
  else if(a==='more'){shown+=60;body.querySelector('#mgL').innerHTML=rowsHTML()}
  else if(a==='noop'){F.opening='';F.color='';render()}
  else if(a==='cc'||a==='li'){
   const u=body.querySelector('#mg_'+a).value,n=+body.querySelector('#mg_'+a+'n').value,mine=body.querySelector('#mg_'+a+'me').checked;
   const go=()=>{if(Online.busy)return;msg='';last='';
    const run=Online.site(a,u,n,say,mine);
    finish(run.then(t=>{if(t&&(!t.error||t.added+t.dup))last=Online.cleanUser(u);return t}))};
   /* 2000 games or every game can be heavy: say so first (nothing to say when only the new ones are fetched) */
   if((n===0||n>=2000)&&Online.cleanUser(u)&&!Online.covered(a,u,n))
    Heavy.ask(n?tr('Import the latest {n} games?',{n}):tr('Import every game?'),tr('This can use a lot of data: roughly {size} for every 1,000 games. Use Wi-Fi if your mobile data is limited.',{size:tr('{n} MB',{n:3})}),tr('Import')).then(yes=>{if(yes)go()});
   else go();
  }
  else if(a==='upd'){const p=player();if(p){msg='';finish(Online.site(b.dataset.k,b.dataset.u,500,say,p.me?true:undefined))}}
  else if(a==='plist'){if(from)return enter(from);leave();el.scrollTop=0;render()}
  else if(a==='omore'){oshown+=100;render()}
  else if(a==='follow'){const p=player();if(p){Players.follow([p.name]);render()}}
  else if(a==='unfollow'){const p=player();if(p){Players.unfollow(p.keys);leave();render()}}
  else if(a==='own'){const names=[...body.querySelectorAll('[data-own]')].filter(x=>x.checked).map(x=>x.dataset.own);if(!names.length)return;Players.answer(names);fresh();if(names.length===1)return enter(names[0]);tab='players';render()}
  else if(a==='ownnone'){Players.answer([]);render()}
  else if(a==='pall'){for(const g of matching())if(askable(g))pick.add(g.id);body.querySelector('#mgL').innerHTML=rowsHTML()}
  else if(a==='pcancel'){pick=null;render()}
  else if(a==='pgo'){const p=player();if(p&&pick.size){ask(p,[...pick]);pick=null;render()}}
  else if(a==='pmore'){pshown+=100;body.querySelector('#mgPL').innerHTML=playerRows(players())}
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
  if(e.target.id==='mgQ'){F.q=e.target.value;shown=40;body.querySelector('#mgL').innerHTML=rowsHTML()}
  else if(e.target.id==='mgPQ'){pq=e.target.value;pshown=60;body.querySelector('#mgPL').innerHTML=playerRows(players())}
  /* the box follows the name typed, until it is touched */
  else if(/^mg_(cc|li)$/.test(e.target.id)){const c=body.querySelector('#'+e.target.id+'me');if(c&&!c.dataset.set)c.checked=looksMine(e.target.value.trim())}
 });
 el.addEventListener('change',e=>{
  const f=e.target.dataset.f;if(f){F[f]=f==='days'&&e.target.value[0]!=='y'?+e.target.value:e.target.value;shown=40;e.target.blur();render()}
  else if(e.target.type==='checkbox')e.target.dataset.set='1';
  else if(e.target.id==='mgAdd'&&e.target.value){const n=e.target.value;Players.follow([n]);e.target.blur();enter(n)}
  else if(e.target.id==='mgJoin'&&e.target.value){const L=players(),p=Players.find(L,cur),q=Players.find(L,e.target.value);if(p&&q){Players.join(p,q);e.target.blur();renamed(p.name)}}
 });
 const prevBack=window.__back;
 window.__back=()=>{
  if(!el.hidden){if(pick!==null){pick=null;render()}else if(cur){if(from)enter(from);else{leave();render()}}else if(tab!=='list'){tab='list';render()}else hide();return true}
  const wasOn=typeof RV!=='undefined'&&RV.on,r=prevBack?prevBack():false;
  if(wasOn&&!RV.on)back();
  return r;
 };
 document.addEventListener('keydown',e=>{if(!el.hidden){e.stopImmediatePropagation();if(e.key==='Escape')hide()}},true);
 const lib=document.getElementById('mgOpen');if(lib)lib.onclick=()=>show();
 GDB.onChange(()=>{if(!Online.busy){if(tab!=='imp')render()}});
 AN.onChange(progress);
 migrate().then(()=>{Players.upgrade(GDB.all());AN.start();render()});
 return{show,hide,open,played,imported,deleted,render,get on(){return!el.hidden}};
})();
