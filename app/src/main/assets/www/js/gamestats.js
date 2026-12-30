/* The stats of your games: results, openings, how games end, accuracy by phase, what goes wrong, and the strengths and
   weaknesses that follow from them. Pure: it takes game records (gamedb.js, summaries from analyser.js) and returns
   figures; mygames.js shows them. */
const GameStats=(()=>{
 const tally=()=>({n:0,w:0,d:0,l:0,acc:0,na:0});
 const resultOf=g=>g.res==='1/2-1/2'?'d':(g.res==='1-0')===(g.you==='w')?'w':'l';
 const count=(t,g)=>{t.n++;t[resultOf(g)]++;const i=g.you==='w'?0:1;if(g.st&&g.st.acc[i]!=null){t.acc+=g.st.acc[i];t.na++}};
 const close=t=>{t.score=t.n?100*(t.w+t.d/2)/t.n:null;t.acc=t.na?t.acc/t.na:null;return t};
 const yearOf=g=>g.date?new Date(g.date).getFullYear():0;
 const family=op=>String(op||'').split(':')[0];
 /* f: {color: ''|'w'|'b', speed, src, days (the last so many, or 'y2025' for that year), res: ''|'w'|'d'|'l', opening} */
 function filter(list,f,now){
  f=f||{};const year=/^y(\d{4})$/.exec(f.days),since=!year&&+f.days?(now||Date.now())-f.days*864e5:0;
  return list.filter(g=>(!f.color||g.you===f.color)&&(!f.speed||(g.speed||'other')===f.speed)&&(!f.src||g.src===f.src)&&(!since||g.date>=since)&&(!year||yearOf(g)===+year[1])&&(!f.res||!!g.you&&g.res!=='*'&&resultOf(g)===f.res)&&(!f.opening||family(g.op)===f.opening));
 }
 const counted=g=>g.you&&g.res!=='*'&&g.n>1;
 /* they: the stats are another player's, so the sentences say "they" and not "you" */
 function compute(list,they){
  const games=list.filter(counted).sort((a,b)=>a.date-b.date);
  const out={total:tally(),byColor:{w:tally(),b:tally()},bySpeed:{},openings:{w:{},b:{}},ends:{w:{},l:{},d:{}},
   phases:[0,1,2].map(()=>({n:0,acc:0,games:0,inacc:0,mist:0,blun:0})),kinds:{},analysed:0,vs:versus(),more:detail(),
   convert:{n:0,won:0},save:{n:0,saved:0},lowClock:0,ratings:{},trend:null};
  const accs=[];
  for(const g of games){
   const i=g.you==='w'?0:1,r=resultOf(g),sp=g.speed||'other';
   count(out.total,g);count(out.byColor[g.you],g);count(out.bySpeed[sp]||(out.bySpeed[sp]=tally()),g);
   places(out.more,g,i);
   const fam=family(g.op);if(fam)count(out.openings[g.you][fam]||(out.openings[g.you][fam]=tally()),g);
   const how=g.end||'other';out.ends[r][how]=(out.ends[r][how]||0)+1;
   const rating=i?g.be:g.we;
   if(rating&&(g.src==='chesscom'||g.src==='lichess'))(out.ratings[g.src+' '+sp]||(out.ratings[g.src+' '+sp]=[])).push([g.date,rating]);
   const s=g.st;if(!s)continue;
   out.analysed++;if(s.acc[i]!=null)accs.push(s.acc[i]);
   s.ph[i].forEach(([n,acc,inacc,mist,blun],k)=>{const P=out.phases[k];if(!n)return;P.n+=n;P.acc+=acc*n;P.games++;P.inacc+=inacc;P.mist+=mist;P.blun+=blun});
   compare(out.vs,g,i);deeper(out.more,g,i);
   const seen=new Set();
   for(const[j,k,c]of s.ev[i]){
    const K=out.kinds[k]||(out.kinds[k]={n:0,games:0,ex:[]});K.n++;if(!seen.has(k)){K.games++;seen.add(k)}
    if(c>=4){K.ex.push({id:g.id,j,date:g.date});if(K.ex.length>8)K.ex.shift()}
   }
   out.lowClock+=s.low[i];
   const best=i?100-s.lo:s.hi,worst=i?100-s.hi:s.lo;
   if(best>=85){out.convert.n++;if(r==='w')out.convert.won++}
   if(worst<=15){out.save.n++;if(r!=='l')out.save.saved++}
  }
  close(out.total);close(out.byColor.w);close(out.byColor.b);
  for(const k in out.bySpeed)close(out.bySpeed[k]);
  for(const c of['w','b'])out.openings[c]=Object.entries(out.openings[c]).map(([name,t])=>({name,...close(t)})).sort((a,b)=>b.n-a.n||a.name.localeCompare(b.name));
  for(const P of out.phases)P.acc=P.n?P.acc/P.n:null;
  if(accs.length>=20){const h=Math.min(30,accs.length>>1),avg=a=>a.reduce((x,y)=>x+y,0)/a.length;out.trend={now:avg(accs.slice(-h)),before:avg(accs.slice(-2*h,-h)),n:h}}
  out.insights=insights(out,they);
  return out;
 }
 /* ───── beside the opponents ─────
    Nearly everybody leaves pieces and walks into forks, so a weakness is only one when it sets the player apart from the
    people they played: the same games, the other side. */
 /* what is counted in a game: [key, the kinds of phases.js that count] */
 const BESIDE=[['hung',['hung']],['tactic',['tactic']],['miss',['misspiece','misstactic']],['missmate',['missmate']],['mated',['mated']]];
 /* per game, [the player's figure, the opponent's]; reply: [chances, chances handed back] for each of the two */
 const versus=()=>({kinds:Object.fromEntries(BESIDE.map(([k])=>[k,[]])),phases:[[],[],[]],reply:[[0,0],[0,0]]});
 function compare(V,g,i){
  const s=g.st,two=[s.ev[i],s.ev[1-i]];
  for(const[k,keys]of BESIDE)V.kinds[k].push(two.map(ev=>ev.filter(e=>keys.includes(e[1])).length));
  for(let p=0;p<3;p++){const a=s.ph[i][p],b=s.ph[1-i][p];if(a&&b&&a[0]>=4&&b[0]>=4&&a[1]!=null&&b[1]!=null)V.phases[p].push([a[1],b[1]])}
  /* a mistake or blunder answered at once by one of the other side */
  const bad=two.map(ev=>new Set(ev.filter(e=>e[2]>=4).map(e=>e[0])));
  for(const me of[0,1])for(const j of bad[1-me])if(j+1<g.n){V.reply[me][0]++;if(bad[me].has(j+1))V.reply[me][1]++}
 }
 /* pairs of figures from the same games -> their means, and how many standard errors apart they are */
 function paired(L){
  const n=L.length;if(!n)return{n:0,a:0,b:0,t:0};
  let a=0,b=0;for(const[x,y]of L){a+=x;b+=y}a/=n;b/=n;
  let v=0;for(const[x,y]of L)v+=(x-y-(a-b))**2;
  const se=Math.sqrt(v/Math.max(1,n-1)/n);
  return{n,a,b,t:a===b?0:se?(a-b)/se:a>b?99:-99};
 }
 /* two shares, x of n and y of m, the same way */
 function shares(x,n,y,m){
  if(!n||!m)return{a:0,b:0,t:0};
  const a=x/n,b=y/m,p=(x+y)/(n+m),se=Math.sqrt(p*(1-p)*(1/n+1/m));
  return{a,b,t:se?(a-b)/se:0};
 }
 /* a difference is said from this many standard errors (nine times in ten it is then more than chance), and compared only
    over enough games */
 const CLEAR=1.65,ENOUGH=8;

 /* ───── the figures behind the sentences, for the player ([0]) and the opponents ([1]) ─────
    cpl: [centipawns lost, moves]; motifs: {'allow:fork': n}; pieces: {n: [moves, sum of accuracy, mistakes]};
    time: per phase [seconds, moves]; castle and strength: results {name: tally} */
 const detail=()=>({cpl:[[0,0],[0,0]],motifs:[{},{}],pieces:[{},{}],time:[0,1,2].map(()=>[[0,0],[0,0]]),timed:0,castle:{},strength:{}});
 const CASTLE={g:'short',c:'long'};
 /* which side a player castled: the first move from the king's square says it (nothing else can leave it before the king) */
 function castled(g,i){
  if(g.fen0||!g.uci)return'';
  const home=i?'e8':'e1',m=g.uci.split(' ').find((u,k)=>k%2===i&&u.slice(0,2)===home);
  return m&&m[1]===m[3]&&CASTLE[m[2]]||'none';
 }
 /* the opponent's rating beside the player's */
 function strength(g,i){
  const me=i?g.be:g.we,them=i?g.we:g.be;if(!me||!them)return'';
  const d=them-me;return d<=-200?'much weaker':d<=-75?'weaker':d<75?'level':d<200?'stronger':'much stronger';
 }
 function places(M,g,i){
  const c=castled(g,i),r=strength(g,i);
  if(c)count(M.castle[c]||(M.castle[c]=tally()),g);
  if(r)count(M.strength[r]||(M.strength[r]=tally()),g);
 }
 function deeper(M,g,i){
  const s=g.st;
  for(const me of[0,1]){
   const sd=me?1-i:i;
   if(s.cpl){M.cpl[me][0]+=s.cpl[sd][0];M.cpl[me][1]+=s.cpl[sd][1]}
   if(s.mot)for(const k in s.mot[sd])M.motifs[me][k]=(M.motifs[me][k]||0)+s.mot[sd][k];
   if(s.pc)for(const p in s.pc[sd]){const x=M.pieces[me][p]||(M.pieces[me][p]=[0,0,0]);for(let k=0;k<3;k++)x[k]+=s.pc[sd][p][k]}
  }
  /* seconds a move by phase, from the clock times kept with imported games */
  const tc=/^(\d+)(?:\+(\d+))?$/.exec(g.tc||'');if(!tc||!g.clk)return;
  const first=g.fen0&&g.fen0.split(' ')[1]==='b'?1:0;M.timed++;
  for(const me of[0,1]){
   const sd=me?1-i:i,counts=s.ph[sd].map(p=>p[0]);
   let ph=0,done=0;
   for(let j=sd^first;j<g.clk.length;j+=2){
    while(ph<2&&done>=counts[ph]){ph++;done=0}
    const before=j>1?g.clk[j-2]:+tc[1],used=before-g.clk[j]+(+tc[2]||0);done++;
    if(used>=0&&isFinite(used)){M.time[ph][me][0]+=used;M.time[ph][me][1]++}
   }
  }
 }

 /* the sentences are written here in both languages (i18n.js is not loaded in the plain node tests) */
 const fr=()=>typeof I18N!=='undefined'&&I18N.fr;
 const pct=v=>Math.round(v)+(fr()?'\u00a0%':'%'),dec=v=>String(Math.round(v*10)/10).replace('.',fr()?',':'.');
 const PH=()=>fr()?['l’ouverture','le milieu de partie','la finale']:['opening','middlegame','endgame'];
 const COL=()=>fr()?{w:'les Blancs',b:'les Noirs'}:{w:'White',b:'Black'};
 const named=n=>fr()&&I18N.opening?I18N.opening(n):n;
 /* sentences: {good: [...], bad: [...]}, the most telling first. Nothing is said from a handful of games. */
 function insights(o,they){
  const good=[],bad=[],add=(L,weight,text)=>L.push({weight,text}),s=(you,them)=>they?them:you,F=fr(),ph=PH(),col_=COL();
  /* one sentence, English or French */
  const say=(en,french)=>F?french().replace(/ ([:;?!])/g,'\u00a0$1'):en();
  const T=o.total,A=o.analysed,V=o.vs,study=new Set();
  if(V&&A>=ENOUGH){
   /* accuracy, phase by phase, against the opponents' in the same phase of the same games */
   for(let p=0;p<3;p++){
    const r=paired(V.phases[p]),d=r.a-r.b;if(r.n<ENOUGH||Math.abs(d)<3||Math.abs(r.t)<CLEAR)continue;
    add(d>0?good:bad,10*Math.abs(r.t),say(()=>s('Your','Their')+' '+ph[p]+' is '+(d>0?'better':'weaker')+' than '+s('your','their')+' opponents\': '+pct(r.a)+' accuracy against '+pct(r.b)+'.',
     ()=>s('Votre','Sa')+' précision dans '+ph[p]+' est '+(d>0?'meilleure':'plus faible')+' que celle de '+s('vos','ses')+' adversaires : '+pct(r.a)+' contre '+pct(r.b)+'.'));
    if(d<0&&p)study.add(p===1?'puzzles':'drill');
   }
   /* one kind of slip: how often, against the opponents, and in how many of the games */
   const slip=(k,least,en,french,advice,conseil)=>{
    const r=paired(V.kinds[k]),d=r.a-r.b;if(Math.abs(d)<least||Math.abs(r.t)<CLEAR)return;
    if(d>0)study.add(k==='mated'||k==='missmate'?'lesson:mate':'lesson:tactics').add('puzzles');
    /* G: the games it happened in, which is not the times a game: one game can hold several */
    const G=Math.round(10*V.kinds[k].filter(x=>x[0]>0).length/A),more=d>0,inEn=more&&G?' (in '+G+' games out of 10)':'',inFr=more&&G?' (dans '+G+' parties sur 10)':'';
    add(more?bad:good,10*Math.abs(r.t),say(
     ()=>s('You','They')+' '+en+' '+(more?'more':'less')+' often than '+s('your','their')+' opponents: '+dec(r.a)+' times a game against '+dec(r.b)+inEn+'.'+(more?s(advice,''):''),
     ()=>s(french[0],french[1])+' '+(more?'plus':'moins')+' souvent que '+s('vos','ses')+' adversaires : '+dec(r.a)+' fois par partie contre '+dec(r.b)+inFr+'.'+(more?s(conseil,''):'')));
   };
   slip('hung',.15,'leave pieces to be taken',['Vous laissez des pièces en prise','Ce joueur laisse des pièces en prise'],' Before moving, check what each of your pieces is attacked by.',' Avant de jouer, vérifiez ce qui attaque chacune de vos pièces.');
   slip('tactic',.15,'walk into forks, pins and other tactics',['Vous tombez dans des tactiques (fourchettes, clouages…)','Ce joueur tombe dans des tactiques (fourchettes, clouages…)'],'','');
   slip('miss',.15,'miss chances to win material',['Vous manquez des gains de matériel','Ce joueur manque des gains de matériel'],' Look for captures and checks on every move.',' À chaque coup, cherchez les prises et les échecs.');
   slip('missmate',.1,'miss forced mates',['Vous manquez des mats forcés','Ce joueur manque des mats forcés'],'','');
   slip('mated',.1,'allow forced mates',['Vous permettez des mats forcés','Ce joueur permet des mats forcés'],'','');
   const[[n1,x1],[n2,x2]]=V.reply,r=shares(x1,n1,x2,n2);
   if(n1>=10&&n2>=10&&Math.abs(r.a-r.b)>=.08&&Math.abs(r.t)>=CLEAR){const more=r.a>r.b;
    add(more?bad:good,10*Math.abs(r.t),say(
     ()=>'After an opponent\'s mistake, '+s('you','they')+' answer with a mistake of '+s('your','their')+' own '+(more?'more':'less')+' often than '+s('your','their')+' opponents do: '+pct(100*r.a)+' of the time against '+pct(100*r.b)+'.',
     ()=>'Après une erreur adverse, '+s('vous répondez','ce joueur répond')+' par une erreur '+(more?'plus':'moins')+' souvent que '+s('vos','ses')+' adversaires : '+pct(100*r.a)+' des cas contre '+pct(100*r.b)+'.'));
   }
  }
  /* winning positions: the opponents' are the games the player was clearly lost in */
  const c=o.convert,sv=o.save;
  if(c.n>=5&&sv.n>=5){const r=shares(c.won,c.n,sv.n-sv.saved,sv.n);
   if(Math.abs(r.a-r.b)>=.1&&Math.abs(r.t)>=CLEAR){const better=r.a>r.b,mine=pct(100*r.a),his=pct(100*r.b);
    add(better?good:bad,10*Math.abs(r.t),say(
     ()=>s('You make','They make')+(better?' better':' worse')+' use of winning positions than '+s('your','their')+' opponents: '+s('you','they')+' win '+mine+' of the games where '+s('you','they')+' were clearly winning, the opponents '+his+' of theirs.',
     ()=>s('Vous concluez','Ce joueur conclut')+' '+(better?'mieux':'moins bien')+' les positions gagnantes que '+s('vos','ses')+' adversaires : '+mine+' des siennes, contre '+his+' pour les leurs.'));
   }
  }
  const W=o.byColor.w,B=o.byColor.b;
  if(W.n>=10&&B.n>=10&&Math.abs(W.score-B.score)>=10){const[hi,lo]=W.score>B.score?['w','b']:['b','w'];
   add(bad,Math.abs(W.score-B.score)/2,say(()=>s('You','They')+' score much less with '+col_[lo]+' ('+pct(o.byColor[lo].score)+') than with '+col_[hi]+' ('+pct(o.byColor[hi].score)+').',
    ()=>s('Vous marquez','Ce joueur marque')+' beaucoup moins avec '+col_[lo]+' ('+pct(o.byColor[lo].score)+') qu’avec '+col_[hi]+' ('+pct(o.byColor[hi].score)+').'))}
  for(const col of['w','b']){
   const L=o.openings[col].filter(x=>x.n>=5);if(!L.length)continue;
   const best=L.reduce((a,b)=>b.score>a.score?b:a),worst=L.reduce((a,b)=>b.score<a.score?b:a);
   if(best.score>=Math.max(60,T.score+10))add(good,(best.score-T.score)/2,say(()=>'The '+best.name+' works for '+s('you','them')+' as '+col_[col]+': '+pct(best.score)+' over '+best.n+' games.',
    ()=>'« '+named(best.name)+' » '+s('vous réussit','réussit à ce joueur')+' avec '+col_[col]+' : '+pct(best.score)+' sur '+best.n+' parties.'));
   if(worst.score<=Math.min(40,T.score-10))study.add('opening:'+worst.name);
   if(worst.score<=Math.min(40,T.score-10))add(bad,(T.score-worst.score)/2,say(()=>'The '+worst.name+' costs '+s('you','them')+' as '+col_[col]+': '+pct(worst.score)+' over '+worst.n+' games.',
    ()=>'« '+named(worst.name)+' » '+s('vous coûte des points','coûte des points à ce joueur')+' avec '+col_[col]+' : '+pct(worst.score)+' sur '+worst.n+' parties.'));
  }
  const lost=T.l,onTime=o.ends.l.time||0;
  if(lost>=8&&onTime/lost>=.25)add(bad,onTime/lost*40,say(()=>pct(100*onTime/lost)+' of '+s('your','their')+' losses are on time.',()=>pct(100*onTime/lost)+' de '+s('vos','ses')+' défaites sont au temps.'));
  if(o.trend){const d=o.trend.now-o.trend.before;
   const line=up=>say(()=>s('Your','Their')+' accuracy is '+(up?'up':'down')+': '+pct(o.trend.now)+' over '+s('your','their')+' last '+o.trend.n+' games, from '+pct(o.trend.before)+'.',
    ()=>s('Votre','Sa')+' précision '+(up?'monte':'baisse')+' : '+pct(o.trend.now)+' sur '+s('vos','ses')+' '+o.trend.n+' dernières parties, contre '+pct(o.trend.before)+' avant.');
   if(d>=3)add(good,d*3,line(true));else if(d<=-3)add(bad,-d*3,line(false))}
  const top=L=>L.sort((a,b)=>b.weight-a.weight).slice(0,4).map(x=>x.text);
  /* study: where in the app to work on what stands out ('lesson:id', 'drill', 'puzzles', 'opening:name') */
  return{good:top(good),bad:top(bad),study:[...study]};
 }
 return{compute,filter,insights,resultOf,family,counted,yearOf};
})();
if(typeof module!=='undefined')module.exports=GameStats;
