/* Speak a move, made for playing without looking. The listening is done on the phone by Vosk (VoiceInput.java), a free
   engine that is told exactly which phrases to expect: the spoken forms of the moves that are legal right now. Once
   turned on it stays on: a move heard clearly is played at once, the app says it and then the reply, and listens again.
   What is unclear is asked again by voice; "take back", "repeat move" and "stop listening" are understood too. The
   engine and its English model are downloaded once, after asking (Settings > Voice removes them). */
const ListenWords=(()=>{
 const FILE='abcdefgh',RANK=['one','two','three','four','five','six','seven','eight'];
 const ALPHA=['alpha','bravo','charlie','delta','echo','foxtrot','golf','hotel'];/* for letters that sound alike */
 const NAME={n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'};
 /* words that change nothing about which move is meant */
 const FILLER=new Set(['to','takes','captures','the','equals','promote','promotes','on','and']);
 /* The letter a is also the article, which the model expects to be mumbled: these two words are in its dictionary and are
    listened for as well, for "a" said the way its name sounds, in English and in French */
 const SAME={ay:'a',ah:'a'};
 const short=t=>String(t).toLowerCase().replace(/\[unk\]/g,' ').split(/\s+/).filter(w=>w&&!FILLER.has(w)).map(w=>SAME[w]||w).join(' ');
 /* "two" and "to" sound alike: the same words with each "to" also read as "two" */
 const twos=t=>String(t).trim().split(/\s+/).reduce((all,w)=>all.flatMap(a=>(w==='to'?['to','two']:[w]).map(x=>a?a+' '+x:x)),['']).slice(1);
 const spoken=keys=>{const out=new Set(keys);for(const k of keys)if(/\ba\b/.test(k))for(const w of Object.keys(SAME))out.add(k.replace(/\ba\b/g,w));return[...out]};
 /* letters the ear mixes up, tried only when what was heard fits no legal move */
 const ALIKE={a:['e'],e:['a','b','d'],b:['d','e'],d:['b','e','g'],g:['d','c'],c:['g']};
 /* every way of saying each legal move: Map(phrase -> [moves]); a promotion is one move per piece */
 function phrases(P,L){
  const map=new Map();
  const add=(t,m)=>{let a=map.get(t);if(!a)map.set(t,a=[]);if(!a.includes(m))a.push(m)};
  const piece=m=>P.b[m.fy*8+m.fx].toLowerCase();
  for(const m of L){
   const p=piece(m),promo=p==='p'&&(m.ty===0||m.ty===7);
   if(m.k==='c'){
    const wing=m.tx>m.fx?['king side','short']:['queen side','long'];
    for(const t of['castle','castles','castle '+wing[0],'castles '+wing[0],wing[1]+' castle','castle '+wing[1]])add(t,m);
   }
   const cap=!!P.b[m.ty*8+m.tx]&&m.k!=='c'||m.k==='e';
   for(const letter of[x=>FILE[x],x=>ALPHA[x]]){
    const file=letter(m.fx),rank=RANK[7-m.fy],from=file+' '+rank,to=letter(m.tx)+' '+RANK[7-m.ty];
    for(const pr of promo?['q','r','b','n']:[null]){
     const mm=pr?{...m,pr}:m,ends=pr?['',' '+NAME[pr],' equals '+NAME[pr],' promote to '+NAME[pr]]:[''];
     const heads=[];
     /* a Fischer random castle is shown as the king taking its own rook: it is only said as "castle" */
     if(m.k!=='c'){
      heads.push(from+' '+to,from+' to '+to);
      if(p==='p'){
       heads.push(to,'pawn '+to,'pawn to '+to);
       if(cap)heads.push(file+' takes '+to,file+' '+to,'takes '+to,'pawn takes '+to);
      }else{
       for(const lead of[NAME[p],NAME[p]+' '+file,NAME[p]+' '+rank]){
        heads.push(lead+' '+to,lead+' to '+to);
        if(cap)heads.push(lead+' takes '+to,lead+' captures '+to);
       }
      }
     }
     for(const h of heads)for(const e of ends)add(h+e,mm);
    }
   }
  }
  return map;
 }
 /* what the recogniser is told to expect. [unk] takes whatever is none of these */
 const grammar=map=>JSON.stringify([...spoken([...map.keys()]),'[unk]']);
 /* what is said to the app itself */
 const COMMANDS={'take back':'back','undo move':'back','repeat move':'repeat','stop listening':'stop','cancel':'cancel'};
 /* the moves a heard text means beyond doubt: every word known, no letter guessed. Several moves that differ only by the
    promotion piece mean the queen */
 function clear(map,text){
  const t=String(text||'').trim().replace(/\s+/g,' ');
  if(!t||/\[unk\]/.test(t))return[];
  let found=map.get(t);
  const loosely=text=>{const k=short(text),out=[];for(const[p,ms]of map)if(short(p)===k)out.push(...ms);return out};
  if(!found)found=loosely(t);
  if(!found.length)found=twos(t).flatMap(loosely);
  const by=new Map();
  for(const m of found){const k=[m.fx,m.fy,m.tx,m.ty].join(),old=by.get(k);if(!old||m.pr==='q')by.set(k,m)}
  return[...by.values()];
 }
 /* after "which one?": the answers that pick one of these moves: the file, the rank or the square the piece stands on,
    or the whole move again */
 function which(map,moves){
  const out=new Map(),add=(t,m)=>{let a=out.get(t);if(!a)out.set(t,a=[]);if(!a.includes(m))a.push(m)};
  const same=(a,b)=>a.fx===b.fx&&a.fy===b.fy&&a.tx===b.tx&&a.ty===b.ty&&a.pr===b.pr;
  for(const m of moves){
   const file=FILE[m.fx],alpha=ALPHA[m.fx],rank=RANK[7-m.fy];
   for(const t of[file,alpha,rank,file+' '+rank,alpha+' '+rank,'the '+file+' one','the '+alpha+' one'])add(t,m);
  }
  for(const[t,a]of out)if(a.length>1)out.delete(t);
  for(const[p,ms]of map)if(ms.length===1){const m=moves.find(x=>same(x,ms[0]));if(m)add(p,m)}
  return out;
 }
 /* texts: what was heard, best first -> the moves it can mean, in that order */
 function match(map,texts){
  const loose=new Map(),key=m=>[m.fx,m.fy,m.tx,m.ty,m.pr||''].join();
  for(const[t,ms]of map){const s=short(t);let a=loose.get(s);if(!a)loose.set(s,a=[]);a.push(...ms)}
  const out=new Map();
  for(const text of texts||[]){
   const t=String(text).replace(/\[unk\]/g,' ').trim().replace(/\s+/g,' ');
   if(!t)continue;
   let ms=map.get(t)||loose.get(short(t));
   if(!ms)ms=twos(t).flatMap(x=>loose.get(short(x))||[]);
   for(const m of ms)out.set(key(m),m);
  }
  if(!out.size)for(const text of texts||[]){
   const w=short(text).split(' ');
   w.forEach((x,i)=>{for(const y of ALIKE[x]||[])for(const m of loose.get([...w.slice(0,i),y,...w.slice(i+1)].join(' '))||[])out.set(key(m),m)});
  }
  return[...out.values()];
 }
 /* A French "a" is easily taken for "f". When the first guess reads f and a later one reads a in the same words, and both
    are legal, the two moves are returned to be asked about */
 function doubt(map,texts){
  const top=short(texts&&texts[0]||'').split(' '),first=clear(map,texts&&texts[0]);
  if(first.length===1)for(const t of texts.slice(1)){
   const k=short(t).split(' ');
   if(k.length!==top.length||!top.some((w,i)=>w==='f'&&k[i]==='a')||!top.every((w,i)=>w===k[i]||w==='f'&&k[i]==='a'))continue;
   const other=clear(map,t);
   if(other.length===1&&other[0]!==first[0])return[first[0],other[0]];
  }
  return first;
 }
 /* For a text no legal move fits: some accents' "e" is heard as "a". The moves it would be with e, never to be played
    without asking */
 function meant(map,text){
  if(/\[unk\]/.test(text))return[];
  const w=short(text).split(' '),at=w.map((x,i)=>x==='a'?i:-1).filter(i=>i>=0),found=new Set();
  for(const set of[...at.map(i=>[i]),at])if(set.length)for(const m of clear(map,w.map((x,i)=>set.includes(i)?'e':x).join(' ')))found.add(m);
  return[...found];
 }
 const withCommands=map=>JSON.stringify([...spoken([...map.keys()]),...Object.keys(COMMANDS),'[unk]']);
 return{phrases,grammar,match,short,clear,doubt,meant,which,withCommands,COMMANDS};
})();
if(typeof module!=='undefined')module.exports=ListenWords;

/* ── on the board (only in the Android app: the page alone has no engine) ── */
if(typeof document!=='undefined'&&typeof NA!=='undefined'&&NA&&typeof NA.listenState==='function')(()=>{
 const bar=document.querySelector('.tb'),mic=document.createElement('button'),panel=document.createElement('div');
 mic.id='lsb';mic.setAttribute('aria-pressed','false');
 mic.innerHTML='<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/></svg><span></span>';
 mic.querySelector('span').textContent=tr('Speak');
 mic.setAttribute('aria-label',tr('Speak a move'));
 bar.insertBefore(mic,document.getElementById('nw'));bar.classList.add('lsn6');
 panel.id='lsp';panel.hidden=true;
 panel.innerHTML='<div id="lst" role="status" aria-live="polite"></div><div id="lsc"></div><button id="lsx"></button>';
 document.body.appendChild(panel);
 const $l=id=>document.getElementById(id),show=t=>{$l('lst').textContent=t};
 /* said aloud and shown */
 const tell=t=>{show(t);if(typeof Voice!=='undefined')Voice.tell(t)};
 /* its own list: the commentary's rows are hidden while the commentary is off */
 const set=document.querySelector('[data-k=voice] .sb'),box=document.createElement('div'),del=document.createElement('button');
 box.className='list';del.id='lsd';del.hidden=true;box.appendChild(del);if(set)set.appendChild(box);

 let st={st:'none',why:'',done:0,total:0,size:0,download:0},want=false,id=0;
 /* on: hands-free is running. seen: how many moves of the game have been taken note of. asking: after "which one?",
    the answers it takes. unclear / quiet: how often in a row nothing usable, or nothing at all, was heard */
 let on=false,listening=false,map=null,pos=null,seen=0,asking=null,unclear=0,quiet=0;
 const open=()=>!panel.hidden;
 const MB=n=>Math.max(1,Math.round(n/1048576))+' MB';
 const hush=()=>{if(listening){listening=false;NA.listenStop()}};
 function off(msg){
  hush();on=false;asking=null;mic.setAttribute('aria-pressed','false');mic.querySelector('span').textContent=tr('Speak');
  $l('lsc').replaceChildren();$l('lsx').textContent=tr('Close');if(msg)show(msg);
 }
 function close(){want=false;off();panel.hidden=true}
 function button(text,go){const b=document.createElement('button');b.textContent=text;b.onclick=go;$l('lsc').appendChild(b)}
 function start(){
  panel.hidden=false;on=true;asking=null;unclear=quiet=0;seen=sans.length;mic.setAttribute('aria-pressed','true');mic.querySelector('span').textContent=tr('Stop');
  $l('lsc').replaceChildren();$l('lsx').textContent=tr('Stop');
  if(over){off(tr('The game is over.'));return}
  tell(canPlay()?tr('Your move.'):tr('Listening when it is your turn.'));
 }
 /* one stretch of listening; tick() starts the next when it is your turn and nothing is being said */
 function listen(){
  map=ListenWords.phrases(s,moves);pos=s;listening=true;
  NA.listenStart(++id,ListenWords.withCommands(asking||map));
  show(asking?tr('Which one?'):tr('Listening… say your move in English, for example “knight f three”.'));
 }
 function play(m){
  if(pos!==s||!canPlay()){tell(tr('The position changed.'));return}
  asking=null;unclear=0;$l('lsc').replaceChildren();
  doMove(m);seen=sans.length;
  const sn=sans[sans.length-1];show(I18N.san(sn));if(typeof Voice!=='undefined')Voice.announce(sn);
 }
 function takeBack(){
  const b=document.getElementById('ub');
  if(!b||b.disabled){tell(tr('You cannot take back now.'));return}
  asking=null;b.onclick();seen=sans.length;tell(tr('Taken back. Your move.'));
 }
 function command(c){
  if(c==='stop'){off();tell(tr('Stopped listening.'))}
  else if(c==='back')takeBack();
  else if(c==='repeat'){if(sans.length){if(typeof Voice!=='undefined')Voice.announce(sans[sans.length-1])}else tell(tr('No move yet.'))}
  else{asking=null;$l('lsc').replaceChildren();tell(tr('Your move.'))}
 }
 function heard(texts){
  listening=false;
  if(!on)return;
  const top=String(texts&&texts[0]||'').trim();
  if(!top){/* nothing but silence: go on listening, but not for ever */
   if(++quiet>=65){off(tr('Stopped listening.'))}return}
  quiet=0;
  if(pos!==s||!canPlay())return;
  const c=ListenWords.COMMANDS[top];if(c){unclear=0;return command(c)}
  const found=ListenWords.doubt(asking||map,texts.map(t=>String(t).trim()));
  if(found.length===1)return play(found[0]);
  $l('lsc').replaceChildren();
  const near=found.length||asking?[]:ListenWords.meant(map,top);
  if(near.length===1){
   const m=near[0];asking=new Map(map).set('yes',near);unclear=0;
   tell(tr('Did you mean {from} to {to}? Say yes, or another move.',{from:sq(m.fx,m.fy),to:sq(m.tx,m.ty)}));
   button(I18N.san(san(s,m,moves)),()=>play(m));
   return;
  }
  if(found.length>1){
   asking=ListenWords.which(map,found);unclear=0;
   const names=found.map(m=>sq(m.fx,m.fy));
   tell(tr('Which one: {list}?',{list:names.join(' '+tr('or')+' ')}));
   for(const m of found.slice(0,6))button(I18N.san(san(s,m,moves)),()=>play(m));
   return;
  }
  /* said twice aloud at most, so that talk in the room does not keep the app chattering */
  if(++unclear<=2)tell(tr('Say that again.'));else show(tr('Say that again.'));
 }
 function failed(why){off();tell(why);button(tr('Try again'),start)}
 /* the clock of hands-free: say the moves made since last time, and listen whenever it is your turn and all is quiet */
 function tick(){
  if(!on)return;
  if(sans.length!==seen){
   const made=sans.length===seen+1;seen=sans.length;asking=null;hush();
   /* the computer's move is left to the commentary when that speaks of the game */
   const byBot=vsAI&&s.t===(hw?'w':'b');
   if(made&&typeof Voice!=='undefined'&&!(byBot&&Voice.active('game')))Voice.announce(sans[sans.length-1],true);
   return;
  }
  if(listening){if(pos!==s||!canPlay())hush();return}
  if(typeof Voice!=='undefined'&&!Voice.quiet())return;
  if(over){off(tr('The game is over.'));return}
  if(canPlay()&&document.visibilityState==='visible'&&!document.documentElement.classList.contains('nav'))listen();
 }
 setInterval(tick,250);
 function begin(){
  panel.hidden=false;want=false;$l('lsc').replaceChildren();$l('lsx').textContent=tr('Close');
  if(st.st==='ready')return start();
  if(st.st==='unsupported'){show(st.why);return}
  if(st.st==='downloading'||st.st==='unpacking'){want=true;progress();return}
  show(st.st==='failed'&&st.why?st.why:tr('Voice moves need a one-time download. It listens on your phone and works offline afterwards.'));
  button(tr('Download ({size})',{size:MB(st.download)}),ask);
 }
 function ask(){
  Heavy.ask(tr('Download voice moves?'),tr('It is a download of about {size}, and takes about {disk} on your phone. Use Wi-Fi if your mobile data is limited.',{size:MB(st.download),disk:MB(st.disk)}),tr('Download'))
   .then(ok=>{if(ok){want=true;NA.listenDownload();show(tr('Starting…'));$l('lsc').replaceChildren()}});
 }
 function progress(){
  show(st.st==='unpacking'?tr('Unpacking…'):tr('Downloading: {done} of {total}',{done:MB(st.done),total:MB(st.total||st.download)}));
  $l('lsc').replaceChildren();button(tr('Cancel download'),()=>{want=false;NA.listenCancel()});
 }
 function settings(){del.hidden=!st.size||st.st==='downloading'||st.st==='unpacking';del.textContent=tr('Remove the voice moves download ({size})',{size:MB(st.size)})}

 window.__listen=(type,data)=>{
  let d;try{d=JSON.parse(data)}catch(e){return}
  if(type==='state'){
   const was=st.st;st=d;settings();
   if(!open()||on)return;
   if(st.st==='downloading'||st.st==='unpacking')progress();
   else if(st.st==='failed')begin();
   else if(st.st==='ready'&&was!=='ready'&&want){want=false;$l('lsc').replaceChildren();show(tr('Ready.'));button(tr('Speak a move'),start)}
   else if(st.st==='none'&&was!=='none')begin();
   return;
  }
  if(!listening||d.id!==id)return;
  if(type==='result')heard(d.texts);
  else if(type==='error')failed(d.why==='permission'?tr('The microphone permission is needed to hear your move. You can allow it in the phone’s settings for this app.')
   :d.why==='mic'?tr('The microphone is not available. Another app may be using it.'):tr('Voice moves could not start on this device.')+' ('+d.why+')');
 };
 mic.onclick=()=>{if(on||open()){close();return}NA.listenState();begin()};
 $l('lsx').onclick=close;
 del.onclick=()=>{close();NA.listenDelete()};
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible'&&on){off(tr('Stopped listening.'));button(tr('Speak a move'),start)}});
 const back=window.__back;
 window.__back=()=>{if(open()&&!(typeof Heavy!=='undefined'&&Heavy.open)&&!document.documentElement.classList.contains('nav')){close();return true}return back?back():false};
 NA.listenState();
})();
