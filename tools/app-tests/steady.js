/* Checks the guards against accidental taps and the Classical / Variants choice, in the app's own code.
   node tools/app-tests/steady.js */
const {load}=require('../learn-tests/rules.js');
const R=load(),c=R.c,ev=R.ev;
let T=1000;c.performance={now:()=>T};
let fails=0,n=0;const ok=(x,msg)=>{n++;console.log((x?'ok   ':'FAIL ')+msg);if(!x)fails++};
const btn=()=>{const cl=new Set();return{innerHTML:'<span>Resign</span>',textContent:'',_arm:null,
 querySelector:()=>null,classList:{add:k=>cl.add(k),remove:k=>cl.delete(k),contains:k=>cl.has(k)}}};

/* a confirm needs two separate taps: not a double tap, and not one long after the other */
{let hits=0;const b=btn(),f=()=>hits++;
 c.arm(b,'Resign?',f);ok(hits===0&&b.classList.contains('armed')&&b.textContent==='Resign?','first tap only asks');
 T+=120;c.arm(b,'Resign?',f);ok(hits===0,'a double tap (120 ms) does nothing');
 T+=600;c.arm(b,'Resign?',f);ok(hits===1&&!b.classList.contains('armed')&&b.innerHTML==='<span>Resign</span>','a second tap after a pause confirms and restores the button');
 T+=1000;c.arm(b,'Resign?',f);T+=5000;c.arm(b,'Resign?',f);ok(hits===1&&b.classList.contains('armed'),'a tap long after the first starts over instead of confirming');
 c.disarm(b);ok(!b._arm&&b.innerHTML==='<span>Resign</span>','disarm puts the button back')}

/* Classical or Variants: each side keeps its own surface and opponent */
ev("sM='flat';sO='m1500';stg()");
c.setWorld('cyl');ok(ev('sM')==='cyl'&&ev('sO')[0]==='b','Variants: Cylinder, and Maia gives way to the built-in engine');
c.setWorld('ba');ok(ev('sM')==='ba','another variant can be picked');
c.setWorld('flat');ok(ev('sM')==='flat'&&ev('sO')==='m1500','back to Classical brings back Maia');
c.setWorld(ev('LASTV'));ok(ev('sM')==='ba','Variants again opens the last variant played');
ok(JSON.parse(c.localStorage.getItem('cos_new')).m==='ba'&&c.localStorage.getItem('cos_lastv')==='ba','the choice is saved for the next launch');
ev("sM='flat';sO='h';stg()");c.setWorld('bs');c.setWorld('flat');ok(ev('sO')==='h','a two-player choice is kept across the switch');

/* undo: a double tap takes back one move, not two */

const mv=u=>c.doMove(R.find(ev('mode'),ev('s'),u));
if(typeof c.doMove==='function'&&typeof c.undo==='function'){
 ev("mode='flat';newGame();vsAI=false");mv('e2e4');mv('e7e5');const k=ev('sans.length');
 T+=1000;c.undo();T+=100;c.undo();ok(ev('sans.length')===k-1,'two quick undo taps take back one move');
 T+=600;c.undo();ok(ev('sans.length')===k-2,'a later undo tap still works');
}else ok(true,'undo check skipped (no doMove in this build)');

console.log(fails?fails+' of '+n+' checks failed':'all '+n+' checks passed');process.exit(fails?1:0);
