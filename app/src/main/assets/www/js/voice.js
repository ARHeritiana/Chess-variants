/* Spoken commentary (Settings > Voice). Off by default: nothing is spoken until a voice is chosen.
   - Kokoro: short remarks recorded once with Kokoro-82M (tools/voice/render.py) and shipped as clips in voice/<voice>/
     (Opus, about 0.7 MB per voice). In French, the speakers and remarks of fr-voice.js: Siwis (Kokoro), Jessica and
     Pierre (Piper's UPMC voice, CC BY-SA 4.0). No model runs on the phone, so a remark starts at once and works offline.
     A move is spoken by joining clips: "knight takes" + "f7" + "check".
     Live voice (a test, Settings > Voice > Kokoro): Kokoro itself runs on the phone (LiveVoice.java, after a one-time
     download of about 80 MB), so the review's whole comments are read in the Kokoro voice, as the phone voice reads
     them. The recordings stay the fallback: whatever the live voice has not started saying within a few seconds, or
     cannot say, is said with them. The review asks for the next comments ahead of time (Voice.ahead).
   - Phone: the same remarks read by the phone's own speech engine (Android Text-to-speech).
   In Game review it comments on the moves; in games against the computer it says the computer's moves and the
   computer chats a little (a gift, a good move, a capture, the result). Every remark has several wordings, used in
   turn, so the same sentence does not come back again and again. Loaded after app.js and review.js. */
const PIECE_WORDS={K:'King',Q:'Queen',R:'Rook',B:'Bishop',N:'Knight'};
/* French words for the pieces, with the feminine ones */
const PIECE_FR={K:'roi',Q:'dame',R:'tour',B:'fou',N:'cavalier'};
const cap1=t=>t.charAt(0).toUpperCase()+t.slice(1);
/* the same in French: "Cavalier prend g4, échec" */
function sanWordsFr(s){
 const ck=/#$/.test(s)?', échec et mat':/\+$/.test(s)?', échec':'';s=s.replace(/[+#]$/,'');
 if(s==='O-O')return 'Petit roque'+ck;
 if(s==='O-O-O')return 'Grand roque'+ck;
 const m=/^([KQRBN])?([a-h])?([1-8])?(x)?([a-h][1-8])(?:=([QRBN]))?$/.exec(s);
 if(!m)return s+ck;
 const who=m[1]?cap1(PIECE_FR[m[1]]):'',to=m[5],pr=m[6]?', promotion en '+PIECE_FR[m[6]]:'';
 return(m[4]?(who||'Pion')+' prend '+to:who?who+' '+to:to)+pr+ck;
}
/* "Nxg4+" -> "Knight takes g4, check" (the phone voice) */
function sanWords(s){
 s=String(s||'').replace(/[!?]+$/,'');
 if(I18N.fr)return sanWordsFr(s);
 const ck=/#$/.test(s)?', checkmate':/\+$/.test(s)?', check':'';s=s.replace(/[+#]$/,'');
 if(s==='O-O')return 'Castles short'+ck;
 if(s==='O-O-O')return 'Castles long'+ck;
 const m=/^([KQRBN])?([a-h])?([1-8])?(x)?([a-h][1-8])(?:=([QRBN]))?$/.exec(s);
 if(!m)return s+ck;
 const who=m[1]?PIECE_WORDS[m[1]]:'',to=m[5],pr=m[6]?', promotes to '+PIECE_WORDS[m[6]].toLowerCase():'';
 let w;
 if(m[4])w=(who||'Pawn')+' takes '+to;
 else w=who?who+' to '+to:to;
 return w+pr+ck;
}
const Voice=(()=>{
 const NB=window.NativeApp,
  get=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:v}catch(e){return d}},
  put=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
 /* the speakers: the English ones, or in French the French ones, each choice kept on its own */
 const NAMES=Object.entries(I18N.fr?VBANK_FR.voices:VBANK.voices),NAME_KEY=I18N.fr?'cos_vname_fr':'cos_vname',
  RATES=[['0.85','Slower'],['1','Normal'],['1.15','Faster'],['1.3','Fastest']],
  VOLS=[['0.45','Low'],['0.75','Medium'],['1','Full']],
  LEVELS=[['0','Key moments'],['1','Normal'],['2','Chatty']];
 const pick1=(list,v,d)=>list.some(x=>x[0]===v)?v:d;
 const V={
  mode:pick1([['off'],['kokoro'],['phone']],get('cos_voice','off'),'off'),
  name:pick1(NAMES,get(NAME_KEY,NAMES[0][0]),I18N.fr?'ff_siwis':'af_heart'),
  rev:get('cos_vrev','1')!=='0',      // speak in game review
  game:get('cos_vgame','1')!=='0',    // speak in games against the computer
  rate:pick1(RATES,get('cos_vrate','1'),'1'),
  vol:pick1(VOLS,get('cos_vvol','1'),'1'),
  lv:pick1(LEVELS,get('cos_vlv','1'),'1'),
  live:get('cos_vlive','0')==='1',    // the live Kokoro voice, where its pack is downloaded
  err:'',phone:null                   // the phone voice: null not tried, true works, false missing
 };
 const hasPhone=()=>!!(NB&&NB.ttsSpeakAt)||typeof speechSynthesis!=='undefined';
 const lv=()=>+V.lv,rate=()=>+V.rate,vol=()=>+V.vol;
 /* the live voice's pack, as the app reports it: st none|downloading|unpacking|ready|failed|unsupported */
 const LV={st:NB&&NB.liveSpeak?'?':'unsupported',why:'',done:0,total:0,size:0};
 const liveOn=()=>!I18N.fr&&V.mode==='kokoro'&&V.live&&LV.st==='ready'&&!!(NB&&NB.liveSpeak);
 /* the whole comment as words (phone voice, live voice), or Kokoro's recordings */
 const words=()=>V.mode==='phone'||liveOn();
 const LIVE_WAIT=3000;/* ms: what the live voice has not started saying by then is said with the recordings */
 let ui=()=>{};

 /* ── what to say: a remark is a list of parts {ids: clips, t: the same words as text} ── */
 const bags={};
 /* one wording of a remark: every wording is used once before any comes back, never the same one twice in a row */
 function line(cat){
  const L=VBANK.lines[cat]||[],n=L.length;if(!n)return null;
  let b=bags[cat];
  if(!b||!b.q.length){const q=[...Array(n).keys()];for(let i=n-1;i>0;i--){const j=Math.random()*(i+1)|0;[q[i],q[j]]=[q[j],q[i]]}
   if(b&&n>1&&q[0]===b.last)q.push(q.shift());b=bags[cat]={q,last:b?b.last:-1}}
  const i=b.q.shift();b.last=i;return{ids:[cat+'-'+i],t:I18N.fr&&VBANK_FR.lines[cat]&&VBANK_FR.lines[cat][i]||L[i]};
 }
 /* a move in SAN: "Nxf7+" -> knight takes, f7, check; "e4" -> e4; "O-O" -> castles kingside; "e8=Q" -> e8, promoting to a queen */
 function move(sn){
  sn=String(sn||'').replace(/[!?]+$/,'');if(!sn)return null;const ids=[];
  if(/^O-O-O/.test(sn))ids.push('fx-ooo');else if(/^O-O/.test(sn))ids.push('fx-oo');
  else{const r=/^([KQRBN])?([a-h])?([1-8])?(x)?([a-h][1-8])(?:=([QRBN]))?/.exec(sn);if(!r)return null;
   const p=r[1]||'P',x=!!r[4];if(p!=='P'||x)ids.push('mv-'+p+(x?'x':'t'));ids.push('sq-'+r[5]);if(r[6])ids.push('fx-e'+r[6].toLowerCase())}
  if(/#$/.test(sn))ids.push('fx-mate');else if(/\+$/.test(sn))ids.push('fx-check');
  return{ids,t:sanWords(sn)+'.'};
 }

 /* ── playing: an <audio> element per clip (speed without a pitch change), or Web Audio if this WebView cannot ── */
 const P={tok:0,prio:0,tm:0,cur:null,next:null,wa:false,el:new Map(),buf:new Map(),until:0};
 const url=id=>'voice/'+V.name+'/'+id+'.ogg';
 function el(id){
  const u=url(id);let a=P.el.get(u);
  if(!a){a=new Audio();a.preload='auto';a.src=u;P.el.set(u,a);if(P.el.size>60)P.el.delete(P.el.keys().next().value)}
  return a;
 }
 function buf(id){
  const u=url(id);let p=P.buf.get(u);
  if(!p){const c=typeof ac==='function'&&ac();if(!c)return Promise.reject(new Error('no audio'));
   p=fetch(u).then(r=>{if(!r.ok)throw new Error(r.status);return r.arrayBuffer()}).then(b=>new Promise((ok,no)=>c.decodeAudioData(b,ok,no)));
   P.buf.set(u,p);p.catch(()=>P.buf.delete(u));if(P.buf.size>60)P.buf.delete(P.buf.keys().next().value)}
  return p;
 }
 const busy=()=>!!P.tm||!!(P.cur&&P.cur.playing)||now()<P.until;
 function stop(){
  P.tok++;P.prio=0;P.next=null;P.until=0;if(P.tm){clearTimeout(P.tm);P.tm=0}
  const c=P.cur;P.cur=null;if(c){c.playing=false;try{if(c.el)c.el.pause();if(c.src)c.src.stop()}catch(e){}if(c.live){clearTimeout(c.wait);try{NB.liveStop()}catch(e){}}}
  if(NB&&NB.ttsStop)NB.ttsStop();else if(typeof speechSynthesis!=='undefined')try{speechSynthesis.cancel()}catch(e){}
 }
 /* say a remark. Something less important than what is being said is dropped (with queue: said right after it);
    anything else replaces it. Returns whether it will be said. */
 function say(parts,prio,delay,queue,fb,as){
  const mode=as||V.mode;parts=(parts||[]).filter(Boolean);if(mode==='off'||!parts.length)return false;
  prio=prio||1;
  if(busy()){if(queue&&!P.next){P.next={parts,prio,fb,as};return true}if(prio<P.prio)return false}
  const keep=P.next;stop();P.next=keep;
  const tok=P.tok;P.prio=prio;
  if(liveOn()&&mode===V.mode){/* the words for the live voice, its recordings (fb, or these parts' own clips) if it is late or fails */
   const t=parts.map(p=>p.t).filter(Boolean).join(' '),ids=(fb||parts).filter(Boolean).flatMap(p=>p.ids);
   if(t){NB.livePrepare(t,V.name,rate());/* make it during the delay */
    P.tm=setTimeout(()=>{P.tm=0;liveSay(t,ids,tok)},Math.max(0,delay||0));return true}
  }
  if(mode==='kokoro'){const ids=parts.flatMap(p=>p.ids);if(P.wa)ids.forEach(i=>buf(i).catch(()=>{}));else ids.forEach(el);/* load while the move sound plays */
   P.tm=setTimeout(()=>{P.tm=0;play(ids,0,tok)},Math.max(0,delay||0))}
  else P.tm=setTimeout(()=>{P.tm=0;speak(parts.map(p=>p.t).join(' '),tok)},Math.max(0,delay||0));
  return true;
 }
 function done(tok){if(tok!==P.tok)return;P.cur=null;P.prio=0;const n=P.next;P.next=null;if(n)say(n.parts,n.prio,150,false,n.fb,n.as)}
 /* the live voice: liveStart / liveEnd come back from the app (window.__voice) */
 let liveId=0;
 function liveSay(t,ids,tok){
  if(tok!==P.tok)return;
  const id=++liveId,c={live:id,tok,ids,playing:true,started:false};P.cur=c;
  c.wait=setTimeout(()=>{if(P.cur===c&&!c.started){LV.late=(LV.late||0)+1;liveFallback(c)}},LIVE_WAIT);
  NB.liveSpeak(id,t,V.name,rate(),vol());
 }
 function liveFallback(c){
  clearTimeout(c.wait);if(P.cur!==c)return;
  try{NB.liveStop()}catch(e){}
  P.cur=null;if(c.tok!==P.tok)return;
  if(c.ids.length)play(c.ids,0,c.tok);else done(c.tok);
 }
 function liveEvent(type,d){
  const c=P.cur;if(!c||c.live!==d.id)return;
  if(type==='liveStart'){c.started=true;clearTimeout(c.wait);return}
  if(type==='liveEnd'){clearTimeout(c.wait);if(d.started||c.started){P.cur=null;done(c.tok)}else liveFallback(c)}
 }
 function play(ids,i,tok){
  if(tok!==P.tok)return;
  if(i>=ids.length)return done(tok);
  const next=()=>play(ids,i+1,tok);
  if(P.wa){
   buf(ids[i]).then(b=>{
    if(tok!==P.tok)return;const c=ac(),s=c.createBufferSource(),g=c.createGain();
    s.buffer=b;s.playbackRate.value=rate();g.gain.value=vol();s.connect(g);g.connect(c.destination);
    P.cur={src:s,playing:true};s.onended=()=>{if(P.cur&&P.cur.src===s)P.cur.playing=false;next()};s.start();
   },next);
   return;
  }
  const a=el(ids[i]);let fin=false;
  const end=ok=>{if(fin)return;fin=true;a.onended=a.onerror=null;if(P.cur&&P.cur.el===a)P.cur.playing=false;
   if(!ok&&i===0&&tok===P.tok&&!P.wa){P.wa=true;play(ids,0,tok);return}/* the element cannot play here: Web Audio from now on */
   next()};
  try{a.currentTime=0}catch(e){}
  a.volume=vol();a.defaultPlaybackRate=a.playbackRate=rate();a.preservesPitch=a.webkitPreservesPitch=a.mozPreservesPitch=true;
  a.onended=()=>end(true);a.onerror=()=>end(false);
  P.cur={el:a,playing:true};
  const pr=a.play();if(pr&&pr.catch)pr.catch(()=>end(false));
 }
 /* the phone voice cannot tell when it has finished: a remark is taken to last about 0.4 s a word */
 /* the end of the phone voice's sentence is reported by the app ('spoken') or the page; the guess by length is only a
    fallback, on the long side */
 function spoken(){if(P.until){P.until=0;done(P.tok)}}
 function speak(t,tok){
  if(tok!==P.tok)return;
  const ms=t.split(/\s+/).length*600/rate()+1500,until=P.until=now()+ms;setTimeout(()=>{if(tok===P.tok&&P.until===until){P.until=0;done(tok)}},ms);
  if(NB&&NB.ttsSpeakAt){if(NB.ttsLanguage)NB.ttsLanguage(I18N.lang);NB.ttsSpeakAt(t,rate(),vol())}
  else if(typeof speechSynthesis!=='undefined'){try{const u=new SpeechSynthesisUtterance(t);u.lang=I18N.fr?'fr-FR':'en-GB';u.rate=rate();u.volume=vol();u.onend=()=>{if(tok===P.tok)spoken()};speechSynthesis.speak(u)}catch(e){}}
 }
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible')stop()});
 function active(kind){
  if(V.mode==='off')return false;
  if(kind==='review'&&!V.rev||kind==='game'&&!V.game)return false;
  return V.mode==='kokoro'||V.phone!==false&&hasPhone();
 }

 /* ── Game review: one remark for each position shown (review.js) ──
    o: {key, kind:'sum'|'pos'|'move', nk: mistakes and blunders (sum), c: 0 best .. 5 blunder, -1 while the engine thinks,
        tag: 'forced'|'great'|'brilliant'|null (marks.js),
        sn: the move, alt: the engine's better move, mated: lets the other side force mate, missed: missed a forced mate,
        why: the reasons [{side,kind,say,clips}], say: the whole comment in words (phone voice), first: first move of the game, tryStart: first move of the user's own line, end: 'mate'|'draw'|'end'|''} */
 let rvKey=null;
 function review(o){
  if(!o||o.key===rvKey)return;
  if(o.kind==='move'&&o.c<0){stop();return}/* still evaluating: speak once the verdict is there */
  const prev=rvKey;rvKey=o.key;stop();
  if(!active('review'))return;
  const L=lv();
  if(o.kind==='sum'){const out=[];if(L>=1)out.push(line(o.nk===0?'rv_clean':o.nk<=3?'rv_few':'rv_wild'));return say(out,2,250)}
  /* what to say, as words (phone and live voice) or as recordings; the live voice gets both, the recordings as its fallback */
  const r=Math.random(),make=wd=>{const out=[];
  if(o.kind==='move'){
   const c=o.c,big=c>=4||o.mated||o.missed;
   if(o.first&&L>=1&&(!prev||/^sum/.test(prev)))out.push(line('rv_start'));
   if(o.tryStart&&L>=1)out.push(line('rv_try'));
   const star=o.tag==='great'||o.tag==='brilliant',talk=big||L>=2||L>=1&&(star||c===3||c===0&&r<.6);
   if(talk){
    if(L>=2||L>=1&&big)out.push(move(o.sn));
    /* the phone voice reads the same comment as the card (explain.js); Kokoro joins its recordings */
    if(wd&&o.say)out.push({ids:[],t:o.say});
    else{
     /* a forced move gets no praise; Kokoro has only "best move" for a great or brilliant one */
     if(star&&wd)out.push({ids:[],t:tr('A {tag} move.',{tag:tr(o.tag)})});
     else if(o.tag!=='forced')out.push(line(['rv_best','rv_excellent','rv_good','rv_inacc','rv_mistake','rv_blunder'][c]));
     /* the reason (explain.js): the phone voice reads the sentence; Kokoro says it where there is a recording for it */
     const phone=wd,why=(o.why||[]).filter(f=>phone||f.clips),told=(side,kind)=>phone&&why.some(f=>f.side===side&&(!kind||f.kind===kind));
     if(o.mated&&!told('allow','mate'))out.push(line('rv_allowmate'));else if(o.missed&&!told('miss','mate'))out.push(line('rv_missmate'));
     for(const f of why)out.push({ids:f.clips||[],t:f.say});
     if(c>=3&&o.alt&&(c>=4||L>=1)&&!told('miss'))out.push(line('rv_better'),move(o.alt));
    }
   }
  }
  if(o.end==='mate')out.push(line('rv_mate'));else if(o.end==='draw'&&L>=1)out.push(line('rv_draw'));
  if(o.end&&L>=1)out.push(line('rv_end'));
  return out};
  const out=make(words()),fb=liveOn()?make(false):null;
  const an=typeof VANIM!=='undefined'&&VANIM&&VANIM.t0!=null?Math.max(0,VANIM.t0+VANIM.md-now()):0;
  say(out,3,an+180,false,fb);
 }
 /* the live voice makes these comments ahead of time, while the user reads (review.js: the next moves, the mistakes).
    list: [{sn, say, c}]. Each sentence is kept, so when the comment is said its sentences are ready. */
 function ahead(list){
  if(!liveOn()||!active('review')||!list)return;
  for(const o of list){if(!o)continue;
   const m=move(o.sn);if(m&&m.t)NB.livePrepare(m.t,V.name,rate());
   if(o.say)NB.livePrepare(o.say,V.name,rate());
  }
 }
 function reviewClose(){rvKey=null;stop()}

 /* ── games against the computer: the computer's moves, and a little chat ── */
 let touched=false;document.addEventListener('pointerdown',()=>{touched=true},{capture:true,once:true});
 let G={prevW:null,pend:null,ahead:false,behind:false,ended:false,lastTalk:-9};
 const inGame=()=>typeof vsAI!=='undefined'&&vsAI&&!net&&active('game')&&!(typeof RV!=='undefined'&&RV.on);
 function gameStart(){
  stop();G={prevW:null,pend:null,ahead:false,behind:false,ended:false,lastTalk:-9};
  if(inGame()&&lv()>=1&&!over&&touched)say([line('b_start')],2,450);/* not when the app opens */
 }
 function gameUndo(){stop();G.prevW=null;G.pend=null;G.ended=false}
 /* the computer's search result just before it moves: how much did the user's last move change its view?
    r: {cp, mate} for the computer. Stockfish below full strength plays weaker moves on purpose and its score drops for
    reasons of its own, so only a full-strength engine says "nice move". */
 function botEval(r,strong){
  if(!r||(r.cp==null&&r.mate==null)||typeof SF==='undefined')return;
  const w=SF.winPct(r),p=G.prevW;G.prevW=w;G.pend=null;
  if(p!=null&&p>8&&p<92){const d=w-p;
   if(d>=20)G.pend={cat:'b_gift',prio:3};
   else if(d>=10)G.pend={cat:'b_slip',prio:2,lv:1};
   else if(d<=-15&&strong)G.pend={cat:'b_nice',prio:2,lv:1};
  }
  if(!G.pend&&sans.length>16){
   if(w>85&&!G.ahead){G.ahead=true;G.pend={cat:'b_ahead',prio:1,lv:1}}
   else if(w<15&&!G.behind){G.behind=true;G.pend={cat:'b_behind',prio:1,lv:1}}
  }
 }
 const VAL={p:1,n:3,b:3,r:5,q:9};
 /* a coach hint (js/coach.js) as clips: the phone voice reads the hint's own words, Kokoro a recorded version of it */
 const CP={pawn:'p',knight:'n',bishop:'b',rook:'r',queen:'q'};
 function hint(h){
  const say=String(h&&h.text!=null?h.text:h||'').trim(),t=String(h&&h.en!=null?h.en:say).trim();if(!t)return null;
  const und=/ Undo takes it back\.$/.test(t)?['co_undo-0']:[];let r,ids=null;
  if(r=/^The computer threatens mate in one on ([a-h][1-8])\./.exec(t))ids=['co_threat-0','sq-'+r[1]];
  else if(r=/^Your (\w+) on ([a-h][1-8]) is attacked/.exec(t))ids=CP[r[1]]&&['co_hang_'+CP[r[1]]+'-0','sq-'+r[2],'co_hang2-0'];
  else if(/^That move lets the computer mate in one\./.test(t))ids=['co_amate-0',...und];
  else if(/^You had a mate in one there\./.test(t))ids=['co_mmate-0'];
  else if(r=/^That move leaves your (\w+) on ([a-h][1-8]) open to capture\./.exec(t))ids=CP[r[1]]&&['co_hung_'+CP[r[1]]+'-0','sq-'+r[2],'co_hung2-0',...und];
  else if(r=/^You could have won the (\w+) on ([a-h][1-8])\./.exec(t))ids=CP[r[1]]&&['co_miss_'+CP[r[1]]+'-0','sq-'+r[2]];
  return{ids:ids||[],t:say};/* a hint with no recording is only read by the phone voice */
 }
 const hints=()=>typeof coachTake==='function'?coachTake().map(hint).filter(Boolean):[];
 /* after every move of a game (doMove). bot: the computer moved; q: what it took; kind: move|cap|castle|promo;
    ck: check; sn: the move; dl: ms until the piece lands */
 function gameMove(bot,q,kind,ck,sn,dl){
  if(!inGame())return;
  const L=lv(),ply=sans.length,wait=(dl||0)+320,out=[];
  if(bot)out.push(move(sn));
  const hs=bot?hints():[];/* coach hints are read with the computer's move, at every chattiness */
  if(over){/* checkmate or a draw on the board: the side to move is the one mated */
   const r=endLine(mate?(s.t==='w'?'Black':'White')+' wins':'Draw');if(r)out.push(r);
   say(out,4,wait);return;
  }
  if(hs.length){say([...out,...hs],3,wait,true);G.lastTalk=ply;return}
  const quiet=ply-G.lastTalk<3,chance=p=>Math.random()<p*[.4,1,1.8][L];
  let pk=null;
  if(bot){
   const pd=G.pend;G.pend=null;
   if(pd&&pd.prio>=3)pk=pd;
   else if(kind==='promo')pk={cat:'b_promo',prio:2,lv:1};
   else if(pd&&L>=(pd.lv||0)&&!quiet)pk=pd;
   else if(ck&&L>=1&&chance(.35))pk={cat:'b_check',prio:1};
   else if(q&&VAL[q.toLowerCase()]>=3&&L>=1&&chance(.4))pk={cat:'b_take',prio:1};
   else if(kind==='castle'&&L>=2&&chance(.5))pk={cat:'b_castle',prio:1};
  }else{
   if(ck&&L>=1&&chance(.3))pk={cat:'b_checked',prio:1};
   else if(q&&VAL[q.toLowerCase()]>=3&&L>=1&&chance(.35))pk={cat:'b_lost',prio:1};
  }
  if(pk&&(pk.lv||0)<=L&&(!quiet||pk.prio>=3)){out.push(line(pk.cat));G.lastTalk=ply}
  if(out.length)say(out,bot?2:pk?pk.prio:1,wait,bot);/* the computer's move waits for a remark still being said */
 }
 function endLine(t){
  if(G.ended)return null;G.ended=true;
  t=String(t||'');const you=hw?'w':'b',res=/White wins/.test(t)?'w':/Black wins/.test(t)?'b':'d';
  return line(/resign/i.test(t)&&res!==you?'b_resign':res==='d'?'b_draw':res===you?'b_lose':'b_win');
 }
 /* the end of a game that was not decided on the board (resignation, time, agreed draw) */
 function gameEnd(t){if(inGame()){const r=endLine(t);if(r)say([r],4,(typeof animDelay==='function'?animDelay():0)+400)}}

 /* ── for playing without looking (listen.js): said whether or not the commentary is on ── */
 const phoneThere=()=>hasPhone()&&V.phone!==false;
 /* a move, with the voice chosen for the commentary; without one, the phone's, else the recordings */
 function announce(sn,queue){
  const m=move(sn);if(!m)return false;
  return say([m],3,queue?250:120,true,null,V.mode!=='off'?V.mode:phoneThere()?'phone':'kokoro');
 }
 /* a sentence that has no recording: the phone's voice */
 const tell=t=>phoneThere()&&say([{ids:[],t}],4,0,false,null,'phone');
 const quiet=()=>!busy()&&!P.next;

 /* ── events from the app (the phone voice) ── */
 window.__voice=(type,data)=>{
  let d={};try{d=JSON.parse(data||'{}')}catch(e){}
  if(type==='phone'){V.phone=!!d.ok;V.err=d.ok?'':tr('This phone has no speech engine. Install one (for example Speech Services by Google) in the system settings, or choose Kokoro.')}
  if(type==='spoken'){spoken();return}
  if(type==='liveStart'||type==='liveEnd'){liveEvent(type,d);return}
  if(type==='live'){const was=LV.st;Object.assign(LV,d);if(was==='ready'&&LV.st!=='ready'&&P.cur&&P.cur.live)liveFallback(P.cur)}
  ui();
 };
 const set=(k,key,v)=>{V[k]=v;put(key,typeof v==='boolean'?(v?'1':'0'):v)};
 if(NB&&NB.liveState&&V.live)setTimeout(()=>{try{NB.liveState()}catch(e){}},400);/* is the pack still there? */
 return{
  V,LV,NAMES,RATES,VOLS,LEVELS,active,announce,tell,quiet,stop,hasPhone,review,reviewClose,gameStart,gameUndo,gameMove,gameEnd,botEval,ahead,liveOn,
  onChange(f){ui=f},
  setMode(m){set('mode','cos_voice',m);V.err='';stop();ui()},
  setName(n){set('name',NAME_KEY,n);P.el.clear();P.buf.clear();stop();ui()},
  setRev(on){set('rev','cos_vrev',on);if(!on)stop();ui()},
  setGame(on){set('game','cos_vgame',on);if(!on)stop();ui()},
  setRate(v){set('rate','cos_vrate',v);ui()},
  setVol(v){set('vol','cos_vvol',v);ui()},
  setLevel(v){set('lv','cos_vlv',v);ui()},
  setLive(on){set('live','cos_vlive',on);stop();ui()},
  liveDownload(){if(NB&&NB.liveDownload){LV.st='downloading';LV.done=0;NB.liveDownload();ui()}},
  liveCancel(){if(NB&&NB.liveCancel)NB.liveCancel()},
  liveDelete(){if(NB&&NB.liveDelete){stop();NB.liveDelete()}},
  liveState(){if(NB&&NB.liveState)NB.liveState()},
  sample(){if(V.mode!=='off'){stop();say([line('sample')],5,60)}},
  _line:line,_move:move,_hint:hint,_busy:busy,_liveOn:liveOn
 };
})();
/* Settings > Voice */
{
 const $v=id=>document.getElementById(id);
 if($v('vo')&&typeof segSet==='function'){
  const fill=(id,list)=>{const g=$v(id);for(const [v,n] of list){const b=document.createElement('button');b.dataset.v=v;b.textContent=tr(n.split(' (')[0]);b.title=n;b.setAttribute('aria-label',n);g.appendChild(b)}};
  fill('vov',Voice.NAMES);fill('volv',Voice.LEVELS);fill('vor',Voice.RATES);fill('vovo',Voice.VOLS);
  const render=()=>{
   const V=Voice.V,on=V.mode!=='off';
   segSet('vo',V.mode,v=>v==='phone'&&!Voice.hasPhone());
   $v('vok').hidden=V.mode!=='kokoro';$v('voa').hidden=!on;$v('voo').hidden=!on;
   segSet('vov',V.name);segSet('volv',V.lv);segSet('vor',V.rate);segSet('vovo',V.vol);
   $v('vomsg').textContent=V.err||(V.mode==='kokoro'?(I18N.fr?tr('Recorded voices, built in, offline. Siwis: Kokoro (SIWIS data, CC BY 4.0). Jessica and Pierre: Piper (UPMC data, CC BY-SA 4.0).'):'Recorded with Kokoro, a natural English voice. Built in and works offline.')
    :V.mode==='phone'?tr('Uses this device’s own speech engine (Android settings, Text-to-speech).'):'');
   swr($v('voe'),tr('Speak in game review'),tr(V.rev?'On':'Off'),V.rev);
   swr($v('vog'),tr('Speak in games against the computer'),tr(V.game?'On':'Off'),V.game);
   $v('vot').innerHTML='<span>'+tr('Hear a sample')+'</span><b class="sw">▶</b>';
   live();
  };
  /* the live voice (a test): download, on/off, remove */
  const MB=n=>tr('{n} MB',{n:Math.round(n/1048576)});
  const live=()=>{
   const L=Voice.LV,b=$v('vlb'),x=$v('vlx'),m=$v('vlmsg');if(!b)return;
   const T=tr('Live voice (test)');x.hidden=true;b.disabled=false;
   b.hidden=I18N.fr;m.hidden=I18N.fr;if(I18N.fr)return;/* Kokoro reads English only here */
   if(L.st==='?'){L.st='checking';Voice.liveState()}
   if(L.st==='checking'){swr(b,T,tr('Checking…'),false);b.disabled=true;m.textContent='';return}
   if(L.st==='unsupported'||!L.st){swr(b,T,tr('Not available'),false);b.disabled=true;m.textContent=L.why?tr(L.why):'';return}
   if(L.st==='downloading'){swr(b,T,L.total?Math.round(100*L.done/L.total)+'%':tr('Starting…'),false);b.disabled=true;
    x.hidden=false;x.innerHTML='<span>'+tr('Cancel the download')+'</span>';m.textContent=tr('Downloading the live voice ({size}). You can keep using the app.',{size:L.total?MB(L.total):tr('about 80 MB')});return}
   if(L.st==='unpacking'){swr(b,T,tr('Setting up…'),false);b.disabled=true;m.textContent=tr('Checking and unpacking the live voice.');return}
   if(L.st==='ready'){swr(b,T,tr(Voice.V.live?'On':'Off'),Voice.V.live);
    x.hidden=false;x.innerHTML='<span>'+tr('Remove the live voice')+'</span><b class="sw">'+MB(L.size)+'</b>';
    m.textContent=tr('Kokoro runs on this device and reads the review’s whole comments. Whenever it is slow, the recordings speak instead.');return}
   swr(b,T,tr(L.st==='failed'?'Try again':'Download'),false);
   m.textContent=(L.st==='failed'&&L.why?tr(L.why)+' ':'')+tr('A test: Kokoro runs on this device and reads the review’s whole comments, not only the recorded remarks. One download of about 80 MB, about 140 MB once set up, needs a 64-bit phone with 3 GB of memory.');
  };
  $v('vlb').onclick=()=>{const L=Voice.LV;if(L.st==='ready'){Voice.setLive(!Voice.V.live);if(Voice.V.live)Voice.sample()}else if(L.st==='none'||L.st==='failed')
   Heavy.ask(tr('Download the live voice?'),tr('It is a download of about {size}, and takes about {disk} once set up. Use Wi-Fi if your mobile data is limited.',{size:MB(80*1048576),disk:MB(140*1048576)}),tr('Download'))
    .then(yes=>{if(yes&&(L.st==='none'||L.st==='failed'))Voice.liveDownload()})};
  let sure=0;/* removing takes a second tap */
  $v('vlx').onclick=()=>{const L=Voice.LV,x=$v('vlx');
   if(L.st==='downloading'){Voice.liveCancel();return}
   if(L.st!=='ready')return;
   if(Date.now()-sure>4000){sure=Date.now();x.innerHTML='<span>'+tr('Tap again to remove the live voice')+'</span>';setTimeout(()=>{if(Date.now()-sure>=4000)live()},4100);return}
   sure=0;Voice.liveDelete()};
  Voice.onChange(render);
  segOn('vo',v=>{const was=Voice.V.mode;Voice.setMode(v);if(v!=='off'&&v!==was)Voice.sample()});
  segOn('vov',v=>{Voice.setName(v);Voice.sample()});
  segOn('volv',v=>Voice.setLevel(v));
  segOn('vor',v=>{Voice.setRate(v);Voice.sample()});
  segOn('vovo',v=>{Voice.setVol(v);Voice.sample()});
  $v('voe').onclick=()=>Voice.setRev(!Voice.V.rev);
  $v('vog').onclick=()=>Voice.setGame(!Voice.V.game);
  $v('vot').onclick=()=>Voice.sample();
  render();
 }
}
