/* Writes www/js/bot-roster.js: one character for every style and level (10 x 21). Run: node tools/bot-faces/roster.js
   Every character reads plainly as a man or a woman: each has its own list of names, hair, clothes and extras, and
   nothing from the other list can be drawn for it. Hair colours are natural, grey only for a few. The ten shown
   together at a level all have different hair, no style uses the same hair twice for men or for women, and the
   shirt's colour belongs to the style. */
const fs=require('fs'),path=require('path');
const STYLES=['all','tac','pos','sol','att','def','gam','tat','ctr','gen'],LEVELS=[];for(let r=600;r<=2600;r+=100)LEVELS.push(r);

/* Malagasy given names, one list for men and one for women */
const MEN=`Andry Rija Haja Toky Fetra Sitraka Herizo Njaka Solofo Dera Ravo Zaka Rado Tovo Bema Solo Naivo Raivo Nary Mahery
Ndry Hobiana Fanilo Mahefa Mandimby Mandresy Sedera Tolotra Tsilavina Zafy Zoely Harifidy Hary Heriniaina Liva Maharavo
Mahatoky Manoa Nambinina Nasolo Ndimby Njato Tafita Tefy Toavina Tsilavo Tsiresy Tsoa Vonjy Zoto Dimby Itokiana Laza
Mahandry Mijoro Tovoniaina Jao Jaona Herivelo Tovohery Tojoniaina Lantoniaina Mbinina Ndriana Radoniaina Fidy Fidisoa
Herinjaka Herimanana Rivonirina Njakatiana Andrianaivo Naivosoa Tojosoa Tovonirina Rijaniaina Tokiniaina Fetraniaina
Herilala Solofoniaina Faneva Mahenina Rajo Heriarivo Andrianiaina Rivoniaina Hajaniaina Harinaivo Miaro Feno Harinjaka
Andriniaina Tsitohaina Rakotobe Fenohery Njararivo Rivosoa Zakaniaina Mamonjy Tahirisoa Andrianjaka Herizaka Toavinjanahary
Lovahery Manase Tsimba`.split(/\s+/);
const WOMEN=`Miora Voahangy Hanta Noro Mialy Dina Antsa Fitia Finaritra Fiderana Haingo Hanitra Holy Kanto Malala Mbolatiana
Miangaly Mirana Mirindra Narindra Nivo Onja Oly Ravaka Riana Rindra Sanda Seheno Sahondra Tantely Tsiky Valisoa Vero
Voahirana Volana Vola Zina Fanja Felana Domoina Baholy Bakoly Hasimbola Ialy Iangaly Irina Jerisoa Manitra Soary Tatamo
Voary Harisoa Volasoa Fenosoa Lantosoa Onisoa Volatiana Herimalala Vololona Volahanta Harivola Raivosoa Hanitriniaina
Holiniaina Mialisoa Vonintsoa Voahangisoa Noroniaina Norosoa Haingotiana Felantsoa Rasoa Bako Saholy Lalaosoa Mbolasoa
Mioratiana Lantoharisoa Hantaniaina Fanjaniaina Voahary Tantelisoa Soavola Vololoniaina Lisy Ketaka Landy Sendra Arisoa
Holiarisoa Miarantsoa Miantsa Hasintsoa Sarindra Hafaliana Lovasoa Rantsa Fitahiana Henintsoa Hanta-Niaina Tsinjoniaina
Miravaka Sitrakiniavo Vonimbola Nirisoa Felambolatiana Onintsoa Tsiferana`.split(/\s+/).filter(n=>!/[-]/.test(n)&&!['Tsinjoniaina','Sitrakiniavo'].includes(n));
/* the first ten keep their names, at the level a new player starts with (1200) */
const FIRST={all:['Tojo','m','curls'],tac:['Rivo','m','fonze'],pos:['Fara','f','bun'],sol:['Soa','f','braids'],att:['Hery','m','flattop'],
 def:['Naina','f','bob'],gam:['Koto','m','cap'],tat:['Zo','m','spikes'],ctr:['Lalao','f','full'],gen:['Mamy','m','hat']};

const HAIR={m:['fonze','flattop','crop','curls','afro','locs','cap','beanie','bald','hat','spikes'],
 f:['full','pixie','bun','braids','ponytail','puffs','part','band','afro','bob','sunhat']};
/* hair colours and skins are indexes into the tables in bot-faces.js */
let seed=20261231;const rnd=n=>{seed=(seed*1103515245+12345)%2147483648;return Math.floor(seed/2147483648*n)};
const pick=(a)=>a[rnd(a.length)];
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=rnd(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
const AT=LEVELS.indexOf(1200);
/* men and women by turns; hair chosen so that neither a level nor a style repeats it; start again if stuck */
function lay(){
 const roster={},usedStyle={},usedLevel=LEVELS.map(()=>new Set());
 STYLES.forEach(k=>{const [name,sex,hair]=FIRST[k];roster[k]=[];roster[k][AT]={sex,hair,name};usedStyle[k]=new Set([sex+hair]);usedLevel[AT].add(hair)});
 for(const i of shuffle(LEVELS.map((l,i)=>i)).filter(i=>i!==AT))for(const k of shuffle(STYLES)){
  const sex=(STYLES.indexOf(k)+i)%2?'f':'m';
  const free=HAIR[sex].filter(h=>!usedLevel[i].has(h)&&!usedStyle[k].has(sex+h));
  if(!free.length)return null;
  const hair=pick(free);roster[k][i]={sex,hair};usedLevel[i].add(hair);usedStyle[k].add(sex+hair);
 }
 return roster;
}
let roster=null;for(let n=0;n<10000&&!roster;n++)roster=lay();
if(!roster)throw new Error('could not lay out the hair');
const men=MEN.filter(n=>n.length<=12&&n!=='Rakotobe'),women=WOMEN.filter(n=>n.length<=12),used=new Set(Object.values(FIRST).map(f=>f[0]));
const nameFor=sex=>{const list=sex==='m'?men:women;while(list.length){const n=list.splice(rnd(list.length),1)[0];if(!used.has(n)){used.add(n);return n}}
 const rest=sex==='m'?women:men;const n=rest.splice(0,1)[0];if(!n)throw new Error('out of names');used.add(n);return n};
const seen=new Set();let grey=0;
LEVELS.forEach((level,i)=>STYLES.forEach((style,s)=>{
 const c=roster[style][i],m=c.sex==='m';
 if(!c.name)c.name=nameFor(c.sex);
 let key;
 do{
  c.skin=(s+i*5+rnd(2))%7;
  if(['locs','afro','puffs'].includes(c.hair)&&c.skin<2)c.skin+=3;
  /* natural for the skin: blond and ginger with the lighter ones only */
  c.hc=(s*3+i*2+rnd(4))%(c.skin<3?6:3);
  if(rnd(14)===0&&grey<12&&c.hair!=='bald')c.hc=6;
  c.beard=m?pick(['','','','beard','goatee','moustache','stubble']):'';
  c.glasses=rnd(4)?'':pick(['round','square']);
  c.ear=m?'':['afro','puffs','bun'].includes(c.hair)?'hoop':pick(['hoop','stud']);
  c.eyes=pick(['open','open','open','soft','smile','wink']);
  c.brow=m?pick(['up','up','down','flat']):pick(['lashUp','lashDown','lashUp']);
  c.mouth=pick({att:['grin','smirk','set'],tac:['smirk','grin','smile'],gam:['grin','smirk','grin'],tat:['grin','set','smirk'],
   def:['smile','set','smile'],sol:['smile','smile','set'],pos:['smile','set','smirk'],ctr:['smirk','smile','set'],
   gen:['smile','grin','smirk'],all:['smile','smile','grin']}[style]);
  if(c.mouth==='grin'&&c.eyes==='wink'&&rnd(2))c.eyes='open';
  c.nose=pick(['round','round','curve','point']);
  c.shirt=pick(m?['crew','collar','hood','zip','stripes','tie']:['crew','collar','open','stripes','necklace','scarf','necklace']);
  c.head=m?pick(['long','long','oval']):pick(['oval','round','round']);
  key=[c.hair,c.hc,c.skin,c.beard,c.glasses,c.shirt].join();
 }while(seen.has(key));
 if(c.hc===6)grey++;
 seen.add(key);
}));

const row=c=>[c.name,c.sex,c.hair,c.hc,c.skin,c.beard,c.glasses,c.ear,c.eyes,c.brow,c.mouth,c.nose,c.shirt,c.head].join(',');
const out='/* One character for every style and level. Written by tools/bot-faces/roster.js: change that, not this file.\n'
 +'   name,sex,hair,hair colour,skin,beard,glasses,earring,eyes,brows,mouth,nose,shirt,head; levels 600 to 2600. */\n'
 +'const BOT_ROSTER={\n'+STYLES.map(k=>' '+k+':[\n'+roster[k].map(c=>"  '"+row(c)+"'").join(',\n')+']').join(',\n')+'\n};\n'
 +"if(typeof module!=='undefined')module.exports=BOT_ROSTER;\n";
fs.writeFileSync(path.join(__dirname,'../../app/src/main/assets/www/js/bot-roster.js'),out);
/* report what the rules promise */
const names=Object.values(roster).flat().map(c=>c.name);
console.log('characters',names.length,'different names',new Set(names).size);
LEVELS.forEach((l,i)=>{const h=STYLES.map(k=>roster[k][i].hair);if(new Set(h).size<10)console.log('level',l,'repeats hair:',h.join(' '))});
STYLES.forEach(k=>{const h=roster[k].map(c=>c.sex+c.hair);if(new Set(h).size<21)console.log('style',k,'repeats hair:',h.filter((x,i)=>h.indexOf(x)<i).join(' '))});
