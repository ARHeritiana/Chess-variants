/* Press and hold on an item opens what can be done with it, in a sheet from the bottom, as in the Lichess app.
   Hold.add(selector, el => ({title, sub, items: [{label, icon, danger, confirm, run}]}) or null) registers a kind of
   item. Hold.open also shows an explanation: {title, text: [paragraphs], items}, or an element of its own: {body}. An
   item with icon '' has none. An item with "confirm" asks for a second tap, with those words on it, before it runs. */
const Hold=(()=>{
 const kinds=[],WAIT=450,SLOP=10;
 let t=0,x=0,y=0,eat=0,box=null,back=null;
 const esc=s=>String(s).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
 function find(el){
  for(const k of kinds){const m=el&&el.closest&&el.closest(k.sel);if(m){const what=k.make(m);if(what&&what.items.length)return what}}
  return null;
 }
 function close(){
  if(!box)return false;const gone=box;box=null;document.documentElement.classList.remove('holding');
  /* the sheet goes back down, the way it came up */
  if(gone.animate&&typeof animOn!=='undefined'&&animOn){
   const t={duration:200,easing:'cubic-bezier(.4,0,1,1)',fill:'forwards'};
   gone.style.pointerEvents='none';gone.querySelector('.hs').animate([{transform:'none'},{transform:'translateY(100%)'}],t);
   gone.animate([{opacity:1},{opacity:0}],t).onfinish=()=>gone.remove();
  }else gone.remove();
  if(back&&back.isConnected)try{back.focus({preventScroll:true})}catch(e){}back=null;return true;
 }
 function open(what,from){
  close();back=from||null;
  box=document.createElement('div');box.id='hold';
  box.innerHTML='<div class="hs" role="dialog" aria-modal="true" aria-label="'+esc(what.title)+'"><div class="hg" aria-hidden="true"></div>'+
   '<div class="ht"><b>'+esc(what.title)+'</b>'+(what.sub?'<small>'+esc(what.sub)+'</small>':'')+'</div>'+
   (what.text?'<div class="hx">'+what.text.map(t=>'<p>'+esc(t)+'</p>').join('')+'</div>':'')+
   what.items.map((i,n)=>'<button data-n="'+n+'"'+(i.danger?' class="bad"':i.on?' class="sel" aria-current="true"':'')+'>'+(typeof ico==='function'&&i.icon!==''?ico(i.icon||'more'):'')+'<span>'+esc(i.label)+'</span></button>').join('')+'</div>';
  if(what.body){const hs=box.querySelector('.hs');hs.insertBefore(what.body,hs.querySelector('.hs>button'))}
  let armed=-1;
  box.addEventListener('click',e=>{
   e.stopPropagation();
   const b=e.target.closest('button[data-n]');if(!b){if(!e.target.closest('.hs'))close();return}
   const n=+b.dataset.n,i=what.items[n];
   if(i.confirm&&armed!==n){armed=n;b.querySelector('span').textContent=i.confirm;return}
   close();i.run();
  });
  document.body.appendChild(box);document.documentElement.classList.add('holding');
  const first=box.querySelector('button');if(first)first.focus({preventScroll:true});
 }
 const stop=()=>{clearTimeout(t);t=0};
 function fire(target){
  stop();const what=find(target);if(!what)return false;
  eat=Date.now();if(typeof vib==='function')try{vib('move')}catch(e){}
  open(what,target.closest('button'));return true;
 }
 document.addEventListener('pointerdown',e=>{
  stop();if(box||e.button>0||!find(e.target))return;
  x=e.clientX;y=e.clientY;const target=e.target;t=setTimeout(()=>fire(target),WAIT);
 },true);
 document.addEventListener('pointermove',e=>{if(t&&Math.hypot(e.clientX-x,e.clientY-y)>SLOP)stop()},true);
 for(const ev of['pointerup','pointercancel','scroll'])document.addEventListener(ev,stop,true);
 /* the tap that ends the hold must not also open the item */
 document.addEventListener('click',e=>{if(eat&&Date.now()-eat<900&&!(box&&box.contains(e.target))){e.stopPropagation();e.preventDefault()}eat=0},true);
 /* Android sends this for a long press; a mouse's right button does too */
 document.addEventListener('contextmenu',e=>{if(box){e.preventDefault();return}if(find(e.target)){e.preventDefault();if(!eat||Date.now()-eat>900)fire(e.target)}},true);
 document.addEventListener('keydown',e=>{if(box&&e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}},true);
 const prevBack=window.__back;
 window.__back=()=>close()||(prevBack?prevBack():false);
 return{add:(sel,make)=>kinds.push({sel,make}),open,close,get on(){return!!box}};
})();

/* the kinds of item that have actions */
Hold.add('#mg .mgo, #mg .mgp[data-pl], #mg .mgp[data-opp]',b=>typeof MG!=='undefined'?MG.held(b):null);
Hold.add('#hl .hr',row=>row.held?row.held():null);
Hold.add('.rprow',row=>row.held?row.held():null);
/* a move in the list under the board: the position after it, and the game so far */
Hold.add('#ml .pl',el=>{
 if(el.classList.contains('xl')||typeof BX!=='undefined'&&BX)return null;
 return{title:el.textContent.trim(),items:[
  {label:tr('Show this position'),icon:'eye',run:()=>el.click()},
  {label:tr('Copy PGN'),icon:'copy',run:()=>{document.getElementById('cpg').click();toast(tr('Copied ✓'))}}]};
});

