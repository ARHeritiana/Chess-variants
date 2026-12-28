/* My games in a simulated page (jsdom): the start screen's card, the list, stats and import tabs, a game analysed from
   Lichess's own analysis (no engine needed), opening it in Game review and coming back. Layout is not checked.
   Run: node tools/app-tests/mygames-ui.js   (needs jsdom: npm i jsdom, or NODE_PATH pointing at it) */
const fs=require('fs'),path=require('path');
const {JSDOM,VirtualConsole,ResourceLoader}=require('jsdom');
const WWW=path.join(__dirname,'../../app/src/main/assets/www');
let n=0,bad=0;const ok=(c,m,got)=>{n++;if(!c){bad++;console.error('FAIL: '+m+(got===undefined?'':'  → '+JSON.stringify(got)))}else console.log('ok  '+m)};
const errs=[],html=fs.readFileSync(WWW+'/index.html','utf8');
class Disk extends ResourceLoader{fetch(url){const f=path.join(WWW,decodeURIComponent(new URL(url).pathname));if(!f.startsWith(WWW)||!fs.existsSync(f))return Promise.reject(new Error('404 '+url));return Promise.resolve(fs.readFileSync(f))}}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const li={id:'abcd1234',variant:'standard',speed:'blitz',status:'mate',winner:'black',createdAt:1766100000000,clock:{initial:180,increment:0},
 players:{white:{user:{name:'Zed'},rating:1500},black:{user:{name:'alice'},rating:1600}},moves:'f3 e5 g4 Qh4#',
 analysis:[{eval:-50},{eval:-60},{mate:-1,best:'b1c3',variation:'Nc3',judgment:{name:'Blunder'}},{}]};

(async()=>{
 const vc=new VirtualConsole();vc.on('jsdomError',e=>errs.push(String(e.message||e)));vc.on('error',e=>{if(!/WASM engine disabled/.test(String(e)))errs.push(String(e))});
 const dom=new JSDOM(html,{url:'http://localhost/index.html',runScripts:'dangerously',resources:new Disk(),pretendToBeVisual:true,virtualConsole:vc,
  beforeParse(w){
   const noop=new Proxy(function(){},{get:(t,k)=>k==='measureText'?()=>({width:10}):k==='createLinearGradient'||k==='createRadialGradient'||k==='createPattern'?()=>({addColorStop(){}}):k==='getImageData'?()=>({data:new Uint8ClampedArray(4)}):noop,set:()=>true,apply:()=>noop});
   w.HTMLCanvasElement.prototype.getContext=function(){return noop};w.HTMLCanvasElement.prototype.toDataURL=()=>'data:,';
   w.Image=class{set src(v){setTimeout(()=>this.onload&&this.onload(),0)}};
   w.matchMedia=()=>({matches:false,addEventListener(){},addListener(){}});
   w.AudioContext=undefined;w.fetch=()=>Promise.reject(new Error('offline'));
   w.Element.prototype.setPointerCapture=()=>{};w.Element.prototype.scrollIntoView=()=>{};
   w.localStorage.setItem('cos_me',JSON.stringify({names:['alice'],cc:'',li:''}));
  }});
 const w=dom.window,ev=x=>w.eval(x);
 const until=async(x,ms=20000)=>{const t=Date.now();while(!ev(x)){if(Date.now()-t>ms)throw new Error('timeout: '+x);await wait(20)}};
 await until("typeof HOME==='object'&&typeof MG==='object'&&!!s");
 await wait(500);
 const $=q=>w.document.querySelector(q),click=q=>$(q).click(),text=()=>$('#mg').textContent;

 ev("HOME.pick('flat')");await wait(400);
 ok(!!$('#home [data-k="games"]'),'the Classical start screen offers My games');
 $('#home [data-k="games"]').click();
 ok(ev('MG.on')&&!ev('HOME.on'),'it opens My games');
 ok(/No games yet/.test(text()),'empty list says how to start');

 await ev(`GDB.add([Online.liRecord(${JSON.stringify(li)})])`);
 ev('AN.kick()');await until('AN.progress().left===0');
 ev('MG.render()');
 ok(w.document.querySelectorAll('#mg .mgrow').length===1&&/vs Zed \(1500\)/.test(text())&&/Won/.test(text()),'the game is listed',text().slice(0,300));
 click('#mgTabs [data-t="stats"]');
 ok(/Results/.test(text())&&/Accuracy by phase/.test(text())&&/By speed/.test(text()),'stats are shown',text().slice(0,300));
 click('#mgTabs [data-t="imp"]');
 ok(!!$('#mg_cc')&&!!$('#mg_li')&&!!$('#mgFile')&&!!$('#mg_names'),'the import tab has all three sources');
 click('#mg [data-a="cc"]');await wait(50);
 ok(/Type a chess\.com username/.test(text()),'a username is asked for',$('#mgM').textContent);

 click('#mgTabs [data-t="list"]');
 $('#mg .mgo').click();await until('RV.on&&!!RV.data',10000);
 ok(!ev('MG.on')&&ev('sans.length')===4&&ev('!!curDb'),'a tap opens the game in Game review with the stored analysis');
 ok(ev('flipped()'),'the board is turned to your side');
 ok(/By phase/.test($('#rvPh').textContent)&&/You/.test($('#rvPh').textContent),'with the phases');
 click('#rvX');
 ok(ev('MG.on')&&!ev('RV.on'),'closing the review comes back to My games');
 click('#mgX');ok(!ev('MG.on'),'and it closes');

 /* a game pasted in the Library is in My games too */
 ev(`importGame('[White "alice"]\\n[Black "bob"]\\n\\n1. e4 e5 2. Nf3 Nc6 1-0')`);await wait(100);
 ok(ev('GDB.all().length')===2,'a pasted game is added',ev('GDB.all().length'));

 /* players */
 ev('MG.show("list")');click('#mgTabs [data-t="players"]');
 const rows=()=>[...w.document.querySelectorAll('#mg [data-pl]')].map(x=>x.dataset.pl);
 ok(rows()[0]==='alice'&&rows().includes('Zed')&&rows().includes('bob'),'every player is listed, you first',rows());
 const q=$('#mgPQ');q.value='ze';q.dispatchEvent(new w.Event('input',{bubbles:true}));
 ok(rows().join()==='Zed','players can be searched',rows());
 click('#mg [data-pl="Zed"]');
 ok($('#mg .mgpn').textContent==='Zed'&&w.document.querySelectorAll('#mg .mgrow').length===1&&/vs alice/.test(text())&&/Lost/.test(text()),'a player has their own games, seen from their side',text().slice(0,400));
 /* newest first, with filters */
 await ev(`GDB.add(GDB.fromPGN('[White "Zed"]\\n[Black "carl"]\\n[Date "2024.03.05"]\\n\\n1. d4 d5 1-0').recs)`);await wait(100);
 const listed=()=>[...w.document.querySelectorAll('#mg .mgrow b')].map(x=>x.textContent).filter(t=>/^vs /.test(t)).map(t=>t.slice(3).split(' ')[0]);
 const pickF=(f,v)=>{const x=$('#mg select[data-f="'+f+'"]');x.value=v;x.dispatchEvent(new w.Event('change',{bubbles:true}))};
 ok(listed().join()==='alice,carl'&&w.document.querySelectorAll('#mg .mgmonth').length===2,'their games are newest first, under their months',listed());
 pickF('order','old');ok(listed().join()==='carl,alice','or oldest first',listed());
 pickF('order','new');pickF('days','y2024');ok(listed().join()==='carl','one year can be picked',listed());
 pickF('days','0');pickF('res','l');ok(listed().join()==='alice','and one result',listed());
 pickF('res','');
 await ev(`GDB.remove(GDB.all().filter(g=>g.b==='carl').map(g=>g.id))`);await wait(100);
 click('#mg [data-sub="stats"]');
 ok(/Results/.test(text())&&/Their openings|How games end/.test(text())&&!/Your openings/.test(text()),'and their own stats',text().slice(0,400));
 click('#mg [data-sub="games"]');
 $('#mg .mgo').click();await until('RV.on&&!!RV.data',10000);
 ok(!ev('flipped()'),'their game opens with the board on their side');
 click('#rvX');
 ok(ev('MG.on')&&$('#mg .mgpn').textContent==='Zed','closing the review comes back to the player');
 const join=$('#mgJoin');join.value='bob';join.dispatchEvent(new w.Event('change',{bubbles:true}));await wait(100);
 ok(w.document.querySelectorAll('#mg .mgrow').length===2&&/Also: bob/.test(text()),'another username can be joined to them',text().slice(0,300));
 click('#mg [data-split="bob"]');await wait(100);
 ok(w.document.querySelectorAll('#mg .mgrow').length===1,'and separated');
 ev('window.__back()');
 ok(ev('MG.on')&&!!$('#mgPQ'),'back goes to the player list');
 click('#mgTabs [data-t="imp"]');
 const box=$('#mg_cc'),mine=$('#mg_ccme');box.value='someoneelse';box.dispatchEvent(new w.Event('input',{bubbles:true}));
 ok(!mine.checked,'a username that is not yours is not marked as yours');
 box.value='Alice';box.dispatchEvent(new w.Event('input',{bubbles:true}));
 ok(mine.checked,'yours is');
 click('#mgX');

 ok(!errs.length,'no script errors',errs.slice(0,5));
 console.log(bad?bad+' of '+n+' failed':'all '+n+' passed');process.exit(bad?1:0);
})().catch(e=>{console.error(e);console.error(errs.slice(0,5));process.exit(1)});
