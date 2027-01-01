/* The join code on the page side (Chrome, with a stand-in for the Android bridge): the host shows it and puts it in its QR
   link, a guest must type it, a wrong code is reported and not retried, and it is kept for reconnecting.
   Run: node tools/app-tests/lan-code.js (needs playwright-core and Chrome) */
const {chromium}=require('playwright-core'),http=require('http'),fs=require('fs'),path=require('path');
const WWW=path.join(__dirname,'../../app/src/main/assets/www');
const MIME={'.html':'text/html','.js':'application/javascript','.css':'text/css','.wasm':'application/wasm','.woff2':'font/woff2','.json':'application/json'};
const srv=http.createServer((q,r)=>{if(q.url==='/favicon.ico'){r.writeHead(204);return r.end()}
 const f=path.join(WWW,path.normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^([/\\])+/,''));
 if(!f.startsWith(WWW)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}
 r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)});
let n=0,bad=0;const ok=(c,m,got)=>{n++;if(!c){bad++;console.error('FAIL: '+m+(got===undefined?'':'  → '+JSON.stringify(got)))}else console.log('ok  '+m)};
(async()=>{
 await new Promise(r=>srv.listen(0,r));const port=srv.address().port;
 const b=await chromium.launch({channel:'chrome'}),errs=[];
 const ctx=await b.newContext({bypassCSP:true,viewport:{width:412,height:915}});
 await ctx.addInitScript(()=>{window.__calls=[];const rec=(n)=>(...a)=>{window.__calls.push([n,...a])};
  window.NativeApp={systemDark:()=>false,setBars(){},vibrate(){},keepAwake(){},setFullscreen(){},copy(){},menuState(){},lanName:()=>'Test',lanFind:rec('find'),lanStopFind:rec('stopFind'),
   lanHost:rec('host'),lanJoin:rec('join'),lanSend:rec('send'),lanLeave:rec('leave'),lanHotspot(){},appVersion:()=>'{"name":"2.0","code":3}'}});
 const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
 const ev=x=>p.evaluate(x),calls=()=>ev(()=>window.__calls.map(c=>c.join('|')));
 await p.goto('http://localhost:'+port+'/index.html');await p.waitForTimeout(800);
 /* host */
 await ev(()=>{NAV.show('new');sO='n';lanRole('host')});
 ok((await calls()).includes('host|'),'a new host asks the app for a fresh code (none given)',await calls());
 await ev(()=>lanEvt('listening',{port:47323,addrs:['192.168.1.20'],code:'482913'}));await p.waitForTimeout(500);
 ok(await ev(()=>LAN.code==='482913'&&/482 913/.test(document.getElementById('lanst').textContent)),'the host shows the code');
 ok(await ev(()=>/192\.168\.1\.20:47323\/\?c=482913/.test(document.getElementById('lanqr').innerHTML)||[...document.querySelectorAll('#lanqr svg')].length>0),'the QR link carries the code');
 ok(await ev(()=>{const f=QR.svg;let got='';QR.svg=(t,s)=>{got+=t+'|';return f(t,s)};LAN.qrKey='';lanUI();QR.svg=f;return got.includes('http://192.168.1.20:47323/?c=482913')}),'(the link that is encoded)');
 await ev(()=>lanEvt('code',{code:'111222'}));
 ok(await ev(()=>LAN.code==='111222'&&/111 222/.test(document.getElementById('lanst').textContent)),'a code the app changed after wrong tries is shown');
 /* guest */
 await ev(()=>{lanLeave();sO='n';lanRole('join')});
 await ev(()=>{document.getElementById('lanip').value='192.168.1.20'});
 await ev(()=>document.getElementById('lango').click());
 ok(!(await calls()).some(c=>c.startsWith('join|')),'joining without a code does not even connect');
 ok(await ev(()=>/6-digit/.test(document.getElementById('lanst').textContent)),'and says what is missing');
 await p.fill('#lancode','123 456');await ev(()=>document.getElementById('lango').click());
 ok((await calls()).includes('join|192.168.1.20|0|123456'),'with the code typed, the app is asked to join with it',await calls());
 await ev(()=>lanEvt('connected',{}));
 await ev(()=>lanEvt('msg','{"t":"badcode"}'));
 ok(await ev(()=>LAN.st==='finding'&&!LAN.target&&/not right/.test(document.getElementById('lanst').textContent)),'a wrong code is reported and not retried');
 await ev(()=>lanEvt('disconnected',{}));
 ok(await ev(()=>LAN.st==='finding'),'the link closing afterwards does not start retries');
 /* kept for a reconnect */
 await ev(()=>{lanLeave();sO='n';lanRole('join');document.getElementById('lancode').value='654321';lanJoin('192.168.1.20',0)});
 await ev(()=>{LAN.role='join';lanEvt('connected',{})});
 ok(await ev(()=>LAN.target&&LAN.target.code==='654321'),'the guest keeps the code for reconnecting');
 ok(errs.length===0,'no page errors',errs.slice(0,3));
 await b.close();srv.close();
 console.log(bad?bad+' of '+n+' FAILED':n+' checks passed');process.exit(bad?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
