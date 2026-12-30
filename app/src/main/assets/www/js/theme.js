/* Chess Variants — theme engine.
   Three looks: Club (the default), Scoresheet and Walnut. A look is a whole design, not only a palette:
     c/L/D  colours            f  typefaces
     s      shape, borders, shadows
     v      component styles (buttons, menu type, tabs, toolbar) + board look (frame, texture, hints)
     m      motion (easing, durations, entrances, how pieces travel, capture effects)
     pc     piece set and colours
     k      sound kit + pitch                                                                   */

const NA=window.NativeApp||null;           // Android bridge (null in a plain browser)
let theme='club',TH=null,BGC=null,animOn=true,menuPref='theme';
try{
  /* 2.21: the Club look became the app's look; switch to it once, the other looks stay in Appearance */
  if(!localStorage.getItem('cos_look3')){localStorage.setItem('cos_look3','1');localStorage.removeItem('cos_theme')}
  theme=localStorage.getItem('cos_theme')||'club';
  menuPref=localStorage.getItem('cos_menu')||'theme';
  const a=localStorage.getItem('cos_anim');
  animOn=a===null?!matchMedia('(prefers-reduced-motion:reduce)').matches:a!=='0';
}catch(e){}

const THEMES=[
{id:'club',name:'Club',sw:['161311','F0D9B5','B58863','FFB77B','E8E1DD'],
 /* laid out and coloured like the open-source online-chess phone apps: brown board to the edges, flat rows, a dialog
    at the end of a game. It follows the phone's light or dark setting. */
 L:{bg:'#fff8f5',card:'#f4ece9',ls:'#f0d9b5',ds:'#b58863',ac:'#88511d',hl:'#9bc700',ha:.41,hc:'#14551e',eb:'#3893e8',fg:'#1e1b19',muted:'#6b6461',line:'#ded5d1'},
 D:{bg:'#151311',card:'#221f1d',ls:'#f0d9b5',ds:'#b58863',ac:'#ffb77b',hl:'#9bc700',ha:.41,hc:'#14551e',eb:'#3893e8',fg:'#e8e1dd',muted:'#aea6a2',line:'#3b3634'},
 f:{u:'system-ui',d:'system-ui',m:'system-ui',dw:700,tls:'0',fsz:16},
 s:{r:12,rb:20,rs:99,bw:1,sh:'none'},
 v:{btn:'club',sheet:'bottom',tb:'bar',frame:'none',tex:'none',hint:'club',lm:'fill',bgi:'none',edge:1,dlg:1,chk:1,short:1},
 m:{ease:'cubic-bezier(.2,0,0,1)',dur:200,stg:0,ent:'fade',move:'glide',mdur:200,cap:'none',pulse:0},
 pc:{set:'classic',wf:'#ffffff',ws:'#000000',bf:'#000000',bs:'#000000',bd:'#ececec'},
 k:['wood',1]},

{id:'scoresheet',name:'Scoresheet',sw:['FBFBF7','3D7B61','B3362B','FFFFFF','1C2F6E'],
 /* the form a tournament player fills in: printed green rules, ballpoint-blue entries, red pencil for mistakes only */
 L:{bg:'#fbfbf7',card:'#ffffff',ls:'#ffffff',ds:'#e3ede6',hatch:'#3d7b61',cc:'#2e4a3c',ac:'#1c2f6e',hl:'#f2c94c',ha:.45,eb:'#2c5aa0',
    fg:'#1c2f6e',muted:'#3f6653',line:'#9bbcab',red:'#b3362b'},
 D:{bg:'#12161c',card:'#171d25',ls:'#e8ece6',ds:'#c6d5ca',hatch:'#4f8a6e',cc:'#24382e',ac:'#c8d4ff',hl:'#f2c94c',ha:.5,eb:'#2c5aa0',
    fg:'#dfe6ff',muted:'#8fbfa8',line:'#35594a',red:'#ff8a7e'},
 f:{u:'Archivo Narrow',d:'Archivo Narrow',m:'Archivo Narrow',dw:700,tls:'0',fsz:17},
 s:{r:0,rb:0,rs:0,bw:1,sh:'none'},
 v:{btn:'flat',sheet:'drawer',tb:'bar',frame:'line',tex:'hatch',hint:'dot',lm:'fill',bgi:'none'},
 m:{ease:'cubic-bezier(.2,.8,.2,1)',dur:200,stg:0,ent:'fade',move:'glide',mdur:200,cap:'ring',pulse:0},
 pc:{set:'merida'},
 k:['wood',1]},

{id:'walnut',name:'Walnut',dk:1,sw:['E2C08A','8A5A33','C8A45C','1F4536','F1E8D6'],
 /* a club table: a walnut and maple board on green baize, brass nameplates and a mechanical clock with its flag */
 c:{bg:'#2b1b11',card:'#1f4536',ls:'#e2c08a',ds:'#93603a',ac:'#c8a45c',hl:'#f3d57a',ha:.45,eb:'#c8a45c',fg:'#f1e8d6',muted:'#c9b99b',line:'#6e573a'},
 f:{u:'Zilla Slab',d:'Zilla Slab',m:'Zilla Slab',dw:700,tls:'0',fsz:17,serif:1},
 s:{r:6,rb:4,rs:4,bw:1,sh:'0 2px 0 rgba(0,0,0,.35)'},
 v:{btn:'soft',sheet:'drawer',tb:'bar',frame:'none',tex:'grain',hint:'dot',lm:'fill',bgi:'none'},
 m:{ease:'cubic-bezier(.2,.8,.2,1)',dur:240,stg:0,ent:'fade',move:'glide',mdur:240,cap:'ring',pulse:0},
 pc:{set:'classic',wf:'#f8efda',ws:'#2a1a0e',bf:'#2b1a10',bs:'#140b05',bd:'#e8d3ac',sh:1},
 k:['wood',1]}
];

/* ───────── colour helpers ───────── */
const hx=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),
 mix=(a,b,t)=>'#'+hx(a).map((v,i)=>Math.round(v*(1-t)+hx(b)[i]*t).toString(16).padStart(2,'0')).join(''),
 lum=c=>{const[a,b,d]=hx(c).map(v=>{v/=255;return v<=.04?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*a+.7152*b+.0722*d};
const sysDark=()=>{try{return NA?!!NA.systemDark():matchMedia('(prefers-color-scheme:dark)').matches}catch(e){return false}};

function palOf(t,dark){
  const c=t.c||(dark?t.D:t.L),dk=t.c?!!t.dk:dark,fg=c.fg||(dk?'#f2f0ed':'#1d1d1b');
  const P={bg:c.bg,card:c.card,ls:c.ls,ds:c.ds,ac:c.ac,fg,dk,
    muted:c.muted||mix(fg,c.bg,.42),line:c.line||mix(fg,c.card,.84),hatch:c.hatch,cc:c.cc,red:c.red||'#c0392b',onacc:lum(c.ac)>.33?'#161616':'#ffffff',
    b:c.eb||c.ac,hls:'rgb('+hx(c.hl).join(',')+')',hrgb:hx(c.hc||c.ac).join(','),hlc:'rgba('+hx(c.hl).join(',')+','+(c.ha||.55)+')',
    accrgb:hx(c.ac).join(','),pkbg:mix(c.ls,c.ds,.35)};
  return P;
}
const SHN={bottom:tr('slide-up sheet'),drawer:tr('side drawer')};
const descr=t=>t.f.d+' · '+SHN[t.v.sheet]+' · '+tr('{move} pieces',{move:tr('gliding')});
const FB="system-ui,-apple-system,'Segoe UI',Roboto,sans-serif";
const stackU=t=>"'"+t.f.u+"',"+FB, stackD=t=>"'"+t.f.d+"',"+(t.f.serif?'Georgia,serif':FB);

/* ───────── the menu panel: the theme picks its kind, the button that opens it picks the edge ───────── */
let SHEET={base:'drawer',r:12,msh:''};
const sheetRadius=(SH,r)=>({bottom:(r*1.6)+'px '+(r*1.6)+'px 0 0',top:'0 0 '+(r*1.6)+'px '+(r*1.6)+'px',
    drawer:(r*1.4)+'px 0 0 '+(r*1.4)+'px',drawerL:'0 '+(r*1.4)+'px '+(r*1.4)+'px 0'}[SH]),
  sheetShadow=SH=>SH==='bottom'?'0 -10px 40px rgba(0,0,0,.28)':'0 20px 60px rgba(0,0,0,.35)';
/* Where the menu comes from for a button: a sheet slides from the screen edge nearest the button (top or bottom),
   a drawer from the side the button is on. No button (keyboard): the theme's own choice. Returns the sheet kind and sets the CSS that goes with it. */
function sheetFor(el){
  const R=document.documentElement,b=SHEET.base;let SH=b;
  const rc=el&&el.getBoundingClientRect&&el.getBoundingClientRect(),cx=rc?rc.left+rc.width/2:0,cy=rc?rc.top+rc.height/2:0;
  if(rc&&rc.width){
    const low=cy>innerHeight/2,right=cx>innerWidth/2;
    if(b==='bottom'||b==='top')SH=low?'bottom':'top';
    else if(b==='drawer'||b==='drawerL')SH=right?'drawer':'drawerL';
  }
  const st=R.style;
  st.setProperty('--rsh',sheetRadius(SH,SHEET.r));st.setProperty('--msh',SHEET.msh||sheetShadow(SH));
  R.dataset.sheet=SH;SHEET.src=el||null;
  return SH;
}

/* ───────── apply a theme: variables + data-attributes + canvas palette ───────── */
function themeCore(id){
  const t=THEMES.find(x=>x.id===id)||THEMES[0],dark=t.c?!!t.dk:sysDark(),P=palOf(t,dark);
  const R=document.documentElement,st=R.style,v=t.v,m=t.m,sp=t.s,f=t.f;
  theme=t.id;
  const SH=menuPref==='theme'?v.sheet:menuPref,r=sp.r,sheetR=sheetRadius(SH,r);
  SHEET={base:SH,r,msh:sp.msh||''};
  const V={'--bg':P.bg,'--fg':P.fg,'--muted':P.muted,'--card':P.card,'--line':P.line,'--accent':P.ac,'--onacc':P.onacc,
    '--b':P.b,'--red':P.red,'--ls':P.ls,'--ds':P.ds,'--hl':P.hlc,'--accrgb':P.accrgb,'--pkbg':P.pkbg,
        '--r':r+'px','--rb':sp.rb+'px','--rs':sp.rs+'px','--rsh':sheetR,'--bw':sp.bw+'px','--sh':sp.sh,
    '--msh':sp.msh||sheetShadow(SH),
    '--fu':stackU(t),'--fd':stackD(t),'--fm':"'"+f.m+"',ui-monospace,Menlo,monospace",'--fdw':f.dw,
    '--tls':f.tls||'0','--fsz':(f.fsz||16)+'px',
    '--ease':m.ease,'--dur':m.dur+'ms','--stg':m.stg+'ms','--ent':m.ent,'--bgimg':v.bgi||'none'};
  for(const k in V)st.setProperty(k,V[k]);
  Object.assign(R.dataset,{theme:t.id,mode:P.dk?'dark':'light',btn:v.btn,sheet:SH,tb:v.tb,fx:animOn?'on':'off'});
  {const M=document.getElementById('menu');if(M&&M.classList.contains('open'))sheetFor(SHEET.src)} // an open menu stays on its edge
  const mt=document.querySelector('meta[name=theme-color]');if(mt)mt.content=P.bg;
  TH=Object.assign({},t,{pal:P,dark:P.dk,fu:stackU(t),fd:stackD(t)});BGC=null;
  Pieces.use(TH.pc,()=>{if(typeof pieceUI==='function')pieceUI();if(typeof s!=='undefined'&&s){draw();renderList()}});
  if(NA)try{NA.setBars(P.bg,P.dk)}catch(e){}
  try{localStorage.setItem('cos_theme',theme)}catch(e){}
  document.querySelectorAll('#thg .opt').forEach(b=>b.classList.toggle('on',b.id==='th_'+theme));
  const se=document.getElementById('s_theme');if(se)se.innerHTML=ddsum(sw5(t.sw),tr('Theme'),tr(t.name));
  // webfonts are local; redraw canvas once they are ready
  const need=['400 16px "'+f.u+'"','700 16px "'+f.u+'"',f.dw+' 20px "'+f.d+'"','500 16px "'+f.m+'"'];
  if(document.fonts)Promise.all(need.map(x=>document.fonts.load(x))).then(()=>{BGC=null;if(typeof s!=='undefined'&&s){draw();renderList();if(typeof moveInd==='function')moveInd()}}).catch(()=>{});
  if(typeof s!=='undefined'&&s){draw();renderList()}
  if(typeof moveInd==='function')requestAnimationFrame(moveInd);
}

/* Theme swap: circular reveal from the tap point (View Transitions), falls back to an instant swap. */
function applyTheme(id,ev,instant){
  const R=document.documentElement;
  if(instant||!animOn||!document.startViewTransition||theme===id){themeCore(id);return}
  const x=ev&&ev.clientX!=null?ev.clientX:innerWidth/2,y=ev&&ev.clientY!=null?ev.clientY:innerHeight/2,
        rad=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y));
  R.classList.add('nt');
  try{
    const vt=document.startViewTransition(()=>{themeCore(id)});
    vt.ready.then(()=>R.animate({clipPath:['circle(0px at '+x+'px '+y+'px)','circle('+rad+'px at '+x+'px '+y+'px)']},
      {duration:620,easing:'cubic-bezier(.3,.7,.2,1)',pseudoElement:'::view-transition-new(root)'})).catch(()=>{});
    vt.finished.finally(()=>R.classList.remove('nt'));
  }catch(e){R.classList.remove('nt');themeCore(id)}
}
function setAnim(b){
  animOn=b;try{localStorage.setItem('cos_anim',b?'1':'0')}catch(e){}
  document.documentElement.dataset.fx=b?'on':'off';
}
/* Club and Scoresheet follow the system light/dark setting; Walnut is always the dim club room */
function sysModeChanged(){const t=THEMES.find(x=>x.id===theme);if(t&&!t.c)themeCore(theme)}
try{matchMedia('(prefers-color-scheme:dark)').addEventListener('change',sysModeChanged)}catch(e){}
window.__sysMode=sysModeChanged;

/* Mini preview chip for the theme picker: the theme's own font, corner radius and button depth */
function chipOf(t){
  const P=palOf(t,false);
  return '<i class="tp" style="font-family:'+stackD(t)+';font-weight:'+t.f.dw+';border-radius:'+Math.min(t.s.rb,18)+'px;background:'+P.ac+';color:'+P.onacc+
    ';border:1px solid '+P.ac+'">Aa</i>';
}

/* ───────── sound kits ─────────
   tn(freq,when,dur,wave,vol,freqEnd)  /  ns(when,dur,vol,filterHz)  come from app.js.   */
function melodic(k,p,w){
  if(k==='promo'){[523,659,784,1047].forEach((f,i)=>tn(f*p,i*.09,i===3?.3:.14,w,.3))}
  else if(k==='check'){tn(880*p,0,.12,w==='triangle'?'square':w,.1);tn(880*p,.15,.14,w==='triangle'?'square':w,.1)}
  else if(k==='mate'){tn(392*p,0,.3,'sawtooth',.16,330*p);tn(311*p,.25,.3,'sawtooth',.16,260*p);tn(233*p,.5,.8,'sawtooth',.18,200*p);tn(70,.5,.9,'sine',.6,40);ns(.5,.3,.7,300)}
  else if(k==='draw'){tn(392*p,0,.25,'sine',.3);tn(330*p,.2,.45,'sine',.3)}
  else if(k==='start'){tn(330*p,0,.1,'sine',.25);tn(440*p,.08,.16,'sine',.25)}
}
const KITS={
  wood(k,p){const K=(t,v)=>{tn(210*p,t,.09,'sine',v,110*p);ns(t,.04,v,1800*p)};
    if(k==='move')K(0,.5);else if(k==='cap'){tn(150*p,0,.14,'sine',.7,70*p);ns(0,.09,.9,1200*p);ns(0,.03,.6,3000)}
    else if(k==='castle'){K(0,.45);K(.15,.45)}else melodic(k,p,'triangle')}
};
