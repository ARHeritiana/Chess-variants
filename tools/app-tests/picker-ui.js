/* The bot picker in a real browser at phone widths, and one move by a bot with the real Maia-3 network in its worker.
   Measures rather than pictures: nothing overlaps, nothing is cut off, the start button covers nothing.
   Run: node tools/app-tests/picker-ui.js   (needs playwright-core and an installed Google Chrome, as on CI runners) */
const {chromium}=require('playwright-core'),http=require('http'),fs=require('fs'),path=require('path');
const WWW=path.join(__dirname,'../../app/src/main/assets/www');
const MIME={'.html':'text/html','.js':'application/javascript','.css':'text/css','.wasm':'application/wasm','.woff2':'font/woff2','.json':'application/json','.svg':'image/svg+xml'};
const srv=http.createServer((q,r)=>{const f=path.join(WWW,path.normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^([/\\])+/,''));
 if(!f.startsWith(WWW)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}
 r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)});
let bad=0;const ok=(c,m,got)=>{if(!c){bad++;console.error('FAIL: '+m+(got===undefined?'':' '+JSON.stringify(got)))}else console.log('ok  '+m)};
(async()=>{
 await new Promise(r=>srv.listen(8769,r));
 const b=await chromium.launch({channel:'chrome'}),errs=[];
 for(const theme of['club','scoresheet','walnut'])for(const width of[360,412]){
  const ctx=await b.newContext({viewport:{width,height:780}});
  await ctx.addInitScript(t=>{localStorage.setItem('cos_look3','1');localStorage.setItem('cos_theme',t)},theme);
  const p=await ctx.newPage(),tag=theme+' '+width;
  p.on('response',r=>{if(r.status()>=400&&!/favicon/.test(r.url()))errs.push(tag+': '+r.status()+' '+r.url())});p.on('pageerror',e=>errs.push(tag+': '+e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text())||/^bot:/.test(m.text()))errs.push(tag+': '+m.text())});
  await p.goto('http://localhost:8769/index.html');await p.waitForTimeout(600);
  await p.evaluate(()=>{NAV.show('new');sM=mode='flat';sO='xtac1200';vsAI=true;stg()});await p.waitForTimeout(2000);/* past the themes' entrance moves */
  const r=await p.evaluate(()=>{
   /* each control's box, grown by the ring a theme draws around it */
   const ring=e=>{const s=getComputedStyle(e);let n=0;for(const m of s.boxShadow.matchAll(/(-?[\d.]+)px (-?[\d.]+)px (-?[\d.]+)px (-?[\d.]+)px( inset)?/g))if(!m[5]&&!+m[1]&&!+m[2]&&!+m[3])n=Math.max(n,+m[4]);return n};
   const box=e=>{const r=e.getBoundingClientRect(),n=ring(e);return{l:r.left-n,t:r.top-n+scrollY,r:r.right+n,b:r.bottom+n+scrollY,w:r.width,h:r.height,id:e.id||e.dataset.s||e.tagName}};
   const q=s=>[...document.querySelectorAll(s)].filter(e=>e.offsetParent);
   const controls=q('#botbox button, #botR, #botbox summary, #ng').map(box),over=[];
   for(let i=0;i<controls.length;i++)for(let j=i+1;j<controls.length;j++){const a=controls[i],c=controls[j];
    if(Math.min(a.r,c.r)-Math.max(a.l,c.l)>1.5&&Math.min(a.b,c.b)-Math.max(a.t,c.t)>1.5)over.push(a.id+'/'+c.id)}
   const faces=q('#botbox .btl>button').map(box),W=document.documentElement.clientWidth;
   const cut=q('#botN, #botK, #botD, #botV, #botThink span, #botAdapt span').filter(e=>e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline').map(e=>e.id||e.textContent);
   /* what is really on top at each control once it is scrolled into view */
   const covered=q('#botbox .btl>button, #botThink, #botAdapt, #botM, #botP').filter(e=>{e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect(),t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return!t||!(t===e||e.contains(t))}).map(e=>{const r=e.getBoundingClientRect(),t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return(e.id||e.dataset.s)+(t?' under '+t.tagName+'#'+t.id+'.'+t.className:' (off screen)')});
   return{over,cut,covered,n:faces.length,styles:BotBrain.STYLES.length,outside:faces.filter(f=>f.l<0||f.r>W).length,
    square:faces.every(f=>Math.abs(f.w-f.h)<1.5),side:Math.round(faces[0].w),wide:document.documentElement.scrollWidth>W,
    text:document.getElementById('botbox').textContent};
  });
  ok(r.n===r.styles&&!r.outside&&r.square&&r.side>=44,tag+': a face for every bot, square and on screen ('+r.side+'px)',r.n);
  ok(!r.over.length,tag+': no two controls overlap',r.over);
  ok(!r.cut.length,tag+': no text is cut off',r.cut);
  ok(!r.covered.length,tag+': nothing covers a control',r.covered);
  ok(!r.wide,tag+': no sideways scrolling');
  ok(!/years old/.test(r.text),tag+': no age is written');
  if(theme==='club'&&width===360){
   await p.evaluate(()=>{Bots.opt.think=false;sO='xall1500';side='b';stg();newGame()});
   await p.waitForFunction(()=>mlog.length>=1,null,{timeout:60000});
   const t=await p.evaluate(async()=>{const t0=performance.now(),x=await Maia.human(1500,[s],legal(s));return{ms:Math.round(performance.now()-t0),n:x.length,move:BotBrain.uci(mlog[0])}});
   ok(t.n>0,'a bot moved with Maia-3 in its worker: '+t.move+', and Maia-3 answers in '+t.ms+' ms');
  }
  await ctx.close();
 }
 /* nothing under the chosen bot moves when the bot or its strength changes: with games on record at one strength and
    a suggested strength, in both languages, down to a narrow phone */
 for(const theme of['club','scoresheet','walnut'])for(const width of[320,360,412])for(const lang of['en','fr']){
  const ctx=await b.newContext({viewport:{width,height:780}});
  await ctx.addInitScript(([t,l])=>{localStorage.setItem('cos_look3','1');localStorage.setItem('cos_theme',t);localStorage.setItem('cos_lang',l);
   localStorage.setItem('cos_botlog',JSON.stringify([['xall2000','w'],['xall1100','d'],['xall1100','d'],['xall1100','d']].map(([b,r],g)=>({b,r,g:'t'+g}))))},[theme,lang]);
  const p=await ctx.newPage(),tag=theme+' '+width+' '+lang;
  p.on('pageerror',e=>errs.push(tag+': '+e.message));
  await p.goto('http://localhost:8769/index.html');await p.waitForTimeout(600);
  await p.evaluate(()=>{NAV.show('new');sM=mode='flat';sO='xall1200';vsAI=true;stg()});await p.waitForTimeout(2000);
  const r=await p.evaluate(()=>{
   const seen=new Map(),$=id=>document.getElementById(id);let hints=0,records=new Set(),narrow=0;
   for(const k of BotBrain.STYLES)for(const l of[600,1000,1100,1700,2000,2600]){
    sO='x'+k+l;stg();
    const top=$('botbox').getBoundingClientRect().top,at=e=>Math.round(e.getBoundingClientRect().top-top);
    const where=[at($('botR')),at(document.querySelector('#botbox .btl')),at($('botThink'))].join(' ');
    if(!seen.has(where))seen.set(where,k+' '+l);
    if($('botSug').textContent)hints++;records.add(document.querySelector('#botD>.on .rec').textContent);
    /* the chosen character's lines use the whole column beside the portrait */
    const col=$('botN').getBoundingClientRect().width;
    for(const id of['botK','botD'])if(document.querySelector('#'+id+'>.on').getBoundingClientRect().width<col-1)narrow++;
   }
   return{places:[...seen],hints,records:records.size,narrow};
  });
  ok(r.places.length===1,tag+': the slider, faces and switches stay put for every bot and strength',r.places);
  ok(!r.narrow,tag+': the description uses the whole width beside the portrait',r.narrow);
  ok(r.hints===72&&r.records>1,tag+': the suggestion and your record were showing',[r.hints,r.records]);
  await ctx.close();
 }
 ok(!errs.length,'no errors on the page',errs.slice(0,8));
 await b.close();srv.close();process.exit(bad?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
