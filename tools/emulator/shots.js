// Temporary: pictures of the grouped menus, printed into the job log as @@name base64. Never merged.
const {chromium}=require('playwright-core'),http=require('http'),fs=require('fs'),path=require('path');
const WWW=path.resolve('under-test/app/src/main/assets/www');
const MIME={'.html':'text/html','.js':'application/javascript','.css':'text/css','.wasm':'application/wasm','.woff2':'font/woff2','.json':'application/json','.svg':'image/svg+xml'};
const srv=http.createServer((q,r)=>{const f=path.join(WWW,path.normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^([/\\])+/,''));
 if(!f.startsWith(WWW)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}
 r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)});
(async()=>{
 await new Promise(r=>srv.listen(8772,r));
 const b=await chromium.launch({channel:'chrome'});
 const emit=async(name,list)=>{const p=await b.newPage({viewport:{width:1600,height:880}});
  await p.setContent('<body style="margin:0;background:#888;display:grid;grid-template-columns:repeat(4,390px);gap:10px;padding:5px">'+list.map(([t,d])=>'<div><div style="font:14px sans-serif;height:20px">'+t+'</div><img width=390 src="data:image/png;base64,'+d+'"></div>').join('')+'</body>');
  const s=(await p.screenshot({type:'jpeg',quality:60,fullPage:true})).toString('base64');await p.close();
  for(let i=0;i<s.length;i+=4000)console.log('@@'+name+' '+s.slice(i,i+4000))};
 for(const theme of['club','scoresheet','walnut']){
  const ctx=await b.newContext({viewport:{width:390,height:844}});
  await ctx.addInitScript(t=>{localStorage.setItem('cos_look3','1');localStorage.setItem('cos_theme',t);localStorage.setItem('cos_lang','en');
   const br={appVersion:()=>'2.35',systemDark:()=>false,lanName:()=>'Test',updCheck:()=>{},listenState:()=>'{"st":"none","why":"","done":0,"total":0,"size":0,"download":0}',pickBackup:()=>{},saveBackup:()=>{},backupStart:()=>{},componentCheck:()=>{},paste:()=>''};
   window.NativeApp=new Proxy(br,{get:(o,k)=>k in o?o[k]:()=>{}});},theme);
  const p=await ctx.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));p.setDefaultTimeout(6000);
  await p.goto('http://localhost:8772/index.html');await p.waitForTimeout(1000);
  const list=[];
  const shot=async t=>{await p.waitForTimeout(800);list.push([t,(await p.screenshot()).toString('base64')])};
  const run=async s=>{try{await p.evaluate(s)}catch(e){console.log('EVAL',theme,s,e.message.split('\n')[0])}};
  const sec=async k=>{await run("NAV.show('set')");await p.click('#p_set details[data-k="'+k+'"]>summary').catch(e=>console.log('CLICK',theme,k));await shot(k);await run('window.__back()')};
  await run("NAV.show('set')");await shot('settings');
  for(const k of['look','sound','app'])await sec(k);
  await run(`importGame('[White "anna"]\\n[Black "ben"]\\n\\n1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0')`);await p.waitForTimeout(600);
  await run("closeMenu&&0;NAV.show('lib')");await shot('games');
  await p.click('#hl .hr .hmore').catch(()=>console.log('CLICK',theme,'hmore'));await shot('saved game menu');await run('Hold.close()');
  await run("NAV.show('learn')");await shot('learn');
  await p.click('#p_learn details.grp:nth-of-type(2)>summary').catch(()=>console.log('CLICK',theme,'openings'));
  await run("document.querySelectorAll('#p_learn details.grp').forEach(d=>d.open=true)");
  list.push(['learn all open',(await p.screenshot({fullPage:true})).toString('base64')]);
  await run("setWorld('cyl');NAV.show('learn')");await shot('learn cylinder');
  await run("NAV.show('lib')");await shot('games cylinder');
  await run("setWorld('frc');NAV.show('learn')");await shot('learn fischer random');
  console.log('ERRORS',theme,JSON.stringify(errs.slice(0,5)));
  await emit(theme,list);await ctx.close();
 }
 await b.close();srv.close();
})().catch(e=>{console.error(e);process.exit(1)});
