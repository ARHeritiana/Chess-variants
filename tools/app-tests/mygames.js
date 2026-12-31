/* Checks the game database behind My games outside a browser: reading PGN, chess.com and Lichess games, telling which
   side is yours, the automatic analysis (with a stand-in engine that counts material) and the stats.
   node tools/app-tests/mygames.js  (exits 1 on a failure) */
const vm=require('vm'),fs=require('fs'),path=require('path');
const W=path.join(__dirname,'../../app/src/main/assets/www/js/');
const store={},ls={getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
function stub(){const f=function(){};return new Proxy(f,{get:(t,k)=>k===Symbol.toPrimitive?()=>0:k==='length'?0:stub(),set:()=>true,apply:()=>stub(),construct:()=>stub(),has:()=>true})}
const base=stub(),own={getElementById:()=>stub(),querySelectorAll:()=>[],fonts:undefined,visibilityState:'visible'};
const doc=new Proxy(function(){},{get:(t,k)=>k in own?own[k]:base[k],set:()=>true});
const c=vm.createContext({Pieces:{url:()=>'',img:()=>null,use(){},svgOf(){}},document:doc,localStorage:ls,performance:{now:()=>Date.now()},navigator:{},setInterval:()=>0,setTimeout,clearTimeout,requestAnimationFrame:()=>0,console:{log:console.log,error:console.error,warn(){}},getComputedStyle:()=>({getPropertyValue:()=>''}),addEventListener(){},TextDecoder,fetch:()=>Promise.reject(new Error('x')),Worker:function(){throw new Error('no')}});
c.window=c;c.globalThis=c;
for(const f of['i18n.js','fr-explain.js','theme.js','maia.js','maia-proxy.js','sf.js','engine.js','engine-proxy.js','app.js','games.js','explain.js','marks.js','phases.js','review.js','openings-data.js','openings-notes.js','explore.js','gamedb.js','players.js','online.js','analyser.js','daterange.js','gamestats.js'])
 vm.runInContext(fs.readFileSync(W+f,'utf8'),c,{filename:f});
const ev=x=>vm.runInContext(x,c);let bad=0;
const ok=(name,v,got)=>{console.log((v?'ok   ':'FAIL ')+name+(v||got===undefined?'':'  → '+JSON.stringify(got)));if(!v)bad++};
/* a stand-in engine: the score is the material, the move the first legal one */
ev(`var asked=0;createSF=()=>({init:async()=>{},stop(){},search:async fen=>{asked++;const P=parseFEN(fen).s,L=legal(P),V={p:100,n:300,b:300,r:500,q:900,k:0};
 let cp=0;for(const p of P.b)if(p)cp+=(p<'a'?1:-1)*V[p.toLowerCase()];if(P.t==='b')cp=-cp;
 const val=(x,y)=>V[P.b[y*8+x].toLowerCase()],cap=L.filter(m=>P.b[m.ty*8+m.tx]).sort((a,b)=>val(b.tx,b.ty)-val(a.tx,a.ty)||val(a.fx,a.fy)-val(b.fx,b.fy))[0],m=cap||L[0],u=sq(m.fx,m.fy)+sq(m.tx,m.ty)+(m.pr||'');
 return{best:u,cp:cap?cp+V[P.b[cap.ty*8+cap.tx].toLowerCase()]:cp,mate:null,pv:[u]}}})`);

const PGN=`[Event "Live Chess"]
[Site "Chess.com"]
[Date "2026.12.02"]
[White "alice"]
[Black "bob"]
[Result "1-0"]
[WhiteElo "1200"]
[BlackElo "1180"]
[TimeControl "600"]
[Termination "alice won by checkmate"]

1. e4 {[%clk 0:09:59.9]} 1... e5 {[%clk 0:09:58]} 2. Bc4 {[%clk 0:09:50]} 2... Nc6 {[%clk 0:09:40]} 3. Qh5 {[%clk 0:09:30]} 3... Nf6 {[%clk 0:00:20]} 4. Qxf7# {[%clk 0:09:10]} 1-0

[Event "Rated blitz game"]
[UTCDate "2026.12.03"]
[White "carol"]
[Black "alice"]
[Result "1-0"]
[TimeControl "180+2"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 h6 4. d4 d6 5. Ng5 hxg5 1-0

[Event "Variant"]
[White "alice"]
[Black "dan"]
[Variant "Atomic"]

1. e4 e5 *

[Event "Broken"]
[White "alice"]
[Black "erin"]

1. e4 e9 *
`;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const R=ev(`GDB.fromPGN(${JSON.stringify(PGN)})`);
 ok('two games read, a variant left out, a broken one counted',R.recs.length===2&&R.skip===1&&R.bad===1,[R.recs.length,R.skip,R.bad]);
 const[a,b]=R.recs;
 ok('moves kept as coordinates',a.uci==='e2e4 e7e5 f1c4 b8c6 d1h5 g8f6 h5f7',a.uci);
 ok('speed, ending, opening, clocks',a.speed==='rapid'&&a.end==='mate'&&/Bishop/.test(a.op)&&a.clk.length===7&&a.clk[5]===20&&b.speed==='blitz'&&b.end==='resign'&&/Italian/.test(b.op),[a.speed,a.end,a.op,a.clk,b.speed,b.end,b.op]);
 let r=await ev(`GDB.add(GDB.fromPGN(${JSON.stringify(PGN)}).recs)`);ok('added once',r.added===2);
 r=await ev(`GDB.add(GDB.fromPGN(${JSON.stringify(PGN)}).recs)`);ok('the same games again are not added',r.added===0&&r.dup===2,r);
 ok('the name in most games is offered as yours (not from two games)',ev('GDB.guessName()')==='',ev('GDB.guessName()'));
 ev(`GDB.setMe({names:['Alice'],cc:'',li:''})`);await ev('GDB.retag()');
 ok('your side follows your name',ev(`GDB.all().map(g=>g.you).join()`)==='w,b',ev(`GDB.all().map(g=>g.you).join()`));

 /* a PGN arriving in pieces cut anywhere */
 const many=Array.from({length:60},(_,i)=>`[Event "g${i}"]\n[White "p${i}"]\n[Black "alice"]\n\n1. d4 d5 2. c4 ${i%2?'e6':'c6'} *\n`).join('\n');
 const t=await ev(`(async()=>{const tally={added:0,dup:0,bad:0,skip:0},R=Online.reader(()=>{},tally),s=${JSON.stringify(many)};for(let i=0;i<s.length;i+=97)await R.push(s.slice(i,i+97));await R.end();return tally})()`);
 ok('a PGN in pieces loses no game',t.added===60&&!t.bad,t);

 /* chess.com and Lichess */
 const cc=ev(`Online.ccRecord(${JSON.stringify({rules:'chess',url:'https://www.chess.com/game/live/1',time_class:'blitz',time_control:'300',end_time:1766000000,pgn:PGN.split('\n\n[Event')[0],white:{username:'alice',rating:1210,result:'win'},black:{username:'bob',rating:1175,result:'resigned'},accuracies:{white:91.2,black:60.5}})})`);
 ok('a chess.com game',cc.src==='chesscom'&&cc.res==='1-0'&&cc.end==='resign'&&cc.speed==='blitz'&&cc.we===1210&&cc.acc[0]===91.2&&cc.date===1766000000000,cc);
 ok('a chess.com variant is left out',ev(`Online.ccRecord({rules:'chess960',pgn:'x',white:{},black:{}}).skip`)===1);
 const li={id:'abcd1234',variant:'standard',speed:'blitz',status:'mate',winner:'black',createdAt:1766100000000,clock:{initial:180,increment:0},
  players:{white:{user:{name:'Zed'},rating:1500},black:{user:{name:'alice'},rating:1600}},moves:'f3 e5 g4 Qh4#',clocks:[18000,18000,17000,17500],
  analysis:[{eval:-50},{eval:-60},{mate:-1,best:'b1c3',variation:'Nc3',judgment:{name:'Blunder'}},{}]};
 const lr=ev(`Online.liRecord(${JSON.stringify(li)})`);
 ok('a Lichess game',lr.src==='lichess'&&lr.you==='b'&&lr.res==='0-1'&&lr.end==='mate'&&lr.uci==='f2f3 e7e5 g2g4 d8h4'&&lr.clk.join()==='180,180,170,175',lr);
 await ev(`GDB.add([Online.liRecord(${JSON.stringify(li)})])`);

 /* the analysis: nothing starts by itself */
 ev('AN.kick()');await wait(300);
 ok('nothing is analysed until asked (Lichess analyses, which cost nothing, are taken)',ev('asked')===0&&ev(`GDB.all().filter(g=>g.st).map(g=>g.src).join()`)==='lichess'&&ev('AN.list().length')===0,[ev('asked'),ev(`GDB.all().filter(g=>g.st).length`)]);
 ev(`AN.request('all',{name:'all'},GDB.all().map(g=>g.id))`);
 for(let i=0;i<600&&ev('AN.progress().left');i++)await wait(50);
 const all=ev('GDB.all()');
 ok('every game asked for gets analysed, and the request is done',ev('AN.list().length')===0&&ev('AN.progress().left')===0&&all.every(g=>g.st),ev('AN.progress()'));
 ok('opening positions shared by games are asked once',ev('asked')<all.reduce((n,g)=>n+g.n+1,0)/2,ev('asked'));
 const z=ev(`GDB.all().find(g=>g.w==='Zed')`),an=await ev(`GDB.getAn(${z.id})`);
 ok('Lichess analysis is used without the engine',an.q==='lichess'&&an.pos.length===5&&an.pos[4][0]==='0\u20131'&&an.pos[2][2]==='b1c3',an);
 ok('and finds the blunder that allowed mate',z.st.ev[0].some(e=>e[0]===2&&e[1]==='mated'),z.st.ev);
 const carol=ev(`GDB.all().find(g=>g.w==='carol')`);
 ok('the knight given away is found (as White)',carol.st.ev[0].some(e=>e[0]===8&&e[1]==='hung'),carol.st.ev);
 ok('with centipawn loss, tactics by type and the moves of each piece',carol.st.cpl[0][1]===5&&carol.st.cpl[0][0]>0&&Object.keys(carol.st.mot[0]).some(k=>k.startsWith('allow:'))&&carol.st.pc[0].n[0]===2,[carol.st.cpl,carol.st.mot,carol.st.pc]);

 /* the stats */
 const S=ev('GameStats.compute(GDB.all())');
 ok('only your finished games count',S.total.n===3&&S.total.w===2&&S.total.l===1&&S.analysed===3,S.total);
 ok('by colour and ending',S.byColor.w.n===1&&S.byColor.b.n===2&&S.ends.w.mate===2&&S.ends.l.resign===1,[S.byColor,S.ends]);
 ok('filters',ev(`GameStats.filter(GDB.all(),{src:'lichess'}).length`)===1&&ev(`GameStats.filter(GDB.all(),{color:'b',speed:'blitz'}).length`)===2);
 /* sentences from larger figures. The player leaves two pieces in eight games out of ten, the opponents one in one of
    ten; the openings are played better than the opponents play them, the endgames worse */
 const figures=(i,same)=>{const me=i%2,w=i%3,mine=[[10,92+w,0,0,0],[15,75+w,1,1,0],[5,60+w,0,0,1]],theirs=same?mine:[[10,84+w,0,0,0],[15,75+w,1,1,0],[5,74-w,0,0,0]];
  const hung=i%5?[[10,'hung',5,1],[12,'hung',5,1]]:[],back=same?hung:i%10===0?[[11,'hung',5,1]]:[];
  return{acc:[80,70],hi:90,lo:10,low:[0,0],ph:me?[theirs,mine]:[mine,theirs],ev:me?[back,hung]:[hung,back]}};
 const played=same=>Array.from({length:40},(_,i)=>({id:i,date:1e12+i*1e6,you:i%2?'b':'w',res:i%2?'1-0':(i%4?'1/2-1/2':'1-0'),n:60,speed:'blitz',src:'lichess',we:1500+i,be:1500+i,op:i%2?'Sicilian Defense: Najdorf':'Italian Game',end:i%2?'time':'mate',st:figures(i,same)}));
 const many2=played(false);
 const M=ev(`GameStats.compute(${JSON.stringify(many2)})`);
 const txt=[...M.insights.good,...M.insights.bad].join(' | ');
 ok('strengths and weaknesses are said, beside the opponents',/opening is better than your opponents': 93% accuracy against 85%/.test(txt)&&/endgame is weaker than your opponents': 61% accuracy against 73%/.test(txt)&&/Italian Game works/.test(txt)&&/pieces to be taken more often than your opponents: 1\.6 times a game against 0\.1 \(in 8 games out of 10\)/.test(txt)&&/on time/.test(txt),txt);
 ok('what stands out points to where to study it',['lesson:tactics','puzzles','drill'].every(x=>M.insights.study.includes(x)),M.insights.study);
 const clocked=many2.slice(0,4).map((g,i)=>({...g,tc:'180+2',clk:Array.from({length:60},(_,j)=>180-(j>>1)*3),uci:(i%2?'e2e4 e7e5 g1f3 g8f6 f1c4 f8c5 d2d3 e8g8':'e2e4 e7e5 g1f3 g8f6 f1c4 f8c5 e1g1')}));
 const D=ev(`GameStats.compute(${JSON.stringify(clocked)}).more`);
 ok('clock times, castling side and rating gap are counted',D.timed===4&&D.time[0][0].join()==='188,40'&&D.castle.short.n===4&&D.strength.level.n===4,[D.timed,D.time[0],D.castle,D.strength]);
 const E=ev(`GameStats.compute(${JSON.stringify(played(true))})`),even=[...E.insights.good,...E.insights.bad].join(' | ');
 ok('what the opponents do just as much is not held against the player',!/accuracy against|pieces to be taken|tactics|forced mates/.test(even),even);
 /* several slips in one game: the games it happens in, and the times a game, are two figures */
 const twice=many2.map((g,i)=>({...g,st:{...g.st,ev:g.st.ev.map(e=>e.length===2&&i%2?[...e,[14,'hung',5,1],[16,'hung',5,1]]:e)}}));
 const W=ev(`GameStats.compute(${JSON.stringify(twice)})`).insights.bad.join(' | ');
 ok('the games it happens in are counted as games',/2\.4 times a game against 0\.1 \(in 8 games out of 10\)/.test(W),W);
 /* a summary from before is worked out again from the stored analysis, without the engine */
 const was=ev(`JSON.stringify(GDB.all().find(g=>g.w==='carol').st)`),before=ev('asked');
 ev(`(g=>{g.st={...g.st,v:1,acc:[99,99],ph:g.st.ph.map(s=>s.map(p=>[p[0],99,p[2],p[3],p[4]]))}})(GDB.all().find(g=>g.w==='carol'))`);
 await ev('AN.upgrade()');
 const now=ev(`JSON.stringify(GDB.all().find(g=>g.w==='carol').st)`);
 ok('an old summary gets the new accuracy from its stored analysis',now===was&&ev('asked')===before,[was,now]);
 const at=(y,m,d)=>new Date(y,m-1,d,12).getTime(),NOW=at(2026,3,31);
 const Y=[{id:1,you:'w',res:'1-0',date:at(2025,6,1)},{id:2,you:'w',res:'0-1',date:at(2026,3,28)},{id:3,you:'',res:'1-0',date:0},
  {id:4,you:'w',res:'1-0',date:at(2026,3,1)},{id:5,you:'w',res:'1-0',date:at(2026,2,27)},{id:6,you:'w',res:'1-0',date:at(2026,1,5)}];
 const ids=f=>ev(`GameStats.filter(${JSON.stringify(Y)},${JSON.stringify(f)},${NOW}).map(g=>g.id).join()`);
 ok('the periods: a week, a month (31 March goes back to 28 February), three months, a year, all time',
  ids({days:'w1'})==='2'&&ids({days:'m1'})==='2,4'&&ids({days:'m3'})==='2,4,5,6'&&ids({days:'y1'})==='1,2,4,5,6'&&ids({days:''})==='1,2,3,4,5,6',
  ['w1','m1','m3','y1'].map(d=>ids({days:d})));
 ok('between two dates, both included, either side open',ids({days:'range',from:'2026-02-27',to:'2026-03-01'})==='4,5'&&ids({days:'range',from:'2026-03-01'})==='2,4'&&ids({days:'range',to:'2025-06-01'})==='1'&&ids({days:'range'})==='1,2,3,4,5,6',
  [ids({days:'range',from:'2026-02-27',to:'2026-03-01'}),ids({days:'range',to:'2025-06-01'})]);
 ok('and by result',ids({res:'l'})==='2',ids({res:'l'}));
 ok('openings group variations',M.openings.b.length===1&&M.openings.b[0].name==='Sicilian Defense',M.openings);
 ok('nothing is claimed from a few games',ev(`(o=>o.good.length+o.bad.length)(GameStats.compute(${JSON.stringify(many2.slice(0,3))}).insights)`)===0);
 /* players: only you, imported usernames, file owners and those who played here are listed */
 const names=()=>ev('Players.list(GDB.all()).filter(p=>p.listed).map(p=>p.name+(p.me?"*":""))');
 const pl=n=>`Players.find(Players.list(GDB.all()),'${n}')`;
 let P=ev('Players.list(GDB.all())');
 ok('only you are listed so far; the others are there but not listed',names().join()==='alice*'&&P[0].n===63&&ev(`!!${pl('BOB')}&&!${pl('BOB')}.listed&&!!${pl('p59')}`),[names(),P[0].n,P.length]);
 let O=ev(`Players.opponents(${pl('alice')},Players.list(GDB.all()))`);
 ok('your opponents are under you, with your results against them',O.length===63&&O.find(o=>o.name==='bob').w===1&&O.find(o=>o.name==='carol').l===1,[O.length,O.slice(0,3)]);
 const bob=ev(pl('bob'));
 ok('a game between two players is under both, from each side',bob.n===1&&bob.games[0].you==='b'&&bob.l===1&&bob.w===0&&P[0].games.some(g=>g.id===bob.games[0].id&&g.you==='w'),bob);
 ok('stored games are not changed by that',ev(`GDB.all().find(g=>g.b==='bob').you`)==='w');
 ev(`Players.join(${pl('carol')},${pl('Zed')})`);await ev('GDB.retag()');
 let cz=ev(pl('zed'));
 ok('two usernames joined make one player',cz.n===2&&cz.names.sort().join()==='Zed,carol'&&cz.w===1&&cz.l===1,[cz.n,cz.names,cz.w,cz.l]);
 ev(`Players.split(${pl('zed')},'Zed')`);await ev('GDB.retag()');
 ok('and can be separated',ev(`${pl('carol')}.n`)===1&&ev(`${pl('zed')}.n`)===1);
 ev(`Players.join(${pl('alice')},${pl('bob')})`);await ev('GDB.retag()');
 let me=ev('Players.list(GDB.all())[0]');
 ok('a name joined to yours is yours; a game between two of your names counts for neither side',me.me&&me.keys.has('bob')&&ev(`GDB.all().find(g=>g.b==='bob').you`)===''&&me.games.find(g=>g.b==='bob').you==='',[me.names]);
 ev(`Players.unclaim(['bob'])`);await ev('GDB.retag()');
 ok('and can be taken back',ev(`${pl('bob')}.me`)===false&&ev(`GDB.all().find(g=>g.b==='bob').you`)==='w');
 ok('the computer is not a player',ev(`Players.list([{id:1,w:'You',b:'Stockfish (1500)',res:'1-0',n:9,you:'w'},{id:2,w:'Maia 1100',b:'Anonymous',res:'1-0',n:9,you:''}]).map(p=>p.name).join()`)==='You');
 ok('somebody who played on this phone is listed',ev(`Players.list([{id:1,w:'Rado',b:'Hery',res:'1-0',n:9,you:'',src:'app'}]).every(p=>p.listed)`)===true);

 /* whose games a file holds */
 const pairs=x=>JSON.stringify(x);
 ok('one name in every game is the owner',ev(`Players.whose(${pairs([['dora','e1'],['e2','dora'],['dora','e3']])}).owner`)==='dora');
 ok('no one name in every game: ask, the most frequent first',ev(`Players.whose(${pairs([['s1','x'],['s1','y'],['s2','z']])}).ask.join()`)==='s1,s2,x,y,z'&&ev(`Players.whose(${pairs([['f','g']])}).ask.join()`)==='f,g');
 ok('nothing to ask about your own games, or about a listed player\'s',ev(`Players.whose(${pairs([['alice','x'],['y','z'],['alice','w']].slice(0,1))})`)===null&&ev(`Players.whose(${pairs([['x','alice'],['alice','y']])})`)===null);
 ev(`Players.took(${pairs([['dora','e1'],['e2','dora']])})`);
 ev(`Players.took(${pairs([['s1','x'],['s2','z']])})`);
 ok('an owner is followed; a question waits',ev(`Players.whose(${pairs([['dora','q'],['q2','dora']])})`)===null&&ev('Players.pending().join()')==='s1,s2,x,z',ev('Players.pending()'));
 ev(`Players.answer(['s1'])`);ok('the answer lists the ticked ones and ends the question',ev('Players.pending().length')===0&&ev(`Players.whose(${pairs([['s1','x']])})`)===null);

 /* a library from before: the files already imported are asked about, once */
 await ev(`GDB.add(GDB.fromPGN('[White "f"]\\n[Black "g"]\\n\\n1. d4 d5 *\\n\\n[White "h"]\\n[Black "i"]\\n\\n1. e4 e5 *').recs)`);
 const n1=ev('GDB.all().length');
 ev(`localStorage.removeItem('cos_players')`);ev('Players.upgrade(GDB.all())');
 ok('an older library is asked about, without its games changing',ev('Players.pending().join()')==='f,g,h,i'&&ev('GDB.all().length')===n1,ev('Players.pending()'));
 ev(`Players.answer([])`);ev('Players.upgrade(GDB.all())');ok('and only once',ev('Players.pending().length')===0);
 await ev(`GDB.remove(GDB.all().filter(g=>g.w==='f'||g.w==='h').map(g=>g.id))`);

 /* each request stops by itself */
 await ev(`GDB.add(GDB.fromPGN(${JSON.stringify(Array.from({length:6},(_,i)=>`[White "slow${i}"]\n[Black "other${i}"]\n\n1. a3 a6 2. b3 b6 3. c3 c6 4. d3 d6 5. e3 e6 6. f3 f6 7. g3 g6 8. h3 h6 *\n`).join('\n'))}).recs)`);
 ev(`var slow=createSF;createSF=()=>({init:async()=>{},stop(){},search:async f=>{await new Promise(r=>setTimeout(r,15));asked++;return{best:'',cp:0,mate:null,pv:[]}}})`);
 const slowIds=(a,b)=>ev(`GDB.all().filter(g=>/^slow[${a}-${b}]$/.test(g.w)).map(g=>g.id)`);
 ev(`AN.set({q:'better'})`);
 ev(`AN.request('one',{name:'one'},${JSON.stringify(slowIds(0,2))})`);ev(`AN.request('two',{name:'two'},${JSON.stringify(slowIds(3,5))})`);
 ok('two requests, the latest first',ev('AN.list().map(j=>j.key+j.total).join()')==='two3,one3',ev('AN.list()'));
 for(let i=0;i<400&&ev('AN.list()[0].done')<1;i++)await wait(5);
 ev(`AN.stop('two')`);const kept=ev('AN.list().length');
 for(let i=0;i<800&&ev('AN.list().length');i++)await wait(10);
 const done=ev(`GDB.all().filter(g=>/^slow/.test(g.w)&&g.st).map(g=>g.w)`);
 ok('stopping one keeps what it finished and leaves the other running',kept===1&&done.filter(w=>+w[4]<3).length===3&&done.filter(w=>+w[4]>2).length>=1&&done.filter(w=>+w[4]>2).length<3,done);
 await ev(`GDB.remove(GDB.all().filter(g=>/^slow/.test(g.w)).map(g=>g.id))`);
 ev(`AN.request('three',{name:'x'},[])`);ok('nothing to do makes no request',ev('AN.list().length')===0);

 const T=ev(`GameStats.compute(${JSON.stringify(many2)},true)`),other=[...T.insights.good,...T.insights.bad].join(' | ');
 ok('another player\'s stats do not say "you"',/Their opening is better than their opponents/.test(other)&&!/\b(you|your)\b/i.test(other),other);

 /* importing another player leaves your own names alone */
 c.fetch=url=>{const user=/user\/(\w+)/.exec(url)[1],line=JSON.stringify({...li,id:'x'+user,createdAt:li.createdAt+1,players:{white:{user:{name:user}},black:{user:{name:'Zed'}}}})+'\n';
  return Promise.resolve({ok:true,status:200,body:{getReader(){let sent=false;return{read:async()=>sent?{done:true}:(sent=true,{done:false,value:Buffer.from(line)})}}}})};
 let tl=await ev(`Online.site('li','Magnus',100,()=>{},false)`);
 ok('another player is imported as themself',tl.added===1&&ev('GDB.me().li')===''&&ev(`GDB.all().find(g=>g.w==='Magnus').you`)===''&&ev(`Players.find(Players.list(GDB.all()),'magnus').accounts.length`)===1,[tl,ev('GDB.me()')]);
 ok('and listed, unlike their opponent',names().includes('Magnus')&&!names().includes('Zed'),names());
 tl=await ev(`Online.site('li','second',100,()=>{},true)`);
 ok('an account marked as yours is yours',ev('GDB.me().li')==='second'&&ev(`GDB.all().find(g=>g.w==='second').you`)==='w'&&ev('Players.list(GDB.all())[0].keys.has("second")'),[tl,ev('GDB.me()')]);

 const n0=ev('GDB.all().length');await ev(`GDB.remove([GDB.all()[0].id])`);ok('a game can be deleted',ev('GDB.all().length')===n0-1);
 /* a player is found by typing their name, opponents as well */
 ev(`var G=[{id:1,w:'alice',b:'Carlsen, Magnus',res:'1-0',n:9,you:'w',src:'app'},{id:2,w:'Hikaru_Nak',b:'alice',res:'1-0',n:9,you:'b',src:'app'},{id:3,w:'alice',b:'Rénée Dupont',res:'0-1',n:9,you:'w',src:'app'},{id:4,w:'alice',b:'magnus',res:'0-1',n:9,you:'w',src:'app'}]`);
 const found=q=>ev(`Players.search(Players.list(G),${JSON.stringify(q)}).map(p=>p.name).join('|')`);
 ok('words in any order, capitals and commas aside',found('magnus carlsen')==='Carlsen, Magnus',found('magnus carlsen'));
 ok('an underscore is typed as a space, or not at all',found('hikaru nak')==='Hikaru_Nak'&&found('hikarunak')==='Hikaru_Nak',[found('hikaru nak'),found('hikarunak')]);
 ok('accents need not be typed',found('renee')==='Rénée Dupont',found('renee'));
 ok('the name itself comes before a longer one',found('MAGNUS').startsWith('magnus|'),found('MAGNUS'));
 ok('nobody by that name',found('zzz')==='');
 /* a text that is not a username says why, and nothing is asked of the site */
 const no=await ev(`Online.site('cc','Magnus Carlsen',10,()=>{},false)`);
 ok('a full name is not taken for a username',/Magnus Carlsen.*not a chess\.com username/.test(no.error),no.error);
 process.exit(bad?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
