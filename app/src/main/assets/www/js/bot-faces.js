/* The bots' portraits: one character for every style and level, flat colour with a dark line, drawn as SVG.
   Some shapes (two hairstyles, noses, mouths, brows, glasses, ears, shirts) are adapted from "Avatar
   Illustration System" by Micah Lanier (https://www.figma.com/community/file/829741575478342595), licensed CC BY 4.0
   (https://creativecommons.org/licenses/by/4.0/). Changes made here: colours, head shapes, neck, eyes, beards, and the
   other hair, hats, clothes and characters, which are this app's own.
   Who wears what is in bot-roster.js. face(style, level) returns the SVG. */
const BotFaces=(()=>{
 const ROSTER=typeof BOT_ROSTER!=='undefined'?BOT_ROSTER:require('./bot-roster.js');
 const f=v=>+v.toFixed(2);
 const hex=c=>[1,3,5].map(i=>parseInt(c.substr(i,2),16));
 const mix=(a,b,t)=>{const x=hex(a),y=hex(b);return'#'+x.map((v,i)=>Math.round(v+(y[i]-v)*t).toString(16).padStart(2,'0')).join('')};
 const FIELDS=['name','sex','hair','hc','skin','beard','glasses','ear','eyes','iris','brow','mouth','nose','shirt','head','mark'];
 const who=(style,level)=>{const row=ROSTER[style]||ROSTER.all,s=row[Math.max(0,Math.min(row.length-1,Math.round((level-600)/100)))];
  const v=s.split(',');return Object.fromEntries(FIELDS.map((k,i)=>[k,v[i]]))};

 const ART={"hair_fonze":"<path d=\"M210.18 49.4c-1.27 6.05-4.6 11.32-9.43 15.9 9.4 34.06 9.6 53.87 4.38 57.65l-14.8-49.99C158.4 91.7 98.65 94.9 83.69 94.9c-1.55.17-3.02.4-4.43.67-14.65 9-2.6 52.12 11.75 70.43l-11 2c-5.14-24.97-17.41-22.92-26.61-21.38l-.32.05c2.2 13.63 6.72 27.74 10.45 39.32.95 2.99 1.86 5.8 2.66 8.4-.79.1-1.48.3-2.12.47-5.5 1.53-7.41 2.06-33.38-61.97-6.47-15.95-6.03-30.16-.97-42.62-4.78-4.8-14.37-7.14-19.71-7.78 10.44-6.12 20.58-4.87 25.54-3.1.5-.75 1.02-1.49 1.56-2.22-.97-4.41-7.96-9.46-12.11-11.82 8.55-4.3 18.6-2.03 22.98-.2C67.63 47.13 97.03 35.05 122 29 170.81 17.17 189.5.5 189.5.5c20.68 8.5 25.62 25.22 20.68 48.9Z\" fill=\"{c}\" stroke=\"#000\" stroke-width=\"4\"/>","hair_dannyPhantom":"<path d=\"M123.79 17.49H123.94a96.78 96.78 0 0 1 62.07 24.36c14.06 12.4 22.45 26.87 25.19 36.73-4.06 2.32-11.01 4.31-19.88 5.95-9.68 1.78-21.3 3.08-33.15 4.01-23.7 1.86-48.2 2.2-59.63 1.96l-6.07-.13 4.8 3.71c2.5 1.93 5.83 3.28 9.34 4.22 3.55.95 7.42 1.54 11.14 1.87 3.82.34 7.55.42 10.64.34-10.59 8.16-24.06 14.44-37.35 19.09a225.88 225.88 0 0 1-39.83 9.92l-2.15.32.5 2.11c3.34 14.43 9.5 39.65 13.62 56.57 1.83 7.5 3.26 13.38 3.87 15.94 1.09 4.56 4.5 11.05 8.4 17.03 3.6 5.52 7.78 10.89 11.32 14.2l-7.84 31.81H49.37c8.34-12.71 10.1-27.4 8.4-42.98-1.84-16.87-7.76-35-14-53.17l-1.85-5.36c-5.69-16.46-11.36-32.88-14.43-48.6-3.4-17.44-3.56-33.75 2.83-48.09 10.34-23.21 28.66-36.7 47-44.12 18.37-7.45 36.61-8.76 46.46-7.71Z\" fill=\"{c}\" stroke=\"#000\" stroke-width=\"4\"/>","shirt_crew":"<g stroke=\"#000\" stroke-width=\"4\"><path d=\"M260.7 91H-12.64C3.67 61.66 26.86 42.98 64.44 34.4c16.02-3.65 34.67-5.47 56.56-5.47 9.46 0 16.81 1.44 23.8 3.35 2.58.7 5.18 1.5 7.84 2.3 4.4 1.34 8.97 2.72 13.91 3.86l.14.03.15.01c46.12 3.8 73.78 24.3 93.85 52.5Z\" fill=\"{c}\"/><path d=\"m52.93 36.58 9.15-19.6a1 1 0 0 1 1.25-.51c37.93 13.42 72.43 12.48 104.4 3.57a1 1 0 0 1 1.09.38l13.93 19.05a.98.98 0 0 1-.42 1.5c-33.6 13.2-96.67 10.95-128.91-3.07a.98.98 0 0 1-.49-1.32Z\" fill=\"{c}\"/><path opacity=\".75\" d=\"m52.93 36.58 9.15-19.6a1 1 0 0 1 1.25-.51c37.93 13.42 72.43 12.48 104.4 3.57a1 1 0 0 1 1.09.38l13.93 19.05a.98.98 0 0 1-.42 1.5c-33.6 13.2-96.67 10.95-128.91-3.07a.98.98 0 0 1-.49-1.32Z\" fill=\"#fff\"/></g>","shirt_collared":"<g stroke=\"#000\" stroke-width=\"4\"><path d=\"M126.77 67.58 128 66l-1.23 1.58 1.72 1.34 1.19-1.83v-.02l.05-.06.04-.05a28.57 28.57 0 0 1 .8-1.18 112.35 112.35 0 0 1 11.5-14.05c3.67-3.78 7.83-7.4 12.13-9.93 4.31-2.53 8.58-3.84 12.53-3.3C209.17 44.2 240.4 63 260.67 91h-273.3c16.3-29.34 39.49-48.02 77.07-56.59 1.6-.36 3.78-.25 6.5.38 2.7.63 5.77 1.73 9.09 3.19 6.62 2.9 14.02 7.16 20.97 11.56a355.78 355.78 0 0 1 25.24 17.63l.4.3.1.08.02.02h.01Z\" fill=\"{c}\"/><path d=\"m52.61 37.08 5.17-19.23c.2-.78 1.22-1 1.76-.4C74.4 33.7 93.16 33.08 99.4 32.33c.84-.1 1.5.82 1.1 1.58L87.34 58.86c-.2.38-.62.6-1.04.5-3.95-.82-23.62-5.63-33.57-21.5a1 1 0 0 1-.12-.78ZM183.2 36.98 171.61 17.5c-.4-.66-1.37-.65-1.79 0-5.73 8.83-15.63 12.9-19.09 14.1-.62.22-.9.96-.57 1.53l13.5 22.81c.2.34.59.53.97.42 2.13-.61 9.46-3.67 18.54-18.34a1 1 0 0 0 .01-1.04Z\" fill=\"{c}\"/><path d=\"m52.61 37.08 5.17-19.23c.2-.78 1.22-1 1.76-.4C74.4 33.7 93.16 33.08 99.4 32.33c.84-.1 1.5.82 1.1 1.58L87.34 58.86c-.2.38-.62.6-1.04.5-3.95-.82-23.62-5.63-33.57-21.5a1 1 0 0 1-.12-.78ZM183.2 36.98 171.61 17.5c-.4-.66-1.37-.65-1.79 0-5.73 8.83-15.63 12.9-19.09 14.1-.62.22-.9.96-.57 1.53l13.5 22.81c.2.34.59.53.97.42 2.13-.61 9.46-3.67 18.54-18.34a1 1 0 0 0 .01-1.04Z\" fill=\"#fff\" fill-opacity=\".75\"/><path d=\"m109.5 54.5-9-21.5-7 15 16 6.5ZM141 53.5l9-21.5 7 15-16 6.5ZM70.5 14l-12 3 10 6.5 2-9.5ZM160 14l11 3-7 6.5-4-9.5Z\" fill=\"#000\" stroke-linejoin=\"round\"/></g>","nose_curve":"<path d=\"M16.5 7c-.33 3.83 0 12.2 4 15 5 3.5-.5 12-10.5 10\" stroke=\"#000\" stroke-width=\"4\"/>","nose_pointed":"<path d=\"M16.5 3c0 14 7 25 7 25S20 34 10 32\" stroke=\"#000\" stroke-width=\"4\"/>","nose_tound":"<path d=\"M12.3 12.34c5.45-1.24 14.38.62 12.42 10.54-1.74 8.82-11.1 9.3-13.72 6.82\" stroke=\"#000\" stroke-width=\"4\"/>","mouth_smile":"<path d=\"M-.5 17.5c2.5 17 31 25 57 5.5\" stroke=\"{c}\" stroke-width=\"4\"/>","mouth_smirk":"<path d=\"M10 24.16c4.94 6.45 12.43 13.6 23.98 11.96 11.55-1.62 16.68-9.6 15.17-16.04\" stroke=\"{c}\" stroke-width=\"4\"/>","mouth_laughing":"<path d=\"M64.73 25.7a36 36 0 0 0 1.18-12.54 4.98 4.98 0 0 0-6.8-4.2c-4.26 1.67-18.03 6.88-27.62 8.2-10.52 1.44-26.66-.32-31.44-.91a4.98 4.98 0 0 0-5.53 5.74 36 36 0 0 0 70.21 3.7Z\" fill=\"{c}\"/><path d=\"M51.83 39.55a32 32 0 0 1-37.2 4.62 21.5 21.5 0 0 1 37.2-4.62Z\" fill=\"#FC909F\"/>","brow_up":"<path d=\"M99 10.21c5.67-2.66 19-5.1 27 6.5M23.58 35.52c2.07-5.9 9.68-17.12 23.56-14.7\" stroke=\"{c}\" stroke-width=\"4\" stroke-linecap=\"round\"/>","brow_down":"<path d=\"M27 26.5c6.17 2.5 21.1 3 31.5-15M94 4c5.17 5.33 18.1 12.8 28.5 0\" stroke=\"{c}\" stroke-width=\"4\" stroke-linecap=\"round\"/>","brow_eyelashesUp":"<path d=\"M99 10.21c5.67-2.66 19-5.1 27 6.5M23.58 35.52c2.07-5.9 9.68-17.12 23.56-14.7M26.07 29.46l-6.14-5.43M122.96 11.16l6.15-5.43M32.52 23.81l-4.04-7.13M115.51 7.51l4.05-7.13M40.6 20.2l-2.2-7.9M106.44 6.9l2.2-7.9\" stroke=\"{c}\" stroke-width=\"4\" stroke-linecap=\"round\"/>","brow_eyelashesDown":"<path d=\"M27 26.5c6.17 2.5 21.1 3 31.5-15M94 4c5.17 5.33 18.1 12.8 28.5 0M37.15 26.46 31 21.03M116.22 9.44l1.78-8M45.6 22.81l-4.05-7.13M108.14 9.02l.94-8.15M52.67 17.2l-2.2-7.9M100 8.03l-.78-8.16\" stroke=\"{c}\" stroke-width=\"4\" stroke-linecap=\"round\"/>","glasses_round":"<g stroke=\"{c}\" stroke-width=\"4\"><circle cx=\"122.5\" cy=\"28\" r=\"26\"/><circle cx=\"55.5\" cy=\"37\" r=\"26\"/><path d=\"M97.5 35a8 8 0 0 0-16 0M30 39 0 44.5\"/></g>","glasses_square":"<g stroke=\"{c}\" stroke-width=\"4\"><path d=\"M34.5 42.5 0 49.12\" stroke-linecap=\"round\"/><path d=\"M35.47 18.53 74.2 13.1a6 6 0 0 1 6.77 5.1l5.57 39.62a6 6 0 0 1-5.1 6.78l-34.48 4.84a6 6 0 0 1-6.65-4.48l-9.81-39.01a6 6 0 0 1 4.98-7.4ZM145.92 3.22 107.2 8.66a6 6 0 0 0-5.1 6.78l5.56 39.6a6 6 0 0 0 6.78 5.11l34.47-4.84a6 6 0 0 0 5.16-6.14l-1.32-40.2a6 6 0 0 0-6.83-5.75ZM83.5 37.12l22-3.5\"/></g>","ear":"<path d=\"M37 8.25V7.13l-.95-.59A24.91 24.91 0 0 0 23.08 3C17.44 3 12.16 4.75 8.4 8.3c-3.8 3.58-5.86 8.83-5.31 15.37.52 6.37 2.66 11.06 6.2 14.17-.29 1-.37 2.08-.24 3.21a8.98 8.98 0 0 0 4.6 7.08C16.09 49.5 19.2 50 22.52 50c5.48 0 10.29-2.95 13.95-6.89l.53-.57V8.25Z\" stroke=\"#000\" stroke-width=\"4\"/><path d=\"M42.97 23.98c.07-.65.1-1.3.1-1.98 0-10.22-9.5-17-20-17C12.6 5 4.09 11.5 5.09 23.5c.56 6.68 2.95 11.07 6.65 13.72a5.7 5.7 0 0 0-.68 3.6C11.68 46.1 16.19 48 22.52 48c11.1 0 19.9-14.05 20.45-24.02Z\" fill=\"{c}\"/><path d=\"M27.5 13.5c-4-1.83-12.8-2.8-16 8\" stroke=\"#000\" stroke-width=\"4\"/><path d=\"M17 14c2.17 1.83 6.3 7.5 5.5 15.5\" stroke=\"#000\" stroke-width=\"4\"/>","hoop":"<path d=\"M24 0A24 24 0 1 1 0 24c0-6.4 3.5-11.5 6.57-16.5L7.5 6\" stroke=\"{c}\" stroke-width=\"4\"/>"};
 const art=(name,c)=>ART[name].split('{c}').join(c||'');
 const INK='#17110f';
 /* natural colours, black-brown to blond, and grey; never pure black, so the line round it still shows */
 const HAIRC=['#2b1d1c','#44281c','#5f3522','#8a4b2a','#bd7434','#dfb262','#b9b4ae'];
 const SKINC=['#f4cdb0','#e6b18b','#d0956b','#ba7d56','#a36644','#8a5237','#6f402e'];
 const IRIS=['#4a2a16','#7a5526','#4f7a48','#3f6f9e'];
 /* the shirt's colour says which style: it is the same for all twenty-one of them */
 const STYLE={all:'#4c9a5f',tac:'#d24c40',pos:'#4a6fc4',sol:'#e3a236',att:'#4a5268',def:'#55adc4',gam:'#8a60bd',tat:'#e8762f',ctr:'#8f8a4c',gen:'#a5714d'};

 const line=w=>' stroke="'+INK+'" stroke-width="'+w+'" stroke-linejoin="round" stroke-linecap="round"';
 const P=(d,fill,w,extra)=>'<path d="'+d+'" fill="'+fill+'"'+(w?line(w):'')+(extra||'')+'/>';
 const S=(d,c,w,extra)=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+f(w)+'" stroke-linecap="round" stroke-linejoin="round"'+(extra||'')+'/>';
 const E=(x,y,rx,ry,fill,extra)=>'<ellipse cx="'+f(x)+'" cy="'+f(y)+'" rx="'+f(rx)+'" ry="'+f(ry)+'" fill="'+fill+'"'+(extra||'')+'/>';
 const G=(tr,body,extra)=>'<g transform="'+tr+'"'+(extra||'')+'>'+body+'</g>';
 const about=(x,y,sx,sy,body)=>G('translate('+f(x)+' '+f(y)+') scale('+f(sx)+' '+f(sy)+') translate('+f(-x)+' '+f(-y)+')',body);
 /* circles joined into one shape with one line round the lot */
 const blob=(list,fill)=>list.map(c=>'<circle cx="'+f(c[0])+'" cy="'+f(c[1])+'" r="'+f(c[2])+'" fill="'+INK+'"'+line(8)+'/>').join('')
   +list.map(c=>'<circle cx="'+f(c[0])+'" cy="'+f(c[1])+'" r="'+f(c[2])+'" fill="'+fill+'"/>').join('');

 /* ───── the head, in its own frame: two half circles; further apart is a longer face ───── */
 const R=75.72,TOPC=[91.6,99.3],N=[.9725,-.2327],DOWN=[.2327,.9725],AXIS=[16.8,70.2],HEADS={long:1.07,oval:.95,round:.8};
 const low=k=>[TOPC[0]+AXIS[0]*k,TOPC[1]+AXIS[1]*k];
 const edge=(c,s,r)=>[c[0]+N[0]*(r||R)*s,c[1]+N[1]*(r||R)*s];
 const xy=p=>f(p[0])+' '+f(p[1]);
 function headShape(k){
  const b=low(k);
  return'M'+xy(edge(b,1))+'A'+R+' '+R+' 0 0 1 '+xy(edge(b,-1))+'L'+xy(edge(TOPC,-1))+'A'+R+' '+R+' 0 0 1 '+xy(edge(TOPC,1))+'Z';
 }

 /* ───── facial hair, built on the jaw it grows on ───── */
 function beard(kind,k,c,skin){
  const b=low(k),lift=70.2*(1-k),m=(x,y)=>xy([x-lift*.23,y-lift*.62]);
  const side=(s,t)=>{const a=edge(TOPC,s),z=edge(b,s);return[a[0]+(z[0]-a[0])*t,a[1]+(z[1]-a[1])*t]};
  const chin=[b[0]+DOWN[0]*R,b[1]+DOWN[1]*R],c2=(x,y)=>xy([chin[0]+x,chin[1]+y]);
  if(kind==='full'||kind==='stubble'){
   const right=side(1,.62),left=side(-1,.42),r=R+(kind==='full'?5:0);
   const d='M'+xy(right)+'L'+xy(edge(b,1,r))+'A'+r+' '+r+' 0 0 1 '+xy(edge(b,-1,r))+'L'+xy(left)
     +'C'+xy([left[0]+16,left[1]+8])+' '+m(62,176)+' '+m(86,176)+'C'+m(100,160)+' '+m(142,156)+' '+m(156,166)+'C'+m(166,166)+' '+xy([right[0]-6,right[1]+14])+' '+xy(right)+'Z';
   const lips='M'+m(98,184)+'C'+m(112,173)+' '+m(138,171)+' '+m(152,177)+'C'+m(151,194)+' '+m(140,205)+' '+m(125,205)+'C'+m(110,205)+' '+m(100,196)+' '+m(98,184)+'Z';
   return kind==='stubble'?P(d,INK,0,' opacity=".2"'):P(d,c,4)+P(lips,skin);
  }
  if(kind==='goatee')return P('M'+c2(-22,-20)+'Q'+c2(-2,-34)+' '+c2(20,-27)+'Q'+c2(22,-2)+' '+c2(1,5)+'Q'+c2(-20,4)+' '+c2(-22,-20)+'Z',c,4);
  /* a moustache under the nose */
  return P('M'+m(94,173)+'C'+m(100,160)+' '+m(114,157)+' '+m(123,163)+'C'+m(130,155)+' '+m(146,152)+' '+m(153,163)+'C'+m(142,167)+' '+m(132,165)+' '+m(124,166)+'C'+m(116,171)+' '+m(104,175)+' '+m(94,173)+'Z',c,3);
 }

 /* ───── hair; the coordinates are the head's. [behind the head, over it] ───── */
 /* the whole crown, down to both temples: what is under a hat */
 const UNDER='M17 136C2 62 40 16 96 16C152 16 180 60 176 130C170 130 165 124 163 114C160 96 152 80 140 72C112 64 80 68 60 76C52 92 48 112 47 136C38 128 27 130 17 136Z';
 const CAP='M19 132C2 62 40 18 98 20C146 21 172 52 171 100C160 86 150 76 136 68C118 78 84 84 60 78C54 92 50 108 48 130C40 124 27 123 19 132Z';
 const CROP='M19 130C4 64 40 18 96 18C144 18 172 48 172 98C160 80 148 70 134 66C110 60 82 68 60 64C58 88 46 94 46 132C40 123 26 121 19 130Z';
 const BOB='M30 60C-6 92 4 160-6 200C16 214 62 210 76 188L150 168C164 186 190 188 206 176C186 150 192 92 160 54Z';
 const LONG='M28 54C-8 108 8 168-8 232C28 248 68 238 74 210L150 190C160 232 196 242 214 228C196 172 200 100 168 52Z';
 function hairdo(name,hc,cloth){
  const c=HAIRC[hc],hi=mix(c,'#ffffff',.24),lo=mix(c,'#000000',.34),trim=mix(cloth,'#ffffff',.55),dark=mix(cloth,'#000000',.3);
  const curl=list=>list.map(p=>S('M'+(p[0]-7)+' '+p[1]+'a7 7 0 1 1 9 6',hi,3.2)).join('');
  const arc=(n,cx,cy,rx,ry,a0,a1,r)=>Array.from({length:n},(x,i)=>{const a=(a0+(a1-a0)*i/(n-1))*Math.PI/180;return[cx+Math.cos(a)*rx,cy+Math.sin(a)*ry,r]});
  const braid=(x,y,dx,n,r)=>{let o='';for(let i=0;i<n;i++){const px=x+dx*i,py=y+i*19;o+='<ellipse cx="'+f(px)+'" cy="'+f(py)+'" rx="'+f(r-i*.35)+'" ry="13" transform="rotate('+(i%2?-24:24)+' '+f(px)+' '+f(py)+')" fill="'+c+'"'+line(4)+'/>'}
    const ex=x+dx*n,ey=y+n*19-6;return o+P('M'+(ex-9)+' '+ey+'q9 22 3 30q14-8 14-30Z',c,4)+P('M'+(ex-10)+' '+(ey-6)+'h20v10h-20Z',cloth,3.5)};
  const art_=n=>G('translate(-31 -12)',art('hair_'+n,c));
  const lock=(d,w)=>S(d,INK,w+8)+S(d,c,w);
  let back='',front='';
  switch(name){
   case'fonze':front=art_('fonze');break;
   case'pixie':
    back=P('M28 90C8 122 10 158 30 176C38 156 46 146 56 138Z',c,4);
    front=P('M18 134C2 66 40 16 98 16C154 16 182 52 177 110C169 102 164 90 161 78C158 70 152 64 144 61C128 86 90 96 62 89C54 98 49 114 47 138C39 126 27 124 18 134Z',c,4)+S('M140 44C122 68 96 78 68 78M108 30C90 46 70 54 48 58',hi,3.5);
    break;
   case'full':
    back=P('M40 44C0 70 20 112 2 140C-12 170 16 186 2 214C24 238 64 232 76 208L156 188C166 222 206 234 228 210C212 190 232 168 216 142C200 118 222 86 186 56C160 28 70 22 40 44Z',c,4)+S('M26 104C36 128 6 150 20 176M196 100C192 128 218 148 204 176',hi,3.5);
    front=P('M17 152C6 128 22 110 14 90C8 48 46 17 96 16C150 14 185 44 181 92C178 110 191 124 181 146C170 140 161 128 164 110C146 96 118 82 104 50C92 80 66 98 50 102C42 118 54 132 46 150C38 140 26 140 17 152Z',c,4)+S('M104 50C80 42 46 56 32 88M104 50C130 40 158 56 168 90',hi,3.5);
    break;
   case'part':front=art_('dannyPhantom');break;
   case'curls':
    front=blob(arc(9,92,101,72,70,170,345,19).concat([[34,74,16],[58,56,18],[86,50,19],[115,48,19],[142,56,17],[162,78,13],[24,110,13],[78,32,19],[112,30,18]]),c)
      +curl([[40,66],[72,40],[104,54],[132,38],[56,30],[150,66]]);
    break;
   case'afro':
    back=blob(arc(14,90,82,88,76,120,420,34).concat([[90,80,78]]),c);
    front=blob([[30,82,22],[52,58,24],[84,46,26],[118,48,26],[148,62,23],[166,88,15],[20,112,18]],c)+curl([[34,52],[70,26],[112,22],[148,44],[52,72],[104,50]]);
    break;
   case'puffs':
    back=blob([[22,36,36],[2,50,20],[44,14,22]],c)+blob([[170,34,32],[190,52,18],[148,14,20]],c)+curl([[14,28],[40,20],[168,26],[180,46]]);
    front=P(CAP,c,4)+S('M97 22C92 40 94 58 100 74',lo,3.5);
    break;
   case'curlylong':
    back=blob([[30,70,36],[10,110,32],[14,150,30],[4,188,26],[30,206,24],[150,56,34],[178,92,30],[180,132,28],[194,166,24],[176,196,22],[92,60,70]],c)+curl([[2,120],[16,168],[188,110],[186,160],[24,200]]);
    front=blob(arc(9,92,101,72,70,170,345,18).concat([[52,58,19],[82,46,20],[114,46,20],[144,58,18],[24,116,15],[168,96,13]]),c)+curl([[40,64],[76,40],[116,38],[146,62],[30,100]]);
    break;
   case'locs':{
    const many=(list,w)=>list.map(d=>lock(d,w)).join('');
    back=many(['M60 36C18 40-4 90 2 168','M50 60C22 80 16 130 24 180','M76 26C30 22 6 60-6 128','M130 36C172 44 192 90 186 150','M140 60C168 80 176 118 168 164','M112 24C160 20 188 56 196 112'],11);
    front=P(CROP,c,4)+many(['M84 26C52 28 30 52 24 92','M90 30C66 40 52 56 48 78','M96 28C86 38 76 52 74 68','M100 26C100 40 96 54 96 68','M104 28C114 40 118 52 118 66','M110 28C128 38 138 52 140 70','M116 26C144 32 160 52 164 82','M70 32C38 46 22 76 22 118','M126 30C156 40 172 66 172 104'],10);
    for(const p of[[24,86],[50,70],[75,60],[96,58],[118,56],[139,60],[163,72]])front+=S('M'+(p[0]-4)+' '+p[1]+'l8 2',lo,2.5);
    break}
   case'bun':
    back=blob([[40,42,28]],c)+S('M24 32a20 20 0 0 1 30 2',hi,3.5);
    front=P(CAP,c,4)+S('M136 68C112 46 78 40 46 56',hi,3.5);
    break;
   case'highbun':
    back=blob([[86,8,34]],c)+S('M66 0a24 24 0 0 1 36-8',hi,3.5);
    front=P(CAP,c,4)+P('M62 24Q92 40 124 24L122 36Q92 52 66 36Z',cloth,3.5)+S('M60 76C54 62 62 46 82 40M126 72C132 56 122 46 108 42',hi,3.5);
    break;
   case'braids':
    back=braid(28,118,-2.5,7,17)+braid(170,116,3.5,7,15);
    front=P(CAP,c,4)+S('M96 22C90 40 92 62 96 78M96 24C70 34 50 56 48 84M98 24C128 32 150 52 158 78',lo,3);
    break;
   case'sidebraid':
    front=braid(30,150,-1,6,20)+P(CAP,c,4)+S('M132 66C112 44 70 46 44 90M110 26C76 30 40 60 28 110',hi,3.5);
    break;
   case'ponytail':
    back=P('M52 38C8 26-22 70-16 122C-12 158-22 184-40 204C6 206 38 176 34 132C32 100 40 72 70 56Z',c,4)+S('M16 76C-4 104 6 146-10 180',hi,3.5);
    front=P(CAP,c,4)+P('M34 40l20-16 14 22-20 14Z',cloth,3.5)+S('M70 40C96 40 120 50 136 68',hi,3.5);
    break;
   case'bob':
    back=P(BOB,c,4);
    front=P('M18 134C-2 56 42 16 100 18C152 20 178 58 176 112C168 108 162 100 160 92C130 96 108 80 96 62C84 86 66 98 48 100C48 112 48 124 50 140C40 132 28 130 18 134Z',c,4)+S('M96 62C90 46 78 34 60 30',hi,3.5);
    break;
   case'fringebob':
    back=P(BOB,c,4);
    front=P('M18 140C0 54 44 14 100 16C156 18 182 62 178 140C170 136 164 124 162 108L160 84C130 90 88 92 56 88C50 102 48 122 48 146C38 136 28 134 18 140Z',c,4)+S('M50 46C70 30 110 24 140 38M84 88l2-14M112 89l1-15M138 87l-1-13',hi,3.5);
    break;
   case'straight':
    back=P(LONG,c,4);
    front=P('M17 144C2 60 42 16 98 16C156 16 182 60 180 144C170 136 164 120 162 102C136 94 112 72 100 42C90 74 66 98 52 104C46 116 46 130 46 146C36 138 26 136 17 144Z',c,4)+S('M100 42C78 36 46 54 30 100M100 42C128 36 158 56 168 96',hi,3.5);
    break;
   case'band':
    back=P('M26 72C-6 112 14 150-4 188C20 200 56 196 66 170L150 160C160 180 182 184 200 170C178 140 190 90 158 56Z',c,4);
    front=P(CAP,c,4)+P('M24 82C46 34 122 20 168 68L162 86C124 46 62 54 30 104Z',cloth,4)+S('M38 78C64 46 118 40 154 70',trim,4);
    break;
   case'sunhat':case'hat':{
    const straw='#e6c277';
    if(name==='sunhat')back=P(LONG,c,4);
    front=P(name==='sunhat'?'M17 144C2 62 40 16 96 16C152 16 182 60 178 144C170 136 164 122 162 104C132 98 104 88 92 72C82 92 66 102 50 106C46 118 46 132 46 146C36 138 26 136 17 144Z':UNDER,c,4)
      +P('M30 60C28 10 62-6 100-4C136-2 160 24 154 72Z',straw,4)+P('M30 44C70 32 120 38 156 56L154 74C116 56 68 52 30 60Z',dark,4)
      +P('M-14 58C2 40 50 44 100 54C150 64 196 82 198 96C196 112 150 102 96 90C40 78-20 80-14 58Z',straw,4)+S('M54 14C74 4 104 4 128 16',mix(straw,'#000000',.2),3);
    break}
   case'cap':
    back=P('M24 96C10 100-6 112-12 122C6 130 30 122 40 108Z',cloth,4);
    front=P(UNDER,c,4)+P('M14 104C4 36 50 8 98 10C146 12 180 46 178 92C130 70 62 74 14 104Z',cloth,4)
      +S('M106 78C112 60 134 56 144 66',dark,4)+S('M97 11C76 26 66 50 66 80',dark,3.5)+E(96,11,8,5,dark,line(3));
    break;
   case'beanie':
    front=P(UNDER,c,4)+P('M16 92C2 26 52-18 108 0C150 12 182 46 178 92C128 64 66 68 16 92Z',cloth,4)
      +P('M13 68C64 40 128 36 180 66L178 96C126 68 66 72 16 100Z',dark,4)+S('M42 62l3 20M70 54l1 20M102 50v20M134 54l-2 20M160 64l-4 18',mix(dark,'#ffffff',.2),3.5);
    break;
   case'flattop':
    front=P('M19 130C6 90 12 40 34 12L154 8C174 30 180 64 172 100C160 80 148 70 134 66C110 60 82 68 60 64C58 88 46 94 46 132C40 123 26 121 19 130Z',c,4)+S('M44 26L148 20',hi,4)+S('M62 64C86 68 112 60 134 66',lo,3);
    break;
   case'crop':
    front=P(CROP,c,4)+S('M70 36h.1M96 30h.1M122 36h.1M50 52h.1M82 48h.1M112 50h.1M142 54h.1M36 74h.1M62 62h.1M156 76h.1M30 96h.1',hi,5);
    break;
   case'sidepart':
    front=P('M18 130C4 62 38 14 100 14C152 14 178 50 174 104C166 90 160 76 150 68C122 78 82 68 68 44C66 64 56 78 50 92C46 106 46 120 46 134C38 124 26 122 18 130Z',c,4)+S('M68 44C86 30 106 24 128 28M62 34C50 44 36 60 32 82',hi,3.5);
    break;
   case'slick':
    front=P('M18 128C6 58 44 8 106 8C156 10 182 46 174 98C162 72 142 56 112 52C84 50 62 62 54 82C48 98 46 114 46 132C38 122 26 120 18 128Z',c,4)+S('M50 58C70 32 110 20 154 38M50 80C64 52 100 36 148 48M34 66C44 40 68 24 98 20',hi,3.5);
    break;
   case'wavy':
    front=P('M18 152C2 132 16 116 6 96C-2 72 18 58 22 44C36 20 60 26 76 12C96 4 116 20 136 14C154 20 162 40 172 48C186 62 174 80 184 98C176 102 166 96 164 86C156 66 140 60 126 66C106 58 90 74 72 68C66 82 52 84 50 100C46 114 52 128 46 142C36 138 28 144 18 152Z',c,4)
      +S('M34 52C52 34 62 48 80 32C96 22 112 40 132 28M22 90C36 78 30 68 46 58M150 36C158 50 172 52 168 70M20 126C32 118 24 108 34 98',hi,3.5);
    break;
   case'fringe':
    front=P('M18 130C4 60 40 12 100 14C150 16 180 52 174 108C166 100 160 92 158 82L148 86L138 66L126 82L114 62L98 80L88 60L70 76L66 60C56 80 50 100 46 134C38 124 26 122 18 130Z',c,4)+S('M62 36C80 26 104 22 130 30M44 64C50 50 62 42 74 38',hi,3.5);
    break;
   case'fade':
    /* the shaved sides stay inside the line of the head */
    front=P('M20.4 125.2A75.72 75.72 0 0 1 165.2 81.7L170 101C160 86 148 74 134 68C110 60 82 68 60 64C58 88 46 94 46 132C39 124 28 120 20.4 125.2Z',c,0,' opacity=".5"')+blob([[40,54,15],[58,38,18],[82,28,20],[108,26,20],[132,34,18],[152,50,14],[64,54,16],[92,48,20],[120,50,18],[142,62,11]],c)+curl([[46,46],[78,24],[112,22],[140,38],[90,44]]);
    break;
   case'spikes':
    front=P('M19 130C10 96 6 70 18 52L0 38L36 34L26 2L62 22L76-12L96 20L126-8L130 24L170 10L156 46L188 58L166 70L172 100C152 70 130 60 110 66L98 54L88 70L70 58L64 76L50 70C50 94 46 108 46 132C38 122 28 120 19 130Z',c,4)+S('M46 42L58 30M92 34L100 22M134 40L146 32',hi,4);
    break;
   case'bald':
    front=E(62,46,25,12,'#ffffff',' opacity=".3" transform="rotate(-30 62 46)"')+S('M40 72C42 66 46 61 51 57','#ffffff',3.5,' opacity=".3"');
    break;
  }
  return[back,front];
 }

 /* ───── shoulders ───── */
 function shirt(k,c){
  const dk=mix(c,'#000000',.28),lt=mix(c,'#ffffff',.6),kind=k.shirt;
  const base=art('shirt_'+(kind==='collar'||kind==='tie'?'collared':'crew'),c);
  if(kind==='tie')return base+P('M119 68h18l8 23h-34Z',dk,4)+P('M118 58h20l-4 13h-12Z',dk,4);
  if(kind==='zip')return base+S('M126 52L120 91',INK,4)+'<rect x="121" y="52" width="10" height="17" rx="3" fill="#ece7dd"'+line(3)+'/>';
  if(kind==='hood')return base+P('M54 14C34 42 70 82 120 82C166 82 196 50 178 6L162 10C166 40 146 58 118 58C90 58 66 44 66 20Z',dk,4)
    +S('M106 78L102 94M138 78L142 94',INK,4.5)+S('M106 78L102 94M138 78L142 94','#ece7dd',2);
  if(kind==='necklace')return base+S('M62 30C90 66 150 66 178 28',INK,8)+S('M62 30C90 66 150 66 178 28','#f2c14e',4)+E(122,57,7,9,'#f2c14e',line(3));
  if(kind==='scarf'){const y=mix(c,'#ffe08a',.75);return base+P('M46-2C70 30 130 40 176 6C190 14 192 30 182 40C140 66 82 58 42 28C36 18 38 6 46-2Z',y,4)+P('M150 36C168 52 170 74 164 91L132 91C140 74 138 56 126 48Z',y,4)+S('M56 14C90 40 134 42 172 20',mix(y,'#000000',.22),3.5)}
  if(kind==='stripes')return base+S('M8 62H234M-4 82H250',lt,8);
  if(kind==='turtle')return base+P('M60 2C82 28 150 30 172-6L181 22C160 54 84 58 55 28Z',c,4)+S('M80 22l-4 17M100 27l-2 19M121 27v19M141 22l3 18M159 12l5 17',dk,3);
  if(kind==='vee')return base+P('M70 20L122 66L176 16L188 26L122 84L58 30Z',lt,4);
  return base;
 }

 /* ───── the face; these coordinates are the picture's ───── */
 function eyes(k){
  const L=[158.5,148.4],Rt=[222.5,138.4],iris=IRIS[k.iris]||IRIS[0];
  const oval=(x,y,rx,ry)=>E(x,y,rx,ry,INK,' transform="rotate(-6.5 '+x+' '+y+')"')+E(x+2.6,y-4,2.6,2.6,'#fff');
  const arch=(x,y)=>S('M'+(x-10)+' '+(y+3)+'Q'+x+' '+(y-9)+' '+(x+10)+' '+(y+1),INK,5);
  const lid=(x,y)=>P('M'+(x-11)+' '+(y-1)+'q11-4 22-3c1 9-3 16-10 16s-12-5-12-13Z',INK)+E(x+3,y+2,2.4,2.4,'#fff');
  const almond=(x,y)=>{const d='M'+(x-15)+' '+(y+2)+'Q'+(x-1)+' '+(y-16)+' '+(x+15)+' '+(y-3)+'Q'+(x+2)+' '+(y+13)+' '+(x-15)+' '+(y+2)+'Z';
    return P(d,'#fff')+E(x+1,y-1,7.4,8.4,iris)+E(x+1,y-1,3.8,4.4,INK)+E(x+4,y-4,2.2,2.2,'#fff')+S(d,INK,2.5)+S('M'+(x-16)+' '+(y+1)+'Q'+(x-1)+' '+(y-17)+' '+(x+16)+' '+(y-4),INK,4.5)};
  const dot=(x,y)=>E(x,y,7,7,INK)+E(x+2,y-2.5,2,2,'#fff');
  const one={open:(p)=>oval(p[0],p[1],8.8,11.6),round:p=>dot(...p),iris:p=>almond(...p),soft:p=>lid(...p),smile:p=>arch(...p)};
  if(k.eyes==='wink')return oval(L[0],L[1],8.8,11.6)+arch(...Rt);
  return(one[k.eyes]||one.open)(L)+(one[k.eyes]||one.open)(Rt);
 }
 function mouth(k,skin){
  const lip=mix(skin,'#b0243c',.6),f_=k.sex==='f';
  if(k.mouth==='grin')return about(33,20,.8,.8,(f_?S('M-2 14c10 3 22 3 36-3 10-4 22-6 30-4',lip,9):'')+art('mouth_laughing','#4a1820'));
  if(k.mouth==='teeth')return P('M6 18Q30 28 56 10Q55 40 32 42Q10 40 6 18Z','#4a1820',3,f_?' style="stroke:'+lip+';stroke-width:5"':'')+P('M10 20Q30 28 52 14L50 23Q31 33 13 27Z','#fff');
  if(k.mouth==='set')return f_?P('M6 25Q28 40 45 17Q24 28 6 25Z',lip,3):S('M4 24Q22 30 46 16',INK,4.5);
  if(k.mouth==='smirk')return(f_?P('M12 26Q24 46 47 20Q30 33 12 26Z',lip):'')+art('mouth_smirk',INK);
  return(f_?P('M3 22Q26 47 52 25Q28 33 3 22Z',lip):'')+art('mouth_smile',INK);
 }
 function nose(k){
  if(k.nose==='button')return S('M187 171q8 8 19 0',INK,4.5);
  if(k.nose==='broad')return S('M190 150q-1 12-7 18q-1 10 12 8q7 8 18-1q11 0 6-11',INK,4);
  if(k.nose==='long')return S('M192 142q2 20 14 30q-6 8-18 5',INK,4);
  return G('rotate(-8 1149.44 -1186.92)',art('nose_'+(k.nose==='curve'?'curve':k.nose==='point'?'pointed':'tound')));
 }
 function brows(k,c){
  if(k.brow==='flat')return S('M134 132Q148 124 164 126M204 110Q220 106 236 112',c,6);
  if(k.brow==='thick')return S('M133 132Q146 118 166 122M203 110Q220 100 238 112',c,9);
  return G('translate(110 102)',art('brow_'+(k.brow==='down'?'down':k.brow==='lashUp'?'eyelashesUp':k.brow==='lashDown'?'eyelashesDown':'up'),c));
 }

 function face(style,level){
  const k=who(style,level),cloth=STYLE[style]||STYLE.all,skin=SKINC[k.skin],hc=HAIRC[k.hc],shade=mix(skin,'#3a1420',.45);
  const hk=HEADS[k.head]||1,lift=70.2*(1-hk);
  const [back,front]=hairdo(k.hair,k.hc,cloth);
  const neck=G('translate(80 23)',about(92,319,k.sex==='f'?1.22:1.4,1,P('M154 319.5C139.6 299.5 128.33 260.83 127 241.5L58.5 212L30 319.5Z',skin,4)
    +'<path d="M130.37 263.69c-2.1.2-4.22.31-6.37.31-30.78 0-56.05-21.57-58.76-49.1L127 241.5c.38 5.48 1.55 13.32 3.37 22.19Z" fill="'+shade+'" opacity=".75"/>'));
  const fc=mix(hc,INK,.18),bc=mix(hc,INK,.45);
  const whiskers=k.beard?G('translate(80 23)',beard(k.beard,hk,fc,skin)):'';
  const lips=G('translate('+f(174-lift*.2)+' '+f(183-lift*.55)+')',mouth(k,skin));
  let marks='';
  if(k.mark==='freckles')for(const p of[[142,176],[150,184],[157,174],[232,162],[240,170],[228,172]])marks+=E(p[0],p[1]-lift*.3,2.4,2.4,mix(skin,'#6a2a18',.55));
  else if(k.mark==='mole')marks=E(232,188-lift*.45,3.2,3.2,'#3a1c14');
  else if(k.mark==='blush')marks=E(146,178-lift*.3,14,8,'#e0565c',' opacity=".28"')+E(236,166-lift*.3,9,7,'#e0565c',' opacity=".25"');
  const head=G('translate(80 23)',P(headShape(hk),skin,4));
  const ear=G('translate(84 154)',art('ear',skin)+(k.ear==='hoop'?G('translate(3 42)',about(24,24,.62,.62,art('hoop','#f2c14e'))):k.ear==='stud'?E(27,44,4.5,4.5,'#f2c14e',line(2)):k.ear==='pearl'?E(27,46,6.5,6.5,'#f6f1e8',line(2)):''));
  const specs=k.glasses?G('translate(102 111)',art('glasses_'+k.glasses,mix(cloth,INK,.6))):'';
  const over=k.beard==='moustache'?lips+whiskers:whiskers+lips;
  return'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 360" fill="none" aria-hidden="true" focusable="false">'
    +'<rect width="360" height="360" fill="'+cloth+'" opacity=".17"/>'
    +G('translate(-8 0)',(back?G('translate(80 23)',back):'')+neck+G('translate(53 272)',shirt(k,cloth))
    +head+marks+over+brows(k,bc)+eyes(k)+nose(k)+G('translate(80 23)',front)+ear+specs)+'</svg>';
 }
 return{face,who,STYLE};
})();
if(typeof module!=='undefined')module.exports=BotFaces;
