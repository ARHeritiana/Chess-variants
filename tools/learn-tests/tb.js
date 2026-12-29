/* A small endgame tablebase (king + one piece against a bare king) built with the app's own move generator, for any surface.
   Used to check that a drill's start position really is won (or drawn) and to set its par: the fewest moves that win. */
const N=64*64*64*2;
function idx(wk,bk,x,t){return((wk*64+bk)*64+x)*2+(t==='w'?0:1)}
/* p: the extra piece as a FEN letter (upper case = White's), sub: tables for promotions {Q:tb,R:tb} */
function build(R,mode,p,sub){
 const kind=new Int8Array(N),dist=new Int16Array(N),valid=new Uint8Array(N);/* kind 1 = side to move wins, 2 = loses */
 const succ=[],start=new Int32Array(N+1).fill(-1),fixed=[];let cnt=0;
 const W=p<'a',isP=p.toLowerCase()==='p';
 for(let wk=0;wk<64;wk++)for(let bk=0;bk<64;bk++){if(bk===wk)continue;for(let x=0;x<64;x++){if(x===wk||x===bk)continue;
  if(isP&&(x<8||x>=56))continue;
  for(const t of['w','b']){
   const b=new Array(64).fill(null);b[wk]='K';b[bk]='k';b[x]=p;const s={b,t,c:'',ep:null,hm:0};
   if(R.check(mode,s,t!=='w'))continue;/* the side not to move may not be in check */
   const i=idx(wk,bk,x,t);valid[i]=1;cnt++;
   const L=R.legal(mode,s);start[i]=succ.length;
   if(!L.length){if(R.check(mode,s,t==='w')){kind[i]=2;dist[i]=0}else kind[i]=3;continue}
   for(const m0 of L){
    const ms=isP&&(m0.ty===0||m0.ty===7)?['q','r'].map(z=>({...m0,pr:z})):[m0];
    for(const m of ms){
     const q=R.apply(s,m),nb=q.b;let a=-1,bb=-1,y=-1;
     for(let k=0;k<64;k++){const c=nb[k];if(c==='K')a=k;else if(c==='k')bb=k;else if(c)y=k}
     if(y<0){succ.push(-1);continue}/* the piece was taken: bare kings, a draw */
     const z=nb[y];
     if(z===p){succ.push(idx(a,bb,y,q.t));continue}
     const T=sub&&sub[z.toUpperCase()];if(!T){succ.push(-1);continue}
     const j=idx(a,bb,y,q.t);succ.push(-2-fixed.length);fixed.push([T.kind[j],T.dist[j]]);
    }
   }
  }}}
 start[N]=succ.length;for(let i=N-1;i>=0;i--)if(start[i]<0)start[i]=start[i+1];
 /* invalid entries have no successors of their own: give each valid entry the range up to the next valid one */
 const end=new Int32Array(N);{let nx=succ.length;for(let i=N-1;i>=0;i--){if(valid[i]){end[i]=nx;nx=start[i]}}}
 /* successor value seen by the side to move there */
 const sv=c=>{if(c===-1)return[3,0];if(c<=-2)return fixed[-2-c];return[kind[c],dist[c]]};
 let quiet=0;
 for(let n=1;;n++){
  let ch=0;
  for(let i=0;i<N;i++){
   if(!valid[i]||kind[i])continue;
   const e=end[i];
   let win=false,allW=true,mx=0;
   for(let k=start[i];k<e;k++){const [kd,d]=sv(succ[k]);
    if(kd===2&&d===n-1){win=true;break}
    if(kd===1){if(d>mx)mx=d}else allW=false;
   }
   if(win){kind[i]=1;dist[i]=n;ch++}
   else if(allW&&mx===n-1){kind[i]=2;dist[i]=n;ch++}
  }
  quiet=ch?0:quiet+1;if(quiet>=2)break;/* a win at ply n needs a loss at n-1: two empty plies in a row end it */
 }
 return{kind,dist,valid,count:cnt,idx};
}
/* value of a FEN-like position for the side to move: {r:'win'|'loss'|'draw', moves} */
function probe(T,b,t){
 let wk=-1,bk=-1,x=-1;for(let k=0;k<64;k++){const c=b[k];if(c==='K')wk=k;else if(c==='k')bk=k;else if(c)x=k}
 const i=idx(wk,bk,x,t);const k=T.kind[i],d=T.dist[i];
 return k===1?{r:'win',plies:d,moves:(d+1)/2}:k===2?{r:'loss',plies:d}:{r:'draw'};
}
module.exports={build,probe,idx};
