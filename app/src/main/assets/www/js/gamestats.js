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
   phases:[0,1,2].map(()=>({n:0,acc:0,games:0,inacc:0,mist:0,blun:0})),kinds:{},analysed:0,
   convert:{n:0,won:0},save:{n:0,saved:0},lowClock:0,ratings:{},trend:null};
  const accs=[];
  for(const g of games){
   const i=g.you==='w'?0:1,r=resultOf(g),sp=g.speed||'other';
   count(out.total,g);count(out.byColor[g.you],g);count(out.bySpeed[sp]||(out.bySpeed[sp]=tally()),g);
   const fam=family(g.op);if(fam)count(out.openings[g.you][fam]||(out.openings[g.you][fam]=tally()),g);
   const how=g.end||'other';out.ends[r][how]=(out.ends[r][how]||0)+1;
   const rating=i?g.be:g.we;
   if(rating&&(g.src==='chesscom'||g.src==='lichess'))(out.ratings[g.src+' '+sp]||(out.ratings[g.src+' '+sp]=[])).push([g.date,rating]);
   const s=g.st;if(!s)continue;
   out.analysed++;if(s.acc[i]!=null)accs.push(s.acc[i]);
   s.ph[i].forEach(([n,acc,inacc,mist,blun],k)=>{const P=out.phases[k];if(!n)return;P.n+=n;P.acc+=acc*n;P.games++;P.inacc+=inacc;P.mist+=mist;P.blun+=blun});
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
  const T=o.total,A=o.analysed;
  if(A>=5){
   const P=o.phases.map((p,i)=>({...p,i})).filter(p=>p.n>=30);
   if(P.length>1){
    P.sort((a,b)=>b.acc-a.acc);const b=P[0],w=P[P.length-1];
    if(b.acc-w.acc>=4){
     add(good,b.acc-w.acc,say(()=>s('Your','Their')+' best phase is the '+ph[b.i]+', at '+pct(b.acc)+' accuracy.',()=>s('Votre','Sa')+' meilleure phase est '+ph[b.i]+' : '+pct(b.acc)+' de précision.'));
     add(bad,b.acc-w.acc,say(()=>s('Your','Their')+' weakest phase is the '+ph[w.i]+', at '+pct(w.acc)+' accuracy.',()=>s('Votre','Sa')+' phase la plus faible est '+ph[w.i]+' : '+pct(w.acc)+' de précision.'));
    }
   }
   const rate=k=>(o.kinds[k]?o.kinds[k].n:0)/A,per=v=>v>=.95?say(()=>dec(v)+' times a game',()=>dec(v)+' fois par partie'):say(()=>'in '+Math.round(v*10)+' games out of 10',()=>'dans '+Math.round(v*10)+' parties sur 10');
   const hung=rate('hung');
   if(hung>=.4)add(bad,hung*30,say(()=>s('You','They')+' leave pieces to be taken, '+per(hung)+'.'+s(' Before moving, check what each of your pieces is attacked by.',''),
    ()=>s('Vous laissez','Ce joueur laisse')+' des pièces en prise, '+per(hung)+'.'+s(' Avant de jouer, vérifiez ce qui attaque chacune de vos pièces.','')));
   else if(hung<=.15&&A>=10)add(good,10,say(()=>s('You','They')+' rarely leave a piece to be taken.',()=>s('Vous laissez','Ce joueur laisse')+' rarement une pièce en prise.'));
   const tac=rate('tactic');
   if(tac>=.35)add(bad,tac*28,say(()=>s('You','They')+' walk into forks, pins and other tactics, '+per(tac)+'.',()=>s('Vous tombez','Ce joueur tombe')+' dans des fourchettes, des clouages et d’autres tactiques, '+per(tac)+'.'));
   const miss=rate('misspiece')+rate('misstactic');
   if(miss>=.5)add(bad,miss*18,say(()=>s('You','They')+' miss chances to win material, '+per(miss)+'.'+s(' Look for captures and checks on every move.',''),
    ()=>s('Vous manquez','Ce joueur manque')+' des occasions de gagner du matériel, '+per(miss)+'.'+s(' À chaque coup, cherchez les prises et les échecs.','')));
   else if(miss<=.2&&A>=10)add(good,9,say(()=>s('You','They')+' seldom miss a chance to win material.',()=>s('Vous manquez','Ce joueur manque')+' rarement une occasion de gagner du matériel.'));
   const ch=rate('chance');if(ch>=.3)add(bad,ch*20,say(()=>s('You often let your','They often let their')+' opponent\'s mistakes go unpunished, '+per(ch)+'.',()=>s('Vous laissez souvent les erreurs de votre adversaire impunies','Ce joueur laisse souvent les erreurs adverses impunies')+', '+per(ch)+'.'));
   const mm=rate('missmate');if(mm>=.15)add(bad,mm*25,say(()=>s('You','They')+' miss forced mates, '+per(mm)+'.',()=>s('Vous manquez','Ce joueur manque')+' des mats forcés, '+per(mm)+'.'));
   const md=rate('mated');if(md>=.25)add(bad,md*22,say(()=>s('You','They')+' allow forced mates, '+per(md)+'.'+s(' Watch your king, above all the back rank.',''),
    ()=>s('Vous permettez','Ce joueur permet')+' des mats forcés, '+per(md)+'.'+s(' Surveillez votre roi, surtout sur la dernière rangée.','')));
  }
  const c=o.convert;
  if(c.n>=5){const r=100*c.won/c.n;
   if(r<70)add(bad,(80-r)/2,say(()=>s('You win','They win')+' only '+pct(r)+' of the games where '+s('you','they')+' were clearly winning.',()=>s('Vous ne gagnez','Ce joueur ne gagne')+' que '+pct(r)+' de '+s('vos','ses')+' positions clairement gagnantes.'));
   else if(r>=85)add(good,r-75,say(()=>s('You','They')+' convert winning positions well: '+pct(r)+' of them.',()=>s('Vous concluez','Ce joueur conclut')+' bien les positions gagnantes : '+pct(r)+'.'))}
  const sv=o.save;
  if(sv.n>=8){const r=100*sv.saved/sv.n;if(r>=25)add(good,r/2,say(()=>s('You','They')+' fight back: '+pct(r)+' of '+s('your','their')+' lost positions still end in a draw or a win.',()=>s('Vous résistez','Ce joueur résiste')+' bien : '+pct(r)+' de '+s('vos','ses')+' positions perdues finissent quand même par une nulle ou une victoire.'))}
  const W=o.byColor.w,B=o.byColor.b;
  if(W.n>=10&&B.n>=10&&Math.abs(W.score-B.score)>=10){const[hi,lo]=W.score>B.score?['w','b']:['b','w'];
   add(bad,Math.abs(W.score-B.score)/2,say(()=>s('You','They')+' score much less with '+col_[lo]+' ('+pct(o.byColor[lo].score)+') than with '+col_[hi]+' ('+pct(o.byColor[hi].score)+').',
    ()=>s('Vous marquez','Ce joueur marque')+' beaucoup moins avec '+col_[lo]+' ('+pct(o.byColor[lo].score)+') qu’avec '+col_[hi]+' ('+pct(o.byColor[hi].score)+').'))}
  for(const col of['w','b']){
   const L=o.openings[col].filter(x=>x.n>=5);if(!L.length)continue;
   const best=L.reduce((a,b)=>b.score>a.score?b:a),worst=L.reduce((a,b)=>b.score<a.score?b:a);
   if(best.score>=Math.max(60,T.score+10))add(good,(best.score-T.score)/2,say(()=>'The '+best.name+' works for '+s('you','them')+' as '+col_[col]+': '+pct(best.score)+' over '+best.n+' games.',
    ()=>'« '+named(best.name)+' » '+s('vous réussit','réussit à ce joueur')+' avec '+col_[col]+' : '+pct(best.score)+' sur '+best.n+' parties.'));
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
  return{good:top(good),bad:top(bad)};
 }
 return{compute,filter,insights,resultOf,family,counted,yearOf};
})();
if(typeof module!=='undefined')module.exports=GameStats;
