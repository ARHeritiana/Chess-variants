/* Voice commentary (js/voice.js): the clips exist for every voice, remarks do not repeat, moves are spoken correctly,
   the review and the computer's chat say what they should, the settings work, and nothing is spoken while voice is off.
   Run: node tools/app-tests/voice.js   (plain Node, no browser) */
const vm=require('vm'),fs=require('fs'),path=require('path');
const WWW=path.join(__dirname,'../../app/src/main/assets/www/'),W=WWW+'js/';
let fails=0;const ok=(c,m)=>{if(!c){console.error('FAIL: '+m);fails++}else console.log('ok  '+m)};
const store={},ls={getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
function stub(){const f=function(){};return new Proxy(f,{get:(t,k)=>k===Symbol.toPrimitive?()=>0:k==='length'?0:stub(),set:()=>true,apply:()=>stub(),construct:()=>stub(),has:()=>true})}
/* the voice settings' elements are plain objects, so their state can be read back and their buttons pressed */
const els={};
const el=id=>els[id]||(els[id]={id,hidden:false,innerHTML:'',textContent:'',onclick:null,L:[],kids:[],classList:{toggle(){},add(){},remove(){},contains:()=>false},
 style:{},dataset:{},setAttribute(){},querySelector:()=>stub(),appendChild(b){this.kids.push(b)},addEventListener(t,f){this.L.push(f)}});
const press=(id,v)=>els[id].L.forEach(f=>f({target:{closest:()=>({disabled:false,dataset:{v}})}}));
const T=[];/* timers, run by hand */
const PLAYED=[];
function FakeAudio(){this.src='';this.paused=true;this.onended=null;this.onerror=null}
FakeAudio.prototype.play=function(){this.paused=false;PLAYED.push(this.src);const a=this;T.push(()=>{a.paused=true;if(a.onended)a.onended()});return Promise.resolve()};
FakeAudio.prototype.pause=function(){this.paused=true};
const DL={};
const TTS=[];
const LIVE=[];
const ASKED=[];
function ctxNew(native){
 const D={getElementById:id=>/^v[ol]/.test(id)?el(id):stub(),querySelectorAll:()=>[],querySelector:()=>stub(),createElement:()=>new Proxy({dataset:{},setAttribute(){}},{get:(t,k)=>k in t?t[k]:stub(),set:(t,k,v)=>{t[k]=v;return true}}),
  addEventListener(t,f){(DL[t]=DL[t]||[]).push(f)},documentElement:stub(),fonts:undefined,visibilityState:'visible',body:stub()};
 const doc=new Proxy(D,{get:(t,k)=>k in t?t[k]:stub()});
 const c=vm.createContext({Pieces:{url:()=>'',img:()=>null,use(){},svgOf(){}},document:doc,localStorage:ls,performance:{now:()=>Date.now()},navigator:{},setInterval:()=>0,
  setTimeout:(f)=>{T.push(f);return T.length},clearTimeout(){},requestAnimationFrame:()=>0,console,getComputedStyle:()=>({getPropertyValue:()=>''}),addEventListener(){},
  Date,Math,JSON,Promise,Map,Set,Array,Object,String,Number,Float32Array,Int16Array,Uint16Array,Int32Array,TextDecoder,RegExp,Audio:FakeAudio,fetch:()=>Promise.reject(new Error('x')),Worker:function(){throw new Error('no')}});
 c.window=c;c.globalThis=c;
 if(native)c.NativeApp=new Proxy({ttsSpeakAt:(t,r,v)=>TTS.push([t,r,v]),ttsStop(){},
  ...(native==='live'?{liveState:()=>LIVE.push(['state']),liveDownload:()=>LIVE.push(['download']),liveCancel(){},liveDelete:()=>LIVE.push(['delete']),
   liveSpeak:(id,t,v,r,vo)=>LIVE.push(['speak',id,t,v,r,vo]),livePrepare:(t,v,r)=>LIVE.push(['prepare',t,v,r]),liveStop:()=>LIVE.push(['stop'])}:{})},{get:(t,k)=>k in t?t[k]:undefined});
 for(const f of['i18n.js','fr-voice.js','theme.js','maia.js','maia-proxy.js','sf.js','engine.js','engine-proxy.js','app.js','games.js','review.js','voice-bank.js','voice.js','coach.js'])
  try{vm.runInContext(fs.readFileSync(W+f,'utf8'),c,{filename:f})}catch(e){console.log('load',f,e.message)}
 /* the question before a heavy download (heavy.js, tested in heavy.js): here it is answered yes at once */
 c.Heavy={ask:(t,x)=>{ASKED.push(t+' '+x);return{then:f=>f(true)}}};
 T.length=0;return c;
}
const c=ctxNew(false),ev=x=>vm.runInContext(x,c);
const B=ev('VBANK');
/* run the timers; what was played, as clip names without the voice and without the variant number */
function flush(){for(let k=0;k<60&&T.length;k++)T.splice(0).forEach(f=>f());return PLAYED.splice(0).map(u=>u.replace(/^voice\/[^/]+\//,'').replace(/\.ogg$/,'').replace(/^((?:rv|b|sample)[a-z_]*)-\d+$/,'$1')).join(' ')}

/* 1. every clip the app can ask for exists for every voice, and nothing else is shipped */
{
 const want=[];for(const [k,l] of Object.entries(B.lines))l.forEach((_,i)=>want.push(k+'-'+i));
 for(const p of B.pieces)want.push('mv-'+p+'t','mv-'+p+'x');
 for(const f of'abcdefgh')for(const r of'12345678')want.push('sq-'+f+r);
 for(const k of B.fixed)want.push('fx-'+k);
 ok(Object.keys(B.voices).length===5,'five voices');
 for(const v of Object.keys(B.voices)){
  const have=new Set(fs.readdirSync(WWW+'voice/'+v).filter(f=>f.endsWith('.ogg')).map(f=>f.slice(0,-4)));
  const miss=want.filter(x=>!have.has(x)),extra=[...have].filter(x=>!want.includes(x)),empty=want.filter(x=>have.has(x)&&fs.statSync(WWW+'voice/'+v+'/'+x+'.ogg').size<300);
  ok(!miss.length&&!extra.length&&!empty.length,v+': '+want.length+' clips'+(miss.length?' missing '+miss.slice(0,5):'')+(extra.length?' extra '+extra.slice(0,5):'')+(empty.length?' empty '+empty.slice(0,5):''));
 }
 const src=fs.readFileSync(W+'voice.js','utf8');
 const named=[...new Set([...src.matchAll(/line\('([a-z_]+)'\)/g),...src.matchAll(/cat:'([a-z_]+)'/g),...src.matchAll(/'(rv_[a-z]+|b_[a-z]+)'/g)].map(m=>m[1]))];
 ok(named.every(k=>B.lines[k]&&B.lines[k].length),'every remark the code asks for has lines ('+named.length+' kinds)');
}
/* 2. wordings: never the same one twice in a row, and all of them come round before any repeats */
{
 let bad=0;for(const k of Object.keys(B.lines)){const n=B.lines[k].length,seq=[];for(let i=0;i<n*40;i++)seq.push(ev(`Voice._line('${k}').ids[0]`));
  for(let i=1;i<seq.length;i++)if(n>1&&seq[i]===seq[i-1])bad++;
  for(let i=0;i+n<=seq.length;i+=n)if(new Set(seq.slice(i,i+n)).size!==n)bad++}
 ok(bad===0,'no remark repeats back to back, each set of wordings is used up before reuse');
 const L=ev("Voice._line('rv_blunder')");ok(B.lines.rv_blunder.includes(L.t),'a remark carries its text for the phone voice');
}
/* 3. moves */
{
 const cases={'e4':'sq-e4','Nxf7+':'mv-Nx sq-f7 fx-check','exd5':'mv-Px sq-d5','O-O':'fx-oo','O-O-O#':'fx-ooo fx-mate','e8=Q':'sq-e8 fx-eq','fxg1=N+':'mv-Px sq-g1 fx-en fx-check','Rad1':'mv-Rt sq-d1','N1xe2':'mv-Nx sq-e2','Kb1':'mv-Kt sq-b1','Qh5#':'mv-Qt sq-h5 fx-mate','Nf3!?':'mv-Nt sq-f3'};
 let bad=[];for(const [s,w] of Object.entries(cases)){const g=(ev(`Voice._move(${JSON.stringify(s)})`)||{ids:[]}).ids.join(' ');if(g!==w)bad.push(s+' -> '+g)}
 ok(!bad.length,'moves spoken as clips '+bad.join(', '));
 ok(ev(`Voice._move('Nxf7+').t`)==='Knight takes f7, check.','and as words for the phone voice');
}
/* 4. off by default: nothing is spoken */
{
 ok(ev('Voice.V.mode')==='off','voice is off by default');
 ok(els.vok.hidden&&els.voa.hidden&&els.voo.hidden,'settings: only the voice choice shows while off');
 ev("Voice.sample()");ev("Voice.review({key:'z',kind:'move',c:5,sn:'e4',alt:'d4'})");
 ok(flush()==='','nothing plays while voice is off');
}
/* 5. on: the settings show, are saved, the sample plays in the chosen voice, speed and volume */
{
 press('vo','kokoro');
 ok(ev('Voice.V.mode')==='kokoro'&&store.cos_voice==='kokoro'&&!els.vok.hidden&&!els.voa.hidden&&!els.voo.hidden,'choosing Kokoro shows its options and is saved');
 ok(flush()==='sample','choosing it plays a sample');
 ok(els.vov.kids.length===5&&els.volv.kids.length===3&&els.vor.kids.length===4&&els.vovo.kids.length===3,'speaker, chattiness, speed and volume choices');
 press('vov','bm_george');T.splice(0).forEach(f=>f());
 ok(/^voice\/bm_george\/sample-/.test(PLAYED[0]||''),'a new speaker is heard at once: '+PLAYED[0]);flush();
 press('vor','1.3');press('vovo','0.45');press('volv','2');
 ok(store.cos_vname==='bm_george'&&store.cos_vrate==='1.3'&&store.cos_vvol==='0.45'&&store.cos_vlv==='2','settings saved');
 /* a remark's clips play in order at the chosen speed and volume */
 ev("Voice.stop()");flush();
 let a=null;const real=FakeAudio.prototype.play;FakeAudio.prototype.play=function(){a=a||this;return real.call(this)};
 ev("Voice.review({key:'p1',kind:'move',c:5,sn:'Bb5',alt:'Nxf7+'})");
 const got=flush();FakeAudio.prototype.play=real;
 ok(got==='mv-Bt sq-b5 rv_blunder rv_better mv-Nx sq-f7 fx-check','chatty review of a blunder: the move, the verdict, the better move ('+got+')');
 ok(a&&a.playbackRate===1.3&&a.volume===.45&&a.preservesPitch===true,'played faster without a higher pitch, at the chosen volume');
 press('vov','af_heart');press('vor','1');press('vovo','1');press('volv','1');flush();
}
/* 6. review */
{
 ev("Voice.setLevel('0')");
 ev("Voice.review({key:'a1',kind:'move',c:2,sn:'e4',alt:'d4'})");ok(flush()==='','key moments only: a good move gets no comment');
 ev("Voice.review({key:'a2',kind:'move',c:5,sn:'Qh5',alt:'Nxf7+'})");ok(flush()==='rv_blunder rv_better mv-Nx sq-f7 fx-check','key moments: a blunder names the better move');
 ev("Voice.review({key:'a2',kind:'move',c:5,sn:'Qh5',alt:'Nxf7+'})");ok(flush()==='','the same position is not commented twice');
 ev("Voice.setLevel('1')");
 ev("Voice.review({key:'a3',kind:'move',c:-1})");ok(flush()==='','still evaluating: silent');
 ev("Voice.review({key:'a3',kind:'move',c:3,sn:'a3',alt:'e4',tryStart:true})");
 ok(flush()==='rv_try rv_inacc rv_better sq-e4','own line: speaks once the verdict is there');
 ev("Voice.review({key:'a4',kind:'move',c:4,sn:'Kf1',alt:'Qd2',mated:true,end:'mate'})");
 ok(flush()==='mv-Kt sq-f1 rv_mistake rv_allowmate rv_better mv-Qt sq-d2 rv_mate rv_end','a mistake that allows mate, then the end of the game');
 ev("Voice.review({key:'sum1',kind:'sum',nk:0})");ok(flush()==='rv_clean','summary of a clean game');
 ev("Voice.review({key:'sum2',kind:'sum',nk:9})");ok(flush()==='rv_wild','summary of a wild game');
 ev("Voice.review({key:'a5',kind:'move',c:4,sn:'g4',alt:'e4',first:true})");ok(/^rv_start mv-Pt|^rv_start sq-g4/.test(flush()),'the walkthrough starts with an opening line');
 ev("Voice.setRev(false)");ev("Voice.review({key:'a6',kind:'move',c:5,sn:'g4',alt:'e4'})");ok(flush()==='','review switched off: nothing');
 ev("Voice.setRev(true);Voice.setLevel('2')");ev("Voice.review({key:'a7',kind:'move',c:2,sn:'Nc3'})");ok(flush()==='mv-Nt sq-c3 rv_good','chatty: every move');
 ev("Voice.setLevel('1')");
}
/* 7. a game against the computer: its moves, its chat and the result */
{
 const play=u=>ev(`(()=>{const f='abcdefgh'.indexOf('${u}'[0]),fy=8-'${u}'[1],t='abcdefgh'.indexOf('${u}'[2]),ty=8-'${u}'[3];doMove(moves.find(m=>m.fx===f&&m.fy===fy&&m.tx===t&&m.ty===ty))})()`);
 ev("mode='flat';vsAI=true;side='w';blv=1;mlv=0;slv=0;newGame()");
 ok(flush()==='','no greeting when the app opens');
 (DL.pointerdown||[]).forEach(f=>f({}));
 ev("newGame()");ok(flush()==='b_start','a new game the user starts: a greeting');
 ev('hw=true');
 play('e2e4');ev('Voice.botEval({cp:-20},true)');play('e7e5');
 ok(/^sq-e5/.test(flush()),'the computer says its move');
 play('d1h5');ev('Voice.botEval({cp:30},true)');play('b8c6');play('f1c4');ev('Voice.botEval({cp:-25},true)');play('g8f6');
 const s1=flush();ok(!/b_gift|b_slip/.test(s1),'no "gift" when the user played normally ('+s1+')');
 play('h5f7');ok(ev('over')&&flush()==='b_lose','checkmate by the user: the computer congratulates');
 ev("newGame()");flush();play('e2e4');ev('Voice.botEval({cp:-30},true)');play('e7e5');flush();play('d1h5');ev('Voice.botEval({cp:600},true)');play('g8f6');
 ok(flush()==='mv-Nt sq-f6 b_gift','a big swing after the user’s move: the computer says its move and thanks them');
 ev(`end('White resigns — Black wins')`);ok(flush()==='b_resign','the user resigns: thanks for the game');
 ev(`end('White resigns — Black wins')`);ok(flush()==='','the result is said once');
 /* the computer's move waits for a remark still being said, instead of cutting it off */
 ev("newGame()");flush();ev("Voice.sample()");T.splice(0).forEach(f=>f());/* the sample is playing now */
 play('e2e4');play('e7e5');const q=flush();ok(/^sample sq-e5/.test(q),'the computer\'s move is said after the remark being spoken ('+q+')');
 ev("vsAI=false;newGame()");flush();play('e2e4');play('e7e5');ok(flush()==='','two-player games: silent');
 ev("vsAI=true;Voice.setGame(false);newGame()");flush();play('e2e4');play('e7e5');ok(flush()==='','games switched off: silent');
 ev("Voice.setGame(true);Voice.setMode('off');newGame()");play('e2e4');play('e7e5');ev(`end('White resigns — Black wins')`);ok(flush()==='','voice off: silent');
}
/* 7b. coach hints (js/coach.js) are read with the computer's next move: recorded in Kokoro, word for word by the phone voice */
{
 const cases={
  'The computer threatens mate in one on e5.':'co_threat-0 sq-e5',
  'Your knight on f3 is attacked and not defended enough.':'co_hang_n-0 sq-f3 co_hang2-0',
  'That move lets the computer mate in one. Undo takes it back.':'co_amate-0 co_undo-0',
  'That move lets the computer mate in one.':'co_amate-0',
  'You had a mate in one there.':'co_mmate-0',
  'That move leaves your queen on d4 open to capture. Undo takes it back.':'co_hung_q-0 sq-d4 co_hung2-0 co_undo-0',
  'You could have won the rook on a8.':'co_miss_r-0 sq-a8'};
 let bad=[];for(const [t,w] of Object.entries(cases)){const h=ev(`Voice._hint(${JSON.stringify(t)})`),g=h.ids.join(' ');if(g!==w||h.t!==t)bad.push(t+' -> '+g)}
 ok(!bad.length,'every kind of coach hint has its recording, and keeps its words for the phone voice'+(bad.length?' '+bad:''));
 const play=u=>ev(`(()=>{const f='abcdefgh'.indexOf('${u}'[0]),fy=8-'${u}'[1],t='abcdefgh'.indexOf('${u}'[2]),ty=8-'${u}'[3];doMove(moves.find(m=>m.fx===f&&m.fy===fy&&m.tx===t&&m.ty===ty))})()`);
 ev("Voice.setMode('kokoro');Voice.setLevel('0');mode='flat';vsAI=true;side='w';hw=true;newGame()");flush();
 play('e2e4');ev("CO.said.push('Your knight on f3 is attacked and not defended enough.')");play('e7e5');
 ok(flush()==='sq-e5 co_hang_n-0 sq-f3 co_hang2-0','a hint is said after the computer\'s move, even at the quietest setting');
 play('g1f3');play('b8c6');ok(flush()==='mv-Nt sq-c6','and only once');
 ev("Voice.setLevel('1');Voice.setMode('off')");
}
/* 8. the phone voice reads the same remarks as text, at the chosen speed and volume */
{
 for(const k of Object.keys(store))delete store[k];
 const c2=ctxNew(true),e2=x=>vm.runInContext(x,c2);
 press('vo','phone');for(let k=0;k<20&&T.length;k++)T.splice(0).forEach(f=>f());
 ok(e2('Voice.V.mode')==='phone'&&TTS.length===1&&B.lines.sample.includes(TTS[0][0]),'phone voice: the sample is read ('+(TTS[0]||[''])[0]+')');
 press('vor','0.85');press('vovo','0.75');TTS.length=0;
 e2("Voice.review({key:'t1',kind:'move',c:5,sn:'Qh5',alt:'Nxf7+'})");for(let k=0;k<20&&T.length;k++)T.splice(0).forEach(f=>f());
 const t=(TTS[0]||[''])[0];
 ok(TTS.length===1&&/Knight takes f7, check\.$/.test(t)&&TTS[0][1]===.85&&TTS[0][2]===.75,'a review remark as one sentence, at the chosen speed and volume: '+t);
 TTS.length=0;e2("Voice.review({key:'t2',kind:'move',c:5,sn:'Ne5',alt:'Kd2',why:[{side:'allow',kind:'hang',say:'This hangs the knight on e5: Pawn takes e5.',clips:null}]})");for(let k=0;k<20&&T.length;k++)T.splice(0).forEach(f=>f());
 ok(/This hangs the knight on e5: Pawn takes e5\./.test((TTS[0]||[''])[0]),'phone voice: the reason a move was bad is read');
 TTS.length=0;e2("Voice.review({key:'t3',kind:'move',c:5,sn:'Ne5',alt:'Kd2',say:'Blunder! That just hangs the knight on e5. King to d2 was the move.',why:[]})");for(let k=0;k<20&&T.length;k++)T.splice(0).forEach(f=>f());
 ok(/Blunder! That just hangs the knight on e5\. King to d2 was the move\./.test((TTS[0]||[''])[0]),'phone voice: the whole comment is read as on the card');
 e2("window.__voice('phone','{\"ok\":false}')");ok(/no speech engine/.test(els.vomsg.textContent)&&!e2("Voice.active('review')"),'a phone without a speech engine says so');
}
/* 9. the live Kokoro voice (a test): download, on/off, it reads the whole comment, and the recordings take over when it is late or fails */
{
 for(const k of Object.keys(store))delete store[k];
 const c3=ctxNew('live'),e3=x=>vm.runInContext(x,c3),run=()=>{for(let k=0;k<30&&T.length;k++)T.splice(0).forEach(f=>f())};
 press('vo','kokoro');run();PLAYED.length=0;
 ok(LIVE.some(x=>x[0]==='state')&&/Checking/.test(els.vlb.innerHTML),'the pack is asked about when Kokoro is chosen');
 e3("window.__voice('live','{\"st\":\"none\"}')");
 ok(/Download/.test(els.vlb.innerHTML)&&/80 MB/.test(els.vlmsg.textContent),'not downloaded: it offers the download and says its size');
 els.vlb.onclick();ok(ASKED.some(x=>/80 MB/.test(x))&&LIVE.some(x=>x[0]==='download')&&/Starting|%/.test(els.vlb.innerHTML),'tapping it asks with the size, and a yes starts the download');
 e3("window.__voice('live','{\"st\":\"downloading\",\"done\":41943040,\"total\":83886080}')");ok(/50%/.test(els.vlb.innerHTML)&&!els.vlx.hidden,'the download shows its progress and can be cancelled');
 e3("window.__voice('live','{\"st\":\"ready\",\"size\":145000000}')");
 ok(/Off/.test(els.vlb.innerHTML)&&!e3('Voice.liveOn()'),'downloaded: off until switched on');
 LIVE.length=0;els.vlb.onclick();run();
 const sp=LIVE.find(x=>x[0]==='speak');
 ok(e3('Voice.liveOn()')&&sp&&B.lines.sample.includes(sp[2])&&sp[3]==='af_heart','switched on: the sample is said by the live voice ('+(sp||[])[2]+')');
 /* the review: the whole comment, made ahead during the delay */
 e3("Voice.setLevel('2')");LIVE.length=0;PLAYED.length=0;
 e3("Voice.review({key:'l1',kind:'move',c:5,sn:'Qh5',alt:'Nxf7+',say:'Blunder! That just hangs the queen on h5. Knight takes f7, check, was the move.',why:[]})");
 T.splice(0,1)[0]();/* the delay before speaking */
 const s1=LIVE.find(x=>x[0]==='speak'),p1=LIVE.find(x=>x[0]==='prepare');
 ok(s1&&s1[2]==='Queen to h5. Blunder! That just hangs the queen on h5. Knight takes f7, check, was the move.'&&p1&&p1[1]===s1[2],'review: the live voice reads the move and the whole comment, made while the piece moves');
 e3("window.__voice('liveStart',JSON.stringify({id:"+s1[1]+"}))");run();
 ok(!PLAYED.length&&e3('Voice._busy()'),'once it has started, the recordings stay quiet');
 e3("window.__voice('liveEnd',JSON.stringify({id:"+s1[1]+",ok:true,started:true}))");ok(!e3('Voice._busy()'),'and it is done when the live voice ends');
 /* late: the recordings say it instead */
 LIVE.length=0;PLAYED.length=0;
 e3("Voice.review({key:'l2',kind:'move',c:5,sn:'Qh5',alt:'Nxf7+',say:'Blunder! That just hangs the queen on h5.',why:[]})");run();
 const fl=flush();ok(LIVE.some(x=>x[0]==='speak')&&LIVE.some(x=>x[0]==='stop')&&/rv_blunder/.test(fl)&&/mv-Nx sq-f7/.test(fl),'too slow to start: the recordings say it ('+fl+')');
 /* failed before it started: the recordings too */
 LIVE.length=0;e3("Voice.review({key:'l3',kind:'move',c:4,sn:'Nf3',alt:'e4',say:'A mistake.',why:[]})");T.splice(0,1)[0]();
 const s3=LIVE.find(x=>x[0]==='speak');e3("window.__voice('liveEnd',JSON.stringify({id:"+s3[1]+",ok:false,started:false}))");
 ok(/rv_mistake/.test(flush()),'the live voice could not say it: the recordings say it');
 /* the pack goes away while it speaks */
 LIVE.length=0;e3("Voice.review({key:'l4',kind:'move',c:5,sn:'Qh5',alt:'Nxf7+',say:'Blunder!',why:[]})");T.splice(0,1)[0]();
 e3("window.__voice('live','{\"st\":\"failed\",\"why\":\"The live voice stopped twice on this phone.\"}')");
 ok(/rv_blunder/.test(flush())&&!e3('Voice.liveOn()')&&/stopped twice/.test(els.vlmsg.textContent),'the live voice fails: the recordings take over and the setting says why');
 /* ahead of time */
 e3("window.__voice('live','{\"st\":\"ready\",\"size\":145000000}')");LIVE.length=0;
 e3("Voice.ahead([{sn:'Nf3',say:'Good move.',c:2},{sn:'e4',say:'That was the best move.',c:0}])");
 ok(LIVE.filter(x=>x[0]==='prepare').map(x=>x[1]).join('|')==='Knight to f3.|Good move.|e4.|That was the best move.','the next comments are made ahead of time');
 /* games: the computer's move is said live too */
 LIVE.length=0;e3("mode='flat';vsAI=true;side='w';hw=true;newGame()");run();LIVE.length=0;
 e3("(()=>{const m=moves.find(m=>m.fx===4&&m.fy===6&&m.tx===4&&m.ty===4);doMove(m)})()");e3("(()=>{const m=moves.find(m=>m.fx===4&&m.fy===1&&m.tx===4&&m.ty===3);doMove(m)})()");
 run();
 const g=LIVE.find(x=>x[0]==='speak');ok(g&&/^e5\./.test(g[2]),'against the computer: its move is said live ('+(g||[])[2]+')');
 /* remove: two taps */
 run();LIVE.length=0;els.vlx.onclick();ok(!LIVE.some(x=>x[0]==='delete')&&/Tap again/.test(els.vlx.innerHTML),'removing the pack asks for a second tap');
 els.vlx.onclick();ok(LIVE.some(x=>x[0]==='delete'),'the second tap removes it');
}
/* 10. in French, Kokoro plays the French clips whichever English speaker was picked, the coach's hints included */
{
 for(const k of Object.keys(store))delete store[k];
 store.cos_lang='fr';store.cos_vname='bm_george';
 for(const k in els)delete els[k];/* only this page's buttons */
 const c4=ctxNew(false),e4=x=>vm.runInContext(x,c4),run=()=>{for(let k=0;k<60&&T.length;k++)T.splice(0).forEach(f=>f());return PLAYED.splice(0)};
 T.length=0;PLAYED.length=0;/* nothing left over from the pages above */
 press('vo','kokoro');const s=run();
 ok(e4('I18N.fr')&&/^voice\/ff_siwis\/sample-/.test(s[0]||''),'French: the sample is a French clip ('+s[0]+')');
 e4("Voice.setLevel('2')");e4("Voice.review({key:'f1',kind:'move',c:5,sn:'Bb5',alt:'Nxf7+'})");const r=run();
 ok(r.length>3&&r.every(u=>u.startsWith('voice/ff_siwis/')&&fs.existsSync(WWW+u)),'French review: every clip exists in the French voice ('+r.length+')');
 const h=e4("Voice._hint({en:'Your knight on f3 is attacked and not defended enough.',text:'Votre cavalier en f3 est attaqué et mal défendu.'})");
 ok(h.ids.join(' ')==='co_hang_n-0 sq-f3 co_hang2-0'&&h.ids.every(i=>fs.existsSync(WWW+'voice/ff_siwis/'+i+'.ogg')),'French coach hint: its recording');
 ok(els.vov.kids.map(b=>b.textContent).join()==='Siwis,Jessica,Pierre','French speakers, by their own names: '+els.vov.kids.map(b=>b.textContent));
 press('vov','upmc_pierre');const q=run();
 ok(/^voice\/upmc_pierre\/sample-/.test(q[0]||'')&&store.cos_vname_fr==='upmc_pierre'&&store.cos_vname==='bm_george','a French speaker is heard and kept, the English choice untouched ('+q[0]+')');
}
console.log(fails?fails+' failed':'all voice tests passed');process.exitCode=fails?1:0;
