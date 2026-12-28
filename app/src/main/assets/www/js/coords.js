/* Coordinates drill: a square is named, you tap it on an empty, unlabelled board; as many as you can in 30 seconds.
   Loaded after app.js and explore.js; it borrows the board through BX (app.js), as the explorer does, and takes its taps
   with BX.tap. The game in progress is left exactly as it was.
   Kept in localStorage cos_coords: {side:'w'|'b', best:{w,b}}, the best score from each side of the board. */
const CD_KEY='cos_coords',CD_MS=30000;
const CD={on:false,run:false,side:'w',target:-1,score:0,miss:0,t0:0,timer:0,flash:null,res:null,saved:null,best:{w:0,b:0}};
const $cd=id=>document.getElementById(id);
try{const v=JSON.parse(localStorage.getItem(CD_KEY)||'null');
 if(v){CD.side=v.side==='b'?'b':'w';for(const k of['w','b'])CD.best[k]=v.best&&+v.best[k]>0?+v.best[k]:0}}catch(e){}
const cdSave=()=>{try{localStorage.setItem(CD_KEY,JSON.stringify({side:CD.side,best:CD.best}))}catch(e){}};
/* squares are numbered as in the app's board array: 0 is a8, 63 is h1 */
const cdName=i=>'abcdefgh'[i%8]+(8-(i>>3));
/* any square but the one just asked */
function cdPick(prev){let i;do{i=Math.floor(Math.random()*64)}while(i===prev);return i}
const cdEmpty={b:Array(64).fill(null),t:'w',c:'',ep:null,hm:0};

/* ───────── a round ───────── */
function cdStop(){clearInterval(CD.timer);CD.timer=0;CD.run=false;CD.flash=null}
function cdStart(){
 cdStop();Object.assign(CD,{run:true,score:0,miss:0,res:null,target:cdPick(-1),t0:performance.now()});
 CD.timer=setInterval(cdTick,100);cdPanel();draw();
}
const cdLeft=()=>Math.max(0,CD_MS-(performance.now()-CD.t0));
function cdTick(){
 if(!CD.run)return;
 if(!cdLeft())return cdEnd();
 cdTime();
}
function cdEnd(){
 const old=CD.best[CD.side],best=CD.score>old;
 cdStop();if(best){CD.best[CD.side]=CD.score;cdSave()}
 CD.res={score:CD.score,miss:CD.miss,best,old};
 if(typeof sfx==='function')sfx('promo');
 cdPanel();draw();cdSync();
}
/* a tap on the board: the right square scores and names the next one; a wrong one counts as a miss and waits */
function cdTap(x,y){
 if(!CD.run)return;
 if(!cdLeft())return cdEnd();
 const i=y*8+x,ok=i===CD.target;
 if(ok){CD.score++;CD.target=cdPick(CD.target)}else CD.miss++;
 const f=CD.flash={x,y,ok};setTimeout(()=>{if(CD.flash===f){CD.flash=null;if(CD.on)draw()}},260);
 if(typeof sfx==='function')sfx(ok?'move':'draw');
 cdPanel();draw();
}

/* ───────── the board: empty, no coordinates while the round runs, the tapped square flashes ───────── */
function cdBoard(){return{s:cdEmpty,last:null,sel:null,moves:[],mate:false,anim:null,mode:'flat',nocoords:CD.run}}
function cdMarks(){
 const f=CD.flash;if(!f)return;
 const d=dc(f.x,f.y);ctx.save();ctx.fillStyle=f.ok?'rgba(46,158,91,.75)':'rgba(217,57,43,.75)';ctx.fillRect(P+d[0]*C,P+d[1]*C,C,C);ctx.restore();
}

/* ───────── the panel under the board ───────── */
function cdTime(){const i=$cd('cdBar');if(i)i.style.width=(cdLeft()/CD_MS*100)+'%';const t=$cd('cdSec');if(t)t.textContent=Math.ceil(cdLeft()/1000)+' s'}
function cdPanel(){
 if(!CD.on)return;
 const r=CD.res,best=CD.best[CD.side];
 $cd('cdSq').textContent=CD.run?cdName(CD.target):r?String(r.score):'e4?';
 $cd('cdSq').classList.toggle('dim',!CD.run&&!r);
 let t;
 if(CD.run)t=tr('Score {n}',{n:CD.score})+(CD.miss?' · '+I18N.tn(CD.miss,'{n} miss','{n} misses'):'');
 else if(r)t=I18N.tn(r.score,'square found','squares found')+(r.miss?tr(', with')+' '+I18N.tn(r.miss,'{n} miss','{n} misses'):'')+'. '+
  (r.best?(r.old?tr('A new best, up from {n}.',{n:r.old}):tr('Your first best score.')):tr('Your best is {n}.',{n:best}));
 else t=tr('Tap the square that is named, as many as you can in 30 seconds.')+(best?' '+tr('Your best is {n}.',{n:best}):'');
 $cd('cdMsg').textContent=t;
 $cd('cdTime').hidden=!CD.run;$cd('cdSide').hidden=CD.run;
 $cd('cdGo').textContent=CD.run?tr('Stop'):r?tr('Again'):tr('Start');
 $cd('cdGo').classList.toggle('main',!CD.run);
 segSet('cdSide',CD.side);
 if(CD.run)cdTime();
}

/* ───────── open and close ───────── */
function cdAllowed(){return !CD.on&&!BX&&!(typeof RV!=='undefined'&&RV.on)&&!busy&&!(aiT()&&!over)&&!(net&&!over)}
function cdSync(){
 const b=$cd('cdOpen');if(!b)return;
 const best=Math.max(CD.best.w,CD.best.b);
 b.disabled=!cdAllowed();b.innerHTML='<span>'+tr('Coordinates drill')+'</span><b class="sw">'+(best?tr('Best {n}',{n:best}):'30 s')+'</b>';
}
function openCoords(){
 if(!cdAllowed())return;
 closeMenu();if(pend)cancelPromo();if(typeof lnClose==='function')lnClose();
 const st=$cd('st');CD.saved={txt:st.textContent,cls:st.className};
 CD.on=true;CD.res=null;sel=null;HINT=null;dragEnd();VANIM=null;
 BX={board:cdBoard,sel:null,moves:()=>[],pos:()=>cdEmpty,play:()=>{},tap:cdTap,draw:cdMarks,flip:()=>CD.side==='b',
  list:()=>'',strip:()=>({b:cdEmpty.b,caps:[]}),nav:()=>[true,true,true,true],go:()=>{},click:()=>{},close:closeCoords};
 document.body.classList.add('exm','crm');$cd('cd').hidden=false;
 if(typeof xpSync==='function')xpSync();if(typeof rvSync==='function')rvSync();
 cdPanel();draw();renderList();
}
function closeCoords(){
 if(!CD.on)return;
 cdStop();CD.on=false;CD.res=null;BX=null;
 document.body.classList.remove('exm','crm');$cd('cd').hidden=true;
 const st=$cd('st');st.textContent=CD.saved.txt;st.className=CD.saved.cls;
 tk=Date.now();if(typeof xpSync==='function')xpSync();if(typeof rvSync==='function')rvSync();
 viewTo(sans.length);cdSync();
}

/* ───────── wiring: the entry at the top of the Learn tab ───────── */
{const L=$cd('p_learn');if(L){
 const lb=document.createElement('div'),li=document.createElement('div');
 lb.className='lb';lb.textContent=tr('Board vision');li.className='list';li.innerHTML='<button id="cdOpen"></button>';
 const ref=L.firstChild;
 L.insertBefore(lb,ref);L.insertBefore(li,ref);
 $cd('cdOpen').onclick=openCoords;
}}
$cd('cdX').onclick=closeCoords;
$cd('cdGo').onclick=()=>{if(CD.run){cdStop();CD.res=null;cdPanel();draw()}else cdStart()};
segOn('cdSide',v=>{CD.side=v;cdSave();CD.res=null;cdPanel();draw()});
/* the Learn tab's buttons follow the state of the game, with the explorer's */
if(typeof xpSync==='function'){const xs=xpSync;xpSync=function(){xs.apply(this,arguments);cdSync()}}
cdSync();
