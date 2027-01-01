/* "Check for new games online": whether the players imported from chess.com or Lichess have played since their last
   import. Off unless it is turned on (cos_newcheck), and nothing is asked of any site while it is off. It looks when My
   games is open, at most once an hour for each account, and when Check now is tapped; it only counts, so nothing is
   added until the games are imported. What it found is kept in cos_newgames: {'li name': {at: the import it was counted
   against, t: when, n, more}}, and is void after the next import. Loaded after players.js and online.js. */
const NewGames=(()=>{
 const ON='cos_newcheck',KEY='cos_newgames',EVERY=36e5;
 const subs=[],tried=new Map();
 let busy=false,failed=false,turn=0;
 const changed=()=>{for(const f of subs)try{f()}catch(e){console.error(e)}};
 const on=()=>{try{return localStorage.getItem(ON)==='1'}catch(e){return false}};
 const read=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){return{}}};
 const write=v=>{try{localStorage.setItem(KEY,JSON.stringify(v))}catch(e){}};
 const id=(k,u)=>k+' '+Players.norm(u);
 /* the imported accounts: the only ones that can be asked about */
 const accounts=()=>Players.accounts().map(a=>({k:a.k,u:a.u,key:id(a.k,a.u),at:Online.syncedAt(a.k,a.u)})).filter(a=>a.at);
 const valid=(S,a)=>S[a.key]&&S[a.key].at===a.at?S[a.key]:null;
 /* new games of these accounts (a player's) -> {n, more} */
 function count(accs){
  let n=0,more=false;
  if(on()){const S=read();for(const a of accs){const key=id(a.k,a.u),r=S[key];if(r&&r.at===Online.syncedAt(a.k,a.u)){n+=+r.n||0;more=more||!!r.more}}}
  return{n,more};
 }
 function label(c){return c.n?I18N.tn(c.n,'1 new','{n} new',{n:c.more?c.n+'+':c.n}):''}
 /* the line under the switch */
 function status(){
  if(!on())return tr('Off: nothing is looked up online.');
  if(busy)return tr('Checking…');
  if(failed)return tr('Could not check. Check the internet and try again.');
  const S=read(),R=accounts().map(a=>valid(S,a)).filter(Boolean);
  if(!R.length)return tr('Imported within the last hour.');
  const t=new Date(Math.max(...R.map(r=>r.t))).toLocaleTimeString(I18N.locale,{hour:'2-digit',minute:'2-digit'});
  return R.some(r=>r.n)?tr('New games found. Checked at {t}.',{t}):tr('No new games. Checked at {t}.',{t});
 }
 /* all: every account now (Check now); else those not looked at, nor imported, within the hour */
 async function check(all){
  if(busy||!on()||Online.busy)return;
  const S=read(),now=Date.now();
  const due=accounts().filter(a=>{const r=valid(S,a);return all||now-Math.max(a.at,tried.get(a.key)||0,r?r.t:0)>EVERY});
  if(!due.length)return;
  busy=true;failed=false;const mine=++turn;changed();
  for(const a of due){
   tried.set(a.key,Date.now());
   try{
    const r=await Online.look(a.k,a.u);
    if(mine!==turn)return;
    if(r){const V=read();V[a.key]={at:a.at,t:Date.now(),n:r.n,more:r.more};write(V);changed()}
   }catch(e){
    if(mine!==turn)return;
    if(e&&e.message==='stopped'){tried.delete(a.key);break}/* an import started */
    failed=true;
   }
  }
  busy=false;changed();
 }
 function set(v){
  try{localStorage.setItem(ON,v?'1':'0')}catch(e){}
  turn++;busy=false;failed=false;Online.stopLooking();tried.clear();changed();
  if(v)check(true);
 }
 return{on,set,check,count,label,status,accounts,onChange:f=>subs.push(f),get busy(){return busy}};
})();
