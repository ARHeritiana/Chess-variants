/* The theme breakdown (the committed Fairy-Stockfish WebAssembly, run as the page's worker runs it) and the look-out for
   newer versions of the app's parts. node tools/app-tests/breakdown.js  (exits 1 on a failure) */
const fs=require('fs'),path=require('path'),vm=require('vm'),crypto=require('crypto');
const ROOT=path.join(__dirname,'../..'),JS=path.join(ROOT,'app/src/main/assets/www/js/');
let n=0,bad=0;const ok=(c,m,got)=>{n++;if(!c){bad++;console.error('FAIL: '+m+(got===undefined?'':'  → '+JSON.stringify(got)))}else console.log('ok  '+m)};
const Breakdown=require(JS+'breakdown.js'),{COMPONENTS,Components}=require(JS+'components.js'),{check,report}=require('../updates/check.js');

(async()=>{
 /* the worker, outside a browser */
 const out=[];let done=null;
 const c=vm.createContext({WebAssembly,TextEncoder,TextDecoder,Uint8Array,DataView,BigInt,Date,Error,Object,String,
  fetch:async u=>{const b=fs.readFileSync(JS+u);return{ok:true,arrayBuffer:async()=>b}},postMessage:m=>{out.push(m);done&&done()}});
 vm.runInContext(fs.readFileSync(JS+'breakdown-worker.js','utf8'),c);
 const ask=fen=>new Promise(res=>{done=()=>res(out[out.length-1]);c.onmessage({data:{id:out.length+1,fen}})});
 const italian='r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R w KQkq - 0 5';
 let m=await ask(italian);
 ok(!m.err&&/^Fairy-Stockfish 20261228-8bb355a|Fairy-Stockfish dev-20261228-8bb355a/.test(m.name),'the engine answers and names its build',m.err||m.name);
 let r=Breakdown.parse(m.text);
 const themes=r.rows.map(x=>x[0]);
 ok(['Material and placement','Pawns','Knights','Bishops','Rooks','Queens','Mobility','King safety','Threats','Passed pawns','Space','Winning chances'].every(t=>themes.includes(t)),'every theme is there',themes);
 ok(r.total.length===2&&r.total.every(Number.isFinite),'with a total for middlegame and endgame',r.total);
 const first=m.text;
 m=await ask('r1bqk2r/pppp1ppp/5n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R b KQkq - 0 5');r=Breakdown.parse(m.text);
 ok(r.rows[0][0]==='Material and placement'&&r.rows[0][1]>2&&!r.short,'a knight up: the material line says White, whoever is to move',r.rows&&r.rows[0]);
 m=await ask('4k3/pppp4/8/8/8/8/PPPP4/QQ2K3 b - - 0 1');r=Breakdown.parse(m.text);
 ok(r.short===true&&r.rows[0][1]>5&&!r.rows.some(x=>x[0]==='Mobility'),'a lopsided position: only the parts the engine used',r);
 m=await ask('4k3/8/8/8/8/8/8/QQ2K3 b - - 0 1');
 ok(Breakdown.parse(m.text).special===true,'an endgame with a rule of its own has no parts',m.text);
 m=await ask('4k3/8/8/8/8/8/4R3/4K3 b - - 0 1');
 ok(Breakdown.parse(m.text).check===true,'in check there is no table',m.text);
 m=await ask(italian);ok(m.text===first,'the same position gives the same table again');
 /* a level position: every difference is zero, but the parts were worked out */
 m=await ask('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');r=Breakdown.parse(m.text);
 ok(!r.special&&!r.short&&r.rows.some(x=>x[0]==='Mobility')&&r.rows.every(x=>!x[1]&&!x[2]),'the start of a game shows its parts, all level',r);
 m=await ask('4k3/pppp4/8/8/8/8/PPPP4/4K3 w - - 0 1');r=Breakdown.parse(m.text);
 ok(!r.special&&!r.short,'a level pawn endgame too',r);

 /* the two graphs' figures */
 const G=require(JS+'evalgraphs.js'),mid='4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 1 16';
 m=await ask(mid);r=Breakdown.parse(m.text);
 let t=G.themes(r,mid);
 ok(r.sides.Mobility[0].length===2&&r.sides.Mobility[1].length===2&&r.sides['Material and placement'][0]===null,'White and Black figures are kept; material has only the difference',r.sides);
 ok(t.diff.length===6&&!('white' in t)&&t.diff[0]<0,'one difference per theme, White minus Black, with no invented split',t);
 ok(G.phase('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w')===1&&G.phase('4k3/pppp4/8/8/8/8/PPPP4/4K3 w')===0,'middlegame at the start, endgame with pawns only');
 const d=G.duel([-1.15,.42,.25,.17,-.15,-.1],['a','b','c','d','e<','f'],{w:'W',b:'B'},'x<y');
 ok(d.top===1.15&&d.html.includes('aria-label="x&lt;y"')&&!/NaN|undefined/.test(d.html)&&d.html.includes('e&lt;'),'the columns draw, scaled to the largest difference',d.top);
 ok((d.html.match(/class="dw" style/g)||[]).length===3&&(d.html.match(/class="db" style/g)||[]).length===3&&d.html.includes('style="width:100%"'),'each bar sticks out towards the side it helps, the largest to the edge');
 ok(G.duel([0,.01,0,0,0,0],['a','b','c','d','e','f'],{w:'W',b:'B'},'x').html.indexOf('<i ')<0,'a level position has no bars');
 ok(G.duel([.1,0,0,0,0,0],['a','b','c','d','e','f'],{w:'W',b:'B'},'x').top===.5,'a tiny difference is not blown up');
 ok(Math.abs(Breakdown.parse(m.text).final-G.estimate(Breakdown.parse(m.text),mid))<1e-9&&typeof G.estimate(Breakdown.parse(m.text),mid)==='number','the estimate is the engine\u2019s own final score',Breakdown.parse(m.text).final);
 const game=[{t:t.diff,s:-1.77,edge:0},{t:null,s:2,edge:0},{t:t.diff,s:null,edge:1},{t:null,s:null,edge:0}],st=G.stack(game,1,'s');
 ok(st.top>=2&&st.top<=10&&!/NaN|undefined/.test(st.svg)&&st.svg.includes('class="t6"')&&st.svg.includes('st-line'),'the bars and the score line draw, with gaps where there is nothing',st);
 ok(G.range([{t:null,s:40,edge:0}])===10,'a huge score does not flatten the chart');

 /* versions */
 ok(Components.later('19.0.2','19.0.1')&&!Components.later('19.0.1','19.0.1')&&Components.later('1.100.0','1.99.9')&&!Components.later('1.32','1.32.0'),'versions compare by number');
 const by=id=>COMPONENTS.find(x=>x.id===id),read=(id,body)=>Components.read(by(id),body);
 ok(read('stockfish','{"version":"19.0.3"}').newer&&!read('stockfish','{"version":"19.0.2"}').newer,'npm');
 ok(read('onnxruntime','<metadata><versioning><release>1.33.0</release></versioning></metadata>').newer,'Maven');
 ok(read('maia',JSON.stringify([{commit:{committer:{date:'2027-02-01T00:00:00Z'}}}])).newer&&!read('maia',JSON.stringify([{commit:{committer:{date:'2020-01-01T00:00:00Z'}}}])).newer,'a later commit');
 ok(!read('openings',JSON.stringify([{sha:by('openings').have+'733facfdc9a3723fe882e51ec28014074'}])).newer&&read('openings',JSON.stringify([{sha:'0123456789abcdef'}])).newer,'another commit');
 ok(read('kokoro-onnx','{"published_at":"2027-01-05T00:00:00Z","tag_name":"v9<img>"}').found==='v9img (2027-01-05)','a release, its name made harmless');
 ok(read('kokoro','{"lastModified":"2027-01-05T00:00:00.000Z"}').newer,'a model');
 ok(read('lichess-db','https://database.lichess.org/standard/lichess_db_standard_rated_2026-12.pgn.zst\n').newer,'a new month of games');
 let threw=0;for(const[id,body]of[['stockfish','{"version":"x"}'],['maia','{"message":"rate limit"}'],['lichess-db','<html>']])try{read(id,body)}catch(e){threw++}
 ok(threw===3,'an unexpected answer is an error, never "up to date"');
 const res=await check(async u=>{if(u.includes('registry.npmjs'))return'{"version":"19.0.3"}';throw new Error('HTTP 500')});
 ok(res.newer.length===1&&res.failed.length===COMPONENTS.length-1&&/Stockfish\.js\*\* .*19\.0\.2, newer: 19\.0\.3/.test(report(res)),'the weekly report lists what is newer and what failed');
 ok(report({newer:[],failed:[]})==='','and is empty when all is up to date');

 /* what components.js says the app has is what it has */
 const sha=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
 ok(by('stockfish').have==='19.0.2'&&sha(JS+'sf/stockfish.js')==='2ecba87750dc4dbd47085c1975610980f0cedba87ebab2e47a91f43ba5c3404c','the Stockfish.js in the app is the version listed (change both together)',sha(JS+'sf/stockfish.js'));
 ok(fs.existsSync(path.join(ROOT,'app/live-libs/onnxruntime-android-'+by('onnxruntime').have+'-classes.jar')),'and so is ONNX Runtime');
 ok(['vosk-android-'+by('vosk').have+'-classes.jar','jna-'+by('jna').have+'-min.jar'].every(f=>fs.existsSync(path.join(ROOT,'app/listen-libs',f))),'and so are Vosk and JNA');
 const UP=fs.readFileSync(path.join(ROOT,'app/src/main/java/app/chessonsurfaces/Updater.java'),'utf8');
 const allowed=[...UP.slice(UP.indexOf('SOURCES = {'),UP.indexOf('};',UP.indexOf('SOURCES = {'))).matchAll(/"(https:[^"]+)"/g)].map(x=>x[1]);
 ok(COMPONENTS.every(x=>allowed.some(a=>Components.url(x).startsWith(a))),'the app may ask every address on the list',allowed);

 console.log(bad?bad+' of '+n+' failed':'all '+n+' passed');process.exit(bad?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
