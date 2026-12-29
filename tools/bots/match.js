/* Bots against bots, to check that the steps between them are real: node tools/bots/match.js <shard> <of> <games a pairing>
   Each line of output is one game: {a, b, white: 'a'|'b', result: 1|0.5|0 for a, plies}. Run it in the folder that holds
   stockfish.js and stockfish.wasm (a copy of www/js/sf/). Ratings measured this way are between the bots only. */
const fs=require('fs'),path=require('path'),{spawn}=require('child_process');
const REPO=path.join(__dirname,'../..'),WWW=REPO+'/app/src/main/assets/www/';
const R=require(REPO+'/tools/puzzles/rules.js'),B=require(WWW+'js/bot-brain.js'),FIT=require(WWW+'js/bots-data.js');
global.self={MAIA_BASE:''};
global.fetch=async u=>({ok:true,arrayBuffer:async()=>{const b=fs.readFileSync(WWW+u);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)}});
require(WWW+'js/maia.js');const M=self.MaiaCore;
const PAIRS=[['xall800','xall600'],['xall1200','xall1000'],['xall1600','xall1400'],['xall2000','xall1800'],['xall2400','xall2200'],
 ['xtac1500','xall1500'],['xpos1500','xall1500'],['xsol1500','xall1500']];
const[shard,of,games]=process.argv.slice(2).map(Number);
const sf=spawn(process.execPath,['stockfish.js'],{stdio:['pipe','pipe','inherit']});let buf='',wait=null;
sf.stdout.on('data',d=>{buf+=d;if(wait&&wait.re.test(buf)){const w=wait,b=buf;wait=null;buf='';w.res(b)}});
const ask=(cmd,re)=>new Promise(res=>{wait={re,res};sf.stdin.write(cmd+'\n')});
const win=(cp,mate)=>mate!=null?(mate>0?100:0):50+50*(2/(1+Math.exp(-0.00368208*cp))-1);
let nets;
async function move(id,hist,line){
 const s=hist[hist.length-1],p=B.parse(id),legal=R.legal(s),list=[];
 for(const m of legal){const q=s.b[m.fy*8+m.fx];if((q==='P'&&m.ty===0)||(q==='p'&&m.ty===7))for(const pr of['q','r','b','n'])list.push({...m,pr});else list.push(m)}
 if(list.length===1)return list[0];
 const key=m=>m.fx+','+m.fy+','+m.tx+','+m.ty+','+(m.pr||''),[a,b,t]=B.nets(p.level);
 const get=e=>{const P=new Map(M.pick(nets[e],hist.slice(-8),legal).probs.map(c=>[key(c.m),c.p]));return list.map(m=>P.get(key(m))||0)};
 const probs=t?B.blend(get(a),get(b),t):get(a);
 const r=await B.choose({moves:list,probs,feats:B.features(s,list),style:p.style,s:FIT[p.style][B.LEVELS.indexOf(p.level)],line,endgame:B.isEndgame(s)},async c=>{
  const names=c.map(i=>B.uci(list[i]));
  const o=await ask('setoption name MultiPV value '+c.length+'\nposition fen '+R.fen(s)+'\ngo depth '+B.DEPTH+' searchmoves '+names.join(' '),/bestmove [^\n]*\n/);
  const W={};for(const l of o.split('\n')){const m=l.match(/ score (cp|mate) (-?\d+).* pv (\S+)/);if(m&&!/bound/.test(l))W[m[3]]=win(m[1]==='cp'?+m[2]:null,m[1]==='mate'?+m[2]:null)}
  const best=Math.max(...names.map(u=>W[u]).filter(v=>v!=null)),L={};c.forEach((i,j)=>{if(W[names[j]]!=null)L[i]=best-W[names[j]]});return L;
 });
 return list[r.i];
}
/* neither side can mate: kings, with at most one bishop or knight between them */
const bare=b=>{const p=b.filter(x=>x&&x.toLowerCase()!=='k');return !p.length||p.length===1&&'nb'.includes(p[0].toLowerCase())};
async function game(white,black){
 let s=R.parseFEN(R.START).s;const hist=[s],line=[],seen=new Map();
 await ask('ucinewgame\nisready',/readyok/);
 for(let ply=0;ply<300;ply++){
  const legal=R.legal(s);if(!legal.length)return{r:R.check(s,s.t==='w')?(s.t==='w'?0:1):.5,plies:ply};
  const key=s.b.join()+s.t+s.c;seen.set(key,(seen.get(key)||0)+1);
  if(seen.get(key)>=3||s.hm>=100||bare(s.b))return{r:.5,plies:ply};
  const m=await move(s.t==='w'?white:black,hist,line);line.push(B.uci(m));s=R.apply(s,m);hist.push(s);
 }
 return{r:.5,plies:300};
}
(async()=>{
 await ask('uci',/uciok/);
 nets={};for(const e of[1100,1500,1900])nets[e]=await M.load(e);
 let k=0;
 for(let g=0;g<games;g++)for(const[a,b]of PAIRS){
  if(k++%of!==shard)continue;
  const aw=g%2===0,x=await game(aw?a:b,aw?b:a);
  process.stdout.write(JSON.stringify({a,b,white:aw?'a':'b',result:aw?x.r:1-x.r,plies:x.plies})+'\n');
 }
 sf.kill();process.exit(0);
})();
