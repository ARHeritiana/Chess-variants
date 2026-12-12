/* Spoken commentary (Settings > Voice): Kokoro, a natural voice that runs on the phone after a one-time download, or
   the phone's own speech engine. It speaks the review's comment on each move, and in games against the computer the
   computer's moves, checks and the result. Nothing is sent anywhere: Kokoro runs in js/voice/kokoro-worker.js on files
   the app downloaded (VoiceStore.java), the phone voice is Android's TextToSpeech. */
const PIECE_WORDS={K:'King',Q:'Queen',R:'Rook',B:'Bishop',N:'Knight'};
/* "Nxg4+" -> "Knight takes g4, check" */
function sanWords(s){
 s=String(s||'').replace(/[!?]+$/,'');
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
 const NAMES=[['af_heart','Heart (American)'],['af_bella','Bella (American)'],['am_michael','Michael (American)'],['bf_emma','Emma (British)'],['bm_george','George (British)']];
 const V={
  mode:get('cos_voice','off'),        // off | kokoro | phone
  name:get('cos_vname','af_heart'),
  rev:get('cos_vrev','1')!=='0',      // speak in game review
  game:get('cos_vgame','1')!=='0',    // speak in games against the computer
  st:{installed:false,busy:false,bytes:0,about:115*1048576},
  dl:null,err:'',kokoro:'',           // download progress, last error, Kokoro worker state ('' | loading | ready | failed)
  phone:null                          // the phone voice: null not tried, true works, false missing
 };
 if(!NAMES.some(n=>n[0]===V.name))V.name='af_heart';
 if(V.mode==='kokoro'&&!NB)V.mode='phone';
 const hasPhone=()=>!!NB||typeof speechSynthesis!=='undefined';
 function state(){if(!NB)return;try{Object.assign(V.st,JSON.parse(NB.voiceState()))}catch(e){}}
 state();
 let ui=()=>{};

 /* ── Kokoro: one worker, sentences made one at a time, the newest request first ── */
 let wk=null,wbusy=false,seq=0;
 const cache=new Map(),want=[],waiting=new Map(); // cache: key -> {pcm,rate}; want: keys to make; waiting: key -> true
 const key=t=>V.name+'|'+t;
 // Spoken squares: "g4" alone can come out as a word, so letters are spelled.
 const LET={a:'ay',b:'bee',c:'see',d:'dee',e:'ee',f:'eff',g:'gee',h:'aitch'};
 const kText=t=>t.replace(/\b([a-h])([1-8])\b/g,(_,f,r)=>LET[f]+' '+r);
 function worker(){
  if(wk||!V.st.installed)return wk;
  try{wk=new Worker('js/voice/kokoro-worker.js',{type:'module'})}catch(e){V.kokoro='failed';V.err='This phone cannot run the Kokoro voice.';ui();return null}
  V.kokoro='loading';ui();
  wk.onmessage=ev=>{
   const m=ev.data||{};
   if(m.t==='ready'){V.kokoro='ready';V.err='';ui();return}
   if(m.t==='audio'){wbusy=false;waiting.delete(m.id);cache.set(m.id,{pcm:m.pcm,rate:m.rate});
    while(cache.size>60)cache.delete(cache.keys().next().value);
    pump();if(cur&&!playing)playNext();return}
   if(m.t==='error'){
    if(m.id){wbusy=false;waiting.delete(m.id)}
    if(V.kokoro!=='ready'){V.kokoro='failed';V.err='The Kokoro voice could not start: '+m.why;wk.terminate();wk=null;want.length=0;waiting.clear();wbusy=false;stop();ui()}
    else pump();
   }
  };
  wk.onerror=e=>{V.kokoro='failed';V.err='The Kokoro voice could not start.';try{wk.terminate()}catch(_){}wk=null;want.length=0;waiting.clear();wbusy=false;ui()};
  wk.postMessage({t:'load'});
  return wk;
 }
 function need(k,first){
  if(cache.has(k))return;
  const i=want.indexOf(k);if(i>=0)want.splice(i,1);
  if(first)want.unshift(k);else want.push(k);
  if(want.length>8)want.length=8; // old prefetches are dropped
  pump();
 }
 function pump(){
  const w=worker();if(!w||wbusy)return;
  while(want.length){const k=want.shift();if(cache.has(k)||waiting.has(k))continue;
   wbusy=true;waiting.set(k,true);w.postMessage({t:'say',id:k,text:kText(k.slice(k.indexOf('|')+1)),voice:V.name});return}
 }
 const parts=t=>String(t).split(/(?<=[.!?])\s+/).map(x=>x.trim()).filter(Boolean);

 /* ── playing ── */
 let cur=null,playing=null;
 function playNext(){
  if(!cur)return;
  if(cur.i>=cur.q.length){cur=null;return}
  const k=cur.q[cur.i],a=cache.get(k);
  if(!a){need(k,true);return}       // plays when it is ready
  const c=typeof ac==='function'?ac():null;if(!c){cur=null;return}
  cur.i++;
  const b=c.createBuffer(1,a.pcm.length,a.rate);b.getChannelData(0).set(a.pcm);
  const src=c.createBufferSource();src.buffer=b;src.connect(c.destination);
  playing=src;src.onended=()=>{if(playing===src){playing=null;playNext()}};
  src.start();
 }
 function stop(){
  cur=null;if(playing){const p=playing;playing=null;try{p.stop()}catch(e){}}
  if(NB&&NB.ttsStop)NB.ttsStop();else if(typeof speechSynthesis!=='undefined')try{speechSynthesis.cancel()}catch(e){}
 }
 function say(t){
  t=String(t||'').trim();if(!t||V.mode==='off')return;
  stop();
  if(V.mode==='phone'){
   if(NB&&NB.ttsSpeak)NB.ttsSpeak(t);
   else if(typeof speechSynthesis!=='undefined'){try{const u=new SpeechSynthesisUtterance(t);u.lang='en-GB';speechSynthesis.speak(u)}catch(e){}}
   return;
  }
  if(!V.st.installed||V.kokoro==='failed')return;
  const q=parts(t).map(key);
  cur={q,i:0};
  q.forEach((k,i)=>need(k,true));
  // need() puts each at the front, so put them back in order: first sentence first
  for(let i=q.length-1;i>=0;i--){const j=want.indexOf(q[i]);if(j>=0){want.splice(j,1);want.unshift(q[i])}}
  playNext();
 }
 function prefetch(t){if(V.mode==='kokoro'&&V.st.installed&&V.kokoro!=='failed'&&t)parts(t).forEach(x=>need(key(x),false))}
 function active(kind){
  if(V.mode==='off')return false;
  if(kind==='review'&&!V.rev||kind==='game'&&!V.game)return false;
  if(V.mode==='kokoro')return V.st.installed&&V.kokoro!=='failed';
  return V.phone!==false&&hasPhone();
 }

 /* ── events from the app (VoiceStore and the phone voice) ── */
 window.__voice=(type,data)=>{
  let d={};try{d=JSON.parse(data||'{}')}catch(e){}
  if(type==='dl'){V.dl=d;V.st.busy=true}
  else if(type==='ready'){V.dl=null;V.err='';V.st.busy=false;V.st.installed=true;V.st.bytes=d.bytes||0;if(V.mode==='off'||V.mode==='kokoro'){V.mode='kokoro';put('cos_voice','kokoro')}}
  else if(type==='error'){V.dl=null;V.st.busy=false;V.err=d.why==='cancelled'?'':'The download stopped: '+d.why}
  else if(type==='deleted'){V.dl=null;V.st.installed=false;V.st.busy=false;V.st.bytes=0;if(wk){wk.terminate();wk=null}V.kokoro='';cache.clear();want.length=0;waiting.clear();wbusy=false;if(V.mode==='kokoro'){V.mode='off';put('cos_voice','off')}}
  else if(type==='phone'){V.phone=!!d.ok;if(!d.ok)V.err='This phone has no speech engine. Install one (for example Speech Services by Google) in the system settings.'}
  ui();
 };

 return{
  V,NAMES,active,say,prefetch,stop,hasPhone,
  native:!!NB,
  onChange(f){ui=f},
  setMode(m){V.mode=m;put('cos_voice',m);V.err='';stop();if(m==='kokoro'&&V.st.installed)worker();ui()},
  setName(n){V.name=n;put('cos_vname',n);stop();ui()},
  setRev(on){V.rev=on;put('cos_vrev',on?'1':'0');if(!on)stop();ui()},
  setGame(on){V.game=on;put('cos_vgame',on?'1':'0');if(!on)stop();ui()},
  download(){if(!NB)return;V.err='';V.st.busy=true;V.dl={done:0,total:V.st.about};NB.voiceDownload();ui()},
  cancel(){if(NB)NB.voiceCancel()},
  remove(){if(NB){stop();NB.voiceDelete()}},
  sample(){const m=V.mode;if(m==='off')return;say('Knight takes e5. A fine move. The engine preferred Bishop to b5, check.')}
 };
})();
/* Settings > Voice */
{
 const $v=id=>document.getElementById(id),mb=x=>Math.max(1,Math.round(x/1048576))+' MB';
 const vv=$v('vov');
 if(vv&&typeof segSet==='function'){
  for(const [id,n] of Voice.NAMES){const b=document.createElement('button');b.dataset.v=id;b.textContent=n.split(' ')[0];b.title=n;b.setAttribute('aria-label',n);vv.appendChild(b)}
  let delT=0;
  const render=()=>{
   const V=Voice.V,st=V.st,dl=V.dl,d=$v('vod'),bar=$v('vobar');
   segSet('vo',V.mode,v=>v==='kokoro'&&!Voice.native||v==='phone'&&!Voice.hasPhone());
   $v('vok').hidden=V.mode!=='kokoro';$v('voo').hidden=V.mode==='off';
   segSet('vov',V.name);
   bar.hidden=!dl;if(dl)bar.firstChild.style.width=Math.min(100,dl.done/Math.max(1,dl.total)*100).toFixed(1)+'%';
   if(st.busy)swr(d,'Cancel the download',dl?Math.min(99,Math.floor(dl.done/Math.max(1,dl.total)*100))+'%':'…',false);
   else if(st.installed)swr(d,delT?'Tap again to delete':'Delete the Kokoro voice',mb(st.bytes),false);
   else swr(d,'Download the Kokoro voice','about '+mb(st.about),true);
   d.classList.toggle('danger',!!delT);
   const msg=V.err||(V.mode==='kokoro'?(st.busy?'Downloading. You can keep playing; the voice is ready when this reaches 100%.'
     :!st.installed?'A natural English voice that runs on this phone. It needs a one-time download, then works without internet.'
     :V.kokoro==='loading'?'Getting the voice ready. The first comment can take a few seconds.':'')
    :V.mode==='phone'?'Uses this phone’s own speech engine (Android settings, Text-to-speech).':'');
   $v('vomsg').textContent=msg;
   swr($v('voe'),'Speak in game review',V.rev?'On':'Off',V.rev);
   swr($v('vog'),'Speak in games against the computer',V.game?'On':'Off',V.game);
   const vt=$v('vot');vt.innerHTML='<span>Hear a sample</span><b class="sw">▶</b>';vt.disabled=V.mode==='kokoro'&&(!st.installed||V.kokoro==='failed');
  };
  Voice.onChange(render);
  segOn('vo',v=>Voice.setMode(v));
  segOn('vov',v=>{Voice.setName(v);if(Voice.V.mode==='kokoro'&&Voice.V.st.installed)Voice.sample()});
  $v('vod').onclick=()=>{const st=Voice.V.st;
   if(st.busy)Voice.cancel();
   else if(st.installed){if(delT){clearTimeout(delT);delT=0;Voice.remove()}else{delT=setTimeout(()=>{delT=0;render()},3000)}}
   else Voice.download();
   render()};
  $v('voe').onclick=()=>Voice.setRev(!Voice.V.rev);
  $v('vog').onclick=()=>Voice.setGame(!Voice.V.game);
  $v('vot').onclick=()=>Voice.sample();
  render();
 }
}
