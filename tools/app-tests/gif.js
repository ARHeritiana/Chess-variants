/* The GIF encoder (www/js/gif.js), checked with a GIF reader written here: every picture comes back as it went in (up to the
   palette), the parts that did not change are not stored again, and a picture large and noisy enough to fill the LZW table
   (which then restarts) still reads back. Run: node tools/app-tests/gif.js */
const fs=require('fs'),path=require('path');
global.window={};global.document={getElementById:()=>null};global.btoa=s=>Buffer.from(s,'binary').toString('base64');
const G=new Function(fs.readFileSync(path.join(__dirname,'../../app/src/main/assets/www/js/gif.js'),'utf8')+';return GifExport')();
let bad=0;const ok=(c,m,got)=>{if(!c){bad++;console.error('FAIL: '+m+(got===undefined?'':' '+JSON.stringify(got)))}else console.log('ok  '+m)};

/* a GIF reader: frames as RGBA, honouring the transparent colour and "leave in place" */
function decode(u8){
 let p=6;const W=u8[p]|u8[p+1]<<8,H=u8[p+2]|u8[p+3]<<8,flags=u8[p+4];p+=7;
 const gt=[];if(flags&0x80){const n=2<<(flags&7);for(let i=0;i<n;i++){gt.push([u8[p],u8[p+1],u8[p+2]]);p+=3}}
 const canvas=new Uint8Array(W*H*4),frames=[],delays=[];let tr=-1,dl=0,loop=false;
 while(u8[p]!==0x3B){
  if(u8[p]===0x21){const l=u8[p+1];p+=2;
   if(l===0xF9){if(u8[p+1]&1)tr=u8[p+4];else tr=-1;dl=u8[p+2]|u8[p+3]<<8}
   if(l===0xFF&&String.fromCharCode(...u8.slice(p+1,p+12))==='NETSCAPE2.0')loop=true;
   while(u8[p]){p+=u8[p]+1}p++;continue}
  if(u8[p]!==0x2C)throw new Error('bad block '+u8[p]+' at '+p);
  const x0=u8[p+1]|u8[p+2]<<8,y0=u8[p+3]|u8[p+4]<<8,w=u8[p+5]|u8[p+6]<<8,h=u8[p+7]|u8[p+8]<<8;p+=10;
  const mcs=u8[p++],data=[];while(u8[p]){for(let i=1;i<=u8[p];i++)data.push(u8[p+i]);p+=u8[p]+1}p++;
  /* LZW */
  const CLEAR=1<<mcs,END=CLEAR+1;let bits=mcs+1,dict=[],out=[],prev=null,cur=0,have=0,di=0;
  const reset=()=>{dict=[];for(let i=0;i<CLEAR+2;i++)dict.push([i]);bits=mcs+1;prev=null};reset();
  for(;;){
   while(have<bits&&di<data.length){cur|=data[di++]<<have;have+=8}
   if(have<bits)break;
   const code=cur&((1<<bits)-1);cur>>>=bits;have-=bits;
   if(code===CLEAR){reset();continue}if(code===END)break;
   let e;
   if(code<dict.length)e=dict[code];else e=prev.concat(prev[0]);
   for(const v of e)out.push(v);
   if(prev)dict.push(prev.concat(e[0]));
   prev=e;if(dict.length===(1<<bits)&&bits<12)bits++;
  }
  ok(out.length===w*h,'picture '+frames.length+': '+w+'x'+h+' pixels decoded',out.length);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=out[y*w+x];if(v===tr)continue;const k=((y+y0)*W+x+x0)*4,c=gt[v];canvas[k]=c[0];canvas[k+1]=c[1];canvas[k+2]=c[2];canvas[k+3]=255}
  frames.push(canvas.slice());delays.push(dl);
 }
 return{W,H,frames,delays,loop};
}
const mk=(W,H,f)=>{const d=new Uint8ClampedArray(W*H*4);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const c=f(x,y),i=(y*W+x)*4;d[i]=c[0];d[i+1]=c[1];d[i+2]=c[2];d[i+3]=255}return{w:W,h:H,data:d}};
const worst=(a,b)=>{let m=0;for(let i=0;i<a.length;i+=4)for(let c=0;c<3;c++)m=Math.max(m,Math.abs(a[i+c]-b[i+c]));return m};

/* 1. a small board-like animation: a square moves */
{const W=96,frames=[0,1,2,3,4,5].map(f=>mk(W,W,(x,y)=>{const sq=((x>>4)+(y>>4))&1;let c=sq?[118,150,86]:[238,238,210];if(x>>4===f&&y>>4===f)c=[20,20,20];if((x-40)**2+(y-50)**2<200+f*30)c=[200,30+f*30,60];return c}));
 const u8=G.encode(frames,{delays:[50,50,50,50,50,200]}),r=decode(u8);
 ok(String.fromCharCode(...u8.slice(0,6))==='GIF89a','header');
 ok(r.W===W&&r.H===W&&r.frames.length===6,'size and number of pictures',[r.W,r.H,r.frames.length]);
 ok(r.loop,'loops for ever');ok(r.delays.join()==='50,50,50,50,50,200','delays kept',r.delays);
 r.frames.forEach((f,i)=>ok(worst(f,frames[i].data)===0,'picture '+i+' identical'));
 ok(u8.length<frames.length*W*W/4,'later pictures are smaller than a full one',u8.length);
}
/* 2. two identical pictures: the second still exists (it carries the delay) */
{const a=mk(32,32,(x,y)=>[x*7,y*7,99]),r=decode(G.encode([a,a],{delays:[10,300]}));
 ok(r.frames.length===2&&r.delays[1]===300,'an unchanged picture keeps its delay',r.delays);ok(worst(r.frames[1],r.frames[0])===0,'and looks the same as the first');}
/* 3. noise: fills the 4096-entry table several times over; colours are reduced to 255, so only the size is exact */
{let s=12345;const rnd=()=>(s=(s*1103515245+12345)%2147483648)/2147483648;
 const fr=[0,1].map(()=>mk(200,200,()=>{const v=Math.floor(rnd()*40)*6;return[v,255-v,(v*3)%256]}));
 const r=decode(G.encode(fr,{}));ok(r.frames.length===2&&r.W===200,'noise: table restarts, pictures read back');
 ok(worst(r.frames[0],fr[0].data)<=8,'noise: colours close',worst(r.frames[0],fr[0].data));}
/* 4. many colours: reduced to one palette, still close */
{const a=mk(120,120,(x,y)=>[x*2,y*2,(x+y)]),r=decode(G.encode([a],{}));ok(worst(r.frames[0],a.data)<=40,'gradient: palette close',worst(r.frames[0],a.data));}
if(bad){console.error(bad+' failed');process.exit(1)}console.log('all ok');
