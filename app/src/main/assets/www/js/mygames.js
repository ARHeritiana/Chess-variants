/* My games: the screen for every classical game on the phone. Games (the list, newest first), Stats (gamestats.js) and
   Import (chess.com, Lichess, PGN files, your names and the analysis settings). Opening a game puts it on the board in
   Game review with its analysis. Loaded after gamedb.js, online.js, analyser.js and gamestats.js. */
const MG=(()=>{
 const R=document.documentElement,el=document.createElement('div');
 el.id='mg';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-labelledby','mgT');el.hidden=true;
 el.innerHTML='<div class="mgh"><h2 id="mgT">My games</h2><button id="mgX" aria-label="Close my games">Close</button></div>'+
  '<div class="sg" id="mgTabs" role="tablist"><button data-t="list">Games</button><button data-t="stats">Stats</button><button data-t="imp">Import</button></div>'+
  '<div id="mgB"></div>';
 document.body.appendChild(el);
 const $=s=>el.querySelector(s),body=$('#mgB');
 const esc=t=>String(t==null?'':t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 let tab='list',shown=40,ret=false,msg='',guessNo='';
 const F={q:'',color:'',speed:'',src:'',days:0,opening:''};
 const SRC={app:'This app',chesscom:'chess.com',lichess:'Lichess',pgn:'PGN file'},SPEED={bullet:'Bullet',blitz:'Blitz',rapid:'Rapid',classical:'Classical',daily:'Daily',other:'No clock'};
 const HOW={mate:'Checkmate',resign:'Resignation',time:'Time',abandoned:'Abandoned',stalemate:'Stalemate',repetition:'Repetition',agreed:'Agreement',material:'Too little material',fifty:'Fifty-move rule',other:'Other'};
 const when=d=>d?new Date(d).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'}):'';
 const pct=v=>v==null?'\u2013':Math.round(v)+'%';

 /* ───── the list ───── */
 const who=g=>g.you?'vs '+((g.you==='w'?g.b:g.w)||'?')+((g.you==='w'?g.be:g.we)?' ('+(g.you==='w'?g.be:g.we)+')':''):(g.w||'?')+' \u2013 '+(g.b||'?');
 function badge(g){
  if(g.res==='*')return'<b class="mgr">\u2026</b>';
  if(!g.you)return'<b class="mgr">'+(g.res==='1/2-1/2'?'\u00bd':g.res)+'</b>';
  const r=GameStats.resultOf(g);return'<b class="mgr '+r+'">'+{w:'Won',d:'Draw',l:'Lost'}[r]+'</b>';
 }
 function row(g){
  const i=g.you==='b'?1:0,a=g.st?g.you?pct(g.st.acc[i]):pct(g.st.acc[0])+' / '+pct(g.st.acc[1]):(g.fail||0)>1?'no analysis':'waiting';
  return'<div class="mgrow" data-id="'+g.id+'"><button class="mgo">'+badge(g)+'<span class="mgm"><b>'+esc(who(g))+'</b><small>'+esc([SPEED[g.speed]||'',when(g.date),SRC[g.src]].filter(Boolean).join(' \u00b7 '))+'</small>'+
   (g.op?'<small>'+esc(g.op)+'</small>':'')+'</span><span class="mga"><b>'+a+'</b>'+(g.st?'<small>accuracy</small>':'')+'</span></button><button class="mgd" aria-label="Delete this game">\u2715</button></div>';
 }
 function matching(){
  const q=F.q.trim().toLowerCase();
  return GameStats.filter(GDB.all(),F).filter(g=>!q||(g.w+' '+g.b+' '+g.op+' '+g.eco).toLowerCase().includes(q)).sort((a,b)=>b.date-a.date||b.id-a.id);
 }
 function chooser(id,value,opts,label){return'<select data-f="'+id+'" aria-label="'+label+'">'+opts.map(([v,t])=>'<option value="'+v+'"'+(String(value)===String(v)?' selected':'')+'>'+t+'</option>').join('')+'</select>'}
 const filters=()=>'<div class="mgf">'+chooser('color',F.color,[['','Both colours'],['w','As White'],['b','As Black']],'Colour')+
  chooser('speed',F.speed,[['','All speeds'],...Object.entries(SPEED)],'Speed')+chooser('src',F.src,[['','All sources'],...Object.entries(SRC)],'Source')+
  chooser('days',F.days,[[0,'All time'],[30,'Last 30 days'],[90,'Last 3 months'],[365,'Last year']],'Period')+'</div>';
 function analysisLine(){
  const p=AN.progress();if(!p.left)return p.total?'<div class="mgs">All '+p.total+' game'+(p.total===1?' is':'s are')+' analysed.</div>':'';
  const mins=p.secs>90?' \u00b7 about '+(p.secs>5400?Math.round(p.secs/3600)+' h':Math.round(p.secs/60)+' min')+' left':'';
  const why={off:'Automatic analysis is off.',battery:'Paused: the battery is under 20%. Plug the phone in to go on.',charger:'Waiting for the charger.',playing:'Waiting while the computer is busy with your game.',engine:'Stockfish could not start.'}[p.why];
  return'<div class="mgs"><div class="rvb"><i style="width:'+(100*p.done/p.total)+'%"></i></div>'+p.done+' of '+p.total+' games analysed'+(why?'. '+why:mins+'. It goes on while the app is open.')+
   (p.why==='off'?' <button class="lnk" data-a="anon">Turn it on</button>':'')+'</div>';
 }
 function listHTML(){
  if(!GDB.all().length)return'<div class="mge"><p>No games yet.</p><p>Bring yours in from chess.com, Lichess or a PGN file. Games you finish here are added by themselves.</p><button class="go" data-a="imp">Import games</button></div>';
  return'<div id="mgS">'+analysisLine()+'</div><input id="mgQ" type="search" placeholder="Search a player or an opening" aria-label="Search" value="'+esc(F.q)+'">'+filters()+
   (F.opening?'<div class="mgs">Opening: <b>'+esc(F.opening)+'</b> <button class="lnk" data-a="noop">Show all</button></div>':'')+'<div id="mgL">'+rowsHTML()+'</div>';
 }
 function rowsHTML(){
  const L=matching();
  return(L.length?'<div class="cap">'+L.length+' game'+(L.length===1?'':'s')+'</div>':'<div class="cap">No game matches.</div>')+L.slice(0,shown).map(row).join('')+
   (L.length>shown?'<button class="go" data-a="more">Show more</button>':'');
 }

 /* ───── stats ───── */
 const record=t=>'<span class="mgwdl"><i class="w" style="width:'+(t.n?100*t.w/t.n:0)+'%"></i><i class="d" style="width:'+(t.n?100*t.d/t.n:0)+'%"></i><i class="l" style="width:'+(t.n?100*t.l/t.n:0)+'%"></i></span>';
 const line=(name,t,attr)=>'<'+(attr?'button '+attr:'div')+' class="mgt"><span class="mgn">'+esc(name)+'<small>'+t.n+' game'+(t.n===1?'':'s')+' \u00b7 '+t.w+'W '+t.d+'D '+t.l+'L'+(t.acc!=null?' \u00b7 accuracy '+pct(t.acc):'')+'</small>'+record(t)+'</span><b>'+pct(t.score)+'</b></'+(attr?'button':'div')+'>';
 const card=(title,inner,note)=>'<div class="mgc"><h3>'+title+'</h3>'+inner+(note?'<p class="dim">'+note+'</p>':'')+'</div>';
 function spark(points){
  if(points.length<2)return'';
  const v=points.map(p=>p[1]),lo=Math.min(...v),hi=Math.max(...v),W=100,H=28,t0=points[0][0],dt=points[points.length-1][0]-t0||1;
  return'<svg class="mgsp" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none" aria-hidden="true"><polyline fill="none" stroke="currentColor" stroke-width="1.5" vector-effect="non-scaling-stroke" points="'+points.map(p=>((p[0]-t0)/dt*W).toFixed(1)+','+(H-2-(hi>lo?(p[1]-lo)/(hi-lo):.5)*(H-4)).toFixed(1)).join(' ')+'"/></svg>';
 }
 function statsHTML(){
  const all=GDB.all();
  if(!all.some(g=>g.you))return'<div class="mge"><p>No games of yours yet.</p><p>Import your games, or finish one here against the computer. For PGN files, tell the app your name under Import.</p><button class="go" data-a="imp">Import games</button></div>';
  const S=GameStats.compute(GameStats.filter(all,F)),T=S.total;
  let h=analysisLine()+filters();
  if(!T.n)return h+'<div class="cap">No finished game of yours matches these filters.</div>';
  h+=card('Results',line('All games',T)+line('As White',S.byColor.w)+line('As Black',S.byColor.b),'The percentage is your score: a win counts 1, a draw a half.');
  const ins=S.insights,list=L=>'<ul>'+L.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>';
  h+=card('Strengths',ins.good.length?list(ins.good):'<p class="dim">'+(S.analysed<5?'Shown once a few games are analysed.':'Nothing stands out yet.')+'</p>')+
   card('To work on',ins.bad.length?list(ins.bad):'<p class="dim">'+(S.analysed<5?'Shown once a few games are analysed.':'Nothing stands out yet.')+'</p>');
  if(S.analysed){
   h+=card('Accuracy by phase','<div class="mgtab"><span></span><b>Accuracy</b><b>Mistakes a game</b><b>Blunders a game</b>'+S.phases.map((p,i)=>'<span>'+Phases.NAMES[i]+'</span><b>'+pct(p.acc)+'</b><b>'+(p.games?(p.mist/p.games).toFixed(1):'\u2013')+'</b><b>'+(p.games?(p.blun/p.games).toFixed(1):'\u2013')+'</b>').join('')+'</div>',
    'From '+S.analysed+' analysed game'+(S.analysed===1?'':'s')+'. Accuracy here is always the average of each move\u2019s 103.17 \u00d7 e^(\u22120.04354 \u00d7 L) \u2212 3.17, from 0 to 100, where L is the win chance the move gave away on Lichess\u2019s curve. The accuracy selector in Game review does not change these figures.');
   const K=Phases.KINDS.filter(([k])=>S.kinds[k]);
   if(K.length)h+=card('What goes wrong',K.map(([k,label])=>{const x=S.kinds[k];return'<details class="mgk"><summary><span>'+label+'</span><b>'+x.n+'</b><small>in '+pct(100*x.games/S.analysed)+' of games</small></summary>'+
    (x.ex.length?'<div class="mgex">'+x.ex.slice().reverse().map(e=>{const g=GDB.get(e.id);return g?'<button class="km" data-g="'+e.id+'" data-p="'+(e.j+1)+'">'+esc(who(g))+', move '+((e.j>>1)+1)+'</button>':''}).join('')+'</div>':'')+'</details>'}).join('')+
    (S.lowClock?'<p class="dim">'+S.lowClock+' mistake'+(S.lowClock===1?' was':'s were')+' made with under a tenth of your time left.</p>':''),'Tap a line for examples from your games.');
   const c=S.convert,v=S.save;
   if(c.n||v.n)h+=card('Winning and losing positions',(c.n?'<p>Clearly winning in <b>'+c.n+'</b> game'+(c.n===1?'':'s')+': you won <b>'+pct(100*c.won/c.n)+'</b>.</p>':'')+(v.n?'<p>Clearly lost in <b>'+v.n+'</b> game'+(v.n===1?'':'s')+': you saved <b>'+pct(100*v.saved/v.n)+'</b> with a draw or a win.</p>':''));
  }
  for(const col of['w','b']){
   const L=S.openings[col].slice(0,8);
   if(L.length)h+=card('Your openings as '+(col==='w'?'White':'Black'),L.map(o=>line(o.name,o,'data-op="'+esc(o.name)+'" data-c="'+col+'"')).join(''));
  }
  const how=(r,title)=>{const e=Object.entries(S.ends[r]).sort((a,b)=>b[1]-a[1]),n=T[r];return n?'<p><b>'+title+' '+n+'</b><br><span class="dim">'+e.map(([k,v])=>(HOW[k]||k)+' '+pct(100*v/n)).join(' \u00b7 ')+'</span></p>':''};
  h+=card('How games end',how('w','Won')+how('l','Lost')+how('d','Drawn'));
  h+=card('By speed',Object.entries(S.bySpeed).sort((a,b)=>b[1].n-a[1].n).map(([k,t])=>line(SPEED[k]||k,t)).join(''));
  const rk=Object.entries(S.ratings);
  if(rk.length)h+=card('Rating',rk.sort((a,b)=>b[1].length-a[1].length).slice(0,4).map(([k,p])=>{const[src,sp]=k.split(' '),now=p[p.length-1][1],d=now-p[0][1];return'<div class="mgrt"><span>'+SRC[src]+' '+(SPEED[sp]||sp).toLowerCase()+'<small>'+(d>0?'+':'')+d+' over '+p.length+' games</small></span>'+spark(p)+'<b>'+now+'</b></div>'}).join(''));
  return h;
 }

 /* ───── import and settings ───── */
 const maxSel=id=>'<select id="'+id+'" aria-label="How many games"><option value="100">Latest 100</option><option value="500" selected>Latest 500</option><option value="2000">Latest 2000</option><option value="0">All games</option></select>';
 function impHTML(){
  const me=GDB.me(),a=AN.settings(),guess=GDB.guessName(),dis=Online.busy?' disabled':'';
  const site=(k,name,v)=>'<div class="mgc"><h3>'+name+'</h3><input id="mg_'+k+'" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Your '+name+' username" aria-label="'+name+' username" value="'+esc(v)+'">'+
   '<div class="row">'+maxSel('mg_'+k+'n')+'<button data-a="'+k+'"'+dis+'>Import</button></div></div>';
  return'<div class="mgs" id="mgM" role="status">'+esc(msg)+(Online.busy?' <button class="lnk" data-a="stop">Stop</button>':'')+'</div>'+
   (guess&&guess!==guessNo?'<div class="mgc"><p>Most of these games are by <b>'+esc(guess)+'</b>. Is that you?</p><div class="row"><button data-a="isme" data-n="'+esc(guess)+'">Yes, that is me</button><button data-a="notme" data-n="'+esc(guess)+'">No</button></div></div>':'')+
   site('cc','chess.com',me.cc)+site('li','Lichess',me.li)+
   '<div class="mgc"><h3>PGN file</h3><p class="dim">A .pgn file of any size, or a .zip of them.</p><div class="row"><button data-a="file"'+dis+'>Choose a file</button></div><input id="mgFile" type="file" accept=".pgn,.txt" hidden></div>'+
   '<div class="mgc"><h3>Your names</h3><p class="dim">As they appear in your PGN files, separated by commas. This is how the app knows which side you played.</p><input id="mg_names" type="text" autocomplete="off" spellcheck="false" aria-label="Your names" value="'+esc(me.names.join(', '))+'"><div class="row"><button data-a="names">Save</button></div></div>'+
   '<div class="mgc"><h3>Automatic analysis</h3><p class="dim">Stockfish analyses every game, newest first, while the app is open. It pauses when the battery is low.</p><div class="list">'+
   '<button data-a="an_on"><span>Analyse every game</span><b class="sw'+(a.on?' on':'')+'">'+(a.on?'On':'Off')+'</b></button>'+
   '<button data-a="an_q"><span>Depth</span><b class="sw on">'+(a.q==='quick'?'Quick':'Better, slower')+'</b></button>'+
   '<button data-a="an_c"><span>Only while charging</span><b class="sw'+(a.charging?' on':'')+'">'+(a.charging?'On':'Off')+'</b></button></div></div>';
 }
 function say(t){msg=t;const m=el.querySelector('#mgM');if(m){m.textContent=t;if(Online.busy){const b=document.createElement('button');b.className='lnk';b.dataset.a='stop';b.textContent='Stop';m.append(' ',b)}}}
 async function finish(p){
  render();const t=await p;if(!t)return;
  msg=Online.summary(t);render();
 }
 function file(){
  const run=Online.run(async tally=>{const p=Online.pickFile(say,tally);return p?await p:false});
  if(NA&&NA.pickPgn){say('Waiting for the file\u2026');finish(run);return}
  const inp=el.querySelector('#mgFile');
  inp.onchange=()=>{const f=inp.files[0];inp.value='';if(f)finish(Online.run(async tally=>{await Online.readBlob(f,say,tally)}))};
  inp.click();
 }

 /* ───── showing ───── */
 function render(){
  if(el.hidden)return;
  for(const b of el.querySelectorAll('#mgTabs button')){const on=b.dataset.t===tab;b.classList.toggle('on',on);b.setAttribute('aria-selected',on)}
  const open=[...body.querySelectorAll('.mgk[open] summary span')].map(x=>x.textContent);
  body.innerHTML=tab==='list'?listHTML():tab==='stats'?statsHTML():impHTML();
  for(const d of body.querySelectorAll('.mgk'))if(open.includes(d.querySelector('summary span').textContent))d.open=true;
 }
 /* while games are being analysed only the progress line changes, so nothing jumps under the finger */
 let seen=-1;
 function progress(){
  if(el.hidden||tab==='imp')return;
  const s=body.querySelector('#mgS');if(s)s.innerHTML=analysisLine();
  const busyUI=document.activeElement&&body.contains(document.activeElement)&&/INPUT|SELECT/.test(document.activeElement.tagName);
  const done=AN.progress().done;
  if(tab==='list'&&!busyUI&&done!==seen&&!body.querySelector('.armed')){seen=done;const l=body.querySelector('#mgL');if(l)l.innerHTML=rowsHTML()}
 }
 function show(t){
  if(typeof HOME!=='undefined'&&HOME.on)HOME.hide();
  if(typeof closeMenu==='function')closeMenu();
  if(t)tab=t;ret=false;el.hidden=false;R.classList.add('mg');
  GDB.ready().then(render);render();
 }
 function hide(){el.hidden=true;R.classList.remove('mg');if(typeof tk!=='undefined')tk=Date.now()}

 /* ───── a game on the board ───── */
 async function open(id,ply){
  const g=GDB.get(id);if(!g)return false;
  const an=await GDB.getAn(id);
  leaveScreens();
  const kept=shelveGame();if(kept===null){msg=FULL;show('imp');return false}
  setWorld('flat');mode='flat';vsAI=false;tc=0;newGame(g.fen0);
  let list;try{let st=s;list=g.uci.split(' ').map(u=>{const m=GDB.fromUci(st,u);st=apply(st,m);return{fx:m.fx,fy:m.fy,tx:m.tx,ty:m.ty,pr:m.pr}})}catch(e){list=null}
  if(!list||!replayMoves(list)){newGame();return false}
  PNAMES=pgnPlayers({White:g.w,Black:g.b,WhiteElo:g.we,BlackElo:g.be});
  archived=true;curArchId=null;curDb=id;sel=null;ANIM=null;FXL=[];mf=g.you==='b';tk=Date.now();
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
  if(b.id==='mgX')return hide();
  if(b.dataset.t){tab=b.dataset.t;shown=40;el.scrollTop=0;return render()}
  const row=b.closest('.mgrow');
  if(row){
   const id=+row.dataset.id;
   if(b.classList.contains('mgd'))return arm(b,'Delete?',()=>GDB.remove([id]).then(render));
   return guardGo(b,()=>open(id));
  }
  if(b.dataset.g)return guardGo(b,()=>open(+b.dataset.g,+b.dataset.p));
  if(b.dataset.op!=null){F.opening=b.dataset.op;F.color=b.dataset.c;F.q='';tab='list';shown=40;el.scrollTop=0;return render()}
  const a=b.dataset.a;
  if(a==='imp'){tab='imp';render()}
  else if(a==='more'){shown+=60;body.querySelector('#mgL').innerHTML=rowsHTML()}
  else if(a==='noop'){F.opening='';F.color='';render()}
  else if(a==='cc'||a==='li'){
   const u=body.querySelector('#mg_'+a).value,n=+body.querySelector('#mg_'+a+'n').value;msg='';
   finish(Online.site(a,u,n,say));
  }
  else if(a==='file')file();
  else if(a==='stop')Online.stop();
  else if(a==='isme'){const m=GDB.me();m.names.push(b.dataset.n);GDB.setMe(m);GDB.retag().then(render)}
  else if(a==='notme'){guessNo=b.dataset.n;render()}
  else if(a==='names'){const m=GDB.me();m.names=body.querySelector('#mg_names').value.split(',').map(x=>x.trim()).filter(Boolean).slice(0,10);GDB.setMe(m);GDB.retag().then(n=>{msg=n?'Saved: '+n+' game'+(n===1?'':'s')+' updated.':'Saved.';render()})}
  else if(a==='anon'){AN.set({on:true});render()}
  else if(a==='an_on'){AN.set({on:!AN.settings().on});render()}
  else if(a==='an_q'){AN.set({q:AN.settings().q==='quick'?'better':'quick'});render()}
  else if(a==='an_c'){AN.set({charging:!AN.settings().charging});render()}
 });
 el.addEventListener('input',e=>{if(e.target.id==='mgQ'){F.q=e.target.value;shown=40;body.querySelector('#mgL').innerHTML=rowsHTML()}});
 el.addEventListener('change',e=>{const f=e.target.dataset.f;if(f){F[f]=f==='days'?+e.target.value:e.target.value;shown=40;e.target.blur();render()}});
 const prevBack=window.__back;
 window.__back=()=>{
  if(!el.hidden){if(tab!=='list'){tab='list';render()}else hide();return true}
  const wasOn=typeof RV!=='undefined'&&RV.on,r=prevBack?prevBack():false;
  if(wasOn&&!RV.on)back();
  return r;
 };
 document.addEventListener('keydown',e=>{if(!el.hidden){e.stopImmediatePropagation();if(e.key==='Escape')hide()}},true);
 const lib=document.getElementById('mgOpen');if(lib)lib.onclick=()=>show();
 GDB.onChange(()=>{if(!Online.busy){if(tab!=='imp')render()}});
 AN.onChange(progress);
 migrate().then(()=>AN.start());
 return{show,hide,open,played,imported,deleted,render,get on(){return!el.hidden}};
})();
