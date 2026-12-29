/* Chess Variants — a small QR code encoder (byte mode, error correction L or M, versions 1-40, automatic mask).
   Follows ISO/IEC 18004; the structure follows Project Nayuki's reference implementation (MIT).
   QR.make(text,'M') -> {size, dark(x,y)}; QR.svg(text,px) -> an SVG string (dark on white, with the 4-module quiet zone). */
const QR=(()=>{
 const ECW={L:[-1,7,10,15,20,26,18,20,24,30,18,20,24,26,30,22,24,28,30,28,28,28,28,30,30,26,28,30,30,30,30,30,30,30,30,30,30,30,30,30,30],
  M:[-1,10,16,26,18,24,16,18,22,22,26,30,22,22,24,24,28,28,26,26,26,26,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28]};
 const NB={L:[-1,1,1,1,1,1,2,2,2,2,4,4,4,4,4,6,6,6,6,7,8,8,9,9,10,12,12,12,13,14,15,16,17,18,19,19,20,21,22,24,25],
  M:[-1,1,1,1,2,2,4,4,4,5,5,5,8,9,9,10,10,11,13,14,16,17,17,18,20,21,23,25,26,28,29,31,33,35,37,38,40,43,45,47,49]};
 const FMT={L:1,M:0};
 const rawModules=v=>{let r=(16*v+128)*v+64;if(v>=2){const n=(v/7|0)+2;r-=(25*n-10)*n-55;if(v>=7)r-=36}return r};
 const dataCodewords=(v,e)=>(rawModules(v)>>3)-ECW[e][v]*NB[e][v];
 function gmul(x,y){let z=0;for(let i=7;i>=0;i--){z=(z<<1)^((z>>>7)*0x11d);z^=((y>>>i)&1)*x}return z}
 function rsDivisor(d){const r=new Array(d).fill(0);r[d-1]=1;let root=1;for(let i=0;i<d;i++){for(let j=0;j<d;j++){r[j]=gmul(r[j],root);if(j+1<d)r[j]^=r[j+1]}root=gmul(root,2)}return r}
 function rsRemainder(data,div){const r=div.map(()=>0);for(const b of data){const f=b^r.shift();r.push(0);div.forEach((c,i)=>r[i]^=gmul(c,f))}return r}
 function utf8(s){if(typeof TextEncoder!=='undefined')return[...new TextEncoder().encode(s)];return[...unescape(encodeURIComponent(s))].map(c=>c.charCodeAt(0))}
 function alignPos(v){if(v===1)return[];const n=(v/7|0)+2,step=v===32?26:Math.ceil((v*4+4)/(n*2-2))*2,r=[6];for(let p=v*4+10;r.length<n;p-=step)r.splice(1,0,p);return r}
 function make(text,ecl){
  const e=ecl==='L'?'L':'M',data=utf8(String(text));let v=1;
  for(;v<=40;v++){if(4+(v<10?8:16)+data.length*8<=dataCodewords(v,e)*8)break}
  if(v>40)throw new Error('text too long for a QR code');
  /* data bits: byte mode, length, bytes, terminator, padding */
  const bits=[],put=(x,n)=>{for(let i=n-1;i>=0;i--)bits.push((x>>>i)&1)};
  put(4,4);put(data.length,v<10?8:16);for(const b of data)put(b,8);
  const cap=dataCodewords(v,e)*8;put(0,Math.min(4,cap-bits.length));put(0,(8-bits.length%8)%8);
  for(let p=0xec;bits.length<cap;p^=0xec^0x11)put(p,8);
  const cw=[];for(let i=0;i<bits.length;i+=8){let b=0;for(let j=0;j<8;j++)b=b<<1|bits[i+j];cw.push(b)}
  /* error correction blocks, interleaved */
  const nb=NB[e][v],el=ECW[e][v],raw=rawModules(v)>>3,nShort=nb-raw%nb,shortLen=raw/nb|0,div=rsDivisor(el),blocks=[];
  for(let i=0,k=0;i<nb;i++){const d=cw.slice(k,k+shortLen-el+(i<nShort?0:1));k+=d.length;const ec=rsRemainder(d,div);if(i<nShort)d.push(0);blocks.push(d.concat(ec))}
  const all=[];for(let i=0;i<blocks[0].length;i++)blocks.forEach((b,j)=>{if(i!==shortLen-el||j>=nShort)all.push(b[i])});
  /* function patterns */
  const N=v*4+17,M=[...Array(N)].map(()=>new Array(N).fill(false)),F=[...Array(N)].map(()=>new Array(N).fill(false));
  const fn=(x,y,d)=>{M[y][x]=d;F[y][x]=true};
  for(let i=0;i<N;i++){fn(6,i,i%2===0);fn(i,6,i%2===0)}
  for(const [cx,cy] of[[3,3],[N-4,3],[3,N-4]])for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const x=cx+dx,y=cy+dy,d=Math.max(Math.abs(dx),Math.abs(dy));if(x>=0&&x<N&&y>=0&&y<N)fn(x,y,d!==2&&d!==4)}
  const ap=alignPos(v),na=ap.length;
  for(let i=0;i<na;i++)for(let j=0;j<na;j++){if((i===0&&j===0)||(i===0&&j===na-1)||(i===na-1&&j===0))continue;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)fn(ap[i]+dx,ap[j]+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1)}
  const format=mask=>{const d=FMT[e]<<3|mask;let r=d;for(let i=0;i<10;i++)r=(r<<1)^((r>>>9)*0x537);const b=(d<<10|r)^0x5412,bit=i=>((b>>>i)&1)===1;
   for(let i=0;i<=5;i++)fn(8,i,bit(i));fn(8,7,bit(6));fn(8,8,bit(7));fn(7,8,bit(8));for(let i=9;i<15;i++)fn(14-i,8,bit(i));
   for(let i=0;i<8;i++)fn(N-1-i,8,bit(i));for(let i=8;i<15;i++)fn(8,N-15+i,bit(i));fn(8,N-8,true)};
  format(0);
  if(v>=7){let r=v;for(let i=0;i<12;i++)r=(r<<1)^((r>>>11)*0x1f25);const b=v<<12|r;for(let i=0;i<18;i++){const d=((b>>>i)&1)===1,a=N-11+i%3,c=i/3|0;fn(a,c,d);fn(c,a,d)}}
  /* data modules in the zigzag order */
  let i=0;
  for(let right=N-1;right>=1;right-=2){if(right===6)right=5;
   for(let vert=0;vert<N;vert++)for(let j=0;j<2;j++){const x=right-j,y=((right+1)&2)===0?N-1-vert:vert;
    if(!F[y][x]&&i<all.length*8){M[y][x]=((all[i>>>3]>>>(7-(i&7)))&1)===1;i++}}}
  /* choose the mask with the lowest penalty */
  const MASK=[(x,y)=>(x+y)%2===0,(x,y)=>y%2===0,x=>x%3===0,(x,y)=>(x+y)%3===0,(x,y)=>((x/3|0)+(y/2|0))%2===0,(x,y)=>x*y%2+x*y%3===0,(x,y)=>(x*y%2+x*y%3)%2===0,(x,y)=>((x+y)%2+x*y%3)%2===0];
  const applyMask=k=>{for(let y=0;y<N;y++)for(let x=0;x<N;x++)if(!F[y][x]&&MASK[k](x,y))M[y][x]=!M[y][x]};
  let best=0,bestP=Infinity;
  for(let k=0;k<8;k++){applyMask(k);format(k);const p=penalty(M,N);if(p<bestP){bestP=p;best=k}applyMask(k)}
  applyMask(best);format(best);
  return{size:N,version:v,mask:best,dark:(x,y)=>x>=0&&y>=0&&x<N&&y<N&&M[y][x]};
 }
 function penalty(M,N){
  let p=0,dark=0;const line=get=>{let run=0,prev=null;const seq=[];for(let i=0;i<N;i++){const c=get(i);seq.push(c?1:0);if(c===prev){run++;if(run===5)p+=3;else if(run>5)p++}else{run=1;prev=c}}
   const s=seq.join(''),pad='0000'+s+'0000';for(const pat of['10111010000','00001011101'])for(let k=pad.indexOf(pat);k>=0;k=pad.indexOf(pat,k+1))p+=40};
  for(let y=0;y<N;y++)line(x=>M[y][x]);for(let x=0;x<N;x++)line(y=>M[y][x]);
  for(let y=0;y<N-1;y++)for(let x=0;x<N-1;x++){const c=M[y][x];if(c===M[y][x+1]&&c===M[y+1][x]&&c===M[y+1][x+1])p+=3}
  for(let y=0;y<N;y++)for(let x=0;x<N;x++)if(M[y][x])dark++;
  return p+(Math.ceil(Math.abs(dark*20-N*N*10)/(N*N))-1)*10;
 }
 function svg(text,px,ecl){
  const q=make(text,ecl||'M'),n=q.size+8;let d='';
  for(let y=0;y<q.size;y++)for(let x=0;x<q.size;x++)if(q.dark(x,y))d+='M'+(x+4)+' '+(y+4)+'h1v1h-1z';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+n+' '+n+'" width="'+(px||200)+'" height="'+(px||200)+'" shape-rendering="crispEdges" role="img"><rect width="'+n+'" height="'+n+'" fill="#fff"/><path fill="#000" d="'+d+'"/></svg>';
 }
 return{make,svg};
})();
