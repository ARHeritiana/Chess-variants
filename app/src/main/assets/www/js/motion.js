/* Screens move the way their arrow points. What a row or a button opens comes in from the right; going back (the arrow,
   Close, or the phone's Back) sends it out to the right again, onto the screen it came from. It uses the browser's view
   transitions, so where those are missing, or animations are switched off, screens simply change. */
const Motion=(()=>{
 const R=document.documentElement,$=i=>document.getElementById(i);
 let busy=false,replay=false;
 const can=()=>!busy&&!!document.startViewTransition&&(typeof animOn==='undefined'||animOn)&&
  !(R.dataset.fx!=='on'&&window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
 /* which screen is showing: when this stays the same, nothing moves */
 function where(){
  const page=$('page'),mg=$('mg'),h=mg&&!mg.hidden&&mg.querySelector('h2'),
   pane=!page.hidden&&document.querySelector('#pgb>.pane:not([hidden])');
  return[pane?pane.id:'',pane&&$('p_set').classList.contains('one')?$('pgT').textContent:'',h?h.textContent:mg&&!mg.hidden,
   typeof PZ!=='undefined'&&PZ.on,typeof LN!=='undefined'&&LN.on,typeof RV!=='undefined'&&RV.on,typeof BX!=='undefined'&&!!BX,typeof BE!=='undefined'&&BE.on&&BE.view].join('|');
 }
 /* stay: the move is within a tab, so the bar of tabs holds still; otherwise it slides with its screen */
 function run(dir,change,stay){
  if(!can()){change();return}
  busy=true;R.dataset.nav=dir;if(stay)R.dataset.bar='stay';
  const before=where();
  const vt=document.startViewTransition(()=>{
   change();
   /* some screens arrive a moment later (a saved game is read from storage) */
   return new Promise(done=>setTimeout(()=>{
    /* the new screen slides as one piece: its parts do not also rise into place */
    for(const p of document.querySelectorAll('.pane.in'))p.classList.remove('in');
    if(where()===before)vt.skipTransition();done();
   },60));
  });
  const end=()=>{delete R.dataset.nav;delete R.dataset.bar;busy=false};
  vt.finished.then(end,end);
  if(vt.ready)vt.ready.catch(()=>{});/* a skipped transition is not an error */
 }
 const BACK='#pgBk,#bk,#mgX,#rvX,.rvclose,#pzX,#lnX,#xpX,#rpX,#cdX,#opX,#anEdit';
 const FORWARD='#p_set:not(.one) details.sec>summary,[data-mg],#mgOpen,#mg .mgp,#mg .mgo,#cont,#ng,#rvg,#hl .hm,#hl [data-a="o"],'+
  '#p_pz .list button,#p_learn .list button,#p_lib .list button,#opOpen,#xpOpen,#rpOpen,#cdOpen,#beHere,#beAn';
 document.addEventListener('click',e=>{
  if(replay||e.defaultPrevented||!e.target.closest)return;
  let el=e.target.closest(BACK),dir='back';
  /* tapping the Settings tab again closes the section that is open */
  if(!el){const t=e.target.closest('#tabs>button[data-t="set"]');if(t&&!$('p_set').hidden&&$('p_set').classList.contains('one'))el=t}
  if(!el){el=e.target.closest(FORWARD);dir='fwd'}
  if(!el||el.disabled||!can())return;
  e.preventDefault();e.stopImmediatePropagation();
  run(dir,()=>{replay=true;try{el.click()}finally{replay=false}},el.matches('summary,#pgBk,#tabs>button'));
 },true);
 /* the phone's Back: the same way out as the arrow. What lies on top of a screen (a sheet, the side menu, a question)
    has its own way of closing, and on the Play tab Back leaves the app */
 const back=window.__back;
 window.__back=()=>{
  const over=$('menu').classList.contains('open')||$('bsw').getAttribute('aria-expanded')==='true'||!!$('hold')||
   (typeof Heavy!=='undefined'&&Heavy.open)||!$('resbg').hidden;
  const home=typeof NAV!=='undefined'&&NAV.on&&NAV.tab==='new'&&(!$('mg')||$('mg').hidden);
  if(over||home||!can())return back?back():false;
  run('back',back,!$('page').hidden&&$('p_set').classList.contains('one')&&(!$('mg')||$('mg').hidden));return true;
 };
 return{run,can};
})();
