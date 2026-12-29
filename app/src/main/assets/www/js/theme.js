/* Chess Variants — theme engine.
   A theme is a whole design language, not a palette:
     c/L/D  colours            f  typefaces & text case
     s      shape, borders, shadows
     v      component styles (buttons, menu type, tabs, toolbar) + board look (frame, texture, hints)
     m      motion (easing, durations, entrances, how pieces travel, capture effects)
     pc     piece colours, outline, glow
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
 v:{btn:'club',sheet:'bottom',tabs:'seg',tb:'bar',frame:'none',tex:'none',hint:'club',lm:'fill',bgi:'none',edge:1,dlg:1,chk:1,short:1},
 m:{ease:'cubic-bezier(.2,0,0,1)',dur:200,stg:0,ent:'fade',move:'glide',mdur:200,cap:'none',pulse:0},
 pc:{set:'classic',wf:'#ffffff',ws:'#000000',bf:'#000000',bs:'#000000',bd:'#ececec'},
 k:['wood',1]},

{id:'scoresheet',name:'Scoresheet',sw:['F4F6F5','7E91B5','B4302A','FFFFFF','17233D'],
 /* a printed chess book: cool paper, navy ink, hatched diagrams, red pencil for mistakes only */
 L:{bg:'#f4f6f5',card:'#ffffff',ls:'#ffffff',ds:'#e4e9f1',hatch:'#7e91b5',cc:'#3d4a68',ac:'#17233d',hl:'#f2c94c',ha:.45,eb:'#2c5aa0',
    fg:'#17233d',muted:'#4c5a78',line:'#bcc6d8',red:'#b4302a'},
 D:{bg:'#111826',card:'#1a2336',ls:'#e6ebf3',ds:'#c3cde0',hatch:'#52678f',cc:'#26324f',ac:'#d5def0',hl:'#f2c94c',ha:.5,eb:'#2c5aa0',
    fg:'#e9edf5',muted:'#a7b2ca',line:'#35425e',red:'#ff8d84'},
 f:{u:'Alegreya Sans',d:'Alegreya',m:'Alegreya Sans',dw:800,tls:'0',fsz:17,serif:1},
 s:{r:4,rb:3,rs:3,bw:1,sh:'none'},
 v:{btn:'flat',sheet:'drawer',tabs:'under',tb:'bar',frame:'double',fc:'fg',tex:'hatch',hint:'dot',lm:'fill',bgi:'none'},
 m:{ease:'cubic-bezier(.2,.8,.2,1)',dur:220,stg:0,ent:'fade',move:'glide',mdur:220,cap:'ring',pulse:0},
 pc:{set:'merida'},
 k:['wood',1]},

{id:'classic',name:'Classic',sw:['EDEEDD','7FA07A','2F7D5B','F4F5F1','141719'],
 L:{bg:'#f4f5f1',card:'#ffffff',ls:'#eceedd',ds:'#7fa07a',ac:'#2f7d5b',hl:'#f2d92b',ha:.45,eb:'#2b6cb0'},
 D:{bg:'#121517',card:'#1e2326',ls:'#d9dcc6',ds:'#5f7f5d',ac:'#4fb98a',hl:'#f2d92b',ha:.4,eb:'#66a8f0'},
 f:{u:'Inter',d:'Fraunces',m:'JetBrains Mono',dw:600,tls:'-.01em',serif:1},
 s:{r:14,rb:10,rs:99,bw:1,sh:'0 1px 2px rgba(0,0,0,.06),0 6px 20px rgba(0,0,0,.08)'},
 v:{btn:'soft',sheet:'drawer',tabs:'seg',tb:'dock',frame:'line',tex:'none',hint:'dot',lm:'fill',
    bgi:'radial-gradient(1200px 500px at 50% -140px,color-mix(in srgb,var(--accent) 14%,var(--bg)),var(--bg))'},
 m:{ease:'cubic-bezier(.2,.8,.2,1)',dur:260,stg:30,ent:'rise',move:'glide',mdur:260,cap:'ring',pulse:0},
 pc:{set:'classic',wf:'#fbfaf6',ws:'#222222',bf:'#2b2b2d',bs:'#2b2b2d',bd:'#ecece4',sh:1},
 k:['wood',1]},

{id:'heritage',name:'Heritage',sw:['F0D9B5','B07A4F','8C3B2F','EFE6D4','3A2A20'],
 c:{bg:'#efe6d4',card:'#f8f1e2',ls:'#f0d9b5',ds:'#b07a4f',ac:'#8c3b2f',hl:'#e0a43a'},
 f:{u:'Crimson Pro',d:'Playfair Display',m:'Crimson Pro',dw:700,tls:'0',fsz:17.5,serif:1},
 s:{r:4,rb:3,rs:3,bw:1,sh:'0 1px 0 rgba(0,0,0,.08),0 10px 24px rgba(70,40,10,.18)'},
 v:{btn:'double',sheet:'drawer',tabs:'under',tb:'island',frame:'double',fc:'ds',tex:'grain',hint:'dot',lm:'fill',bgi:'none'},
 m:{ease:'cubic-bezier(.3,.7,.2,1)',dur:330,stg:50,ent:'slidexl',move:'arc',mdur:340,cap:'ring',pulse:0},
 pc:{set:'shaded',wf:'#f3e6c9',ws:'#3b2410',wm:'#c4a574',bf:'#3a2a20',bs:'#120a05',bd:'#d8bf92',bm:'#140c07',bl:'#6b5340'},
 k:['wood',1]},

{id:'modern',name:'Modern',sw:['E4E5EA','9EA3B3','EF7D32','EEEFF2','2B2D36'],
 L:{bg:'#eeeff2',card:'#ffffff',ls:'#e4e5ea',ds:'#9ea3b3',ac:'#e8691a',hl:'#ef7d32',eb:'#3b6fd1'},
 D:{bg:'#101114',card:'#1a1c21',ls:'#6a7084',ds:'#3a3e4c',ac:'#ff9248',hl:'#ff9248',eb:'#7aa2ff'},
 f:{u:'Space Grotesk',d:'Space Grotesk',m:'JetBrains Mono',dw:700,tls:'-.03em'},
 s:{r:10,rb:8,rs:8,bw:1,sh:'none'},
 v:{btn:'outline',sheet:'top',tabs:'fill',tb:'bar',frame:'line',tex:'none',hint:'dot',lm:'edge',bgi:'none'},
 m:{ease:'cubic-bezier(.3,.7,.1,1)',dur:210,stg:22,ent:'drop',move:'glide',mdur:210,cap:'ring',pulse:0,scrim:'rgba(0,0,0,.3)'},
 pc:{set:'round',wf:'#ffffff',ws:'#2b2d36',bf:'#2b2d36',bs:'#2b2d36',bd:'#ffffff'},
 pcD:{set:'round',wf:'#f2f3f7',ws:'#0d0e11',bf:'#15161b',bs:'#a3a9bf',bd:'#f2f3f7'},
 k:['click',1]},

{id:'walnut',name:'Walnut',dk:1,sw:['E8D5B0','9C6B47','D9924C','17120F','F0E6D8'],
 c:{bg:'#17120f',card:'#231c17',ls:'#e8d5b0',ds:'#9c6b47',ac:'#d9924c',hl:'#f0c75e',ha:.45},
 f:{u:'Inter',d:'Fraunces',m:'JetBrains Mono',dw:600,tls:'-.01em',serif:1},
 s:{r:14,rb:10,rs:99,bw:1,sh:'0 1px 2px rgba(0,0,0,.3),0 8px 24px rgba(0,0,0,.35)'},
 v:{btn:'soft',sheet:'drawer',tabs:'seg',tb:'dock',frame:'line',tex:'none',hint:'dot',lm:'fill',
    bgi:'radial-gradient(1200px 500px at 50% -140px,color-mix(in srgb,var(--accent) 12%,var(--bg)),var(--bg))'},
 m:{ease:'cubic-bezier(.2,.8,.2,1)',dur:260,stg:30,ent:'rise',move:'glide',mdur:260,cap:'ring',pulse:0},
 pc:{set:'classic',wf:'#fbf6ea',ws:'#2a1d12',bf:'#2e2118',bs:'#1b120c',bd:'#efe0c4',sh:1},
 k:['wood',1]},

{id:'neon',name:'Neon',dk:1,sw:['2A3578','171C4A','19E6C1','0A0B1E','FF2D95'],
 c:{bg:'#0a0b1e',card:'#14163a',ls:'#2a3578',ds:'#171c4a',ac:'#19e6c1',hl:'#ff2d95',hc:'#ff2d95'},
 f:{u:'Rajdhani',d:'Orbitron',m:'Orbitron',dw:800,tt:'uppercase',tls:'.12em',btt:'uppercase',bls:'.08em',fsz:17.5},
 s:{r:4,rb:3,rs:2,bw:1,sh:'0 0 0 1px rgba(25,230,193,.35),0 0 26px rgba(25,230,193,.18)',msh:'0 0 40px rgba(25,230,193,.25)'},
 v:{btn:'neon',sheet:'full',tabs:'box',tb:'bar',frame:'glow',tex:'grid',hint:'bracket',lm:'edge',
    bgi:'radial-gradient(900px 500px at 85% -10%,rgba(255,45,149,.2),transparent),radial-gradient(900px 600px at 0% 110%,rgba(90,40,240,.28),transparent)'},
 m:{ease:'cubic-bezier(.2,.9,.1,1)',dur:340,stg:35,ent:'wipe',move:'glide',mdur:230,trail:1,cap:'glitch',shk:4,pulse:1,
    pcols:['#19e6c1','#ff2d95','#7df9ff'],pshape:'sq',scrim:'rgba(5,3,20,.72)',blur:6},
 pc:{set:'angular',wf:'rgba(125,249,255,.18)',ws:'#7df9ff',bf:'rgba(255,79,163,.2)',bs:'#ff4fa3'},
 k:['synth',1]}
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
    acc2:mix(c.ac,'#000000',.32),b:c.eb||c.ac,hls:'rgb('+hx(c.hl).join(',')+')',hrgb:hx(c.hc||c.ac).join(','),hlc:'rgba('+hx(c.hl).join(',')+','+(c.ha||.55)+')',
    accrgb:hx(c.ac).join(','),pkbg:mix(c.ls,c.ds,.35)};
  P.glow='rgba('+P.accrgb+',.5)';
  return P;
}
const SHN={bottom:tr('slide-up sheet'),modal:tr('pop-up card'),drawer:tr('side drawer'),drawerL:tr('index drawer'),top:tr('drop-down panel'),full:tr('full-screen takeover')};
const MVN={glide:'gliding',arc:'hopping',spring:'springy',snap:'snappy',float:'floating'};
const descr=t=>t.f.d+' · '+SHN[t.v.sheet]+' · '+tr('{move} pieces',{move:tr(MVN[t.m.move==='arc'?'glide':t.m.move])}); // the hop is now a choice in Settings > Piece movement
const FB="system-ui,-apple-system,'Segoe UI',Roboto,sans-serif";
const stackU=t=>"'"+t.f.u+"',"+FB, stackD=t=>"'"+t.f.d+"',"+(t.f.serif?'Georgia,serif':FB);

/* ───────── the menu panel: the theme picks its kind, the button that opens it picks the edge ───────── */
let SHEET={base:'drawer',r:12,msh:''};
const sheetRadius=(SH,r)=>({bottom:(r*1.6)+'px '+(r*1.6)+'px 0 0',top:'0 0 '+(r*1.6)+'px '+(r*1.6)+'px',modal:(r*1.4)+'px',
    drawer:(r*1.4)+'px 0 0 '+(r*1.4)+'px',drawerL:'0 '+(r*1.4)+'px '+(r*1.4)+'px 0',full:'0'}[SH]),
  sheetShadow=SH=>SH==='bottom'?'0 -10px 40px rgba(0,0,0,.28)':'0 20px 60px rgba(0,0,0,.35)';
/* Where the menu comes from for a button: a sheet slides from the screen edge nearest the button (top or bottom),
   a drawer from the side the button is on, the full-screen panel opens out from the button. No button (keyboard):
   the theme's own choice. Returns the sheet kind and sets the CSS that goes with it. */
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
  st.setProperty('--mox',rc&&rc.width?Math.round(cx)+'px':'50%');st.setProperty('--moy',rc&&rc.width?Math.round(cy)+'px':'0px');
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
  const V={'--bg':P.bg,'--fg':P.fg,'--muted':P.muted,'--card':P.card,'--line':P.line,'--accent':P.ac,'--onacc':P.onacc,'--acc2':P.acc2,
    '--b':P.b,'--red':P.red,'--ls':P.ls,'--ds':P.ds,'--hl':P.hlc,'--accrgb':P.accrgb,'--glow':P.glow,'--pkbg':P.pkbg,
        '--r':r+'px','--rb':sp.rb+'px','--rs':sp.rs+'px','--rsh':sheetR,'--bw':sp.bw+'px','--sh':sp.sh,
    '--msh':sp.msh||sheetShadow(SH),
    '--neu':P.dk?'6px 6px 14px rgba(0,0,0,.45),-5px -5px 12px rgba(255,255,255,.04)':'7px 7px 16px rgba(165,118,106,.2),-7px -7px 16px rgba(255,255,255,.85)',
    '--neui':P.dk?'inset 4px 4px 9px rgba(0,0,0,.45),inset -4px -4px 9px rgba(255,255,255,.04)':'inset 4px 4px 9px rgba(165,118,106,.22),inset -4px -4px 9px rgba(255,255,255,.85)',
    '--fu':stackU(t),'--fd':stackD(t),'--fm':"'"+f.m+"',ui-monospace,Menlo,monospace",'--fdw':f.dw,'--fw':f.uw||400,
    '--tt':f.tt||'none','--tls':f.tls||'0','--btt':f.btt||'none','--bls':f.bls||'0','--fsz':(f.fsz||16)+'px','--lbs':f.tt?'.1em':'.04em',
    '--ease':m.ease,'--sheet-ease':m.sheetEase||m.ease,'--dur':m.dur+'ms','--stg':m.stg+'ms','--ent':m.ent,'--shk':(m.shk||0)+'px',
    '--scrim':m.scrim||'rgba(0,0,0,.42)','--sblur':(m.blur||0)+'px','--bgimg':v.bgi||'none'};
  for(const k in V)st.setProperty(k,V[k]);
  if(v.bbd)st.setProperty('--bbd',v.bbd);else st.removeProperty('--bbd');
  Object.assign(R.dataset,{theme:t.id,mode:P.dk?'dark':'light',btn:v.btn,sheet:SH,tabs:v.tabs,tb:v.tb,fx:animOn?'on':'off'});
  {const M=document.getElementById('menu');if(M&&M.classList.contains('open'))sheetFor(SHEET.src)} // an open menu stays on its edge
  document.body.style.fontWeight=f.uw||400;
  const mt=document.querySelector('meta[name=theme-color]');if(mt)mt.content=P.bg;
  TH=Object.assign({},t,{pal:P,dark:P.dk,fu:stackU(t),fd:stackD(t),pc:P.dk&&t.pcD?t.pcD:t.pc});BGC=null;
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
/* Scoresheet, Classic and Modern follow the system light/dark setting */
function sysModeChanged(){const t=THEMES.find(x=>x.id===theme);if(t&&!t.c)themeCore(theme)}
try{matchMedia('(prefers-color-scheme:dark)').addEventListener('change',sysModeChanged)}catch(e){}
window.__sysMode=sysModeChanged;

/* Mini preview chip for the theme picker: the theme's own font, corner radius and button depth */
function chipOf(t){
  const P=palOf(t,false),b=t.v.btn,fg=P.fg;
  const sh={brutal:'3px 3px 0 '+fg,candy:'0 3px 0 '+P.acc2,neon:'0 0 10px '+P.ac,double:'0 0 0 3px '+P.card+',0 0 0 4px '+mix(fg,P.card,.5),neu:'3px 3px 7px rgba(0,0,0,.18)'}[b]||'none';
  const ol=['outline','double'].includes(b),bg=ol?P.card:P.ac,col=ol?P.fg:P.onacc;
  return '<i class="tp" style="font-family:'+stackD(t)+';font-weight:'+t.f.dw+';border-radius:'+Math.min(t.s.rb,18)+'px;background:'+bg+';color:'+col+
    ';border:'+Math.max(1,Math.min(t.s.bw,2.5))+'px solid '+(b==='brutal'?fg:P.ac)+';box-shadow:'+sh+'">Aa</i>';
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
    else if(k==='castle'){K(0,.45);K(.15,.45)}else melodic(k,p,'triangle')},
  felt(k,p){const K=(t,v)=>{tn(150*p,t,.16,'sine',v,90*p);ns(t,.06,v*.3,500)};
    if(k==='move')K(0,.55);else if(k==='cap'){tn(110*p,0,.2,'sine',.7,60*p);ns(0,.08,.4,700)}
    else if(k==='castle'){K(0,.5);K(.17,.5)}else melodic(k,p*.9,'sine')},
  glass(k,p){const K=(t,v,f)=>{tn(f*p,t,.28,'sine',v);tn(f*1.5*p,t,.16,'sine',v*.35)};
    if(k==='move')K(0,.3,1180);else if(k==='cap'){K(0,.34,880);ns(0,.025,.25,5000)}
    else if(k==='castle'){K(0,.28,1180);K(.14,.28,1480)}else melodic(k,p*1.3,'sine')},
  harp(k,p){const K=(t,v,f)=>{tn(f*p,t,.4,'triangle',v,f*p*.985);tn(f*2*p,t,.2,'sine',v*.25)};
    if(k==='move')K(0,.32,392);else if(k==='cap'){K(0,.42,196);ns(0,.02,.2,2500)}
    else if(k==='castle'){K(0,.3,392);K(.16,.3,523)}else melodic(k,p,'triangle')},
  synth(k,p){const K=(t,v)=>tn(330*p,t,.07,'square',v,165*p);
    if(k==='move')K(0,.12);else if(k==='cap'){tn(220*p,0,.16,'sawtooth',.18,70*p);ns(0,.06,.3,4000)}
    else if(k==='castle'){K(0,.11);K(.1,.11)}else melodic(k,p,'square')},
  arcade(k,p){const K=(t,v)=>tn(440*p,t,.06,'square',v,880*p);
    if(k==='move')K(0,.13);else if(k==='cap'){tn(660*p,0,.05,'square',.14,220*p);tn(220*p,.05,.1,'square',.14,110*p)}
    else if(k==='castle'){K(0,.12);tn(660*p,.09,.06,'square',.12,1320*p)}else melodic(k,p,'square')},
  click(k,p){const K=(t,v)=>{ns(t,.012,v,3500);tn(900*p,t,.03,'sine',.18,500*p)};
    if(k==='move')K(0,.6);else if(k==='cap'){ns(0,.03,.9,2200);tn(300*p,0,.06,'sine',.4,150*p)}
    else if(k==='castle'){K(0,.55);K(.1,.55)}else melodic(k,p,'sine')},
  deep(k,p){const K=(t,v)=>{tn(95*p,t,.14,'sine',v,50*p);ns(t,.05,v*.5,900)};
    if(k==='move')K(0,.9);else if(k==='cap'){tn(70*p,0,.22,'sine',1,35*p);ns(0,.12,1,700);ns(0,.03,.8,2500)}
    else if(k==='castle'){K(0,.8);K(.17,.8)}else melodic(k,p*.8,'sawtooth')}
};
