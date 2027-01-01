/* Back up and restore (Settings > App > Backup): everything the app keeps for you on this phone, in one file you can keep
   somewhere else. The file is written and read through Android's own file screens (MainActivity, BackupWriter, Importer):
   gzip, one JSON value per line. The first line says what it is, the last one how much should be in it.
     {"app":"chess-variants","kind":"backup","v":1,"made":ms}
     {"ls":"cos_theme","v":"…"}              a localStorage entry
     {"current":{…}}                        the unfinished game on the board, in the form of a saved game
     {"game":{…}}                           a game of My games
     {"an":id,"q":"…","pos":[…],…}          its analysis, with what reviews added: tg, tgw, t3 (move labels) and rv
     {"end":true,"games":n,"an":n,"ls":n}
   Restoring only adds: nothing on the phone is removed, a game in both places is kept once, and progress keeps the better
   of the two. Settings are replaced only when you ask for that. The app holds no password and no token, and only the keys
   named below are ever written to a file.
   Loaded after gamedb.js, online.js and games.js; tools/app-tests/backup.js runs the merging on its own. */
const BackupData=(()=>{
 const APP='chess-variants',V=1;
 /* how the app is set up: restored only when asked */
 const SETTINGS=['cos_hints','cos_snd','cos_flip','cos_fp','cos_wake','cos_aq','cos_crd','cos_tcv','cos_tc2','cos_hap','cos_tab',
  'cos_new','cos_lastbot','cos_lastco','cos_lastv','cos_mspd','cos_msty','cos_anim','cos_theme','cos_menu','cos_lang','cos_coach',
  'cos_botopt','cos_an','cos_updauto','cos_rvadv','cos_rvwdl','cos_rvarr','cos_rvml','cos_rvq','cos_rvacc','cos_rvbd','cos_rveng',
  'cos_rvlab','cos_rvwin','cos_rvwsrc','cos_rvprac','cos_vrev','cos_vgame','cos_vlv','cos_vlive','cos_vname','cos_vname_fr',
  'cos_voice','cos_vrate','cos_vvol','cos_newcheck'];
 /* what you made or earned: merged with what is there (plus cos_sync_…, how far each online import got) */
 const DATA=['cos_hist','cos_game','cos_me','cos_players','cos_noguess','cos_learn','cos_pz','cos_pzmine','cos_rep','cos_botlog','cos_coords'];
 /* this device's own notes (cos_hist2 is the IndexedDB copy of the saved games, cos_hist_over says it holds the full list), left out */
 const LOCAL=['cos_back','cos_fold','cos_comp','cos_updlast','cos_updskip','cos_look3','cos_dbm','cos_bklast','cos_restored','cos_newgames','cos_hist_over','cos_hist2','cos_lancode'];
 const SYNC=/^cos_sync_(cc|li)_[a-z0-9_-]{1,40}$/;
 const wanted=k=>SETTINGS.includes(k)||DATA.includes(k)||SYNC.test(k);

 /* ───── cleaning what a file says ───── */
 const isObj=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
 const obj=x=>isObj(x)?x:{},arr=x=>Array.isArray(x)?x:[];
 const num=(x,d=0)=>typeof x==='number'&&isFinite(x)?x:d;
 const str=(x,n)=>typeof x==='string'?x.replace(/[\u0000-\u001f<>]/g,' ').slice(0,n):'';
 const keys=o=>Object.keys(obj(o)).filter(k=>k!=='__proto__');
 /* no markup in any text inside x */
 function scrub(x,depth=0){
  if(typeof x==='string')return x.replace(/[<>]/g,' ');
  if(depth>12||x===null||typeof x!=='object')return x;
  if(Array.isArray(x))return x.map(v=>scrub(v,depth+1));
  const o={};for(const k of keys(x))o[k]=scrub(x[k],depth+1);return o;
 }
 const UCI=/^[a-h][1-8][a-h][1-8][qrbn]?( [a-h][1-8][a-h][1-8][qrbn]?)*$/,RESULT=['1-0','0-1','1/2-1/2','*'];
 /* a game of My games, or null when it is not one */
 function cleanGame(g){
  if(!isObj(g)||!(g.id>0)||typeof g.key!=='string'||typeof g.uci!=='string'||!UCI.test(g.uci)||!RESULT.includes(g.res))return null;
  const fen0=typeof g.fen0==='string'&&/^[pnbrqkPNBRQK1-8\/]+ [wb] [-A-Za-z]+ [-a-h36]+( \d+ \d+)?$/.test(g.fen0)?g.fen0:undefined;
  return{id:g.id,key:g.key.slice(0,4000),src:str(g.src,12),date:num(g.date),added:num(g.added),w:str(g.w,60),b:str(g.b,60),
   we:num(g.we),be:num(g.be),res:g.res,speed:str(g.speed,12),tc:str(g.tc,60),end:str(g.end,20),eco:str(g.eco,8),op:str(g.op,200),
   fen0,uci:g.uci,n:g.uci.split(' ').length,url:typeof g.url==='string'&&/^https:\/\/[^\s"'<>]+$/.test(g.url)?g.url.slice(0,300):'',
   acc:Array.isArray(g.acc)?scrub(g.acc):null,lev:Array.isArray(g.lev)?scrub(g.lev):null,clk:Array.isArray(g.clk)?g.clk.map(v=>num(v,null)):null,
   st:isObj(g.st)?scrub(g.st):null,you:g.you==='w'||g.you==='b'?g.you:'',fail:num(g.fail)||undefined};
 }
 /* a saved game, or null */
 function cleanSaved(r){
  if(!isObj(r)||!(r.id>0)||typeof r.pgn!=='string'||r.pgn.length>2e5)return null;
  const o=scrub({...r,pgn:''});o.pgn=r.pgn;return o;
 }

 /* ───── merging: a is what the phone has, b what the file has ───── */
 const lower=s=>String(s||'').trim().toLowerCase();
 function union(a,b,key=lower){const seen=new Set(),out=[];for(const x of[...a,...b]){const k=key(x);if(!seen.has(k)){seen.add(k);out.push(x)}}return out}
 /* one list ends the other, move by move */
 const starts=(long,short)=>long===short||long.startsWith(short+' ');
 /* b's saved games added to a's (newest first). ids says which id each of b's games has here afterwards. */
 function mergeHist(a,b){
  const list=arr(a).slice(),ids=new Map(),used=new Set(list.map(r=>r.id));let added=0;
  for(const r of arr(b).map(cleanSaved).filter(Boolean)){
   const ms=typeof r.ms==='string'?r.ms:'';
   let i=list.findIndex(x=>(x.mode||'flat')===(r.mode||'flat')&&x.ms===r.ms&&x.pgn===r.pgn);
   if(i<0)i=list.findIndex(x=>x.id===r.id&&typeof x.ms==='string'&&ms&&(x.ms===ms||x.res==='*'&&starts(ms,x.ms)||r.res==='*'&&starts(x.ms,ms)));
   if(i>=0){
    const x=list[i],xs=typeof x.ms==='string'?x.ms:'';ids.set(r.id,x.id);
    /* the phone's copy stopped earlier, or was not finished: the file's goes on from it */
    if(x.res==='*'&&xs&&starts(ms,xs)&&(ms!==xs||r.res!=='*'))list[i]={...r,id:x.id,rv:r.rv||(ms===xs?x.rv:undefined)};
    else if(!x.rv&&r.rv&&xs===ms)list[i]={...x,rv:r.rv};
    continue;
   }
   let id=r.id;while(used.has(id))id++;
   used.add(id);ids.set(r.id,id);
   const at=list.findIndex(x=>x.id<id);list.splice(at<0?list.length:at,0,{...r,id});added++;
  }
  return{list,ids,added};
 }
 function mergeMe(a,b){
  a=obj(a);b=obj(b);const names=x=>arr(x.names).filter(n=>typeof n==='string').map(n=>str(n,60)).filter(Boolean);
  const out={names:names(a),cc:str(a.cc,60),li:str(a.li,60)},more=names(b);
  for(const k of['cc','li']){const u=str(b[k],60);if(!u)continue;if(!out[k])out[k]=u;else if(lower(out[k])!==lower(u))more.push(u)}
  out.names=union(out.names,more);return out;
 }
 function mergePlayers(a,b){
  a=obj(a);b=obj(b);
  /* joined names: two groups that share a name are one */
  const groups=[];
  for(const g of[...arr(a.groups),...arr(b.groups)]){
   const set=new Set(arr(g).filter(n=>typeof n==='string').map(n=>lower(str(n,60))).filter(Boolean));
   for(let i=groups.length-1;i>=0;i--)if([...groups[i]].some(n=>set.has(n))){for(const n of groups[i])set.add(n);groups.splice(i,1)}
   if(set.size>1)groups.push(set);
  }
  const names=x=>arr(x).filter(n=>typeof n==='string').map(n=>str(n,60)).filter(Boolean);
  const acc=x=>arr(x).filter(c=>isObj(c)&&(c.k==='cc'||c.k==='li')&&typeof c.u==='string').map(c=>({k:c.k,u:str(c.u,40)}));
  const asked={};for(const s of[a.asked,b.asked])for(const k of keys(s))asked[k]=Math.max(num(asked[k]),num(s[k]));
  return{groups:groups.map(s=>[...s]),acc:union(acc(a.acc),acc(b.acc),c=>c.k+' '+lower(c.u)),own:union(names(a.own),names(b.own)),
   ask:union(names(a.ask),names(b.ask)),asked,v:Math.max(num(a.v),num(b.v))};
 }
 /* lessons and drills: the furthest step, the most stars, the shortest mate */
 function mergeLearn(a,b){
  const one=(x,y)=>{
   x=obj(x);y=obj(y);const o={...scrub(y),...x};
   if(x.done||y.done)o.done=true;
   if(x.won||y.won)o.won=true;
   for(const k of['i','stars'])if(x[k]!=null||y[k]!=null)o[k]=Math.max(num(x[k]),num(y[k]));
   if(o.done)o.i=0;
   if(x.best!=null||y.best!=null)o.best=Math.min(num(x.best,Infinity),num(y.best,Infinity));
   return o;
  };
  const out={};
  for(const part of['l','d']){const A=obj(obj(a)[part]),B=obj(obj(b)[part]);out[part]={};for(const id of union(keys(A),keys(B),String))out[part][id]=one(A[id],B[id])}
  return out;
 }
 /* puzzle ratings: for each board, the one that has played more puzzles */
 function mergePuzzles(a,b){
  a=obj(a);b=obj(b);const out={...scrub(b),...a,r:{},n:{},done:{},ok:{}};
  const boards=union([...keys(a.r),...keys(a.n),...keys(a.done),...keys(a.ok)],[...keys(b.r),...keys(b.n),...keys(b.done),...keys(b.ok)],String);
  for(const m of boards){
   const na=num(obj(a.n)[m]),nb=num(obj(b.n)[m]),first=nb>na?b:a,other=nb>na?a:b;
   const r=obj(first.r)[m]!=null?obj(first.r)[m]:obj(other.r)[m];if(typeof r==='number')out.r[m]=r;
   if(na||nb)out.n[m]=Math.max(na,nb);
   const ok=Math.max(num(obj(a.ok)[m]),num(obj(b.ok)[m]));if(ok)out.ok[m]=ok;
   const A=arr(obj(a.done)[m]),have=new Set(A),done=[...arr(obj(b.done)[m]).filter(x=>!have.has(x)).map(x=>scrub(x)),...A];
   if(done.length)out.done[m]=done.slice(-Math.max(2000,A.length));
  }
  return out;
 }
 /* all of the phone's entries, and as many of the file's newest ones as the list has room for */
 function capped(mine,theirs,max,when){
  const room=Math.max(0,max-mine.length),extra=theirs.slice().sort((x,y)=>when(x)-when(y));
  return[...mine,...(room?extra.slice(-room):[])].sort((x,y)=>when(x)-when(y));
 }
 /* "My mistakes": the same position keeps the copy that has been tried more */
 function mergeMistakes(a,b,max=200){
  const byId=new Map(arr(a).filter(x=>isObj(x)&&x.id).map(x=>[x.id,x])),mine=new Set(byId.keys()),theirs=[];
  for(const y of arr(b)){
   if(!isObj(y)||typeof y.id!=='string'||typeof y.f!=='string'||typeof y.b!=='string')continue;
   const x=byId.get(y.id);
   if(!x){const c=scrub(y);byId.set(c.id,c);theirs.push(c)}
   else if(mine.has(y.id)&&num(y.t)>num(x.t))byId.set(y.id,scrub(y));
  }
  return capped([...mine].map(id=>byId.get(id)),theirs,max,x=>num(x.d));
 }
 /* the repertoire: a line that only continues another takes its place, as when adding it by hand */
 function mergeRepertoire(a,b,max=300){
  const lines=arr(obj(a).lines).slice(),used=new Set(lines.map(l=>l.id));
  for(const raw of arr(obj(b).lines)){
   if(!isObj(raw)||!Array.isArray(raw.moves)||!raw.moves.every(u=>typeof u==='string')||!(raw.side==='w'||raw.side==='b'))continue;
   const l=scrub(raw),t=l.moves.join(' '),same=x=>x.side===l.side&&x.mode===l.mode&&Array.isArray(x.moves);
   const covered=lines.find(x=>same(x)&&starts(x.moves.join(' '),t));
   if(covered){
    if(covered.moves.join(' ')===t)for(const k of['runs','clean','last'])covered[k]=Math.max(num(covered[k]),num(l[k]));
    continue;
   }
   const i=lines.findIndex(x=>same(x)&&starts(t,x.moves.join(' ')));
   if(i>=0){lines[i]={...l,id:lines[i].id};continue}
   if(lines.length>=max)continue;
   let id=num(l.id,1);while(used.has(id))id++;
   used.add(id);lines.push({...l,id});
  }
  return{lines};
 }
 /* results against the bots; ids turns the file's saved-game ids into the ones those games have here */
 function mergeBotLog(a,b,ids,max=500){
  const mine=arr(a).filter(isObj),key=x=>x.b+'|'+x.r+'|'+x.g,have=new Map(),theirs=[];
  for(const x of mine)have.set(key(x),(have.get(key(x))||0)+1);
  for(const raw of arr(b)){
   if(!isObj(raw)||typeof raw.b!=='string'||!['w','d','l'].includes(raw.r))continue;
   const x=scrub(raw);if(ids&&ids.has(x.g))x.g=ids.get(x.g);
   const k=key(x),n=have.get(k)||0;
   if(n)have.set(k,n-1);else theirs.push(x);
  }
  return capped(mine,theirs,max,x=>num(x.g));
 }
 function mergeCoords(a,b){
  a=obj(a);b=obj(b);const best={};
  for(const k of['w','b'])best[k]=Math.max(num(obj(a.best)[k]),num(obj(b.best)[k]));
  return{side:a.side==='w'||a.side==='b'?a.side:b.side==='b'?'b':'w',best};
 }

 /* ───── reading a file, piece by piece ───── */
 function reader(){
  const out={head:null,ls:{},games:[],an:new Map(),current:null,end:null,bad:0,wrong:'',newer:false};
  let rest='';
  function line(l){
   if(!l.trim()||out.wrong||out.newer)return;
   if(!out.head){
    let h;try{h=JSON.parse(l)}catch(e){}
    if(!isObj(h)||h.app!==APP||h.kind!=='backup'){out.wrong='other';return}
    if(num(h.v,1)>V){out.newer=true;return}
    out.head={v:num(h.v,1),made:num(h.made)};return;
   }
   /* analyses are by far the biggest part: kept as text until they are written */
   const a=/^\{"an":(\d+),/.exec(l);
   if(a){if(l.endsWith('}'))out.an.set(+a[1],l);else out.bad++;return}
   let j;try{j=JSON.parse(l)}catch(e){out.bad++;return}
   if(!isObj(j)){out.bad++;return}
   if(typeof j.ls==='string'){if(wanted(j.ls)&&typeof j.v==='string'&&j.v.length<6e6)out.ls[j.ls]=j.v}
   else if(j.game){const g=cleanGame(j.game);if(g)out.games.push(g);else out.bad++}
   else if(j.current)out.current=cleanSaved(j.current);
   else if(j.end)out.end={games:num(j.games),an:num(j.an),ls:num(j.ls)};
  }
  return{
   out,
   push(t){const L=(rest+t).split('\n');rest=L.pop();for(const l of L)line(l);return!out.wrong&&!out.newer},
   /* -> the file, with whole: nothing of it is missing */
   done(){
    line(rest);rest='';
    out.whole=!!out.end&&!out.bad&&out.end.games===out.games.length&&out.end.an===out.an.size;
    return out;
   }
  };
 }
 const json=(t,d)=>{try{const v=JSON.parse(t);return v===null?d:v}catch(e){return d}};
 return{APP,V,SETTINGS,DATA,LOCAL,SYNC,wanted,scrub,cleanGame,cleanSaved,mergeHist,mergeMe,mergePlayers,mergeLearn,mergePuzzles,
  mergeMistakes,mergeRepertoire,mergeBotLog,mergeCoords,reader,json};
})();
if(typeof module==='object'&&module.exports)module.exports=BackupData;

/* ───────── the app's side: the file screens, the sheet that asks, the writing ───────── */
const Backup=typeof document!=='object'||typeof GDB==='undefined'?null:(()=>{
 const B=BackupData,$b=id=>document.getElementById(id),N=typeof NativeApp==='object'&&NativeApp;
 const can=!!N&&typeof N.backupCreate==='function'&&typeof N.pickBackup==='function'&&!(typeof LAN_WEB!=='undefined'&&LAN_WEB);
 let busy=false,waiting=null,seq=0;
 const pause=()=>new Promise(r=>setTimeout(r,0));
 const day=ms=>new Date(ms).toLocaleDateString(I18N.locale,{day:'numeric',month:'long',year:'numeric'});
 const say=(t,bad)=>{const e=$b('bkmsg');if(e){e.textContent=t;e.className='cap bkmsg'+(bad?' bad':'')}};
 const get=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
 const set=(k,v)=>{localStorage.setItem(k,v)};
 function ui(){
  const s=$b('bkSave'),l=$b('bkLoad');if(!s||!l)return;
  const last=+get('cos_bklast')||0;
  s.innerHTML='<span></span>';l.innerHTML='<span></span>';
  const fill=(b,name,small)=>{const sp=b.querySelector('span'),sm=document.createElement('small');sp.textContent=name;sm.textContent=small;sp.appendChild(sm)};
  fill(s,tr('Back up'),last?tr('Last backup: {date}',{date:day(last)}):tr('No backup yet'));
  fill(l,tr('Restore'),tr('Adds to what is on this device'));
  s.disabled=l.disabled=busy;
 }

 /* ───── writing ───── */
 /* the unfinished game on the board, as Saved games would keep it (games.js), without keeping it here */
 function current(){
  if(over||!mlog.length)return null;
  const old=curArchId&&histRead().find(x=>x.id===curArchId&&x.res==='*'&&!x.imp);
  return{...(old||{id:curArchId||Date.now(),res:'*',txt:'',opp:oppName(),mode,you:vsAI?(hw?'w':'b'):''}),
   pgn:pgn(),ms:movesSig(mlog),n:sans.length,g:net?undefined:gameState(),rv:undefined};
 }
 /* the whole file, handed to sink a part at a time; false when sink refused one */
 async function write(sink){
  await GDB.ready();
  let buf='',games=0,an=0,ls=0;
  const flush=async()=>{if(!buf)return true;const t=buf;buf='';const ok=sink(t);await pause();return ok};
  const put=async l=>{buf+=l+'\n';return buf.length<60000||flush()};
  let ok=await put(JSON.stringify({app:B.APP,kind:'backup',v:B.V,made:Date.now()}));
  for(let i=0;ok&&i<localStorage.length;i++){const k=localStorage.key(i);if(B.wanted(k)){ok=await put(JSON.stringify({ls:k,v:k==='cos_hist'&&typeof histRaw==='function'?histRaw():get(k)}));ls++}}
  const c=current();if(ok&&c)ok=await put(JSON.stringify({current:c}));
  const all=GDB.all().slice();
  for(const g of all){
   if(!ok)break;
   ok=await put(JSON.stringify({game:g}));games++;
   const a=ok&&await GDB.getAn(g.id);
   if(a&&Array.isArray(a.pos)){
    const{id,q,pos,...more}=a;/* more: the move labels and the reviews made another way */
    ok=await put('{"an":'+JSON.stringify(g.id)+','+JSON.stringify({q:q||'',pos,...more}).slice(1));an++;
   }
   if(games%200===0){say(tr('Saving… {n}%',{n:Math.round(100*games/all.length)}))}
  }
  return ok&&await put(JSON.stringify({end:true,games,an,ls}))&&await flush();
 }
 function save(){
  if(busy||!can)return;
  busy=true;ui();say('');
  const id=++seq,stop=(t,bad)=>{waiting=null;busy=false;ui();say(t,bad)};
  const failed=()=>stop(tr('The backup could not be written. Check the free space and try again.'),true);
  waiting={id,async on(type){
   if(type==='cancel')return stop('');
   if(type!=='open')return failed();
   waiting=null;say(tr('Saving…'));
   let ok=false;
   try{ok=await write(t=>N.backupWrite(t))}catch(e){console.warn(e)}
   if(!N.backupClose(ok)||!ok)return failed();
   try{set('cos_bklast',String(Date.now()))}catch(e){}
   stop(tr('Backup saved.'));
  }};
  const d=new Date(),two=n=>String(n).padStart(2,'0');
  N.backupCreate(id,'chess-backup-'+d.getFullYear()+'-'+two(d.getMonth()+1)+'-'+two(d.getDate())+'.chessbackup');
 }
 window.__bak=(type,json)=>{
  const d=B.json(json,{});
  if(waiting&&d.id===waiting.id)waiting.on(type);
  else if(type==='open')N.backupClose(false);/* nobody is waiting for that file any more: it is not left empty */
 };

 /* ───── reading and restoring ───── */
 async function choose(){
  if(busy||!can)return;
  busy=true;ui();say('');
  const R=B.reader();let res;
  try{
   res=await Online.pickText(id=>N.pickBackup(id,tr('Choose a backup file')),t=>{say(tr('Reading…'));if(!R.push(t))throw new Error('stop')});
  }catch(e){res={error:e&&e.message}}
  busy=false;ui();say('');
  if(res.cancelled)return;
  const f=R.done();
  if(f.newer)return say(tr('A newer version of the app made this backup. Update the app, then restore it.'),true);
  const saved=B.json(f.ls.cos_hist||'[]',[]),n=Array.isArray(saved)?saved.length:0;
  if(f.wrong)return say(tr('This is not a backup made by this app.'),true);
  if(!f.head||!(f.games.length||Object.keys(f.ls).length))return say(tr('That file could not be read.'),true);
  const what=I18N.tn(f.games.length,'{n} game','{n} games')+', '+I18N.tn(n,'{n} saved game','{n} saved games');
  const made=f.head.made?day(f.head.made):'';
  Hold.open({
   title:f.whole?tr('Restore this backup?'):tr('This backup is damaged'),
   sub:(made?made+' · ':'')+what+'. '+(f.whole?tr('Nothing on this device is removed.'):tr('Only this part can be read. Nothing on this device is removed.')),
   items:[{label:tr('Restore data and settings'),icon:'upload',run:()=>restore(f,true)},
    {label:tr('Restore data only'),icon:'users',run:()=>restore(f,false)}]
  },$b('bkLoad'));
 }
 /* -> {games, saved}: how many were added */
 async function apply(f,settings){
  await GDB.ready();
  /* My games and their analyses */
  const was=f.games.map(g=>({id:g.id,key:g.key,st:g.st}));
  let games=0;
  for(let i=0;i<f.games.length;i+=500){
   games+=(await GDB.add(f.games.slice(i,i+500).map(g=>({...g})))).added;
   say(tr('Restoring… {n}%',{n:Math.round(50*Math.min(1,(i+500)/f.games.length))}));await pause();
  }
  const here=new Map(GDB.all().map(g=>[g.key,g]));
  let done=0;
  for(const w of was){
   const g=here.get(w.key),line=f.an.get(w.id);if(!g)continue;
   let has=!!await GDB.getAn(g.id);
   if(!has&&line){
    const a=B.json(line,null);
    if(a&&Array.isArray(a.pos)){
     const{an,q,pos,...more}=a;
     await GDB.saveAn({...B.scrub(more),id:g.id,q:String(q||''),pos:B.scrub(pos)});has=true;
    }
   }
   /* the figures for the stats come with the analysis */
   if(!g.st&&w.st&&has){g.st=w.st;await GDB.save(g,true)}
   if(++done%200===0){say(tr('Restoring… {n}%',{n:50+Math.round(50*done/was.length)}));await pause()}
  }
  /* what is in localStorage */
  const mine=(k,d)=>B.json(get(k),d),theirs=(k,d)=>B.json(f.ls[k]===undefined?null:f.ls[k],d);
  const put=(k,v)=>set(k,JSON.stringify(v));
  const playing=mine('cos_game',null),sig=j=>j&&Array.isArray(j.mv)&&j.mv.length?movesSig(j.mv):'';
  const theirGame=theirs('cos_game',null);
  let other=theirs('cos_hist',[]);
  /* two unfinished games: the phone's stays on the board and the file's goes to Saved games */
  if(sig(playing)&&f.current){const a=sig(playing),b=f.current.ms||'';if(!(a===b||a.startsWith(b+' ')))other=[f.current,...other]}
  const h=B.mergeHist(histRead(),other);
  if(!histWrite(h.list))throw new Error('full');
  if(!sig(playing)&&sig(theirGame)){const j=B.scrub(theirGame);if(j.a)j.a=h.ids.get(j.a)||j.a;put('cos_game',j)}
  const merge=(k,fn,d)=>{if(f.ls[k]!==undefined)put(k,fn(mine(k,d),theirs(k,d)))};
  merge('cos_me',B.mergeMe,{});
  merge('cos_players',B.mergePlayers,{});
  merge('cos_learn',B.mergeLearn,{});
  merge('cos_pz',B.mergePuzzles,{});
  merge('cos_pzmine',B.mergeMistakes,[]);
  merge('cos_rep',B.mergeRepertoire,{});
  merge('cos_coords',B.mergeCoords,{});
  merge('cos_botlog',(a,b)=>B.mergeBotLog(a,b,h.ids),[]);
  for(const k in f.ls)if((k==='cos_noguess'||B.SYNC.test(k))&&get(k)===null)set(k,f.ls[k]);
  if(settings)for(const k of B.SETTINGS)if(f.ls[k]!==undefined&&f.ls[k].length<2e4)set(k,f.ls[k]);
  await GDB.retag();
  return{games,saved:h.added};
 }
 async function restore(f,settings){
  if(busy)return;
  busy=true;ui();say(tr('Restoring…'));
  let t;
  try{t=await apply(f,settings)}
  catch(e){
   console.warn(e);busy=false;ui();
   return say(tr('Not everything could be restored: the phone may be out of space. Nothing was removed.'),true);
  }
  const told=t.games||t.saved?tr('Restored.')+' '+I18N.tn(t.games,'{n} new game added.','{n} new games added.')+' '+I18N.tn(t.saved,'{n} saved game added.','{n} saved games added.'):tr('Restored.');
  /* everything reads its data when it starts: start again, on this screen */
  try{set('cos_restored',told);set('cos_back','set');set('cos_fold','app')}catch(e){}
  busy=false;ui();
  if(typeof N.reload==='function'){try{N.lanLeave()}catch(e){}N.reload()}else location.reload();
 }

 const sec=$b('bksec');if(sec)sec.hidden=!can;
 if(can){
  $b('bkSave').onclick=save;$b('bkLoad').onclick=choose;ui();
  const told=get('cos_restored');
  if(told!==null){try{localStorage.removeItem('cos_restored')}catch(e){}say(told)}
 }
 return{write,apply,ui};
})();
