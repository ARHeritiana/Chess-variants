/* Your classical games, all in one place: the ones played in the app and the ones imported from a PGN file, chess.com or
   Lichess. They are kept in the phone's database (IndexedDB), which holds tens of thousands of games, unlike the Saved
   games list. Each record carries the moves (as coordinates), who played, how it ended, and, once analysed, a summary
   for the stats; the full analysis is kept beside it. Loaded after games.js and explore.js. */
const GDB=(()=>{
 const DBN='cos_games';
 let db=null,opening=null;
 const L=[],keys=new Map(),mem=new Map(),subs=[];
 const changed=()=>{for(const f of subs)try{f()}catch(e){console.error(e)}};
 const req=r=>new Promise((res,rej)=>{r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
 const done=t=>new Promise((res,rej)=>{t.oncomplete=()=>res();t.onerror=t.onabort=()=>rej(t.error||new Error('not written'))});
 /* everything is read once into memory; without a database (a very old WebView) it lasts until the app closes */
 function ready(){
  if(opening)return opening;
  return opening=(async()=>{
   try{
    const r=indexedDB.open(DBN,1);
    r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore('games',{keyPath:'id'});d.createObjectStore('an',{keyPath:'id'})};
    db=await req(r);
    for(const g of await req(db.transaction('games').objectStore('games').getAll())){L.push(g);keys.set(g.key,g.id)}
   }catch(e){db=null;console.warn('no database: '+(e&&e.message))}
   changed();
  })();
 }
 function put0(g){const i=L.findIndex(x=>x.id===g.id);if(i<0)L.push(g);else L[i]=g;keys.set(g.key,g.id)}
 let nextId=0;
 const newId=()=>{nextId=Math.max(nextId+1,Date.now()*100);return nextId};
 async function write(store,items){
  if(!db)return;const t=db.transaction(store,'readwrite'),s=t.objectStore(store);
  for(const x of items)s.put(x);await done(t);
 }
 /* adds the games that are not there yet; a game already there gets what the new copy knows and it does not */
 async function add(recs){
  await ready();const fresh=[],grown=[];
  for(const r of recs){
   const id=keys.get(r.key);
   if(id==null){r.id=newId();keys.set(r.key,r.id);L.push(r);fresh.push(r);continue}
   const o=L.find(x=>x.id===id);if(!o)continue;let more=false;
   for(const k of['lev','acc','clk','url','speed','end','you','we','be'])if((o[k]==null||o[k]==='')&&r[k]!=null&&r[k]!==''){o[k]=r[k];more=true}
   if(more)grown.push(o);
  }
  if(fresh.length||grown.length){await write('games',[...fresh,...grown]);changed()}
  return{added:fresh.length,dup:recs.length-fresh.length};
 }
 async function save(g,quiet){await ready();put0(g);await write('games',[g]);if(!quiet)changed()}
 async function saveAn(a){if(!db){mem.set(a.id,a);return}await write('an',[a])}
 async function getAn(id){await ready();if(!db)return mem.get(id)||null;return await req(db.transaction('an').objectStore('an').get(id))||null}
 /* changes a stored analysis in one transaction, so that two writers never undo each other; nothing when there is none */
 async function patchAn(id,fn){
  await ready();
  if(!db){const a=mem.get(id);if(a)fn(a);return}
  const t=db.transaction('an','readwrite'),s=t.objectStore('an'),end=done(t),r=s.get(id);
  r.onsuccess=()=>{if(r.result){fn(r.result);s.put(r.result)}};
  await end;
 }
 async function remove(ids){
  await ready();const S=new Set(ids);
  for(let i=L.length-1;i>=0;i--)if(S.has(L[i].id)){keys.delete(L[i].key);L.splice(i,1)}
  if(db){const t=db.transaction(['games','an'],'readwrite');for(const id of ids){t.objectStore('games').delete(id);t.objectStore('an').delete(id)}await done(t)}
  else for(const id of ids)mem.delete(id);
  changed();
 }
 const get=id=>L.find(x=>x.id===id)||null;

 /* ───── who is "you" ───── */
 const ME_KEY='cos_me';
 function me(){try{const m=JSON.parse(localStorage.getItem(ME_KEY)||'{}');return{names:Array.isArray(m.names)?m.names:[],cc:m.cc||'',li:m.li||''}}catch(e){return{names:[],cc:'',li:''}}}
 function setMe(m){try{localStorage.setItem(ME_KEY,JSON.stringify(m))}catch(e){}}
 const norm=n=>String(n||'').trim().toLowerCase();
 function mine(){const m=me();return new Set([...m.names,m.cc,m.li,'you'].map(norm).filter(Boolean))}
 /* 'w', 'b', or '' when neither (or both) of the players is one of your names */
 function sideOf(w,b,set){set=set||mine();const x=set.has(norm(w)),y=set.has(norm(b));return x&&!y?'w':y&&!x?'b':''}
 /* your names changed: work out again which side you played in every imported game */
 async function retag(){
  await ready();const S=mine(),moved=[];
  for(const g of L){if(g.src==='app')continue;const y=sideOf(g.w,g.b,S);if(y!==g.you){g.you=y;moved.push(g)}}
  if(moved.length){await write('games',moved);changed()}
  return moved.length;
 }
 /* the name most games have in common, when it is nobody we know yet: it is probably yours */
 function guessName(){
  const S=mine(),n=new Map();let total=0;
  for(const g of L){if(g.src==='app'||g.you)continue;total++;for(const p of new Set([g.w,g.b]))if(p&&!S.has(norm(p)))n.set(p,(n.get(p)||0)+1)}
  const top=[...n].sort((a,b)=>b[1]-a[1]);
  return total>=3&&top[0]&&top[0][1]>=total*.6&&(!top[1]||top[1][1]<top[0][1])?top[0][0]:'';
 }

 /* ───── building records ───── */
 const flat=f=>{const m=mode;mode='flat';try{return f()}finally{mode=m}};
 const uciOf=m=>sq(m.fx,m.fy)+sq(m.tx,m.ty)+(m.pr||'');
 /* replays the moves as written (SAN or coordinates) -> {uci, eco, op}, or null when one is not a legal move */
 function replay(fen0,tokens){
  return flat(()=>{
   const p=parseFEN(fen0||START);if(!p)return null;
   let st=p.s;const out=[],book=!fen0&&typeof xpBook==='function'?xpBook():null;let e=-1;
   for(let i=0;i<tokens.length;i++){
    const r=moveFromToken(st,legal(st),tokens[i]);if(!r.m)return null;
    out.push(uciOf(r.m));st=apply(st,r.m);
    if(book&&i<40){const n=book.get(xpKey(st));if(n&&n.e>=0)e=n.e}
   }
   const o=e>=0?xpName(e):null;
   return{uci:out.join(' '),eco:o?o.eco:'',op:o?o.name:''};
  });
 }
 /* "180+2" and the like -> bullet, blitz, rapid, classical, daily or '' */
 function speedOf(tc){
  const s=String(tc||'');if(/^1\/\d+$/.test(s))return'daily';
  const m=/^(\d+)(?:\+(\d+))?$/.exec(s);if(!m)return'';
  const t=+m[1]+40*(+m[2]||0);return t<=0?'':t<180?'bullet':t<480?'blitz':t<1500?'rapid':'classical';
 }
 function dateOf(tags){
  const d=/^(\d{4})\.(\d\d)\.(\d\d)/.exec(tags.UTCDate||tags.Date||'');if(!d)return 0;
  const t=/^(\d\d):(\d\d):(\d\d)/.exec(tags.UTCTime||tags.StartTime||'');
  return Date.UTC(+d[1],+d[2]-1,+d[3],t?+t[1]:12,t?+t[2]:0,t?+t[3]:0);
 }
 /* how a game ended: mate, resign, time, abandoned, stalemate, repetition, agreed, material, fifty or '' */
 function endOf(text,uci,fen0,res){
  const t=String(text||'').toLowerCase();
  if(/checkmate/.test(t))return'mate';if(/resign/.test(t))return'resign';if(/on time|time forfeit|timeout|ran out/.test(t))return'time';
  if(/abandon/.test(t))return'abandoned';if(/stalemate/.test(t))return'stalemate';if(/repetition/.test(t))return'repetition';
  if(/agree/.test(t))return'agreed';if(/insufficient/.test(t))return'material';if(/50|fifty|seventy/.test(t))return'fifty';
  const last=flat(()=>{const p=parseFEN(fen0||START);let st=p.s;for(const u of uci?uci.split(' '):[])st=apply(st,fromUci(st,u));return legal(st).length?'':check(st,st.t==='w')?'mate':'stalemate'});
  return last||(res==='1-0'||res==='0-1'?'resign':'');
 }
 /* the move of position st that coordinates name */
 function fromUci(st,u){
  const fx=FL.indexOf(u[0]),fy=8-u[1],tx=FL.indexOf(u[2]),ty=8-u[3];
  const m=legal(st).find(m=>m.fx===fx&&m.fy===fy&&m.tx===tx&&m.ty===ty);
  if(!m)throw new Error('illegal move '+u);return u[4]?{...m,pr:u[4]}:m;
 }
 /* clock times left after each move, in seconds, from [%clk h:mm:ss] comments */
 function clocksIn(raw,n){
  const out=[],re=/\[%clk\s+(\d+):(\d\d):(\d\d(?:\.\d+)?)\]/g;let m;
  while((m=re.exec(raw)))out.push(Math.round(+m[1]*3600+ +m[2]*60+ +m[3]));
  return out.length>=n-1&&out.length<=n+1?out.slice(0,n):null;
 }
 /* the identity of a game, whichever way it arrived */
 const keyOf=r=>[r.uci,norm(r.w),norm(r.b),r.res,r.date?new Date(r.date).toISOString().slice(0,10):''].join('|');
 /* {src, tags, moves (as written), res, raw, ...extras} -> a record, {skip} for another variant, or {bad} */
 function record(x){
  const T=x.tags||{};
  if(typeof variantOf==='function'&&variantOf(T.Variant)!=='flat')return{skip:1};
  const fen0=T.FEN&&flat(()=>{const p=parseFEN(T.FEN);return p&&!posProblem(p)?T.FEN:null});
  if(T.FEN&&!fen0)return{bad:1};
  const start=fen0&&fen0.split(' ').slice(0,3).join(' ')===START.split(' ').slice(0,3).join(' ')?undefined:fen0||undefined;
  const R=replay(start,x.moves||[]);
  if(!R||!R.uci)return{bad:1};
  const n=R.uci.split(' ').length,clean=v=>{v=String(v||'').replace(/[\u0000-\u001f<>]/g,' ').trim().slice(0,60);return v==='?'?'':v},num=v=>+v>0&&+v<4000?+v:0;
  const RES=/^(1-0|0-1|1\/2-1\/2)$/,res=RES.test(x.res)?x.res:RES.test(T.Result)?T.Result:'*';
  const w=clean(T.White),b=clean(T.Black),date=x.date||dateOf(T);
  const r={src:x.src||'pgn',date,added:Date.now(),w,b,we:num(T.WhiteElo),be:num(T.BlackElo),res,speed:x.speed!=null?x.speed:speedOf(T.TimeControl),tc:clean(T.TimeControl),
   end:x.end||endOf(T.Termination,R.uci,start,res),eco:R.eco,op:R.op,fen0:start,uci:R.uci,n,url:x.url||(/^https:\/\//.test(T.Link||T.Site||'')?T.Link||T.Site:''),
   acc:x.acc||null,lev:x.lev||null,clk:x.clk||(x.raw?clocksIn(x.raw,n):null),st:null};
  r.you=x.you!=null?x.you:sideOf(w,b);
  r.key=keyOf(r);
  return r;
 }
 /* the games of a PGN text -> {recs, bad, skip} */
 function fromPGN(text,extra){
  const out={recs:[],bad:0,skip:0};
  for(const g of pgnGames(text)){
   const r=g.err||!g.moves.length?{bad:1}:record({...extra,tags:g.tags,moves:g.moves,res:g.res,raw:g.raw});
   if(r.bad)out.bad++;else if(r.skip)out.skip++;else out.recs.push(r);
  }
  return out;
 }
 return{ready,add,save,saveAn,getAn,patchAn,remove,get,all:()=>L,onChange:f=>subs.push(f),me,setMe,mine,sideOf,retag,guessName,
  record,fromPGN,replay,fromUci,speedOf,endOf,keyOf};
})();
