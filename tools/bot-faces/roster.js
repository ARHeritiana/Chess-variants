/* Writes www/js/bot-roster.js: one character for every style and level (10 x 21). Run: node tools/bot-faces/roster.js
   The rules (checked again by tools/app-tests/bots.js):
   - every character reads plainly as a man or a woman, with its own list of names, hair, clothes and extras;
   - hair colours are natural for the skin, grey only for a few;
   - the ten shown together at a level all have different hair, and no style repeats a man's or a woman's hair;
   - two of the same sex with the same hair differ in at least two of: skin, hair colour, beard or eyes, glasses;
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
const FIRST={all:['Tojo','m','curls'],tac:['Rivo','m','fonze'],pos:['Fara','f','bun'],sol:['Soa','f','braids'],att:['Hery','m','flattop'],
 def:['Naina','f','bob'],gam:['Koto','m','cap'],tat:['Zo','m','spikes'],ctr:['Lalao','f','full'],gen:['Mamy','m','hat']};

const HAIR={m:['fonze','sidepart','slick','wavy','fringe','fade','crop','flattop','spikes','curls','afro','locs','cap','beanie','hat','bald'],
 f:['full','part','pixie','bob','fringebob','straight','band','ponytail','bun','highbun','braids','sidebraid','puffs','afro','curlylong','sunhat']};

/* hair colours and skins are indexes into the tables in bot-faces.js */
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
 const m=c.sex==='m';
 c.skin=rnd(7);
 c.hc=c.skin<3&&c.hair!=='locs'?pick([0,1,2,3,4,5]):pick([0,0,1,1,2]);
 c.beard=m?pick(['','','','','full','full','stubble','goatee','moustache']):'';
 c.glasses=rnd(4)?'':pick(['round','square']);
 c.ear=m?'':['afro','puffs','bun','highbun','curlylong'].includes(c.hair)?'hoop':pick(['hoop','stud','pearl']);
 c.eyes=pick(['open','open','open','iris','iris','iris','round','smile','wink']);
 c.iris=c.skin<2?pick([0,1,2,3]):pick([0,0,1]);
 c.brow=m?pick(['up','up','down','flat','thick']):pick(['lashUp','lashDown']);
 c.mouth=pick({att:['grin','smirk','set','teeth'],tac:['smirk','grin','smile','teeth'],gam:['grin','smirk','teeth','smile'],
  tat:['grin','set','smirk','teeth'],def:['smile','set','smile','teeth'],sol:['smile','smile','set','teeth'],
  pos:['smile','set','smirk','teeth'],ctr:['smirk','smile','set','teeth'],gen:['smile','grin','smirk','teeth'],all:['smile','teeth','grin','smirk']}[style]);
 if((c.mouth==='grin'||c.mouth==='teeth')&&c.eyes==='wink')c.eyes='open';
 c.nose=pick(['round','curve','point','button','broad','long']);
 c.shirt=pick(m?['crew','collar','hood','zip','stripes','tie','vee','turtle']:['crew','collar','turtle','stripes','necklace','scarf','vee']);
 c.head=m?pick(['long','long','oval','oval','round']):pick(['oval','oval','round','round','long']);
 c.mark=c.skin<3&&!rnd(6)?pick(m?['freckles','mole']:['freckles','mole','blush']):!rnd(14)?'mole':'';
}
/* how two of the same sex and hair are told apart */
const apart=(a,b)=>[a.skin!==b.skin&&Math.abs(a.skin-b.skin)>1,a.hc!==b.hc&&a.hair!=='bald',
 a.sex==='m'?a.beard!==b.beard:(a.eyes!==b.eyes),a.glasses!==b.glasses].filter(Boolean).length;
const done=[];let grey=0;
LEVELS.forEach((level,i)=>STYLES.forEach(style=>{
 const c=roster[style][i];
 if(!c.name)c.name=nameFor(c.sex);
 let n=0;
 do{dress(c,style);
  if(!rnd(16)&&grey<10&&c.hair!=='bald')c.hc=6;
  if(++n>5000)throw new Error('cannot tell '+c.name+' apart');
 }while(done.some(o=>o.sex===c.sex&&o.hair===c.hair&&apart(c,o)<2));
 if(c.hc===6)grey++;
 done.push(c);
}));

const row=c=>[c.name,c.sex,c.hair,c.hc,c.skin,c.beard,c.glasses,c.ear,c.eyes,c.iris,c.brow,c.mouth,c.nose,c.shirt,c.head,c.mark].join(',');
const out='/* One character for every style and level. Written by tools/bot-faces/roster.js: change that, not this file.\n'
 +'   name,sex,hair,hair colour,skin,beard,glasses,earring,eyes,eye colour,brows,mouth,nose,shirt,head,mark; levels 600 to 2600. */\n'
 +'const BOT_ROSTER={\n'+STYLES.map(k=>' '+k+':[\n'+roster[k].map(c=>"  '"+row(c)+"'").join(',\n')+']').join(',\n')+'\n};\n'
 +"if(typeof module!=='undefined')module.exports=BOT_ROSTER;\n";
fs.writeFileSync(path.join(__dirname,'../../app/src/main/assets/www/js/bot-roster.js'),out);
console.log('characters',done.length,'different names',new Set(done.map(c=>c.name)).size,'grey',grey);
