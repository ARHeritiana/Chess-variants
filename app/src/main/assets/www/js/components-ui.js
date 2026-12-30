/* Settings > Updates > Engines and data: looks for newer versions of the outside pieces (components.js), with the app's
   own update check. The app cannot swap one in by itself: a newer piece arrives with an app update. Only in the Android
   app (Updater.java fetches the addresses; the page itself cannot reach other sites). */
{
 const ok=!!NA&&typeof NA.componentCheck==='function',box=document.getElementById('compbox');
 if(box)box.hidden=!ok;
 if(ok){
  const KEY='cos_comp';
  let S={at:0,res:{},seen:''};
  try{S={...S,...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch(e){}
  const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
  let waiting=0;
  /* a result counts only for the version this app has now: an app update clears what it brought */
  const result=c=>{const r=S.res[c.id];return r&&r.have===c.have?r:null};
  const newer=()=>COMPONENTS.filter(c=>{const r=result(c);return r&&r.newer});
  function render(){
   const n=newer().length,seen=COMPONENTS.filter(result).length;
   document.getElementById('compsum').textContent=tr('Engines and data')+(waiting?tr(' · checking…'):n?tr(' · {n} newer',{n}):seen?tr(' · no newer found'):'');
   document.getElementById('compl').innerHTML=COMPONENTS.map(c=>{const r=result(c),
    say=!r?tr('not checked yet'):r.err?tr('could not check'):r.newer?'<b>'+tr('newer: {v}',{v:r.found})+'</b>':tr('up to date');
    return'<li><b>'+c.name+'</b> '+(c.kind==='commit'||c.kind==='release'||c.kind==='model'?tr('as of {d}',{d:c.have}):c.have)+' <span class="dim">('+tr(c.use)+')</span>'+tr(': ')+say+'</li>'}).join('');
  }
  function banner(){
   const n=newer(),sig=n.map(c=>c.id+':'+result(c).found).join(),el=document.getElementById('updbar');
   if(!n.length||sig===S.seen||!el||!el.hidden)return;/* an app update's banner comes first */
   updBar(n.length===1?tr('A newer {name} is out. It reaches the app with a later update.',{name:n[0].name}):tr('Newer versions of {n} engines or data sets are out. See Settings > Updates.',{n:n.length}),
    ['OK',()=>{S.seen=sig;save();updBar(null)}]);
  }
  window.__comp=(id,body,err)=>{
   const c=COMPONENTS.find(x=>x.id===id);if(!c)return;
   let r;try{if(err)throw new Error(err);r=Components.read(c,body)}catch(e){r={err:true}}
   S.res[id]={...r,have:c.have};if(waiting>0)waiting--;save();render();if(!waiting)banner();
  };
  window.compCheck=()=>{if(waiting)return;waiting=COMPONENTS.length;S.at=Date.now();save();render();
   for(const c of COMPONENTS)NA.componentCheck(c.id,Components.url(c))};
  render();
  /* a part that arrived with an app update has no answer yet, and the next regular check can be a day away: ask now */
  let auto=true;try{auto=localStorage.getItem('cos_updauto')!=='0'}catch(e){}
  if(auto&&S.at&&COMPONENTS.some(c=>!result(c)))setTimeout(compCheck,6000);
 }
}
