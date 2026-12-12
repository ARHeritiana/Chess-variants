/* Voice commentary (js/voice.js): the clips exist for every voice, remarks do not repeat, moves are spoken correctly,
   the review and the computer's banter say what they should, and nothing is spoken while voice is off.
   Run: node tools/app-tests/voice.js   (plain Node, no browser) */
const vm=require('vm'),fs=require('fs'),path=require('path');
const WWW=path.join(__dirname,'../../app/src/main/assets/www/'),W=WWW+'js/';
let fails=0;const ok=(c,m)=>{if(!c){console.error('FAIL: '+m);fails++}else console.log('ok  '+m)};
const store={},ls={getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
function stub(){const f=function(){};return new Proxy(f,{get:(t,k)=>k===Symbol.toPrimitive?()=>0:k==='length'?0:stub(),set:()=>true,apply:()=>stub(),construct:()=>stub(),has:()=>true})}
/* elements the voice settings use are plain objects, so their text and hidden state can be read back */
const els={};const el=id=>els[id]||(els[id]={id,hidden:false,innerHTML:'',textContent:'',onclick:null,classList:{toggle(){},add(){},remove(){},contains:()=>false},style:{},dataset:{},setAttribute(){},querySelector:()=>stub(),appendChild(){},addEventListener(){}});
const T=[];/* timers: run by hand */
const PLAYED=[];
function FakeAudio(){this.src='';this.paused=true;this.onended=null;this.onerror=null}
FakeAudio.prototype.play=function(){this.paused=false;PLAYED.push(this.src);const a=this;T.push(()=>{a.paused=true;if(a.onended)a.onended()});return Promise.resolve()};
FakeAudio.prototype.pause=function(){this.paused=true};
function ctxNew(){
 const D={getElementById:id=>/^vc_/.test(id)?el(id):stub(),querySelectorAll:()=>[],querySelector:()=>stub(),createElement:()=>stub(),addEventListener(){},documentElement:stub(),fonts:undefined,visibilityState:'visible',body:stub()};
 const doc=new Proxy(D,{get:(t,k)=>k in t?t[k]:stub()});
 const c=vm.createContext({Pieces:{url:()=>'',img:()=>null,use(){},svgOf(){}},document:doc,localStorage:ls,performance:{now:()=>Date.now()},navigator:{},setInterval:()=>0,
  setTimeout:(f)=>{T.push(f);return T.length},clearTimeout(){},requestAnimationFrame:()=>0,console,getComputedStyle:()=>({getPropertyValue:()=>''}),addEventListener(){},
  Date,Math,JSON,Promise,Map,Set,Array,Object,String,Number,Float32Array,Int16Array,Uint16Array,Int32Array,TextDecoder,RegExp,Audio:FakeAudio,fetch:()=>Promise.reject(new Error('x')),Worker:function(){throw new Error('no')}});
 c.window=c;c.globalThis=c;
 for(const f of['theme.js','maia.js','maia-proxy.js','sf.js','engine.js','engine-proxy.js','app.js','games.js','review.js','voice-bank.js','voice.js'])
  try{vm.runInContext(fs.readFileSync(W+f,'utf8'),c,{filename:f})}catch(e){console.log('load',f,e.message)}
 T.length=0;return c;
}
const c=ctxNew(),ev=x=>vm.runInContext(x,c);
const B=ev('VBANK');

/* 1. every clip the app can ask for exists for every voice, and nothing else is shipped */
{
 const want=[];for(const [k,l] of Object.entries(B.lines))l.forEach((_,i)=>want.push(k+'-'+i));
 for(const p of B.pieces)want.push('mv-'+p+'t','mv-'+p+'x');
 for(const f of'abcdefgh')for(const r of'12345678')want.push('sq-'+f+r);
 for(const k of B.fixed)want.push('fx-'+k);
 for(const v of Object.keys(B.voices)){
  const have=new Set(fs.readdirSync(WWW+'voice/'+v).filter(f=>f.endsWith('.ogg')).map(f=>f.slice(0,-4)));
  const miss=want.filter(x=>!have.has(x)),extra=[...have].filter(x=>!want.includes(x)),empty=want.filter(x=>have.has(x)&&fs.statSync(WWW+'voice/'+v+'/'+x+'.ogg').size<300);
  ok(!miss.length&&!extra.length&&!empty.length,v+': '+want.length+' clips'+(miss.length?' missing '+miss.slice(0,5):'')+(extra.length?' extra '+extra.slice(0,5):'')+(empty.length?' empty '+empty.slice(0,5):''));
 }
 /* the clips the code names directly */
 const src=fs.readFileSync(W+'voice.js','utf8')+fs.readFileSync(W+'review.js','utf8');
 const named=[...new Set([...src.matchAll(/vcPick\('([a-z_]+)'\)/g)].map(m=>m[1]).concat([...src.matchAll(/cat:'([a-z_]+)'/g)].map(m=>m[1])))];
 ok(named.every(k=>B.lines[k]&&B.lines[k].length),'every remark the code asks for has lines ('+named.length+' kinds)');
}
/* 2. variants: never the same one twice in a row, and all of them come round before any repeats */
{
 let bad=0;for(const k of Object.keys(B.lines)){const n=B.lines[k].length,seq=[];for(let i=0;i<n*40;i++)seq.push(ev(`vcPick('${k}')`));
  for(let i=1;i<seq.length;i++)if(n>1&&seq[i]===seq[i-1])bad++;
  for(let i=0;i+n<=seq.length;i+=n)if(new Set(seq.slice(i,i+n)).size!==n)bad++}
 ok(bad===0,'no remark repeats back to back, each set of variants is used up before reuse');
}
/* 3. moves as clips */
{
 const cases={'e4':'sq-e4','Nxf7+':'mv-Nx sq-f7 fx-check','exd5':'mv-Px sq-d5','O-O':'fx-oo','O-O-O#':'fx-ooo fx-mate','e8=Q':'sq-e8 fx-eq','fxg1=N+':'mv-Px sq-g1 fx-en fx-check','Rad1':'mv-Rt sq-d1','N1xe2':'mv-Nx sq-e2','Kb1':'mv-Kt sq-b1','Qh5#':'mv-Qt sq-h5 fx-mate'};
 let bad=[];for(const [s,w] of Object.entries(cases)){const g=(ev(`vcMoveIds(${JSON.stringify(s)})`)||[]).join(' ');if(g!==w)bad.push(s+' -> '+g)}
 ok(!bad.length,'moves spoken as clips '+bad.join(', '));
}
/* 4. off: nothing is spoken, no audio is even created */
{
 ok(ev('VC.on')===false,'voice is off by default');
 ev("vcSay(['rv_best-0'],5,0)");T.splice(0).forEach(f=>f());
 ok(PLAYED.length===0,'nothing plays while voice is off');
 ok(els.vc_v.hidden&&els.vc_r.hidden&&els.vc_w.hidden&&!els.vc_on.hidden,'settings: only the switch shows while off');
}
/* 5. on: settings switch, saved, the clips play one after another at the chosen voice */
{
 els.vc_on.onclick();
 ok(ev('VC.on')&&!els.vc_v.hidden,'switching on shows the options');
 T.splice(0).forEach(f=>f());for(let k=0;k<6&&T.length;k++)T.splice(0).forEach(f=>f());
 ok(PLAYED[0]==='voice/af_heart/sample-0.ogg','turning it on says hello: '+PLAYED[0]);
 els.vc_v.onclick();els.vc_r.onclick();els.vc_vol.onclick();els.vc_lv.onclick();
 const st=JSON.parse(store.cos_voice);ok(st.on&&st.v==='am_michael'&&st.r===1.15&&st.vol===.45&&st.lv===2,'settings saved '+store.cos_voice);
 ev('vcStop()');PLAYED.length=0;T.length=0;
 ev("vcSay(['rv_blunder-0','rv_better-1','mv-Nx','sq-f7'],3,0)");
 for(let k=0;k<10&&T.length;k++)T.splice(0).forEach(f=>f());
 ok(PLAYED.join()==='voice/am_michael/rv_blunder-0.ogg,voice/am_michael/rv_better-1.ogg,voice/am_michael/mv-Nx.ogg,voice/am_michael/sq-f7.ogg','a remark plays its clips in order');
 /* a lower-priority remark does not cut in; a higher one does */
 PLAYED.length=0;T.length=0;ev("vcSay(['b_gift-0'],3,0)");T.splice(0).forEach(f=>f());/* playing now (its end is queued) */
 ok(ev("vcSay(['b_take-0'],1,0)")===false,'banter does not interrupt a more important remark');
 ok(ev("vcSay(['b_win-0'],4,0)")===true,'the end of the game does');
 for(let k=0;k<10&&T.length;k++)T.splice(0).forEach(f=>f());
 ok(PLAYED.join()==='voice/am_michael/b_gift-0.ogg,voice/am_michael/b_win-0.ogg','interrupted remark stops, new one plays');
 ev("VC.v='af_heart';VC.r=1;VC.vol=1");
}
/* 6. review remarks (vcSay is replaced to record what would be said) */
ev('var SAID=[];vcSay=function(ids,p,d){SAID.push(ids.map(x=>x.replace(/-\\d+$/,"")).join(" "));return true}');
const said=()=>{const s=ev('SAID.splice(0)');return s.join(' | ')};
{
 ev('VC.lv=0');
 ev("vcRv({key:'a1',kind:'move',c:2,alt:'Nf3'})");ok(said()==='','key moments only: a good move gets no comment');
 ev("vcRv({key:'a2',kind:'move',c:5,alt:'Nxf7+'})");ok(said()==='rv_blunder rv_better mv-Nx sq-f7 fx-check','a blunder names the better move: '+'Nxf7+');
 ev("vcRv({key:'a2',kind:'move',c:5,alt:'Nxf7+'})");ok(said()==='','the same position is not commented twice');
 ev('VC.lv=1');
 ev("vcRv({key:'a3',kind:'move',c:-1})");ev("vcRv({key:'a3',kind:'move',c:3,alt:'e4',tryStart:true})");
 ok(said()==='rv_try rv_inacc rv_better sq-e4','own line: waits for the evaluation, then speaks once');
 ev("vcRv({key:'a4',kind:'move',c:4,alt:'Qd2',mated:true,end:'mate'})");ok(said()==='rv_mistake rv_allowmate rv_better mv-Qt sq-d2 rv_mate rv_end','allowing mate, then the end of the game');
 ev("vcRv({key:'sum1',kind:'sum',nk:0})");ok(said()==='rv_clean','summary of a clean game');
 ev("vcRv({key:'a5',kind:'move',c:1,first:true})");ok(/^rv_start/.test(said()),'walkthrough starts with an opening line');
 ev("VC.w='bot'");ev("vcRv({key:'a6',kind:'move',c:5,alt:'e4'})");ok(said()==='','"Games only": nothing in review');
 ev("VC.w='both';VC.lv=2");ev("vcRv({key:'a7',kind:'move',c:2})");ok(said()==='rv_good','chatty: every move');
}
/* 7. a game against the computer: its banter follows the score swings and the result */
{
 ev("VC.lv=1;mode='flat';vsAI=true;side='w';blv=1;mlv=0;slv=0;newGame()");said();
 ok(said()===''&&ev('VC.g.prevW')===null,'new game resets the banter');
 ev("newGame()");const st=said();ok(st==='b_start'||st==='','a new game may start with a greeting ('+st+')');
 const play=u=>ev(`(()=>{const f='abcdefgh'.indexOf('${u}'[0]),fy=8-'${u}'[1],t='abcdefgh'.indexOf('${u}'[2]),ty=8-'${u}'[3];doMove(moves.find(m=>m.fx===f&&m.fy===fy&&m.tx===t&&m.ty===ty))})()`);
 play('e2e4');ev('vcBotEval({cp:-20},true)');play('e7e5');play('d1h5');ev('VC.g.lastTalk=-9;vcBotEval({cp:30},true)');play('b8c6');
 play('f1c4');ev('VC.g.lastTalk=-9;vcBotEval({cp:-25},true)');play('g8f6');/* the computer blunders: no remark about itself */
 const s1=said();ok(!/b_gift|b_slip/.test(s1),'no "gift" when the user played normally ('+s1+')');
 play('h5f7');ok(ev('over')&&/b_lose/.test(said()),'checkmate by the user: the computer congratulates');
 ev("newGame()");said();play('e2e4');ev('vcBotEval({cp:-30},true)');play('e7e5');play('d1h5');ev('VC.g.lastTalk=-9;vcBotEval({cp:600},true)');play('g8f6');
 ok(/b_gift/.test(said()),'a big swing after the user’s move: the computer thanks them');
 ev(`end('White resigns — Black wins')`);ok(said()==='b_resign','the user resigns: thanks for the game');
 ev("vsAI=false;newGame()");said();play('e2e4');play('e7e5');ok(said()==='','two-player games: no banter');
 ev("VC.on=false;vsAI=true;newGame()");play('e2e4');ev(`end('White resigns — Black wins')`);ok(said()==='','voice off: no banter');
}
console.log(fails?fails+' failed':'all voice tests passed');process.exitCode=fails?1:0;
