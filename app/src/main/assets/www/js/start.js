/* Navigation. Five tabs along the bottom (Play, Puzzles, Learn, Games, Settings) are the app's pages; the board is its
   own full screen over them, with a back arrow. The board (Classical or a variant) is picked with the button at the top
   of every tab: it is the Play tab's surface (sM), and the Puzzles, Learn and Games lists follow it (worldSync). */
let lastWorld=null;
function worldSync(){
 if(typeof sM==='undefined'||sM===lastWorld)return;lastWorld=sM;
 if(typeof lnList==='function'){const p=document.getElementById('p_learn');if(p&&!p.hidden)lnList()}
 if(typeof histRender==='function')histRender();
 if(typeof pzSync==='function')pzSync();
}
const NAV=(()=>{
 const R=document.documentElement,$=i=>document.getElementById(i),page=$('page'),bar=$('tabs'),sw=$('bsw'),drawer=$('vd'),scrim=$('vsc'),list=$('vdL');
 const TITLE={new:tr('Play'),pz:tr('Puzzles'),learn:tr('Learn'),lib:tr('Games'),set:tr('Settings')};
 /* the side menu's groups, by MODES key. A key that is not in MODES is skipped, and a mode that is in no group is
    listed under "More variants", so a new variant shows up by itself. sub: a group that folds into a sub-menu. */
 const GROUPS=[{keys:['flat']},{title:tr('Shuffled start'),keys:['frc']},{title:tr('Joined edges'),keys:['cyl']},
  {title:tr('Bouncing bishops and queens'),keys:['bs','ba'],sub:{bs:tr('Off the side walls'),ba:tr('Off all four walls')}}];
 /* from: the tab a full screen (puzzle, lesson, review, explorer, My games) was opened from, to go back to */
 let from=null,cur='new';
 const on=()=>!page.hidden;
 const sub=()=>(typeof PZ!=='undefined'&&PZ.on)||(typeof LN!=='undefined'&&LN.on)||(typeof RV!=='undefined'&&RV.on)||(typeof BX!=='undefined'&&!!BX)||(typeof MG!=='undefined'&&MG.on);

 /* ───── the pages ───── */
 /* where the tab was scrolled to when a screen opened over it */
 let kept=null;
 const still=()=>{for(const x of document.querySelectorAll('#pgb>.pane.in'))x.classList.remove('in')};
 function show(t){
  if(!TITLE[t])t='new';const same=on()&&t===cur,again=!on()&&t===cur&&kept!==null;cur=t;
  if(typeof closeMenu==='function'&&$('menu').classList.contains('open')){const f=from;closeMenu();from=f}
  page.hidden=false;bar.hidden=false;R.classList.add('nav');
  if(!same)secClose();
  if(typeof stg==='function'){stg();updVw()}
  $('pgT').textContent=TITLE[t];tab(t);cont();chip();pop(false);
  if(again)page.scrollTop=kept;
  else if(!same){page.scrollTop=0;const p=$('p_'+t);if(p)stag(p)}
  if(typeof NA!=='undefined'&&NA)try{NA.menuState(true)}catch(e){}
 }
 function hide(){
  if(!on())return;pop(false);kept=page.scrollTop;still();page.hidden=true;bar.hidden=true;R.classList.remove('nav');
  if(typeof tk!=='undefined')tk=Date.now();
  if(typeof NA!=='undefined'&&NA)try{NA.menuState(false)}catch(e){}
 }
 /* closeMenu() means "show the board": remember which tab that was from */
 function left(){if(on()){from=cur;hide()}}
 /* a full screen has closed: back to the tab it came from */
 function ret(){if(!from||on()||sub())return;const f=from;from=null;show(f)}

 /* ───── Settings: a list of sections, each opening as a screen of its own with a back arrow ───── */
 const set=$('p_set'),secs=[...set.querySelectorAll('details.sec')];let sec=null;
 function secShow(d){
  if(d===sec)return;const was=sec;sec=d;still();set.classList.toggle('one',!!d);page.classList.toggle('sub',!!d);secs.forEach(x=>x.classList.toggle('cur',x===d));
  $('pgBk').hidden=!d;$('pgT').textContent=d?d.querySelector('summary b').textContent:TITLE[cur];
  if(d||was)page.scrollTop=0;
 }
 function secClose(){if(!sec)return false;const d=sec;secShow(null);d.open=false;return true}
 secs.forEach(d=>d.addEventListener('toggle',()=>{if(d.open)secShow(d);else if(sec===d)secShow(null)}));
 /* a section's row opens its screen at once, so that the screen can slide in whole */
 secs.forEach(d=>d.querySelector('summary').addEventListener('click',e=>{e.preventDefault();d.open=true;secShow(d)}));
 $('pgBk').addEventListener('click',secClose);

 /* ───── the running game, at the top of Play ───── */
 function cont(){
  const b=$('cont');if(!b)return;
  const any=typeof sans!=='undefined'&&sans.length>0;b.hidden=!any;if(!any)return;
  let thumb='';try{const u=$('cv').toDataURL();if(u.length>100)thumb='<img class="cth" alt="" src="'+u+'">'}catch(e){}
  b.innerHTML=thumb+'<span><b>'+(over?tr('Back to the last game'):tr('Continue your game'))+'</b><small>'+tr(MODES[mode].name)+' \u00b7 '+tr('move {n}',{n:Math.floor((sans.length-1)/2)+1})+'</small></span>'+(typeof ico==='function'?ico('play'):'');
 }
 $('cont').addEventListener('click',()=>{sM=mode;stg();from=null;hide()});

 /* ───── which game: the button at the top right opens the side menu of variants from its side ───── */
 const guest=()=>typeof LAN!=='undefined'&&LAN.role==='join'&&typeof sO!=='undefined'&&sO==='n';
 function chip(){
  sw.innerHTML='<span>'+tr(MODES[sM].name)+'</span><i aria-hidden="true"></i>';
  sw.setAttribute('aria-label',tr('Game: {name}. Change',{name:tr(MODES[sM].name)}));sw.disabled=guest();
 }
 const first=t=>String(t||'').replace(/\*\*/g,'').split(/(?<=\.)\s/)[0];
 function item(k,name,sub){
  return'<button class="vdi'+(k===sM?' on':'')+'" data-w="'+k+'" aria-pressed="'+(k===sM)+'">'+(ICO[k]||ICO.flat)+'<span><b>'+name+'</b>'+(sub?'<small>'+sub+'</small>':'')+'</span></button>';
 }
 function variants(){
  const seen=new Set(),group=g=>{
   const keys=g.keys.filter(k=>MODES[k]);keys.forEach(k=>seen.add(k));if(!keys.length)return'';
   const items=keys.map(k=>item(k,g.sub?g.sub[k]:tr(MODES[k].name),g.sub?'':k==='flat'?tr('Standard chess.'):first(tr(MODES[k].info)))).join('');
   if(g.sub)return'<details class="vds"'+(keys.includes(sM)?' open':'')+'><summary>'+g.title+'</summary>'+items+'</details>';
   return(g.title?'<div class="lb">'+g.title+'</div>':'')+items;
  };
  let h=GROUPS.map(group).join('');
  h+=group({title:tr('More variants'),keys:Object.keys(MODES).filter(k=>!seen.has(k))});
  list.innerHTML=h;
 }
 function pop(open){
  const was=sw.getAttribute('aria-expanded')==='true';sw.setAttribute('aria-expanded',open);
  if(!open&&was&&drawer.animate&&typeof Motion!=='undefined'&&Motion.can()){
   const t={duration:220,easing:'cubic-bezier(.4,0,1,1)',fill:'forwards'},
    a=drawer.animate([{transform:'none'},{transform:'translateX(100%)'}],t),b=scrim.animate([{opacity:1},{opacity:0}],t);
   const done=()=>{if(sw.getAttribute('aria-expanded')!=='true')drawer.hidden=scrim.hidden=true;a.cancel();b.cancel()};
   a.onfinish=done;
  }else drawer.hidden=scrim.hidden=!open;
  if(open){variants();const b=list.querySelector('.on');if(b)b.focus({preventScroll:true})}
 }
 sw.addEventListener('click',()=>pop(true));
 $('vdX').addEventListener('click',()=>pop(false));
 scrim.addEventListener('click',()=>pop(false));
 list.addEventListener('click',e=>{const b=e.target.closest('button[data-w]');if(!b)return;setWorld(b.dataset.w);chip();cont();pop(false)});

 bar.addEventListener('click',e=>{const b=e.target.closest('button[data-t]');if(b){from=null;if(b.dataset.t===cur)secClose();show(b.dataset.t)}});
 document.querySelectorAll('[data-mg]').forEach(b=>b.addEventListener('click',()=>{if(typeof MG!=='undefined')MG.show(b.dataset.mg)}));
 $('bk').addEventListener('click',()=>window.__back());

 /* a tap on the board's own screen means the player has moved on there */
 document.addEventListener('pointerdown',e=>{
  if(!on()&&!sub())from=null;
 },true);
 /* the full screens' own buttons (a lesson's Done, a puzzle's Close) */
 document.addEventListener('click',()=>{if(!on()&&sub())setTimeout(ret,0)},true);

 /* ───── Back: close what is on top, then return to the tabs, then leave the app from Play ───── */
 const prevBack=window.__back;
 window.__back=()=>{
  if(sw.getAttribute('aria-expanded')==='true'){pop(false);return true}
  if($('menu').classList.contains('open')){closeMenu();return true}
  if(on()){if(!sub()&&cur==='set'&&secClose())return true;if(sub()){hide();return true}if(cur!=='new'){show('new');return true}return false}
  const was=sub();
  if(prevBack&&prevBack()){if(was)setTimeout(ret,0);return true}
  const f=from||cur;from=null;show(f);return true;
 };
 /* a game was started from a screen that a tab opened: stay on the board instead of going back to that tab */
 function stay(){from=null}
 return{show,hide,left,ret,stay,get on(){return on()},get tab(){return cur}};
})();
worldSync();
/* a phone that joined from its browser goes straight to the host's board */
if(!(typeof LAN_WEB!=='undefined'&&LAN_WEB)){
 let back='';try{back=localStorage.getItem('cos_back')||'';localStorage.removeItem('cos_back')}catch(e){}
 NAV.show(back||'new');/* back: the tab a language change started the page again from */
}
