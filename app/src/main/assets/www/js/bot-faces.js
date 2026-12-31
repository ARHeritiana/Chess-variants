/* The bots' portraits: one character for every style and level. The drawings are Open Peeps by Pablo Stanley (bot-art.js),
   put together as their maker places them; this file only says which parts and colours a character wears.
   Who wears what is in bot-roster.js. face(style, level) returns the SVG. */
const BotFaces=(()=>{
 const ROSTER=typeof BOT_ROSTER!=='undefined'?BOT_ROSTER:require('./bot-roster.js');
 const ART=typeof BOT_ART!=='undefined'?BOT_ART:require('./bot-art.js');
 const FIELDS=['name','sex','hair','face','beard','glasses','skin','hc'];
 const who=(style,level)=>{const row=ROSTER[style]||ROSTER.all,s=row[Math.max(0,Math.min(row.length-1,Math.round((level-600)/100)))];
  const v=s.split(',');return Object.fromEntries(FIELDS.map((k,i)=>[k,v[i]]))};
 /* Open Peeps' own skin colours */
 const SKIN=['ffdbb4','edb98a','d08b5b','ae5d29','694d3d'];
 /* the clothes' colour says which style: it is the same for all twenty-one of them */
 const STYLE={all:'#4c9a5f',tac:'#d24c40',pos:'#4a6fc4',sol:'#e3a236',att:'#4a5268',def:'#55adc4',gam:'#8a60bd',tat:'#e8762f',ctr:'#8f8a4c',gen:'#a5714d'};
 /* the maker's own frame: a few tall hairstyles are drawn to run out of it */
 const VIEW='0 0 704 704';

 function face(style,level){
  const k=who(style,level),cloth=STYLE[style]||STYLE.all;
  const fill=t=>t.split('{s}').join('#'+SKIN[k.skin]).split('{c}').join(cloth).split('{h}').join('#'+(k.hc||'000000'));
  const part=(group,name)=>name?ART[group][name]:'';
  const body=fill(ART.body.replace('{head}',()=>part('head',k.hair)).replace('{face}',()=>part('face',k.face))
   .replace('{facialHair}',()=>part('facialHair',k.beard)).replace('{accessories}',()=>part('accessories',k.glasses)));
  return'<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+VIEW+'" fill="none" aria-hidden="true" focusable="false">'
   +'<rect width="704" height="704" fill="'+cloth+'" opacity=".2"/>'+body+'</svg>';
 }
 return{face,who,STYLE,SKIN};
})();
if(typeof module!=='undefined')module.exports=BotFaces;
