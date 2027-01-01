/* Back up and restore in a simulated page (jsdom): a backup made on one "phone" through a stand-in for the Android
   bridge, restored on an empty one, then restored again, and onto a phone that has its own data. Layout is not checked.
   Run: node tools/app-tests/backup-ui.js   (needs jsdom: npm i jsdom, or NODE_PATH pointing at it) */
const fs=require('fs'),path=require('path'),zlib=require('zlib');
const {JSDOM,VirtualConsole,ResourceLoader}=require('jsdom');
const WWW=path.join(__dirname,'../../app/src/main/assets/www');
let n=0,bad=0;const ok=(c,m,got)=>{n++;if(!c){bad++;console.error('FAIL: '+m+(got===undefined?'':'  → '+JSON.stringify(got)))}else console.log('ok  '+m)};
const errs=[],html=fs.readFileSync(WWW+'/index.html','utf8');
class Disk extends ResourceLoader{fetch(url){const f=path.join(WWW,decodeURIComponent(new URL(url).pathname));if(!f.startsWith(WWW)||!fs.existsSync(f))return Promise.reject(new Error('404 '+url));return Promise.resolve(fs.readFileSync(f))}}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const PGN='[White "alice"]\n[Black "Zed"]\n[Date "2026.12.01"]\n[Result "0-1"]\n\n1. f3 e5 2. g4 Qh4# 0-1\n';

/* a phone: the app with these things stored, and Android's file screens played by the test */
async function phone(stored){
 const P={file:'',closed:null,picked:'',reloads:0};
 const vc=new VirtualConsole();vc.on('jsdomError',e=>errs.push(String(e.message||e)));vc.on('error',e=>{if(!/WASM engine disabled/.test(String(e)))errs.push(String(e))});
 const dom=new JSDOM(html,{url:'http://localhost/index.html',runScripts:'dangerously',resources:new Disk(),pretendToBeVisual:true,virtualConsole:vc,
  beforeParse(w){
   const noop=new Proxy(function(){},{get:(t,k)=>k==='measureText'?()=>({width:10}):k==='createLinearGradient'||k==='createRadialGradient'||k==='createPattern'?()=>({addColorStop(){}}):k==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):noop,set:()=>true,apply:()=>noop});
   w.HTMLCanvasElement.prototype.getContext=function(){return noop};w.HTMLCanvasElement.prototype.toDataURL=()=>'data:,';
   w.Image=class{set src(v){setTimeout(()=>this.onload&&this.onload(),0)}};
   w.matchMedia=()=>({matches:false,addEventListener(){},addListener(){}});
   w.AudioContext=undefined;w.fetch=()=>Promise.reject(new Error('offline'));
   w.Element.prototype.setPointerCapture=()=>{};w.Element.prototype.scrollIntoView=()=>{};
   for(const k in stored)w.localStorage.setItem(k,stored[k]);
   let at=0,id=0;
   const piece=()=>setTimeout(()=>{if(at<P.picked.length){const text=P.picked.slice(at,at+700);at+=700;w.__imp('data',JSON.stringify({id,text}))}else w.__imp('end',JSON.stringify({id,status:200}))},1);
   const bridge={backupCreate:(i,name)=>{P.name=name;setTimeout(()=>w.__bak('open',JSON.stringify({id:i})),5)},
    backupWrite:t=>{P.file+=t;return true},backupClose:keep=>{P.closed=keep;return keep},
    pickBackup:i=>{id=i;at=0;piece()},netNext:()=>piece(),netStop:()=>{},reload:()=>{P.reloads++},netGet:undefined,
    battery:()=>'{"level":90,"charging":false}',systemDark:()=>false,appVersion:()=>'test',menuState:()=>{},paste:()=>''};
   w.NativeApp=new Proxy(bridge,{get:(t,k)=>k in t?t[k]:()=>{}});
  }});
 const w=dom.window;P.w=w;P.ev=x=>w.eval(x);P.$=q=>w.document.querySelector(q);
 P.until=async(x,ms=20000)=>{const t=Date.now();while(!(typeof x==='function'?x():P.ev(x))){if(Date.now()-t>ms)throw new Error('timeout: '+x);await wait(20)}};
 P.get=k=>JSON.parse(w.localStorage.getItem(k));
 await P.until("typeof NAV==='object'&&typeof MG==='object'&&typeof Backup==='object'&&!!s");
 P.ev('rvTagOne=async()=>null;AN.kick=()=>{}');
 await wait(400);
 return P;
}
/* picks the file on phone P and presses one of the sheet's two buttons; -> the sheet's words */
async function restore(P,file,which){
 const before=P.reloads;P.picked=file;P.$('#bkLoad').click();
 await P.until(()=>!!P.$('#hold'));
 const words=P.$('#hold').textContent;
 P.$('#hold button[data-n="'+which+'"]').click();
 await P.until(()=>P.reloads>before);
 return words;
}

(async()=>{
 /* ───── the first phone ───── */
 const A=await phone({cos_dbm:'1',cos_theme:'walnut',cos_look3:'1',cos_me:JSON.stringify({names:['alice'],cc:'',li:''}),
  cos_learn:JSON.stringify({l:{rules:{done:true,i:0}},d:{}}),cos_updlast:'123',
  cos_hist:JSON.stringify([{id:1000,opp:'Zed',mode:'flat',you:'w',pgn:PGN,res:'0-1',txt:'Black wins',n:4,ms:'f2f3 e7e5 g2g4 d8h4'}])});
 await A.ev(`(async()=>{const r=GDB.fromPGN(${JSON.stringify(PGN)});await GDB.add(r.recs);const g=GDB.all()[0];await GDB.saveAn({id:g.id,q:'quick',pos:[[20,null,'e2e4','e2e4'],['0\u20131']],tg:['great'],tgw:'2|li|std',rv:{mj1500:{ev:[50,0],best:[null,null],ex:[{},{term:'0\u20131'}]}}})})()`);
 A.ev("newGame();vsAI=false;replayMoves([{fx:4,fy:6,tx:4,ty:4},{fx:4,fy:1,tx:4,ty:3}]);saveGame()");
 ok(!A.$('#bksec').hidden,'Settings has Backup in the app');
 A.$('#bkSave').click();
 await A.until(()=>A.closed!==null);
 await A.until(()=>/Backup saved/.test(A.$('#bkmsg').textContent));
 ok(/^chess-backup-\d{4}-\d\d-\d\d\.chessbackup$/.test(A.name),'the file is named by the day',A.name);
 const lines=A.file.trim().split('\n').map(JSON.parse);
 ok(lines[0].app==='chess-variants'&&lines[lines.length-1].end&&lines[lines.length-1].games===1&&lines[lines.length-1].an===1,'it starts and ends as a backup does');
 ok(lines.some(l=>l.ls==='cos_theme')&&!lines.some(l=>l.ls==='cos_updlast'),'settings are in it, this phone’s own notes are not');
 ok(lines.some(l=>l.current&&l.current.ms==='e2e4 e7e5'),'so is the unfinished game on the board');
 ok(!!+A.w.localStorage.getItem('cos_bklast')&&/Last backup/.test(A.$('#bkSave').textContent),'the button says when it was last done');

 /* ───── a new phone ───── */
 const B=await phone({});
 const words=await restore(B,A.file,0);
 ok(/Restore this backup\?/.test(words)&&/1 game, 1 saved game/.test(words)&&/Nothing on this device is removed/.test(words),'the sheet says what is in the file',words);
 ok(B.ev('GDB.all().length')===1,'the game is back');
 ok(await B.ev("GDB.getAn(GDB.all()[0].id).then(a=>!!a&&a.pos.length===2)"),'with its analysis');
 ok(await B.ev("GDB.getAn(GDB.all()[0].id).then(a=>a.tg[0]==='great'&&a.tgw==='2|li|std'&&a.rv.mj1500.ev.length===2)"),'and what reviews added to it, so that nothing is worked out again');
 ok(B.get('cos_hist').length===1&&B.get('cos_learn').l.rules.done&&B.w.localStorage.getItem('cos_theme')==='walnut','saved games, lessons and settings are back');
 ok(B.get('cos_game')&&B.get('cos_game').mv.length===2,'the unfinished game is on the board again');
 ok(B.w.localStorage.getItem('cos_back')==='set'&&/Restored\. 1 new game added\. 1 saved game added\./.test(B.w.localStorage.getItem('cos_restored')),'the app starts again on Settings and says what came back',B.w.localStorage.getItem('cos_restored'));

 await restore(B,A.file,0);
 ok(B.ev('GDB.all().length')===1&&B.get('cos_hist').length===1,'restoring the same file again adds nothing');

 /* ───── a phone with its own data, and settings kept ───── */
 const other='[White "alice"]\n[Black "Amy"]\n[Result "1-0"]\n\n1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0\n';
 const C=await phone({cos_dbm:'1',cos_theme:'scoresheet',cos_look3:'1',cos_learn:JSON.stringify({l:{mates:{done:true,i:0}},d:{}}),
  cos_hist:JSON.stringify([{id:2000,opp:'Amy',mode:'flat',you:'w',pgn:other,res:'1-0',txt:'White wins',n:7,ms:'e2e4'}])});
 await C.ev(`GDB.add(GDB.fromPGN(${JSON.stringify(other)}).recs)`);
 C.ev("newGame();vsAI=false;replayMoves([{fx:3,fy:6,tx:3,ty:4}]);saveGame()");
 await restore(C,A.file,1);
 ok(C.ev('GDB.all().length')===2,'both games are there');
 ok(C.get('cos_learn').l.mates.done&&C.get('cos_learn').l.rules.done,'progress from both');
 ok(C.w.localStorage.getItem('cos_theme')==='scoresheet','this phone’s settings stay');
 ok(C.get('cos_game').mv.length===1,'its own unfinished game stays on the board');
 const hist=C.get('cos_hist');
 ok(hist.length===3&&hist.some(r=>r.id===2000)&&hist.some(r=>r.ms==='e2e4 e7e5'&&r.res==='*'),'the file’s unfinished game goes to Saved games',hist.map(r=>r.ms));

 /* ───── a file that is not a backup ───── */
 C.picked=PGN;C.$('#bkLoad').click();
 await C.until(()=>/not a backup/.test(C.$('#bkmsg').textContent));
 ok(!C.$('#hold'),'another file is refused, with no sheet');

 ok(!errs.length,'no errors on the page',errs.slice(0,5));
 console.log(bad?bad+' of '+n+' checks failed':n+' checks passed');process.exit(bad?1:0);
})().catch(e=>{console.error(e);console.error(errs.slice(0,5));process.exit(1)});
