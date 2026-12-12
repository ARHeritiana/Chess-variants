/* Voice commentary (Settings > Voice). Short spoken remarks in a Kokoro voice: in Game review about each move, and in games
   against the computer as the computer's own banter. Off by default; nothing is spoken unless it is turned on.
   No speech model runs on the phone: tools/voice/render.py speaks every line of voice-bank.js once per voice with Kokoro-82M,
   and the app plays those clips (voice/<voice>/<id>.ogg, Opus). A move ("the best move was knight takes f7") is spoken by
   joining clips: "knight takes" + "f7" (+ "check"). Loaded after app.js and review.js and shares their globals. */
const VC_RATES=[[.85,'Slower'],[1,'Normal'],[1.15,'Faster'],[1.3,'Fastest']],VC_VOLS=[[.45,'Low'],[.75,'Medium'],[1,'High']],
 VC_LVS=['Key moments','Normal','Chatty'],VC_WHERE=[['both','Review and games'],['rv','Game review only'],['bot','Games only']];
const VC={on:false,v:'af_heart',r:1,vol:1,lv:1,w:'both',
 bags:{},cur:null,tok:0,prio:0,tm:0,wa:false,buf:new Map(),el:new Map(),rvKey:null,
 g:{prevW:null,pend:null,ahead:false,behind:false,ended:false,ply:0,lastTalk:-9}};
try{const o=JSON.parse(localStorage.getItem('cos_voice')||'{}');
 if(typeof o.on==='boolean')VC.on=o.on;if(VBANK.voices[o.v])VC.v=o.v;if(VC_RATES.some(x=>x[0]===o.r))VC.r=o.r;
 if(VC_VOLS.some(x=>x[0]===o.vol))VC.vol=o.vol;if(o.lv>=0&&o.lv<=2)VC.lv=o.lv|0;if(VC_WHERE.some(x=>x[0]===o.w))VC.w=o.w}catch(e){}
function vcSave(){try{localStorage.setItem('cos_voice',JSON.stringify({on:VC.on,v:VC.v,r:VC.r,vol:VC.vol,lv:VC.lv,w:VC.w}))}catch(e){}}
const vcIn=k=>VC.on&&(VC.w==='both'||VC.w===k);

/* one variant of a remark: every variant is used once before any comes back, and never the same one twice in a row */
function vcPick(cat){
 const n=(VBANK.lines[cat]||[]).length;if(!n)return null;
 let b=VC.bags[cat];
 if(!b||!b.q.length){const q=[...Array(n).keys()];for(let i=n-1;i>0;i--){const j=Math.random()*(i+1)|0;[q[i],q[j]]=[q[j],q[i]]}
  if(b&&n>1&&q[0]===b.last)q.push(q.shift());b=VC.bags[cat]={q,last:b?b.last:-1}}
 const i=b.q.shift();b.last=i;return cat+'-'+i;
}
/* a move in SAN as clips: "Nxf7+" -> knight takes, f7, check; "e4" -> e4; "O-O" -> castles kingside; "e8=Q" -> e8, promoting to a queen */
function vcMoveIds(sn){
 if(!sn)return null;const ids=[];
 if(/^O-O-O/.test(sn))ids.push('fx-ooo');else if(/^O-O/.test(sn))ids.push('fx-oo');
 else{const r=/^([KQRBN])?([a-h])?([1-8])?(x)?([a-h][1-8])(?:=([QRBN]))?/.exec(sn);if(!r)return null;
  const p=r[1]||'P',x=!!r[4];if(p!=='P'||x)ids.push('mv-'+p+(x?'x':'t'));ids.push('sq-'+r[5]);if(r[6])ids.push('fx-e'+r[6].toLowerCase())}
 if(/#$/.test(sn))ids.push('fx-mate');else if(/\+$/.test(sn))ids.push('fx-check');
 return ids;
}

/* ───────── playback: an <audio> element per clip (pitch-preserving speed), or Web Audio if the element cannot play here ───────── */
const vcUrl=id=>'voice/'+VC.v+'/'+id+'.ogg';
function vcEl(id){
 const u=vcUrl(id);let a=VC.el.get(u);
 if(!a){a=new Audio();a.preload='auto';a.src=u;VC.el.set(u,a);if(VC.el.size>60){const k=VC.el.keys().next().value;VC.el.delete(k)}}
 return a;
}
async function vcBuf(id){
 const u=vcUrl(id);let p=VC.buf.get(u);
 if(!p){const c=typeof ac==='function'&&ac();if(!c)throw new Error('no audio');
  p=fetch(u).then(r=>{if(!r.ok)throw new Error(r.status);return r.arrayBuffer()}).then(b=>new Promise((ok,no)=>c.decodeAudioData(b,ok,no)));
  VC.buf.set(u,p);p.catch(()=>VC.buf.delete(u));if(VC.buf.size>60){const k=VC.buf.keys().next().value;VC.buf.delete(k)}}
 return p;
}
function vcBusy(){return !!VC.tm||!!(VC.cur&&VC.cur.playing)}
function vcStop(){
 VC.tok++;VC.prio=0;if(VC.tm){clearTimeout(VC.tm);VC.tm=0}
 const c=VC.cur;VC.cur=null;if(c){c.playing=false;try{if(c.el)c.el.pause();if(c.src)c.src.stop()}catch(e){}}
}
/* speak clips in order. A remark of lower priority than the one being spoken is dropped; anything else replaces it. */
function vcSay(ids,prio,delay){
 ids=(ids||[]).filter(Boolean);if(!VC.on||!ids.length)return false;
 prio=prio||1;if(vcBusy()&&prio<VC.prio)return false;
 vcStop();const tok=VC.tok;VC.prio=prio;
 if(!VC.wa)ids.forEach(vcEl);else ids.forEach(id=>vcBuf(id).catch(()=>{}));/* start loading while the move sound plays */
 VC.tm=setTimeout(()=>{VC.tm=0;vcPlay(ids,0,tok)},Math.max(0,delay||0));
 return true;
}
function vcPlay(ids,i,tok){
 if(tok!==VC.tok)return;
 if(i>=ids.length){VC.cur=null;VC.prio=0;return}
 const next=()=>vcPlay(ids,i+1,tok);
 if(VC.wa){
  vcBuf(ids[i]).then(b=>{
   if(tok!==VC.tok)return;const c=ac();const s=c.createBufferSource(),g=c.createGain();
   s.buffer=b;s.playbackRate.value=VC.r;g.gain.value=VC.vol;s.connect(g);g.connect(c.destination);
   VC.cur={src:s,playing:true};s.onended=()=>{if(VC.cur&&VC.cur.src===s)VC.cur.playing=false;next()};s.start();
  },next);
  return;
 }
 const a=vcEl(ids[i]);let done=false;
 const fin=ok=>{if(done)return;done=true;a.onended=a.onerror=null;if(VC.cur&&VC.cur.el===a)VC.cur.playing=false;
  if(!ok&&i===0&&tok===VC.tok&&!VC.wa){VC.wa=true;vcPlay(ids,0,tok);return}/* this WebView cannot play the element: use Web Audio from now on */
  next()};
 try{a.currentTime=0}catch(e){}
 a.volume=VC.vol;a.defaultPlaybackRate=a.playbackRate=VC.r;a.preservesPitch=a.webkitPreservesPitch=a.mozPreservesPitch=true;
 a.onended=()=>fin(true);a.onerror=()=>fin(false);
 VC.cur={el:a,playing:true};
 const p=a.play();if(p&&p.catch)p.catch(()=>fin(false));
}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible')vcStop()});

/* ───────── game review: one remark per move shown (review.js calls vcRv from rvView / rvXShow / rvShow) ─────────
   o: {key, kind:'move'|'sum'|'pos', c: grade 0 (best) .. 5 (blunder) or -1 while the engine is still thinking,
       alt: the engine's better move in SAN, mated: it lets the opponent force mate, missed: it missed a forced mate,
       first: first move of the walkthrough, tryStart: first move of the user's own line, end: 'mate'|'draw'|'end'|'' , nk: mistakes+blunders} */
function vcRv(o){
 if(!o||o.key===VC.rvKey)return;
 if(o.kind==='move'&&o.c<0){vcStop();return}/* evaluation still coming: say nothing yet, speak once it is there */
 const prevKey=VC.rvKey;VC.rvKey=o.key;vcStop();
 if(!vcIn('rv'))return;
 const lv=VC.lv,ids=[];
 if(o.kind==='sum'){if(lv>=1)ids.push(vcPick(o.nk===0?'rv_clean':o.nk<=3?'rv_few':'rv_wild'));return vcSay(ids,2,250)}
 if(o.kind==='move'){
  const c=o.c,cat=['rv_best','rv_excellent','rv_good','rv_inacc','rv_mistake','rv_blunder'][c];
  if(o.first&&lv>=1&&(!prevKey||/^sum/.test(prevKey)))ids.push(vcPick('rv_start'));
  if(o.tryStart&&lv>=1)ids.push(vcPick('rv_try'));
  const say=c>=4||o.mated||o.missed||(lv>=1&&(c===3||(c===0&&Math.random()<.6)))||lv>=2;
  if(say){
   ids.push(vcPick(cat));
   if(o.mated)ids.push(vcPick('rv_allowmate'));else if(o.missed)ids.push(vcPick('rv_missmate'));
   const mv=c>=3&&o.alt&&vcMoveIds(o.alt);
   if(mv&&(c>=4||lv>=1))ids.push(vcPick('rv_better'),...mv);
  }
 }
 if(o.end==='mate')ids.push(vcPick('rv_mate'));else if(o.end==='draw'&&lv>=1)ids.push(vcPick('rv_draw'));
 if(o.end&&lv>=1)ids.push(vcPick('rv_end'));
 vcSay(ids,3,(typeof VANIM!=='undefined'&&VANIM?Math.max(0,VANIM.t0+VANIM.md-now()):0)+180);
}
function vcRvClose(){VC.rvKey=null;vcStop()}

/* ───────── games against the computer: the computer's own banter ───────── */
const vcBotGame=()=>vsAI&&!net&&vcIn('bot');
function vcGameStart(){
 vcStop();VC.g={prevW:null,pend:null,ahead:false,behind:false,ended:false,ply:0,lastTalk:-9};
 if(vcBotGame()&&VC.lv>=1&&!over)vcSay([vcPick('b_start')],2,450);
}
/* called with the computer's search result just before it moves: how much did the user's last move change its view?
   r: {cp, mate} for the side to move (the computer). Stockfish at a reduced level plays weaker moves on purpose, so its
   score drops for reasons of its own: only the full-strength engines say "nice move". */
function vcBotEval(r,strong){
 if(!r||(r.cp==null&&r.mate==null)||typeof SF==='undefined')return;
 const w=SF.winPct(r),g=VC.g,p=g.prevW;g.prevW=w;g.pend=null;
 if(p!=null&&p>8&&p<92){const d=w-p;
  if(d>=20)g.pend={cat:'b_gift',prio:3};
  else if(d>=10)g.pend={cat:'b_slip',prio:2,lv:1};
  else if(d<=-15&&strong)g.pend={cat:'b_nice',prio:2,lv:1};
 }
 if(!g.pend&&sans.length>16){
  if(w>85&&!g.ahead){g.ahead=true;g.pend={cat:'b_ahead',prio:1,lv:1}}
  else if(w<15&&!g.behind){g.behind=true;g.pend={cat:'b_behind',prio:1,lv:1}}
 }
}
const VAL={p:1,n:3,b:3,r:5,q:9};
/* after every move of a game (doMove): q is what the move took, kind is move/cap/castle/promo */
function vcGameMove(bot,q,kind,ck){
 if(!vcBotGame())return;
 const g=VC.g,lv=VC.lv,ply=sans.length,dl=(typeof animDelay==='function'?animDelay():0)+320;
 if(over){vcGameEnd(mate?(s.t==='w'?'Black':'White')+' wins':'Draw');return}/* checkmate (the side to move is mated), or a draw */
 const quiet=ply-g.lastTalk<3,chance=p=>Math.random()<p*[.4,1,1.8][lv];
 let pick=null;
 if(bot){
  const pd=g.pend;g.pend=null;
  if(pd&&pd.prio>=3)pick=pd;
  else if(kind==='promo')pick={cat:'b_promo',prio:2,lv:1};
  else if(pd&&(lv>=(pd.lv||0))&&!quiet)pick=pd;
  else if(ck&&lv>=1&&chance(.35))pick={cat:'b_check',prio:1};
  else if(q&&VAL[q.toLowerCase()]>=3&&lv>=1&&chance(.4))pick={cat:'b_take',prio:1};
  else if(kind==='castle'&&lv>=2&&chance(.5))pick={cat:'b_castle',prio:1};
 }else{
  if(ck&&lv>=1&&chance(.3))pick={cat:'b_checked',prio:1};
  else if(q&&VAL[q.toLowerCase()]>=3&&lv>=1&&chance(.35))pick={cat:'b_lost',prio:1};
 }
 if(!pick||(pick.lv||0)>lv||(quiet&&pick.prio<3))return;
 if(vcSay([vcPick(pick.cat)],pick.prio,dl))g.lastTalk=ply;
}
/* the end of a game against the computer (checkmate, stalemate, draw, resignation, time) */
function vcGameEnd(t){
 const g=VC.g;if(g.ended||!vcBotGame())return;g.ended=true;
 t=String(t||'');const humanW=hw,res=/White wins/.test(t)?'w':/Black wins/.test(t)?'b':'d';
 const cat=/resigns/.test(t)&&res!==(humanW?'w':'b')?'b_resign':res==='d'?'b_draw':res===(humanW?'w':'b')?'b_lose':'b_win';
 vcSay([vcPick(cat)],4,(typeof animDelay==='function'?animDelay():0)+500);
}

/* ───────── Settings > Voice ───────── */
const vcB=id=>document.getElementById(id);
function vcUI(){
 if(!vcB('vc_on'))return;
 swr(vcB('vc_on'),'Voice commentary',VC.on?'On':'Off',VC.on);
 swr(vcB('vc_v'),'Voice',VBANK.voices[VC.v],false);
 swr(vcB('vc_r'),'Speaking speed',VC_RATES.find(x=>x[0]===VC.r)[1],false);
 swr(vcB('vc_vol'),'Voice volume',VC_VOLS.find(x=>x[0]===VC.vol)[1],false);
 swr(vcB('vc_lv'),'How much it talks',VC_LVS[VC.lv],false);
 swr(vcB('vc_w'),'Speaks in',VC_WHERE.find(x=>x[0]===VC.w)[1],false);
 for(const id of['vc_v','vc_r','vc_vol','vc_lv','vc_w'])vcB(id).hidden=!VC.on;
 vcB('vc_cap').textContent=VC.on?'Comments on your moves in Game review, and the computer chats during your games. Works offline.':'';
}
function vcCycle(list,cur){const i=list.findIndex(x=>(Array.isArray(x)?x[0]:x)===cur);const n=list[(i+1)%list.length];return Array.isArray(n)?n[0]:n}
function vcSample(){vcSay([vcPick('sample')],5,60)}
if(vcB('vc_on')){
 vcB('vc_on').onclick=()=>{VC.on=!VC.on;vcSave();vcUI();if(VC.on)vcSay(['sample-0'],5,60);else vcStop()};
 vcB('vc_v').onclick=()=>{VC.v=vcCycle(Object.keys(VBANK.voices),VC.v);VC.el.clear();VC.buf.clear();vcSave();vcUI();vcSample()};
 vcB('vc_r').onclick=()=>{VC.r=vcCycle(VC_RATES,VC.r);vcSave();vcUI();vcSample()};
 vcB('vc_vol').onclick=()=>{VC.vol=vcCycle(VC_VOLS,VC.vol);vcSave();vcUI();vcSample()};
 vcB('vc_lv').onclick=()=>{VC.lv=vcCycle([0,1,2],VC.lv);vcSave();vcUI()};
 vcB('vc_w').onclick=()=>{VC.w=vcCycle(VC_WHERE,VC.w);vcSave();vcUI()};
 vcUI();
}
