/* End-to-end test of a guest WITHOUT the app: the real LanLink (Java, run on the JVM) hosts and serves the game over
   HTTP; a browser opens its address like a phone that scanned the QR code, and plays against a host page that talks
   to LanLink through a stand-in for the Android bridge. Also checks the host's QR panel and the updater UI.
   Run: node tools/app-tests/web-guest-e2e.js [screenshot dir]   (needs Java and Playwright with Chromium) */
const {chromium}=require('playwright-core'),http=require('http'),fs=require('fs'),path=require('path'),os=require('os'),cp=require('child_process');
const SP=process.argv[2]||null,ROOT=path.join(__dirname,'../..'),WWW=path.join(ROOT,'app/src/main/assets/www');
const MIME={'.html':'text/html','.js':'application/javascript','.css':'text/css','.wasm':'application/wasm','.woff2':'font/woff2','.json':'application/json'};
const ok=(c,m)=>{if(!c){console.error('FAIL: '+m);process.exitCode=1}else console.log('ok  '+m)};
(async()=>{
 /* compile and start the Java host */
 const T=fs.mkdtempSync(path.join(os.tmpdir(),'cvweb-')),src=path.join(T,'src/app/chessonsurfaces');fs.mkdirSync(src,{recursive:true});
 for(const f of['app/src/main/java/app/chessonsurfaces/LanLink.java','tools/lan-tests/HostHarness.java'])fs.copyFileSync(path.join(ROOT,f),path.join(src,path.basename(f)));
 cp.execFileSync('javac',['-nowarn','-proc:none','-d',path.join(T,'out'),...fs.readdirSync(src).map(f=>path.join(src,f))],{stdio:'ignore'});
 const J=cp.spawn('java',['-cp',path.join(T,'out'),'app.chessonsurfaces.HostHarness',path.join(ROOT,'app/src/main/assets')],{stdio:['pipe','pipe','ignore']});
 let jbuf='',A=null;const jevents=[];
 J.stdout.on('data',d=>{jbuf+=d;let i;while((i=jbuf.indexOf('\n'))>=0){const l=jbuf.slice(0,i);jbuf=jbuf.slice(i+1);const m=/^evt (\S+) (.*)$/.exec(l);if(!m)continue;jevents.push(m[1]);
  if(A)A.evaluate(([t,d])=>window.__lan(t,d),[m[1],m[2]]).catch(()=>{})}});
 /* the host page: the app's files from a local server, with a fake NativeApp that forwards to the Java host */
 const srv=http.createServer((q,r)=>{const f=path.join(WWW,path.normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^([/\\])+/,''));
  if(!f.startsWith(WWW)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}
  r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)});
 await new Promise(r=>srv.listen(8767,r));
 const b=await chromium.launch({channel:'chrome'}),errs=[];
 const ca=await b.newContext({bypassCSP:true,viewport:{width:400,height:860}}),cb=await b.newContext({bypassCSP:true,viewport:{width:390,height:800},userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1'});
 await ca.exposeBinding('__nat',(src,cmd,arg)=>{if(cmd==='host')J.stdin.write('host\n');else if(cmd==='leave')J.stdin.write('leave\n');else if(cmd==='send')J.stdin.write('send '+arg+'\n');else if(cmd)natLog.push(cmd)});
 const natLog=[];
 await ca.addInitScript(()=>{const n=(c,a)=>window.__nat(c,a);window.NativeApp={systemDark:()=>false,setBars(){},vibrate(){},keepAwake(){},setFullscreen(){},copy(){},menuState(){},
  lanName:()=>'Test host',lanHost:()=>n('host'),lanFind(){},lanStopFind(){},lanJoin(){},lanSend:t=>n('send',t),lanLeave:()=>n('leave'),lanHotspot:on=>n('hotspot:'+on),
  appVersion:()=>'{"name":"2.0","code":3}',updCheck:()=>n('updCheck'),updDownload:()=>n('updDownload'),updInstall:()=>n('updInstall')}});
 A=await ca.newPage();const B=await cb.newPage();
 for(const [n,p] of[['host',A],['guest',B]]){p.on('pageerror',e=>errs.push(n+': '+e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon\.ico/.test(m.location().url))errs.push(n+' console: '+m.text())})}
 const ev=(p,x)=>p.evaluate(x);
 await A.goto('http://localhost:8767/index.html');await A.waitForTimeout(500);
 /* host: open the panel and host */
 await ev(A,"openMenu('new')");await A.evaluate(()=>document.querySelector('#e_n').click());await A.evaluate(()=>document.querySelector('#lan_h').click());
 await A.waitForFunction("LAN.st==='hosting'");
 await ev(A,"lanEvt('listening',{port:47323,addrs:['192.168.1.20']})");/* the JVM reports no LAN address here: show a realistic one */
 await A.waitForTimeout(900);
 ok(await ev(A,"!document.getElementById('lanqr').hidden&&/http:\\/\\/192\\.168\\.1\\.20:47323\\//.test(document.getElementById('lanqr').textContent)&&!!document.querySelector('#lanqr svg')"),'host shows the address and its QR code');
 if(SP)await A.screenshot({path:SP+'/web-host-qr.png'});
 /* simulated hotspot: Wi-Fi QR + address QR */
 await A.click('#lanhs');ok(natLog.includes('hotspot:true'),'Create a Wi-Fi network asks the app for a hotspot');
 await ev(A,"lanEvt('hotspot',{st:'on',ssid:'AndroidShare_4821',pass:'x7k2m9q4',addr:'192.168.49.1'});lanUI()");
 ok(await ev(A,"document.querySelectorAll('#lanqr svg').length===2&&/AndroidShare_4821/.test(document.getElementById('lanqr').textContent)&&/192\\.168\\.49\\.1:47323/.test(document.getElementById('lanqr').textContent)"),'with a hotspot: Wi-Fi QR then address QR');
 if(SP){await A.waitForTimeout(400);await A.screenshot({path:SP+'/web-host-hotspot.png'})}
 {const w=await ev(A,"lanWifiQR('a;b','p\"q')");ok(w==='WIFI:T:WPA;S:a\\;b;P:p\\"q;;','Wi-Fi QR text is escaped: '+w)}
 /* the guest browser opens the host's real address (served by LanLink) */
 /* the address alone is not enough: the page asks for the code, and a wrong one is refused */
 await B.goto('http://127.0.0.1:47323/www/index.html?g=1');
 await B.waitForFunction("LAN.st==='needcode'",null,{timeout:8000});
 ok(await ev(B,"!document.getElementById('lanweb').hidden"),'a guest without the code is asked for it');
 ok(await ev(A,"LAN.st==='hosting'&&!LAN.peer"),'and the host has heard nothing from it');
 if(SP||process.env.DBG){await B.screenshot({path:'/tmp/shots/guest-needcode.png'});console.log('DBG',await ev(B,"JSON.stringify({st:LAN.st,nav:NAV.tab,h:[...['lanbox','lancrow','lancode'].map(i=>{const e=document.getElementById(i);return [i,e.hidden,e.getBoundingClientRect().height]})]})"))}
 await B.fill('#lanwcode','000000');await B.click('#lanwgo');await B.waitForFunction("/not right/.test(document.getElementById('lanwmsg').textContent)&&LAN.st==='needcode'",null,{timeout:8000});
 ok(await ev(A,"LAN.st==='hosting'&&!LAN.peer"),'a wrong code does not get in');
 const code=await ev(A,'LAN.code');ok(/^\d{6}$/.test(code),'the host has a 6-digit code: '+code);
 const resp=await B.goto('http://127.0.0.1:47323/?c='+code);
 ok(resp&&resp.ok()&&/\/www\/index\.html\?g=1&c=\d{6}$/.test(B.url()),'the address with the code redirects to the game');
 await B.waitForFunction("LAN.st==='connected'",null,{timeout:8000});await A.waitForFunction("LAN.st==='connected'");
 ok(await ev(A,'LAN.peer')==='iPhone (browser)','host sees the browser guest: '+await ev(A,'LAN.peer'));
 ok(await ev(B,"LanT.web&&!document.getElementById('lanbar').hidden"),'guest is told to wait for the host');
 if(SP)await B.screenshot({path:SP+'/web-guest-waiting.png'});
 /* host starts: Bounce, Black for the host, 3|2 */
 await A.evaluate(()=>document.querySelector('#m_bs').click());await A.evaluate(()=>document.querySelector('#c_b').click());await A.click('.pre[data-m="3"]');await A.click('#ng');
 await B.waitForFunction("net&&mode==='bs'",null,{timeout:5000});
 ok(await ev(B,'hw')===true&&await ev(A,'hw')===false,'guest plays White, host Black');
 const play=async(p,q,m,n)=>{await p.evaluate(m=>playMove(moves.find(x=>x.fx===m[0]&&x.fy===m[1]&&x.tx===m[2]&&x.ty===m[3])),m);await q.waitForFunction(`mlog.length===${n}`,null,{timeout:5000})};
 await play(B,A,[4,6,4,4],1);await play(A,B,[4,1,4,3],2);await play(B,A,[5,7,2,4],3);await play(A,B,[1,0,2,2],4);
 ok(await ev(A,'fen()')===await ev(B,'fen()'),'moves both ways over the WebSocket, boards agree');
 ok(await ev(B,"TCS[tc][0]")===3,'guest got the clock');
 /* the guest's link drops (page reload): it reconnects and the host resyncs the game */
 await B.reload();await B.waitForFunction("LAN.st==='connected'&&net&&mlog.length===4",null,{timeout:10000});
 ok(await ev(A,'fen()')===await ev(B,'fen()'),'after reloading, the guest is back in the same game');
 await play(B,A,[3,7,7,3],5);
 if(SP){await B.waitForTimeout(300);await B.screenshot({path:SP+'/web-guest-game.png'})}
 /* resign from the guest */
 await B.click('#rs');await B.waitForTimeout(600);await B.click('#rs');await A.waitForFunction('over');
 ok(/White resigns/.test(await ev(A,"document.getElementById('st').textContent")),'resignation reaches the host');
 /* updater UI (events as Updater.java sends them) */
 await ev(A,"closeMenu();__upd('available',JSON.stringify({name:'2.1',code:4,size:82000,full:5800000,delta:true,notes:'Two-device play'}))");
 ok(await ev(A,"!document.getElementById('updbar').hidden&&/2\\.1 is available \\(80 KB\\)/.test(document.querySelector('#updbar span').textContent)"),'update banner with the delta size');
 if(SP)await A.screenshot({path:SP+'/update-banner.png'});
 await ev(A,'endDlg(false)');await A.click('#updb1');ok(natLog.includes('updDownload'),'Update starts the download');
 await ev(A,"__upd('progress','{\"done\":41000,\"total\":82000}')");ok(/50%/.test(await ev(A,"document.getElementById('updc').textContent")),'progress shown');
 await ev(A,"__upd('ready','{}')");ok(natLog.includes('updInstall'),'a verified download goes straight to the installer');
 await ev(A,"__upd('needperm','{}');openMenu('set')");await A.waitForTimeout(700);
 if(SP)await A.screenshot({path:SP+'/update-settings.png'});
 const n0=natLog.filter(x=>x==='updInstall').length;await ev(A,'__updResume()');ok(natLog.filter(x=>x==='updInstall').length===n0+1,'returning from the permission page retries the install');
 ok(!errs.length,'no page errors '+errs.join(' | '));
 await b.close();srv.close();J.stdin.end();J.kill();fs.rmSync(T,{recursive:true,force:true});
})().catch(e=>{console.error('FAIL',e);process.exit(1)});
