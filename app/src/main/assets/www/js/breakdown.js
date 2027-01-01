/* The theme breakdown: what each part of a position is worth (mobility, king safety, pawns...), as the classical
   evaluation of Fairy-Stockfish works it out. Classical board only. It only describes: the moves, scores and labels of a
   review come from the review's own engine. Used by review.js; the work is done in breakdown-worker.js. */
const Breakdown=(()=>{
 const NAMES={Material:'Material and placement',Winnable:'Winning chances',Passed:'Passed pawns'};
 let w=null,seq=0;const pending=new Map(),cache=new Map(),asked=new Map();
 function kill(why){const p=[...pending.values()];pending.clear();try{w&&w.terminate()}catch(e){}w=null;for(const q of p)q.rej(new Error(why))}
 /* the engine's table -> {check:true}, {special:true} or {rows:[[name,mg,eg]], total:[mg,eg], short} in pawns, White minus
    Black; sides[name] is [White's, Black's] figures, each [mg,eg] or null. The engine skips work it does not need: some endgames are judged by a rule of their own (no parts at all:
    special), and a lopsided position is settled after a few parts (short: the rest were not worked out). A part was
    worked out if any figure on its line, White's, Black's or the difference, is not zero: in a level position (the
    start of a game) every difference is zero but the parts are there. */
 function parse(text){
  if(/\(in check\)/.test(text))return{check:true};
  const rows=[],used=new Set(),sides={};let total=null;
  const two=c=>{const x=c.trim().split(/\s+/).map(Number);return x.length===2&&x.every(Number.isFinite)?x:null};
  for(const line of String(text).split('\n')){
   const m=/^\|\s*([A-Za-z][A-Za-z ]*?)\s*\|([^|]*)\|([^|]*)\|\s*(-?[\d.]+)\s+(-?[\d.]+)\s*\|/.exec(line);
   if(!m)continue;const v=[+m[4],+m[5]];
   if(m[1]==='Total'){total=v;continue}
   if(m[1]==='Variant')continue;
   const row=[NAMES[m[1]]||m[1],...v];rows.push(row);sides[row[0]]=[two(m[2]),two(m[3])];/* null: the engine gives only the difference */
   if(/[1-9]/.test(m[2]+m[3]+m[4]+m[5]))used.add(row);
  }
  if(!total||!rows.length)throw new Error('no table in the answer');
  const fm=/Final evaluation\s+(-?[\d.]+)/.exec(text),final=fm?+fm[1]:null;/* the engine's own score, White's view, in pawns */
  if(!used.size)return{special:true};
  if(!rows.some(r=>used.has(r)&&(r[0]==='Mobility'||r[0]==='King safety')))return{rows:rows.filter(r=>used.has(r)),sides,total,final,short:true};
  return{rows,sides,total,final,short:false};
 }
 const get=fen=>cache.get(fen)||null;
 function run(fen){
  const c=get(fen);if(c)return Promise.resolve(c);
  let p=asked.get(fen);
  if(!p){p=ask(fen);asked.set(fen,p);const done=()=>asked.delete(fen);p.then(done,done)}/* a position is asked for once */
  return p;
 }
 function ask(fen){
  return new Promise((res,rej)=>{
   if(!w){
    w=new Worker('js/breakdown-worker.js');
    w.onmessage=ev=>{const m=ev.data,q=pending.get(m.id);if(!q)return;pending.delete(m.id);m.err?q.rej(new Error(m.err)):q.res(m)};
    w.onerror=()=>kill('the breakdown worker failed');
   }
   const id=++seq,t=setTimeout(()=>kill('the breakdown did not answer'),60000);
   pending.set(id,{res:m=>{clearTimeout(t);try{const r={...parse(m.text),name:m.name};if(cache.size>2000)cache.clear();cache.set(fen,r);res(r)}catch(e){rej(e)}},rej:e=>{clearTimeout(t);rej(e)}});
   w.postMessage({id,fen});
  });
 }
 return{parse,get,eval:run};
})();
if(typeof module!=='undefined')module.exports=Breakdown;
