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
 const R=document.documentElement,$=i=>document.getElementById(i),page=$('page'),bar=$('tabs'),sw=$('bsw'),list=$('bswm');
 const TITLE={new:'Play',pz:'Puzzles',learn:'Learn',lib:'Games',set:'Settings'};
 /* from: the tab a full screen (puzzle, lesson, review, explorer, My games) was opened from, to go back to */
 let from=null,cur='new';
 const on=()=>!page.hidden;
 const sub=()=>(typeof PZ!=='undefined'&&PZ.on)||(typeof LN!=='undefined'&&LN.on)||(typeof RV!=='undefined'&&RV.on)||(typeof BX!=='undefined'&&!!BX)||(typeof MG!=='undefined'&&MG.on);

 /* ───── the pages ───── */
 function show(t){
  if(!TITLE[t])t='new';const same=on()&&t===cur;cur=t;
  if(typeof closeMenu==='function'&&$('menu').classList.contains('open')){const f=from;closeMenu();from=f}
  page.hidden=false;bar.hidden=false;R.classList.add('nav');
  if(typeof stg==='function'){stg();updVw()}
  $('pgT').textContent=TITLE[t];tab(t);cont();chip();pop(false);
  if(!same){page.scrollTop=0;const p=$('p_'+t);if(p)stag(p)}
  if(typeof NA!=='undefined'&&NA)try{NA.menuState(true)}catch(e){}
 }
 function hide(){
  if(!on())return;pop(false);page.hidden=true;bar.hidden=true;R.classList.remove('nav');
  if(typeof tk!=='undefined')tk=Date.now();
  if(typeof NA!=='undefined'&&NA)try{NA.menuState(false)}catch(e){}
 }
 /* closeMenu() means "show the board": remember which tab that was from */
 function left(){
  if(on()){from=cur;hide()}
  else if(!sub())setTimeout(()=>{if(!sub())from=null},0);
 }
 /* a full screen has closed: back to the tab it came from */
 function ret(){if(!from||on()||sub())return;const f=from;from=null;show(f)}

 /* ───── the running game, at the top of Play ───── */
 function cont(){
  const b=$('cont');if(!b)return;
  const any=typeof sans!=='undefined'&&sans.length>0;b.hidden=!any;if(!any)return;
  b.innerHTML='<span><b>'+(over?'Back to the last game':'Continue your game')+'</b><small>'+MODES[mode].name+' \u00b7 move '+(Math.floor((sans.length-1)/2)+1)+'</small></span>'+(typeof ico==='function'?ico('play'):'');
 }
 $('cont').addEventListener('click',()=>{sM=mode;stg();from=null;hide()});

 /* ───── which board: the button at the top right opens the list under itself ───── */
 const guest=()=>typeof LAN!=='undefined'&&LAN.role==='join'&&typeof sO!=='undefined'&&sO==='n';
 function chip(){
  sw.innerHTML='<span>'+MODES[sM].name+'</span><i aria-hidden="true">\u25be</i>';
  sw.setAttribute('aria-label','Board: '+MODES[sM].name);sw.disabled=guest();
 }
 function pop(open){
  list.hidden=!open;sw.setAttribute('aria-expanded',open);
  if(!open)return;
  list.innerHTML='';
  for(const k in MODES){const b=document.createElement('button');b.dataset.w=k;b.className=k===sM?'on':'';b.setAttribute('aria-pressed',k===sM);
   b.innerHTML=ICO[k]+'<span>'+MODES[k].name+'</span>';list.appendChild(b)}
 }
 sw.addEventListener('click',()=>pop(list.hidden));
 list.addEventListener('click',e=>{const b=e.target.closest('button[data-w]');if(!b)return;setWorld(b.dataset.w);chip();cont();pop(false)});

 bar.addEventListener('click',e=>{const b=e.target.closest('button[data-t]');if(b){from=null;show(b.dataset.t)}});
 document.querySelectorAll('[data-mg]').forEach(b=>b.addEventListener('click',()=>{if(typeof MG!=='undefined')MG.show(b.dataset.mg)}));
 $('bk').addEventListener('click',()=>window.__back());

 /* a tap elsewhere puts the board list away; a tap on the board's own screen means the player has moved on there */
 document.addEventListener('pointerdown',e=>{
  if(!list.hidden&&!e.target.closest('#bswm,#bsw'))pop(false);
  if(!on()&&!sub())from=null;
 },true);
 /* the full screens' own buttons (a lesson's Done, a puzzle's Close) */
 document.addEventListener('click',()=>{if(!on()&&sub())setTimeout(ret,0)},true);

 /* ───── Back: close what is on top, then return to the tabs, then leave the app from Play ───── */
 const prevBack=window.__back;
 window.__back=()=>{
  if(!list.hidden){pop(false);return true}
  if($('menu').classList.contains('open')){closeMenu();return true}
  if(on()){if(sub()){hide();return true}if(cur!=='new'){show('new');return true}return false}
  const was=sub();
  if(prevBack&&prevBack()){if(was)setTimeout(ret,0);return true}
  const f=from||cur;from=null;show(f);return true;
 };
 return{show,hide,left,ret,get on(){return on()},get tab(){return cur}};
})();
worldSync();
/* a phone that joined from its browser goes straight to the host's board */
if(!(typeof LAN_WEB!=='undefined'&&LAN_WEB))NAV.show('new');
