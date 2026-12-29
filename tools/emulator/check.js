// Drives the installed app through the WebView's debugging port: downloads the voice engine, then listens once.
const {execSync}=require('child_process');
const sh=c=>execSync(c,{encoding:'utf8'}).trim();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 let pid='';for(let i=0;i<60&&!pid;i++){try{pid=sh('adb shell pidof app.chessonsurfaces')}catch(e){}await sleep(1000)}
 if(!pid)throw new Error('the app is not running');
 await sleep(15000);
 sh(`adb forward tcp:9222 localabstract:webview_devtools_remote_${pid}`);
 const page=(await(await fetch('http://127.0.0.1:9222/json')).json()).find(p=>p.type==='page');
 const ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});
 let id=0;const wait=new Map();ws.onmessage=m=>{const d=JSON.parse(m.data);if(wait.has(d.id)){wait.get(d.id)(d);wait.delete(d.id)}};
 const ev=async x=>{const r=await new Promise(res=>{wait.set(++id,res);ws.send(JSON.stringify({id,method:'Runtime.evaluate',params:{expression:x,returnByValue:true}}))});
  if(r.result.exceptionDetails)throw new Error(JSON.stringify(r.result.exceptionDetails));return r.result.result.value};
 await ev(`window.__log=[];const o=window.__listen;window.__listen=(t,d)=>{__log.push([t,d]);o&&o(t,d)};NativeApp.listenState()`);
 await sleep(3000);
 console.log('button:',await ev(`!!document.getElementById('lsb')`),'first state:',await ev(`__log.map(x=>x[1]).pop()`));
 await ev(`NativeApp.listenDownload()`);
 let st={};for(let i=0;i<180;i++){await sleep(3000);st=JSON.parse(await ev(`__log.filter(x=>x[0]==='state').pop()[1]`));if(i%5===0||st.st==='ready'||st.st==='failed')console.log(JSON.stringify(st));if(st.st==='ready'||st.st==='failed')break}
 if(st.st!=='ready')throw new Error('download did not finish');
 for(const run of[1,2]){
  await ev(`__log=[];vsAI=false;newGame();NativeApp.listenStart(${run},ListenWords.grammar(ListenWords.phrases(s,moves)))`);
  let done=null;for(let i=0;i<60&&!done;i++){await sleep(1000);done=await ev(`(__log.find(x=>x[0]==='result'||x[0]==='error')||null)`)}
  console.log('listen',run,await ev(`__log.map(x=>x.join(' ')).join(' | ')`));
  if(!done||done[0]!=='result')throw new Error('listening failed');
 }
 await ev(`NativeApp.listenDelete()`);await sleep(3000);
 console.log('after delete:',await ev(`__log.filter(x=>x[0]==='state').pop()[1]`));
 console.log('EMULATOR CHECK PASSED');ws.close();
})().catch(e=>{console.error('EMULATOR CHECK FAILED',e.message);process.exit(1)});
