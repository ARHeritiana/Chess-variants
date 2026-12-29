/* one shard: for every sampled position, the win% each legal move loses (Stockfish, all moves, depth 10) and the three Maia nets' move probabilities. In a data dir holding pos.json, stockfish.js
   and stockfish.wasm (from www/js/sf/): node <repo>/tools/bots/eval.js <shard> <of> <positions a rating> -> ev<shard>.jsonl
   The published fit used 4 shards of 500. */
const fs=require('fs'),path=require('path'),{spawn}=require('child_process');
const REPO=require('path').join(__dirname,'../../')+'',WWW=REPO+'app/src/main/assets/www/';
const R=require(REPO+'tools/puzzles/rules.js');
global.self={MAIA_BASE:''};
global.fetch=async u=>({ok:true,arrayBuffer:async()=>{const b=fs.readFileSync(WWW+u);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)}});
require(WWW+'js/maia.js');const M=self.MaiaCore;
const [shard,N,per]=process.argv.slice(2).map(Number);
const pos=JSON.parse(fs.readFileSync('pos.json'));
const sq=(x,y)=>'abcdefgh'[x]+(8-y);
function fromSan(s,san){
 const L=R.legal(s);
 if(san.startsWith('O-O'))return L.find(m=>m.k==='c'&&(m.tx>m.fx)===!san.startsWith('O-O-O'));
 const mt=/^([KQRBN])?([a-h])?([1-8])?x?([a-h][1-8])(?:=?([QRBN]))?/.exec(san);if(!mt)return null;
 const[,pc='P',df,dr,to,pr]=mt;
 const m=L.find(m=>sq(m.tx,m.ty)===to&&s.b[m.fy*8+m.fx].toUpperCase()===pc&&(!df||'abcdefgh'[m.fx]===df)&&(!dr||String(8-m.fy)===dr));
 return m&&(pr?{...m,pr:pr.toLowerCase()}:m);
}
const uci=(s,m)=>{const p=s.b[m.fy*8+m.fx],pro=(p==='P'&&m.ty===0)||(p==='p'&&m.ty===7);return sq(m.fx,m.fy)+sq(m.tx,m.ty)+(pro?(m.pr||'q'):'')};
const sf=spawn(process.execPath,['stockfish.js'],{stdio:['pipe','pipe','inherit']});let buf='',wait=null;
sf.stdout.on('data',d=>{buf+=d;if(wait&&wait.re.test(buf)){const w=wait,b=buf;wait=null;buf='';w.res(b)}});
const ask=(cmd,re)=>new Promise(res=>{wait={re,res};sf.stdin.write(cmd+'\n')});
const win=(cp,mate)=>mate!=null?(mate>0?100:0):50+50*(2/(1+Math.exp(-0.00368208*cp))-1);
async function main(){
 await ask('uci',/uciok/);sf.stdin.write('setoption name MultiPV value 218\nsetoption name Hash value 16\n');
 const nets=[];for(const e of[1100,1500,1900])nets.push(await M.load(e));
 const out=fs.createWriteStream('ev'+shard+'.jsonl');
 let k=0;const t0=Date.now();
 for(const band in pos){for(let i=0;i<Math.min(per,pos[band].length);i++){
  if(k++%N!==shard)continue;
  const sans=pos[band][i].s.split(' '),played=sans.pop();
  let s=R.parseFEN(R.START).s;const hist=[s];let ok=true;
  for(const x of sans){const m=fromSan(s,x);if(!m){ok=false;break}s=R.apply(s,m);hist.push(s)}
  if(!ok)continue;const legal=R.legal(s),pm=fromSan(s,played);if(!pm||legal.length<2)continue;
  const fen=R.fen(s);
  const o=await ask('ucinewgame\nposition fen '+fen+'\ngo depth 10',/bestmove [^\n]*\n/);
  const W={};for(const l of o.split('\n')){const m=l.match(/ depth (\d+) .* multipv \d+ score (cp|mate) (-?\d+).* pv (\S+)/);if(m&&!/bound/.test(l))W[m[4]]=win(m[2]==='cp'?+m[3]:null,m[2]==='mate'?+m[3]:null)}
  const best=Math.max(...Object.values(W));
  const moves=[];for(const m of legal){const u=uci(s,m),p=s.b[m.fy*8+m.fx];
   if((p==='P'&&m.ty===0)||(p==='p'&&m.ty===7)){for(const pr of['q','r','b','n'])moves.push({m:{...m,pr},u:u.slice(0,4)+pr})}else moves.push({m,u})}
  const h=hist.slice(-8),probs=nets.map(n=>{const r=M.pick(n,h,legal);const P={};for(const c of r.probs)P[uci(s,c.m)]=c.p;return moves.map(x=>+(P[x.u]||0).toFixed(5))});
  out.write(JSON.stringify({band:+band,hist:h,mv:moves.map(x=>x.m),u:moves.map(x=>x.u),loss:moves.map(x=>W[x.u]==null?null:+(best-W[x.u]).toFixed(2)),p:probs,played:moves.findIndex(x=>x.u===uci(s,pm)),ply:sans.length})+'\n');
  if(k%400<N)console.log(shard,k,((Date.now()-t0)/1000|0)+'s');
 }}
 out.end(()=>{sf.kill();process.exit(0)});
}
main();
