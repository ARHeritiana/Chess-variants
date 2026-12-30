/* The bots' portraits, drawn here (original artwork, part of this project). Each bot is one character who grows up
   with its level: about six years old at 600, in the mid-thirties at 2600. The age is in the drawing only: a child has
   a round head, large low eyes, full cheeks and narrow shoulders; an adult a longer face, smaller higher eyes, a jaw and
   a broader frame. Pure: face(style, level) returns an SVG string, so it can be drawn and checked outside the app. */
const BotFaces=(()=>{
 const clamp=(v,a,b)=>v<a?a:v>b?b:v,f=v=>+v.toFixed(2);
 /* 0 for the youngest look, 1 for the oldest; the upper levels change faster, so that each still looks a step older */
 const grown=level=>{const t=clamp((level-600)/2000,0,1);return t*(.65+.35*t)};
 const hex=c=>[1,3,5].map(i=>parseInt(c.substr(i,2),16));
 const mix=(a,b,t)=>{const x=hex(a),y=hex(b);return'#'+x.map((v,i)=>Math.round(v+(y[i]-v)*t).toString(16).padStart(2,'0')).join('')};

 /* one character a bot: colouring, hair, clothes, expression and the thing it is never without */
 const WHO={
  all:{bg:'#cfdccd',skin:'#b87a52',hair:'#2b1c17',iris:'#4a2c1c',cloth:'#48705f',trim:'#eef0e6',hairdo:'curls',top:'collar',mouth:'smile',brow:'easy'},
  tac:{bg:'#ecd3c2',skin:'#a86842',hair:'#1f1718',iris:'#3a2318',cloth:'#a8423a',trim:'#2d2430',hairdo:'quiff',top:'zip',mouth:'smirk',brow:'raised',beard:'goatee'},
  pos:{bg:'#cdd6e6',skin:'#c8906a',hair:'#34221b',iris:'#3d3a2a',cloth:'#35518a',trim:'#e8c46a',hairdo:'bun',top:'round',mouth:'soft',brow:'calm',glasses:'round'},
  sol:{bg:'#efdcb2',skin:'#96593a',hair:'#1c1412',iris:'#33200f',cloth:'#b9822a',trim:'#5a3a22',hairdo:'braids',top:'vee',mouth:'level',brow:'easy'},
  att:{bg:'#e8c4bd',skin:'#8b5236',hair:'#17110f',iris:'#2e1a0e',cloth:'#2f333d',trim:'#d0483a',hairdo:'crop',top:'hood',mouth:'grin',brow:'fierce',beard:'stubble'},
  def:{bg:'#c9d9da',skin:'#b07650',hair:'#2a1a14',iris:'#40302a',cloth:'#4a7f84',trim:'#e6ddcc',hairdo:'bob',top:'scarf',mouth:'soft',brow:'gentle'},
  gam:{bg:'#dccfe4',skin:'#c4875c',hair:'#4a2a18',iris:'#3b2a12',cloth:'#6c4a86',trim:'#f1c13f',hairdo:'cap',top:'round',mouth:'grin',brow:'raised',wink:1},
  tat:{bg:'#f0cfae',skin:'#9c6040',hair:'#1a1312',iris:'#2e1a0e',cloth:'#c25a2a',trim:'#f3ead8',hairdo:'ponytail',top:'zip',mouth:'grin',brow:'fierce'},
  ctr:{bg:'#d9d3c4',skin:'#8e5a40',hair:'#231612',iris:'#35230f',cloth:'#67715a',trim:'#c4574a',hairdo:'wrap',top:'vee',mouth:'soft',brow:'calm',rings:1},
  gen:{bg:'#c8dcc0',skin:'#b27348',hair:'#241813',iris:'#3a2614',cloth:'#2f6a66',trim:'#b5432f',hairdo:'hat',top:'collar',mouth:'smile',brow:'easy',beard:'short'}
 };

 /* the measures of a face at a given age (t 0..1), in a 100 x 100 frame */
 function frame(t){
  const L=(a,b)=>a+(b-a)*t,
   top=L(21,12.5),chin=L(68.5,69.5),H=chin-top,W=L(24,18.5),
   ey=top+H*L(.595,.485),gap=L(10.4,8.6),
   er=L(3.9,2.9),eh=L(3.9,2.1),
   ny=ey+L(6,11),my=ny+L(5.2,6.8);
  return{t,top,chin,H,W,ey,gap,er,eh,ny,my,nk:L(6.2,10.2),sh:L(24,43.5),sy:chin+L(7.5,7.5),mw:L(5.4,7.8),jaw:L(0,1.3),cx:50};
 }

 const P=(d,fill,extra)=>'<path d="'+d+'" fill="'+fill+'"'+(extra||'')+'/>';
 const S=(d,c,w,extra)=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+f(w)+'" stroke-linecap="round" stroke-linejoin="round"'+(extra||'')+'/>';
 const E=(x,y,rx,ry,fill,extra)=>'<ellipse cx="'+f(x)+'" cy="'+f(y)+'" rx="'+f(rx)+'" ry="'+f(ry)+'" fill="'+fill+'"'+(extra||'')+'/>';
 /* a path written with numbers: d`M ${x} ${y}` rounded */
 const d=(s,...v)=>s.reduce((o,x,i)=>o+x+(i<v.length?f(v[i]):''),'');

 /* the outline of the head: round cheeks when young, a jaw and chin later */
 function head(g){
  const{cx,top,chin,W,ey,jaw}=g,
   chk=ey+10-jaw*.5,cw=W*(1-.07*jaw),jx=W*(.66+.07*jaw),jy=chin-(5.2+2.6*jaw),chw=6+1*jaw;
  /* one side from the temple to the chin: s is 1 on the right, -1 on the left (drawn upwards) */
  const P1=s=>[cx+s*W,ey+5+jaw*1.5],P2=s=>[cx+s*cw*.98,chk+1+jaw*1.5],J=s=>[cx+s*jx*1.04,jy],C1=s=>[cx+s*jx*.8,chin-2.4+jaw*1.2],C2=s=>[cx+s*chw,chin];
  const c=(a,b,e)=>d`C ${a[0]} ${a[1]} ${b[0]} ${b[1]} ${e[0]} ${e[1]} `;
  return d`M ${cx} ${top} `+c([cx+W*.62,top],[cx+W,top+(ey-top)*.42],[cx+W,ey-1])+c(P1(1),P2(1),J(1))+c(C1(1),C2(1),[cx,chin])
   +c(C2(-1),C1(-1),J(-1))+c(P2(-1),P1(-1),[cx-W,ey-1])+c([cx-W,top+(ey-top)*.42],[cx-W*.62,top],[cx,top])+'Z';
 }

 function body(k,g){
  const{cx,chin,nk,sh,sy}=g,c=k.cloth,dark=mix(c,'#140c10',.25),lite=mix(c,'#ffffff',.14),skin=k.skin,shade=mix(skin,'#4a1c28',.26);
  let o='';
  /* neck, with the chin's shadow on it */
  o+=P(d`M ${cx-nk} ${chin-10} L ${cx-nk*1.08} ${sy+4} Q ${cx} ${sy+11} ${cx+nk*1.08} ${sy+4} L ${cx+nk} ${chin-10} Z`,skin);
  o+=P(d`M ${cx-nk} ${chin-10} L ${cx-nk*1.02} ${chin+.5} Q ${cx+1} ${chin+6.5} ${cx+nk*1.02} ${chin-1.5} L ${cx+nk} ${chin-10} Z`,shade);
  o+=P(d`M ${cx-sh} 101 C ${cx-sh} ${sy+9} ${cx-sh*.72} ${sy+2} ${cx-nk-1.5} ${sy-1} Q ${cx} ${sy+8} ${cx+nk+1.5} ${sy-1} C ${cx+sh*.72} ${sy+2} ${cx+sh} ${sy+9} ${cx+sh} 101 Z`,c);
  o+=P(d`M ${cx+sh*.42} ${sy+5} C ${cx+sh*.8} ${sy+8} ${cx+sh} ${sy+13} ${cx+sh} 101 L ${cx+sh*.6} 101 C ${cx+sh*.6} ${sy+14} ${cx+sh*.55} ${sy+9} ${cx+sh*.42} ${sy+5} Z`,dark);
  if(k.top==='collar'){
   o+=P(d`M ${cx-nk-2.5} ${sy-2} L ${cx-1} ${sy+6} L ${cx-nk-1} ${sy+11} L ${cx-nk-6} ${sy+3} Z`,k.trim)
    +P(d`M ${cx+nk+2.5} ${sy-2} L ${cx+1} ${sy+6} L ${cx+nk+1} ${sy+11} L ${cx+nk+6} ${sy+3} Z`,k.trim)
    +S(d`M ${cx} ${sy+7} L ${cx} 101`,dark,1)+E(cx,sy+14,1,1,k.trim);
  }else if(k.top==='zip'){
   o+=P(d`M ${cx-nk-2} ${sy-4} Q ${cx-nk-3} ${sy+4} ${cx-1.6} ${sy+10} L ${cx-nk*.6} ${sy} Z`,lite)
    +P(d`M ${cx+nk+2} ${sy-4} Q ${cx+nk+3} ${sy+4} ${cx+1.6} ${sy+10} L ${cx+nk*.6} ${sy} Z`,lite)
    +S(d`M ${cx} ${sy+9} L ${cx} 101`,k.trim,1.6)+S(d`M ${cx} ${sy+10} L ${cx} ${sy+15}`,'#d9d4cf',2.4)
    +S(d`M ${cx-sh*.86} ${sy+14} Q ${cx-sh*.6} ${sy+7} ${cx-sh*.36} ${sy+4}`,k.trim,2.2);
  }else if(k.top==='round'){
   o+=S(d`M ${cx-nk-1.5} ${sy-.5} Q ${cx} ${sy+9} ${cx+nk+1.5} ${sy-.5}`,k.trim,2.6);
  }else if(k.top==='vee'){
   o+=P(d`M ${cx-nk-1.5} ${sy-1} L ${cx} ${sy+13} L ${cx+nk+1.5} ${sy-1} Q ${cx} ${sy+8} ${cx-nk-1.5} ${sy-1} Z`,skin)
    +S(d`M ${cx-nk-2} ${sy-1} L ${cx} ${sy+13.5} L ${cx+nk+2} ${sy-1}`,k.trim,2);
  }else if(k.top==='hood'){
   o+=P(d`M ${cx-nk-9} ${sy+4} C ${cx-nk-8} ${sy-7} ${cx-nk+1} ${sy-6} ${cx-nk} ${sy} Q ${cx} ${sy+10} ${cx+nk} ${sy} C ${cx+nk-1} ${sy-6} ${cx+nk+8} ${sy-7} ${cx+nk+9} ${sy+4} Q ${cx} ${sy+18} ${cx-nk-9} ${sy+4} Z`,lite)
    +S(d`M ${cx-3.5} ${sy+10} L ${cx-4.5} ${sy+21}`,k.trim,1.5)+S(d`M ${cx+3.5} ${sy+10} L ${cx+4.5} ${sy+21}`,k.trim,1.5);
  }else{/* a scarf, wound once */
   o+=P(d`M ${cx-nk-3} ${chin+1} Q ${cx} ${chin+10} ${cx+nk+3} ${chin+1} Q ${cx+nk+8} ${sy+6} ${cx+2} ${sy+10} Q ${cx-nk-9} ${sy+7} ${cx-nk-3} ${chin+1} Z`,k.trim)
    +P(d`M ${cx+nk-2} ${sy+7} L ${cx+nk+5} ${sy+22} L ${cx+nk-3} ${sy+24} L ${cx+1} ${sy+10} Z`,mix(k.trim,'#5a4632',.18))
    +S(d`M ${cx-nk-3} ${sy} Q ${cx} ${sy+7} ${cx+nk+3} ${sy-1}`,mix(k.trim,'#5a4632',.25),.9);
  }
  return o;
 }

 function eyes(k,g,uid){
  const{cx,ey,gap,er,eh,t}=g,lash=mix(k.hair,'#000000',.2),lid=mix(k.skin,'#4a1c28',.45);
  let o='';
  for(const s of[-1,1]){
   const x=cx+s*gap;
   if(k.wink&&s>0){o+=S(d`M ${x-er} ${ey+.6} Q ${x} ${ey-eh*.95} ${x+er} ${ey+.6}`,lash,1.8-.3*t);continue}
   const white=d`M ${x-er} ${ey+.4} C ${x-er*.6} ${ey-eh*1.05} ${x+er*.6} ${ey-eh*1.05} ${x+er} ${ey+.2} C ${x+er*.6} ${ey+eh*.95} ${x-er*.6} ${ey+eh*.95} ${x-er} ${ey+.4} Z`;
   const ir=Math.min(er*.74,eh*1.02),id=uid+(s>0?'r':'l');
   o+=P(white,'#fbf7f2')+'<clipPath id="'+id+'"><path d="'+white+'"/></clipPath><g clip-path="url(#'+id+')">'
    +E(x-s*.15,ey+.15,ir,ir,k.iris)+E(x-s*.15,ey+.15,ir*.52,ir*.52,'#120b09')+E(x+ir*.34,ey-ir*.36,ir*.27,ir*.27,'#ffffff')+'</g>';
   /* the upper lid carries the look */
   o+=S(d`M ${x-er-.3} ${ey+.5} C ${x-er*.6} ${ey-eh*1.12} ${x+er*.6} ${ey-eh*1.12} ${x+er+.3} ${ey+.2}`,lash,1.55-.35*t);
   if(t>.45)o+=S(d`M ${x-er*.8} ${ey-eh-1.3} Q ${x} ${ey-eh-2.6} ${x+er*.8} ${ey-eh-1.4}`,lid,.55,' opacity=".7"');
  }
  return o;
 }
 function brows(k,g){
  const{cx,ey,gap,er,eh,t}=g,c=mix(k.hair,k.skin,.12),w=1.35+t*.75,y=ey-eh-3.4+t*.3;
  let o='';
  for(const s of[-1,1]){
   const x=cx+s*gap,inx=x-s*(er+.6),outx=x+s*(er+1.6);
   let a=0,b=0,arch=1.9;/* inner height, outer height */
   if(k.brow==='fierce'){a=1.5;b=-.9;arch=.9}
   else if(k.brow==='raised'){if(s>0){a=-2.1;b=-1.6;arch=2.6}else{a=.3}}
   else if(k.brow==='calm')arch=1.2;
   else if(k.brow==='gentle'){a=-.9;b=.7;arch=1.4}
   o+=S(d`M ${inx} ${y+a} Q ${x} ${y-arch+(a+b)/2} ${outx} ${y+b}`,c,w);
  }
  return o;
 }
 function noseMouth(k,g){
  const{cx,ey,ny,my,mw:w,t,W}=g,shade=mix(k.skin,'#4a1c28',.34),lip=mix(k.skin,'#8a2832',.5),dark='#4a1620';
  let o='';
  if(t>.3)o+=S(d`M ${cx+1} ${ey+2} Q ${cx+1.6+t} ${ny-4} ${cx+2+t} ${ny-2}`,shade,.8,' opacity=".55"');
  o+=S(d`M ${cx-1.6-t*1.2} ${ny} Q ${cx+.4} ${ny+1.9+t*.4} ${cx+2.1+t*1.3} ${ny-.5}`,shade,1.15+t*.25);
  if(k.mouth==='grin'){
   o+=P(d`M ${cx-w} ${my-.9} Q ${cx} ${my+.7} ${cx+w} ${my-.9} Q ${cx+w*.56} ${my+4.8} ${cx} ${my+4.9} Q ${cx-w*.56} ${my+4.8} ${cx-w} ${my-.9} Z`,dark)
    +P(d`M ${cx-w*.8} ${my-.35} Q ${cx} ${my+.95} ${cx+w*.8} ${my-.35} Q ${cx+w*.6} ${my+1.9} ${cx} ${my+2} Q ${cx-w*.6} ${my+1.9} ${cx-w*.8} ${my-.35} Z`,'#fdf9f4')
    +E(cx,my+3.9,w*.34,.9,'#b4525a');
  }else if(k.mouth==='smirk'){
   o+=S(d`M ${cx-w*.86} ${my+1.1} Q ${cx+w*.1} ${my+3} ${cx+w} ${my-1.5}`,dark,1.35)
    +S(d`M ${cx+w-.3} ${my-2.6} Q ${cx+w+1.1} ${my-1.6} ${cx+w+.5} ${my-.2}`,shade,.75);
  }else{
   const up=k.mouth==='smile'?3.3:k.mouth==='soft'?2.1:1;
   o+=S(d`M ${cx-w*.9} ${my} Q ${cx} ${my+up*1.55} ${cx+w*.9} ${my}`,dark,1.3)
    +S(d`M ${cx-w*.38} ${my+up*.78+2.1} Q ${cx} ${my+up*.78+2.9} ${cx+w*.38} ${my+up*.78+2.1}`,lip,1+t*.3,' opacity=".75"');
  }
  /* cheeks: rosy when small, a fold beside the mouth when grown */
  if(t<.55)for(const s of[-1,1])o+=E(cx+s*W*.6,ny+1,4.3,2.6,'#d5555a',' opacity="'+f(.34*(1-t/.55))+'"');
  if(t>.66)for(const s of[-1,1])o+=S(d`M ${cx+s*5.6} ${ny-.5} Q ${cx+s*(w+2.2)} ${my-2.6} ${cx+s*(w+1.4)} ${my+.6}`,shade,.75,' opacity="'+f(Math.min(.62,(t-.66)*2.2))+'"');
  /* a line under each eye, late */
  if(t>.8)for(const s of[-1,1])o+=S(d`M ${cx+s*(g.gap-g.er*.8)} ${ey+g.eh+1.7} Q ${cx+s*g.gap} ${ey+g.eh+2.8} ${cx+s*(g.gap+g.er*.8)} ${ey+g.eh+1.5}`,shade,.55,' opacity="'+f(Math.min(.42,(t-.8)*2.4))+'"');
  return o;
 }
 /* beards arrive with adulthood, and only for some */
 function beard(k,g,outline,uid){
  const{cx,my,chin,W,mw,t,ny}=g;if(!k.beard||t<.6)return'';
  const c=k.hair,a=clamp((t-.6)/.35,0,1);
  if(k.beard==='goatee'){if(t<.68)return'';const r=2.6+clamp((t-.68)/.32,0,1)*3.4;/* it grows fuller */
   return'<g>'+P(d`M ${cx-r} ${chin-r*.8} Q ${cx} ${chin-r*1.25} ${cx+r} ${chin-r*.8} Q ${cx+r*.75} ${chin+r*.3} ${cx} ${chin+r*.36} Q ${cx-r*.75} ${chin+r*.3} ${cx-r} ${chin-r*.8} Z`,c)+'</g>'}
  return'<g clip-path="url(#'+uid+')" opacity="'+f((k.beard==='short'?.85:.28)*a)+'">'
   +P(d`M ${cx-W-2} ${ny-6} C ${cx-W*.66} ${ny+1} ${cx-mw} ${my-4} ${cx} ${my-3} C ${cx+mw} ${my-4} ${cx+W*.66} ${ny+1} ${cx+W+2} ${ny-6} L ${cx+W+2} ${chin+4} L ${cx-W-2} ${chin+4} Z`,c)
   +E(cx,my+1.4,mw+1,3.4,k.skin)+'</g>';
 }

 /* hair: [behind the head, in front of it] */
 function hair(k,g){
  const{cx,top,W,ey,chin,t,H}=g,c=k.hair,hi=mix(c,'#e8b890',.22),L=cx-W,R=cx+W,hl=top+H*(.21-.01*t*t);
  let back='',front='';
  /* the plain cap of hair most styles start from: down to the temples, with a hairline at line */
  const cap=(rise,side,line)=>P(d`M ${L-side} ${ey-2} C ${L-side-1.5} ${top-rise*.4} ${cx-W*.62} ${top-rise} ${cx} ${top-rise} C ${cx+W*.62} ${top-rise} ${R+side+1.5} ${top-rise*.4} ${R+side} ${ey-2} L ${R-1.6} ${ey-4} C ${R-3} ${line+1} ${cx+W*.4} ${line-1.5} ${cx} ${line} C ${cx-W*.4} ${line+1.5} ${L+3} ${line+1} ${L+1.6} ${ey-4} Z`,c);
  switch(k.hairdo){
   case'curls':{
    const ring=(n,r,rx,ry)=>{let o='';for(let i=0;i<n;i++){const a=Math.PI*(1.0+i/(n-1));o+=E(cx+Math.cos(a)*rx,ey-6+Math.sin(a)*ry,r,r,c)}return o};
    back=ring(11,5.6-t*1.4,W+1.5,ey-top-4.5);front=cap(3.5,.5,hl+1)+ring(9,4.2-t*.9,W-1.5,ey-top-5);
    for(const[x,y]of[[-.5,-1],[-.02,-3],[.42,-1.5],[-.74,4],[.66,3.5]])front+=S(d`M ${cx+x*W-2} ${top+y+2} q 2 -2.4 4 0`,hi,1.1);
    break}
   case'quiff':{
    const h=9-t*2;
    front=cap(2,.3,hl)+P(d`M ${L+2} ${hl+1} C ${L+1} ${top-4} ${cx-6} ${top-h} ${cx+4} ${top-h-1} C ${cx+1} ${top-h+3} ${cx+13} ${top-h+1} ${cx+15} ${top-h+4} C ${cx+11} ${top-h+4} ${R+2} ${top-1} ${R-1} ${hl+2} C ${cx+W*.45} ${hl-4} ${cx-2} ${hl-2} ${L+2} ${hl+1} Z`,c)
     +S(d`M ${cx-W*.5} ${top-1} C ${cx-4} ${top-h+2} ${cx+4} ${top-h+1} ${cx+9} ${top-h+3}`,hi,1.3);
    break}
   case'bun':{
    back=(t<.3?E(L+1,top+5,7.5,7.5,c)+E(R-1,top+5,7.5,7.5,c):E(cx,top-3.6,10.5-t*.5,8.3,c))+E(cx,ey-5,W+2.6,ey-top-1,c);
    front=cap(2.4,1.2,hl-1)+P(d`M ${cx+3} ${hl-1} C ${cx-6} ${hl+1} ${L+3} ${hl+3} ${L+1.6} ${ey-3} C ${L} ${top+6} ${cx-8} ${top+1} ${cx+3} ${hl-1} Z`,c)
     +S(d`M ${cx-W*.6} ${top+3} Q ${cx} ${top-2} ${cx+W*.55} ${top+2}`,hi,1.2)+(t<.3?E(L+3,top+8,2.2,2.2,k.trim)+E(R-3,top+8,2.2,2.2,k.trim):E(cx,top-.5,6,1.8,k.trim));
    break}
   case'braids':{
    const n=Math.round(3+Math.sin(Math.PI*Math.min(1,t*1.2))*2+t);
    let br='';for(const s of[-1,1]){const x=cx+s*(W+1.8);for(let i=0;i<=n;i++)br+=E(x+s*i*.55,ey+i*5,4.3-t*.3,3.6,c)+S(d`M ${x+s*i*.55-2.6} ${ey+i*5-1} q 2.6 2.6 5.2 0`,hi,.8);
     br+=E(x+s*(n+1)*.55,ey+(n+1)*5-.5,2.6,2,k.trim)+E(x+s*(n+1.6)*.55,ey+(n+1)*5+3,2.2,2.6,c)}
    back=E(cx,ey-4,W+3,ey-top+1,c)+br;
    front=cap(3,1,hl)+S(d`M ${cx} ${top-3} L ${cx} ${hl}`,hi,.9)+S(d`M ${L+1} ${ey-9} C ${cx-W*.6} ${top+1} ${cx+W*.6} ${top+1} ${R-1} ${ey-9}`,k.trim,3.4);
    break}
   case'crop':{
    front=P(d`M ${L-.3} ${ey-3} C ${L-1.4} ${top+3} ${cx-W*.66} ${top-2.4} ${cx} ${top-2.4} C ${cx+W*.66} ${top-2.4} ${R+1.4} ${top+3} ${R+.3} ${ey-3} L ${R-2.2} ${ey-5} Q ${R-W*.22} ${hl+3} ${R-W*.3} ${hl} L ${L+W*.3} ${hl} Q ${L+W*.22} ${hl+3} ${L+2.2} ${ey-5} Z`,c);
    for(let i=0;i<6;i++)front+=S(d`M ${cx-W*.6+i*W*.23} ${top+1.5+Math.abs(i-2.5)*.7} l 2 -1.6`,hi,1);
    front+=S(d`M ${cx+W*.36} ${hl-.4} L ${cx+W*.47} ${top+3}`,k.skin,.9);/* a shaved line */
    break}
   case'bob':{
    const low=chin-4+t*5;
    back=P(d`M ${L-4} ${low} C ${L-8} ${top+4} ${cx-W*.8} ${top-4} ${cx} ${top-4} C ${cx+W*.8} ${top-4} ${R+8} ${top+4} ${R+4} ${low} Q ${R-2} ${low+4} ${R-6} ${low} L ${L+6} ${low} Q ${L+2} ${low+4} ${L-4} ${low} Z`,c);
    front=P(d`M ${L-1.5} ${ey+6} C ${L-4} ${top} ${cx-W*.5} ${top-3.4} ${cx+2} ${top-3} C ${R} ${top-2} ${R+3.5} ${ey-12} ${R+1.5} ${ey+6} C ${R-2} ${ey-6} ${R-4} ${hl+5} ${cx+W*.5} ${hl+1} C ${cx+2} ${hl+6} ${cx-W*.5} ${hl+6} ${L+3} ${hl+4} C ${L+1} ${ey-6} ${L+1} ${ey} ${L-1.5} ${ey+6} Z`,c)
     +S(d`M ${cx-W*.55} ${top+4} Q ${cx-2} ${top-1} ${cx+W*.5} ${top+2}`,hi,1.3);
    break}
   case'cap':{
    const cc=k.cloth,dk=mix(cc,'#140c10',.28);
    back=E(cx,ey-6,W+1.6,ey-top-2,c)+E(L+1,ey-1,3.2,5,c)+E(R-1,ey-1,3.2,5,c);
    front=P(d`M ${L+2} ${hl+1} q 4 6 9 1.4 q 2 3 6 -1.4 Z`,c)
     +P(d`M ${L-1} ${hl+1} C ${L-1} ${top-7} ${R+1} ${top-7} ${R+1} ${hl+1} Q ${cx} ${hl-4} ${L-1} ${hl+1} Z`,cc)
     +P(d`M ${cx-2} ${hl-2.6} C ${cx+W*.7} ${hl-5} ${R+9} ${hl-2} ${R+10} ${hl+2.6} C ${R+2} ${hl+.6} ${cx+6} ${hl} ${cx-2} ${hl-2.6} Z`,dk)
     +E(cx,top-2.6,2.2,1.6,k.trim)+S(d`M ${cx} ${top-2} Q ${cx+1} ${top+6} ${cx-1} ${hl-3}`,dk,.9);
    break}
   case'ponytail':{
    const sw=10+t*2;
    back=P(d`M ${cx+W*.3} ${top-2} C ${R+sw} ${top-10} ${R+sw+7} ${ey+4} ${R+sw-1} ${chin+6-t*2} C ${R+sw-2} ${ey+2} ${R+2} ${ey-6} ${cx+W*.5} ${top+3} Z`,c)+E(cx,ey-5,W+1.6,ey-top-1.5,c);
    front=cap(2.5,.6,hl-.5)+P(d`M ${cx-4} ${hl-.5} C ${cx+4} ${hl+2} ${R-3} ${hl+2} ${R-1.6} ${ey-4} C ${R+1} ${top+4} ${cx+6} ${top-1} ${cx-4} ${hl-.5} Z`,c)
     +S(d`M ${cx-W*.62} ${top+4} Q ${cx-3} ${top-2} ${cx+W*.55} ${top+1}`,hi,1.2)+E(cx+W*.82,top+3.4,2.6,3.4,'#2f6a66',' transform="rotate(-38 '+f(cx+W*.82)+' '+f(top+3.4)+')"');
    break}
   case'wrap':{
    const h=9+t*2,cc=k.trim,dk=mix(cc,'#2a0e10',.22);
    back=E(cx,ey-6,W+1.4,ey-top-2,cc);
    front=P(d`M ${L-1.6} ${ey-6} C ${L-6} ${top-h*.7} ${cx-9} ${top-h} ${cx+2} ${top-h} C ${R+2} ${top-h} ${R+6} ${top-h*.45} ${R+1.6} ${ey-6} C ${R-4} ${hl} ${cx+W*.4} ${hl-2.6} ${cx} ${hl-2.6} C ${cx-W*.4} ${hl-2.6} ${L+4} ${hl} ${L-1.6} ${ey-6} Z`,cc)
     +S(d`M ${L+1} ${ey-9} C ${cx-8} ${top-2} ${cx+4} ${top-h*.6} ${R-2} ${top-h*.55}`,dk,2.4)+S(d`M ${L-.5} ${ey-12} C ${cx-10} ${top-h*.55} ${cx-2} ${top-h*.95} ${cx+10} ${top-h*.9}`,dk,1.6)
     +E(cx-W*.35,top-h+2.4,4.6,3,dk,' transform="rotate(-24 '+f(cx-W*.35)+' '+f(top-h+2.4)+')"');
    break}
   default:{/* a straw hat (satroka) over short hair */
    const straw='#d9b56b',dk='#a98440',y=hl-1.5;
    back=E(cx,ey-6,W+1.2,ey-top-2,c);
    front=cap(1,.2,hl+1)
     +P(d`M ${cx-W*.86} ${y} C ${cx-W*.82} ${top-9} ${cx+W*.82} ${top-9} ${cx+W*.86} ${y} Z`,straw)
     +P(d`M ${cx-W*.86} ${y-4.6} Q ${cx} ${y-7.4} ${cx+W*.86} ${y-4.6} L ${cx+W*.87} ${y} Q ${cx} ${y-3} ${cx-W*.87} ${y} Z`,k.trim)
     +P(d`M ${L-8} ${y+2.6} Q ${cx} ${y-7} ${R+8} ${y+2.6} Q ${cx} ${y+2.2} ${L-8} ${y+2.6} Z`,straw)
     +S(d`M ${L-7.4} ${y+2.4} Q ${cx} ${y+2} ${R+7.4} ${y+2.4}`,dk,1)
     +S(d`M ${cx-W*.5} ${top-4} l 2 5 M ${cx} ${top-6} l 0 5 M ${cx+W*.5} ${top-4} l -2 5`,dk,.6,' opacity=".7"');
   }
  }
  return[back,front];
 }

 let drawn=0;
 function face(style,level){
  const key=WHO[style]?style:'all',k=WHO[key],g=frame(grown(level)),{cx,ey,W,t}=g;
  const shade=mix(k.skin,'#4a1c28',.2),[behind,front]=hair(k,g),outline=head(g),uid='bf'+(++drawn);
  let o='<rect width="100" height="100" fill="'+k.bg+'"/>'+E(cx,46,37,37,mix(k.bg,'#ffffff',.35));
  o+=behind+body(k,g);
  /* ears */
  for(const s of[-1,1])o+=E(cx+s*(W+.6),ey+3,3.4+t*.3,4.6+t*.5,k.skin)+S(d`M ${cx+s*(W+.3)} ${ey+1} q ${s*1.9} 1.8 ${s*.2} 4`,shade,.9);
  if(k.rings)for(const s of[-1,1])o+='<circle cx="'+f(cx+s*(W+1.2))+'" cy="'+f(ey+10+t)+'" r="'+f(1.6+t*1.2)+'" fill="none" stroke="#e0b34a" stroke-width="1.1"/>';
  o+=P(outline,k.skin);
  /* one soft shadow down the far side of the face, and light on the near cheek */
  o+='<clipPath id="'+uid+'"><path d="'+outline+'"/></clipPath><g clip-path="url(#'+uid+')">'
   +P(d`M ${cx+W*.55} ${g.top} C ${cx+W*.98} ${ey-6} ${cx+W*.82} ${g.ny+4} ${cx+W*.18} ${g.chin+2} L ${cx+W+6} ${g.chin+4} L ${cx+W+6} ${g.top} Z`,shade,' opacity=".55"')
   +E(cx-W*.55,g.ny,4.2,3,'#ffffff',' opacity=".08"')+'</g>';
  o+=beard(k,g,outline,uid)+eyes(k,g,uid)+brows(k,g)+noseMouth(k,g);
  o+=front;
  if(k.glasses){
   const r=g.er+2.4-t*.3,c=mix(k.cloth,'#101018',.45);
   for(const s of[-1,1])o+='<circle cx="'+f(cx+s*g.gap)+'" cy="'+f(ey+.4)+'" r="'+f(r)+'" fill="#ffffff" fill-opacity=".12" stroke="'+c+'" stroke-width="1.25"/>'+S(d`M ${cx+s*(g.gap+r)} ${ey} L ${cx+s*(W+.4)} ${ey+1}`,c,1);
   o+=S(d`M ${cx-g.gap+r} ${ey-.6} Q ${cx} ${ey-2.6} ${cx+g.gap-r} ${ey-.6}`,c,1.1);
  }
  return'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" aria-hidden="true" focusable="false">'+o+'</svg>';
 }
 return{face,grown,WHO};
})();
if(typeof module!=='undefined')module.exports=BotFaces;
