/* The question before a heavy download. The app is small, so nothing of Heavy.limit or more starts before the player has
   seen its size and said yes. Used for an app update (update.js, and Updater.java when the small update cannot be used),
   the live voice (voice.js) and large game imports (mygames.js). Loaded after start.js, whose Back it wraps. */
const Heavy=(()=>{
 const limit=5*1048576;/* the same figure as Updater.HEAVY */
 let box=null,answer=null,had=null;
 function close(yes){
  if(!box)return;box.remove();box=null;
  if(had&&had.isConnected)try{had.focus({preventScroll:true})}catch(e){}
  const f=answer;answer=had=null;f(!!yes);
 }
 /* title: the question; text: how big it is; go: the word on the yes button. Resolves true only for a tap on it. */
 function ask(title,text,go){
  close(false);
  return new Promise(res=>{
   answer=res;had=document.activeElement;
   box=document.createElement('div');box.id='heavy';
   box.innerHTML='<div class="hvb" role="alertdialog" aria-modal="true" aria-labelledby="hvT" aria-describedby="hvD">'+
    '<h2 id="hvT"></h2><p id="hvD"></p><div class="hvr"><button id="hvNo"></button><button id="hvGo" class="go"></button></div></div>';
   const q=s=>box.querySelector(s);
   q('#hvT').textContent=title;q('#hvD').textContent=text;q('#hvNo').textContent=tr('Cancel');q('#hvGo').textContent=go;
   box.addEventListener('click',e=>{if(e.target===box||e.target.closest('#hvNo'))close(false);else if(e.target.closest('#hvGo'))close(true)});
   document.body.appendChild(box);
   q('#hvNo').focus({preventScroll:true});
  });
 }
 const prevBack=window.__back;
 window.__back=()=>{if(box){close(false);return true}return prevBack?prevBack():false};
 document.addEventListener('keydown',e=>{if(box&&e.key==='Escape'){e.stopImmediatePropagation();close(false)}},true);
 return{limit,ask,close,get open(){return!!box}};
})();
