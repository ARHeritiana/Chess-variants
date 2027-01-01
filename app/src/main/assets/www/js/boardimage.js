/* Read a chess position from a picture (a screenshot of a board) and open it in the board editor.
   How it works, all on the phone: (1) find the board: the two square colours of the picture are the pair of common colours
   that tile an 8x8 grid best; (2) per square, the square's own colour is taken from its corners (a highlighted square is fine),
   and what differs from it is the piece, leaving out what has a colour of its own (arrows, glows, badges); (3) the piece's silhouette is matched with the silhouettes of the app's own piece sets
   (classic = the Lichess default, and Merida), its colour comes from how light the silhouette is; (4) the side with more White
   pieces on its half is taken to be at the bottom.  Limits: flat square colours (no wood or marble boards), no dots drawn over the pieces, pieces of an ordinary shape.  Only the pieces are read; the editor is where the user fixes
   what was misread, and where side to move and castling are set.  Pure pieces (no page needed): BoardImage.read(ImageData). */
const BoardImage=(()=>{
 const G=20;/* silhouettes are compared on a G x G grid */
 const dist=(a,b)=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])+Math.abs(a[2]-b[2]);
 const luma=(r,g,b)=>.299*r+.587*g+.114*b;

 /* ───── 1. the board ───── */
 function colours(im){
  const {data:d,width:W,height:H}=im,cnt=new Map();
  for(let y=0;y<H;y+=2)for(let x=0;x<W;x+=2){
   const i=(y*W+x)*4,k=(d[i]>>3)<<10|(d[i+1]>>3)<<5|d[i+2]>>3;let e=cnt.get(k);
   if(!e){e=[0,0,0,0];cnt.set(k,e)}e[0]++;e[1]+=d[i];e[2]+=d[i+1];e[3]+=d[i+2];
  }
  return[...cnt.values()].sort((a,b)=>b[0]-a[0]).slice(0,14).map(e=>[Math.round(e[1]/e[0]),Math.round(e[2]/e[0]),Math.round(e[3]/e[0])]);
 }
 /* the longest stretch of values that reach a share of the largest */
 function run(a,share){
  /* (a column or row of blended pixels between two squares of a scaled picture must not cut the stretch: look 2 ahead and behind) */
  a=Array.from(a,(v,i)=>Math.max(v,a[i-1]||0,a[i-2]||0,a[i+1]||0,a[i+2]||0));
  const m=Math.max(...a);if(!m)return null;
  let best=null,s=-1;
  for(let i=0;i<=a.length;i++){
   const on=i<a.length&&a[i]>=m*share;
   if(on&&s<0)s=i;
   if(!on&&s>=0){if(!best||i-s>best[1]-best[0])best=[s,i];s=-1}
  }
  return best;
 }
 function corner(im,x,y,n){/* mean colour of an n x n patch */
  const {data:d,width:W}=im;let r=0,g=0,b=0,c=0;
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const k=((y+j)*W+x+i)*4;r+=d[k];g+=d[k+1];b+=d[k+2];c++}
  return[r/c,g/c,b/c];
 }
 function cellBg(im,R,cx,cy,want){
  const cw=R.w/8,ch=R.h/8,n=Math.max(2,Math.round(Math.min(cw,ch)*.1)),x0=R.x+cx*cw,y0=R.y+cy*ch,ps=[];
  for(const[ox,oy]of[[.04,.04],[.96,.04],[.96,.96],[.04,.96]]){
   const x=Math.min(im.width-n,Math.max(0,Math.round(x0+ox*cw-(ox>.5?n:0)))),y=Math.min(im.height-n,Math.max(0,Math.round(y0+oy*ch-(oy>.5?n:0))));
   ps.push(corner(im,x,y,n));
  }
  /* the corners that agree with each other are the square (one with a coordinate letter in it, or two that an arrow
     crosses, do not matter); when two and two disagree, the pair nearer the colour the square should have wins */
  let best=null;
  for(let a=0;a<4;a++){
   const g=ps.filter(p=>dist(p,ps[a])<24),m=[0,1,2].map(c=>g.reduce((t,p)=>t+p[c],0)/g.length),
    sc=g.length*1000-(want?Math.min(dist(m,want),500):0);
   if(!best||sc>best.sc)best={sc,m};
  }
  return best.m;
 }
 /* where the grid lies inside a stretch that may also hold a margin of the same colour as one of the squares: the edges between
    a light and a dark square sit at x0 + k*cell (k = 0..8); take the start and the cell size that hit the most of them */
 function grid(edge,lo,hi){
  let best=null;
  for(let cw=(hi-lo)/8;cw>=(hi-lo)/8*.78;cw-=.5){
   for(let x0=lo;x0+8*cw<=hi+1;x0++){
    let sc=0;for(let k=0;k<=8;k++){const x=Math.round(x0+k*cw);let m=0;for(let d=-1;d<=1;d++){const v=edge[Math.min(edge.length-1,Math.max(0,x+d))];if(v>m)m=v}sc+=m}
    if(!best||sc>best.sc+1e-9)best={sc,x0,cw};
   }
  }
  return best;
 }
 function findBoard(im){
  const {data:d,width:W,height:H}=im,cols=colours(im);let best=null;
  for(let a=0;a<cols.length;a++)for(let b=0;b<cols.length;b++){
   const A=cols[a],B=cols[b];
   if(luma(...A)<=luma(...B)+8||dist(A,B)<30)continue;/* A the lighter of the two */
   const rows=new Float32Array(H),cs=new Float32Array(W),cls=new Uint8Array(W*H);
   for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const i=(y*W+x)*4,p=[d[i],d[i+1],d[i+2]],ia=dist(p,A)<26,ib=!ia&&dist(p,B)<26;
    if(ia||ib){rows[y]++;cs[x]++;cls[y*W+x]=ia?1:2}
   }
   const ry=run(rows,.12),rx=run(cs,.12);
   if(!ry||!rx)continue;
   let w=rx[1]-rx[0],h=ry[1]-ry[0];
   if(w<64||h<64)continue;
   const ex=new Float32Array(W),ey=new Float32Array(H);
   /* (a picture that was scaled has a blended pixel or two between squares: look across them) */
   for(let y=ry[0];y<ry[1];y++)for(let x=rx[0];x<rx[1];x++){
    const c=cls[y*W+x];if(!c)continue;
    const r=(x+1<W&&cls[y*W+x+1])||(x+2<W&&cls[y*W+x+2])||0,v=(y+1<H&&cls[(y+1)*W+x])||(y+2<H&&cls[(y+2)*W+x])||0;
    if(r&&r!==c)ex[x+1]++;
    if(v&&v!==c)ey[y+1]++;
   }
   const gx=grid(ex,rx[0],rx[1]),gy=grid(ey,ry[0],ry[1]);
   if(!gx||!gy)continue;
   const R={x:Math.round(gx.x0),y:Math.round(gy.x0),w:Math.round(8*gx.cw),h:Math.round(8*gy.cw)};
   if(R.w<64||R.h<64||Math.abs(R.w-R.h)>.08*Math.max(R.w,R.h)||R.x+R.w>W||R.y+R.h>H)continue;
   /* how well the corners of the 64 squares alternate between the two colours (a square with a highlight, a few, may differ) */
   let good=0;
   for(let cy=0;cy<8;cy++)for(let cx=0;cx<8;cx++){
    const bg=cellBg(im,R,cx,cy),want=(cx+cy)%2?B:A,other=(cx+cy)%2?A:B;
    if(dist(bg,want)<30)good++;else if(dist(bg,other)>30)good+=.3;
   }
   const sc=good/64;
   if(sc>=.8&&(!best||sc>best.sc))best={R,sc,A,B};
  }
  return best;
 }

 /* ───── 2. silhouettes ───── */
 /* mask (w x h, 1 = piece) -> its largest piece with holes filled, the box of it, and a G x G picture of the box */
 /* fill holes: whatever the border cannot reach is inside */
 function fill(mask,w,h){
  const out=new Uint8Array(w*h).fill(1),st=[];
  const push=(x,y)=>{if(x>=0&&y>=0&&x<w&&y<h&&!mask[y*w+x]&&out[y*w+x]){out[y*w+x]=0;st.push(y*w+x)}};
  for(let x=0;x<w;x++){push(x,0);push(x,h-1)}for(let y=0;y<h;y++){push(0,y);push(w-1,y)}
  while(st.length){const k=st.pop(),x=k%w,y=k/w|0;push(x+1,y);push(x-1,y);push(x,y+1);push(x,y-1)}
  return out;
 }
 function shape(mask,w,h){
  const out=fill(mask,w,h);
  /* the largest connected piece (a crumb of a coordinate letter or a shadow is not the piece) */
  const lab=new Int32Array(w*h);let bestN=0,bestL=0,L=0;
  for(let s=0;s<w*h;s++){if(!out[s]||lab[s])continue;L++;let n=0;const q=[s];lab[s]=L;
   while(q.length){const k=q.pop();n++;const x=k%w,y=k/w|0;
    for(const[nx,ny]of[[x+1,y],[x-1,y],[x,y+1],[x,y-1]])if(nx>=0&&ny>=0&&nx<w&&ny<h){const j=ny*w+nx;if(out[j]&&!lab[j]){lab[j]=L;q.push(j)}}}
   if(n>bestN){bestN=n;bestL=L}}
  let x0=w,y0=h,x1=-1,y1=-1;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(lab[y*w+x]===bestL){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
  if(x1<0)return null;
  const bw=x1-x0+1,bh=y1-y0+1,g=new Float32Array(G*G);
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)if(lab[y*w+x]===bestL){
   g[Math.min(G-1,(y-y0)*G/bh|0)*G+Math.min(G-1,(x-x0)*G/bw|0)]+=1;
  }
  /* share of each G x G block that the piece fills */
  const per=(bw/G)*(bh/G);for(let i=0;i<g.length;i++)g[i]=Math.min(1,g[i]/per);
  /* width of the piece at 12 heights (1 = the widest part of the box), where its mass is left or right of the middle */
  const prof=[];let left=0,right=0;
  for(let s=0;s<12;s++){let m=0;const ya=y0+Math.floor(s*bh/12),yb=y0+Math.max(Math.floor((s+1)*bh/12),Math.floor(s*bh/12)+1);
   for(let y=ya;y<yb;y++){let c=0;for(let x=x0;x<=x1;x++)if(lab[y*w+x]===bestL){c++;if(x-x0<bw/2)left++;else right++}if(c>m)m=c}
   prof.push(m/bw)}
  return{g,prof,asym:(left-right)/(left+right||1),box:[x0,y0,bw,bh],lab,label:bestL,area:bestN};
 }
 const KINDS='pnbrqk';
 /* templates: the silhouettes of the app's two piece sets (drawn with Pieces.svgOf), built once */
 let TPL=null;
 async function templates(){
  if(TPL)return TPL;
  const pc={wf:'#fff',ws:'#000',bf:'#000',bs:'#000',bd:'#fff'},N=96,t=[];
  const img=s=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s)});
  for(const set of['classic','merida'])for(const k of KINDS){
   const svg=Pieces.svgOf(set,k.toUpperCase(),{...pc,set});if(!svg)continue;
   const im=await img(svg);if(!im)continue;
   const c=document.createElement('canvas');c.width=c.height=N;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0,N,N);
   const d=g.getImageData(0,0,N,N).data,m=new Uint8Array(N*N);for(let i=0;i<N*N;i++)m[i]=d[i*4+3]>100?1:0;
   const sh=shape(m,N,N);if(sh)t.push({k,set,g:sh.g,prof:sh.prof,asym:sh.asym,ar:sh.box[3]/sh.box[2],hs:sh.box[3]/N});
  }
  return TPL=t;
 }

 /* ───── 3. the squares ───── */
 const CHROMA=48;
 function readCell(im,R,cx,cy,A,B){
  const {data:d,width:W}=im,cw=R.w/8,ch=R.h/8,ix=Math.round(cw*.05),iy=Math.round(ch*.05);
  const x0=Math.round(R.x+cx*cw)+ix,y0=Math.round(R.y+cy*ch)+iy,w=Math.round(cw)-2*ix,h=Math.round(ch)-2*iy,bg=cellBg(im,R,cx,cy,(cx+cy)%2?B:A);
  let mask=new Uint8Array(w*h),n=0;
  /* a piece is black, white or grey: a pixel with a colour of its own (a drawn arrow, a red check glow, a green or yellow
     highlight badge, a blue coordinate letter) is not part of it, and what it covers of the piece is a hole that gets filled */
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=((y0+y)*W+x0+x)*4,r=d[i],g=d[i+1],b=d[i+2];
   if(dist([r,g,b],bg)>60&&Math.max(r,g,b)-Math.min(r,g,b)<CHROMA){mask[y*w+x]=1;n++}}
  if(n<w*h*.05)return null;/* empty */
  mask=fill(mask,w,h);
  const sh=shape(mask,w,h);if(!sh||sh.area<w*h*.08)return null;
  /* a piece fills most of the height of its square, and is not as wide as a square: a line of text or a badge is neither */
  if(sh.box[3]<h*.5||sh.box[2]<w*.3)return null;
  /* the piece's own colour: the middle of its silhouette, without the outline (which is dark on both colours) */
  let in_=new Uint8Array(w*h);for(let k=0;k<w*h;k++)in_[k]=sh.lab[k]===sh.label?1:0;
  const r=Math.max(2,Math.round(Math.min(w,h)*.07));
  for(let it=0;it<r;it++){const nx=new Uint8Array(w*h);
   for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const k=y*w+x;if(in_[k]&&in_[k-1]&&in_[k+1]&&in_[k-w]&&in_[k+w])nx[k]=1}
   in_=nx}
  let ls=[];const grab=m=>{for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(m[y*w+x]){const i=((y0+y)*W+x0+x)*4;ls.push(luma(d[i],d[i+1],d[i+2]))}};
  grab(in_);
  if(ls.length<20){ls=[];grab(sh.lab.map(v=>v===sh.label?1:0))}
  ls.sort((a,b)=>a-b);
  const med=ls[ls.length>>1];
  return{sh,white:med>130,med,hs:sh.box[3]/h};
 }
 function kindOf(c,tpl,only){
  const scores={};
  for(const t of tpl){
   if(only&&!only.includes(t.k))continue;
   let e=0;for(let i=0;i<G*G;i++)e+=Math.abs(c.sh.g[i]-t.g[i]);e/=G*G;
   let pe=0;for(let i=0;i<12;i++)pe+=Math.abs(c.sh.prof[i]-t.prof[i]);pe/=12;
   e=.4*e+pe+.3*Math.abs(c.sh.box[3]/c.sh.box[2]-t.ar)+1.2*Math.abs(c.hs-t.hs)+.6*Math.abs(c.sh.asym-t.asym);
   if(scores[t.k]===undefined||e<scores[t.k])scores[t.k]=e;
  }
  const r=Object.entries(scores).sort((a,b)=>a[1]-b[1]);
  return{k:r[0][0],margin:r[1]?r[1][1]-r[0][1]:1};
 }

 /* im: ImageData -> {fen (pieces only), found, flipped, pieces, unsure, kings:{w,b}} or null when no board is found */
 async function read(im){
  const f=findBoard(im);if(!f)return null;
  const tpl=await templates(),R=f.R,cells=[];
  for(let cy=0;cy<8;cy++)for(let cx=0;cx<8;cx++){
   const c=readCell(im,R,cx,cy,f.A,f.B);
   cells.push(c?{...kindOf(c,tpl),white:c.white,hs:c.hs,bw:c.sh.box[2]/(R.w/8),fill:c.sh.area/(c.sh.box[2]*c.sh.box[3]),c}:null);
  }
  /* the pawns of the picture are its smallest pieces and there are many of them: a piece clearly taller than they are is not
     a pawn, whatever its silhouette says (another piece set draws a slim bishop that an outline of the app's sets does not fit) */
  const pawns=cells.filter(c=>c&&c.k==='p'),med=f=>{const a=pawns.map(f).sort((x,y)=>x-y);return a[a.length>>1]};
  if(pawns.length>=3){
   const mh=med(c=>c.hs),mw=med(c=>c.bw);
   /* (a king or a queen is also a lot wider than a pawn: the rest of the pieces are about as wide) */
   const fixed=cells.filter(c=>c&&!(c.k==='p'&&c.hs>mh*1.12));
   for(const c of cells)if(c&&c.k==='p'&&c.hs>mh*1.12){
    /* (and a piece is not the kind that other squares of the picture show, if it looks clearly different from them: a slim
       bishop is not one of the rooks) */
    const ok=(c.bw>mw*1.3?['q','k']:['n','b','r']).filter(k=>k!=='n'||Math.abs(c.c.sh.asym)>.12).filter(k=>{const o=fixed.filter(x=>x.k===k);return!o.length||o.some(x=>Math.abs(x.hs-c.hs)<.05&&Math.abs(x.fill-c.fill)<.07)});
    const r=kindOf(c.c,tpl,ok.length?ok:undefined);c.k=r.k;c.margin=Math.min(c.margin,r.margin)}
  }
  /* White is on the bottom half in an ordinary picture; else the picture is from Black's side */
  let top=0,bot=0;cells.forEach((c,i)=>{if(c&&c.white){if(i<32)top++;else bot++}});
  const flipped=top>bot;
  let pieces=0,unsure=0;const kings={w:0,b:0},rows=[];
  for(let y=0;y<8;y++){let s='',n=0;
   for(let x=0;x<8;x++){
    const c=cells[flipped?63-(y*8+x):y*8+x];
    if(!c){n++;continue}
    if(n){s+=n;n=0}
    const p=c.white?c.k.toUpperCase():c.k;s+=p;pieces++;if(c.margin<.04)unsure++;if(p==='K')kings.w++;if(p==='k')kings.b++;
   }
   if(n)s+=n;rows.push(s);
  }
  if(pieces>32)return null;/* more than a chess set holds: the squares are not flat (wood, marble, stripes), so nothing here is a piece */
  return{fen:rows.join('/'),flipped,pieces,unsure,kings,score:f.sc};
 }

 /* ───── the picture, from Android's picker or a browser's file input ───── */
 function decode(src){
  return new Promise((res,rej)=>{
   const i=new Image();
   i.onload=()=>{const k=Math.min(1,1600/Math.max(i.naturalWidth,i.naturalHeight)),w=Math.round(i.naturalWidth*k),h=Math.round(i.naturalHeight*k),
    c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(i,0,0,w,h);res(g.getImageData(0,0,w,h))};
   i.onerror=()=>rej(new Error('not a picture'));i.src=src;
  });
 }
 function pick(){
  const N=typeof NA!=='undefined'?NA:null;
  if(N&&typeof N.pickImage==='function')return new Promise(res=>{
   const id=Media.id((t,d)=>res(t==='image'?'data:image/png;base64,'+d.png:t==='cancel'?null:undefined));
   N.pickImage(id);
  });
  return new Promise(res=>{
   const i=document.createElement('input');i.type='file';i.accept='image/*';
   i.onchange=()=>{const f=i.files&&i.files[0];if(!f)return res(null);const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>res(undefined);r.readAsDataURL(f)};
   i.click();
  });
 }
 let busy=false;
 async function start(){
  if(busy)return;busy=true;
  try{
   const src=await pick();
   if(src===null)return;
   if(src===undefined){toast(tr('That picture could not be opened.'));return}
   toast(tr('Reading the picture…'));
   const r=await read(await decode(src));
   if(!r||r.pieces<2){toast(tr('I could not find a chessboard in that picture.'));return}
   if(!BE.on){if(typeof beAllowed==='function'&&!beAllowed())return;openEditor(null,'flat')}
   beLoad(r.fen);BE.tool='move';beDraw();
   toast(r.kings.w!==1||r.kings.b!==1?tr('Read {n} pieces. Check the kings and the rest.',{n:r.pieces}):r.unsure?tr('Read {n} pieces; {u} are uncertain. Please check the board.',{n:r.pieces,u:r.unsure}):tr('Read {n} pieces. Please check the board.',{n:r.pieces}));
  }catch(e){console.error(e);toast(tr('I could not find a chessboard in that picture.'))}
  finally{busy=false}
 }
 return{read,start,findBoard,decode,internals:{colours,run,shape,templates,readCell,kindOf}};
})();
