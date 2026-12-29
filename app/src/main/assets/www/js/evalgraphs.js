/* The two evaluation graphs of a review, drawn from the theme breakdown (breakdown.js): a radar of one position, White's
   and Black's shapes over each other, and stacked bars over the game, one band per theme, with the engine's score as a
   line. Only figures and markup here; review.js decides what to show and when. */
const EvalGraphs=(()=>{
 /* the radar's axes and the bars' bands, in a fixed order: [name, the breakdown's rows] */
 const THEMES=[['Material',['Material and placement','Imbalance']],['Pieces',['Knights','Bishops','Rooks','Queens']],
  ['Pawns',['Pawns','Passed pawns']],['Activity',['Mobility','Space']],['King safety',['King safety']],['Threats',['Threats']]];
 const SPAN=2;/* pawns from the zero ring to the radar's edge, and to its centre */
 /* how much of a middlegame the position is, 1 to 0, as the engine counts it (by the pieces other than pawns) */
 function phase(fen){
  const V={n:781,b:825,r:1276,q:2538};let m=0;for(const c of String(fen).split(' ')[0].toLowerCase())m+=V[c]||0;
  return(Math.max(3915,Math.min(15258,m))-3915)/(15258-3915);
 }
 /* a breakdown -> {diff, white, black}: one figure per theme, in pawns, middlegame and endgame mixed by the phase. diff is
    White minus Black. For material the engine gives only the difference, so each side gets half of it. */
 function themes(r,fen){
  if(!r||!r.rows)return null;
  const ph=phase(fen),mix=v=>v?v[0]*ph+v[1]*(1-ph):0,row=n=>r.rows.find(x=>x[0]===n);
  const out={diff:[],white:[],black:[]};
  for(const[,names]of THEMES){
   let d=0,w=0,b=0;
   for(const n of names){const x=row(n);if(!x)continue;const v=mix([x[1],x[2]]),s=r.sides&&r.sides[n]||[];
    d+=v;if(s[0]&&s[1]){w+=mix(s[0]);b+=mix(s[1])}else{w+=v/2;b-=v/2}}
   out.diff.push(d);out.white.push(w);out.black.push(b);
  }
  return out;
 }
 const esc=t=>String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
 const n1=v=>Math.round(v*10)/10;
 /* t: themes(); names: the six labels, in THEMES order; label: what a screen reader hears */
 function radar(t,names,label){
  const W=340,H=236,cx=170,cy=118,R=86;
  const at=(k,r)=>{const a=(k*60-90)*Math.PI/180;return[cx+r*Math.cos(a),cy+r*Math.sin(a)]};
  const pts=f=>THEMES.map((_,k)=>at(k,f(k)).map(n1).join(',')).join(' ');
  const rad=v=>R*(Math.max(-SPAN,Math.min(SPAN,v))+SPAN)/(2*SPAN);
  let h='<svg class="radar" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(label)+'">';
  h+='<polygon class="rd-bg" points="'+pts(()=>R)+'"/>';
  for(let k=0;k<6;k++){const[x,y]=at(k,R);h+='<line class="rd-ax" x1="'+cx+'" y1="'+cy+'" x2="'+n1(x)+'" y2="'+n1(y)+'"/>'}
  h+='<polygon class="rd-zero" points="'+pts(()=>R/2)+'"/>';
  const w=pts(k=>rad(t.white[k])),b=pts(k=>rad(t.black[k]));
  h+='<polygon class="rd-wf" points="'+w+'"/><polygon class="rd-bf" points="'+b+'"/><polygon class="rd-w" points="'+w+'"/><polygon class="rd-b" points="'+b+'"/>';
  for(let k=0;k<6;k++){
   const[x,y]=at(k,R+9),side=Math.cos((k*60-90)*Math.PI/180);
   h+='<text x="'+n1(x)+'" y="'+n1(y+(k===0?-2:k===3?10:4))+'" text-anchor="'+(side>.1?'start':side<-.1?'end':'middle')+'">'+esc(names[k])+'</text>';
  }
  return h+'</svg>';
 }
 /* the whole game. P: per position {t: themes().diff or null, s: the score in pawns or null, edge: 1 / -1 when the score is
    off the scale (a mate or a won game)}. The bars' height in pawns is returned with the markup. */
 function range(P){
  let top=2;
  for(const p of P){
   if(p.t){let up=0,down=0;for(const v of p.t)v>0?up+=v:down-=v;
    if(p.s!=null){const rest=p.s-p.t.reduce((a,v)=>a+v,0);rest>0?up+=rest:down-=rest}
    top=Math.max(top,up,down)}
   if(p.s!=null)top=Math.max(top,Math.abs(p.s));
  }
  return Math.min(10,Math.ceil(top-.05));
 }
 function stack(P,cur,label){
  const n=P.length,W=n*10,H=150,m=H/2,top=range(P),k=(m-3)/top,Y=v=>n1(m-Math.max(-top,Math.min(top,v))*k);
  let h='<svg class="stack" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none" role="img" aria-label="'+esc(label)+'">';
  if(cur>=0&&cur<n)h+='<rect class="st-cur" x="'+(cur*10-1)+'" y="0" width="12" height="'+H+'"/>';
  const bands=THEMES.map(()=>'').concat('');
  P.forEach((p,i)=>{
   if(!p.t)return;
   let up=0,down=0;
   const rest=p.s==null?0:p.s-p.t.reduce((a,v)=>a+v,0);
   p.t.concat(rest).forEach((v,b)=>{
    if(Math.abs(v)<.005)return;
    const from=v>0?up:down,to=from+v,y=Y(Math.max(from,to)),hh=n1(Y(Math.min(from,to))-y);
    if(v>0)up=to;else down=to;
    if(hh>0)bands[b]+='M'+(i*10+.6)+' '+y+'h8.8v'+hh+'h-8.8z';
   });
  });
  bands.forEach((d,b)=>{if(d)h+='<path class="t'+b+'" d="'+d+'"/>'});
  h+='<line class="st-zero" x1="0" y1="'+m+'" x2="'+W+'" y2="'+m+'"/>';
  let line='',pen=false;
  P.forEach((p,i)=>{const v=p.edge?p.edge*top:p.s;if(v==null){pen=false;return}line+=(pen?'L':'M')+(i*10+5)+' '+Y(v);pen=true});
  if(line)h+='<path class="st-halo" d="'+line+'"/><path class="st-line" d="'+line+'"/>';
  return{svg:h+'</svg>',top};
 }
 return{THEMES,SPAN,phase,themes,radar,range,stack};
})();
if(typeof module!=='undefined')module.exports=EvalGraphs;
