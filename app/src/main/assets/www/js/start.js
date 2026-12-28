/* Start screen: the player first picks Classical or Variants (and then which variant).
   That choice is the Play tab's surface (sM); the Learn, Library and puzzle lists follow it (worldSync). */
let lastWorld=null;
function worldSync(){
 if(typeof sM==='undefined'||sM===lastWorld)return;lastWorld=sM;
 if(typeof lnList==='function'){const p=document.getElementById('p_learn');if(p&&!p.hidden)lnList()}
 if(typeof histRender==='function')histRender();
 if(typeof pzSync==='function')pzSync();
}
const HOME=(()=>{
 const R=document.documentElement,el=document.createElement('div');
 el.id='home';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-labelledby','homeT');el.hidden=true;
 document.body.appendChild(el);
 const first=t=>String(t).replace(/\*\*/g,'').split(/(?<=\.)\s/)[0];
 let t0=0,step='top';
 const card=(id,ic,title,sub)=>'<button class="hc" data-k="'+id+'">'+(ic?'<span class="hi">'+ic+'</span>':'')+'<span class="ht"><b>'+title+'</b><small>'+sub+'</small></span></button>';
 function canGo(){return typeof sans!=='undefined'&&sans.length>0&&!over}
 function render(){
  let h='<div class="hb"><img class="hl" src="img/logo.svg" alt=""><h2 id="homeT">'+(step==='top'?'What would you like to play?':step==='var'?'Which variant?':'What would you like to do?')+'</h2><div class="hcs">';
  if(step==='top'){
   if(canGo())h+=card('go',sv_('<path d="M8 5l11 7-11 7z"/>'),'Continue your game',MODES[mode].name+' \u00b7 move '+(Math.floor((sans.length-1)/2)+1));
   h+=card('flat',ICO.flat,'Classical','Standard chess, like any other chess app.');
   h+=card('var',ICO.cyl,'Variants','The same pieces on a Cylinder or with bouncing bishops and queens.');
  }else if(step==='var'){
   for(const k in MODES)if(k!=='flat')h+=card(k,ICO[k],MODES[k].name,first(MODES[k].info));
   h+='<button class="hback" data-k="back">Back</button>';
  }else{
   const I=n=>typeof ico==='function'?ico(n):'';
   h+=card('play',I('play'),'Play','On the board, on two devices, or against an engine.');
   h+=card('puzzles',I('puzzle'),'Puzzles','Tactics to solve on '+MODES[sM].name+'.');
   h+=card('learn',I('cap'),'Learn','Lessons and endgame drills.');
   if(sM==='flat')h+=card('games',I('chart'),'My games and stats','Import games, yours or any player\u2019s, and see where they win and lose.');
   h+=card('lib',I('book'),'Library','Saved games and importing a game.');
   h+=card('set',I('sliders'),'Settings','Look, sound, board and more.');
   h+='<button class="hback" data-k="back">Back</button>';
  }
  el.innerHTML=h+'</div></div>';
 }
 function show(){step='top';render();el.hidden=false;R.classList.add('home');t0=performance.now();
  if(typeof closeMenu==='function'&&document.getElementById('menu').classList.contains('open'))closeMenu();
  const b=el.querySelector('.hc');if(b)b.focus({preventScroll:true})}
 function hide(){el.hidden=true;R.classList.remove('home');if(typeof tk!=='undefined')tk=Date.now()}
 function pick(k){
  if(k==='go'){sM=mode;stg();hide();return}
  if(k==='var'){step='var';render();t0=performance.now();return}
  if(k==='back'){step=step==='main'&&sM!=='flat'?'var':'top';render();t0=performance.now();return}
  if(k==='play'||k==='learn'||k==='lib'||k==='set'){hide();openMenu(k==='play'?'new':k);return}
  if(k==='games'){hide();if(typeof MG!=='undefined')MG.show();return}
  if(k==='puzzles'){hide();if(typeof pzAllowed==='function'&&pzAllowed()&&typeof pzOpen==='function')pzOpen(typeof pzW==='function'?pzW():undefined);else openMenu('new');return}
  setWorld(k);step='main';render();t0=performance.now();
 }
 /* a tap only counts once the screen has settled, so the tap that opened it (or a stray second tap) picks nothing */
 el.addEventListener('click',e=>{const b=e.target.closest('button[data-k]');if(!b||performance.now()-t0<350)return;pick(b.dataset.k)});
 const prevBack=window.__back;
 window.__back=()=>{if(!el.hidden){if(step!=='top'){pick('back');return true}if(canGo()){hide();return true}return false}return prevBack?prevBack():false};
 return{show,hide,get on(){return!el.hidden},pick};
})();
/* the title takes you back to the start screen */
{const h=document.querySelector('.bar h1');if(h){h.setAttribute('role','button');h.tabIndex=0;h.title='Start screen';
 h.addEventListener('click',()=>{if(typeof BX!=='undefined'&&BX)return;HOME.show()});
 h.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();HOME.show()}})}}
worldSync();
HOME.show();
