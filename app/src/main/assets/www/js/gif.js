/* Save the game on the board as an animated GIF: one picture per position, the last move marked, the look and pieces of the
   chosen theme. Everything is drawn and encoded here (no library): the palette is made from the pictures themselves (median cut),
   and a picture after the first holds only the part that changed. Loaded after app.js (needs snaps, mlog, TH, Pieces).
   GifExport.encode(frames, opt) is pure (frames = [{w,h,data: RGBA}]) so a test can run it without a page. */
const Media=(()=>{
 const w=new Map();let seq=0;
 window.__media=(type,json)=>{let d={};try{d=JSON.parse(json)}catch(e){}const f=w.get(d.id);if(f){w.delete(d.id);f(type,d)}};
 return{id:f=>{const i=++seq;w.set(i,f);return i}};
})();
const GifExport=(()=>{
 /* ───── encoder ───── */
 function palette(frames){
  const N=32768,cn=new Float64Array(N),sr=new Float64Array(N),sg=new Float64Array(N),sb=new Float64Array(N);
  for(const f of frames){const d=f.data;
   for(let i=0;i<d.length;i+=4){const k=(d[i]>>3)<<10|(d[i+1]>>3)<<5|d[i+2]>>3;cn[k]++;sr[k]+=d[i];sg[k]+=d[i+1];sb[k]+=d[i+2]}
  }
  const cols=[];
  for(let k=0;k<N;k++)if(cn[k])cols.push({k,n:cn[k],r:sr[k]/cn[k],g:sg[k]/cn[k],b:sb[k]/cn[k]});
  let boxes=[cols];
  while(boxes.length<255){
   let bi=-1,best=0;
   boxes.forEach((b,i)=>{if(b.length>1){const n=b.reduce((s,c)=>s+c.n,0);if(n>best){best=n;bi=i}}});
   if(bi<0)break;
   const b=boxes[bi],ch=['r','g','b'].map(c=>{let lo=255,hi=0;for(const x of b){if(x[c]<lo)lo=x[c];if(x[c]>hi)hi=x[c]}return hi-lo}),
    c=['r','g','b'][ch.indexOf(Math.max(...ch))];
   b.sort((p,q)=>p[c]-q[c]);
   const half=b.reduce((s,x)=>s+x.n,0)/2;let acc=0,cut=1;
   for(let i=0;i<b.length-1;i++){acc+=b[i].n;cut=i+1;if(acc>=half)break}
   boxes.splice(bi,1,b.slice(0,cut),b.slice(cut));
  }
  const pal=boxes.map(b=>{const n=b.reduce((s,c)=>s+c.n,0);return[b.reduce((s,c)=>s+c.r*c.n,0)/n,b.reduce((s,c)=>s+c.g*c.n,0)/n,b.reduce((s,c)=>s+c.b*c.n,0)/n].map(Math.round)}),
   lut=new Uint8Array(N);
  for(const{k}of cols){
   const r=(k>>10)<<3|4,g=(k>>5&31)<<3|4,b=(k&31)<<3|4;let bi=0,bd=1e9;
   for(let i=0;i<pal.length;i++){const p=pal[i],d=(p[0]-r)**2+(p[1]-g)**2+(p[2]-b)**2;if(d<bd){bd=d;bi=i}}
   lut[k]=bi;
  }
  return{pal,lut};
 }
 /* GIF's variable-width LZW, minimum code size 8 */
 function lzw(px,out){
  const CLEAR=256,END=257;let bits=9,next=258,dict=new Map(),cur=0,have=0;const buf=[];
  const put=(c)=>{cur|=c<<have;have+=bits;while(have>=8){buf.push(cur&255);cur>>>=8;have-=8}};
  put(CLEAR);
  let pre=px[0];
  for(let i=1;i<px.length;i++){
   const c=px[i],key=pre<<8|c,hit=dict.get(key);
   if(hit!==undefined){pre=hit;continue}
   put(pre);
   if(next<4096){dict.set(key,next++);if(next-1===(1<<bits)&&bits<12)bits++}
   else{put(CLEAR);dict=new Map();next=258;bits=9}
   pre=c;
  }
  put(pre);put(END);if(have>0)buf.push(cur&255);
  out.push(8);
  for(let i=0;i<buf.length;i+=255){const n=Math.min(255,buf.length-i);out.push(n);for(let j=0;j<n;j++)out.push(buf[i+j])}
  out.push(0);
 }
 /* opt.delays: hundredths of a second for each frame */
 function encode(frames,opt){
  opt=opt||{};
  const W=frames[0].w,H=frames[0].h,{pal,lut}=palette(frames),T=255,out=[];
  const w16=n=>out.push(n&255,n>>8&255);
  for(const ch of'GIF89a')out.push(ch.charCodeAt(0));
  w16(W);w16(H);out.push(0xF7,0,0);/* global table of 256, 8 bits */
  for(let i=0;i<256;i++){const p=pal[i]||[0,0,0];out.push(p[0],p[1],p[2])}
  out.push(0x21,0xFF,11);for(const ch of'NETSCAPE2.0')out.push(ch.charCodeAt(0));out.push(3,1,0,0,0);/* loop for ever */
  let prev=null;
  frames.forEach((f,fi)=>{
   const d=f.data,idx=new Uint8Array(W*H);
   for(let i=0,j=0;j<W*H;i+=4,j++)idx[j]=lut[(d[i]>>3)<<10|(d[i+1]>>3)<<5|d[i+2]>>3];
   let x0=0,y0=0,x1=W-1,y1=H-1;
   if(prev){
    x0=W;y0=H;x1=-1;y1=-1;
    for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(idx[y*W+x]!==prev[y*W+x]){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
    if(x1<0){x0=y0=x1=y1=0}/* nothing changed: one transparent pixel keeps the delay */
   }
   const w=x1-x0+1,h=y1-y0+1,sub=new Uint8Array(w*h);
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){const k=(y+y0)*W+x+x0;sub[y*w+x]=prev&&idx[k]===prev[k]?T:idx[k]}
   const dl=(opt.delays&&opt.delays[fi])||100;
   out.push(0x21,0xF9,4,prev?0x05:0x04,dl&255,dl>>8&255,T,0);/* leave in place; transparent colour 255 */
   out.push(0x2C);w16(x0);w16(y0);w16(w);w16(h);out.push(0);
   lzw(sub,out);
   prev=idx;
  });
  out.push(0x3B);
  return Uint8Array.from(out);
 }
 function b64(u8){let s='';for(let i=0;i<u8.length;i+=0x8000)s+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000));return btoa(s)}

 /* ───── the game on the board → pictures ───── */
 const SQ=48,PAD=0;
 function positions(){
  /* snaps[i] is the position after i moves, except that the one the game stands in now is not in it: that is s */
  const out=[],lm=i=>{const mv=mlog[i-1];return mv?[mv.fx,mv.fy,mv.tx,mv.ty]:null};
  for(let i=0;i<snaps.length;i++)out.push({b:snaps[i].s.b,last:lm(i)});
  out.push({b:s.b,last:lm(snaps.length)});
  return out;
 }
 function draw(g,pos,flip){
  const Q=TH.pal,N=8*SQ+2*PAD,at=(x,y)=>flip?[7-x,7-y]:[x,y];
  g.fillStyle=Q.card||'#fff';g.fillRect(0,0,N,N);
  for(let y=0;y<8;y++)for(let x=0;x<8;x++){g.fillStyle=(x+y)%2?Q.ds:Q.ls;g.fillRect(PAD+x*SQ,PAD+y*SQ,SQ,SQ)}
  if(pos.last){for(const[fx,fy]of[[pos.last[0],pos.last[1]],[pos.last[2],pos.last[3]]]){const[x,y]=at(fx,fy);g.fillStyle='rgba('+(Q.hrgb||'255,220,0')+',.5)';g.fillRect(PAD+x*SQ,PAD+y*SQ,SQ,SQ)}}
  g.font='bold 11px sans-serif';g.textBaseline='top';
  for(let i=0;i<8;i++){
   const lx=flip?7-i:i,ly=flip?i:7-i;
   g.fillStyle=(i+(flip?0:0))%2?Q.ls:Q.ds;g.textAlign='right';g.fillText('abcdefgh'[lx],PAD+(i+1)*SQ-3,PAD+8*SQ-14);
   g.fillStyle=(i+1)%2?Q.ls:Q.ds;g.textAlign='left';g.fillText(String(ly+1),PAD+3,PAD+i*SQ+2);
  }
  for(let y=0;y<8;y++)for(let x=0;x<8;x++){
   const p=pos.b[y*8+x];if(!p)continue;const im=Pieces.img(p);if(!im)continue;
   const[dx,dy]=at(x,y);g.drawImage(im,PAD+dx*SQ+1,PAD+dy*SQ+1,SQ-2,SQ-2);
  }
 }
 function frames(){
  const ps=positions(),N=8*SQ+2*PAD,c=document.createElement('canvas');c.width=c.height=N;
  const g=c.getContext('2d',{willReadFrequently:true}),flip=typeof flipped==='function'&&flipped(),out=[];
  for(const p of ps){draw(g,p,flip);out.push({w:N,h:N,data:g.getImageData(0,0,N,N).data.slice()})}
  return out;
 }
 const delays=n=>Array.from({length:n},(_,i)=>i===0?120:i===n-1?300:90);

 /* ───── saving: Android's file screen in the app (MainActivity.saveFile), a download in a browser ───── */
 function save(u8,name,mime){
  const N=typeof NA!=='undefined'?NA:null;
  if(N&&typeof N.saveFile==='function')return new Promise(res=>{
   const id=Media.id(t=>res(t));
   N.saveFile(id,name,mime,b64(u8));
  });
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([u8],{type:mime}));a.download=name;
  document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000);
  return Promise.resolve('saved');
 }
 let busy=false;
 async function exportGame(){
  if(busy)return;
  if(typeof snaps==='undefined'||!snaps.length){toast(tr('Play or open a game first.'));return}
  busy=true;toast(tr('Making the GIF…'));
  try{
   await new Promise(r=>setTimeout(r,30));
   const fr=frames(),u8=encode(fr,{delays:delays(fr.length)}),d=new Date(),two=n=>String(n).padStart(2,'0');
   const r=await save(u8,'chess-game-'+d.getFullYear()+'-'+two(d.getMonth()+1)+'-'+two(d.getDate())+'.gif','image/gif');
   toast(r==='saved'?tr('GIF saved ✓'):r==='cancel'?tr('Cancelled.'):tr('The GIF could not be saved.'));
  }catch(e){console.error(e);toast(tr('The GIF could not be made.'))}
  finally{busy=false}
 }
 const b=document.getElementById('gifg');if(b)b.onclick=()=>GifExport.exportGame();
 return{encode,exportGame,frames,palette};
})();
