/* Bringing games in: from chess.com and Lichess (their public APIs, a username is all they need, no password) and from a
   PGN file of any size. In the app the downloads and the file are read natively (Importer.java) and handed over in pieces;
   in a browser fetch and a file input do the same. Loaded after gamedb.js. */
const Online=(()=>{
 const HOSTS={cc:'https://api.chess.com/pub/player/',li:'https://lichess.org/api/games/user/'};
 const calls=new Map();let seq=0,cancelled=false;
 const pause=ms=>new Promise(r=>setTimeout(r,ms));
 class Stop extends Error{constructor(){super('stopped')}}
 const check=()=>{if(cancelled)throw new Stop()};

 /* ───── one download or file, piece by piece ───── */
 /* events from Importer.java: data (a piece of text), end ('200' or an error), name (of the picked file) */
 window.__imp=(type,json)=>{
  let d;try{d=JSON.parse(json)}catch(e){return}
  const c=calls.get(d.id);if(c)c.on(type,d);
 };
 /* reads with onText(piece) -> the HTTP status; a file is pulled piece by piece so a large one never piles up.
    ok: throws to give up; bg: a look for new games, given up as soon as an import starts */
 function get(url,accept,onText,ok=check,bg=false){
  if(NA&&NA.netGet)return new Promise((res,rej)=>{
   const id=++seq;let work=Promise.resolve();
   calls.set(id,{bg,fail(e){calls.delete(id);try{NA.netStop(id)}catch(x){}rej(e)},on(type,d){
    if(type==='data')work=work.then(()=>{ok();return onText(d.text)}).then(()=>{try{NA.netNext(id)}catch(e){}});
    else if(type==='end'){work.then(()=>{calls.delete(id);if(d.status)res(d.status);else rej(new Error(d.error||'no connection'))},e=>{calls.delete(id);rej(e)})}
    work.catch(e=>this.fail(e));
   }});
   NA.netGet(id,url,accept);
  });
  return(async()=>{
   const r=await fetch(url,{headers:{Accept:accept}});
   if(!r.ok)return r.status;
   const rd=r.body.getReader(),dec=new TextDecoder();
   for(;;){const{done,value}=await rd.read();if(done)break;ok();await onText(dec.decode(value,{stream:true}))}
   return r.status;
  })();
 }
 /* one request at a time (both sites ask for that); told to slow down, it waits a minute and tries once more */
 async function request(url,accept,onText,say){
  for(let again=0;;again++){
   check();
   const st=await get(url,accept,onText);
   if(st===429&&!again){say(tr('The site asks to slow down: waiting a minute…'));for(let i=0;i<60;i++){await pause(1000);check()}continue}
   return st;
  }
 }
 const failText=(site,user,st)=>st===404?tr('There is no {site} player called “{user}”.',{site,user}):st===429?tr('{site} is busy. Try again in a few minutes.',{site}):tr('{site} answered with an error ({st}).',{site,st});
 const cleanUser=u=>{const s=String(u||'').trim().replace(/^.*(?:chess\.com\/member\/|lichess\.org\/@\/)/i,'').replace(/[\/?#].*$/,'');return /^[A-Za-z0-9_-]{1,40}$/.test(s)?s:''};

 /* ───── chess.com: a list of months, then each month's games, newest first ───── */
 const CC_END={checkmated:'mate',resigned:'resign',timeout:'time',abandoned:'abandoned',stalemate:'stalemate',repetition:'repetition',agreed:'agreed',insufficient:'material','50move':'fifty',timevsinsufficient:'material'};
 function ccRecord(g){
  if(!g||g.rules!=='chess'||!g.pgn||!g.white||!g.black)return{skip:1};
  const R=GDB.fromPGN(g.pgn,{src:'chesscom'}),r=R.recs[0];
  if(!r)return R.skip?{skip:1}:{bad:1};
  const wr=g.white.result,br=g.black.result;
  r.res=wr==='win'?'1-0':br==='win'?'0-1':'1/2-1/2';
  r.end=CC_END[wr==='win'?br:wr]||r.end;
  r.speed=g.time_class==='daily'?'daily':g.time_class||r.speed;r.tc=g.time_control||r.tc;
  r.date=g.end_time?g.end_time*1000:r.date;
  r.url=g.url||r.url;r.we=g.white.rating||r.we;r.be=g.black.rating||r.be;
  if(g.accuracies)r.acc=[g.accuracies.white,g.accuracies.black];
  /* the key stays the one made from the PGN, so the same game from a downloaded file is recognised */
  return r;
 }
 /* {user, max (0: everything), since (ms: stop at games older than this)} */
 async function chesscom(o,say,tally){
  const user=o.user.toLowerCase();let list='';
  let st=await request(HOSTS.cc+user+'/games/archives','application/json',t=>{list+=t},say);
  if(st!==200)throw new Error(failText('chess.com',o.user,st));
  const months=(JSON.parse(list).archives||[]).map(u=>/\/(\d{4})\/(\d\d)$/.exec(u)).filter(Boolean).reverse();
  let n=0;
  for(const m of months){
   if(o.max&&n>=o.max)break;
   /* months that ended before the last visit hold nothing new */
   if(o.since&&Date.UTC(+m[1],+m[2],1)<o.since)break;
   say(I18N.tn(tally.added,'chess.com: reading {month}… {n} new game so far','chess.com: reading {month}… {n} new games so far',{month:m[1]+'-'+m[2]}));
   let body='';
   st=await request(HOSTS.cc+user+'/games/'+m[1]+'/'+m[2],'application/json',t=>{body+=t},say);
   if(st!==200)throw new Error(failText('chess.com',o.user,st));
   const games=(JSON.parse(body).games||[]).reverse(),recs=[];
   for(const g of games){
    if(o.max&&n>=o.max)break;
    if(o.since&&g.end_time*1000<o.since)continue;/* the month of the last visit also holds older games */
    const r=ccRecord(g);
    if(r.skip){tally.skip++;continue}if(r.bad){tally.bad++;continue}
    recs.push(r);n++;
    if(recs.length%40===0){await pause(0);check()}
   }
   await addAll(recs,tally);
  }
 }

 /* ───── Lichess: one stream of games, newest first, a line of JSON each ───── */
 const LI_END={mate:'mate',resign:'resign',outoftime:'time',timeout:'abandoned',stalemate:'stalemate',insufficientMaterialClaim:'material'};
 const LI_PERF='perfType=ultraBullet,bullet,blitz,rapid,classical,correspondence';
 /* a game an import leaves out: another variant, or one that never became a game */
 const liSkip=j=>j.variant!=='standard'&&j.variant!=='fromPosition'||['created','started','aborted','noStart','unknownFinish','cheat'].includes(j.status)&&!j.winner;
 const liUrl=id=>'https://lichess.org/'+String(id||'').replace(/\W/g,'');
 function liRecord(j){
  if(!j||!j.players||!j.moves||liSkip(j))return{skip:1};
  const P=p=>p&&p.user?p.user.name:p&&p.aiLevel?'Stockfish level '+p.aiLevel:'Anonymous',w=j.players.white,b=j.players.black;
  const res=j.winner==='white'?'1-0':j.winner==='black'?'0-1':'1/2-1/2',c=j.clock;
  const acc=[w.analysis&&w.analysis.accuracy,b.analysis&&b.analysis.accuracy];
  return GDB.record({src:'lichess',tags:{White:P(w),Black:P(b),WhiteElo:w.rating,BlackElo:b.rating,FEN:j.initialFen,TimeControl:c?c.initial+'+'+c.increment:''},
   moves:j.moves.split(' '),res,date:j.createdAt,speed:{ultraBullet:'bullet',correspondence:'daily'}[j.speed]||j.speed||'',end:LI_END[j.status]||(res==='1/2-1/2'?'agreed':''),
   url:liUrl(j.id),lev:j.analysis||null,acc:acc[0]!=null&&acc[1]!=null?acc:null,
   clk:j.clocks?j.clocks.map(x=>Math.round(x/100)):null});
 }
 async function lichess(o,say,tally){
  const q=[LI_PERF,'clocks=true','evals=true','accuracy=true','moves=true'];
  if(o.max)q.push('max='+o.max);if(o.since)q.push('since='+Math.round(o.since));
  let rest='',recs=[],n=0;
  const line=l=>{
   if(!l.trim())return;let j;try{j=JSON.parse(l)}catch(e){tally.bad++;return}
   const r=liRecord(j);if(r.skip)tally.skip++;else if(r.bad)tally.bad++;else{recs.push(r);n++}
  };
  const flush=async()=>{const b=recs;recs=[];await addAll(b,tally);say(I18N.tn(n,'Lichess: {n} game read, {new} new…','Lichess: {n} games read, {new} new…',{new:tally.added}))};
  say(tr('Lichess: asking for the games…'));
  const st=await request(HOSTS.li+o.user+'?'+q.join('&'),'application/x-ndjson',async t=>{
   const L=(rest+t).split('\n');rest=L.pop();
   for(let i=0;i<L.length;i++){line(L[i]);if(i%25===24){await pause(0);check()}}
   if(recs.length>=50)await flush();
  },say);
  if(st!==200)throw new Error(failText('Lichess',o.user,st));
  line(rest);await flush();
 }
 async function addAll(recs,tally){if(!recs.length)return;const r=await GDB.add(recs);tally.added+=r.added;tally.dup+=r.dup}

 /* ───── a PGN file or paste of any size ───── */
 /* cuts a growing text between games: {take: whole games, rest} */
 function cut(buf){
  let at=buf.lastIndexOf('\n[Event ');
  if(at<=0&&buf.length>200000){const re=/\n[ \t]*\r?\n(?=\[)/g;let m;while((m=re.exec(buf)))at=m.index}
  return at>0?{take:buf.slice(0,at),rest:buf.slice(at+1)}:{take:'',rest:buf};
 }
 function reader(say,tally){
  let rest='';
  async function eat(text){
   /* a few hundred games at a time, so the screen keeps moving */
   const parts=text.split(/\n(?=\[Event )/);
   for(let i=0;i<parts.length;i+=25){
    check();const R=GDB.fromPGN(parts.slice(i,i+25).join('\n'));
    tally.bad+=R.bad;tally.skip+=R.skip;if(tally.pairs)for(const r of R.recs)tally.pairs.push([r.w,r.b]);await addAll(R.recs,tally);
    say(I18N.tn(tally.added+tally.dup,'Reading: {n} game…','Reading: {n} games…'));await pause(0);
   }
  }
  return{
   async push(t){const c=cut(rest+t.replace(/\r/g,''));rest=c.rest;if(c.take)await eat(c.take)},
   async end(){if(rest.trim())await eat(rest);rest=''}
  };
 }
 /* the app's own file picker (also opens .zip archives of PGN files); null when there is none (a browser) */
 function pickFile(say,tally){
  if(!(NA&&NA.pickPgn))return null;
  return new Promise((res,rej)=>{
   const id=++seq,R=reader(say,tally);let work=Promise.resolve();
   const fail=e=>{calls.delete(id);try{NA.netStop(id)}catch(x){}rej(e)};
   calls.set(id,{fail,on(type,d){
    if(type==='data')work=work.then(async()=>{check();await R.push(d.text);try{NA.netNext(id)}catch(e){}});
    else if(type==='end')work=work.then(async()=>{await R.end();calls.delete(id);if(d.error)rej(new Error(d.error));else res(!d.cancelled)});
    work.catch(fail);
   }});
   NA.pickPgn(id);
  });
 }
 async function readBlob(file,say,tally){
  const R=reader(say,tally),step=1<<18,dec=new TextDecoder();
  for(let at=0;at<file.size;at+=step){check();await R.push(dec.decode(await file.slice(at,at+step).arrayBuffer(),{stream:true}))}
  await R.end();
 }

 /* runs one import; job: (tally) => promise. -> {added, dup, bad, skip, stopped, error} */
 let running=false;
 async function run(job){
  if(running)return null;stopLooking();running=true;cancelled=false;
  const tally={added:0,dup:0,bad:0,skip:0,pairs:[]};
  try{await GDB.ready();tally.done=await job(tally)!==false}
  catch(e){if(e instanceof Stop)tally.stopped=true;else tally.error=e&&e.message==='Failed to fetch'?tr('No connection. Check the internet and try again.'):tr(String(e&&e.message||e))}
  finally{running=false}
  return tally;
 }
 function summary(t){
  if(!t)return'';
  return[t.error||'',t.stopped?tr('Stopped.'):'',t.added?I18N.tn(t.added,'{n} new game added.','{n} new games added.'):t.error||t.stopped?'':tr('No new games.'),
   t.dup?I18N.tn(t.dup,'{n} already there.','{n} already there.'):'',t.skip?I18N.tn(t.skip,'{n} game of other variants left out.','{n} games of other variants left out.'):'',t.bad?I18N.tn(t.bad,'{n} game could not be read.','{n} games could not be read.'):''].filter(Boolean).join(' ');
 }
 /* chess.com or Lichess, remembering how far it got so that the next time only newer games are fetched */
 /* mine: true when the username is yours, false when it is another player's, nothing to leave that as it is */
 const syncKey=(kind,u)=>'cos_sync_'+kind+'_'+u.toLowerCase();
 const lastSync=(kind,u)=>{try{return JSON.parse(localStorage.getItem(syncKey(kind,u))||'{}')}catch(e){return{}}};
 /* asking for no more than last time: only what is new since then */
 const covers=(last,max)=>!!last.at&&(last.max===0||!!max&&max<=last.max);
 /* true: an import of this many games would download no old game again */
 const covered=(kind,user,max)=>{const u=cleanUser(user);return!!u&&covers(lastSync(kind,u),max)};
 /* max 'new': only what is new since the last visit (the latest 500 when there was none) */
 function site(kind,user,max,say,mine){
  const u=cleanUser(user);
  if(!u){
   const name=kind==='cc'?'chess.com':'Lichess',t=String(user||'').trim();
   return Promise.resolve({added:0,dup:0,bad:0,skip:0,error:t?tr('“{u}” is not a {site} username: usernames have no spaces or accents. Type the one on the profile page, or paste the profile link.',{u:t.slice(0,60),site:name}):tr('Type a {site} username.',{site:name})});
  }
  return run(async tally=>{
   if(mine){
    const me=GDB.me();if(me[kind]&&Players.norm(me[kind])!==Players.norm(u))me.names.push(me[kind]);/* a second account of yours keeps the first */
    me[kind]=u;GDB.setMe(me);Players.claim([u]);await GDB.retag();
   }else if(mine===false&&Players.isMine(u)){Players.unclaim([u]);await GDB.retag()}
   const last=lastSync(kind,u),at=Date.now(),onlyNew=max==='new'&&!!last.at,most=onlyNew?0:max==='new'?500:max;
   try{await(kind==='cc'?chesscom:lichess)({user:u,max:most,since:onlyNew||covers(last,most)?last.at-2*864e5:0},say,tally)}
   catch(e){if(tally.added+tally.dup)Players.addAccount(kind,u);throw e}
   Players.addAccount(kind,u);
   try{localStorage.setItem(syncKey(kind,u),JSON.stringify({at,max:onlyNew?last.max:most}))}catch(e){}
  });
 }
 /* ───── are there new games? (an option, off unless turned on: newgames.js) ───── */
 /* when this account was last imported, 0 if never */
 const syncedAt=(kind,user)=>{const u=cleanUser(user);return u?+lastSync(kind,u).at||0:0};
 let looks=0;
 function stopLooking(){looks++;for(const c of[...calls.values()])if(c.bg)c.fail(new Stop())}
 const MOST_NEW=100,HOUR=36e5;
 /* how many games an update of this account would add, counted without adding them -> {n, more: at least n}, or null
    for an account never imported. Throws when the site cannot be asked. */
 async function look(kind,user){
  const u=cleanUser(user),last=u&&lastSync(kind,u);
  if(!last||!last.at)return null;
  await GDB.ready();
  const mine=looks,ok=()=>{if(looks!==mine)throw new Stop()};
  /* finished since the last import (an hour of leeway for the two clocks) and not already here */
  const have=new Set(GDB.all().map(g=>g.url)),from=last.at-HOUR;
  const text=async(url,accept)=>{
   ok();let body='';const st=await get(url,accept,t=>{body+=t},ok,true);ok();
   if(st!==200)throw new Error(String(st));
   return body;
  };
  let n=0;
  if(kind==='li'){
   const body=await text(HOSTS.li+u+'?'+[LI_PERF,'moves=false','max='+MOST_NEW,'since='+Math.round(last.at-2*864e5)].join('&'),'application/x-ndjson');
   for(const l of body.split('\n')){
    if(!l.trim())continue;const j=JSON.parse(l);
    if(!liSkip(j)&&(j.lastMoveAt||j.createdAt)>=from&&!have.has(liUrl(j.id)))n++;
   }
   return{n,more:n>=MOST_NEW};
  }
  const name=u.toLowerCase(),list=JSON.parse(await text(HOSTS.cc+name+'/games/archives','application/json'));
  for(const a of list.archives||[]){
   const m=/\/(\d{4})\/(\d\d)$/.exec(a);
   if(!m||Date.UTC(+m[1],+m[2],1)<from)continue;/* a month that ended before */
   for(const g of JSON.parse(await text(HOSTS.cc+name+'/games/'+m[1]+'/'+m[2],'application/json')).games||[])
    if(g&&g.rules==='chess'&&g.pgn&&g.end_time*1000>=from&&!have.has(g.url))n++;
  }
  return{n,more:false};
 }
/* a file the user picks, for a reader of its own (the backup, backup.js): each piece of its text goes to onText.
    start(id) opens Android's picker. -> {cancelled, error} */
 function pickText(start,onText){
  return new Promise((res,rej)=>{
   const id=++seq;let work=Promise.resolve();
   const fail=e=>{calls.delete(id);try{NA.netStop(id)}catch(x){}rej(e)};
   calls.set(id,{fail,on(type,d){
    if(type==='data')work=work.then(()=>onText(d.text)).then(()=>{try{NA.netNext(id)}catch(e){}});
    else if(type==='end')work=work.then(()=>{calls.delete(id);res({cancelled:!!d.cancelled,error:d.error||''})});
    work.catch(fail);
   }});
   start(id);
  });
 }
 return{site,covered,syncedAt,look,stopLooking,run,pickFile,pickText,readBlob,reader,cut,summary,cleanUser,ccRecord,liRecord,stop:()=>{cancelled=true;for(const c of[...calls.values()])c.fail(new Stop())},get busy(){return running}};
})();
