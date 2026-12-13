// Shared by gen.js and verify.js: values of positions and of every root move, and the "only winning move" test.
const {RS}=require('../engine-tests/rs_common.js');
const R=require('./rules.js');
const MATE=30000,MATEB=29000;
const wp=cp=>cp>=MATEB?100:cp<=-MATEB?0:50+50*(2/(1+Math.exp(-0.00368208*cp))-1);
const isMate=v=>Math.abs(v)>=MATEB;
const over=s=>R.legal(s).length===0;
/* value of position s for the side to move, in centipawns; mate scores as the engine gives them */
function V(s,ms,depth){
 const L=R.legal(s);
 if(!L.length)return R.check(s,s.t==='w')?-MATE:0;
 if(s.hm>=100||R.insuffB(s.b))return 0;
 const r=RS.search(s,{ms,maxDepth:depth||0});return r?r.cp:0;
}
/* every legal move, valued for the mover by a search of the position after it */
function rootValues(s,ms,depth){
 const L=R.legal(s),o=[];
 for(const m0 of L){
  const ms2=[m0];const p=s.b[m0.fy*8+m0.fx];
  if((p==='P'&&m0.ty===0)||(p==='p'&&m0.ty===7))for(const pr of['n','b','r'])ms2.push({...m0,pr});
  for(const m of ms2){
   const q=R.apply(s,m);let v;
   if(over(q))v=R.check(q,q.t==='w')?MATE-1:0;
   else v=-V(q,ms,depth);
   if(isMate(v))v+=v>0?-1:1;/* one ply further from the root */
   o.push({m,v});
  }
 }
 o.sort((a,b)=>b.v-a.v);return o;
}
/* the only winning move, or null. Mate in more than one: no other move may mate at all. */
function unique(s,ms){
 const o=rootValues(s,ms);if(!o.length)return null;
 const b=o[0],c=o[1];
 if(isMate(b.v)&&b.v>0){
  const mateIn1=MATE-b.v<=1;
  if(!c)return b;
  if(c.v>0&&isMate(c.v)&&!mateIn1)return null;
  if(!isMate(c.v)&&wp(c.v)>65)return null;/* another move wins easily */
  return b;
 }
 if(b.v<250)return null;
 if(!c)return b;
 if(wp(b.v)-wp(c.v)<22||c.v>220)return null;
 return b;
}
module.exports={MATE,MATEB,wp,isMate,over,V,rootValues,unique};
