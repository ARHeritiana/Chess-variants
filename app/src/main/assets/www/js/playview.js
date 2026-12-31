/* The page "My play" (and "Their play"): PlayStyle's figures as short rows, the player's bar over the opponents', and
   two periods side by side. Text in, HTML out; mygames.js puts it on the screen and handles the taps (data-g / data-p
   open a game on the board, data-study a place to work on it). Loaded before mygames.js. */
const PlayView=(()=>{
 const esc=t=>String(t==null?'':t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 const NAMES={acc0:'Accuracy in the opening',acc1:'Accuracy in the middlegame',acc2:'Accuracy in the endgame',blunders:'Blunders a game',
  hung:'Hanging pieces',tactic:'Walked into a tactic',miss:'Missed material or a tactic',pawn:'Pawns given away',missmate:'Missed mates',mated:'Allowed forced mates',
  back:'Answered a mistake with one',convert:'Winning positions won',hold:'Lost positions saved',quick:'Mistakes played in 5 seconds or less',low:'Games ending short of time',seconds:'Seconds a move',
  castled:'Games castled',long:'Castled long',castleMove:'Castled at move',earlyQueen:'Queen out by move 7',queenTrade:'Started the queen trade',
  captures:'Captures per 10 moves',checks:'Checks per 10 moves',storm:'Pawns pushed at the king, a game',forward:'Piece moves into the other half',developed:'Minor pieces out by move 10',pair:'Bishop pair kept to move 20',
  score:'Score',above:'Points above the ratings’ forecast',
  'allow:fork':'Fell for forks','allow:pin':'Fell for pins','allow:skewer':'Fell for skewers','allow:discovered':'Fell for discovered attacks','allow:discheck':'Fell for discovered checks','allow:trap':'Pieces trapped','allow:promo':'Let a pawn promote','allow:material':'Lost material to a combination',
  'miss:fork':'Missed forks','miss:pin':'Missed pins','miss:skewer':'Missed skewers','miss:discovered':'Missed discovered attacks','miss:discheck':'Missed discovered checks','miss:trap':'Missed trapping a piece','miss:promo':'Missed a promotion','miss:material':'Missed a combination for material'};
 const STUDY={hung:['lesson:tactics','puzzles'],tactic:['lesson:tactics','puzzles'],miss:['puzzles'],missmate:['lesson:mate','puzzles'],mated:['lesson:mate'],acc1:['puzzles'],acc2:['drill'],convert:['drill'],hold:['drill']};
 const studyFor=key=>STUDY[key]||(key.startsWith('allow:')||key.startsWith('miss:')?['puzzles']:[]);
 const name=key=>tr(NAMES[key]||key);

 /* a figure in its unit; 'per' figures keep one decimal */
 function fig(v,unit){
  if(v==null)return'\u2013';
  if(unit==='%')return Math.round(v)+(I18N.fr?'\u00a0%':'%');
  /* a figure under 1 keeps a second decimal: rare things do not read as never, nor close ones as further apart than they are */
  const k=v&&Math.abs(v)<1?100:10,t=(Math.round(v*k)/k).toString();
  return(I18N.fr?t.replace('.',','):t)+(unit==='s'?'\u00a0s':'');
 }
 const signed=v=>(v>0?'+':v<0?'\u2212':'')+Math.abs(Math.round(v));
 const said=v=>v==='clear'||v==='likely';
 /* the word beside a figure: how sure the gap is, or which way a tendency leans */
 function chip(x){
  if(x.v==='few')return'<b class="ppc">'+tr('Too few games')+'</b>';
  if(!said(x.v))return'<b class="ppc">'+tr(x.v==='unsure'?'Not sure yet':'About the same')+'</b>';
  if(!x.better)return'<b class="ppc on">'+tr(x.d>0?'More':'Less')+'</b>';
  return'<b class="ppc '+(Math.sign(x.d)===x.better?'good':'bad')+'">'+tr(x.v==='clear'?'Clear':'Likely')+'</b>';
 }
 function bars(x,you){
  const top=x.unit==='%'?100:Math.max(x.a||0,x.b||0)||1;
  const bar=(who,v,cls)=>'<span class="ppb '+cls+'"><small>'+who+'</small><span><i style="width:'+Math.max(0,Math.min(100,100*(v||0)/top)).toFixed(1)+'%"></i></span><b>'+fig(v,x.unit)+'</b></span>';
  return bar(you,x.a,'me')+bar(tr('Opponents'),x.b,'them');
 }
 /* ctx: {you (the word over the player's bar), open(k, by default), fold(k, title, inner, count, open by default),
    game(id) -> label or '', study(list) -> buttons} */
 function examples(ex,ctx){
  const rows=ex.map(e=>{const l=ctx.game(e.id,e.ply);return l?'<button class="km" data-g="'+e.id+'" data-p="'+e.ply+'">'+esc(l)+'</button>':''}).join('');
  return rows?'<div class="mgex">'+rows+'</div>':'';
 }
 function row(x,ctx){
  const k='pp:'+x.key;
  return'<details class="mgk ppm" data-k="'+esc(k)+'"'+(ctx.open(k)?' open':'')+'><summary><span class="ppt">'+esc(name(x.key))+'</span>'+chip(x)+'<span class="ppbs">'+bars(x,ctx.you)+'</span></summary>'+
   '<p class="dim">'+I18N.tn(x.n,'From {n} game.','From {n} games.')+(x.v==='unsure'?' '+tr('With this many, a gap of this size can still be chance.'):'')+(x.ex&&x.ex.length?' '+tr('Examples from the games:'):'')+'</p>'+examples(x.ex||[],ctx)+
   (said(x.v)&&x.better&&Math.sign(x.d)!==x.better?ctx.study(studyFor(x.key)):'')+'</details>';
 }
 /* every section folds, as on the figures page: strengths and weaknesses start open, the rest closed */
 const rows=(k,title,L,ctx,none,open)=>L.length?ctx.fold(k,title,L.map(x=>row(x,ctx)).join(''),L.length,open):none?ctx.fold(k,title,'<p class="dim">'+none+'</p>',0,open):'';

 /* results beside the forecast, one line for an opening, a kind of endgame, a colour or the opponents' strength */
 const ENDS={pawn:'Pawn endgames',rook:'Rook endgames',minor:'Minor piece endgames',rookminor:'Rook and minor piece endgames',queen:'Queen endgames'};
 const STRENGTH={weaker:'Against weaker opponents (100 or more below)',level:'Against your level',stronger:'Against stronger opponents (100 or more above)'};
 function result(k,label,t,ctx,extra){
  /* points of score above or below what the ratings forecast */
  /* a gap too small to matter is "as forecast", and too few games never show a level score as a verdict */
  const g=t.gap==null?null:t.v==='same'?0:Math.round(t.gap),c=g==null||!g&&t.v==='few'?'':'<b class="ppc '+(said(t.v)?g>0?'good':'bad':'')+'">'+(g?tr(g>0?'{n} above':'{n} below',{n:Math.abs(g)}):tr('As forecast'))+'</b>';
  const sub=[I18N.tn(t.n,'{n} game','{n} games'),tr('score {p}',{p:fig(t.score,'%')}),t.expected==null?'':tr('forecast {p}',{p:fig(t.expected,'%')}),
   t.accN>=5?tr('{a} accuracy, opponents {b}',{a:fig(t.acc,'%'),b:fig(t.opp,'%')}):'',
   /* a grey figure says why it is not coloured */
   t.v==='unsure'?tr('not sure yet'):t.v!=='few'?'':tr(t.rated<t.n?'too few rated games to judge':'too few games to judge')].filter(Boolean).join(' \u00b7 ');
  return'<details class="mgk ppm" data-k="'+esc(k)+'"'+(ctx.open(k)?' open':'')+'><summary><span class="ppt">'+esc(label)+'</span>'+c+'<small>'+sub+'</small></summary>'+examples(t.ex,ctx)+(extra||'')+'</details>';
 }

 /* P: PlayStyle.compute() */
 function page(P,ctx){
  if(!P.games)return'<div class="cap">'+tr('No finished game against a person matches these filters.')+'</div>';
  let h='<div class="mgs">'+I18N.tn(P.games,'{n} game against people','{n} games against people')+', '+tr('{n} analysed',{n:P.analysed})+'.'+
   (P.computer?' '+I18N.tn(P.computer,'{n} game against the computer is left out.','{n} games against the computer are left out.'):'')+'</div>';
  const need=P.analysed<PlayStyle.ENOUGH?tr('Strengths and weaknesses need at least {n} analysed games.',{n:PlayStyle.ENOUGH}):'';
  h+=rows('pp:strong',tr('Strengths'),P.strong,ctx,need||tr('No clear strength yet.'),true);
  h+=rows('pp:weak',tr('To work on'),P.weak,ctx,need||tr('No clear weakness yet.'),true);
  if(P.style.length){
   const facts=[P.length?tr('Average game: {n} moves',{n:Math.round(P.length)}):'',P.endShare!=null?tr('{p} reach an endgame',{p:fig(P.endShare,'%')}):'',
    P.opposite?tr('{p} with opposite castling',{p:fig(P.opposite,'%')}):''].filter(Boolean).join(' \u00b7 ');
   h+=ctx.fold('pp:style',tr('How you play'),'<p class="dim">'+facts+'</p>'+P.style.map(x=>row(x,ctx)).join(''),P.style.length);
  }
  const open=P.openings.filter(o=>o.n>=3).slice(0,8);
  if(open.length)h+=ctx.fold('pp:openings',tr('Openings'),open.map(o=>{const c=o.name[0],fam=o.name.slice(2);
   return result('pp:o:'+o.name,I18N.opening(fam)+' \u00b7 '+tr(c==='w'?'White':'Black'),o,ctx,ctx.study(['opening:'+fam]))}).join(''),open.length);
  if(P.endings.length)h+=ctx.fold('pp:endings',tr('Endgames'),P.endings.map(t=>result('pp:e:'+t.name,tr(ENDS[t.name]),t,ctx)).join(''),P.endings.length);
  const who=[...P.colours.map(t=>result('pp:c:'+t.name,tr(t.name==='w'?'As White':'As Black'),t,ctx)),
   ...['weaker','level','stronger'].map(n=>P.strength.find(t=>t.name===n)).filter(Boolean).map(t=>result('pp:s:'+t.name,tr(STRENGTH[t.name]),t,ctx))];
  if(who.length)h+=ctx.fold('pp:who',tr('Colour and opponents'),who.join(''),who.length);
  if(P.analysed&&P.unsure.length)h+=ctx.fold('pp:unsure',tr('Not sure yet'),P.unsure.map(x=>row(x,ctx)).join(''),P.unsure.length);
  if(P.analysed&&P.even.length)h+=ctx.fold('pp:even',tr('About the same'),P.even.map(x=>row(x,ctx)).join(''),P.even.length);
  if(P.few.length&&P.analysed>=PlayStyle.ENOUGH)h+='<p class="mgs">'+tr('Too few games to tell:')+' '+P.few.map(k=>esc(name(k))).join(', ')+'.</p>';
  return h;
 }

 /* C: PlayStyle.compare(); names: the two periods in words */
 const GROUPS=[['result','Results'],['acc','Accuracy'],['slip','Mistakes, a game'],['tactic','Tactics, a game'],['clock','Clock'],['style','How you play']];
 function compare(C,names,groups,fold){
  const head=(k,i)=>'<div class="ppp"><small>'+esc(names[i])+'</small><b>'+I18N.tn(C[k].games,'{n} game','{n} games')+'</b><small>'+tr('{n} analysed',{n:C[k].analysed})+'</small></div>';
  let h='<div class="mgc ppcmp"><div class="pph">'+head('a',0)+head('b',1)+'</div>';
  if(C.small.length>1)h+='<p class="ppw">'+tr('Too few games in both periods to compare them.')+'</p>';
  else if(C.small.length)h+='<p class="ppw">'+C.small.map(k=>tr(k==='a'?'Only {n} games in the first period: too few to compare.':'Only {n} games in the second period: too few to compare.',{n:C[k].games})).join(' ')+'</p>';
  const show=C.rows.filter(x=>(x.a!=null||x.b!=null)&&(x.group!=='tactic'||x.a||x.b));
  /* with a period too small, the warning above says it all: no row gets a mark */
  if(!C.small.length)h+='<p class="ppkey">'+tr('\u25b2\u25bc likely a real change \u00b7 ? not sure yet \u00b7 = about the same')+'</p>';
  h+='</div>';
  for(const[g,title]of GROUPS){
   if(groups&&!groups.includes(g))continue;
   const L=show.filter(x=>x.group===g);if(!L.length)continue;
   h+=fold('pp:cmp:'+g,tr(title),L.map(x=>{
    const sure=!C.small.length&&said(x.v),cls=!sure?'':!x.better?'on':Math.sign(x.d)===x.better?'good':'bad';
    /* an arrow only when the change is unlikely to be chance (its colour says whether it is for the better); "?" when it
       could be chance or the games are too few; "=" when it is too small to matter */
    const sign=sure?x.d>0?['\u25b2',x.better?Math.sign(x.d)===x.better?'Better':'Worse':'More']:['\u25bc',x.better?Math.sign(x.d)===x.better?'Better':'Worse':'Less']:x.d==null||C.small.length?['','']:x.v==='same'?['=','About the same']:['?','Not sure yet'];
    const mark='<i class="ppa '+(sure?cls:'on')+'"'+(sign[1]?' role="img" aria-label="'+esc(tr(sign[1]))+'"':'')+'>'+sign[0]+'</i>';
    const num=(v,n)=>'<b>'+(x.key==='above'&&v!=null?signed(v):fig(v,x.unit))+'<small>'+(x.group==='result'&&x.key!=='score'&&x.key!=='above'?n:'')+'</small></b>';
    return'<div class="ppr"><span>'+esc(name(x.key))+'</span>'+num(x.a,x.na)+mark+num(x.b,x.nb)+'</div>';
   }).join(''),0,g==='result');
  }
  return h;
 }
 return{page,compare,chip,name,fig,NAMES};
})();
if(typeof module!=='undefined')module.exports=PlayView;
