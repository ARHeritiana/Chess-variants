/* Press and hold (hold.js) and the Settings screens (start.js) in a simulated page (jsdom).
   Run: node tools/app-tests/hold-ui.js   (needs jsdom, or NODE_PATH pointing at it) */
const fs=require('fs'),path=require('path');
const {JSDOM,VirtualConsole,ResourceLoader}=require('jsdom');
const WWW=path.join(__dirname,'../../app/src/main/assets/www');
let n=0,bad=0;const ok=(c,m,got)=>{n++;if(!c){bad++;console.error('FAIL: '+m+(got===undefined?'':'  → '+JSON.stringify(got)))}else console.log('ok  '+m)};
const errs=[],html=fs.readFileSync(WWW+'/index.html','utf8');
class Disk extends ResourceLoader{fetch(url){const f=path.join(WWW,decodeURIComponent(new URL(url).pathname));if(!f.startsWith(WWW)||!fs.existsSync(f))return Promise.reject(new Error('404 '+url));return Promise.resolve(fs.readFileSync(f))}}
const wait=ms=>new Promise(r=>setTimeout(r,ms));

(async()=>{
 const vc=new VirtualConsole();vc.on('jsdomError',e=>errs.push(String(e.message||e)));vc.on('error',e=>{if(!/WASM engine disabled/.test(String(e)))errs.push(String(e))});
 const dom=new JSDOM(html,{url:'http://localhost/index.html',runScripts:'dangerously',resources:new Disk(),pretendToBeVisual:true,virtualConsole:vc,
  beforeParse(w){
   const noop=new Proxy(function(){},{get:(t,k)=>k==='measureText'?()=>({width:10}):k==='createLinearGradient'||k==='createRadialGradient'||k==='createPattern'?()=>({addColorStop(){}}):k==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):noop,set:()=>true,apply:()=>noop});
   w.HTMLCanvasElement.prototype.getContext=function(){return noop};w.HTMLCanvasElement.prototype.toDataURL=()=>'data:,';
   /* the board as a 560-pixel square at the top left, so that taps land on squares */
   w.HTMLCanvasElement.prototype.getBoundingClientRect=()=>({left:0,top:0,width:560,height:560,right:560,bottom:560});
   w.Image=class{set src(v){setTimeout(()=>this.onload&&this.onload(),0)}};
   w.matchMedia=()=>({matches:false,addEventListener(){},addListener(){}});
   w.AudioContext=undefined;w.fetch=()=>Promise.reject(new Error('offline'));w.scrollTo=()=>{};
   w.Element.prototype.setPointerCapture=()=>{};w.Element.prototype.scrollIntoView=()=>{};
  }});
 const w=dom.window,ev=x=>w.eval(x);
 const until=async(x,ms=20000)=>{const t=Date.now();while(!ev(x)){if(Date.now()-t>ms)throw new Error('timeout: '+x);await wait(20)}};
 await until("typeof NAV==='object'&&!!s");
 await wait(500);
 const $=q=>w.document.querySelector(q),click=q=>$(q).click(),shown=q=>!!$(q)&&!$(q).closest('[hidden]');
 const at=()=>ev('NAV.on')?ev('NAV.tab'):'board',tab=t=>click('#tabs [data-t="'+t+'"]'),back=()=>ev('window.__back()');

 const sheet=()=>$('#hold'),items=()=>[...w.document.querySelectorAll('#hold [data-n] span')].map(x=>x.textContent);
 const item=t=>[...w.document.querySelectorAll('#hold [data-n]')].find(b=>b.textContent.startsWith(t));
 const press=(el,t,x=10,y=10)=>{const e=new w.MouseEvent(t,{clientX:x,clientY:y,bubbles:true,cancelable:true,button:0});el.dispatchEvent(e);return e};
 const hold=async el=>{press(el,'pointerdown');await wait(600);press(el,'pointerup');press(el,'click')};

 /* Settings: the list of sections, then one section as a screen of its own */
 tab('set');click('#p_set details[data-k="board"]>summary');await wait(60);
 ok($('#p_set').classList.contains('one')&&$('#pgT').textContent==='Board'&&!$('#pgBk').hidden,'a section opens as a screen, with its name and a back arrow',$('#pgT').textContent);
 ok(back()===true,'Back is taken');await wait(60);
 ok(!$('#p_set').classList.contains('one')&&$('#pgT').textContent==='Settings'&&$('#pgBk').hidden&&at()==='set','and returns to the list');
 click('#p_set details[data-k="sound"]>summary');await wait(60);click('#pgBk');await wait(60);
 ok(!$('#p_set').classList.contains('one')&&!$('#p_set details[data-k="sound"]').open,'so does the arrow');
 click('#p_set details[data-k="sound"]>summary');await wait(60);tab('new');tab('set');await wait(60);
 ok(!$('#p_set').classList.contains('one'),'another tab and back shows the list');

 /* a saved game */
 tab('lib');ev(`importGame('[White "a"]\\n[Black "b"]\\n\\n1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0')`);await wait(300);
 ev('NAV.show("lib")');
 const row=()=>$('#hl .hr .hm');
 press(row(),'pointerdown');await wait(100);press(row(),'pointermove',10,60);await wait(600);
 ok(!sheet(),'a finger that moves off is scrolling, not holding');
 await hold(row());
 ok(!!sheet()&&!ev("typeof RV!=='undefined'&&RV.on"),'holding a game shows its actions, and does not open it');
 ok(items().includes('Copy PGN')&&items().includes('Delete'),'copy and delete are there',items());
 ok(back()===true&&!sheet()&&at()==='lib','Back closes the sheet');
 await hold(row());item('Delete').click();
 ok(!!sheet()&&!!row()&&/again/.test(sheet().textContent),'deleting asks for a second tap');
 item('Tap again').click();await wait(60);
 ok(!sheet()&&!row(),'which deletes the game');

 /* players */
 ev(`(async()=>{const g=(a,b,m)=>'[White "'+a+'"]\\n[Black "'+b+'"]\\n\\n'+m+' 1-0\\n\\n';
  await GDB.add(GDB.fromPGN(g('Rakoto','dina','1. e4 e5')+g('dina','Rakoto','1. d4 d5')+g('hery','Rakoto','1. c4 c5'),{src:'pgn'}).recs);
  Players.follow(['dina','hery']);MG.show('players');window.__seen=1})()`);
 await until('window.__seen&&!!document.querySelector("#mg [data-pl]")');
 const who=n=>$('#mg [data-pl="'+n+'"]');
 await hold(who('dina'));
 ok(!!sheet()&&items().includes('Games and stats')&&items().includes('Select players')&&items().some(t=>/^Delete their games \(2\)/.test(t)),'holding a player shows what can be done',items());
 ok($('#mg .mgpn')===null,'without opening the player');
 item('Select players').click();await wait(60);
 ok(!sheet()&&who('dina').getAttribute('aria-pressed')==='true','"Select players" starts with that one ticked');
 press(who('hery'),'contextmenu');ok(!sheet(),'no sheet while ticking');
 back();await wait(60);
 press(who('hery'),'contextmenu');ok(!!sheet(),'a right click opens the sheet too');
 item('Delete their games').click();item('Tap again').click();await wait(400);
 ok(!who('hery')&&ev('GDB.all().length')===2,'and their games go',ev('GDB.all().length'));

 ok(!errs.length,'no page errors',errs.slice(0,3));
 console.log(bad?bad+' of '+n+' checks failed':n+' checks passed');process.exit(bad?1:0);
})().catch(e=>{console.error(e);console.error(errs.slice(0,5));process.exit(1)});
