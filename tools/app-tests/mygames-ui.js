/* My games in a simulated page (jsdom): the start screen's card, the list, stats and import tabs, a game analysed from
   Lichess's own analysis (no engine needed), opening it in Game review and coming back; who is listed under Players,
   analysis on request with its Stop button, and a file picked through a stand-in for the Android bridge. Layout is not
   checked.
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
   /* what Importer.java does with a picked file: a piece of text, then the end once the page has taken it */
   const bridge={pickPgn:id=>setTimeout(()=>w.__imp('data',JSON.stringify({id,text:w.pickedFile})),5),
    netNext:id=>setTimeout(()=>w.__imp('end',JSON.stringify({id,status:200})),5),netStop:()=>{},
    netGet:undefined,battery:()=>'{"level":90,"charging":false}',systemDark:()=>false,appVersion:()=>'test',menuState:()=>{},paste:()=>''};
   w.NativeApp=new Proxy(bridge,{get:(t,k)=>k in t?t[k]:()=>{}});
  }});
 const w=dom.window,ev=x=>w.eval(x);
 const until=async(x,ms=20000)=>{const t=Date.now();while(!ev(x)){if(Date.now()-t>ms)throw new Error('timeout: '+x);await wait(20)}};
 await until("typeof NAV==='object'&&typeof MG==='object'&&!!s");
 ev('rvTagOne=async()=>null');/* this page has no engine to look for great moves with */
 await wait(500);
 const $=q=>w.document.querySelector(q),click=q=>$(q).click(),text=()=>$('#mg').textContent;

 ev("openMenu('lib')");await wait(100);
 ok(ev('NAV.on')&&!$('#mgOpen').hidden,'the Games tab offers My games');
 $('#mgOpen').click();
 ok(ev('MG.on')&&!ev('NAV.on'),'it opens My games');
 ok(/No games yet/.test(text()),'empty list says how to start');

 await ev(`GDB.add([Online.liRecord(${JSON.stringify(li)})])`);
 ev('AN.kick()');await until('AN.progress().left===0');
 ev('MG.render()');
 ok(w.document.querySelectorAll('#mg .mgrow').length===1&&/vs Zed \(1500\)/.test(text())&&/Won/.test(text()),'the game is listed',text().slice(0,300));
 const st=ev('GDB.all()[0].st.acc'),far=$('#mg .mgrow .mga b').textContent,near=$('#mg .mgrow .mgvs i');
 ok(far===Math.round(st[1])+'%'&&!!near&&near.textContent===Math.round(st[0])+'%','your accuracy is at the far right, your opponent\u2019s beside their name',[st,far,near&&near.textContent]);
 click('#mgTabs [data-t="stats"]');
 ok(/1 game against people, 1 analysed/.test(text())&&/Strengths and weaknesses need at least 15 analysed games/.test(text())&&/How you play/.test(text()),'My play opens first, and claims nothing from one game',text().slice(0,400));
 ok(!!$('#mg .ppm .ppb.me')&&!!$('#mg .ppm .ppb.them'),'with the player beside the opponents');
 click('#mg [data-look="figures"]');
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
 ok(rows().join()==='alice','only you are listed, not your opponents',rows());
 click('#mg [data-pl="alice"]');click('#mg [data-sub="opp"]');
 const opps=()=>[...w.document.querySelectorAll('#mg [data-opp]')].map(x=>x.dataset.opp).sort();
 ok(opps().join()==='Zed,bob','your opponents are listed under you',opps());
 click('#mg [data-opp="Zed"]');
 ok(/Not one of your players/.test(text()),'an opponent has a page of their own',text().slice(0,300));
 ok($('#mg .mgpn').textContent==='Zed'&&w.document.querySelectorAll('#mg .mgrow').length===1&&/vs alice/.test(text())&&/Lost/.test(text()),'a player has their own games, seen from their side',text().slice(0,400));
 /* newest first, with filters */
 await ev(`GDB.add(GDB.fromPGN('[White "Zed"]\\n[Black "carl"]\\n[Date "2024.03.05"]\\n\\n1. d4 d5 1-0').recs)`);await wait(100);
 const listed=()=>[...w.document.querySelectorAll('#mg .mgrow b')].map(x=>x.textContent).filter(t=>/^vs /.test(t)).map(t=>t.slice(3).split(' ')[0]);
 const pickF=(f,v)=>{click('#mg .mgpf[data-f="'+f+'"]');[...w.document.querySelectorAll('#hold button[data-n]')].find(b=>b.textContent.trim()===v).click()};
 /* two dates on the app's own calendar: back to the month, then the day */
 const day=d=>{for(let i=0;i<200&&!$('#hold .drg [data-d="'+d+'"]');i++)$('#hold .drn [data-go="'+($('#hold .drg [data-d]:not([data-d=""])').dataset.d>d?-1:1)+'"]').click();$('#hold .drg [data-d="'+d+'"]').click()};
 ok(listed().join()==='alice,carl'&&w.document.querySelectorAll('#mg .mgmonth').length===2,'their games are newest first, under their months',listed());
 pickF('order','Oldest first');ok(listed().join()==='carl,alice','or oldest first',listed());
 pickF('order','Newest first');
 click('#mg .mgpf[data-f="days"]');
 ok([...w.document.querySelectorAll('#hold button[data-n]')].map(b=>b.textContent.trim()).join('|')==='All time|1 week|1 month|3 months|1 year|Between two dates\u2026'&&!$('#mg select[data-f]'),'the periods are offered in the app\u2019s own sheet',$('#hold').textContent);
 ev('Hold.close()');
 pickF('days','Between two dates\u2026');day('2024-03-01');day('2024-03-31');$('#hold button[data-n]').click();
 ok(listed().join()==='carl'&&/1 Mar 2024.*31 Mar 2024/.test($('#mg .mgpf[data-f="days"]').textContent),'two dates can be picked on the calendar, and the button says them',[listed(),$('#mg .mgpf[data-f="days"]').textContent]);
 pickF('days','All time');pickF('res','Lost');ok(listed().join()==='alice','and one result',listed());
 pickF('res','All results');
 await ev(`GDB.remove(GDB.all().filter(g=>g.b==='carl').map(g=>g.id))`);await wait(100);
 click('#mg [data-sub="stats"]');
 ok(/Their play/.test(text()),'another player has the same page');
 click('#mg [data-look="figures"]');
 ok(/Results/.test(text())&&/Their openings|How games end/.test(text())&&!/Your openings/.test(text()),'and their own stats',text().slice(0,400));
 click('#mg [data-sub="games"]');
 $('#mg .mgo').click();await until('RV.on&&!!RV.data',10000);
 ok(!ev('flipped()'),'their game opens with the board on their side');
 click('#rvX');
 ok(ev('MG.on')&&$('#mg .mgpn').textContent==='Zed','closing the review comes back to the player');
 const type=(q,v)=>{const x=$(q);x.value=v;x.dispatchEvent(new w.Event('input',{bubbles:true}))};
 type('#mgJoin','bo');click('#mg [data-join="bob"]');await wait(100);
 ok(w.document.querySelectorAll('#mg .mgrow').length===2&&/Also: bob/.test(text()),'another username can be joined to them',text().slice(0,300));
 click('#mg [data-split="bob"]');await wait(100);
 ok(w.document.querySelectorAll('#mg .mgrow').length===1,'and separated');
 ev('window.__back()');
 ok(ev('MG.on')&&$('#mg .mgpn').textContent==='alice (you)','back goes to the player whose opponent this was',text().slice(0,200));
 ev('window.__back()');
 ok(ev('MG.on')&&!!$('#mgPQ'),'then to the player list');
 click('#mgTabs [data-t="imp"]');
 const box=$('#mg_cc'),mine=$('#mg_ccme');box.value='someoneelse';box.dispatchEvent(new w.Event('input',{bubbles:true}));
 ok(!mine.checked,'a username that is not yours is not marked as yours');
 box.value='Alice';box.dispatchEvent(new w.Event('input',{bubbles:true}));
 ok(mine.checked,'yours is');
 /* what was typed stays through an import: the tab is drawn again, and must not put your own name back */
 type('#mg_cc','someoneelse');
 ev('var realSite=Online.site;Online.site=(k,u)=>{window.askedFor=u;return Promise.resolve({added:0,dup:0,bad:0,skip:0})}');
 click('#mg [data-a="cc"]');await wait(50);
 ok(w.askedFor==='someoneelse'&&$('#mg_cc').value==='someoneelse'&&!$('#mg_ccme').checked,'the username typed is the one asked for, and it stays in its box',[w.askedFor,$('#mg_cc').value]);
 click('#mgTabs [data-t="list"]');click('#mgTabs [data-t="imp"]');
 ok($('#mg_cc').value==='someoneelse','also after a look at another tab',$('#mg_cc').value);
 ev('Online.site=realSite');
 /* a Lichess opponent already met is offered as their name is typed */
 type('#mg_li','ze');
 ok(!!$('#mg [data-sug="li"][data-u="Zed"]'),'a username met in your games is offered',$('#mg_lis').textContent);
 click('#mg [data-sug="li"]');
 ok($('#mg_li').value==='Zed'&&!$('#mg_lime').checked,'and a tap fills the box');
 /* anyone, opponents too, is found under Players by typing their name */
 click('#mgTabs [data-t="players"]');
 type('#mgPQ','ze');
 ok(rows().join()==='Zed'&&/Opponents/.test($('#mgPL').textContent)&&/against you|against alice/.test($('#mgPL').textContent),'an opponent is found by typing their name',$('#mgPL').textContent);
 click('#mg [data-pl="Zed"]');
 ok($('#mg .mgpn').textContent==='Zed'&&!!$('#mg [data-a="follow"]'),'and their page opens',$('#mg .mgpn').textContent);
 ev('window.__back()');type('#mgPQ','');
 click('#mg [data-pl="alice"]');click('#mg [data-sub="opp"]');
 type('#mgOQ','BO');
 ok(opps().join()==='bob','one opponent is found by name, however few there are',opps());
 ev('window.__back()');click('#mgTabs [data-t="list"]');
 click('#mgX');

 /* a file through the Android bridge: the name in every game is its owner, and only they are listed */
 ev('MG.show("imp")');
 const game=(a,b,m)=>'[Event "x"]\n[White "'+a+'"]\n[Black "'+b+'"]\n\n'+m+' *\n\n';
 w.pickedFile=game('dora','eve','1. d4 d5')+game('fred','dora','1. c4 e5')+game('dora','gus','1. e4 c5 2. Nf3 d6');
 click('#mg [data-a="file"]');await until("GDB.all().some(g=>g.w==='fred')&&!Online.busy");await wait(100);
 ok(/Analyse the games of dora/.test(text()),'after a file, the app asks whether to analyse its owner\u2019s games',text().slice(0,600));
 /* a file that does not say: the app asks whose it is */
 w.pickedFile=game('hal','ida','1. b3 e5');
 click('#mg [data-a="file"]');await until("GDB.all().some(g=>g.w==='hal')&&!Online.busy");await wait(100);
 ok(!!$('#mg .mgwho')&&w.document.querySelectorAll('#mg [data-own]').length===2,'an unclear file asks whose games it holds',text().slice(0,600));
 click('#mg [data-own="ida"]');click('#mg [data-a="own"]');await wait(50);
 ok($('#mg .mgpn').textContent==='ida'&&!$('#mg .mgwho'),'the ticked player is listed and opened',text().slice(0,200));
 click('#mgTabs [data-t="players"]');
 ok(rows().sort().join()==='alice,dora,ida','opponents from the files are not listed',rows());

 /* analysis: only when asked, chosen games or all, with Stop */
 ev("var slow=createSF;createSF=()=>({init:async()=>{},stop(){},search:async()=>{await new Promise(r=>setTimeout(r,40));return{best:'',cp:0,mate:null,pv:[]}}})");
 await wait(200);
 ok(ev("GDB.all().filter(g=>g.w==='dora'||g.b==='dora').every(g=>!g.st)")&&ev('AN.list().length')===0,'nothing was analysed by itself');
 click('#mg [data-pl="dora"]');
 click('#mg [data-a="an_pick"]');
 ok(w.document.querySelectorAll('#mg .mgtick').length===3&&$('#mg [data-a="pgo"]').disabled,'games can be chosen',text().slice(0,300));
 click('#mg .mgo');
 ok(/Analyse selected \(1\)/.test(text()),'one is ticked',text().slice(0,300));
 click('#mg [data-a="pgo"]');await until('AN.list().length===0');
 ok(ev("GDB.all().filter(g=>(g.w==='dora'||g.b==='dora')&&g.st).length")===1,'only the chosen game is analysed');
 click('#mg [data-a="an_all"]');
 ok(!!$('#mgJ .mgjob [data-a="jstop"]')&&/dora/.test($('#mgJ').textContent),'all the rest can be asked for, with a Stop button',$('#mgJ').textContent);
 click('#mgTabs [data-t="list"]');
 ok(!!$('#mgJ [data-a="jstop"]'),'the Stop button stays on the other tabs');
 click('#mgJ [data-a="jstop"]');await wait(300);
 ok(ev('AN.list().length')===0&&!$('#mgJ .mgjob')&&ev("GDB.all().filter(g=>(g.w==='dora'||g.b==='dora')&&g.st).length")===1,'Stop halts at once and keeps what was finished');
 ev('createSF=slow');
 click('#mgX');

 /* thousands of games: only a stretch of them is in the page, and any month is a choice away */
 await ev(`GDB.add((()=>{const R=[];for(let i=0;i<3000;i++){const m=String(1+(i%12)).padStart(2,'0'),y=2015+Math.floor(i/300),d=String(1+(i%28)).padStart(2,'0');
  R.push(...GDB.fromPGN('[White "alice"]\\n[Black "opp'+(i%60)+'x'+i+'"]\\n[Date "'+y+'.'+m+'.'+d+'"]\\n\\n1. e4 e5 1-0',{src:'pgn'}).recs)}return R})())`);
 await wait(300);
 ev('MG.show("list")');await wait(100);
 const drawn=()=>w.document.querySelectorAll('#mg .mgrow').length,first=()=>+$('#mg .mgrow').dataset.i,total=ev("GDB.all().length");
 const press=a=>click('#mg [data-a="'+a+'"]');
 ok(total>3000&&drawn()===60,'a long list is not all in the page',[total,drawn()]);
 const raw=[...w.document.querySelectorAll('#mg .mgrow')].filter(r=>r.querySelector('.mga b').textContent==='not analysed');
 ok(raw.length>0&&!raw.some(r=>r.querySelector('.mgvs i')),'a game not analysed shows no accuracy',raw.length);
 ok(!!$('#mgJump')&&$('#mgJump').querySelectorAll('optgroup').length>=10&&!$('#mgSc').hidden,'with a month to jump to and a handle to drag');
 const top1=$('#mg .mgrow');press('more');
 ok(drawn()===100&&$('#mg .mgrow')===top1,'going down adds games and leaves the drawn ones alone',drawn());
 for(let i=1;i<16;i++)press('more');
 ok(drawn()===600&&first()===100,'past a few hundred the top is let go',[drawn(),first()]);
 const heads=()=>{const H=[...w.document.querySelectorAll('#mg .mgmonth')].map(x=>x.textContent);return new Set(H).size===H.length&&$('#mgRows').firstElementChild.classList.contains('mgmonth')};
 ok(heads(),'each month has one heading');
 press('earlier');ok(first()===60&&drawn()===600&&heads(),'and going back up brings it back',[drawn(),first()]);
 press('bottom');ok(+[...w.document.querySelectorAll('#mg .mgrow')].pop().dataset.i===total-1,'the oldest game is one tap away');
 press('top');ok(first()===0&&drawn()===60,'and so is the newest');
 const j=$('#mgJump'),o=[...j.querySelectorAll('option')].find(x=>/2019/.test(x.textContent));
 j.value=o.value;j.dispatchEvent(new w.Event('change',{bubbles:true}));
 ok(!!$('#mg .mgrow[data-i="'+o.value+'"]')&&drawn()===60,'a month can be jumped to',[o.value,first(),drawn()]);
 press('earlier');ok(drawn()===100&&heads(),'and read upwards from there',drawn());
 /* the handle: jsdom has no layout, so a track of 500 is pretended */
 const sc=$('#mgSc');sc.getBoundingClientRect=()=>({top:0,height:500,bottom:500});
 const point=(t,y)=>sc.dispatchEvent(new w.MouseEvent(t,{bubbles:true,clientY:y}));
 point('pointerdown',250);
 ok(!$('#mgSc .mgbub').hidden&&/\d{4} \u00b7 \d+ \/ \d+/.test($('#mgSc .mgbub').textContent)&&first()>total/3,'dragging the handle says where you are and goes there',[$('#mgSc .mgbub').textContent,first()]);
 point('pointerup',250);
 click('#mgTabs [data-t="players"]');click('#mg [data-pl="alice"]');click('#mg [data-sub="opp"]');
 const listedOpp=()=>w.document.querySelectorAll('#mg [data-opp]').length;
 const groups=()=>w.document.querySelectorAll('#mgOL details');
 ok(listedOpp()===8&&groups().length>0,'thousands of opponents: the most played, the rest under their letter',[listedOpp(),groups().length]);
 const g=[...groups()].find(d=>d.dataset.k==='opp:O');g.open=true;await wait(60);
 ok(listedOpp()===108,'a letter opens a page of names',listedOpp());
 click('#mgOL [data-a="omore"]');ok(listedOpp()===208,'and more on request',listedOpp());
 const oq=$('#mgOQ');oq.value='x2999';oq.dispatchEvent(new w.Event('input',{bubbles:true}));
 ok(listedOpp()===1,'any opponent is found by name',listedOpp());
 oq.value='';oq.dispatchEvent(new w.Event('input',{bubbles:true}));
 click('#mg [data-opp="alice"], #mgOL [data-opp]');
 ev('window.__back()');await wait(60);
 ok($('#mg .mgpn').textContent==='alice (you)'&&listedOpp()===208,'back returns to the list as it was left',[$('#mg .mgpn').textContent,listedOpp()]);
 click('#mgX');

 /* removing games: chosen ones, then whole players, each asking once more before it deletes */
 const armed=async q=>{click(q);await wait(500);click(q);await wait(300)};
 const of=name=>ev('GDB.all().filter(g=>g.w==="'+name+'"||g.b==="'+name+'").length');
 ev('MG.show("list")');click('#mgTabs [data-t="list"]');await wait(100);
 const before=ev('GDB.all().length');
 click('#mg [data-a="sel"]');
 const all=()=>$('#mg [data-a="pall"]'),picked=()=>$('#mg .mgsel b').textContent;
 ok(/^Select all \(\d+\)$/.test(all().textContent)&&picked()==='0 selected','choosing starts with nothing ticked',[picked(),all().textContent]);
 click('#mg [data-a="pall"]');
 ok(all().textContent==='Deselect all'&&picked()===before+' selected','once all are ticked the button unticks them',[picked(),all().textContent]);
 click('#mg .mgo');
 ok(/^Select all/.test(all().textContent)&&picked()===(before-1)+' selected','with one unticked it offers all again',[picked(),all().textContent]);
 click('#mg [data-a="pall"]');click('#mg [data-a="pall"]');
 ok(picked()==='0 selected'&&$('#mg [data-a="pdel"]').disabled,'Deselect all clears the lot',picked());
 click('#mg .mgo');
 ok(/Delete selected \(1\)/.test(text()),'games can be chosen for deleting',text().slice(0,300));
 ok(/Analyse selected \(\d+\)/.test(text())&&!!$('#mg [data-a="pgo"]'),'the same selection can also be analysed',text().slice(0,300));
 click('#mg [data-a="pdel"]');
 ok(ev('GDB.all().length')===before&&/Delete 1 game\?/.test(text()),'the first tap only asks');
 await wait(500);click('#mg [data-a="pdel"]');await wait(300);
 ok(ev('GDB.all().length')===before-1,'the second deletes the chosen game',[before,ev('GDB.all().length')]);
 click('#mgTabs [data-t="players"]');click('#mg [data-a="prm"]');
 click('#mg [data-a="prmall"]');
 ok($('#mg [data-a="prmall"]').textContent==='Deselect all'&&w.document.querySelectorAll('#mg [data-pl][aria-pressed="true"]').length===rows().length,'every player can be ticked at once',$('#mg .mgsel').textContent);
 click('#mg [data-a="prmall"]');
 ok(!$('#mg [data-pl][aria-pressed="true"]')&&$('#mg [data-a="prmgo"]').disabled,'and unticked');
 const dora=of('dora'),ida=of('ida'),alice=of('alice');
 click('#mg [data-pl="dora"]');
 ok(new RegExp('Deletes '+dora+' game').test(text())&&$('#mg [data-pl="dora"]').getAttribute('aria-pressed')==='true','ticking a player says what goes',text().slice(0,300));
 await armed('#mg [data-a="prmgo"]');
 ok(of('dora')===0&&of('ida')===ida&&of('alice')===alice&&!rows().includes('dora')&&rows().includes('ida'),'their games go and they leave the list; the others stay',[of('dora'),of('ida'),of('alice'),rows()]);
 click('#mgX');

 ok(!errs.length,'no script errors',errs.slice(0,5));
 console.log(bad?bad+' of '+n+' failed':'all '+n+' passed');process.exit(bad?1:0);
})().catch(e=>{console.error(e);console.error(errs.slice(0,5));process.exit(1)});
