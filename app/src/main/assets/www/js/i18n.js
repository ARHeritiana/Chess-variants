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
 /* The rest of the names, built from their parts. Adjectives are [masculine, feminine]; `after` ones close the French
    name ("variante Bernstein fermée"), the others follow the noun ("attaque polonaise"). Names of people and places stay.
    A part holding an English word that is not listed here is left as it is, rather than half translated. */
 const ORIGIN={Polish:['polonais','polonaise'],Dutch:['hollandais','hollandaise'],English:['anglais','anglaise'],French:['français','française'],
  Sicilian:['sicilien','sicilienne'],Spanish:['espagnol','espagnole'],Italian:['italien','italienne'],Russian:['russe','russe'],Hungarian:['hongrois','hongroise'],
  Chinese:['chinois','chinoise'],Indian:['indien','indienne'],Scandinavian:['scandinave','scandinave'],Norwegian:['norvégien','norvégienne'],
  Mexican:['mexicain','mexicaine'],Argentine:['argentin','argentine'],Swiss:['suisse','suisse'],Scotch:['écossais','écossaise'],Berlin:['berlinois','berlinoise'],
  Vienna:['viennois','viennoise'],Austrian:['autrichien','autrichienne'],Catalan:['catalan','catalane'],Slav:['slave','slave'],
  Portuguese:['portugais','portugaise'],German:['allemand','allemande'],American:['américain','américaine'],Lithuanian:['lituanien','lituanienne'],
  Baltic:['balte','balte'],Czech:['tchèque','tchèque'],Yugoslav:['yougoslave','yougoslave'],Ukrainian:['ukrainien','ukrainienne'],Siberian:['sibérien','sibérienne']};
 const AFTER={Modern:['moderne','moderne'],Classical:['classique','classique'],Closed:['fermé','fermée'],Open:['ouvert','ouverte'],Symmetrical:['symétrique','symétrique'],
  Old:['ancien','ancienne'],Traditional:['traditionnel','traditionnelle'],Accelerated:['accéléré','accélérée'],Normal:['normal','normale'],Flexible:['flexible','flexible'],
  Quiet:['tranquille','tranquille'],Sharp:['tranchant','tranchante'],Short:['court','courte'],Long:['long','longue'],Improved:['amélioré','améliorée'],
  Standard:['standard','standard'],Delayed:['différé','différée'],Deferred:['différé','différée'],Reversed:['inversé','inversée'],Accepted:['accepté','acceptée'],
  Declined:['refusé','refusée'],Central:['central','centrale'],Immediate:['immédiat','immédiate']};
 /* whole phrases, said the French way: [words, feminine] for a noun; after a kind they read "variante des deux cavaliers" */
 const PHRASE={'Two Knights':'des deux cavaliers','Three Knights':'des trois cavaliers','Four Knights':'des quatre cavaliers','Two Pawns':'des deux pions',
  'Three Pawns':'des trois pions','Three Pawn':'des trois pions','Four Pawns':'des quatre pions','Six Pawns':'des six pions','Poisoned Pawn':'du pion empoisonné',
  'King\u2019s Knight':'du cavalier roi','Queen\u2019s Knight':'du cavalier dame','King\u2019s Bishop':'du fou roi','Exchange':'d\u2019échange','Advance':'d\u2019avance',
  'Fianchetto':'du fianchetto','Double Fianchetto':'du double fianchetto','Queen Fianchetto':'du fianchetto dame','Queenside Fianchetto':'du fianchetto à l\u2019aile dame',
  'Bishop\u2019s':'du fou','London':'de Londres','Paris':'de Paris','Moscow':'de Moscou','Warsaw':'de Varsovie','Center':'du centre','Wing':'de l\u2019aile','Endgame':'de la finale','King\u2019s Indian':['est-indien','est-indienne'],'Queen\u2019s Indian':['ouest-indien','ouest-indienne'],
  'Old Indian':['vieille-indienne','vieille-indienne']};
 const NOUN={Counterattack:['contre-attaque',1],Invitation:['invitation',1],Transfer:['transfert',0],Hybrid:['hybride',0],'Move Order':['ordre de coups',0]};
 const SACRIFICE={Bishop:'du fou',Knight:'du cavalier',Pawn:'de pion','Double Pawn':'de deux pions','Delayed Bishop':'du fou différé'};
 const KINDS={Variation:['variante',1],Attack:['attaque',1],Defense:['défense',1],Gambit:['gambit',0],Countergambit:['contre-gambit',0],System:['système',0],Line:['ligne',1],Formation:['formation',1],Opening:['ouverture',1],Trap:['piège',0]};
 const ENGLISH=/^(with|and|of|the|.*['\u2019]s|Attack|Defense|Gambit|Pawns?|Knights?|Bishop|King|Queen|Queenside|Kingside|Center|Central|Wing|Exchange|Sacrifice|Invitation|Two|Three|Four|Six|Double|Full|New|Main|Poisoned|Fianchetto|Endgame|Advance|Early|Check|Swap|Walk|Tour|Return|Grab|Push|Pass|Storm|Storming|Clamp|Head|March|Castling|Retreat|Extended|Small|Big|Wayward|Holding|Fully|Rooks|Bouncing|Prickly|Drunken|Duck|Lesser|Rare|Development|Deviations|Offer|Break|Line|Wall|Whip|Monster|Move|Order|System|Variations?|Defenses|West|East|Cheese|Defensive|Beginner|Arctic|Cavalry|Mustang|Penguin|Porcupine|Snake|Hippopotamus|Shy|Crab|Hay|Meadow|Hawk|Snail|Cormorant|Lizard|Mosquito|Unicorn|Wind|Woodchuck|Squirrel|Elbow|Shuffle|Wuss|Correspondence|Refutation|Falcon|Paleface|Raptor|Edge|Aged|Potato|Walrus|Clam|Corkscrew|Liver|Jaw|Claw|Lion|Hillbilly|Scorpion|Apocalypse|Goblin|Whale|Folly|Trap|Gambits|Accepted|Declined|First|Second|Third|Slow|Wild|Forcing|Moody|Compromised|Original|Forgotten|Primitive|Dynamic|Fluid|Symmetric|Transpositional|Inner|Positional|Provincial|Mad|Dog|Toilet|Fingerslip|Outflank|Battery|Flank|Counterthrust|Blockade|Chameleon|Cook|Burn)$/;
 const PREFIX={Anglo:'anglo',Franco:'franco',Nimzo:'nimzo',Batavo:'batavo',Neo:'néo',Semi:'semi',Pseudo:'pseudo',Anti:'anti',Ultra:'ultra'},COMPOUND=/^(Anglo|Franco|Nimzo|Batavo|Neo|Semi|Pseudo|Anti|Ultra)-(.+)$/;
 /* the words after the kind: "Reversed Modern" + défense -> "moderne inversée"; null when a word is not known */
 function qualify(x,f){
  if(!x)return'';
  if(PHRASE[x])return Array.isArray(PHRASE[x])?PHRASE[x][f]:PHRASE[x];
  const first=[],names=[],last=[],words=x.split(' ');let m;
  for(let i=0;i<words.length;i++){
   const two=words[i]+' '+(words[i+1]||''),w=words[i];
   if(PHRASE[two]&&words[i+1]){const v=PHRASE[two];first.push(Array.isArray(v)?v[f]:v);i++}
   else if(ORIGIN[w])first.push(ORIGIN[w][f]);
   else if(AFTER[w])last.unshift(AFTER[w][f]);
   else if(/^[KQRBN][a-h]?[1-8]?x?[a-h][1-8]$/.test(w))names.push(san(w));/* a move in a name */
   else if((m=COMPOUND.exec(w))&&(ORIGIN[m[2]]||AFTER[m[2]]))(ORIGIN[m[2]]?first:last).push(PREFIX[m[1]]+'-'+(ORIGIN[m[2]]||AFTER[m[2]])[f]);
   else if(PHRASE[w]&&words.length>1)first.push(Array.isArray(PHRASE[w])?PHRASE[w][f]:PHRASE[w]);
   else if(ENGLISH.test(w.replace(/\u2019s$/,''))&&!/^(Anti|Neo|Pseudo|Semi)-/.test(w))return null;
   else if(w.includes('-')&&!/-[a-h1-8]/.test(w)&&w.split('-').some(x=>ORIGIN[x]||AFTER[x]||ENGLISH.test(x)))return null;
   else names.push(w.replace(/\u2019s$/,''));
  }
  return[...first,...names,...last].join(' ');
 }
 function part(p){
  if(typeof PART_FR!=='undefined'&&Object.prototype.hasOwnProperty.call(PART_FR,p))return PART_FR[p];
  if(WORD[p])return WORD[p];
  const q=p.replace(/'/g,'\u2019');let m;
  if((m=/^with (.+)$/.exec(q)))return/^[KQRBNa-h0-9x+ .]+( and [KQRBNa-h0-9x+.]+)*$/.test(m[1])?'avec '+san(m[1]).replace(/ and /g,' et '):p;
  const end=(a,f)=>a+(f?'e':'');
  if((m=/^(.+) (Variation|Attack|Defense|Gambit|Countergambit|System|Line|Formation|Opening|Trap)( Accepted| Declined| Deferred)?$/.exec(q))){
   const[k,f]=KINDS[m[2]],x=qualify(m[1],f);
   if(x!==null)return k+' '+x+(m[3]===' Deferred'?' '+end('différé',f):m[3]?' ('+end(m[3]===' Accepted'?'accepté':'refusé',f)+')':'');
   return p;
  }
  if((m=/^(.+) Sacrifice$/.exec(q))){
   if(SACRIFICE[m[1]])return'sacrifice '+SACRIFICE[m[1]];
   const x=qualify(m[1],0);return x===null?p:'sacrifice '+x;
  }
  if((m=/^(.+) (Counterattack|Invitation|Transfer|Hybrid|Move Order)( Accepted| Declined)?$/.exec(q))){
   const[k,f]=NOUN[m[2]],x=qualify(m[1],f);
   return x===null?p:k+' '+x+(m[3]?' ('+end(m[3]===' Accepted'?'accepté':'refusé',f)+')':'');
  }
  if((m=/^(.+) (Deferred|Accepted|Declined)$/.exec(q))){
   const t=part(m[1].replace(/\u2019/g,'\'')),f=/^(variante|attaque|défense|ligne|formation|ouverture)\b/.test(t)?1:0;
   return t===m[1].replace(/\u2019/g,'\'')&&ENGLISH.test(m[1].split(' ').pop())?p:t+' '+end(AFTER[m[2]][0],f);
  }
  if((m=/^Reversed (.+)$/.exec(q))){const he=/^(Dragon|Rat)$/.test(m[1]),x=qualify(m[1],he?0:1);return x===null?p:x+(he?' inversé':' inversée')}
  return p;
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
  [/ is thinking…$/,' réfléchit…'],[/^The bot could not load — using the built-in engine/,'Le robot n’a pas pu se charger : moteur intégré utilisé'],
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
