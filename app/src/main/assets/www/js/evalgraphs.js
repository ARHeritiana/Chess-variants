/* The two evaluation graphs of a review, drawn from the theme breakdown (breakdown.js): White and Black side by side
   for one position, and stacked bars over the game, one band per theme, with the engine's score as a
   line. Only figures and markup here; review.js decides what to show and when. */
const EvalGraphs=(()=>{
 /* the themes, in a fixed order: [name, the breakdown's rows]. The engine's Material line counts where the pieces stand too. */
 const THEMES=[['Material and placement',['Material and placement','Imbalance']],['Piece quality',['Knights','Bishops','Rooks','Queens']],
  ['Pawns',['Pawns','Passed pawns']],['Room to move',['Mobility','Space']],['Threats',['Threats']],['King safety',['King safety']]];
 /* how much of a middlegame the position is, 1 to 0, as the engine counts it (by the pieces other than pawns) */
 function phase(fen){
  const V={n:781,b:825,r:1276,q:2538};let m=0;for(const c of String(fen).split(' ')[0].toLowerCase())m+=V[c]||0;
  return(Math.max(3915,Math.min(15258,m))-3915)/(15258-3915);
 }
 /* a breakdown -> {diff}: one figure per theme, in pawns, White minus Black, as the engine gives it (no split between the
    sides), middlegame and endgame mixed by the phase. */
 function themes(r,fen){
  if(!r||!r.rows)return null;
  const ph=phase(fen),mix=v=>v[0]*ph+v[1]*(1-ph),row=n=>r.rows.find(x=>x[0]===n);
  return{diff:THEMES.map(([,names])=>names.reduce((d,n)=>{const x=row(n);return x?d+mix([x[1],x[2]]):d},0))};
 }
 /* the engine's total for the position as one figure in pawns (White's view): its own final score when it printed one */
 function estimate(r,fen){
  if(!r)return null;if(r.final!=null)return r.final;
  if(!r.total)return null;const ph=phase(fen);return r.total[0]*ph+r.total[1]*(1-ph);
 }
 const esc=t=>String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
 const n1=v=>Math.round(v*10)/10;
 /* White's column on the left, Black's on the right, a centre line between: each theme's difference sticks out towards the side
    it helps, scaled to the largest difference (at least half a pawn, so a level position does not look lopsided).
    diff: themes().diff; names: the labels, in THEMES order; side: {w, b} the column titles; label: what a screen reader hears */
 function duel(diff,names,side,label){
  const top=Math.max(.5,...diff.map(Math.abs)),pc=v=>Math.max(2,Math.round(Math.abs(v)/top*1000)/10);
  let h='<div class="duel" role="img" aria-label="'+esc(label)+'"><div class="dl"><span class="dw">'+esc(side.w)+'</span><span class="db">'+esc(side.b)+'</span></div>';
  diff.forEach((v,k)=>{
   const on=Math.abs(v)>=.05;
   h+='<div class="dr"><div class="dn">'+esc(names[k])+'</div><div class="dt"><span class="dh">'+(on&&v>0?'<i class="dw" style="width:'+pc(v)+'%"></i>':'')+'</span><span class="dh">'+(on&&v<0?'<i class="db" style="width:'+pc(v)+'%"></i>':'')+'</span></div></div>';
  });
  return{html:h+'</div>',top};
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
 return{THEMES,phase,themes,estimate,duel,range,stack};
})();
if(typeof module!=='undefined')module.exports=EvalGraphs;
