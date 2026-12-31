/* Game review's best-move arrows and Practise from here, in a simulated page (jsdom). The built-in engine runs for real
   (as the review's engine and as an opponent); Stockfish is stood in for. Layout is not checked.
   Run: node tools/app-tests/practice-ui.js   (needs jsdom: npm i jsdom, or NODE_PATH pointing at it) */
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
   w.localStorage.setItem('cos_rveng','bi');w.localStorage.setItem('cos_rvq','0');
  }});
 const w=dom.window,ev=x=>w.eval(x);
 const until=async(x,ms=60000)=>{const t=Date.now();while(!ev(x)){if(Date.now()-t>ms)throw new Error('timeout: '+x);await wait(20)}};
 await until("typeof NAV==='object'&&!!s&&typeof rvSetOpt==='function'");
 await wait(500);
 const $=q=>w.document.querySelector(q),press=(id,v)=>$('#'+id+' button[data-v="'+v+'"]').click(),
  on=id=>[...w.document.querySelectorAll('#'+id+' button.on')].map(b=>b.dataset.v).join(),ls=k=>w.localStorage.getItem(k);

 /* Stockfish stood in for: three lines, the first three legal moves of the position asked about */
 ev(`SF.init=async()=>{};var searched=[];SF.detail=async fen=>{searched.push(fen);const P=parseFEN(fen).s,L=legal(P).slice(0,3);
  return{lines:L.map(m=>({cp:0,mate:null,wdl:null,depth:10,sel:10,nodes:1,nps:1,hash:0,ms:1,pv:[sq(m.fx,m.fy)+sq(m.tx,m.ty)]})),rows:[],used:null,nnue:0,fin:0}}`);
 ev("NAV.hide()");await wait(100);
 ev(`importGame('[White "a"]\\n[Black "b"]\\n\\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 1-0')`);await wait(300);
 ev('openReview()');await until('RV.on&&!!RV.data');
 ok(!ev('rvArrOn()'),'no engine arrows on the summary');
 ev("rvStage('walk');viewTo(4)");await until('RV.advArr&&RV.advArr.length===3');
 ok(ev('searched[searched.length-1]===SF.toFen(RV.POS[4],4)'),'three arrows, for the position on the board');
 ev("rvTry(legal(rvPos())[5])");await until('RV.x&&RV.x.E[1]&&RV.advArr&&RV.advArr.length===3');
 ok(ev('searched[searched.length-1]===SF.toFen(RV.x.P[1],5)'),'and for a position of your own line');
 const item=re=>{$('#rvMore').click();const b=[...w.document.querySelectorAll('#hold button')].find(b=>re.test(b.textContent));if(b)b.click();return !!b},
  items=()=>{$('#rvMore').click();const l=[...w.document.querySelectorAll('#hold button span')].map(e=>e.textContent);ev('Hold.close()');return l};
 ok(!$('#rvPr button')&&!$('#rvThrT button'),'the extras are off the screen until asked for');
 ok(items().some(x=>x==='Practise from here')&&items().includes('Show threat')&&items().includes('Hide arrows'),'and are in the menu',items());
 item(/^Hide arrows/);
 ok(!ev('rvArrOn()')&&ls('cos_rvarr')==='0','the arrows can be turned off, and that is kept');
 item(/^Show arrows/);ok(ev('rvArrOn()')&&ls('cos_rvarr')==='1','and on again');
 ev('rvXBack()');await wait(50);

 /* practise from the position after 2...Nc6, White to move, against the built-in engine */
 const moves=ev('JSON.stringify(mlog)'),plies=ev('sans.length');
 ev('viewTo(4)');item(/^Practise from here/);
 const sel=[...w.document.querySelectorAll('#rvPr select')];
 ok(sel.length===2&&sel[0].options.length===15&&sel[1].value==='xall1200','a choice of opponent (twelve bots, Stockfish, Maia, built-in) and level',sel.map(s=>[s.options.length,s.value]));
 sel[0].value='b';sel[0].onchange();
 const sel2=[...w.document.querySelectorAll('#rvPr select')];sel2[1].value='b1';sel2[1].onchange();
 [...w.document.querySelectorAll('#rvPr button')].find(b=>b.textContent==='Start').click();
 ok(ev("RV.pr.opp==='b1'&&RV.pr.side==='w'&&!rvArrOn()"),'practice starts with your side to move and the arrows off');
 await wait(300);ok(ev('RV.x.M.length')===0,'the opponent waits for your move');
 ev("rvTry(legal(rvPos()).find(m=>sq(m.fx,m.fy)+sq(m.tx,m.ty)==='d2d3'))");
 await until('RV.x.M.length===2');
 ok(ev('RV.x.P[2].t')==='w','the opponent answers');
 await until("/Your move/.test(document.getElementById('rvC').textContent)");
 ok(/Practice against Built-in/.test($('#rvC').textContent),'the card says who you play and judges your move',$('#rvC').textContent.slice(0,120));
 ev('rvStep(-1)');ok(ev('RV.x.k')===0,'a step back takes your move and the reply back');
 ev('rvXBack()');await wait(50);
 ok(ev('!RV.x&&!RV.pr&&curView()===4')&&ev('JSON.stringify(mlog)')===moves&&ev('sans.length')===plies,'back to the review, the game untouched');
 /* when it is the other side to move, the opponent starts */
 ev("rvPrStart('b1','b')");await until('RV.x.M.length===1');
 ok(ev('FLP'),'your side is at the bottom');
 ev("rvTry(legal(rvPos())[0])");await until('RV.x.M.length===3');
 ev('closeReview()');ok(ev('!RV.pr&&!RV.x'),'closing the review ends the practice');

 /* a game with a blunder: Book, Learn from your mistakes, the threat */
 ev(`SF.search=async fen=>{const P=parseFEN(fen).s,m=legal(P)[0];return{best:sq(m.fx,m.fy)+sq(m.tx,m.ty),cp:0,mate:null,pv:[],lines:[]}}`);
 ev(`importGame('[White "c"]\\n[Black "d"]\\n\\n1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0')`);await wait(300);
 ev('openReview()');await until('RV.on&&!!RV.data&&RV.data.cls.length===7');
 ok(/* the quick built-in engine's grade varies with timing, and a move it dislikes is not called Book */
 ev("RV.data.tag[0]==='book'&&[1,2,3].every(j=>RV.data.tag[j]==='book'||RV.data.cls[j]>2)")&&/Book moves/.test($('#rvS').textContent),'opening moves are called Book',ev('JSON.stringify(RV.data.tag)'));
 ok(/centipawn/.test($('#rvS').textContent),'with the average centipawn loss');
 const lb=()=>[...w.document.querySelectorAll('#rvLearnB button')];
 ok(ev("rvMistakes('b').includes(5)")&&lb().length>=1,'the blunder is there to learn from',ev("JSON.stringify([RV.data.cls,rvMistakes('b')])"));
 const press2=t=>[...w.document.querySelectorAll('#rvPr button')].find(b=>b.textContent===t).click();
 ev("rvLearnStart('b')");await wait(100);
 ok(ev('curView()===RV.learn.list[0]&&!rvArrOn()&&FLP')&&/Find a better move/.test($('#rvC').textContent),'the position before the mistake, no arrows, your side at the bottom',$('#rvC').textContent);
 ev("rvTry(Explain.find(rvPos(),RV.MV[RV.learn.list[0]]))");await until("/played in the game|does not put it right/.test(document.getElementById('rvC').textContent)");
 ok(true,'the game’s own move is not accepted');
 press2('Try again');await wait(100);
 press2('Show the move');await wait(100);
 ok(/The best move was/.test($('#rvC').textContent)&&ev('!!RV.arrow'),'the answer can be asked for, with its arrow');
 ev("rvLearnGo(0)");await wait(100);
 ev("rvTry(Explain.find(rvPos(),RV.data.best[RV.learn.list[0]]))");await until("/is the best move/.test(document.getElementById('rvC').textContent)");
 ok(ev('RV.learn.found.size')===1,'the best move is accepted and counted');
 ev('rvLearnStop()');await wait(50);ok(ev("!RV.learn&&!RV.x&&RV.stage==='sum'"),'and the exercise can be left');
 ev("rvStage('walk');viewTo(3)");item(/^Show threat/);await until('!!RV.thrM');
 ok(ev("RV.thrM.P.t!==RV.POS[3].t")&&/^Threat: /.test($('#rvThrT').textContent),'the threat is the other side’s move',$('#rvThrT').textContent);
 ev('closeReview()');
 ok(!errs.length,'no errors on the page',errs);
 console.log(bad?bad+' of '+n+' failed':'all '+n+' passed');process.exit(bad?1:0);
})().catch(e=>{console.error(e,errs);process.exit(1)});
