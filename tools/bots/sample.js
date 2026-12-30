/* Samples positions and move times by rating from a month of rated games in the Lichess database (CC0): rapid games whose
   players are within 100 points of each other. node tools/bots/sample.js <games.pgn.zst, or its first few hundred MB> <data dir>
   -> pos.json and clock.json */
const fs=require('fs'),zlib=require('zlib');
const BANDS=[];for(let r=600;r<=2600;r+=100)BANDS.push(r);/* above about 2400 rapid games are rare: stream several GB */
const out={},seen={},clock={};for(const b of BANDS){out[b]=[];clock[b]=[]}
const SRC=process.argv[2],DIR=process.argv[3]||'.',PER=600;
let h={},games=0,finished=false;
function rnd(){return Math.random()}
require('./pz.js').lines(SRC,l=>{
 if(finished)return false;
 if(l[0]==='['){const m=l.match(/^\[(\w+) "(.*)"\]/);if(m)h[m[1]]=m[2];return}
 if(!l.startsWith('1.')){return}
 const H=h;h={};games++;
 const we=+H.WhiteElo,be=+H.BlackElo,tc=/^(\d+)\+(\d+)$/.exec(H.TimeControl||'');
 if(!we||!be||!tc||H.Variant||H.WhiteTitle==='BOT'||H.BlackTitle==='BOT')return;/* people only: computer accounts fill the top ratings */
 const est=+tc[1]+40*+tc[2];if(est<480||est>1500)return;/* rapid */
 if(Math.abs(we-be)>100)return;
 const b=Math.round((we+be)/200)*100;if(!out[b]||(out[b].length>=PER&&clock[b].length>=4000))return;
 const toks=l.replace(/\{[^}]*\}/g,m=>{const c=m.match(/%clk (\d+):(\d+):(\d+)/);return c?' @'+(+c[1]*3600+ +c[2]*60+ +c[3])+' ':' '}).split(/\s+/);
 const sans=[],clk=[];
 for(const t of toks){if(!t||/^\d+\.+$/.test(t)||/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t))continue;if(t[0]==='@'){clk[sans.length-1]=+t.slice(1);continue}sans.push(t.replace(/[?!]+$/,''))}
 if(sans.length<16)return;
 if(clock[b].length<4000){const c=[];for(let i=2;i<sans.length;i++)if(clk[i]!=null&&clk[i-2]!=null)c.push([i,Math.max(0,clk[i-2]+ +tc[2]-clk[i]),clk[i-2],/x/.test(sans[i])&&/x/.test(sans[i-1])?1:0]);
  if(c.length)clock[b].push({tc:[+tc[1],+tc[2]],m:c[rnd()*c.length|0]})}
 if(out[b].length<PER){
  /* three positions a game, spread over its length, after the first few moves */
  for(let k=0;k<3&&out[b].length<PER;k++){const lo=8+k*(sans.length-8)/3,hi=8+(k+1)*(sans.length-8)/3,i=Math.floor(lo+rnd()*(hi-lo));
   if(i<sans.length)out[b].push({s:sans.slice(0,i+1).join(' ')})}
 }
 if(BANDS.every(b=>out[b].length>=PER&&clock[b].length>=4000))done();
});;
done();
function done(){if(finished)return;finished=true;fs.writeFileSync(DIR+'/pos.json',JSON.stringify(out));fs.writeFileSync(DIR+'/clock.json',JSON.stringify(clock));
 console.log('games',games);for(const b of BANDS)console.log(b,out[b].length,clock[b].length);process.exit(0)}
