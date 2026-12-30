/* Spoken moves (js/listen.js): the phrases the recogniser is told to expect, and which legal moves a heard text means.
   Plain Node, no browser: node tools/app-tests/listen.js */
const vm=require('vm'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const ROOT=path.join(__dirname,'../..'),W=path.join(ROOT,'app/src/main/assets/www/js/');
const L=require(W+'listen.js');
let n=0,bad=0;const ok=(v,name,got)=>{n++;if(!v){bad++;console.error('FAIL '+name+(got===undefined?'':'  → '+JSON.stringify(got)))}};
/* the game's own move generator and notation, loaded as tools/app-tests/replay.js does */
const harness=fs.readFileSync(path.join(__dirname,'replay.js'),'utf8');
const run=new Function('vm','fs','W',harness.slice(harness.indexOf('const store'),harness.indexOf('const src='))+'return run;')(vm,fs,W);
const c=run();vm.runInContext(fs.readFileSync(W+'app.js','utf8'),c,{filename:'app.js'});
const ev=x=>vm.runInContext(x,c);ev('vsAI=false;newGame()');
/* texts heard in a position -> the moves offered, in notation */
function hear(fen,...texts){
 ev(fen?`newGame(${JSON.stringify(fen)})`:'newGame()');
 const s=ev('s'),moves=ev('moves');
 return L.match(L.phrases(s,moves),texts).map(m=>ev('san')(s,m,moves)).join(' ');
}
const is=(want,got,name)=>ok(got===want,name,got);
is('e4',hear(null,'e four'),'a pawn move by its square');
is('e4',hear(null,'e two e four'),'by both squares');
is('e4',hear(null,'echo two echo four'),'with words for the letters');
is('e4',hear(null,'e two to e four'),'“to” changes nothing');
is('Nf3',hear(null,'knight f three'),'a piece move');
is('Nf3',hear(null,'[unk] knight to f three'),'unknown sounds are passed over');
is('',hear(null,'knight f six'),'an illegal move is not offered');
is('',hear(null,'hello'),'other words are not a move');
is('',hear(null),'nothing heard is nothing offered');
is('e4',hear(null,'knight f six','e four'),'the next best thing heard is tried');
/* the letter a, "two" and "to", and the letters the ear takes for one another */
function moves(f,fen){ev(fen?`newGame(${JSON.stringify(fen)})`:'newGame()');const s=ev('s'),ms=ev('moves');return f(L.phrases(s,ms)).map(m=>ev('san')(s,m,ms)).join(' ')}
is('a4',moves(m=>L.clear(m,'ay four')),'"a" said as its name');
is('a3',moves(m=>L.clear(m,'ah three')),'"a" said the French way');
is('Na3',moves(m=>L.clear(m,'knight ay three')),'a piece to the a-file');
is('e4',moves(m=>L.clear(m,'e to e four')),'"two" heard as "to"');
is('c3',moves(m=>L.clear(m,'c to to c three')),'"two" and "to" together');
ok(L.grammar(L.phrases(ev('s'),ev('moves'))).includes('"ay four"'),'the recogniser is told the other spellings');
is('f4 a4',moves(m=>L.doubt(m,['f four','ah four'])),'f first, a close behind: asked');
is('f4',moves(m=>L.doubt(m,['f four'])),'f alone is played');
is('f4',moves(m=>L.doubt(m,['f four','f three'])),'another guess that is not an a changes nothing');
is('',moves(m=>L.clear(m,'knight a two')),'an illegal a-move is not played');
is('',moves(m=>L.meant(m,'[unk] knight a two')),'unknown sounds are never guessed from');
is('Be2',moves(m=>L.meant(m,'bishop a two'),'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2'),'"e" heard as "a": offered as e');
const EP='rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3';
is('exf6',hear(EP,'e takes f six'),'en passant');
const CASTLE='r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';
is('O-O',hear(CASTLE,'castle king side'),'castling short');
is('O-O-O',hear(CASTLE,'long castle'),'castling long');
ok(hear(CASTLE,'castle').split(' ').sort().join(' ')==='O-O O-O-O','“castle” alone offers both');
const TWO='7k/8/8/8/8/8/8/1N2KN2 w - - 0 1';
ok(hear(TWO,'knight d two').split(' ').sort().join(' ')==='Nbd2 Nfd2','two knights: both offered');
is('Nbd2',hear(TWO,'knight b d two'),'the file picks one');
const PROMO='7k/P7/8/8/8/8/8/7K w - - 0 1';
is('a8=N',hear(PROMO,'a eight knight'),'promotion to the piece named');
ok(hear(PROMO,'a eight').split(' ').length===4,'a promotion with no piece named offers all four');
/* hands-free: only what is beyond doubt is played */
const clear=(fen,text)=>{ev(fen?`newGame(${JSON.stringify(fen)})`:'newGame()');const s=ev('s'),moves=ev('moves'),map=L.phrases(s,moves),found=L.clear(map,text);return{map,found,san:found.map(m=>ev('san')(s,m,moves)).sort().join(' ')}};
ok(clear(null,'e two e four').san==='e4','a move heard in full is clear');
ok(clear(null,'[unk] e four').san==='','with a word not understood it is not');
ok(clear('4k3/8/8/8/8/8/1P6/2B1K3 w - - 0 1','bishop a three').san==='','nor when a letter would have to be guessed');
ok(clear(PROMO,'a eight').san==='a8=Q','a bare promotion means the queen');
ok(clear(PROMO,'a eight knight').san==='a8=N','the piece named is kept');
const two=clear(TWO,'knight d two');
ok(two.san==='Nbd2 Nfd2','two knights: the app has to ask',two.san);
const W2=L.which(two.map,two.found);
ok(W2.get('b')&&W2.get('b')[0].fx===1&&W2.get('the f one')[0].fx===5&&W2.get('f one')[0].fx===5,'“b”, “the f one” or the square answers “which one?”',[...W2.keys()].slice(0,8));
ok(!W2.has('one')&&!W2.has('knight d two'),'what both pieces share does not answer it');
ok(W2.get('knight b d two').length===1,'the whole move said again does');
ok(L.COMMANDS['take back']==='back'&&L.withCommands(two.map).includes('stop listening'),'the recogniser expects the commands too');
/* a letter heard as one that sounds like it, only when nothing fits */
is('Be3',hear('4k3/8/8/8/8/8/1P6/2B1K3 w - - 0 1','bishop a three'),'“a” taken for “e” when a3 cannot be reached');
/* the list of downloads: fixed https addresses, each with its size and hash, and both libraries for every processor */
const pack=JSON.parse(fs.readFileSync(path.join(ROOT,'app/src/main/assets/listen/pack.json'),'utf8'));
ok(pack.files.every(f=>/^https:\/\/(repo1\.maven\.org\/maven2\/|raw\.githubusercontent\.com\/(alphacep|java-native-access)\/[\w-]+\/[0-9a-f]{40}\/)/.test(f.url)&&f.size>0&&/^[0-9a-f]{64}$/.test(f.sha256)&&!f.to.includes('..')),'every download is pinned');
for(const a of['arm64-v8a','armeabi-v7a','x86_64','x86']){
 const to=pack.files.filter(f=>!f.abi||f.abi===a).map(f=>f.to);
 ok(['lib/libvosk.so','lib/libjnidispatch.so','model/am/final.mdl','model/graph/HCLr.fst','model/graph/Gr.fst'].every(x=>to.includes(x))&&new Set(to).size===to.length,'all the parts for '+a,to);
}
for(const line of fs.readFileSync(path.join(ROOT,'app/listen-libs/SHA256SUMS'),'utf8').trim().split('\n')){
 const[h,f]=line.split(/\s+/);ok(crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT,'app/listen-libs',f))).digest('hex')===h,'the library '+f+' is the one recorded');
}
console.log(bad?bad+' of '+n+' failed':'all '+n+' passed');process.exit(bad?1:0);
