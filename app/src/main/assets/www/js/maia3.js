/* Maia-3 (CSSLab's human-move transformer, AGPL-3.0) for classical chess. The arithmetic is js/maia3.wasm
   (tools/maia3/maia3.c); this file reads the weights (tools/maia3/convert.py), writes the input and reads the answer.
   A position is {b:[64] (index y*8+x, y=0 is rank 8), t:'w'|'b'}; hist is oldest..newest; ratings are Lichess's. */
(function(){
const root=typeof window!=='undefined'?window:typeof self!=='undefined'?self:globalThis;
const T=64,HIST=8,EMB=128,POL=4352,PIECES='PNBRQK',PROMO='qrbn';
/* wasmBytes, weightBytes: ArrayBuffers. Returns a net. */
async function open(wasmBytes,weightBytes){
 const dv=new DataView(weightBytes);
 if(dv.getUint32(0,true)!==0x3157334d)throw new Error('not a Maia-3 weight file');
 const hl=dv.getUint32(4,true),H=JSON.parse(new TextDecoder().decode(new Uint8Array(weightBytes,8,hl))),base=8+hl;
 const{d,heads,blocks,ff,gi,gen}=H,IN=H.in;
 const nW=H.t.reduce((n,t)=>n+t[0]*t[1],0);
 const work=T*d*6+T*Math.max(ff,d)+heads*T*T*2+2*gi+heads*gen+2*d;
 const floats=nW+work+T*IN+POL+3,memory=new WebAssembly.Memory({initial:Math.ceil((floats*4+(1<<20))/65536)+8});
 const{instance}=await WebAssembly.instantiate(wasmBytes,{env:{memory}});
 let at=(instance.exports.__heap_base.value+15)&~15;
 const alloc=n=>{const p=at;at=(at+n*4+15)&~15;return p};
 /* every tensor, one after another with no gaps: the kernel walks the blocks in this order */
 const W=alloc(nW),ptr=[];let o=W;
 for(const[rows,cols,q,off]of H.t){
  const n=rows*cols,out=new Float32Array(memory.buffer,o,n);ptr.push(o);o+=n*4;
  if(q){const scale=new Float32Array(weightBytes,base+off,rows),v=new Int8Array(weightBytes,base+off+rows*4,n);
   for(let r=0,i=0;r<rows;r++){const s=scale[r];for(let c=0;c<cols;c++,i++)out[i]=v[i]*s}}
  else out.set(new Float32Array(weightBytes,base+off,n));
 }
 const per=16,end=3+blocks*per,work_=alloc(work),tokens=alloc(T*IN),pol=alloc(POL),val=alloc(3),cfg=alloc(32);
 new Int32Array(memory.buffer,cfg,23).set([d,heads,blocks,ff,gi,gen,IN,ptr[0],ptr[1],ptr[2],ptr[3],
  ...ptr.slice(end,end+11),work_]);
 const emb=[ptr[end+11],ptr[end+12]].map(p=>new Float32Array(memory.buffer,p,EMB).slice());
 return{
  /* the raw answer for one position: move logits (4352) and [loss,draw,win] logits */
  run(hist,selfElo,oppoElo){
   const x=new Float32Array(memory.buffer,tokens,T*IN);x.fill(0);
   const last=hist.slice(-HIST),pad=HIST-last.length;
   for(let h=0;h<HIST;h++){
    const s=last[Math.max(0,h-pad)],black=s.t==='b';
    /* each position is seen from the side that was to move in it */
    for(let i=0;i<64;i++){const p=s.b[i];if(!p)continue;
     const sq=(black?i>>3:7-(i>>3))*8+(i&7),mine=(p<'a')!==black;
     x[sq*IN+h*12+PIECES.indexOf(p.toUpperCase())+(mine?0:6)]=1}
   }
   [selfElo,oppoElo].forEach((elo,k)=>{
    const a=Math.max(0,Math.min(5000,elo))/5000;
    for(let j=0;j<EMB;j++){const v=a*emb[0][j]+(1-a)*emb[1][j],c=HIST*12+k*EMB+j;for(let q=0;q<64;q++)x[q*IN+c]=v}
   });
   instance.exports.forward(cfg,tokens,pol,val);
   return{pol:new Float32Array(memory.buffer,pol,POL).slice(),val:new Float32Array(memory.buffer,val,3).slice()};
  }
 };
}
/* where a move sits in the answer: from and to squares as the side to move sees them; castling is the king's two-square
   step (in Fisher random, the king taking its rook, as the net learnt it) */
function index(m,black){
 const fy=black?m.fy:7-m.fy,ty=black?m.ty:7-m.ty;
 const tx=m.k==='c'&&m.rk!==undefined&&!(m.fx===4&&(m.rk===0||m.rk===7))?m.rk:m.tx;
 if(m.pr)return 4096+m.fx*32+tx*4+PROMO.indexOf(m.pr);
 return(fy*8+m.fx)*64+ty*8+tx;
}
const softmax=a=>{const mx=Math.max(...a),e=a.map(x=>Math.exp(x-mx)),s=e.reduce((x,y)=>x+y,0);return e.map(x=>x/s)};
/* every legal move (a promotion once for each piece) with its probability, and the side to move's win/draw/loss */
function judge(net,hist,legal,elo,oppo){
 const cur=hist[hist.length-1],black=cur.t==='b',out=net.run(hist,elo,oppo===undefined?elo:oppo),moves=[];
 for(const m of legal){
  const p=cur.b[m.fy*8+m.fx],promo=(p==='P'&&m.ty===0)||(p==='p'&&m.ty===7);
  if(promo&&!m.pr)for(const z of PROMO)moves.push({...m,pr:z});else moves.push(m);
 }
 const P=moves.length?softmax(moves.map(m=>out.pol[index(m,black)])):[],w=softmax([...out.val]);
 return{moves,probs:P,wdl:[w[2],w[1],w[0]]};
}
const pairs=(net,hist,legal,elo)=>{const j=judge(net,hist,legal,elo);return j.moves.map((m,i)=>[m.fx+','+m.fy+','+m.tx+','+m.ty+','+(m.pr||''),j.probs[i]])};
root.Maia3Core={open,judge,pairs,index};
if(typeof module!=='undefined')module.exports=root.Maia3Core;
})();
