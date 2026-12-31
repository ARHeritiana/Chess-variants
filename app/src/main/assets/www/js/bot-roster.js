/* The twelve characters, one for each playing style; each plays at any strength from 600 to 2600. Edit here, then run
   tools/bot-faces/art.mjs, which takes from Open Peeps the parts they wear.
   name,sex,head,expression,facial hair,glasses,skin,hair colour (none: black). */
const BOT_ROSTER={
 all:'Tojo,m,short5,smile,,,2,',
 tac:'Rivo,m,pomp,cheeky,,,1,',
 pos:'Fara,f,bun,calm,,,1,',
 sol:'Soa,f,cornrows2,smile,,glasses,3,',
 att:'Hery,m,flatTop,driven,goatee2,,3,',
 def:'Naina,f,medium1,calm,,glasses3,2,',
 gam:'Koto,m,hatHip,explaining,,,3,',
 tat:'Zo,m,twists,driven,,,2,',
 ctr:'Lalao,f,longCurly,suspicious,,,2,',
 gen:'Mamy,m,hatBeanie,smile,full,,1,',
 pat:'Claire,f,mediumBangs2,serious,,glasses5,0,b58143',
 stc:'Elena,f,long,smile,,,0,'
};
if(typeof module!=='undefined')module.exports=BOT_ROSTER;
