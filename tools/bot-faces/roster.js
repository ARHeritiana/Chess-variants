/* Writes www/js/bot-roster.js: one character for every style and level (10 x 21). Run: node tools/bot-faces/roster.js
   and then tools/bot-faces/art.mjs, which takes from Open Peeps the parts these characters wear.
   The rules (checked again by tools/app-tests/bots.js):
   - every character reads plainly as a man or a woman, with its own list of names and of hair; only men have facial hair;
   - hair colours are natural for the skin, grey only for a few;
   - the ten shown together at a level all have different hair, and no style repeats a man's or a woman's hair;
   - two of the same sex with the same hair differ in at least two of: skin, hair colour, facial hair, expression, glasses;
   - every name is different. */
const fs=require('fs'),path=require('path');
const STYLES=['all','tac','pos','sol','att','def','gam','tat','ctr','gen'],LEVELS=[];for(let r=600;r<=2600;r+=100)LEVELS.push(r);

/* real given names from several countries, spelled as they are usually written */
const MEN=`Adam Adrien Alan Albert Alex Amir André Anthony Antoine Arthur Baptiste Bastien Benjamin Bernard Boris Brian
Bruno Carlos Cédric Charles Clément Daniel David Denis Diego Edgar Edward Elias Émile Éric Ethan Eugène Fabien Félix
Florian Francis Frank Gabriel Gaël George Gérard Gilles Gordon Grégoire Gustavo Hector Henry Hugo Ivan Jacob James
Javier Jean Jérôme Joel Jonas Jorge Joseph Julien Karim Kevin Laurent Léo Liam Louis Lucas Luc Manuel Marc Marcel Marco
Mario Martin Mathieu Matteo Maxime Michael Miguel Nathan Nicolas Noah Nolan Olivier Oscar Pablo Pascal Patrick Paul
Pedro Peter Philippe Pierre Rafael Raymond Rémi René Richard Robert Romain Samuel Simon Stefan Steven Sylvain Théo
Thomas Tobias Victor Vincent William Xavier Yann Yves Andry Haja Toky Rado Njaka Fetra Solofo`.split(/\s+/);
const WOMEN=`Alice Amanda Amélie Amina Amy Ana Andrea Angela Anna Audrey Aurélie Barbara Béatrice Bella Brigitte Carla
Carmen Caroline Catherine Cécile Céline Charlotte Chloé Christine Claire Clara Daniela Delphine Diana Elena Elisa Élise
Ella Emily Emma Estelle Eva Fatima Fiona Florence Gabriela Gisèle Grace Hannah Hélène Inès Irene Isabelle Jade Jane
Jeanne Jessica Joanna Julia Julie Juliette Karen Katia Laura Laure Léa Leïla Lily Linda Lisa Louise Lucia Lucie Lydia
Maëlle Magali Manon Margaux Maria Marie Marine Marion Marta Martine Mathilde Mélanie Mia Michelle Mireille Monica Nadia
Nathalie Nina Noémie Nora Olivia Pauline Rachel Rebecca Rosa Rose Ruth Sabine Sandra Sara Sophie Stella Susan Sylvie
Teresa Valérie Vanessa Victoria Virginie Yasmine Zoé Hanta Voahangy Miora Noro Voahirana Tiana`.split(/\s+/);
/* the ten names the app has had since its first bots, at the level a new player starts with (1200) */
const FIRST={all:['Tojo','m','twists2'],tac:['Rivo','m','pomp'],pos:['Fara','f','bun'],sol:['Soa','f','cornrows2'],att:['Hery','m','flatTop'],
 def:['Naina','f','medium1'],gam:['Koto','m','hatHip'],tat:['Zo','m','twists'],ctr:['Lalao','f','longCurly'],gen:['Mamy','m','hatBeanie']};

/* Open Peeps heads (hair and hats), by whom they read as */
const HAIR={m:['afro','dreads2','flatTop','flatTopLong','grayShort','hatBeanie','hatHip','noHair1','noHair2','noHair3','pomp','shaved1','shaved2','shaved3',
  'short1','short2','short3','short4','short5','twists','twists2'],
 f:['bangs','bangs2','bun','bun2','buns','cornrows','cornrows2','dreads1','grayBun','grayMedium','long','longBangs',
  'longCurly','medium1','medium2','medium3','mediumBangs','mediumBangs2','mediumBangs3','mediumStraight']};
/* heads whose hair takes a colour; the others are drawn black */
const COLOURED=['bangs','cornrows','grayBun','grayMedium','grayShort','mediumBangs2','noHair3','short4'];
const LIGHT=['4a312c','724133','a55728','b58143','d6b370'],DARK=['4a312c','724133'],GREY='e8e1e1';
/* facial hair drawn black goes with black hair; the two drawn in colour go with coloured hair */
const BEARD={black:['chin','full','full2','full3','goatee1','goatee2','moustache5','moustache6','moustache7'],coloured:['full4','moustache9']};
const FACE={all:['smile','calm','explaining','cute','smileTeethGap'],tac:['cheeky','driven','smile','suspicious'],pos:['calm','serious','smile','suspicious'],
 sol:['calm','smile','serious','smileTeethGap'],att:['driven','serious','explaining','suspicious'],def:['calm','smile','cute','serious'],
 gam:['cheeky','explaining','smileTeethGap','cute'],tat:['driven','cheeky','explaining','smile'],ctr:['suspicious','smile','cheeky','calm'],
 gen:['smile','calm','explaining','cute']};

let seed=20270101;const rnd=n=>{seed=(seed*1103515245+12345)%2147483648;return Math.floor(seed/65536)%n};
const pick=a=>a[rnd(a.length)];
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=rnd(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
const AT=LEVELS.indexOf(1200);
/* men and women by turns; hair chosen, least used first, so that neither a level nor a style repeats it */
function lay(){
 const roster={},usedStyle={},usedLevel=LEVELS.map(()=>new Set()),count={};
 STYLES.forEach(k=>{const [name,sex,hair]=FIRST[k];roster[k]=[];roster[k][AT]={sex,hair,name};usedStyle[k]=new Set([sex+hair]);usedLevel[AT].add(hair);count[sex+hair]=(count[sex+hair]||0)+1});
 for(const i of shuffle(LEVELS.map((l,i)=>i)).filter(i=>i!==AT))for(const k of shuffle(STYLES)){
  const sex=(STYLES.indexOf(k)+i)%2?'f':'m';
  const free=HAIR[sex].filter(h=>!usedLevel[i].has(h)&&!usedStyle[k].has(sex+h));
  if(!free.length)return null;
  const low=Math.min(...free.map(h=>count[sex+h]||0)),hair=pick(free.filter(h=>(count[sex+h]||0)<=low+1));
  roster[k][i]={sex,hair};usedLevel[i].add(hair);usedStyle[k].add(sex+hair);count[sex+hair]=(count[sex+hair]||0)+1;
 }
 return roster;
}
let roster=null;for(let n=0;n<10000&&!roster;n++)roster=lay();
if(!roster)throw new Error('could not lay out the hair');

const names={m:shuffle(MEN),f:shuffle(WOMEN)},used=new Set(Object.values(FIRST).map(f=>f[0]));
const nameFor=sex=>{const list=names[sex];while(list.length){const n=list.pop();if(!used.has(n)){used.add(n);return n}}throw new Error('out of names')};

function dress(c,style){
 const coloured=COLOURED.includes(c.hair);
 c.skin=rnd(5);
 c.hc=coloured?pick(c.skin<3?LIGHT:DARK):'';
 c.beard=c.sex==='m'&&rnd(9)<4?pick(coloured?BEARD.coloured:BEARD.black):'';
 c.glasses=rnd(4)?'':pick(['glasses','glasses2','glasses3','glasses5']);
 c.face=pick(FACE[style]);
}
/* how two of the same sex and hair are told apart */
const apart=(a,b)=>[a.skin!==b.skin,a.hc!==b.hc,a.beard!==b.beard,a.face!==b.face,a.glasses!==b.glasses].filter(Boolean).length;
const done=[];let grey=0;
LEVELS.forEach((level,i)=>STYLES.forEach(style=>{
 const c=roster[style][i];
 if(!c.name)c.name=nameFor(c.sex);
 let n=0;
 do{dress(c,style);
  if(c.hc&&!rnd(4)&&grey<10)c.hc=GREY;
  if(++n>5000)throw new Error('cannot tell '+c.name+' apart');
 }while(done.some(o=>o.sex===c.sex&&o.hair===c.hair&&apart(c,o)<2));
 if(c.hc===GREY)grey++;
 done.push(c);
}));

const row=c=>[c.name,c.sex,c.hair,c.face,c.beard,c.glasses,c.skin,c.hc].join(',');
const out='/* One character for every style and level. Written by tools/bot-faces/roster.js: change that, not this file.\n'
 +'   name,sex,head,expression,facial hair,glasses,skin,hair colour (none: black); levels 600 to 2600. */\n'
 +'const BOT_ROSTER={\n'+STYLES.map(k=>' '+k+':[\n'+roster[k].map(c=>"  '"+row(c)+"'").join(',\n')+']').join(',\n')+'\n};\n'
 +"if(typeof module!=='undefined')module.exports=BOT_ROSTER;\n";
fs.writeFileSync(path.join(__dirname,'../../app/src/main/assets/www/js/bot-roster.js'),out);
console.log('characters',done.length,'different names',new Set(done.map(c=>c.name)).size,'grey',grey);
