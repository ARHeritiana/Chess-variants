/* Speak a move. The listening is done on the phone by Vosk (VoiceInput.java), a free engine that is told exactly which
   phrases to expect: the spoken forms of the moves that are legal right now. Nothing is played without a tap on the move
   that was heard. The engine and its English model are downloaded once, after asking (Settings > Voice removes them). */
const ListenWords=(()=>{
 const FILE='abcdefgh',RANK=['one','two','three','four','five','six','seven','eight'];
 const ALPHA=['alpha','bravo','charlie','delta','echo','foxtrot','golf','hotel'];/* for letters that sound alike */
 const NAME={n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'};
 /* words that change nothing about which move is meant */
 const FILLER=new Set(['to','takes','captures','the','equals','promote','promotes','on','and']);
 const short=t=>String(t).toLowerCase().replace(/\[unk\]/g,' ').split(/\s+/).filter(w=>w&&!FILLER.has(w)).join(' ');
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
 const grammar=map=>JSON.stringify([...map.keys(),'[unk]']);
 /* texts: what was heard, best first -> the moves it can mean, in that order. A move is only ever offered, never played */
 function match(map,texts){
  const loose=new Map(),key=m=>[m.fx,m.fy,m.tx,m.ty,m.pr||''].join();
  for(const[t,ms]of map){const s=short(t);let a=loose.get(s);if(!a)loose.set(s,a=[]);a.push(...ms)}
  const out=new Map();
  for(const text of texts||[]){
   const t=String(text).replace(/\[unk\]/g,' ').trim().replace(/\s+/g,' ');
   if(!t)continue;
   for(const m of map.get(t)||loose.get(short(t))||[])out.set(key(m),m);
  }
  if(!out.size)for(const text of texts||[]){
   const w=short(text).split(' ');
   w.forEach((x,i)=>{for(const y of ALIKE[x]||[])for(const m of loose.get([...w.slice(0,i),y,...w.slice(i+1)].join(' '))||[])out.set(key(m),m)});
  }
  return[...out.values()];
 }
 return{phrases,grammar,match,short};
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
 const $l=id=>document.getElementById(id),say=t=>{$l('lst').textContent=t};
 $l('lsx').textContent=tr('Close');
 /* its own list: the commentary's rows are hidden while the commentary is off */
 const set=document.querySelector('[data-k=voice] .sb'),box=document.createElement('div'),del=document.createElement('button');
 box.className='list';del.id='lsd';del.hidden=true;box.appendChild(del);if(set)set.appendChild(box);

 let st={st:'none',why:'',done:0,total:0,size:0,download:0},map=null,pos=null,ply=0,listening=false,want=false,id=0;
 const open=()=>!panel.hidden;
 const MB=n=>Math.max(1,Math.round(n/1048576))+' MB';
 const current=()=>pos===s&&ply===sans.length&&canPlay();
 function stop(){if(listening){listening=false;NA.listenStop()}mic.setAttribute('aria-pressed','false')}
 function close(){want=false;stop();panel.hidden=true;$l('lsc').replaceChildren();map=pos=null}
 function button(text,go){const b=document.createElement('button');b.textContent=text;b.onclick=go;$l('lsc').appendChild(b)}
 function listen(){
  $l('lsc').replaceChildren();
  if(!canPlay()){say(tr('You can speak a move on your turn, on the board of your game.'));return}
  if(typeof Voice!=='undefined')Voice.stop();/* the app must not hear itself */
  map=ListenWords.phrases(s,moves);pos=s;ply=sans.length;listening=true;mic.setAttribute('aria-pressed','true');
  say(tr('Getting ready…'));
  NA.listenStart(++id,ListenWords.grammar(map));
 }
 function failed(why){stop();$l('lsc').replaceChildren();say(why);button(tr('Try again'),listen)}
 function heard(texts){
  stop();$l('lsc').replaceChildren();
  if(!current()){say(tr('The position changed. Tap Speak again.'));return}
  const found=ListenWords.match(map,texts);
  if(!found.length){say(tr('No legal move heard. Say for example “knight f three” or “e two e four”, in English.'))}
  else{
   say(found.length===1?tr('Is this your move?'):tr('Which move did you mean?'));
   for(const m of found.slice(0,6))button(I18N.san(san(s,m,moves)),()=>{if(current()){close();doMove(m)}else{$l('lsc').replaceChildren();say(tr('The position changed. Tap Speak again.'))}});
  }
  button(tr('Say it again'),listen);
 }
 function begin(){
  panel.hidden=false;want=false;$l('lsc').replaceChildren();
  if(st.st==='ready')return listen();
  if(st.st==='unsupported'){say(st.why);return}
  if(st.st==='downloading'||st.st==='unpacking'){want=true;progress();return}
  say(st.st==='failed'&&st.why?st.why:tr('Voice moves need a one-time download. It listens on your phone and works offline afterwards.'));
  button(tr('Download ({size})',{size:MB(st.download)}),ask);
 }
 function ask(){
  Heavy.ask(tr('Download voice moves?'),tr('It is a download of about {size}, and takes about {disk} on your phone. Use Wi-Fi if your mobile data is limited.',{size:MB(st.download),disk:MB(st.disk)}),tr('Download'))
   .then(ok=>{if(ok){want=true;NA.listenDownload();say(tr('Starting…'));$l('lsc').replaceChildren()}});
 }
 function progress(){
  say(st.st==='unpacking'?tr('Unpacking…'):tr('Downloading: {done} of {total}',{done:MB(st.done),total:MB(st.total||st.download)}));
  $l('lsc').replaceChildren();button(tr('Cancel download'),()=>{want=false;NA.listenCancel()});
 }
 function settings(){del.hidden=!st.size||st.st==='downloading'||st.st==='unpacking';del.textContent=tr('Remove the voice moves download ({size})',{size:MB(st.size)})}

 window.__listen=(type,data)=>{
  let d;try{d=JSON.parse(data)}catch(e){return}
  if(type==='state'){
   const was=st.st;st=d;settings();
   if(!open())return;
   if(st.st==='downloading'||st.st==='unpacking')progress();
   else if(st.st==='failed')begin();
   else if(st.st==='ready'&&was!=='ready'&&want){want=false;$l('lsc').replaceChildren();say(tr('Ready.'));button(tr('Speak a move'),listen)}
   else if(st.st==='none'&&was!=='none')begin();
   return;
  }
  if(!listening||d.id!==id)return;
  if(type==='listening')say(tr('Listening… say your move in English, for example “knight f three”.'));
  else if(type==='result')heard(d.texts);
  else if(type==='error')failed(d.why==='permission'?tr('The microphone permission is needed to hear your move. You can allow it in the phone’s settings for this app.')
   :d.why==='mic'?tr('The microphone is not available. Another app may be using it.'):tr('Voice moves could not start on this phone.')+' ('+d.why+')');
 };
 mic.onclick=()=>{if(open()){close();return}NA.listenState();begin()};
 $l('lsx').onclick=close;
 del.onclick=()=>NA.listenDelete();
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible'&&listening){stop();say(tr('Stopped listening.'));$l('lsc').replaceChildren();button(tr('Speak a move'),listen)}});
 const back=window.__back;
 window.__back=()=>{if(open()&&!(typeof Heavy!=='undefined'&&Heavy.open)&&!document.documentElement.classList.contains('nav')){close();return true}return back?back():false};
 /* a panel left open must not offer moves of a position that is gone */
 setInterval(()=>{if(open()&&map&&pos!==s){close()}},500);
 NA.listenState();
})();
