/* Opening pages (Learn > Openings): one page per opening, about understanding it rather than learning moves: what it is
   about, the setup players actually reach (a typical position, pawn structure, where the pieces go, pawn breaks, key
   squares), each side's plans, its traps, and then, for those who want them, its lines. Classical board only, as there is
   no opening theory on the other surfaces.
   Names and moves come from openings-data.js (lichess chess-openings, CC0), ideas from openings-notes.js, plans from
   openings-plans.js, typical setups from openings-setups.js (Lichess games, CC0), trap lessons from learn-data.js, and
   positions from real games from openings-games.js (Lichess puzzles, CC0), and the game the arrows play through from
   openings-lines.js (Lichess games, CC0); these three are loaded on first use. Drills run in the repertoire trainer, positions in the puzzle screen.
   Loaded after learn.js, explore.js, repertoire.js and puzzles.js; it borrows the board through BX (app.js). */
/* P, M, S: the line on the move bar; its first own plies are the opening's own moves, the rest one real game (game), and at
   is the ply at which that game stands on the typical setup, or -1 */
const OPG={on:false,name:null,view:'moves',setup:null,own:0,at:-1,game:null,lines:false,q:'',all:false,more:false,fold:{},P:[],M:[],S:[],k:0,saved:null,listY:0};
const $op=id=>document.getElementById(id);
const OPG_VARS=10,OPG_DRILL=6,OPG_PLY=8,OPG_AT=24;

/* ───────── the index: every named line of the book, once ───────── */
let OPGX=null;
function opgIndex(){
 if(OPGX)return OPGX;
 const map=new Map(),D=OPEN_DATA;
 const walk=(node,line)=>{
  if(node[1]>=0){const n=xpName(node[1]),x=map.get(n.name);if(!x||line.length<x.line.length)map.set(n.name,{name:n.name,eco:n.eco,line:line.slice(),fam:D.f[D.n[node[1]][1]]})}
  for(let i=2;i<node.length;i++){line.push(node[i][0]);walk(node[i],line);line.pop()}};
 walk(D.t,[]);
 return OPGX=[...map.values()];
}
/* what separates a name from the names below it: "Family: Variation, Sub-variation" */
const opgSep=(name,fam)=>name===fam?': ':', ';
/* a family's name never holds a colon */
const opgFamily=name=>name.split(': ')[0];
const opgUnder=(name,full)=>full.startsWith(name+opgSep(name,opgFamily(name)));
/* the opening called name: its own shortest line, else the shortest line below it. Kept, as the list asks for many. */
const opgKept=new Map();
function opgEntry(name){
 let v=opgKept.get(name);if(v!==undefined)return v;
 let own=null,below=null;const under=name+opgSep(name,opgFamily(name));
 for(const e of opgIndex()){
  if(e.name===name)own=e;
  else if(e.name.startsWith(under)&&(!below||e.line.length<below.line.length))below=e;
 }
 const x=own||below;v=x?{name,eco:x.eco,line:x.line,fam:x.fam}:null;opgKept.set(name,v);return v;
}
/* the variations one step below name, the most studied first (by the number of named lines under each) */
function opgSubs(name){
 const sep=opgSep(name,opgFamily(name)),out=new Map();
 for(const e of opgIndex()){
  if(!e.name.startsWith(name+sep))continue;
  const head=e.name.slice(name.length+sep.length).split(', ')[0],key=name+sep+head;
  let x=out.get(key);if(!x)out.set(key,x={name:key,short:head,n:0,line:e.line,eco:e.eco,own:false});
  x.n++;const own=e.name===key;
  if(own&&!x.own||own===x.own&&e.line.length<x.line.length){x.line=e.line;x.eco=e.eco;x.own=own}
 }
 return[...out.values()].sort((a,b)=>b.n-a.n||a.name.localeCompare(b.name));
}
const opgNum=new Map();
function opgMoves(line){
 const k=line.join(' ');let t=opgNum.get(k);
 if(t===undefined){const r=repReplay('flat',line);t=r?repNumbered(r.S):'';opgNum.set(k,t)}
 return t;
}

/* ───────── plans, traps, drill lines ───────── */
const opgPlans=name=>{const fam=opgFamily(name);return OPEN_PLANS[name]?{...OPEN_PLANS[name],of:name}:OPEN_PLANS[fam]?{...OPEN_PLANS[fam],of:fam}:null};
/* the opening names a trap lesson passes through, in order, following its opening line move by move through the book
   (by its moves, not by positions, so that 1.f3 e5 2.g4 stays under 1.f3 and not under a transposition) */
const opgLnames=new Map();
function opgLessonNames(l){
 let v=opgLnames.get(l.id);if(v)return v;
 /* the first step's line, carried as far as later steps carry it (a lesson may also show the same trap the other way round) */
 const line=l.steps.reduce((a,s)=>s.line&&(!a||s.line.startsWith(a+' '))?s.line:a,'');v=[];
 let P=parseFEN(START).s,node=OPEN_DATA.t;
 for(const t of line.split(' ').filter(Boolean)){
  const r=xpWith('flat',()=>moveFromToken(P,legal(P),t));if(!r.m)break;
  const u=repUci(P,r.m);node=node.slice(2).find(n=>n[0]===u);if(!node)break;
  P=xpWith('flat',()=>apply(P,r.m));if(node[1]>=0)v.push(xpName(node[1]).name);
 }
 opgLnames.set(l.id,v);return v;
}
/* indexes into LEARN.lessons: a family's page takes the lessons that end in that family, a variation's those that pass through it */
function opgLessons(name){
 if(typeof LEARN==='undefined')return[];
 const fam=opgFamily(name),out=[];
 LEARN.lessons.forEach((l,i)=>{
  if(l.group!=='traps')return;const v=opgLessonNames(l);if(!v.length)return;
  if(name===fam?v[v.length-1].split(':')[0]===fam:v.some(n=>n===name||n.startsWith(name+', ')))out.push(i);
 });
 return out;
}
/* a short line carried on along the book, taking the most studied move each time */
function opgExtend(line){
 const B=xpBook(),r=repReplay('flat',line),out=line.slice();if(!r)return out;
 let P=r.P[r.P.length-1];
 while(out.length<OPG_PLY){
  const g=B.get(xpKey(P));if(!g||!g.k.length)break;
  const best=g.k.reduce((a,x)=>B.get(x[1]).n>B.get(a[1]).n?x:a),m=repFind('flat',P,best[0]);if(!m)break;
  out.push(best[0]);P=xpWith('flat',()=>apply(P,m));
 }
 return out;
}
/* the lines to drill for side: the opening's own and its most studied variations, each ending on your move, none
   repeated inside another */
function opgLines(name,side){
 const e=opgEntry(name);if(!e)return[];
 let ls=[e.line,...opgSubs(name).slice(0,OPG_DRILL).map(s=>s.line)].map(l=>repTrim(side,opgExtend(l))).filter(l=>l.length);
 ls=ls.filter((l,i)=>!ls.some((o,j)=>j!==i&&repStarts(o,l)&&(o.length>l.length||j<i)));
 return ls.map(l=>({moves:l,name:repName('flat',repReplay('flat',l))}));
}

/* ───────── setups and positions from real games (each file loaded on first use) ───────── */
const opgLoading={};
function opgLoad(file,get){
 const v=get();if(v)return Promise.resolve(v);
 if(!opgLoading[file])opgLoading[file]=new Promise((res,rej)=>{const e=document.createElement('script');e.src='js/'+file;
  e.onload=()=>{const d=get();if(!d){delete opgLoading[file];rej(new Error('no data'));return}res(d)};
  e.onerror=()=>{delete opgLoading[file];rej(new Error('load failed'))};document.head.appendChild(e)});
 return opgLoading[file];
}
const opgGames=()=>opgLoad('openings-games.js',()=>typeof OPEN_GAMES!=='undefined'?OPEN_GAMES:null);
const opgSetups=()=>opgLoad('openings-setups.js',()=>typeof OPEN_SETUPS!=='undefined'?OPEN_SETUPS:null);
const opgLineData=()=>opgLoad('openings-lines.js',()=>typeof OPEN_LINES!=='undefined'?OPEN_LINES:null);
/* the real game a page's arrows play through: its moves, replayed, start with the page's own. A game marked ~ reached the
   position after them by another move order: the page's moves are played first, then the game's from there on. */
function opgGameLine(D,name){
 const tag=D&&D.p[name];if(!tag)return null;
 const other=tag[0]==='~',id=other?tag.slice(1):tag,g=D.g[id];if(!g)return null;
 let moves=g[1].split(' ');const own=opgEntry(name).line;
 if(other)moves=own.concat(moves.slice(own.length));else if(!own.every((u,i)=>moves[i]===u))return null;
 const r=repReplay('flat',moves);return r?{...r,id,other,result:g[0]}:null;
}
/* lengthens the move bar with the game, and finds where it stands on the typical setup */
function opgFollow(g){
 if(!g)return;
 Object.assign(OPG,{P:g.P,M:g.M,S:g.S,game:{id:g.id,other:g.other,result:g.result}});
 const x=OPG.setup;
 if(x&&g.P.length>OPG_AT&&opgPlacement(g.P[OPG_AT])===opgPlacement(parseFEN(x.fen).s))OPG.at=OPG_AT;
}
const opgPlacement=s=>s.b.map(p=>p||'.').join('');
/* the positions for a page: its own, else its family's */
const opgGamesOf=(D,name)=>{const fam=opgFamily(name);return D[name]?{list:D[name],of:name}:D[fam]?{list:D[fam],of:fam}:null};

/* ───────── the setup in words ───────── */
const OPG_PIECE={N:[tr('Knight'),tr('Knights')],B:[tr('Bishop'),tr('Bishops')],R:[tr('Rook'),tr('Rooks')],Q:[tr('Queen'),tr('Queen')]};
function opgSideLines(x,black){
 const out=[],[sh,lo]=x.c,dots=black?'…':'';
 const castle=sh+lo<25?tr('Often not castled by move 12 ({p}%).',{p:100-sh-lo}):lo>=sh?tr('Castles long {lo}%, short {sh}%.',{lo,sh}):tr('Castles short {sh}%',{sh})+(lo>=8?tr(', long {lo}%',{lo}):'')+'.';
 out.push([tr('King'),castle]);
 for(const t of['N','B','R','Q']){
  const a=x.p.filter(p=>p[0]===t);if(!a.length)continue;
  out.push([tr(OPG_PIECE[t][a.length>1?1:0]),a.map(p=>p[1]+' ('+p[2]+'%)').join(', ')]);
 }
 if(x.br.length)out.push([tr('Pawn breaks'),x.br.map(b=>dots+b[0]+' ('+tr('{p}%, about move {n}',{p:b[1],n:b[2]})+')').join(', ')]);
 if(x.rt.length)out.push([tr('Knight routes'),x.rt.map(r=>r[0].split('-').join(' → ')+' ('+r[1]+'%)').join(', ')]);
 return out;
}
/* a page's own setup, else its family's */
const opgSetupOf=(D,name)=>{const fam=opgFamily(name);return D[name]?{...D[name],of:name}:D[fam]?{...D[fam],of:fam}:null};
function opgSetupPanel(host){
 const x=OPG.setup;
 if(x.of!==OPG.name)opgEl(host,'div','opgOf',tr('Too few games for this line alone, so this is the {name} as a whole.',{name:I18N.opening(x.of)}));
 const sh=opgEl(host,'p','opgPlan');opgEl(sh,'b','',tr('Pawn structure: '));
 sh.appendChild(document.createTextNode(x.shapes.map(s=>tr(s[0])+' ('+s[1]+'%)').join(', ')+'.'));
 for(const [who,d,black] of[['White',x.w,false],['Black',x.b,true]]){
  opgEl(host,'div','opgWho',tr(who));const ul=opgEl(host,'ul','opgSet');
  for(const [k,v] of opgSideLines(d,black)){const li=opgEl(ul,'li');opgEl(li,'b','',k+tr(': '));li.appendChild(document.createTextNode(v))}
 }
 opgEl(host,'div','opgSrc',tr('Counted in {n} Lichess games between players rated 2000 and above. Percentages: games with that piece there after move 12, or with that break in the first 30 moves.',{n:x.n.toLocaleString(I18N.locale)}));
}
/* which position the board shows: a tab goes to its place on the move bar. A setup the game does not pass through is shown
   on its own, off the bar. */
function opgSee(view){
 VANIM=null;OPG.view=view==='setup'&&OPG.setup?'setup':'moves';
 if(OPG.view==='moves')OPG.k=OPG.own;else if(OPG.at>=0)OPG.k=OPG.at;
 opgShown();
}
/* the tabs, the words under them and the board, after the view or the move has changed */
function opgShown(){
 segSet('opSee',OPG.view);
 const c=$op('opCap');if(c)c.textContent=opgCaption();
 draw();renderList();
}
function opgCaption(){
 const x=OPG.setup,marked=()=>x.key.length?' '+tr('Marked: where the main pawn breaks and knights head ({squares}).',{squares:x.key.join(', ')}):'';
 if(OPG.view==='setup')return tr('A typical position after move 12, from a real game.')+marked()+(OPG.at>=0?' '+tr('The arrows go back to how it was reached, or on to how the game went.'):'');
 if(!OPG.game)return OPG.loading?tr('Loading…'):OPG.failed?tr('The game could not be loaded.'):tr('The opening’s own moves. No game on record here goes further.');
 let t=OPG.game.other?tr('The opening’s moves end at the bar. After it, one real game goes on from that position (lichess.org/{id}, which reached it by another move order).',{id:OPG.game.id})
  :tr('The opening’s moves end at the bar. After it, one real game goes on (lichess.org/{id}); other games go other ways.',{id:OPG.game.id});
 if(x&&OPG.at<0)t+=' '+tr('It does not pass through the typical setup.');
 return t;
}
/* the squares to mark on the typical position */
function opgMarks(){
 if(OPG.view!=='setup'||!OPG.setup||!TH)return;
 for(const q of OPG.setup.key){
  const d=dc('abcdefgh'.indexOf(q[0]),8-+q[1]);ctx.save();ctx.strokeStyle='rgba('+TH.pal.hrgb+',.95)';ctx.lineWidth=4;ctx.strokeRect(P+d[0]*C+3,P+d[1]*C+3,C-6,C-6);ctx.restore();
 }
}

/* ───────── drawing the panel ───────── */
function opgEl(host,tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;host.appendChild(e);return e}
function opgRow(host,title,sub,right,fn){
 const b=opgEl(host,'button','lnr');b.innerHTML='<span class="lnrt"><b></b><small></small></span><span class="lnrs"></span>';
 b.querySelector('b').textContent=title;b.querySelector('small').textContent=sub;b.querySelector('.lnrs').textContent=right;b.onclick=fn;return b;
}
function opgList(){
 const host=$op('opRows');host.innerHTML='';
 const q=OPG.q.trim().toLowerCase();
 const fams=[...new Set(opgIndex().map(e=>e.fam))].sort((a,b)=>a.localeCompare(b));
 const row=(list,name)=>{const e=opgEntry(name);if(e)opgRow(list,I18N.opening(name),I18N.san(opgMoves(e.line)),e.eco,()=>opgShow(name))};
 if(q){
  const names=[...new Set(opgIndex().flatMap(e=>[e.fam,e.name.split(', ')[0]]))];
  const eco=/^[a-e]\d{1,2}$/.test(q)?opgIndex().filter(e=>e.eco.toLowerCase().startsWith(q)).map(e=>e.name.split(', ')[0]):[];
  const hit=[...new Set([...names.filter(n=>n.toLowerCase().includes(q)||I18N.opening(n).toLowerCase().includes(q)),...eco])].sort((a,b)=>a.length-b.length||a.localeCompare(b));
  const list=opgEl(host,'div','list');hit.slice(0,40).forEach(n=>row(list,n));
  if(!hit.length)opgEl(host,'div','cap',tr('No opening has that name.'));
  else if(hit.length>40)opgEl(host,'div','cap',tr('{n} more: type more of the name.',{n:hit.length-40}));
  return;
 }
 /* the openings with plans, by White's first move */
 const main=Object.keys(OPEN_PLANS).filter(n=>fams.includes(n));
 const first=n=>opgEntry(n).line[0];
 for(const [key,title,test] of[['e4',tr('After 1.e4'),u=>u==='e2e4'],['d4',tr('After 1.d4'),u=>u==='d2d4'],['other',tr('Other first moves'),u=>u!=='e2e4'&&u!=='d2d4']]){
  const g=main.filter(n=>test(first(n)));if(!g.length)continue;
  /* one fold per first move; 1.e4 starts open, and each stays as it was left */
  const d=opgEl(host,'details','dd grp');d.open=OPG.fold[key]!==undefined?OPG.fold[key]:key==='e4';
  opgEl(d,'summary','',title+' ').appendChild(document.createElement('small')).textContent=g.length;
  const list=opgEl(opgEl(d,'div','sb'),'div','list');g.forEach(n=>row(list,n));
  d.addEventListener('toggle',()=>{OPG.fold[key]=d.open});
 }
 const b=opgEl(host,'button','opgAll',OPG.all?tr('Hide the full list'):tr('All {n} openings',{n:fams.length}));
 b.onclick=()=>{OPG.all=!OPG.all;opgList()};
 if(OPG.all){const list=opgEl(host,'div','list');fams.forEach(n=>row(list,n))}
}
function opgPage(){
 const name=OPG.name,e=opgEntry(name),host=$op('opPage');host.innerHTML='';
 const head=opgEl(host,'div','opgH');opgEl(head,'span','xpe',e.eco);opgEl(head,'b','',I18N.opening(name));
 const note=openNote(name);if(note)opgEl(host,'p','opgNote',tr(note));

 const see=opgEl(host,'div','sg');see.id='opSee';see.setAttribute('role','group');see.setAttribute('aria-label',tr('What the board shows'));see.hidden=!OPG.setup;
 for(const [v,t] of[['setup',tr('Typical setup')],['moves',tr('Opening moves')]]){const b=opgEl(see,'button','',tr(t));b.dataset.v=v;b.onclick=()=>opgSee(v)}
 const cap=opgEl(host,'div','opgOf');cap.id='opCap';

 opgEl(host,'div','lb',tr('The setup'));
 const set=opgEl(host,'div','opgBox');
 if(OPG.setup)opgSetupPanel(set);else opgEl(set,'div','cap',tr('Loading…')).id='opWait';

 const plans=opgPlans(name);
 if(plans){
  opgEl(host,'div','lb',tr('Plans'));
  if(plans.of!==name)opgEl(host,'div','opgOf',tr('The usual plans in the {name}:',{name:I18N.opening(plans.of)}));
  for(const [who,t] of[[tr('White'),plans.w],[tr('Black'),plans.b]]){const p=opgEl(host,'p','opgPlan');opgEl(p,'b','',who+tr(': '));p.appendChild(document.createTextNode(tr(t)))}
 }

 opgEl(host,'div','lb',tr('Traps'));
 const traps=opgEl(host,'div','list');traps.id='opTraps';
 for(const i of opgLessons(name)){const l=LEARN.lessons[i],p=typeof LP!=='undefined'&&LP.l[l.id]||{};
  opgRow(traps,tr(l.title),tr('Lesson · {n} steps',{n:l.steps.length}),p.done?tr('Done ✓'):'',()=>opgLesson(i))}
 const none=opgEl(host,'div','cap');none.id='opNone';none.textContent=tr('Loading positions…');
 opgGames().then(D=>{
  if(!OPG.on||OPG.name!==name||!traps.isConnected)return;
  const g=opgGamesOf(D,name);
  if(g)opgRow(traps,tr('Positions from real games'),(g.of===name?tr('Early tactics from this opening: find the move'):tr('Early tactics from the {name}: find the move',{name:I18N.opening(g.of)})),String(g.list.length),()=>opgSolve(g));
  none.textContent=traps.childElementCount?'':tr('No traps collected for this opening yet.');none.hidden=!!traps.childElementCount;
 },()=>{if(OPG.on&&OPG.name===name)none.textContent=tr('The positions could not be loaded.')});

 const subs=opgSubs(name);
 if(subs.length){
  opgEl(host,'div','lb',tr('Variations'));const list=opgEl(host,'div','list');
  subs.slice(0,OPG.more?subs.length:OPG_VARS).forEach(s=>opgRow(list,I18N.opening(s.name).split(/ : |, /).pop(),I18N.san(opgMoves(s.line)),s.eco,()=>opgShow(s.name)));
  if(subs.length>OPG_VARS){const b=opgEl(host,'button','opgAll',OPG.more?tr('Show fewer'):tr('All {n} variations',{n:subs.length}));b.onclick=()=>{OPG.more=!OPG.more;opgPage();opgShown()}}
 }

 /* lines are there for those who want them, folded away */
 if(opgLines(name,'w').length||opgLines(name,'b').length){
  const d=opgEl(host,'details','dd more');d.open=OPG.lines;d.ontoggle=()=>{OPG.lines=d.open};
  opgEl(d,'summary','',tr('Practise the main lines'));const sb=opgEl(d,'div','sb');
  const two=(cls,a,fa,b,fb)=>{const r=opgEl(sb,'div','rpsv '+cls);opgEl(r,'button','',a).onclick=fa;opgEl(r,'button','',b).onclick=fb};
  two('opgDr',tr('Drill as White'),()=>opgDrill('w'),tr('Drill as Black'),()=>opgDrill('b'));
  two('opgSv',tr('Save for White'),()=>opgSave('w'),tr('Save for Black'),()=>opgSave('b'));
  const m=opgEl(sb,'div','cap',tr('The other side’s moves are played for you. Saving puts the lines in My repertoire.'));m.id='opMsg';m.setAttribute('role','status');
 }
 opgEl(host,'button','opgAll',tr('Open in the explorer')).onclick=opgExplore;
}
/* list or page */
function opgView(){
 const page=!!OPG.name;
 document.body.classList.toggle('opl',!page);
 $op('opList').hidden=page;$op('opPage').hidden=!page;$op('opF').hidden=!page;$op('opB').hidden=!page;
 $op('opB').textContent=page&&OPG.name!==opgFamily(OPG.name)?tr('Back'):tr('All openings');
}
function opgShow(name){
 const e=opgEntry(name);if(!e)return;
 const r=repReplay('flat',e.line);if(!r)return;
 if(!OPG.name)OPG.listY=window.scrollY||0;
 Object.assign(OPG,{name,more:false,view:'moves',setup:null,own:r.M.length,at:-1,game:null,loading:true,P:r.P,M:r.M,S:r.S,k:r.M.length});VANIM=null;
 const shown=OPG.M;
 opgView();opgPage();opgSee('moves');
 try{window.scrollTo(0,0)}catch(e){}
 /* the setup and the game arrive together; either may fail without the other */
 const got=(D,L)=>{
  if(!OPG.on||OPG.name!==name||OPG.M!==shown)return;
  OPG.loading=false;OPG.failed=!L;OPG.setup=D&&opgSetupOf(D,name);
  /* whoever has already stepped back keeps their place */
  const moved=OPG.k!==OPG.own;
  opgFollow(opgGameLine(L,name));
  if(OPG.setup){opgPage();if(!moved){opgSee('setup');return}}
  else{const w=$op('opWait');if(w)w.textContent=D?tr('Too few games from strong players to show a typical setup.'):tr('The setup could not be loaded.')}
  opgShown();
 };
 Promise.all([opgSetups().catch(()=>null),opgLineData().catch(()=>null)]).then(([D,L])=>got(D,L));
}
function opgHome(){
 Object.assign(OPG,{name:null,view:'moves',setup:null,own:0,at:-1,game:null,P:[parseFEN(START).s],M:[],S:[],k:0});VANIM=null;
 opgView();opgList();draw();renderList();
 try{window.scrollTo(0,OPG.listY)}catch(e){}
}
/* one step back: a sub-variation to the opening above it, an opening to the list, the list closes */
function opgBack(){
 if(!OPG.name)return closeOpeningPages();
 const fam=opgFamily(OPG.name);if(OPG.name===fam)return opgHome();
 const up=OPG.name.includes(', ',fam.length)?OPG.name.slice(0,OPG.name.lastIndexOf(', ')):fam;opgShow(up);
}

/* ───────── from a page to its lesson, positions, drill or the explorer; each one comes back here ───────── */
function opgLesson(i){const name=OPG.name;closeOpeningPages();lnOpen('lesson',i);if(LN.on){LN.back=()=>openOpeningPages(name);lnRender()}}
function opgSolve(g){const name=OPG.name;closeOpeningPages();pzOpenList(g.list,g.of,()=>openOpeningPages(name))}
function opgDrill(side){
 const name=OPG.name,ls=opgLines(name,side);
 if(!ls.length){const m=$op('opMsg');m.textContent=(side==='w'?tr('There is no line with a move for White.'):tr('There is no line with a move for Black.'));return}
 closeOpeningPages();repPractice(side,ls,()=>openOpeningPages(name));
}
function opgSave(side){
 const n={added:0,extended:0,dup:0,short:0,bad:0,full:0,err:''};
 for(const l of opgLines(OPG.name,side).sort((a,b)=>b.moves.length-a.moves.length))n[repAdd(side,'flat',l.moves)]++;
 $op('opMsg').textContent=repReport(n);
}
function opgExplore(){
 const P=OPG.P.slice(),M=OPG.M.slice(),S=OPG.S.slice();
 const k=OPG.view==='setup'&&OPG.at<0?OPG.own:OPG.k;
 closeOpeningPages();openExplorer();if(!XP.on)return;
 xpReset('flat');Object.assign(XP,{P,M,S,k});xpAfter();
}

/* ───────── the board ───────── */
/* the typical setup when the game does not pass through it */
const opgApart=()=>OPG.view==='setup'&&!!OPG.setup&&OPG.at<0;
const opgPos=()=>opgApart()?parseFEN(OPG.setup.fen).s:OPG.P[OPG.k];
function opgBoard(){
 if(opgApart())return{s:opgPos(),last:null,sel:null,moves:[],mate:false,anim:null,mode:'flat'};
 const k=OPG.k,m=k>0?OPG.M[k-1]:null;
 return{s:opgPos(),last:m?[m.fx,m.fy,m.tx,m.ty]:null,sel:null,moves:[],mate:false,anim:VANIM&&VANIM.op===k?VANIM:null,mode:'flat'};
}
function opgGo(k){
 k=Math.max(0,Math.min(OPG.M.length,k));
 const apart=opgApart(),view=k===OPG.at?'setup':'moves';
 if(k===OPG.k&&view===OPG.view)return;
 VANIM=null;
 if(!apart&&Math.abs(k-OPG.k)===1&&typeof mkAnim==='function'&&pieceAnim()){
  const back=k<OPG.k,j=back?k:OPG.k,m=OPG.M[j],P=OPG.P[j],p=P.b[m.fy*8+m.fx],cp=m.k==='e'?[m.tx,m.fy]:[m.tx,m.ty];
  if(p){VANIM=mkAnim(m,p,back?null:P.b[cp[1]*8+cp[0]],cp,{back});VANIM.op=k;kick()}
 }
 OPG.k=k;OPG.view=view;opgShown();
}
/* the opening's own moves, a bar, then the game's; the move that reaches the typical setup is underlined */
function opgMoveList(){
 let h='';
 for(let j=0;j<OPG.S.length;j++){
  if(j===OPG.own&&OPG.own)h+='<i class="opgEnd" role="separator" aria-label="'+tr('The opening’s moves end here')+'"></i>';
  if(j%2===0)h+='<b>'+((j>>1)+1)+'.</b>';
  h+='<span class="pl'+(j>=OPG.own?' opgOn':'')+(j+1===OPG.at?' opgAt':'')+(j+1===OPG.k&&!opgApart()?' cur':'')+'" data-x="'+(j+1)+'">'+I18N.san(OPG.S[j])+'</span>';
 }
 if(OPG.game)h+='<b class="rz">'+(OPG.game.result==='1/2-1/2'?'\u00BD-\u00BD':OPG.game.result)+'</b>';
 return h||'<span class="mt">'+tr('The opening’s moves appear here.')+'</span>';
}
function opgStrip(){return{b:opgPos().b,caps:[]}}

/* ───────── open and close ───────── */
const opgFlat=()=>typeof sM==='undefined'||!MODES[sM]||sM==='flat';
function opgAllowed(){return !OPG.on&&!BX&&!(typeof RV!=='undefined'&&RV.on)&&!busy&&!(aiT()&&!over)&&!(net&&!over)}
function opgSync(){const b=$op('opOpen');if(!b)return;b.hidden=!opgFlat();b.disabled=!opgAllowed()}
function openOpeningPages(name){
 if(!opgAllowed())return;
 closeMenu();if(pend)cancelPromo();if(typeof lnClose==='function')lnClose();
 const st=$op('st');OPG.saved={txt:st.textContent,cls:st.className};
 OPG.on=true;sel=null;HINT=null;dragEnd();VANIM=null;
 Object.assign(OPG,{name:null,view:'moves',setup:null,own:0,at:-1,game:null,P:[parseFEN(START).s],M:[],S:[],k:0});
 BX={board:opgBoard,sel:null,moves:()=>[],pos:opgPos,play:()=>{},list:opgMoveList,strip:opgStrip,
  nav:()=>[OPG.k<=0,OPG.k<=0,OPG.k>=OPG.M.length,OPG.k>=OPG.M.length],
  go:d=>opgGo(d==='f'?0:d==='p'?OPG.k-1:d==='n'?OPG.k+1:OPG.M.length),click:c=>{if(c.dataset.x!=null)opgGo(+c.dataset.x)},
  close:closeOpeningPages,back:opgBack,draw:opgMarks};
 document.body.classList.add('exm','opm');$op('op').hidden=false;
 if(typeof xpSync==='function')xpSync();if(typeof rvSync==='function')rvSync();
 if(name)opgShow(name);else{opgView();opgList();draw();renderList()}
}
function closeOpeningPages(){
 if(!OPG.on)return;
 OPG.on=false;VANIM=null;BX=null;
 document.body.classList.remove('exm','opm','opl');$op('op').hidden=true;
 const st=$op('st');st.textContent=OPG.saved.txt;st.className=OPG.saved.cls;
 tk=Date.now();if(typeof xpSync==='function')xpSync();if(typeof rvSync==='function')rvSync();
 viewTo(sans.length);
}

/* ───────── wiring ───────── */
/* the button the explorer puts on a named position's card */
const opgButton=()=>'<button class="opgGo" type="button">'+tr('Opening page ›')+'</button>';
{const x=$op('xpOpen');if(x){const b=document.createElement('button');b.id='opOpen';b.textContent=tr('Opening pages');x.parentNode.insertBefore(b,x);b.onclick=()=>openOpeningPages()}}
$op('opX').onclick=closeOpeningPages;
$op('opB').onclick=opgBack;
$op('opF').onclick=()=>flipView();
$op('opQ').oninput=e=>{OPG.q=e.target.value;opgList()};
$op('xpN').addEventListener('click',e=>{
 if(!e.target.closest('.opgGo'))return;
 const I=xpInfo();if(I.named==null)return;const name=xpName(I.named).name;closeExplorer();openOpeningPages(name);
});
if(typeof xpSync==='function'){const xs=xpSync;xpSync=function(){xs.apply(this,arguments);opgSync()}}
if(typeof lnList==='function'){const ll=lnList;lnList=function(){ll.apply(this,arguments);opgSync();if(typeof cdSync==='function')cdSync()}}
opgSync();
