/* The players of My games. Every name that appears in a game is a player, with their own list of games seen from their
   side, so games imported before need no work. Usernames of one person can be joined, and the names that are yours make
   one player, "you" (GDB.me). A game between two players is stored once and listed under both.
   Stored in cos_players: {groups: [[names joined, lower case]], acc: [{k: 'cc'|'li', u: username}] imported}.
   Loaded after gamedb.js. */
const Players=(()=>{
 const KEY='cos_players';
 const norm=n=>String(n||'').trim().toLowerCase();
 /* not a person: unknown names and the computer opponents, as this app and others write them */
 const NOBODY=/^(|\?|-|white|black|you|anonymous|computer|other device|built-in engine.*|maia \d+|stockfish( \(\d+\)| \d+| max| level \d+)?)$/;
 function read(){
  try{const s=JSON.parse(localStorage.getItem(KEY)||'{}');return{groups:Array.isArray(s.groups)?s.groups.filter(Array.isArray):[],acc:Array.isArray(s.acc)?s.acc.filter(a=>a&&(a.k==='cc'||a.k==='li')&&a.u):[]}}
  catch(e){return{groups:[],acc:[]}}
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

 /* games -> the players in them: {me, name, names, keys, games (their side in .you), n, w, d, l, acc, accounts}.
    You first, then the usernames you imported, then by number of games. */
 function list(games){
  const s=read(),id=new Map(),P=new Map();
  s.groups.forEach((g,i)=>g.forEach(n=>id.set(n,'g'+i)));
  for(const n of GDB.mine())id.set(n,'me');
  const of=name=>{const n=norm(name);return id.get(n)||(NOBODY.test(n)?'':'n:'+n)};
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
   out.push({me:p.me,name:names[0]||'You',names,keys,games:p.games,n:p.games.length,w,d,l,acc:na?a/na:null,accounts:acc.filter(x=>keys.has(norm(x.u)))});
  }
  return out.sort((a,b)=>b.me-a.me||!!b.accounts.length-!!a.accounts.length||b.n-a.n||a.name.localeCompare(b.name));
 }
 const find=(L,name)=>{const n=norm(name);return L.find(p=>p.keys.has(n))||null};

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
 return{list,find,claim,unclaim,join,split,addAccount,accounts,isMine,known,norm};
})();
