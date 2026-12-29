/* The four bots' portraits, drawn here (original artwork, part of this project). Each is the same person at six ages:
   the stronger the bot is set, the older it looks. Pure: face(style, level) returns an SVG string, so it can be drawn
   and checked outside the app. */
const BotFaces=(()=>{
 /* 600 .. 2400 in steps of 100 -> years */
 const AGES=[8,9,11,12,14,16,18,21,24,27,31,35,39,43,48,53,58,64,70];
 const age=level=>AGES[Math.max(0,Math.min(18,Math.round((level-600)/100)))];
 const stage=a=>a<13?0:a<20?1:a<30?2:a<45?3:a<60?4:5;
 const INK='#232a3b',PAPER='#e9ecf2',WHITE='#fbfbf8',GREY='#c9ccd2';
 const LOOK={
  all:{skin:'#b9784f',hair:'#2a1d17',cloth:'#4f7564'},
  tac:{skin:'#a9653f',hair:'#1f1716',cloth:'#b4483c'},
  pos:{skin:'#c68a60',hair:'#33201a',cloth:'#33518c'},
  sol:{skin:'#96593a',hair:'#1d1513',cloth:'#c08a2e'}
 };
 /* hair goes from its colour through grey to white */
 const mix=(a,b,t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.substr(i,2),16)*(1-t)+parseInt(b.substr(i,2),16)*t).toString(16).padStart(2,'0')).join('');
 /* head: centre height, half width, half height; eyes: size, height; shoulders: half width */
 const BODY=[
  {cy:53,rx:23,ry:22,er:3.1,ey:56,sh:27,nk:6},
  {cy:49,rx:21.5,ry:23,er:2.7,ey:51,sh:32,nk:6.5},
  {cy:46,rx:21,ry:24,er:2.4,ey:47,sh:37,nk:8},
  {cy:46,rx:21.5,ry:24,er:2.3,ey:47,sh:40,nk:9},
  {cy:47,rx:21.5,ry:24,er:2.2,ey:48,sh:39,nk:9},
  {cy:49,rx:21,ry:23.5,er:2,ey:50,sh:35,nk:8}
 ];
 const path=(d,fill,w)=>'<path d="'+d+'" fill="'+(fill||'none')+'"'+(w===0?'':' stroke="'+INK+'" stroke-width="'+(w||1.8)+'" stroke-linejoin="round" stroke-linecap="round"')+'/>';
 const oval=(x,y,rx,ry,fill,w)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="'+fill+'"'+(w===0?'':' stroke="'+INK+'" stroke-width="'+(w||1.8)+'"')+'/>';
 const f=v=>+v.toFixed(1);

 /* hair behind the head, then in front of it: one style for each bot */
 function hair(style,st,g,c){
  const{cy,rx,ry}=g,top=cy-ry,L=50-rx,R=50+rx,p=(...a)=>a.map(x=>typeof x==='number'?f(x):x).join(' ');
  if(style==='all'){/* close curls, receding later */
   const back=st>=4?oval(50,cy-5,rx+3,ry-2,c):oval(50,cy-6,rx+4,ry-1,c);
   const n=st>=5?0:9;let curls='';
   for(let i=0;i<n;i++){const a=Math.PI*(1.08+i*.84/8),x=50+Math.cos(a)*(rx+1),y=cy+Math.sin(a)*(ry+(st>=4?-3:0))-1;curls+=oval(f(x),f(y),5,5,c,1.5)}
   const front=st>=5?path(p('M',L,cy-4,'Q',L-2,top+10,L+7,top+9,'Q',L+4,cy-10,L+2,cy-3,'Z'),c)+path(p('M',R,cy-4,'Q',R+2,top+10,R-7,top+9,'Q',R-4,cy-10,R-2,cy-3,'Z'),c)
    :path(p('M',L+1,cy-8,'Q',50,top+(st===4?-2:st===0?12:8),R-1,cy-8,'Q',R-3,top-1,50,top-2,'Q',L+3,top-1,L+1,cy-8,'Z'),c,1.5)+curls;
   return[back,front];
  }
  if(style==='tac'){/* a quiff that stands up */
   const h=[13,15,14,11,9,8][st];
   const front=path(p('M',L,cy-4,'Q',L-4,top+1,L+9,top-3,'Q',44,top-h-2,59,top-h,'Q',57,top-h+5,65,top-h+5,'Q',61,top-3,R-2,top+2,'Q',R+4,top+11,R,cy-4,
    'Q',R-4,cy-13,R-9,top+9,'Q',50,top+(st>=4?2:8),L+6,top+11,'Q',L+1,cy-11,L,cy-4,'Z'),c);
   return['',front];
  }
  if(style==='pos'){/* gathered up in a bun */
   const bun=st===0?oval(L+1,top+3,8,8,c)+oval(R-1,top+3,8,8,c):oval(50,top-6,st>=4?10:11,9,c);
   const back=oval(50,cy-4,rx+3,ry-1,c)+bun;
   const front=path(p('M',L,cy-2,'Q',L-1,top-3,50,top-2,'Q',R+1,top-3,R,cy-2,'Q',R-5,cy-12,R-9,top+8,'Q',50,top+13,44,top+6,'Q',L+8,top+14,L,cy-2,'Z'),c);
   return[back,front];
  }
  /* sol: braids and a band */
  const len=[20,27,34,30,26,22][st],w=[5,5.5,6,6,5.5,5][st];
  let braids='';
  for(const s of[-1,1]){const x=50+s*(rx+2.5);for(let i=0;i*8<len;i++)braids+=oval(f(x+s*i*.6),f(cy+2+i*8),w,5.2,c,1.5);
   braids+=oval(f(x+s*(len/8)*.6),f(cy+2+Math.ceil(len/8)*8-2),3,3,LOOK.sol.cloth,1.4)}
  const back=oval(50,cy-3,rx+4,ry,c);
  const front=path(p('M',L,cy,'Q',L-3,top-4,50,top-4,'Q',R+3,top-4,R,cy,'Q',R-3,top+10,50,top+8,'Q',L+3,top+10,L,cy,'Z'),c)
   +path(p('M',L+1,cy-10,'Q',50,top-1,R-1,cy-10),'none',0).replace('fill="none"','fill="none" stroke="'+LOOK.sol.cloth+'" stroke-width="4.5"');
  return[back+braids,front];
 }

 /* what only one bot wears */
 function extras(style,st,g,hairC){
  const{cy,rx,ry,ey}=g;
  if(style==='tac'&&st>=3)return path('M43 '+f(cy+ry-6)+' Q50 '+f(cy+ry+5)+' 57 '+f(cy+ry-6)+' Q50 '+f(cy+ry-2)+' 43 '+f(cy+ry-6)+' Z',hairC,1.4);
  if(style==='pos'||st>=5&&style==='all'){/* glasses */
   const r=st===0?7.5:7,x=rx*.45;
   return[-1,1].map(s=>'<circle cx="'+f(50+s*x)+'" cy="'+ey+'" r="'+r+'" fill="none" stroke="'+INK+'" stroke-width="1.7"/>').join('')+path('M'+f(50-x+r)+' '+(ey-1)+' Q50 '+(ey-4)+' '+f(50+x-r)+' '+(ey-1),'none',1.7);
  }
  return'';
 }

 function face(style,level){
  const k=LOOK[style]?style:'all',look=LOOK[k],a=age(level),st=stage(a),g=BODY[st],{cy,rx,ry,er,ey,sh,nk}=g;
  const hairC=st<4?look.hair:st===4?mix(look.hair,GREY,.5):mix(GREY,WHITE,.35),x=rx*.45,chin=cy+ry;
  const[behind,front]=hair(k,st,g,hairC);
  let o='<rect width="100" height="100" fill="'+PAPER+'"/>'+behind;
  /* neck and shoulders */
  o+=path('M'+f(50-nk)+' '+f(chin-8)+' V'+f(chin+7)+' H'+f(50+nk)+' V'+f(chin-8)+' Z',look.skin);
  o+=path('M'+f(50-sh)+' 102 Q'+f(50-sh+2)+' '+f(chin+8)+' '+f(50-nk-1)+' '+f(chin+4)+' Q50 '+f(chin+12)+' '+f(50+nk+1)+' '+f(chin+4)+' Q'+f(50+sh-2)+' '+f(chin+8)+' '+f(50+sh)+' 102 Z',look.cloth);
  if(k==='tac')o+=path('M'+f(50-nk)+' '+f(chin+8)+' V'+f(chin+17)+' M'+f(50+nk)+' '+f(chin+8)+' V'+f(chin+17),'none',1.6);
  if(k==='all')o+=path('M'+f(50-nk-1)+' '+f(chin+4)+' L'+f(50-3)+' '+f(chin+14)+' L50 '+f(chin+8)+' L53 '+f(chin+14)+' L'+f(50+nk+1)+' '+f(chin+4),WHITE,1.5);
  /* ears and head */
  o+=oval(f(50-rx),f(cy+2),4,5.5,look.skin)+oval(f(50+rx),f(cy+2),4,5.5,look.skin);
  o+=oval(50,cy,rx,ry,look.skin)+front;
  if(k==='pos'&&st>=1)o+=oval(f(50-rx),f(cy+10),2.2,2.2,LOOK.sol.cloth,1.2)+oval(f(50+rx),f(cy+10),2.2,2.2,LOOK.sol.cloth,1.2);
  /* eyes and brows (the tactician keeps one raised) */
  for(const s of[-1,1]){
   const ex=50+s*x,lift=k==='tac'&&s>0?3:0;
   o+=oval(f(ex),ey,er,f(st>=5?er*.8:er*1.15),INK,0);
   if(st<3)o+=oval(f(ex+.9),f(ey-1),f(er*.32),f(er*.32),WHITE,0);
   o+=path('M'+f(ex-4.5)+' '+f(ey-6.5-lift*.4)+' Q'+f(ex)+' '+f(ey-9-lift)+' '+f(ex+4.5)+' '+f(ey-6.5-lift*1.4),'none',st>=4?1.6:2.1);
  }
  /* nose, mouth, cheeks */
  const my=cy+ry*.55,ny=ey+(st===0?5.5:8);
  o+=path('M50 '+f(ey+2)+' Q'+(st<2?'53':'54.5')+' '+f(ny)+' 49 '+f(ny+.5),'none',1.6);
  o+=k==='tac'?path('M43 '+f(my)+' Q52 '+f(my+5.5)+' 58 '+f(my-2),'none',2)
   :k==='sol'?path('M44 '+f(my)+' Q50 '+f(my+3.5)+' 56 '+f(my),'none',2)
   :st===0?path('M43 '+f(my-1)+' Q50 '+f(my+8)+' 57 '+f(my-1)+' Z',WHITE,1.8):path('M43 '+f(my)+' Q50 '+f(my+5.5)+' 57 '+f(my),'none',2);
  if(st===0)o+=[-1,1].map(s=>'<ellipse cx="'+f(50+s*rx*.62)+'" cy="'+f(ey+8)+'" rx="4" ry="2.6" fill="#d9605a" opacity=".45"/>').join('');
  o+=extras(k,st,g,hairC);
  /* the years show */
  if(st>=4){o+=[-1,1].map(s=>path('M'+f(50+s*7)+' '+f(ny)+' Q'+f(50+s*11)+' '+f(my-2)+' '+f(50+s*10)+' '+f(my+2),'none',1.1)).join('')}
  if(st>=5){o+=path('M41 '+f(cy-ry+13)+' Q50 '+f(cy-ry+11)+' 59 '+f(cy-ry+13)+' M44 '+f(cy-ry+17)+' Q50 '+f(cy-ry+15.5)+' 56 '+f(cy-ry+17),'none',1.1);
   o+=[-1,1].map(s=>path('M'+f(50+s*(x+6))+' '+(ey-1)+' l'+(s*3)+' -1.5 M'+f(50+s*(x+6))+' '+(ey+2)+' l'+(s*3)+' 1','none',1)).join('')}
  return'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" aria-hidden="true" focusable="false">'+o+'</svg>';
 }
 return{face,age,stage,AGES};
})();
if(typeof module!=='undefined')module.exports=BotFaces;
