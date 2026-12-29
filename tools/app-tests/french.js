/* French (js/i18n.js and the fr-*.js tables): every lesson, drill, opening note and plan has a French wording with the same
   markup, moves are written R D T F C, and the review comments come out in French. node tools/app-tests/french.js */
const vm=require('vm'),fs=require('fs');
const W=require('path').join(__dirname,'../../app/src/main/assets/www/js/');
let n=0,bad=0;const ok=(name,v,got)=>{n++;if(!v){bad++;console.error('FAIL '+name+(got===undefined?'':'  → '+JSON.stringify(got)))}};
function page(phone,stored){
 const store=stored?{cos_lang:stored}:{};
 const c=vm.createContext({navigator:{language:phone,languages:[phone]},localStorage:{getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}}});
 for(const f of['i18n.js','fr-explain.js','fr-lessons.js','fr-openings.js','learn-data.js','openings-notes.js','openings-plans.js'])vm.runInContext(fs.readFileSync(W+f,'utf8'),c,{filename:f});
 return x=>vm.runInContext(x,c);
}
ok('follows a French phone',page('fr-FR')('I18N.lang')==='fr');
ok('follows an English phone',page('en-US')('I18N.lang')==='en');
ok('the setting wins over the phone',page('fr-FR','en')('I18N.lang')==='en'&&page('en-US','fr')('I18N.lang')==='fr');
const en=page('en-US'),fr=page('fr-FR');
ok('English is left as it is',en("tr('Castling')")==='Castling'&&en("I18N.san('Nxf7+')")==='Nxf7+');
ok('French notation',fr("['Nxf7+','Qh5','Rxb1','Bb5','Ke2','O-O-O','e8=Q#','exd5'].map(I18N.san).join(' ')")==='Cxf7+ Dh5 Txb1 Fb5 Re2 O-O-O e8=D# exd5');
ok('0 and 1 are singular in French',fr("I18N.tn(0,'{n} move','{n} moves')+I18N.tn(1,'{n} move','{n} moves')+I18N.tn(2,'{n} move','{n} moves')")==='0 move1 move2 moves'
 &&en("I18N.tn(0,'{n} move','{n} moves')")==='0 moves');

/* every sentence of the content files */
const texts=JSON.parse(fr(`(()=>{const o=[],add=s=>{if(s)o.push(s)};
 for(const l of LEARN.lessons){add(l.title);for(const s of l.steps){add(s.t);add(s.done);add(s.wrong);for(const k in s.no||{})add(s.no[k])}}
 for(const d of LEARN.drills){add(d.title);add(d.t);add(d.tip)}
 Object.values(OPEN_NOTES).forEach(add);for(const p of Object.values(OPEN_PLANS)){add(p.w);add(p.b)}
 return JSON.stringify([...new Set(o)])})()`));
const has=fr('I18N.has'),tr=fr('tr');
const count=(s,re)=>(s.match(re)||[]).length;
for(const s of texts){
 ok('has French: '+s.slice(0,70),has(s));
 const f=tr(s);
 ok('same bold and lists: '+s.slice(0,70),count(f,/\*\*/g)===count(s,/\*\*/g)&&count(f,/\n/g)===count(s,/\n/g)&&count(f,/\n- /g)===count(s,/\n- /g),f);
 /* a move left in English notation: a piece letter followed by a square (B, N, K and Q are not French piece letters) */
 ok('no English notation: '+s.slice(0,70),!/(^|[^A-Za-zÀ-ÿ])[KQN]x?[a-h]?x?[a-h][1-8]/.test(f)&&!/(^|[^A-Za-zÀ-ÿ])B[a-h]?x?[a-h][1-8]/.test(f),f);
}

/* the review comments: every wording of every finding fills in completely */
const x=fr('EXPLAIN_FR');
const E=(()=>{const c=vm.createContext({navigator:{language:'fr'},localStorage:{getItem:()=>null},mode:'flat',captured:()=>null});
 for(const f of['i18n.js','fr-explain.js','explain.js'])vm.runInContext(fs.readFileSync(W+f,'utf8'),c,{filename:f});
 return v=>vm.runInContext(v,c)})();
const text=E('Explain.text');
const kinds=[['hang',{}],['leave',{}],['cheap',{}],['pawn',{a:'pawn'}],['free',{side:'miss'}],['recapture',{side:'miss'}],['winning',{side:'miss'}],
 ...['mate','fork','pin','skewer','discovered','discheck','trap','promo','material'].flatMap(k=>[[k,{side:'allow'}],[k,{side:'miss'}]]),['stalemate',{}]];
for(const [kind,o] of kinds)for(const a of['queen','knight'])for(let v=0;v<4;v++)for(const n2 of[1,3]){
 const f={side:'allow',kind,a,b:'rook',on:'e5',moves:['Nxe5'],what:'the exchange',n:n2,...o};
 const s=text(f,null,null,false,{v,who:'White'});
 ok('fills '+kind+' '+f.side,s&&!/[{}]|undefined|\bthe\b|\bYou\b|\bWhite\b/.test(s)&&!/N[a-h]?x?[a-h][1-8]/.test(s),s);
}
for(const p of Object.keys(x.NAMED))for(const side of['miss','allow'])for(const n2 of[1,3]){
 const s=text({side,kind:'mate',pattern:p,n:n2,moves:['Qh7']},null,null,false,{v:0,who:'You'});
 ok('names the '+p+' mate',s&&!/[{}]|undefined/.test(s)&&/Dh7/.test(s),s);
}
ok('a hung rook is feminine',text({side:'allow',kind:'hang',a:'rook',on:'a1',moves:['Bxa1']},null,null,false,{v:2})==='La tour en a1 peut simplement être prise. Fxa1 la prend.',text({side:'allow',kind:'hang',a:'rook',on:'a1',moves:['Bxa1']},null,null,false,{v:2}));
for(let c=0;c<6;c++)for(const alt of['','Cf3']){const s=E('Explain.verdict')(c,1,alt);ok('verdict '+c,s&&!/[{}]|undefined/.test(s),s)}
ok('better move',E('Explain.better')(4,0,'Cf3')==='Il fallait jouer Cf3.');

/* the spoken French: as many wordings of each remark as the English recordings, and moves in words */
{
 const src=fs.readFileSync(W+'voice.js','utf8'),from=src.indexOf('const PIECE_WORDS'),to=src.indexOf('const Voice=');
 const c=vm.createContext({navigator:{language:'fr'},localStorage:{getItem:()=>null}});
 for(const f of['i18n.js','fr-voice.js'])vm.runInContext(fs.readFileSync(W+f,'utf8'),c,{filename:f});
 vm.runInContext(src.slice(from,to),c);
 const EN=JSON.parse(fs.readFileSync(W+'../../../../../../tools/voice/phrases.json','utf8')).lines,FR=vm.runInContext('VBANK_FR.lines',c);
 
 /* every remark, the coach's hint pieces included: both the phone voice's words and the recorded clips come from here */
 ok('the same remarks',Object.keys(EN).sort().join()===Object.keys(FR).sort().join());
 for(const k in EN)ok('as many wordings: '+k,FR[k]&&FR[k].length===EN[k].length,FR[k]);
 const say=vm.runInContext('sanWords',c);
 /* variation names: built from the grammar, or taken whole from PART_FR; names of people stay as they are */
 {
  const o=vm.createContext({navigator:{language:'fr'},localStorage:{getItem:()=>null}});
  for(const f of['i18n.js','fr-names.js','openings-data.js'])vm.runInContext(fs.readFileSync(W+f,'utf8'),o,{filename:f});
  const T=vm.runInContext('I18N.opening',o),part=p=>T('Zz: '+p).split(' : ')[1];
  for(const[en,fr]of[['Najdorf Variation','variante Najdorf'],['Modern Variation','variante moderne'],['Semi-Slav Defense','défense semi-slave'],
   ['Anglo-Dutch Defense','défense anglo-hollandaise'],['Reversed Sicilian','sicilienne inversée'],['Smith-Morra Gambit Accepted','gambit Smith-Morra (accepté)'],
   ['Hippopotamus Attack','attaque de l\u2019hippopotame'],['Double Gambit','double gambit'],['Accelerated Dragon','dragon accéléré'],["Blackmar's Second Gambit",'second gambit Blackmar']])
   ok('variation: '+en,part(en)===fr,part(en));
  const data=vm.runInContext('OPEN_DATA',o),own=vm.runInContext('Object.keys(PART_FR)',o),all=new Set();
  for(const x of data.n)for(const p of(x[2]||'').split(', '))if(p)all.add(p);
  ok('PART_FR has no name the openings no longer use',own.every(k=>all.has(k)),own.filter(k=>!all.has(k)));
  ok('most variation names are in French',[...all].filter(p=>part(p)===p).length<60,[...all].filter(p=>part(p)===p).length);
 }
 /* every clip the app can ask for in French was recorded in every French voice, and nothing else is shipped */
 {
  const bank=vm.runInContext('VBANK_FR',c);
  const want=[];for(const [k,l] of Object.entries(FR))l.forEach((_,i)=>want.push(k+'-'+i));
  for(const p of'KQRBNP')want.push('mv-'+p+'t','mv-'+p+'x');
  for(const f of'abcdefgh')for(const r of'12345678')want.push('sq-'+f+r);
  for(const k of['oo','ooo','check','mate','eq','er','eb','en'])want.push('fx-'+k);
  ok('French voices',Object.keys(bank.voices).join()==='ff_siwis,upmc_jessica,upmc_pierre',Object.keys(bank.voices));
  for(const v of Object.keys(bank.voices)){
   const dir=W+'../voice/'+v+'/',have=fs.readdirSync(dir).filter(f=>f.endsWith('.ogg')).map(f=>f.slice(0,-4));
   ok(v+' clips: all recorded',want.every(x=>have.includes(x)&&fs.statSync(dir+x+'.ogg').size>=300),want.filter(x=>!have.includes(x)).slice(0,5));
   ok(v+' clips: none left over',have.every(x=>want.includes(x)),have.filter(x=>!want.includes(x)).slice(0,5));
   if(v.startsWith('upmc_'))ok(v+' carries its licence',/Attribution-ShareAlike 4\.0/.test(fs.readFileSync(dir+'LICENSE.txt','utf8')));
  }
 }
 for(const [m,w] of[['Nxg4+','Cavalier prend g4, échec'],['e4','e4'],['exd5','Pion prend d5'],['Qh5#','Dame h5, échec et mat'],['O-O','Petit roque'],['O-O-O+','Grand roque, échec'],['e8=Q','e8, promotion en dame']])
  ok('says '+m,say(m)===w,say(m));
}

/* every literal handed to tr() or I18N.tn() in the app has a French entry */
{
 const c=vm.createContext({});const D={};c.I18N={add:o=>Object.assign(D,o)};
 for(const f of['fr-ui.js','fr-lessons.js','fr-openings.js'])vm.runInContext(fs.readFileSync(W+f,'utf8'),c,{filename:f});
 const S="'((?:[^'\\\\\\n]|\\\\.)*)'",missing=[];
 for(const f of fs.readdirSync(W).filter(f=>f.endsWith('.js')&&!f.startsWith('fr-'))){
  const src=fs.readFileSync(W+f,'utf8');
  for(const re of[new RegExp('(?<![A-Za-z0-9_$.])(?:I18N\\.)?tr\\('+S,'g'),new RegExp('I18N\\.tn\\([^\']*?,'+S+','+S,'g')])
   for(const m of src.matchAll(re))for(const g of m.slice(1)){const k=vm.runInNewContext("'"+g+"'");if(D[k]===undefined)missing.push(f+': '+k)}
 }
 ok('every translated sentence has French',!missing.length,missing);
}

console.log(bad?bad+' of '+n+' checks FAILED':n+' checks passed');process.exit(bad?1:0);
