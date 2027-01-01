/* Settings > Game review in a simulated page (jsdom): the default engine, and each choice of method. The built-in engine
   runs for real; Stockfish and Maia are stood in for. Layout is not checked.
   Run: node tools/app-tests/review-settings.js   (needs jsdom: npm i jsdom, or NODE_PATH pointing at it) */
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
   w.Image=class{set src(v){setTimeout(()=>this.onload&&this.onload(),0)}};
   w.matchMedia=()=>({matches:false,addEventListener(){},addListener(){}});
   w.AudioContext=undefined;w.fetch=()=>Promise.reject(new Error('offline'));
   w.Element.prototype.setPointerCapture=()=>{};w.Element.prototype.scrollIntoView=()=>{};
   w.localStorage.setItem('cos_rveng','mj');/* what an earlier version stored as the last engine picked */
  }});
 const w=dom.window,ev=x=>w.eval(x);
 const until=async(x,ms=60000)=>{const t=Date.now();while(!ev(x)){if(Date.now()-t>ms)throw new Error('timeout: '+x);await wait(20)}};
 await until("typeof NAV==='object'&&!!s&&typeof rvSetOpt==='function'");
 await wait(500);
 const $=q=>w.document.querySelector(q),press=(id,v)=>$('#'+id+' button[data-v="'+v+'"]').click(),
  on=id=>[...w.document.querySelectorAll('#'+id+' button.on')].map(b=>b.dataset.v).join(),ls=k=>w.localStorage.getItem(k);

 ok(on('rvs_def')==='mj','the engine picked before this version is the default now');
 ok(['win','lab','wsrc','bd'].map(k=>on('rvs_'+k)).join()==='li,std,sf,on'&&$('#rvs_ac').textContent==='Lichess','every method starts as it was, the theme breakdown on');
 press('rvs_def','bi');
 ok(on('rvs_def')==='bi'&&ls('cos_rveng')==='bi','the default engine is kept');
 press('rvs_q','0');ok(ls('cos_rvq')==='0','and the time per move');

 /* a short Classical game, reviewed by the default engine */
 ev("NAV.hide()");await wait(100);
 ev(`importGame('[White "a"]\\n[Black "b"]\\n\\n1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0')`);await wait(300);
 ev('openReview()');await until('RV.on&&!!RV.data');
 ok(ev('rvEngine()')==='bi'&&ev('RV.key')==='biq0','the review starts with the default engine, on Classical too',ev('RV.key'));
 ok([...w.document.querySelectorAll('#rvEng button')].map(b=>b.textContent).join()==='Stockfish,Maia,Built-in','all three engines can be picked');

 /* another engine inside the review: for this game only */
 ev(`SF.init=async()=>{};var asked=[];SF.search=async(fen,o)=>{asked.push(o);return{best:'a2a3',cp:100,mate:null,pv:[],wdl:o.wdl?[200,700,100]:undefined}}`);
 [...w.document.querySelectorAll('#rvEng button')][0].click();await until("RV.key==='sfq0'&&!!RV.data");
 ok(ev('RV.def')==='bi'&&ls('cos_rveng')==='bi','picking in a review leaves the default');
 ok(ev('asked[0].wdl')===true,'Stockfish is asked for its odds');
 ev('closeReview();openReview()');await until('RV.on&&!!RV.data');
 ok(ev('rvEngine()')==='sf','the same game opens again with the engine picked for it');

 /* win chance */
 const ev0=()=>ev('RV.data.ev[0]');
 const lichess=ev('SF.winPct({cp:100})');
 ok(Math.abs(ev0()-lichess)<1e-9,'Lichess curve by default',ev0());
 press('rvs_win','wdl');await until('!!RV.data');
 ok(Math.abs(ev0()-55)<1e-9,'Stockfish\'s own odds: 20% win + half of 70% draws',ev0());
 press('rvs_win','pawn');await until('!!RV.data');
 ok(Math.abs(ev0()-100/(1+Math.pow(10,-.25)))<1e-9,'pawn formula at +1.0',ev0());
 ok(ev('RV.data.ev[RV.data.ev.length-1]')===100,'a finished game stays 100 / 0');
 ok(ev('rvUsable({ex:[{cp:5,mate:null}]},"sf")'),'an analysis without odds serves the other methods');
 press('rvs_win','wdl');await until('!!RV.data');
 ok(!ev('rvUsable({ex:[{cp:5,mate:null}]},"sf")'),'but not Stockfish\'s odds: it is analysed again');
 press('rvs_win','li');await until('!!RV.data');

 /* move labels: the same move by the three rules */
 const grade=(rule,a,b)=>ev(`(()=>{const P=parseFEN(START).s,m=legal(P)[0],e=cp=>({ev:SF.winPct({cp}),best:null,ex:{cp,mate:null}});return rvGrade(P,e(${a}),e(${b}),m,'${rule}').c})()`);
 ok(grade('std',0,-180)===4&&grade('li',0,-180)===5,'16% given away: a mistake by the standard rule, a blunder by Lichess\'s',[grade('std',0,-180),grade('li',0,-180)]);
 ok(grade('std',600,450)===2+1&&grade('cp',600,450)===4,'150 centipawns in a won position counts as a mistake by centipawns',[grade('std',600,450),grade('cp',600,450)]);
 ok(grade('cp',0,-300)===5&&grade('cp',0,-40)===2&&grade('cp',0,0)===0,'the centipawn steps');
 ok(ev(`(()=>{const P=parseFEN(START).s;return rvGrade(P,{ev:50,ex:{}},{ev:25,ex:{}},legal(P)[0],'cp').c})()`)===5,'without centipawns (Maia) the standard rule holds');
 press('rvs_lab','cp');await until('!!RV.data');ok(ls('cos_rvlab')==='cp','the label rule is kept');
 press('rvs_lab','std');

 /* accuracy */
 ok(ev('rvLichessScore([50,50,50,50,50],[0,0,0,0])([0,2])')===100,'a game without loss is 100%');
 const two=ev('(()=>{const f=rvLichessScore([50,50,20,20,20],[0,30,0,0]);return f([1,3])})()'),mean=(ev('Phases.accuracy(30)')+100)/2;
 ok(two<mean-10,'Lichess\'s accuracy weighs a bad move more than the average does',[two,mean]);
 const method=(id,name)=>{$('#'+id).click();const b=[...w.document.querySelectorAll('#hold button')].find(b=>b.textContent.trim()===name);b.click()};
 method('rvs_ac','Average');await until('!!RV.data&&!RV.data.score');const avg=ev('RV.data.acc.join()');
 method('rvs_ac','Lichess');await until('!!RV.data&&!!RV.data.score');
 ok(ev('RV.data.acc.every(v=>v>0&&v<=100)')&&ev('RV.data.acc.join()')!==avg,'the summary changes with the accuracy method',[avg,ev('RV.data.acc.join()')]);

 /* the figures say only their method; the formula is behind the info button of the advanced settings */
 ev('rvStage("sum");viewTo(0)');
 const info=id=>{$('#'+id).click();const t=[...w.document.querySelectorAll('#hold .hx p')].map(p=>p.textContent).join(' ');ev('Hold.close()');return t};
 ok(/Method: Lichess/.test($('#rva_ac').textContent)&&!$('#rvAccF')&&!/103\.17/.test($('#rvSumBox').textContent),'the review names the method and leaves the formula out',$('#rvSumBox').textContent.slice(0,200));
 const ac=info('inf_ac');
 ok(/weighted mean \+ harmonic mean/.test(ac)&&/103\.1668100711649/.test(ac)&&/Win chance:/.test(ac),'the info button states the formula and the win chance behind it',ac);
 ok(!/103\./.test($('#rvc_ac').textContent),'and the selector itself only says what the method is',$('#rvc_ac').textContent);
 ok(/Tactics and the rest/.test(info('inf_bd'))&&/network uses here/.test(info('inf_eng'))&&/a win counts 1/.test(info('inf_mg')),'the other figures have their info buttons too');
 method('rva_ac','Average');await until('!!RV.data');
 ok(ls('cos_rvacc')==='avg'&&$('#rvs_ac').textContent==='Average'&&/^Accuracy = the average/.test(info('inf_ac'))&&ev('RV.data.acc.join()')===avg,'picking a formula under the figures changes them and the setting',[ev('RV.data.acc.join()'),avg]);

 /* the other methods */
 $('#rva_ac').click();
 ok([...w.document.querySelectorAll('#hold button')].map(b=>b.textContent.trim()).join('|')==='Lichess|Average|Centipawn loss|First choice|Top three'&&$('#hold .sel').textContent.trim()==='Average','five methods in the menu, the one in use marked');
 ev('Hold.close()');
 const fig=()=>[...w.document.querySelectorAll('#rvAcc .ac')].map(e=>e.textContent);
 method('rva_ac','Centipawn loss');await until("!!RV.data&&RV.ac==='cpl'");
 ok(ev('RV.data.acc.every(v=>v==null||v>=0)')&&fig().every(x=>/centipawn loss/.test(x))&&!!$('#rvAcc .ac.raw'),'centipawns lost, with no percent sign',fig());
 method('rva_ac','First choice');await until("!!RV.data&&RV.ac==='best'");
 const share=()=>ev("[0,1].map(sd=>{const L=RV.data.cls.map((c,j)=>j).filter(j=>(RV.POS[j].t==='w'?0:1)===sd&&RV.data.tag[j]!=='forced');return 100*L.filter(j=>sameMv(RV.data.best[j],RV.MV[j])).length/L.length}).join()");
 ok(ev('RV.data.acc.join()')===share()&&fig().every(x=>/first choice/.test(x)),'the share of moves that were the engine\u2019s first choice',[ev('RV.data.acc.join()'),share()]);
 /* top three: Stockfish (stood in: every move of the game is among its lines) looks a second time */
 ev(`var search1=SF.search;SF.search=async(f,o)=>{const r=await search1(f,o);if(o.multipv===3){const P=parseFEN(f).s;r.lines=legal(P).map(m=>({u:sq(m.fx,m.fy)+sq(m.tx,m.ty)}));r.lines.slice=function(){return this.concat()}}return r}`);
 method('rva_ac','Top three');await until("!!RV.data&&RV.ac==='top3'&&!!RV.data.t3");
 ok(ev('asked.some(o=>o.multipv===3)')&&ev('RV.data.acc.every(v=>v===100)'),'the share among the three best, from a second look',ev('RV.data.acc.join()'));
 ok(ev('(()=>{const t=RV.data.t3;delete RV.data.t3;const v=rvScore(RV.data)([0,1,2]);RV.data.t3=t;return v})()')===null,'and no figure where nothing named three moves');
 ev('SF.search=search1');
 method('rva_ac','Lichess');await until("!!RV.data&&!!RV.data.score&&RV.ac==='li'");

 /* advanced analysis: where win/draw/loss comes from */
 ev(`var fills=0;SF.detail=async()=>({lines:[{cp:100,mate:null,wdl:[300,600,100],depth:10,pv:['a2a3']}],rows:[{b:7,mat:.2,pos:.8,tot:1}],used:7,nnue:1,fin:1});
     Maia.load=async e=>e;Maia.analyse=async()=>({wdl:[.5,.1,.4]});RV.adv=true;
     var search0=SF.search;SF.search=async(f,o)=>{fills++;return search0(f,o)}`);
 /* an analysis without the odds: they are filled in behind the walk-through, then kept */
 await until('!!RV.data');ev('RV.data.ex.forEach(x=>delete x.sw);rvFill()');await until('RV.data.ex.every(x=>x.term||x.sw)');
 ok(ev('fills')===ev('RV.data.ex.filter(x=>!x.term).length'),'each position is worked out once',ev('fills'));
 ev('rvFill()');await wait(50);ok(ev('fills')===ev('RV.data.ex.filter(x=>!x.term).length'),'and not again');
 ev('rvStage("walk");viewTo(1)');await until('!!RV.advD&&!RV.advD.old');
 ok(ev('RV.advD.wdl.join()===RV.data.ex[1].sw.join()'),'the bar shows the review\'s own odds, not the later search\'s',ev('RV.advD.wdl'));
 ok(ev('(()=>{SF.detail=()=>new Promise(()=>{});RV.advC={};viewTo(3);return !RV.advD.old&&RV.advD.wdl.join()===RV.data.ex[3].sw.join()})()'),'a newly opened position has its bar at once, before any search');
 ev(`SF.detail=async()=>({lines:[{cp:100,mate:null,wdl:[300,600,100],depth:10,pv:['a2a3']}],rows:[{b:7,mat:.2,pos:.8,tot:1}],used:7,nnue:1,fin:1})`);ev('viewTo(1)');
 ok(!$('#rvs_mb')&&ev('Object.keys(RV.advD).join()')==='wdl','there are no side bars, nor a setting for them');
 press('rvs_wsrc','mj');await until("!!RV.advD&&!!RV.advD.wdl&&RV.advD.wdl.join()==='400,100,500'");
 ok(/Maia 1500/.test($('#rvAdv').textContent),'Maia\'s odds are shown and named');

 /* the theme breakdown: off until chosen, then under the move (the engine itself is tried in breakdown.js) */
 ok(!$('#rvBd').hidden&&on('rvs_bd')==='on','the theme breakdown is on by default');
 press('rvs_bd','off');await until('!!RV.data');ok($('#rvBd').hidden,'and can be turned off');
 ev(`var fens=[];const BD={rows:[['Mobility',.27,.12],['King safety',-.31,-.11]],sides:{Mobility:[[.34,.34],[.07,.22]],'King safety':[[.13,-.29],[.45,-.18]]},total:[-.04,.51]};Breakdown.eval=async f=>{fens.push(f);return BD};Breakdown.get=()=>null`);
 press('rvs_bd','on');await until("!!document.querySelector('#rvBd .duel')");
 for(let i=0;i<80&&!ev('fens.length');i++)await sleep(25);
 ok(ls('cos_rvbd')==='on'&&!$('#rvBd').hidden&&ev('fens.length')>0,'the graphs of the position are shown');
 ok($('#rvBd .duel .dl')&&/Room to move/.test($('#rvBd .duel').textContent)&&/Room to move\+0\.\d\d/.test($('#rvBd table').textContent)&&$('#rvBd .dv b'),'a verdict, White and Black in columns, and the figures',$('#rvBd').textContent);
 ok($('#rvBd .stack')&&/Tactics and the rest/.test($('#rvBd .stk').textContent),'and the bars over the game with what the themes leave out');
 ev('rvStage("sum");viewTo(0)');ok($('#rvBd').hidden,'not on the summary');
 ok($('#compbox').hidden,'the engines-and-data list is for the Android app');

 /* the Cylinder board keeps the built-in engine whatever the default */
 ev("closeReview();RV.adv=false");press('rvs_def','sf');
 ok(ev("(()=>{const m=mode;mode='cyl';const e=rvEngine();mode=m;return e})()")==='bi','variants are reviewed by the built-in engine');

 ok(!errs.length,'no errors on the page',errs);
 console.log(bad?bad+' of '+n+' failed':'all '+n+' passed');process.exit(bad?1:0);
})().catch(e=>{console.error(e,errs);process.exit(1)});
