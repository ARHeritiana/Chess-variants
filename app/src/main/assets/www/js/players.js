/* The players of My games. Every name that appears in a game is a player, with their own list of games seen from their
   side. Only some are listed: you, the usernames imported, the owners of imported files and those who played on this
   phone. Everybody else is an opponent, found under the players they met. Usernames of one person can be joined, and the
   names that are yours make one player, "you" (GDB.me). A game between two players is stored once and shown under both.
   Stored in cos_players: {groups: [[names joined, lower case]], acc: [{k: 'cc'|'li', u: username}] imported,
   own: [owners of files], ask: [names to ask about], asked: {name: games when analysis was last offered}, v: 2}.
   Loaded after gamedb.js. */
const Players=(()=>{
 const KEY='cos_players';
 const norm=n=>String(n||'').trim().toLowerCase();
 /* ───── finding a name by typing it ───── */
 /* capitals, accents and the marks between words do not count, nor the order of the words: "magnus carlsen" finds
    "Carlsen, Magnus" and "Magnus_Carlsen" */
 const folded=new Map();
 function fold(t){
  let f=folded.get(t);
  if(f===undefined){
   f=String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[\s,._\-]+/g,' ').trim();
   if(folded.size>50000)folded.clear();folded.set(t,f);
  }
  return f;
 }
 /* what was typed -> a test of a text */
 function finder(q){
  const words=fold(q).split(' ').filter(Boolean),whole=words.join('');
  return text=>{if(!words.length)return true;const t=fold(text);return words.every(w=>t.includes(w))||t.replace(/ /g,'').includes(whole)};
 }
 /* how close the closest of these names is to what was typed: 0 the name itself, 1 it starts so, 2 it holds it */
 function closeness(q,names){
  const f=fold(q).replace(/ /g,'');
  return Math.min(...names.map(n=>{const t=fold(n).replace(/ /g,'');return t===f?0:t.startsWith(f)?1:2}));
 }
 /* not a person: unknown names and the computer opponents, as this app and others write them */
 const NOBODY=/^(|\?|-|white|black|you|anonymous|computer|other device|built-in engine.*|maia \d+|(tojo|rivo|fara|soa|hery|naina|koto|zo|lalao|mamy) \d{3,4}|stockfish( \(\d+\)| \d+| max| level \d+)?)$/;
 /* and the bots' characters, each as its name and its level (the ten above also cover games saved before there were more) */
 let cast=null;
 function nobody(n){
  if(!cast){cast=new Set();if(typeof BOT_ROSTER!=='undefined')for(const k in BOT_ROSTER)BOT_ROSTER[k].forEach((c,i)=>cast.add(c.split(',')[0].toLowerCase()+' '+(600+100*i)))}
  return NOBODY.test(n)||cast.has(n);
 }
 function read(){
  let s={};try{s=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){}
  const names=a=>Array.isArray(a)?a.filter(x=>typeof x==='string'&&x):[];
  return{groups:Array.isArray(s.groups)?s.groups.filter(Array.isArray):[],acc:Array.isArray(s.acc)?s.acc.filter(a=>a&&(a.k==='cc'||a.k==='li')&&a.u):[],
   own:names(s.own),ask:names(s.ask),asked:s.asked&&typeof s.asked==='object'?s.asked:{},v:+s.v||0};
 }
 function write(s){s.groups=s.groups.filter(g=>g.length>1);try{localStorage.setItem(KEY,JSON.stringify(s))}catch(e){}}

 /* the usernames imported from each site; before this list existed only the sync marks remember them */
 function accounts(){
  const L=read().acc.slice(),have=new Set(L.map(a=>a.k+' '+norm(a.u)));
  const add=(k,u)=>{if(u&&!have.has(k+' '+norm(u))){have.add(k+' '+norm(u));L.push({k,u})}};
  const m=GDB.me();add('cc',m.cc);add('li',m.li);
  for(let i=0;i<(localStorage.length||0);i++){const x=/^cos_sync_(cc|li)_(.+)$/.exec(localStorage.key(i)||'');if(x)add(x[1],x[2])}
  return L;
 }
 function addAccount(k,u){const s=read();if(!s.acc.some(a=>a.k===k&&norm(a.u)===norm(u))){s.acc.push({k,u});write(s)}}

 const isMine=name=>GDB.mine().has(norm(name));
 /* have you said what any of your names is? */
 const known=()=>GDB.mine().size>1;

 /* name (lower case) -> the player it belongs to: a joined group, 'me', the name itself, or '' for nobody */
 function ids(s){
  const id=new Map();
  s.groups.forEach((g,i)=>g.forEach(n=>id.set(n,'g'+i)));
  for(const n of GDB.mine())id.set(n,'me');
  return name=>{const n=norm(name);return id.get(n)||(nobody(n)?'':'n:'+n)};
 }
 /* games -> the players in them: {me, listed, name, names, keys, games (their side in .you), n, w, d, l, acc, accounts}.
    You first, then the usernames you imported, then by number of games. */
 function list(games){
  const s=read(),P=new Map(),of=ids(s),own=new Set(s.own.map(norm));
  for(const g of games){
   const w=of(g.w),b=of(g.b);
   for(const k of w===b?[w]:[w,b]){
    if(!k)continue;
    let p=P.get(k);if(!p)P.set(k,p={me:k==='me',seen:new Map(),games:[]});
    for(const[x,name]of[[w,g.w],[b,g.b]])if(x===k&&norm(name)!=='you')p.seen.set(name,(p.seen.get(name)||0)+1);
    /* two usernames of one person playing each other count for neither side */
    p.games.push({...g,you:w===b?'':w===k?'w':'b'});
   }
  }
  const acc=accounts(),out=[];
  for(const p of P.values()){
   const names=[],keys=new Set();
   for(const[name]of[...p.seen].sort((a,b)=>b[1]-a[1]))if(!keys.has(norm(name))){keys.add(norm(name));names.push(name)}
   if(p.me)keys.add('you');
   let w=0,d=0,l=0,a=0,na=0;
   for(const g of p.games){
    if(!GameStats.counted(g))continue;const r=GameStats.resultOf(g),i=g.you==='w'?0:1;
    if(r==='w')w++;else if(r==='d')d++;else l++;
    if(g.st&&g.st.acc[i]!=null){a+=g.st.acc[i];na++}
   }
   const accounts=acc.filter(x=>keys.has(norm(x.u))),owner=[...keys].some(k=>own.has(k));
   const listed=p.me||!!accounts.length||owner||p.games.some(g=>g.src==='app');
   out.push({me:p.me,listed,owner,name:names[0]||'You',names,keys,games:p.games,n:p.games.length,w,d,l,acc:na?a/na:null,accounts});
  }
  return out.sort((a,b)=>b.me-a.me||!!b.accounts.length-!!a.accounts.length||b.n-a.n||a.name.localeCompare(b.name));
 }
 const find=(L,name)=>{const n=norm(name);return L.find(p=>p.keys.has(n))||null};
 /* the players of list() one of whose names fits what was typed, the closest first */
 function search(L,q){
  const fits=finder(q),all=p=>p.me?p.names.concat('you'):p.names;
  return L.filter(p=>all(p).some(fits)).map(p=>[closeness(q,all(p)),p]).sort((a,b)=>a[0]-b[0]||b[1].n-a[1].n||a[1].name.localeCompare(b[1].name)).map(x=>x[1]);
 }

 /* a player's opponents, the most played first: {name, names (as the games write them), n, w, d, l (the player's results
    against them), ids of the games} */
 function opponents(p,L){
  const by=new Map();for(const q of L)for(const k of q.keys)by.set(k,q.name);
  const M=new Map();
  for(const g of p.games){
   if(!g.you)continue;
   const raw=g.you==='w'?g.b:g.w,n=norm(raw);if(nobody(n))continue;
   const name=by.get(n)||raw;let o=M.get(name);if(!o)M.set(name,o={name,names:[name],n:0,w:0,d:0,l:0,ids:[]});
   o.n++;o.ids.push(g.id);if(!o.names.includes(raw))o.names.push(raw);
   if(GameStats.counted(g))o[GameStats.resultOf(g)]++;
  }
  return[...M.values()].sort((a,b)=>b.n-a.n||a.name.localeCompare(b.name));
 }

 /* ───── removing players ───── */
 /* what removing these players (entries of list(), L: all of them) would do: the ids of the games to delete, and how
    many of their games stay because another listed player played them too */
 function removal(chosen,L){
  const out=new Set(chosen.map(p=>p.name+'|'+p.me)),theirs=new Set(),kept=new Set();
  for(const p of L)if(p.listed&&!out.has(p.name+'|'+p.me))for(const g of p.games)kept.add(g.id);
  for(const p of chosen)for(const g of p.games)theirs.add(g.id);
  const ids=[...theirs].filter(id=>!kept.has(id));
  return{ids,shared:theirs.size-ids.length};
 }
 /* stop listing them, and forget what was imported for them, so that a later import starts from nothing */
 function forget(keys){
  const S=new Set([...keys].map(norm)),s=read();
  s.own=s.own.filter(n=>!S.has(norm(n)));s.acc=s.acc.filter(a=>!S.has(norm(a.u)));s.ask=s.ask.filter(n=>!S.has(norm(n)));
  for(const k of S)delete s.asked[k];
  write(s);
  const gone=[];
  for(let i=0;i<(localStorage.length||0);i++){const x=/^cos_sync_(cc|li)_(.+)$/.exec(localStorage.key(i)||'');if(x&&S.has(norm(x[2])))gone.push(x[0])}
  for(const k of gone)localStorage.removeItem(k);
 }

 /* ───── whose games a file holds ───── */
 /* list these players, or stop listing them */
 function follow(names){
  const s=read(),have=new Set(s.own.map(norm));
  for(const n of names)if(!nobody(norm(n))&&!have.has(norm(n))){have.add(norm(n));s.own.push(n)}
  write(s);
 }
 function unfollow(keys){const s=read(),S=new Set([...keys].map(norm));s.own=s.own.filter(n=>!S.has(norm(n)));write(s)}
 /* pairs: [white, black] of each game of a file -> null when there is nothing to ask (your games, or every game is a
    listed player's), {owner} when one name and only one is in every game, else {ask: [names, the most frequent first]} */
 function whose(pairs){
  if(!pairs.length)return null;
  const s=read(),of=ids(s),listed=new Set([...GDB.mine(),...s.own,...accounts().map(a=>a.u)].map(of).filter(Boolean));
  if(pairs.every(p=>p.some(n=>listed.has(of(n)))))return null;
  const C=new Map();
  for(const[w,b]of pairs){
   const seen=new Set();
   for(const name of[w,b]){
    const k=of(name);if(!k||seen.has(k))continue;seen.add(k);
    let c=C.get(k);if(!c)C.set(k,c={k,name,n:0});c.n++;
   }
  }
  const every=[...C.values()].filter(c=>c.n===pairs.length);
  if(every.some(c=>c.k==='me'))return null;
  if(pairs.length>1&&every.length===1)return{owner:every[0].name};
  return{ask:[...C.values()].filter(c=>c.k!=='me'&&!listed.has(c.k)).sort((a,b)=>b.n-a.n||a.name.localeCompare(b.name)).map(c=>c.name)};
 }
 /* a file came in: its owner is listed, or the question of whose games these are waits for an answer */
 function took(pairs){
  const r=whose(pairs);
  if(r&&r.owner)follow([r.owner]);
  else if(r&&r.ask&&r.ask.length){const s=read(),have=new Set(s.ask.map(norm));for(const n of r.ask)if(!have.has(norm(n))){have.add(norm(n));s.ask.push(n)}s.ask=s.ask.slice(0,200);write(s)}
  return r;
 }
 const pending=()=>read().ask;
 function answer(names){follow(names);const s=read();s.ask=[];write(s)}
 /* once, for a library from before only some players were listed: ask about the files already imported */
 function upgrade(games){
  const s=read();if(s.v>=2)return;s.v=2;write(s);
  const listed=new Set();for(const p of list(games))if(p.listed)for(const k of p.keys)listed.add(k);
  took(games.filter(g=>g.src==='pgn'&&!listed.has(norm(g.w))&&!listed.has(norm(g.b))).map(g=>[g.w,g.b]));
 }
 /* analysis is offered once for a player, and again when they have new games */
 const offered=p=>{const s=read();return Math.max(0,...[...p.keys].map(k=>+s.asked[k]||0))};
 function setOffered(p){const s=read();for(const k of p.keys)s.asked[k]=p.n;write(s)}

 /* ───── one person, several names ─────  (after any of these, GDB.retag() works out your side again) */
 /* these names, and the names joined to them, are yours */
 function claim(names){
  const s=read(),m=GDB.me(),all=new Map(names.map(n=>[norm(n),n]));
  s.groups=s.groups.filter(g=>{if(!g.some(n=>all.has(n)))return true;for(const n of g)if(!all.has(n))all.set(n,n);return false});
  const mine=GDB.mine();
  for(const[n,name]of all)if(n&&!mine.has(n))m.names.push(name);
  GDB.setMe(m);write(s);
 }
 /* these names are not yours; several of them stay together as one player */
 function unclaim(names){
  const S=new Set(names.map(norm)),m=GDB.me(),s=read();
  m.names=m.names.filter(n=>!S.has(norm(n)));if(S.has(norm(m.cc)))m.cc='';if(S.has(norm(m.li)))m.li='';
  GDB.setMe(m);S.delete('you');S.delete('');
  if(S.size>1){s.groups.push([...S]);write(s)}
 }
 /* two players are the same person */
 function join(p,q){
  if(p.me||q.me)return claim((p.me?q:p).names);
  const all=new Set([...p.keys,...q.keys]),s=read();
  s.groups=s.groups.filter(g=>{if(!g.some(n=>all.has(n)))return true;g.forEach(n=>all.add(n));return false});
  s.groups.push([...all]);write(s);
 }
 /* one name of a player is somebody else's after all */
 function split(p,name){
  if(p.me)return unclaim([name]);
  const n=norm(name),s=read();s.groups=s.groups.map(g=>g.filter(x=>x!==n));write(s);
 }
 return{list,find,search,finder,closeness,opponents,claim,unclaim,join,split,follow,unfollow,removal,forget,whose,took,pending,answer,upgrade,offered,setOffered,addAccount,accounts,isMine,known,norm};
})();
