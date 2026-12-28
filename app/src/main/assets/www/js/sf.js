/* Stockfish (WASM, single-thread lite) wrapper: one worker, one search at a time. Classical rules only. */
/* each call gives an independent engine of its own: the game and review use SF, the background analysis another */
function createSF(){
const FL='abcdefgh';
let w=null,ready=null,cur=null,chain=Promise.resolve();
function init(){
 if(ready)return ready;
 ready=new Promise((res,rej)=>{
  let st=0;const to=setTimeout(()=>{rej(new Error('Stockfish did not start'))},20000);
  try{w=new Worker('js/sf/stockfish.js')}catch(e){clearTimeout(to);return rej(e)}
  w.onerror=e=>{clearTimeout(to);rej(new Error(e&&e.message||'worker error'))};
  w.onmessage=ev=>{
   const l=String(ev.data);
   if(st===0&&l==='uciok'){st=1;w.postMessage('setoption name Hash value 16');w.postMessage('isready')}
   else if(st===1&&l==='readyok'){st=2;clearTimeout(to);w.onmessage=on;w.onerror=()=>crash('Stockfish stopped unexpectedly');res()}
  };
  w.postMessage('uci');
 });
 ready.catch(()=>{ready=null;if(w){try{w.terminate()}catch(e){}w=null}});
 return ready;
}
/* the worker died or stopped answering: fail the search in progress and let the next one start a fresh worker */
function crash(msg,quiet){
 const c=cur;cur=null;ready=null;
 if(w){try{w.terminate()}catch(e){}w=null}
 if(c){clearTimeout(c.t);clearTimeout(c.t2);const e=new Error(msg);e.crashed=!quiet;c.rej(e)}
}
function on(ev){
 const l=String(ev.data);if(!cur)return;
 if(cur.det)return onDet(l);
 if(cur.split)return onSplit(l);
 if(l.startsWith('info')&&/ score /.test(l)&&!/ lowerbound| upperbound/.test(l)){
  const m=l.match(/ score (cp|mate) (-?\d+)/),d=l.match(/ depth (\d+)/),pv=l.match(/ pv (.+)$/);
  const wd=l.match(/ wdl (\d+) (\d+) (\d+)/);if(m&&wd)cur.wdl=[+wd[1],+wd[2],+wd[3]];
  if(m){cur.cp=m[1]==='cp'?+m[2]:null;cur.mate=m[1]==='mate'?+m[2]:null;cur.depth=d?+d[1]:cur.depth;if(pv)cur.pv=pv[1].split(' ')}
 }else if(l.startsWith('bestmove')){
  const c=cur;cur=null;clearTimeout(c.t);clearTimeout(c.t2);
  c.res({best:l.split(' ')[1],cp:c.cp,mate:c.mate,depth:c.depth,pv:c.pv||[],wdl:c.wdl});
 }
}
/* ── detailed analysis ("advanced analysis" in the review) ──
   One position: the 'eval' command (this build's NNUE breakdown) followed by a MultiPV search with WDL.
   Stockfish 19 has no classical evaluation any more, so there is no king-safety / mobility / pawn-structure
   term to read: what it reports is the network's material (PSQT) and positional parts per output bucket. */
const ROW=/^\|\s*(\d)\s*\|\s*([+-])?\s*([\d.]+)\s*\|\s*([+-])?\s*([\d.]+)\s*\|\s*([+-])?\s*([\d.]+)\s*\|(.*)$/;
const sgn=(a,b)=>(a==='-'?-1:1)*parseFloat(b);
function onDet(chunk){
 const c=cur;
 for(const l of chunk.split('\n')){
  let m;
  if((m=l.match(ROW))){
   const r={b:+m[1],mat:sgn(m[2],m[3]),pos:sgn(m[4],m[5]),tot:sgn(m[6],m[7])};
   c.rows.push(r);if(/used/.test(m[8]))c.used=r.b;
  }else if((m=l.match(/NNUE evaluation\s+([+-]?\d+\.\d+) \(white side\)/)))c.nnue=parseFloat(m[1]);
  else if((m=l.match(/Final evaluation\s+([+-]?\d+\.\d+) \(white side\)/)))c.fin=parseFloat(m[1]);
  else if(l.startsWith('info')&&/ score /.test(l)&&/ pv /.test(l)&&!/ lowerbound| upperbound/.test(l)){
   const g=re=>{const x=l.match(re);return x?+x[1]:null},sc=l.match(/ score (cp|mate) (-?\d+)/),wd=l.match(/ wdl (\d+) (\d+) (\d+)/);
   if(!sc)continue;
   c.lines[(g(/ multipv (\d+)/)||1)-1]={cp:sc[1]==='cp'?+sc[2]:null,mate:sc[1]==='mate'?+sc[2]:null,wdl:wd?[+wd[1],+wd[2],+wd[3]]:null,
    depth:g(/ depth (\d+)/),sel:g(/ seldepth (\d+)/),nodes:g(/ nodes (\d+)/),nps:g(/ nps (\d+)/),hash:g(/ hashfull (\d+)/),ms:g(/ time (\d+)/),pv:l.split(' pv ')[1].trim().split(' ')};
  }else if(l.startsWith('bestmove')){
   cur=null;clearTimeout(c.t);clearTimeout(c.t2);
   w.postMessage('setoption name MultiPV value 1');w.postMessage('setoption name UCI_ShowWDL value false');
   c.res({lines:c.lines.filter(Boolean),rows:c.rows,used:c.used,nnue:c.nnue,fin:c.fin});return;
  }
 }
}
function onSplit(chunk){
 const c=cur;
 for(const l of chunk.split('\n')){
  let m;
  if((m=l.match(ROW))){if(/used/.test(m[8]))c.used=[sgn(m[2],m[3]),sgn(m[4],m[5])]}
  else if(/^Final evaluation/.test(l)){cur=null;clearTimeout(c.t);clearTimeout(c.t2);c.res(c.used);return}
 }
}
/* The network's material and positional parts of one position, from the 'eval' command alone (no search, about a
   millisecond): resolves [material, positional] from White's view, [null, null] when in check. */
function split(fen){
 const run=()=>init().then(()=>new Promise((res,rej)=>{
  const c={rej,split:true,used:null};
  c.res=u=>{const s=/ b /.test(fen)?-1:1;res(u?[u[0]*s,u[1]*s]:[null,null])};
  c.t=setTimeout(()=>crash('Stockfish did not answer'),8000);
  cur=c;
  w.postMessage('position fen '+fen);
  w.postMessage('eval');
 }));
 const run2=()=>run().catch(e=>{if(e&&e.crashed)return run();throw e});
 const p=chain.then(run2,run2);chain=p.catch(()=>{});return p;
}
/* opt: {movetime, depth, multipv, stale: ()=>bool}. Resolves {lines (side to move's view), rows (White's view), used, nnue, fin} or null if stale. */
function detail(fen,opt){
 opt=opt||{};
 const run=()=>opt.stale&&opt.stale()?Promise.resolve(null):init().then(()=>new Promise((res,rej)=>{
  const c={res,rej,det:true,rows:[],lines:[],used:null,nnue:null,fin:null},mt=opt.movetime||1200,black=/ b /.test(fen);
  c.res=r=>{if(black)r.rows.forEach(x=>{x.mat=-x.mat;x.pos=-x.pos;x.tot=-x.tot});res(r)};/* the table is from the side to move's view */
  c.t=setTimeout(()=>{try{w.postMessage('stop')}catch(e){}c.t2=setTimeout(()=>crash('Stockfish did not answer'),3000)},mt+8000);
  cur=c;
  w.postMessage('setoption name UCI_LimitStrength value false');
  w.postMessage('setoption name MultiPV value '+(opt.multipv||3));
  w.postMessage('setoption name UCI_ShowWDL value true');
  w.postMessage('position fen '+fen);
  w.postMessage('eval');
  w.postMessage('go'+(opt.depth?' depth '+opt.depth:'')+' movetime '+mt);
 }));
 const run2=()=>run().catch(e=>{if(e&&e.crashed)return run();throw e});
 const p=chain.then(run2,run2);chain=p.catch(()=>{});return p;
}
/* app state -> FEN. ply = number of half-moves already played (for the move counter). */
function toFen(s,ply){
 const r=[];for(let y=0;y<8;y++){let t='',n=0;for(let x=0;x<8;x++){const p=s.b[y*8+x];if(p){if(n)t+=n;n=0;t+=p}else n++}if(n)t+=n;r.push(t)}
 return r.join('/')+' '+s.t+' '+(s.c||'-')+' '+(s.ep?FL[s.ep.sq[0]]+(8-s.ep.sq[1]):'-')+' '+(s.hm||0)+' '+((ply>>1)+1);
}
/* opt: {movetime, depth, elo (limit strength; omit for full strength), searchmoves (UCI moves: look at these only), wdl (also report win/draw/loss)}. Resolves {best,cp,mate,depth,pv,wdl} from the side to move's view. */
function search(fen,opt){
 opt=opt||{};
 const run=()=>init().then(()=>new Promise((res,rej)=>{
  const c={res,rej,cp:null,mate:null,pv:null};
  c.t=setTimeout(()=>{try{w.postMessage('stop')}catch(e){}c.t2=setTimeout(()=>crash('Stockfish did not answer'),3000)},(opt.movetime||1000)+8000);
  cur=c;
  w.postMessage('setoption name UCI_LimitStrength value '+(opt.elo?'true':'false'));
  if(opt.elo)w.postMessage('setoption name UCI_Elo value '+Math.max(1320,Math.min(3190,opt.elo)));
  w.postMessage('setoption name UCI_ShowWDL value '+(opt.wdl?'true':'false'));
  w.postMessage('position fen '+fen);
  w.postMessage('go'+(opt.depth?' depth '+opt.depth:'')+(opt.movetime?' movetime '+opt.movetime:'')+(!opt.depth&&!opt.movetime?' movetime 500':'')+
   (opt.searchmoves?' searchmoves '+opt.searchmoves.join(' '):''));/* searchmoves must come last */
 }));
 /* one retry on a fresh worker if Stockfish crashed mid-search */
 const run2=()=>run().catch(e=>{if(e&&e.crashed)return run();throw e});
 const p=chain.then(run2,run2);chain=p.catch(()=>{});return p;
}
function stopDet(){if(cur&&cur.det&&w)try{w.postMessage('stop')}catch(e){}}
function stop(){if(cur&&w)try{w.postMessage('stop')}catch(e){}}
/* abandon everything: used when a new game starts while the engine is still thinking */
function reset(){if(cur||w)crash('cancelled',true);chain=Promise.resolve()}
/* Convert a Stockfish UCI move to the app's {fx,fy,tx,ty,pr} */
function fromUci(u){return{fx:FL.indexOf(u[0]),fy:8-u[1],tx:FL.indexOf(u[2]),ty:8-u[3],pr:u[4]||undefined}}
/* centipawns / mate -> white's win percentage (lichess curve), from the side to move's view first */
function winPct(r){
 if(r.mate!=null)return r.mate>0?100:r.mate<0?0:50;
 return 50+50*(2/(1+Math.exp(-0.00368208*(r.cp||0)))-1);
}
return{init,search,split,detail,stopDet,stop,reset,toFen,fromUci,winPct};
}
window.SF=createSF();
