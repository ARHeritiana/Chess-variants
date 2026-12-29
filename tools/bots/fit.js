/* Fits each bot's strength: node tools/bots/fit.js <data dir>   (after sample.js and eval.js)
   For every style and rating it finds the number s (bot-brain.js) at which the bot gives up as much win chance per move
   as the Lichess players of that rating did, both measured with the same engine at the same depth.
   Writes app/src/main/assets/www/js/bots-data.js and prints what it measured. */
const fs=require('fs'),path=require('path');
const REPO=path.join(__dirname,'../..'),B=require(REPO+'/app/src/main/assets/www/js/bot-brain.js');
const DIR=process.argv[2]||'.',CAP=50;
const rows=[];
for(const f of fs.readdirSync(DIR))if(/^ev\d+\.jsonl$/.test(f))for(const l of fs.readFileSync(path.join(DIR,f),'utf8').split('\n')){
 if(!l)continue;const r=JSON.parse(l);if(r.loss.some(x=>x==null)||r.played<0)continue;
 const s=r.hist[r.hist.length-1];
 rows.push({band:r.band,s,moves:r.mv,loss:r.loss.map(x=>Math.min(CAP,x)),p:r.p,played:r.played,feats:B.features(s,r.mv),eg:B.isEndgame(s)});
}
const L=B.LEVELS,probsAt=(r,level)=>r.p[L.indexOf(level)];/* Maia-3's probabilities, one list a level */
/* the chance of each move, exactly as choose() draws it */
function dist(r,level,style,s,probs){
 const pr=B.prior({moves:r.moves,probs,feats:r.feats,style,s,endgame:r.eg});
 let P=pr.P;
 if(pr.par.check){const c=B.candidates(pr),low=Math.min(...c.map(i=>r.loss[i])),rel={};for(const i of c)rel[i]=r.loss[i]-low;
  const Q=B.checked(pr,c,rel);P=P.map((x,i)=>(1-pr.par.check)*x+pr.par.check*Q[i])}
 if(pr.C)P=P.map((x,i)=>(1-pr.par.q)*x+pr.par.q*pr.C[i]);
 return P;
}
const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
/* what players of each rating lose on their own positions, corrected for how hard those positions are (a fixed
   reference player on the same positions), then made to fall steadily with rating */
const REF=1500;
const ref=rows.map(r=>{const P=probsAt(r,REF);return r.loss.reduce((x,l,i)=>x+l*P[i],0)});
const refAll=mean(ref);
const human=L.map(band=>{const I=rows.map((r,i)=>i).filter(i=>rows[i].band===band);
 const raw=mean(I.map(i=>rows[i].loss[rows[i].played])),hard=mean(I.map(i=>ref[i]))/refAll;
 return{band,n:I.length,raw,hard,adj:raw/hard,blunder:mean(I.map(i=>rows[i].loss[rows[i].played]>=20?1:0))};
});
/* one smooth curve through them, the loss shrinking by the same share every 100 points (a straight line through the
   logarithms, weighted by the positions behind each), so that neighbouring bots stay a real step apart */
const fit=(()=>{let W=0,x=0,y=0,xx=0,xy=0;for(const h of human){const w=h.n,X=h.band,Y=Math.log(h.adj);W+=w;x+=w*X;y+=w*Y;xx+=w*X*X;xy+=w*X*Y}
 const b=(W*xy-x*y)/(W*xx-x*x);return{a:(y-b*x)/W,b}})();
const target=L.map(r=>Math.exp(fit.a+fit.b*r));
console.log('loss shrinks by',(100*(1-Math.exp(100*fit.b))).toFixed(1)+'% every 100 points');
console.log('rows',rows.length);
human.forEach((h,i)=>console.log(h.band,'n',h.n,'human loss',h.raw.toFixed(2),'difficulty',h.hard.toFixed(2),'target',target[i].toFixed(2),'blunders',(100*h.blunder).toFixed(1)+'%'));
const lossAt=(level,style,s,cache)=>{let t=0;for(let k=0;k<rows.length;k++){const r=rows[k],P=dist(r,level,style,s,cache[k]);for(let i=0;i<P.length;i++)t+=P[i]*r.loss[i]}return t/rows.length};
const table={},got={},traits={};
for(const style of B.STYLES){
 table[style]=[];got[style]=[];
 L.forEach((level,i)=>{
  const cache=rows.map(r=>probsAt(r,level));
  let lo=0,hi=5;for(let it=0;it<11;it++){const m=(lo+hi)/2;if(lossAt(level,style,m,cache)>target[i])lo=m;else hi=m}
  const s=(lo+hi)/2;
  table[style].push(+s.toFixed(3));got[style].push(+lossAt(level,style,s,cache).toFixed(2));
 });
 console.log(style,'s',table[style].join(' '));console.log(style,'loss',got[style].join(' '));
}
/* how differently the styles play, at the same rating */
for(const level of[900,1500,2100])for(const style of B.STYLES){
 const cache=rows.map(r=>probsAt(r,level)),s=table[style][L.indexOf(level)],T={},N={};
 for(let k=0;k<rows.length;k++){const r=rows[k],P=dist(r,level,style,s,cache[k]);
  for(const f of['check','capture','trade','sacrifice','threat','attack','storm','guard','home','castle','damage','activity']){if(!r.feats.some(F=>F[f]))continue;N[f]=(N[f]||0)+1;T[f]=(T[f]||0)+P.reduce((x,p,i)=>x+(r.feats[i][f]?p:0),0)}}
 const o={};for(const f in T)o[f]=+(100*T[f]/N[f]).toFixed(1);(traits[level]=traits[level]||{})[style]=o;
}
console.log('share of turns with that kind of move available where the bot plays it (%)',JSON.stringify(traits,null,1));
/* how often two styles of the same rating would choose a different move: the total variation distance, averaged over
   the positions (0: the same player; 100: never the same move) */
for(const level of[900,1500,2100]){
 const D=B.STYLES.map(style=>rows.map(r=>dist(r,level,style,table[style][L.indexOf(level)],probsAt(r,level))));
 console.log('differs from, at',level,'(% of moves)');
 B.STYLES.forEach((a,i)=>console.log(a.padEnd(4),B.STYLES.map((b,j)=>String(Math.round(100*mean(rows.map((r,k)=>D[i][k].reduce((x,p,m)=>x+Math.abs(p-D[j][k][m]),0)/2)))).padStart(4)).join('')));
}
fs.writeFileSync(REPO+'/app/src/main/assets/www/js/bots-data.js',
`/* The strength number of each bot (bot-brain.js), per style, for ratings 600 to 2400 in steps of 100.
   Written by tools/bots/fit.js from ${rows.length} positions of rapid games on Lichess (database.lichess.org, CC0): at each
   rating the bot gives up as much win chance per move as the players did. The ratings are estimates on Lichess's rapid
   scale; they are not measured over games against people. */
const BOT_FIT=${JSON.stringify(table)};
/* what the players of each rating lose per move (fitted curve), and what each bot was measured to lose */
const BOT_LOSS=${JSON.stringify({target:target.map(x=>+x.toFixed(2)),...got})};
if(typeof module!=='undefined')module.exports=Object.assign({},BOT_FIT,{loss:BOT_LOSS});
`);
