/* Languages: English and French.
   Text in the code and in the data files stays in English. tr() looks a sentence up in the French tables (js/fr-*.js),
   keyed by the English sentence itself, so a sentence with no translation yet still shows, in English; {name} in it is
   filled from vars. The language follows the phone unless the setting says otherwise (cos_lang: auto, en, fr); changing
   it reloads the app. Moves are kept in English notation inside the app (PGN, engines, storage) and turned into French
   notation (R D T F C) only when shown, with I18N.san().
   Loaded before every other script. tools/app-tests/french.js checks the tables against the data files. */
const I18N=(()=>{
 const KEY='cos_lang',D=Object.create(null);
 const read=()=>{try{const v=localStorage.getItem(KEY);return v==='en'||v==='fr'?v:'auto'}catch(e){return'auto'}};
 const phone=()=>{try{const n=typeof navigator==='object'&&navigator,l=n&&(n.languages&&n.languages[0]||n.language)||'';return/^fr\b/i.test(l)?'fr':'en'}catch(e){return'en'}};
 const choice=read(),lang=choice==='auto'?phone():choice,fr=lang==='fr';
 const fill=(s,v)=>v?s.replace(/\{(\w+)\}/g,(m,k)=>v[k]!==undefined?v[k]:m):s;
 const tr=(s,v)=>fill(fr&&D[s]!==undefined?D[s]:s,v);
 /* K Q R B N → roi, dame, tour, fou, cavalier. Only the piece letters: files are lower case and castling is written O-O. */
 const PIECE={K:'R',Q:'D',R:'T',B:'F',N:'C'};
 const san=s=>fr?String(s).replace(/[KQRBN]/g,c=>PIECE[c]):s;
 /* an opening's name as shown: "Family: Variation, Sub-variation". The book and saved data keep the English name.
    A line with no name is its moves. */
 const KIND={Variation:'variante',Attack:'attaque',Defense:'défense',Gambit:'gambit',Countergambit:'contre-gambit',System:'système',Line:'ligne',Formation:'formation',Opening:'ouverture',Trap:'piège'};
 const WORD={'Main Line':'ligne principale','Exchange Variation':'variante d’échange','Advance Variation':'variante d’avance','Classical Variation':'variante classique',
  'Modern Variation':'variante moderne','Closed Variation':'variante fermée','Open Variation':'variante ouverte','Symmetrical Variation':'variante symétrique','Closed':'fermée','Open':'ouverte',
  'Accepted':'accepté','Declined':'refusé','Classical':'classique','Modern':'moderne','Normal Variation':'variante normale','Orthodox Variation':'variante orthodoxe',
  'Exchange':'échange','Fianchetto Variation':'variante du fianchetto','Two Knights Variation':'variante des deux cavaliers','Two Knights Defense':'défense des deux cavaliers',
  'Four Knights Variation':'variante des quatre cavaliers','Berlin Defense':'défense berlinoise','King\'s Knight Variation':'variante du cavalier roi','Dragon Variation':'variante du Dragon',
  'Modern Attack':'attaque moderne','English Attack':'attaque anglaise','Classical Attack':'attaque classique','Main Variation':'variante principale','Scotch Gambit':'gambit écossais','Fool\'s Mate':'mat du lion','Scholar\'s Mate':'coup du berger'};
 function part(p){
  if(WORD[p])return WORD[p];
  const m=/^(.+) (Variation|Attack|Defense|Gambit|Countergambit|System|Line|Formation|Opening|Trap)( Accepted| Declined)?$/.exec(p);
  return m?KIND[m[2]]+' '+m[1].replace(/['’]s$/,'')+(m[3]?m[3]===' Accepted'?' (acceptée)':' (refusée)':''):p;
 }
 function opening(name){
  if(!fr||!name)return name;
  if(/^\d+\./.test(name))return san(name);
  const i=name.indexOf(': '),fam=i<0?name:name.slice(0,i),rest=i<0?'':name.slice(i+2),
   F=typeof OPENING_FR!=='undefined'&&OPENING_FR[fam]||fam;
  return rest?F+' : '+rest.split(', ').map(part).join(', '):F;
 }
 /* Game results and status lines are made and stored in English (PGN results and the voice read them); this puts one
    into French when it is shown. */
 const LABELS=[
  [/^White to move/,'Aux Blancs de jouer'],[/^Black to move/,'Aux Noirs de jouer'],[/ \(check\)/,' (échec)'],
  [/^Checkmate — /,'Échec et mat — '],[/^Stalemate — draw/,'Pat — nulle'],[/^Draw — /,'Nulle — '],[/^Draw by /,'Nulle : '],[/ \(claimed\)/,' (réclamée)'],
  [/insufficient material/,'matériel insuffisant'],[/fivefold repetition/,'quintuple répétition'],[/seventy-five-move rule/,'règle des 75 coups'],
  [/threefold repetition/,'triple répétition'],[/fifty-move rule/,'règle des 50 coups'],[/\bagreement\b/,'accord mutuel'],
  [/\bWhite resigns/,'les Blancs abandonnent'],[/\bBlack resigns/,'les Noirs abandonnent'],
  [/\bWhite ran out of time/,'les Blancs ont dépassé le temps'],[/\bBlack ran out of time/,'les Noirs ont dépassé le temps'],
  [/\bWhite wins/,'les Blancs gagnent'],[/\bBlack wins/,'les Noirs gagnent'],[/^Draw$/,'Nulle'],
  [/ — imported game$/,' — partie importée'],[/^Imported game$/,'Partie importée'],[/^Two players$/,'Deux joueurs'],[/^Other device$/,'Autre appareil'],
  [/^Built-in engine \((\d+) s\)/,'Moteur intégré ($1 s)'],[/^Built-in (\d+) s$/,'Intégré $1 s'],
  [/ · waiting for the other device$/,' · en attente de l’autre appareil'],[/ · waiting for (.*)$/,' · en attente de $1'],
  [/^Computer is thinking…/,'L’ordinateur réfléchit…'],[/^(Maia \d+|Stockfish) is thinking…/,'$1 réfléchit…'],
  [/^Maia could not load — using the built-in engine/,'Maia n’a pas pu se charger : moteur intégré utilisé'],
  [/^Stockfish could not start — using the built-in engine/,'Stockfish n’a pas pu démarrer : moteur intégré utilisé'],
  [/^Choose a promotion piece$/,'Choisissez la pièce de promotion']
 ];
 function label(t){
  if(!fr||!t)return t;
  const out=LABELS.reduce((x,[re,to])=>x.replace(re,to),String(t));
  return out.charAt(0).toUpperCase()+out.slice(1);
 }
 /* static page text: text nodes and labelling attributes whose whole English wording is in the tables */
 const ATTRS=['aria-label','title','placeholder','data-l','alt'];
 function dom(root){
  if(!fr||!root)return;
  const one=el=>{
   if(el.nodeType===3){const raw=el.nodeValue,k=raw.replace(/\s+/g,' ').trim();if(k&&D[k]!==undefined)el.nodeValue=raw.match(/^\s*/)[0]+D[k]+raw.match(/\s*$/)[0];return}
   if(el.nodeType!==1||el.tagName==='SCRIPT'||el.tagName==='STYLE'||el.tagName==='TEXTAREA'&&!el.placeholder)return;
   for(const a of ATTRS){const v=el.getAttribute(a);if(v&&D[v]!==undefined)el.setAttribute(a,D[v])}
   for(const c of el.childNodes)one(c);
  };
  one(root);
 }
 /* a part of the page that is rebuilt from HTML strings: translate the fixed wording of whatever is added to it */
 function watch(el){
  if(!fr||!el||typeof MutationObserver!=='function')return;
  dom(el);new MutationObserver(l=>{for(const m of l)for(const n of m.addedNodes)dom(n)}).observe(el,{childList:true,subtree:true});
 }
 /* the page: its static text, and the language setting (Settings > Appearance) */
 function page(){
  document.documentElement.lang=lang;dom(document.body);
  const h=document.getElementById('lg');if(!h)return;
  for(const b of h.querySelectorAll('button')){const on=b.dataset.v===choice;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)}
  h.addEventListener('click',e=>{const b=e.target.closest('button');if(b&&b.dataset.v&&b.dataset.v!==choice)set(b.dataset.v)});
 }
 /* 'auto', 'en' or 'fr' */
 /* The page starts again in the new language, on Settings (start.js). In the Android app the app itself loads it
    (MainActivity.reload): Android's WebView may refuse a reload that the page asks for itself. */
 function set(v){
  try{v==='auto'?localStorage.removeItem(KEY):localStorage.setItem(KEY,v);localStorage.setItem('cos_back','set')}catch(e){}
  const N=typeof NativeApp==='object'&&NativeApp;
  if(N&&typeof N.reload==='function'){try{N.lanLeave()}catch(e){}N.reload()}else location.reload();
 }
 try{if(typeof document==='object'&&document.addEventListener)document.addEventListener('DOMContentLoaded',page)}catch(e){}
 return{
  lang,choice,fr,
  /* the locale for numbers and dates */
  locale:fr?'fr-FR':'en-GB',
  add(o){for(const k in o)D[k]=o[k]},
  has:s=>D[s]!==undefined,
  tr,
  /* one or many of something ({n}); French counts 0 and 1 as singular */
  tn:(n,one,many,v)=>tr((fr?Math.abs(n)<2:n===1)?one:many,{n,...v}),
  san,dom,watch,set,opening,label
 };
})();
const tr=I18N.tr;
